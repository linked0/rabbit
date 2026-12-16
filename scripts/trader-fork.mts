// What the Trading Agent's fork scripts share: the guards, a throwaway agent and throwaway owners. Import it first.
//   docker run --rm -d --name trader-scratch -p 127.0.0.1:0:5432 -e POSTGRES_PASSWORD=scratch -e POSTGRES_DB=trader_scratch postgres:16
//   export DATABASE_URL=postgresql://postgres:scratch@127.0.0.1:<its port>/trader_scratch
//   export NODE_OPTIONS="--require ./scripts/trader-no-env.cjs"
//   npx prisma db push --skip-generate && npx tsx scripts/trader-….mts
//   docker stop trader-scratch
//
// Safety rules: the fork guard first; only fresh in-memory keys sign; ETH comes from anvil_setBalance and jUSD from the
// token's open mint; no .env is read; rabbit's rows go to a scratch database. The Verex API on :4000 is jay's, so the
// throwaway owners' few orders and trades stay in his local Verex.
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, erc20Abi, http, parseAbi, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const RPC = "http://127.0.0.1:8545";
if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs");
const db = new URL(process.env.DATABASE_URL ?? "x://unset/unset");
if (db.hostname !== "127.0.0.1" || !db.pathname.includes("scratch")) throw new Error("database guard: DATABASE_URL must name a scratch database on 127.0.0.1");

export async function rpc<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result as T;
}
if ((await rpc<string>("eth_chainId")) !== "0xaa36a7") throw new Error("fork guard: not chain 11155111");
if (!(await rpc<string>("web3_clientVersion")).startsWith("anvil/")) throw new Error("fork guard: not anvil");
Object.assign(process.env, { APP_MODE: "local", ANVIL_RPC_URL: RPC, VEREX_API_URL: "http://127.0.0.1:4000", AGENT_PRIVATE_KEY: generatePrivateKey() });

const { exchange: ex } = await import("@verex/sdk");
const { openTrader } = await import("../lib/trader-approval.ts");
const { verex } = await import("../lib/verex-client.ts");
const opened = await openTrader();
if (!opened.ok) throw new Error(`the Trading Agent isn't available: ${opened.reason}`);
export const c = opened;
const ctf = (await verex.config()).ctf!;
const chain = defineChain({ id: 11155111, name: "sepolia-fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
export const pub = createPublicClient({ chain, transport: http(RPC) });

let checks = 0;
let failures = 0;
export function check(ok: boolean, label: string, detail: unknown = "") {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail === "" ? "" : ` — ${detail}`}`);
}
export function finish(): never {
  console.log(`\n${checks - failures}/${checks} passed`);
  process.exit(failures ? 1 : 0);
}
export const until = async (what: string, ok: () => Promise<boolean> | boolean, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 400))) if (await ok()) return;
  throw new Error(`timed out waiting for ${what}`);
};
export const refused = async (work: Promise<unknown>) => work.then(() => "IT PASSED", (e: { message: string; status?: number }) => `${e.status} ${e.message}`);

const tokensAbi = parseAbi(["function balanceOf(address, uint256) view returns (uint256)"]);
export async function holds(who: Address, tokenId: string) {
  const [cash, tokens, eth, sent] = await Promise.all([
    pub.readContract({ address: c.jusd, abi: erc20Abi, functionName: "balanceOf", args: [who] }),
    pub.readContract({ address: ctf, abi: tokensAbi, functionName: "balanceOf", args: [who, BigInt(tokenId)] }),
    pub.getBalance({ address: who }),
    pub.getTransactionCount({ address: who }),
  ]);
  return { cash, tokens, eth, sent };
}

/// A fresh owner with 100 jUSD, 20 of it open to the exchange.
export async function newOwner() {
  const account = privateKeyToAccount(generatePrivateKey());
  const wallet = createWalletClient({ account, chain, transport: http(RPC) });
  const send = async (to: Address, data: Hex) => {
    const hash = await wallet.sendTransaction({ to, data });
    if ((await pub.waitForTransactionReceipt({ hash })).status !== "success") throw new Error(`reverted: ${hash}`);
    return hash;
  };
  const allow = (amount: string) => send(c.jusd, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [c.exchange, parseUnits(amount, 6)] }));
  await rpc("anvil_setBalance", [account.address, "0xde0b6b3a7640000"]);
  await send(c.jusd, encodeFunctionData({ abi: parseAbi(["function mint(address to, uint256 amount)"]), args: [account.address, parseUnits("100", 6)] }));
  await allow("20");
  return {
    address: account.address, send, allow,
    setAgent: (cap: string, minutes: number) =>
      send(c.exchange, ex.encodeSetAgent({ agent: c.agent, cap: parseUnits(cap, 6), expiry: minutes ? BigInt(Math.floor(Date.now() / 1000) + minutes * 60) : 0n })),
    left: async () => (await ex.agentLimits(pub, c.exchange, account.address, c.agent)).remaining,
  };
}
