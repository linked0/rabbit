// Verex on this site, one full round through the gate (2026-12-20): a fresh key gets test jUSD, approves without gas,
// rests a limit order, sees it under its open orders, cancels it with a signature, buys at the price that fills now,
// sees the position, and redeems a win.
//
// Run from the rabbit root, against a running rabbit and the local Sepolia fork on :8545:
//   npx tsx scripts/verex-e2e.mts [http://localhost:3100]
//
// Safety rules this script keeps (the same as store-mandate-e2e.mts):
//   - Fork guard first: the chain that /config names must be a loopback "anvil/…" node with chain id 0xaa36a7.
//   - Only a fresh in-memory key signs. It never reads .env.
//   - Every call to Verex goes through /api/verex on the site, as a visitor's browser makes it.
import { encodeFunctionData, parseAbi, type Address, type Hex } from "viem";
import { cancelOrderSigned, configureApi, getBookSnapshot, getConfig, getMarketBrowser, getMarkets, getOpenOrdersByAddress, getWallet, postFaucet, postSignedOrder, waitForJob } from "@verex/wallet/api";
import { createLocalWallet } from "@verex/wallet/local-wallet";
import { chainReads, deriveTradingAccount, smartWalletConfig, type WalletOwner } from "@verex/wallet/trading-account";
import { APPROVE_JUSD_E6, adapterFor, capabilitiesFor, kindContext } from "@verex/wallet/wallet-kinds";
import { buildLimitOrderFor, orderToWire } from "@verex/wallet/wallet-signing";

const SITE = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
configureApi({ browser: `${SITE}/api/verex`, server: `${SITE}/api/verex` });

