// Store ST4 (2026-12-15): the owner lets the Store take jUSD and signs one delegation, and the agent buys a Golden
// Carrot from the owner's account. The item lands with the owner and the agent's jUSD never moves.
//
// Run from the rabbit root, against the local Sepolia fork on :8545:
//   npx tsx scripts/store-mandate-e2e.mts
//
// Safety rules this script keeps (the same as store-shop-e2e.mts):
//   - Fork guard first: loopback RPC, eth_chainId 0xaa36a7, web3_clientVersion "anvil/…".
//   - Only fresh in-memory keys sign. ETH comes from anvil_setBalance, jUSD from the token's open mint.
//   - It never reads .env. The Store's address comes from jayverse-token/addresses.fork.json.
//   - No evm_increaseTime / evm_mine. It buys two Golden Carrots, so the Store's stock drops by two.
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, http, parseAbi, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const RPC = "http://127.0.0.1:8545";
const ADDRESSES = new URL("../../jayverse-token/addresses.fork.json", import.meta.url);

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

// The modules read these when first used. The agent is a fresh key: rabbit's real one stays out of this.
process.env.ANVIL_RPC_URL = RPC;
process.env.AGENT_PRIVATE_KEY = generatePrivateKey();
process.env.JAYVERSE_STORE_ADDRESS = (JSON.parse(readFileSync(ADDRESSES, "utf8")) as { store: string }).store;
const D = await import("../lib/delegation.ts");
const P = await import("../lib/store-pay.ts");
const { readStore } = await import("../lib/store-chain.ts");
const { CARROT, JUSD_ABI } = await import("../lib/store-items.ts");
const { agentAddress } = await import("../lib/agent-wallet.ts");

