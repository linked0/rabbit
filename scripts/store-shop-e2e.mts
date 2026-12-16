// Store ST5 (2026-12-15): the shopping agent's real tick (lib/agent-rule-tick.ts) goes through scenarios 1 to 9 of the plan,
// alice/docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md section 4, and through the moments a purchase can go wrong.
//
// Run from the rabbit root, against the local Sepolia fork on :8545. Needs jayverse-token next to rabbit, with
// `forge build` done:
//   npx tsx scripts/store-shop-e2e.mts
//
// Safety rules this script keeps (the same as store-mandate-e2e.mts):
//   - Fork guard first: loopback RPC, eth_chainId 0xaa36a7, web3_clientVersion "anvil/…".
//   - Only fresh in-memory keys sign. ETH comes from anvil_setBalance, jUSD from the token's open mint.
//   - It deploys a Store of its own, so the real Store's price and stock stay as they are.
//   - The database is an array in this process. Prisma is never loaded, because loading it reads .env.
//   - No evm_increaseTime / evm_mine: the expiry scenario waits for a real deadline to pass.
import { readFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, http as rpcTransport, parseAbi, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const RPC = "http://127.0.0.1:8545";
const TOKEN_REPO = new URL("../../jayverse-token/", import.meta.url);
const json = (file: string) => JSON.parse(readFileSync(new URL(file, TOKEN_REPO), "utf8"));

let checks = 0;
let failures = 0;
function check(ok: boolean, label: string, detail: unknown = "") {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail === "" ? "" : ` — ${detail}`}`);
}
async function rpc<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result as T;
}
if ((await rpc<string>("eth_chainId")) !== "0xaa36a7") throw new Error("fork guard: not chain 11155111");
if (!(await rpc<string>("web3_clientVersion")).startsWith("anvil/")) throw new Error("fork guard: not anvil");

// ── The database: three tables in memory, with the few Prisma calls the tick makes.
type Row = Record<string, any>;
const table = (defaults: Row) => {
  const rows: Row[] = [];
  const hit = (r: Row, w: Row = {}) => Object.entries(w).every(([k, v]) => (v === null ? r[k] == null : r[k] === v));
  const put = (r: Row, data: Row) => {
    for (const [k, v] of Object.entries(data)) if (v !== undefined) r[k] = v && typeof v === "object" && "increment" in v ? r[k] + v.increment : v;
    return r;
  };
  return {
    rows,
    create: async ({ data }: Row) => (rows.push(put({ id: `${rows.length + 1}`, createdAt: new Date(), ...defaults }, data)), rows.at(-1)!),
    findFirst: async ({ where }: Row) => rows.filter((r) => hit(r, where)).at(-1) ?? null,
    findMany: async ({ where }: Row) => rows.filter((r) => hit(r, where)).map((r) => ({ ...r })),
    update: async ({ where, data }: Row) => ({ ...put(rows.find((r) => hit(r, where))!, data) }),
    updateMany: async ({ where, data }: Row) => ({ count: rows.filter((r) => hit(r, where)).map((r) => put(r, data)).length }),
  };
};
const mandates = table({ revokedAt: null });
const rules = table({ buys: 0, armed: true, status: "ACTIVE", lastFiredAt: null });
const ticks = table({ spentJusd: 0, txHash: null, budgetLeftJusd: null });
(globalThis as any).prisma = { mandate: mandates, agentRule: rules, agentTick: ticks };
const require = createRequire(import.meta.url);
const prismaPath = require.resolve("@prisma/client");
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: { PrismaClient: class { constructor() { throw new Error("the real database must not be opened here"); } } } } as any;

// ── A wire between the agent and the chain, so something can happen between two of its calls.
let onCall: (method: string, body: string) => Promise<"drop" | void> | void = () => {};
const wire = http.createServer((q, r) => {
  let body = "";
  q.on("data", (x) => (body += x));
  q.on("end", async () => {
    const what = await onCall((JSON.parse(body) as { method: string }).method, body);
    const answer = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body });
    if (what === "drop") return void q.socket.destroy(); // the chain got it, the agent never hears back
    r.setHeader("content-type", "application/json");
    r.end(await answer.text());
  });
});
await new Promise<void>((done) => wire.listen(0, "127.0.0.1", done));

// ── A Store of its own, an owner, and an agent.
const chain = defineChain({ id: 11155111, name: "sepolia-fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: rpcTransport(RPC), pollingInterval: 100 });
const account = async () => {
  const a = privateKeyToAccount(generatePrivateKey());
  await rpc("anvil_setBalance", [a.address, "0xde0b6b3a7640000"]);
  return createWalletClient({ account: a, chain, transport: rpcTransport(RPC) });
};
const mined = async (hash: Hex) => {
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return r;
};
const keeper = await account();
const me = await account();
const owner = me.account.address;
const token = json("addresses.fork.json").jusd as Address;
const artifact = json("contracts/out/JayverseStore.sol/JayverseStore.json");
const store = (await mined(await keeper.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode.object, args: [token] }))).contractAddress!;
const setPrice = async (jusd: number) => void (await mined(await keeper.writeContract({ address: store, abi: artifact.abi, functionName: "setPrice", args: [1n, parseUnits(`${jusd}`, 6)] })));
const setItem = async (jusd: number, stock: bigint, active = true) => void (await mined(await keeper.writeContract({ address: store, abi: artifact.abi, functionName: "setItem", args: [1n, parseUnits(`${jusd}`, 6), stock, active] })));
await setItem(5, 100n);

const agentKey = generatePrivateKey();
process.env.ANVIL_RPC_URL = `http://127.0.0.1:${(wire.address() as { port: number }).port}`;
process.env.AGENT_PRIVATE_KEY = agentKey;
process.env.JAYVERSE_STORE_ADDRESS = store;
const agent = privateKeyToAccount(agentKey).address;
await rpc("anvil_setBalance", [agent, "0xde0b6b3a7640000"]);
const D = await import("../lib/delegation.ts");
const P = await import("../lib/store-pay.ts");
const { JUSD_ABI } = await import("../lib/store-items.ts");
const { runRuleTick } = await import("../lib/agent-rule-tick.ts");

const jusd = { address: token, abi: JUSD_ABI } as const;
await mined(await me.writeContract({ ...jusd, functionName: "mint", args: [owner, parseUnits("1000", 6)] }));
const impl = ((await D.loadEnv()).environment as any).implementations.EIP7702StatelessDeleGatorImpl as Address;
await mined(await me.sendTransaction({ to: owner, authorizationList: [await me.signAuthorization({ contractAddress: impl, executor: "self" })] }));

const money = async (who: Address) => Number(await pub.readContract({ ...jusd, functionName: "balanceOf", args: [who] })) / 1e6;
const carrots = async () => Number(await pub.readContract({ address: store, abi: artifact.abi, functionName: "balanceOf", args: [owner, 1n] }));
const allow = async (jusdAmount: number) => void (await mined(await me.writeContract({ ...jusd, functionName: "approve", args: [store, parseUnits(`${jusdAmount}`, 6)] })));
const agentSent = () => pub.getTransactionCount({ address: agent });

/** What the console does: sign the delegation, set the allowance, save the mandate and one rule. */
async function grant(cap: number, rule: { limit?: number; quantity?: number; maxBuys?: number } = {}, secs = 3600) {
  for (const m of mandates.rows) m.revokedAt ??= new Date();
  const expiresAt = new Date(Math.ceil(Date.now() / 1000 + secs) * 1000);
  const terms = P.storeTerms(store, owner, expiresAt);
  const d = await D.buildMandate(terms);
  const delegation = { ...d, signature: await me.signTypedData(JSON.parse(JSON.stringify(await D.mandateTypedData(d)))) };
  const fault = await D.mandateFault(delegation, terms);
  if (fault) throw new Error(fault);
  await allow(cap);
  const m = await mandates.create({ data: { owner, agent, capJusd: cap, expiresAt, store, delegation: JSON.parse(JSON.stringify({ ...delegation, delegatorKind: "7702" })) } });
  const { limit = 3, quantity = 1, maxBuys = 5 } = rule;
  const r = await rules.create({ data: { mandateId: m.id, itemId: 1, threshold: `${limit}`, quantity, maxBuys, marketSlug: "store:1", outcome: "Golden Carrot", sizeJusd: limit * quantity } });
  return { m, r, delegation };
}
/** One tick, and what moved because of it. */
async function tick() {
  const before = [await carrots(), await money(owner), await money(store), await agentSent()];
  const n = ticks.rows.length;
  const r = await runRuleTick();
  if ("error" in r) return { verdict: `ERROR ${r.error}`, reason: r.error, rows: ticks.rows.length - n, got: 0, paid: 0, earned: 0, sent: 0, row: {} as Row };
  const after = [await carrots(), await money(owner), await money(store), await agentSent()];
  const t = r.tick as Row;
  return { verdict: t.verdict as string, reason: t.reason as string, rows: ticks.rows.length - n, got: after[0] - before[0], paid: before[1] - after[1], earned: after[2] - before[2], sent: after[3] - before[3], row: t };
}
type Seen = Awaited<ReturnType<typeof tick>>;
const nothing = (t: Seen) => t.rows === 1 && t.got === 0 && t.paid === 0 && t.earned === 0;
const bought = (t: Seen, n: number, cost: number) => t.rows === 1 && t.verdict === "TRADED" && t.got === n && t.paid === cost && t.earned === cost && Number(t.row.spentJusd) === cost && /^0x[0-9a-f]{64}$/.test(t.row.txHash);
const show = (t: Seen) => `${t.verdict}: ${t.reason}`;

try {
  console.log("\n1 · Price above, 2 · Sale, 3 · Re-arm");
  {
    const { r } = await grant(20, { maxBuys: 2 });
    for (const n of [1, 2]) {
      const t = await tick();
      check(t.verdict === "SKIP_NOT_CROSSED" && nothing(t) && t.sent === 0 && Number(t.row.budgetLeftJusd) === 20, `the price is over the limit, tick ${n}: nothing bought, no transaction`, show(t));
    }
    await setPrice(3);
    const buy = await tick();
    check(bought(buy, 1, 3), "the price drops to the limit: one Golden Carrot for the owner, 3 jUSD from the owner to the Store", show(buy));
    check((await money(agent)) === 0 && Number(buy.row.budgetLeftJusd) === 17, "the agent never had a jUSD, and the journal says 17 is left");
    for (const n of [1, 2]) {
      const t = await tick();
      check(t.verdict === "SKIP_NOT_ARMED" && nothing(t) && t.sent === 0, `the sale goes on, tick ${n}: no second purchase`, show(t));
    }
    await setPrice(5);
    const up = await tick();
    check(up.verdict === "SKIP_NOT_CROSSED" && nothing(up) && r.armed === true, "the price goes back up: the rule can buy again", show(up));
    await setPrice(2.5);
    const second = await tick();
    check(bought(second, 1, 2.5), "the next sale: the second purchase, at that sale's own price", show(second));
    check(r.status === "DONE" && r.buys === 2, "after two of two the rule is done");
    const over = await tick();
    check(over.verdict === "ERROR no active rule — add one first" && over.rows === 0, "with no active rule the tick says so and writes nothing");
  }

  console.log("\n4 · Budget used up");
  {
    const { r } = await grant(4);
    await setPrice(3);
    const buy = await tick();
    check(bought(buy, 1, 3), "the first purchase fits the allowance of 4", show(buy));
    await setPrice(5);
    await tick();
    await setPrice(3);
    const short = await tick();
    check(short.verdict === "SKIP_BUDGET" && nothing(short) && /refused on chain: ERC20InsufficientAllowance/.test(short.reason) && r.armed === true, "1 jUSD of allowance is left: refused on chain, in the token's own words", show(short));
    await allow(0);
    const spent = await tick();
    check(spent.verdict === "SKIP_EXHAUSTED" && nothing(spent) && /refused on chain: ERC20InsufficientAllowance/.test(spent.reason), "no allowance left: its own verdict, refused on chain", show(spent));
    await allow(5);
    const again = await tick();
    check(bought(again, 1, 3), "the owner allows more, and the waiting rule buys", show(again));
    // the allowance is fine, the account is empty
    await grant(50);
    const all = await money(owner);
    await mined(await me.writeContract({ address: token, abi: parseAbi(["function transfer(address,uint256) returns (bool)"]), functionName: "transfer", args: [keeper.account.address, parseUnits(`${all - 1}`, 6)] }));
    const empty = await tick();
    check(empty.verdict === "SKIP_BUDGET" && nothing(empty) && /refused on chain: ERC20InsufficientBalance/.test(empty.reason) && Number(empty.row.budgetLeftJusd) === 1, "the allowance is 50 but the account holds 1: refused on chain for the balance", show(empty));
    await mined(await me.writeContract({ ...jusd, functionName: "mint", args: [owner, parseUnits("1000", 6)] }));
  }

  console.log("\n5 · Expiry");
  {
    await setPrice(5);
    const { m } = await grant(20, {}, 8);
    const before = await tick();
    check(before.verdict === "SKIP_NOT_CROSSED", "before the deadline the rule runs as usual", show(before));
    await setPrice(3);
    await new Promise((done) => setTimeout(done, m.expiresAt.getTime() - Date.now() + 200));
    // The fork's clock may run a few seconds behind this one. The tick must never buy here, and must soon report the chain's refusal.
    let t = await tick();
    const first = t;
    for (let i = 0; i < 30 && !/refused on chain/.test(t.reason); i++) {
      await new Promise((done) => setTimeout(done, 1000));
      t = await tick();
    }
    check(first.verdict === "SKIP_EXPIRED" && nothing(first), "right after the deadline: no purchase", show(first));
    check(t.verdict === "SKIP_EXPIRED" && nothing(t) && /refused on chain: TimestampEnforcer/.test(t.reason), "and the chain refuses, though nobody switched anything off", show(t));
    // Even a server that ignores the deadline gets nowhere.
    m.expiresAt = new Date(Date.now() + 3600_000);
    const forced = await tick();
    check(forced.verdict === "SKIP_EXPIRED" && nothing(forced) && /refused on chain: TimestampEnforcer/.test(forced.reason), "with the date in the database pushed back an hour, the chain still refuses", show(forced));
  }

  console.log("\n6 · Wrong shop");
  {
    const { delegation } = await grant(20);
    const abi = parseAbi(["function transfer(address,uint256)", "function approve(address,uint256)"]);
    for (const [what, data] of [
      ["sending the owner's jUSD to the agent", encodeFunctionData({ abi, functionName: "transfer", args: [agent, 1_000000n] })],
      ["letting another address take the owner's jUSD", encodeFunctionData({ abi, functionName: "approve", args: [agent, 1_000000n] })],
    ] as const) {
      const r = await D.redeemMandateCall(delegation, { target: token, callData: data });
      check(r.state === "refused" && /AllowedTargetsEnforcer/.test(r.reason), `refused by the delegation: ${what}`, r.state === "mined" ? "IT PASSED" : r.reason);
    }
    check((await money(agent)) === 0 && (await agentSent()) > 0, "the agent still has no jUSD");
    await setPrice(5);
  }

  console.log("\n7 · Stop");
  {
    await setPrice(3);
    const { m, delegation } = await grant(20);
    const off = (await D.disableDelegationCall(D.parseStoredMandate(m.delegation)!, owner))!;
    await mined(await me.sendTransaction({ to: off.to, data: off.data }));
    const held = [await money(owner), await money(agent)];
    const t = await tick();
    check(t.verdict === "SKIP_EXPIRED" && nothing(t) && /CannotUseADisabledDelegation/.test(t.reason), "the owner switches the delegation off: the next purchase is refused on chain", show(t));
    await allow(0);
    m.revokedAt = new Date();
    const end = await tick();
    check(end.verdict === "ERROR no active mandate — grant one first" && end.rows === 0, "once the mandate is closed the tick has nothing to do");
    check(held[1] === 0 && (await money(owner)) === held[0] && !(await P.simulatePurchase({ mandate: delegation, store, itemId: 1, quantity: 1, maxPrice: 3_000000n })).ok, "there is nothing to return: the money never left the owner");
  }

  console.log("\n8 · Price moved");
  {
    const raiseWhen = (want: (method: string, body: string) => boolean) => {
      let done = false;
      onCall = async (method, body) => {
        if (done || !want(method, body)) return;
        done = true;
        await setPrice(4);
      };
    };
    const isRedeem = (method: string, body: string) => method === "eth_call" && body.includes('"0xcef6d209');
    let seen = 0;
    for (const [when, want, sent] of [
      ["after it decided, before its dry run", isRedeem, 0],
      ["after its dry run, before it sends", (m: string, b: string) => isRedeem(m, b) && ++seen === 2, 0],
      ["just before the transaction reaches the chain", (m: string) => m === "eth_sendRawTransaction", 1],
    ] as const) {
      await setPrice(3);
      const { r } = await grant(20);
      seen = 0;
      raiseWhen(want);
      const t = await tick();
      onCall = () => {};
      check(t.verdict === "SKIP_EDGE" && nothing(t) && t.sent === sent && /price above maxPrice/.test(t.reason) && r.buys === 0 && r.armed === true, `the price rises ${when}: the Store refuses, and it doesn't count as a purchase`, show(t));
    }
    await setPrice(3);
    const t = await tick();
    check(bought(t, 1, 3), "back in the sale, the same rule still buys", show(t));
  }

  console.log("\n9 · Sold out");
  {
    await setItem(3, 0n);
    const { r } = await grant(20);
    const none = await tick();
    check(none.verdict === "SKIP_EDGE" && nothing(none) && none.sent === 0 && /refused on chain: .*not enough stock/.test(none.reason) && r.armed === true, "stock zero: the Store refuses and the journal says why", show(none));
    await setItem(3, 2n, false);
    const off = await tick();
    check(off.verdict === "SKIP_EDGE" && nothing(off) && /item not active/.test(off.reason), "not on sale: the same, with its own reason", show(off));
    await setItem(3, 2n);
    const back = await tick();
    check(bought(back, 1, 3), "back in stock: the rule buys", show(back));
  }

  console.log("\nWhat else can go wrong");
  {
    await setItem(3, 100n);
    const q = await grant(20, { quantity: 3 });
    const three = await tick();
    check(bought(three, 3, 9) && q.r.buys === 1, "three at once cost three prices and count as one purchase", show(three));

    // Two ticks at the same moment, e.g. the scheduler and the button.
    const { r } = await grant(20);
    const had = await carrots();
    const n = ticks.rows.length;
    await Promise.all([runRuleTick(), runRuleTick()]);
    check((await carrots()) - had === 1 && r.buys === 1 && ticks.rows.length - n === 2, "two ticks at once: one purchase, two rows", ticks.rows.slice(n).map((x) => x.verdict).join(" + "));

    // The purchase goes through, but the answer is lost on the way back.
    const lost = await grant(20, { maxBuys: 1 });
    onCall = (method) => (method === "eth_sendRawTransaction" ? Promise.resolve("drop" as const) : undefined);
    const dark = await tick();
    onCall = () => {};
    check(dark.verdict === "TRADED" && Number(dark.row.spentJusd) === 0 && dark.got === 1 && /may or may not/.test(dark.reason) && lost.r.buys === 1 && lost.r.status === "DONE", "no answer after sending: written as not confirmed, and counted so it can't buy twice", show(dark));

    // Two rules on one budget: each gets its row, the first one's purchase shrinks what the second can spend.
    const pair = await grant(4);
    await rules.create({ data: { ...pair.r, id: undefined, createdAt: undefined } });
    const k = ticks.rows.length;
    await runRuleTick();
    const two = ticks.rows.slice(k);
    check(two.length === 2 && two[0].verdict === "TRADED" && two[1].verdict === "SKIP_BUDGET", "two rules share one budget: the first buys, the second is told what is left", two.map((x) => x.verdict).join(" + "));

    // The chain stops answering.
    const gone = await grant(20);
    await new Promise<void>((done) => (wire.close(() => done()), wire.closeAllConnections()));
    const quiet = await tick();
    check(quiet.verdict === "SKIP_EDGE" && nothing(quiet) && gone.r.armed === true && gone.r.buys === 0, "the chain doesn't answer: one row that says so, and nothing is counted", show(quiet));
    const texts = ticks.rows.map((x) => x.reason as string);
    check(!texts.some((x) => x.includes("127.0.0.1") || x.includes(agentKey.slice(2))), "no journal row shows the chain's address or the agent's key");
  }
  check((await money(agent)) === 0, "at the very end the agent has still never held a jUSD");
} finally {
  wire.closeAllConnections();
  wire.close();
}
console.log(failures ? `\n${checks - failures}/${checks} passed, ${failures} FAILED` : `\n${checks}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