let failures = 0;
const check = (ok: boolean, label: string, detail: unknown = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail === "" ? "" : ` — ${detail}`}`);
};

const config = await getConfig();
const RPC = config.rpcUrl ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\/?$/.test(RPC)) throw new Error("fork guard: Verex is not on a local chain");
const rpc = async <T = unknown>(method: string, params: unknown[] = []): Promise<T> => {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result as T;
};
if ((await rpc<string>("eth_chainId")) !== "0xaa36a7") throw new Error("fork guard: not chain 11155111");
if (!(await rpc<string>("web3_clientVersion")).startsWith("anvil/")) throw new Error("fork guard: not anvil");

// The package keeps the browser wallet's key in localStorage. Here that is this process's memory.
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k),
} });
const me = await createLocalWallet();
const owner: WalletOwner = { kind: "local", address: me };
const cfg = smartWalletConfig(config);
const derive = async () => (await deriveTradingAccount({ owner, stored: "self", cfg, reads: chainReads(cfg) })).account;
const context = async () => kindContext({ owner, provider: null, tradingAccount: await derive() });
const adapter = async () => adapterFor(await derive(), capabilitiesFor(owner));

// ── 1. Money and the one approval.
const paid = await postFaucet({ address: me });
if ("error" in paid) throw new Error(`faucet: ${paid.error}`);
check(paid.jusd === 1000, "a fresh wallet gets 1,000 test jUSD");
await (await adapter()).setup(await context(), () => {}, { steps: ["jusd", "ctf"], jusdAmountE6: APPROVE_JUSD_E6 });
const ready = await (await adapter()).needsSetup(await context());
check(ready.ctfApproved && ready.allowance >= APPROVE_JUSD_E6 && BigInt(await rpc<string>("eth_getBalance", [me, "latest"])) === 0n, "it approved trading once and paid no gas");

// ── 2. An order that waits, and its cancel.
const market = (await getMarkets()).find((m) => m.status === "OPEN" && (!m.closesAt || Date.parse(m.closesAt) > Date.now()));
if (!market) throw new Error("no open market");
const yes = market.outcomes.find((o) => o.label === "Yes")!;
const place = async (shares: number, price: number) => {
  const ctx = await context();
  const unsigned = await buildLimitOrderFor(ctx.signer, { tokenId: yes.tokenId, side: "BUY", amount: shares, price });
  const signed = await (await adapter()).signOrder(ctx, unsigned);
  return postSignedOrder({ slug: market.slug, outcome: "Yes", side: "BUY", amount: shares, price, signedOrder: orderToWire(signed.order), ...(signed.owner ? { owner: signed.owner } : {}) });
};
const resting = await place(5, 0.01);
check(resting.restingSize === 5 && resting.totalTokens === 0, `a buy at 1¢ rests in ${market.slug}`);
const [open] = await getOpenOrdersByAddress(me, market.slug);
check(Number(open?.size) === 5, "it is listed under the wallet's open orders");
const stranger = await cancelOrderSigned(open.id, { address: me, signature: `0x${"11".repeat(65)}` as Hex, deadline: String(Math.floor(Date.now() / 1000) + 600) }).then(() => "accepted", () => "refused");
check(stranger === "refused", "a cancel that the wallet didn't sign is refused");
const cancel = await (await adapter()).signCancel(await context(), open);
await cancelOrderSigned(open.id, cancel);
check((await getOpenOrdersByAddress(me, market.slug)).length === 0, "the signed cancel takes it off the book");

// ── 3. A buy that fills now.
const ask = (await getBookSnapshot(market.slug, "Yes"))?.asks[0];
if (!ask) throw new Error("nobody is selling");
const bought = await place(5, Math.ceil(ask.price * 100 - 1e-9) / 100);
check(bought.totalTokens === 5, "a buy at the best offer fills at once", `${bought.totalTokens} for $${bought.totalJusd.toFixed(2)}`);
const settled = bought.jobId ? await waitForJob(bought.jobId, { timeoutMs: 45_000 }) : null;
check(!!settled, "and settles on the chain");
const held = (await getWallet(me))?.positions.find((p) => p.slug === market.slug && p.outcome === "Yes");
check(held?.tokens === 5, "the portfolio shows 5 shares");

// ── 4. A win. A fresh wallet can't have one, so the fork lends it three winning shares of a decided market.
const ERC1155 = parseAbi(["function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes data)", "function balanceOf(address owner, uint256 id) view returns (uint256)"]);
const decided = (await getMarkets()).find((m) => m.status === "RESOLVED" && m.outcomes.some((o) => Number(o.price) === 1));
const winner = decided?.outcomes.find((o) => Number(o.price) === 1);
const bank = config.operator as Address;
const has = winner ? BigInt(await rpc<string>("eth_call", [{ to: config.ctf, data: encodeFunctionData({ abi: ERC1155, functionName: "balanceOf", args: [bank, BigInt(winner.tokenId)] }) }, "latest"])) : 0n;
if (decided && winner && has >= 3_000_000n) {
  await rpc("anvil_impersonateAccount", [bank]);
  try {
    const hash = await rpc<Hex>("eth_sendTransaction", [{ from: bank, to: config.ctf, data: encodeFunctionData({ abi: ERC1155, functionName: "safeTransferFrom", args: [bank, me, BigInt(winner.tokenId), 3_000_000n, "0x"] }) }]);
    for (let i = 0; i < 20 && !(await rpc("eth_getTransactionReceipt", [hash])); i++) await new Promise((r) => setTimeout(r, 500));
  } finally {
    await rpc("anvil_stopImpersonatingAccount", [bank]);
  }
  const before = (await getWallet(me))!.jusd;
  const won = await (await adapter()).redeem(await context(), { slug: decided.slug });
  check(won.jusdReceived === 3 && won.recorded, `redeeming three winning shares of ${decided.slug} pays 3 jUSD`);
  check(Math.abs((await getWallet(me))!.jusd - before - 3) < 1e-6, "and the balance shows it");
} else console.log("SKIP  no winning shares to lend on this fork, so redeeming wasn't tried");

check((await getMarketBrowser("no-such-market")) === null, "an unknown market is not found");
console.log(failures ? `${failures} FAILED` : "all passed");
process.exit(failures ? 1 : 0);
