import { erc20Abi, getAddress, parseAbi, parseUnits, type Address, type Hex, type PublicClient, type WalletClient } from "viem";
import { limitAmountsE6 } from "@verex/sdk";
import { CTF_REDEEM_ABI, redeemPositionsCall } from "@verex/wallet/external-redeem";
import { buildLimitOrder, orderToWire, readOrderNonce, signCancel, signLimitOrder, type ReadySigner } from "@verex/wallet/wallet-signing";
import { selfAccount, DEFAULT_DELEGATOR_7702 } from "@verex/wallet/trading-account";
import { jyveFor, planBuy, planSell, slipped, withSlack, type Book, type Config, type DeskMarket, type Label, type Plan } from "./town-desk";

// 홀의 창구에서 단추 하나로 하는 일 (jay, 2027-01-01: "사용자가 JYVE를 jUSD로 브릿지하고, 디파짓하는거를 다 해줘 … 일괄 처리할 수 있도록").
//   1. gift     JYVE 나 가스가 모자라면 토끼에게서 받는다 (/api/town/fund)
//   2. swap     모자라는 jUSD 만큼만 devnet 의 JYVE/jUSD 풀에서 바꾼다
//   3. deposit  Verex 거래소가 이 지갑의 jUSD 를 쓰도록 한도를 연다. Verex 는 돈을 맡아 두지 않으므로 이것이 디파짓에 해당한다
//   4. order    지금 나와 있는 호가에 바로 닿는 값으로 주문에 서명해 보낸다. 서명한 주문은 Verex 의 운영자가 체인에 올리고 가스도 낸다
//   5. settle   체인에서 정산이 끝날 때까지 기다린다
// 지갑의 키는 이 브라우저나 확장 밖으로 나가지 않는다. 서명할 내용은 Verex 화면과 같은 꾸러미(@verex/wallet)가 만든다.

export type Step = "gift" | "swap" | "deposit" | "order" | "settle";
export type Say = (step: Step, state: "doing" | "done" | "skip", hash?: Hex) => void;
/** `short`: not enough JYVE even after the gift. `moved`: the price left what she saw. `thin`: nobody is on the other side. `refused`: the wallet didn't sign.
 *  `unsettled`: the order was taken but the chain hasn't confirmed it. `busy`: too many orders. `closed`: Verex takes no orders on it now. */
export type Trouble = "short" | "moved" | "thin" | "refused" | "unsettled" | "failed" | "busy" | "closed" | "nothing" | "off";
export class DeskError extends Error { constructor(readonly why: Trouble, readonly hash?: Hex) { super(why); } }

/** What the steps need from outside: her wallet on the devnet, a reader of the same chain, the site's door to Verex, and the rabbit's gift. */
export type Desk = {
  config: Config; pool: Address; jyve: Address; me: Address; wallet: WalletClient; read: PublicClient;
  api: (method: "GET" | "POST" | "DELETE", path: string, body?: object) => Promise<{ status: number; json: unknown }>;
  gift: () => Promise<boolean>; wait?: (ms: number) => Promise<void>;
};
/** `cut`: somebody else was quicker for part of it, so less was traded than planned and the rest was cancelled. */
export type Done = { shares: number; jusd: number; hash?: Hex; cut?: boolean };

