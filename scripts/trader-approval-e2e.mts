// Trading Agent B4 (2026-12-15): an owner approves the agent on Verex's exchange, rabbit reads the limit from the chain
// and records the approval, and Revoke clears it.
//
// Run from the rabbit root, against the local Sepolia fork on :8545, the Verex API on :4000 and a throwaway Postgres:
//   docker run --rm -d --name trader-scratch -p 127.0.0.1:0:5432 -e POSTGRES_PASSWORD=scratch -e POSTGRES_DB=trader_scratch postgres:16
//   export DATABASE_URL=postgresql://postgres:scratch@127.0.0.1:<its port>/trader_scratch
//   export NODE_OPTIONS="--require ./scripts/trader-no-env.cjs"
//   npx prisma db push --skip-generate && npx tsx scripts/trader-approval-e2e.mts
//   docker stop trader-scratch
//
// Safety rules this script keeps (the same as store-mandate-e2e.mts):
//   - Fork guard first: loopback RPC, eth_chainId 0xaa36a7, web3_clientVersion "anvil/…".
//   - Only fresh in-memory keys sign. ETH comes from anvil_setBalance, jUSD from the token's open mint.
//   - The agent is a fresh key too: rabbit's real one stays out of this.
//   - It never reads .env (Prisma would, so it refuses to start without trader-no-env.cjs) and writes only to a
//     database whose name says "scratch".
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, erc20Abi, http, parseAbi, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const RPC = "http://127.0.0.1:8545";
if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs");
const db = new URL(process.env.DATABASE_URL ?? "x://unset/unset");
if (db.hostname !== "127.0.0.1" || !db.pathname.includes("scratch")) throw new Error("database guard: DATABASE_URL must name a scratch database on 127.0.0.1");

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

// The modules read these when first used.
Object.assign(process.env, { APP_MODE: "local", ANVIL_RPC_URL: RPC, VEREX_API_URL: "http://127.0.0.1:4000", AGENT_PRIVATE_KEY: generatePrivateKey() });
const names = Object.keys(process.env).length;
const { exchange: ex } = await import("@verex/sdk");
const { readTrader, recordApproval } = await import("../lib/trader-approval.ts");
const { agentAddress } = await import("../lib/agent-wallet.ts");
const { prisma } = await import("../lib/db.ts");
check(Object.keys(process.env).length === names, "importing rabbit's modules loaded no .env");