const chain = defineChain({ id: 11155111, name: "sepolia-fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: http(RPC) });
const u = privateKeyToAccount(generatePrivateKey());
const owner = u.address;
const agent = agentAddress();
const wallet = createWalletClient({ account: u, chain, transport: http(RPC) });
const mined = async (hash: Hex) => {
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return hash;
};
const see = async (who: Address) => {
  const v = await readStore(who);
  if (!v.ok || !v.buyer) throw new Error(`the Store can't be read: ${v.ok ? "no buyer" : v.reason}`);
  return { ...v, buyer: v.buyer };
};
type Answer = { state: string; reason?: string };
const buy = async (p: Parameters<typeof P.purchase>[0]) => {
  const r = await P.purchase(p);
  if (r.state !== "bought") throw new Error(`${r.state}: ${r.reason}`);
  return r;
};

// ── 1. Fresh owner and agent.
for (const a of [owner, agent]) await rpc("anvil_setBalance", [a, "0xde0b6b3a7640000"]);
const shop = await see(owner);
const jusd = { address: shop.token, abi: JUSD_ABI } as const;
const price = BigInt(shop.price);
const approve = async (v: bigint) => mined(await wallet.writeContract({ ...jusd, functionName: "approve", args: [shop.store, v] }));
await mined(await wallet.writeContract({ ...jusd, functionName: "mint", args: [owner, parseUnits("100", 6)] }));
check(!(await D.owner7702Status(owner)).upgraded, "a plain address is not upgraded, so the prepare route would refuse it");
const env = (await D.loadEnv()).environment as unknown as { DelegationManager: Address; implementations: { EIP7702StatelessDeleGatorImpl: Address } };
const authorization = await wallet.signAuthorization({ contractAddress: env.implementations.EIP7702StatelessDeleGatorImpl, executor: "self" });
await mined(await wallet.sendTransaction({ to: owner, authorizationList: [authorization] }));
check((await D.owner7702Status(owner)).upgraded, "the owner is a 7702 account");

// ── 2. The grant: two prices' worth plus a little, until an hour from now.
const cap = price * 2n + 1n;
await approve(cap);
const expiresAt = new Date(Date.now() + 3600_000);
const terms = P.storeTerms(shop.store, owner, expiresAt);
const sign = async (t: typeof terms) => {
  const d = await D.buildMandate(t);
  return { ...d, signature: await u.signTypedData(JSON.parse(JSON.stringify(await D.mandateTypedData(d)))) };
};
const signed = await sign(terms);
// What the tick hands over: the delegation as it comes back out of the saved row.
const stored = (d: unknown) => {
  const m = D.parseStoredMandate(JSON.parse(JSON.stringify({ ...(d as object), delegatorKind: "7702" })));
  if (m?.kind !== "signed-delegation") throw new Error("the saved row is not a signed delegation");
  return m.delegation;
};
check((await D.mandateFault(signed, terms)) === null, "the server accepts the delegation it built", `${signed.caveats.length} limits`);
const at = await see(owner);
check(P.budgetOf(at.buyer) === cap, "the budget is the allowance read from the chain", at.buyer.allowance);

// ── 3. What the server must not record.
const other = privateKeyToAccount(generatePrivateKey());
const faults: [string, Parameters<typeof D.mandateFault>, RegExp][] = [
  ["a longer expiry than was signed", [signed, P.storeTerms(shop.store, owner, new Date(Date.now() + 7200_000))], /limits are not/],
  ["another store", [signed, P.storeTerms(other.address, owner, expiresAt)], /limits are not/],
  ["a limit taken out", [{ ...signed, caveats: signed.caveats.slice(1) }, terms], /limits are not/],
  ["another owner", [signed, P.storeTerms(shop.store, other.address, expiresAt)], /not the owner/],
  ["another delegate", [{ ...signed, delegate: other.address }, terms], /not this agent/],
  ["someone else's signature", [{ ...signed, signature: await other.signTypedData(JSON.parse(JSON.stringify(await D.mandateTypedData(signed)))) }, terms], /signed by/],
  ["a signature of the wrong length", [{ ...signed, signature: "0x1234" }, terms], /65 bytes/],
  ["a signature with v = 0", [{ ...signed, signature: `${signed.signature.slice(0, 130)}00` as Hex }, terms], /canonical/],
];
for (const [what, args, want] of faults) {
  const f = await D.mandateFault(...args);
  check(want.test(f ?? ""), `refused before saving: ${what}`, f);
}

// ── 4. One purchase. This is the step's own check.
const mandate = stored(signed);
const one = { mandate, store: shop.store, itemId: CARROT.id, quantity: 1, maxPrice: price };
const [before, agentBefore, shopBefore] = [await see(owner), await see(agent), await see(shop.store)];
const sim = await P.simulatePurchase(one);
check(sim.ok, "the purchase passes a dry run", sim.ok ? "" : sim.reason);
const paid = await buy(one);
check(paid.paid === price, "the Store's own receipt says the price was paid", paid.hash);
const [after, agentAfter, shopAfter] = [await see(owner), await see(agent), await see(shop.store)];
check(BigInt(after.buyer.carrots) - BigInt(before.buyer.carrots) === 1n, "the item is at the owner's address", after.buyer.carrots);
check(agentAfter.buyer.jusd === agentBefore.buyer.jusd && agentAfter.buyer.carrots === "0", "the agent's jUSD did not change, and it holds no item", agentAfter.buyer.jusd);
check(BigInt(before.buyer.jusd) - BigInt(after.buyer.jusd) === price && BigInt(shopAfter.buyer.jusd) - BigInt(shopBefore.buyer.jusd) === price, "the price went from the owner straight to the Store");
check(P.budgetOf(after.buyer) === cap - price, "the budget left went down by the price", after.buyer.allowance);

// ── 5. What the chain refuses, with the reason it gives.
const abi = parseAbi(["function transfer(address,uint256)", "function setPrice(uint256,uint128)"]);
const no = async (label: string, work: Promise<Answer>, want: RegExp) => {
  const r = await work;
  check(r.state === "refused" && want.test(r.reason ?? ""), `refused on chain: ${label}`, `${r.state}: ${r.reason ?? ""}`.slice(0, 140));
};
await no("a price over the limit", P.purchase({ ...one, maxPrice: price - 1n }), /price above maxPrice/);
await no("sending the owner's jUSD to the agent", D.redeemMandateCall(mandate, { target: shop.token, callData: encodeFunctionData({ abi, functionName: "transfer", args: [agent, 1n] }) }), /AllowedTargetsEnforcer/);
await no("another function of the Store", D.redeemMandateCall(mandate, { target: shop.store, callData: encodeFunctionData({ abi, functionName: "setPrice", args: [1n, 1n] }) }), /AllowedMethodsEnforcer/);
await no("after the deadline", P.purchase({ ...one, mandate: stored(await sign(P.storeTerms(shop.store, owner, new Date(Date.now() - 3600_000)))) }), /TimestampEnforcer/);
await buy(one);
await no("a third purchase with the budget used up", P.purchase(one), /ERC20InsufficientAllowance/);

// ── 6. The owner turns it off. A fresh allowance doesn't bring it back.
await approve(cap);
check((await P.simulatePurchase(one)).ok, "with a new allowance it would pass again");
const off = (await D.disableDelegationCall({ kind: "signed-delegation", delegation: mandate, delegatorKind: "7702" }, owner))!;
await mined(await wallet.sendTransaction({ to: off.to, data: off.data }));
check(await D.isDelegationDisabled(off.to, off.delegationHash), "the delegation is disabled on chain");
await no("after the owner disabled it", P.purchase(one), /CannotUseADisabledDelegation/);
await approve(0n);
const end = [await see(owner), await see(agent)];
check(end[0].buyer.carrots === "2" && end[1].buyer.jusd === "0" && end[0].buyer.allowance === "0", "at the end: 2 items with the owner, 0 jUSD with the agent, no allowance");

console.log(failures ? `\n${checks - failures}/${checks} passed, ${failures} FAILED` : `\n${checks}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