const poolAbi = parseAbi(["function jyveReserve() view returns (uint256)", "function jusdReserve() view returns (uint256)", "function swapJyveForJusd(uint256 jyveIn, uint256 minJusdOut) returns (uint256)"]);
const ctfAbi = parseAbi(["function setApprovalForAll(address operator, bool approved)", "function isApprovedForAll(address owner, address operator) view returns (bool)"]);
const GAS = 2_000_000_000_000_000n; // 0.002 ETH. 승인 둘과 환전 하나에 넉넉하다
/** What Verex may spend from her wallet once it is asked: 1,000 jUSD, never an endless amount. */
export const LIMIT = 1_000_000_000n;
const SETTLE = 45, EVERY = 2_000; // 정산을 묻는 횟수와 사이(ms)

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The signer that @verex/wallet's own functions expect, made from Alice's wallet: she trades as herself, with a plain signature. */
function signerOf(d: Desk): ReadySigner {
  const exchange = getAddress(d.config.exchange!), owner = { kind: "local" as const, address: d.me };
  return { config: { ...(d.config as unknown as ReadySigner["config"]), exchange, ctf: getAddress(d.config.ctf!), jusd: getAddress(d.config.jusd!) }, domain: { chainId: d.config.chainId, verifyingContract: exchange },
    walletClient: d.wallet, publicClient: d.read, owner, tradingAccount: selfAccount(owner, "0x", DEFAULT_DELEGATOR_7702).account };
}
/** Was it the person (or the wallet) who said no? viem wraps the wallet's own answer, so the whole chain of causes is looked through. */
export function saidNo(e: unknown): boolean {
  for (let x = e as { code?: number; name?: string; cause?: unknown } | undefined, i = 0; x && i < 8; x = x.cause as typeof x, i++) if (x.code === 4001 || x.name === "UserRejectedRequestError") return true;
  return false;
}
/** Sends one call from her wallet and waits until it is in a block. */
async function send(d: Desk, call: { address: Address; abi: readonly unknown[]; functionName: string; args: readonly unknown[] }): Promise<Hex> {
  let hash: Hex;
  try { const { request } = await d.read.simulateContract({ ...call, account: d.wallet.account! } as never); hash = await d.wallet.writeContract(request as never); }
  catch (e) { throw new DeskError(saidNo(e) ? "refused" : "failed"); }
  const r = await d.read.waitForTransactionReceipt({ hash, timeout: 60_000, pollingInterval: 1_000 }).catch(() => null);
  if (r?.status !== "success") throw new DeskError("failed", hash);
  return hash;
}

const purse = async (d: Desk) => {
  const token = (address: Address) => ({ address, abi: erc20Abi } as const), jusd = getAddress(d.config.jusd!), exchange = getAddress(d.config.exchange!);
  const [eth, jyve, cash, open, lent] = await Promise.all([
    d.read.getBalance({ address: d.me }), d.read.readContract({ ...token(d.jyve), functionName: "balanceOf", args: [d.me] }), d.read.readContract({ ...token(jusd), functionName: "balanceOf", args: [d.me] }),
    d.read.readContract({ ...token(jusd), functionName: "allowance", args: [d.me, exchange] }), d.read.readContract({ ...token(d.jyve), functionName: "allowance", args: [d.me, d.pool] }),
  ]);
  return { eth, jyve, cash, open, lent };
};
export const reserves = async (read: PublicClient, pool: Address) => {
  const [jyve, jusd] = await Promise.all([read.readContract({ address: pool, abi: poolAbi, functionName: "jyveReserve" }), read.readContract({ address: pool, abi: poolAbi, functionName: "jusdReserve" })]);
  return { jyve, jusd };
};
export async function readBook(d: Pick<Desk, "api">, slug: string, label: Label): Promise<Book> {
  const r = await d.api("GET", `/markets/${encodeURIComponent(slug)}/book?outcome=${label}`), b = r.json as Partial<Book> | null;
  if (r.status !== 200 || !Array.isArray(b?.asks) || !Array.isArray(b?.bids)) throw new DeskError("off");
  return b as Book;
}