const chain = defineChain({ id: 11155111, name: "sepolia-fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: http(RPC) });
const owner = privateKeyToAccount(generatePrivateKey());
const agent = agentAddress();
const wallet = createWalletClient({ account: owner, chain, transport: http(RPC) });
const send = async (to: Address, data: Hex) => {
  const hash = await wallet.sendTransaction({ to, data });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`reverted: ${hash}`);
  return hash;
};
const see = async () => {
  const v = await readTrader(owner.address);
  if (!v.ok || !v.owner) throw new Error(`can't read: ${v.ok ? "no owner" : v.reason}`);
  return { ...v, owner: v.owner };
};
const refused = async (work: Promise<unknown>) => work.then(() => "IT PASSED", (e: { message: string; status?: number }) => `${e.status} ${e.message}`);
const rows = () => prisma.traderApproval.findMany({ where: { owner: owner.address }, orderBy: { createdAt: "asc" } });
const inAnHour = () => BigInt(Math.floor(Date.now() / 1000) + 3600);

try {
  // ── 1. A fresh owner.
  await rpc("anvil_setBalance", [owner.address, "0xde0b6b3a7640000"]);
  const first = await see();
  const setAgent = (cap: string, expiry: bigint) => send(first.exchange, ex.encodeSetAgent({ agent, cap: parseUnits(cap, 6), expiry }));
  check(first.agent === agent, "the page names this server's agent");
  check(first.owner.remaining === "0" && first.owner.expiry === 0 && !first.owner.recorded, "a new owner has no approval");
  check(first.owner.accountOk && first.owner.hasGas && first.owner.allowance === "0", "a plain account is accepted; its allowance to the exchange is 0");
  const mint = await send(first.jusd, encodeFunctionData({ abi: parseAbi(["function mint(address to, uint256 amount)"]), args: [owner.address, parseUnits("100", 6)] }));
  await send(first.jusd, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [first.exchange, parseUnits("6", 6)] }));
  const funded = await see();
  check(funded.owner.jusd === "100000000" && funded.owner.allowance === "6000000", "jUSD and the allowance are read from the chain", `${funded.owner.jusd} / ${funded.owner.allowance}`);

  // ── 2. The approval.
  const expiry = inAnHour();
  const approveTx = await setAgent("6", expiry);
  const unrecorded = await see();
  check(unrecorded.owner.remaining === "6000000" && unrecorded.owner.expiry === Number(expiry), "the cap and the expiry are on the chain");
  check(unrecorded.owner.recorded === null, "and the page can tell it isn't recorded yet");
  const a = await recordApproval(approveTx);
  const again = await recordApproval(approveTx);
  const recorded = await see();
  check(recorded.owner.recorded?.capJusd === 6, "recorded, with the cap from the event", recorded.owner.recorded?.capJusd);
  const [row, ...more] = await rows();
  check(again.id === a.id && more.length === 0, "recording the same transaction twice keeps one row");
  check(row?.agent === agent && row.exchange === first.exchange && row.setTxHash === approveTx && row.expiresAt.getTime() === Number(expiry) * 1000, "the row names the agent, the exchange, the transaction and the expiry");

  // ── 3. What can't be recorded.
  check((await refused(recordApproval(mint))).startsWith("400"), "a transaction that approves nobody → 400");
  check((await refused(recordApproval(`0x${"ab".repeat(32)}`))).startsWith("404"), "a transaction the chain doesn't know → 404");
  const other = privateKeyToAccount(generatePrivateKey()).address;
  const otherTx = await send(first.exchange, ex.encodeSetAgent({ agent: other, cap: 1_000_000n, expiry }));
  check((await refused(recordApproval(otherTx))).startsWith("400"), "an approval of some other agent → 400");

  // ── 4. Approving again replaces the first one.
  const expiry2 = expiry + 60n;
  const second = await setAgent("2.5", expiry2);
  check((await see()).owner.recorded === null, "until it is recorded, the old row is not shown as the current one");
  check((await refused(recordApproval(`${approveTx}`))).startsWith("409"), "the replaced transaction can't come back → 409");
  await recordApproval(second);
  check((await see()).owner.recorded?.capJusd === 2.5, "the new approval is the current one");

  // ── 5. Revoke.
  const revokeTx = await setAgent("0", 0n);
  const r = await recordApproval(revokeTx);
  const gone = await see();
  check(r.revoked && gone.owner.remaining === "0" && gone.owner.expiry === 0 && !gone.owner.recorded, "Revoke clears the approval on the chain and on the page");
  const all = await rows();
  check(all.length === 2 && !all[0].revokedAt && Boolean(all[1].revokedAt) && all[1].revokeTxHash === revokeTx, "only the current row is marked as revoked");
  const third = await setAgent("1", expiry2 + 60n);
  check((await refused(recordApproval(revokeTx))).startsWith("409"), "an old revoke can't close a newer approval → 409");
  await recordApproval(third);
  check((await see()).owner.recorded?.capJusd === 1, "approving after a revoke works");
  await setAgent("0", 0n);

  // ── 6. The agent did nothing on the chain.
  const [sent, eth] = await Promise.all([pub.getTransactionCount({ address: agent }), pub.getBalance({ address: agent })]);
  check(sent === 0 && eth === 0n, "the agent sent no transaction and holds no ETH");
} finally {
  await prisma.$disconnect();
}
console.log(`\n${checks - failures}/${checks} passed`);
process.exit(failures ? 1 : 0);