/** Signs the order, hands it to Verex, takes back whatever didn't fill at once, and waits for the chain. */
async function trade(d: Desk, m: DeskMarket, label: Label, side: "BUY" | "SELL", plan: Plan, say: Say): Promise<Done> {
  const s = signerOf(d); say("order", "doing");
  const order = buildLimitOrder({ tokenId: m.sides[label].token, side, amount: plan.shares, price: plan.price, maker: d.me, signer: d.me, signatureType: 0, nonce: await readOrderNonce(s, d.me) });
  const signed = await signLimitOrder(s, order).catch((e) => { throw new DeskError(saidNo(e) ? "refused" : "failed"); });
  const r = await d.api("POST", "/orders", { slug: m.slug, outcome: label, side, type: "limit", amount: plan.shares, price: plan.price, signedOrder: orderToWire(signed) });
  if (r.status === 429) throw new DeskError("busy");
  if (r.status !== 200 && r.status !== 201) throw new DeskError(/not open|closed|disabled|paused/i.test(String((r.json as { error?: string } | null)?.error)) ? "closed" : "failed");
  const got = r.json as { orderId: string; totalTokens: number; totalJusd: number; restingSize: number; jobId: string | null };
  // 바로 체결되지 않고 남은 몫은 거둔다. 그대로 두면 나중에 앨리스가 모르는 사이에 체결될 수 있다
  if (got.restingSize > 0) { const c = await signCancel(s, got.orderId).catch(() => null); if (c) await d.api("DELETE", `/orders/${encodeURIComponent(got.orderId)}`, c).catch(() => null); }
  if (!(got.totalTokens > 0)) throw new DeskError("moved");
  say("order", "done"); say("settle", "doing");
  let hash: Hex | undefined;
  for (let i = 0; got.jobId && i < SETTLE; i++) {
    const j = (await d.api("GET", `/jobs/${encodeURIComponent(got.jobId)}`).catch(() => null))?.json as { status?: string; result?: { txHash?: Hex; txHashes?: Hex[] } } | null;
    hash = j?.result?.txHashes?.[0] ?? j?.result?.txHash ?? hash;
    if (j?.status === "CONFIRMED") { say("settle", "done", hash); return { shares: got.totalTokens, jusd: got.totalJusd, hash, ...(got.restingSize > 0 && { cut: true }) }; }
    if (j?.status === "FAILED") throw new DeskError("failed", hash);
    await (d.wait ?? pause)(EVERY);
  }
  throw new DeskError("unsettled", hash);
}

/** Buys: everything from the JYVE in her wallet to shares in hand, for at most `stake` jUSD. `shown` is the price she was looking at. */
export async function buy(d: Desk, m: DeskMarket, label: Label, stake: number, shown: number, say: Say): Promise<Done> {
  const plan = planBuy((await readBook(d, m.slug, label)).asks, stake);
  if (!plan) throw new DeskError("thin");
  if (slipped(shown, plan.price)) throw new DeskError("moved");
  const need = limitAmountsE6("BUY", parseUnits(plan.shares.toFixed(6), 6), plan.price).jusdE6;
  let p = await purse(d);
  const pool = await reserves(d.read, d.pool), lack = need > p.cash ? need - p.cash : 0n, exact = jyveFor(lack, pool); if (exact === null) throw new DeskError("short");
  const pay = lack ? withSlack(exact) : 0n, sends = lack > 0n || p.open < need;
  if (p.jyve < pay || (sends && p.eth < GAS)) {
    say("gift", "doing"); await d.gift(); p = await purse(d);
    if (p.jyve < pay || (sends && p.eth < GAS)) throw new DeskError("short");
    say("gift", "done");
  } else say("gift", "skip");
  if (lack) {
    say("swap", "doing");
    if (p.lent < pay) await send(d, { address: d.jyve, abi: erc20Abi, functionName: "approve", args: [d.pool, pay] });
    say("swap", "done", await send(d, { address: d.pool, abi: poolAbi, functionName: "swapJyveForJusd", args: [pay, lack] }));
  } else say("swap", "skip");
  if (p.open < need) { say("deposit", "doing"); say("deposit", "done", await send(d, { address: getAddress(d.config.jusd!), abi: erc20Abi, functionName: "approve", args: [getAddress(d.config.exchange!), need > LIMIT ? need : LIMIT] })); }
  else say("deposit", "skip");
  return trade(d, m, label, "BUY", plan, say);
}

/** Her gas, from the rabbit when it has run out. */
const fuel = async (d: Desk) => { if ((await d.read.getBalance({ address: d.me })) >= GAS) return; await d.gift(); if ((await d.read.getBalance({ address: d.me })) < GAS) throw new DeskError("short"); };

/** Sells shares back to the offers there are now. */
export async function sell(d: Desk, m: DeskMarket, label: Label, shares: number, shown: number, say: Say): Promise<Done> {
  const plan = planSell((await readBook(d, m.slug, label)).bids, shares);
  if (!plan) throw new DeskError("thin");
  if (slipped(shown, plan.price)) throw new DeskError("moved");
  const ctf = getAddress(d.config.ctf!), exchange = getAddress(d.config.exchange!);
  if (await d.read.readContract({ address: ctf, abi: ctfAbi, functionName: "isApprovedForAll", args: [d.me, exchange] })) say("deposit", "skip");
  else { say("deposit", "doing"); await fuel(d); say("deposit", "done", await send(d, { address: ctf, abi: ctfAbi, functionName: "setApprovalForAll", args: [exchange, true] })); }
  return trade(d, m, label, "SELL", plan, say);
}

/** After the result is in: turns the winning shares into jUSD, $1 each, and tells Verex so that its record agrees. */
export async function redeem(d: Desk, slug: string, say: Say): Promise<Done> {
  const r = await d.api("GET", `/markets/${encodeURIComponent(slug)}`), m = r.json as { conditionId?: Hex; yesTokenId?: string; noTokenId?: string } | null;
  if (r.status !== 200 || !/^0x[0-9a-fA-F]{64}$/.test(m?.conditionId ?? "") || !m?.yesTokenId || !m.noTokenId) throw new DeskError("off");
  const ctf = getAddress(d.config.ctf!), jusd = getAddress(d.config.jusd!), held = (id: string) => d.read.readContract({ address: ctf, abi: CTF_REDEEM_ABI, functionName: "balanceOf", args: [d.me, BigInt(id)] });
  const [ready, yes, no] = await Promise.all([d.read.readContract({ address: ctf, abi: CTF_REDEEM_ABI, functionName: "payoutDenominator", args: [m.conditionId!] }), held(m.yesTokenId), held(m.noTokenId)]);
  if (ready === 0n) throw new DeskError("closed");
  if (yes + no === 0n) throw new DeskError("nothing");
  say("settle", "doing"); await fuel(d);
  const cash = () => d.read.readContract({ address: jusd, abi: erc20Abi, functionName: "balanceOf", args: [d.me] }), before = await cash(), call = redeemPositionsCall({ ctf, jusd }, m.conditionId!);
  let hash: Hex;
  try { await d.read.call({ account: d.me, to: call.to, data: call.data }); hash = await d.wallet.sendTransaction({ account: d.wallet.account!, chain: d.wallet.chain, to: call.to, data: call.data }); } catch (e) { throw new DeskError(saidNo(e) ? "refused" : "failed"); }
  const done = await d.read.waitForTransactionReceipt({ hash, timeout: 60_000, pollingInterval: 1_000 }).catch(() => null);
  if (done?.status !== "success") throw new DeskError("failed", hash);
  for (const ms of [0, 1500, 3000]) { if (ms) await (d.wait ?? pause)(ms); const t = await d.api("POST", "/redeem", { slug, address: d.me, txHash: hash }).catch(() => null); if (t && t.status < 500) break; }
  say("settle", "done", hash);
  return { shares: Number(yes + no) / 1e6, jusd: Number((await cash()) - before) / 1e6, hash };
}

/** Is the address that Verex gives really what the devnet's pool pays out in? Read once, before the desk opens. */
export const poolPays = async (read: PublicClient, pool: Address, jusd: string) => same(await read.readContract({ address: pool, abi: parseAbi(["function jusd() view returns (address)"]), functionName: "jusd" }), jusd);
