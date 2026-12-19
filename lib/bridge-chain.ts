// Bridge & Swap 데모가 두 체인에서 읽고 쓰는 것 (2026-12-19). 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md A3, A4.
//   A 체인 — 새로 띄운 Anvil(31338). 발신 컨트랙트와 라우터 A 가 있고, 보낸 jUSD 는 라우터 A 에 잠긴다.
//   B 체인 — Sepolia 포크(11155111). 라우터 B, 수신 컨트랙트, Uniswap V3 의 jUSD·WETH 풀이 있다.
// 여기서는 아무것도 기억하지 않는다. 화면에 보이는 것은 모두 두 체인의 이벤트와 잔고에서 다시 읽는다.
import { decodeErrorResult, erc20Abi, formatUnits, parseAbi, parseEventLogs, type Address, type Hex } from "viem";
import { anvilGuard, deployed, DemoError, publicOf, tokenJson, write } from "./demo-local";

const URL_A = process.env.BRIDGE_CHAIN_A_RPC ?? "http://127.0.0.1:8546";
const URL_B = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const CHAIN_A = 31338;
const CHAIN_B = 11155111;
/// 메시지에 적는 두 체인의 번호. 체인링크가 진짜 체인에 붙인 번호(selector)가 아니라 체인 id 를 그대로 쓴다. 배포 스크립트와 같은 값이다.
export const SELECTOR_A = BigInt(CHAIN_A);
export const SELECTOR_B = BigInt(CHAIN_B);

export const ROUTER = parseAbi([
  "struct Message { bytes32 id; uint64 sourceChainSelector; address sender; address receiver; bytes data; uint256 amount; uint256 gasLimit; }",
  "event MessageSent(bytes32 indexed id, Message message)",
  "event MessageDelivered(bytes32 indexed id, uint256 minted)",
  "event MessageFailed(bytes32 indexed id, bytes reason)",
  "function deliver(Message m)",
  "error AlreadyDelivered(bytes32 id)",
  "error OnlyTheRelay()",
  "error NotEnoughGas()",
]);
const SENDER = parseAbi([
  "function quote(uint64 destChain, address receiver, uint256 amount, uint256 minOut) view returns (uint256)",
  "function bridgeAndSwap(uint64 destChain, address receiver, uint256 amount, uint256 minOut) payable returns (bytes32)",
  "error FeeTooLow(uint256 fee)",
]);
const RECEIVER = parseAbi(["event Paid(bytes32 indexed id, address indexed user, uint256 weth, uint256 jusd)", "error NotOurSender(uint64 chain, address sender)"]);
const JUSD = parseAbi(["function mint(address to, uint256 amount)", "function approve(address spender, uint256 amount) returns (bool)"]);
const POOL = parseAbi(["function slot0() view returns (uint160 sqrtPriceX96, int24, uint16, uint16, uint16, uint8, bool)"]);

export type Message = { id: Hex; sourceChainSelector: bigint; sender: Address; receiver: Address; data: Hex; amount: bigint; gasLimit: bigint };
type SideA = { jusd: Address; router: Address; sender: Address; otherSender: Address; user: Address };
type SideB = { jusd: Address; weth: Address; pool: Address; router: Address; receiver: Address; relay: Address; deploymentBlock: string };
export type Bridge = { a: SideA & { url: string }; b: SideB & { url: string } };

/// 두 체인이 이 컴퓨터의 Anvil 인지, 컨트랙트가 올라가 있는지 확인하고 주소를 돌려준다. 읽기 전에도 쓰기 전에도 이것부터 부른다.
export async function bridge(): Promise<Bridge> {
  await Promise.all([anvilGuard(URL_A, CHAIN_A), anvilGuard(URL_B, CHAIN_B)]);
  const a = tokenJson<{ bridgeDemo?: SideA }>("addresses.chain-a.json").bridgeDemo;
  const b = tokenJson<{ bridgeDemo?: SideB }>("addresses.fork.json").bridgeDemo;
  if (!a || !b) throw new DemoError("not-deployed", "the bridge demo isn't deployed yet", 503);
  await Promise.all([deployed(URL_A, a.jusd, a.router, a.sender, a.otherSender), deployed(URL_B, b.router, b.receiver, b.pool)]);
  return { a: { ...a, url: URL_A }, b: { ...b, url: URL_B } };
}

// ── 읽기 ──────────────────────────────────────────────────────────────────────────────

/// A 의 라우터가 낸 MessageSent. A 는 빈 체인에서 시작했으므로 처음부터 읽는다.
export const sentLogs = (d: Bridge) => publicOf(d.a.url).getContractEvents({ address: d.a.router, abi: ROUTER, eventName: "MessageSent", fromBlock: 0n, strict: true });

/// B 의 라우터가 전달했거나 실패로 적은 것. 포크에서 배포 전 블록까지 읽으면 바깥 RPC 로 나가므로 배포한 블록 다음부터 읽는다.
const onB = (d: Bridge) => BigInt(d.b.deploymentBlock) + 1n;
export const routerLogs = (d: Bridge) => publicOf(d.b.url).getContractEvents({ address: d.b.router, abi: ROUTER, fromBlock: onB(d), strict: true });

export type BridgeMessage = {
  id: Hex;
  /// A 에서 보낸 시각, 유닉스 초. 지어낸 메시지에는 보낸 시각이 없다.
  at: number | null;
  state: "waiting" | "swapped" | "refunded" | "failed";
  jusd: string;
  /// B 에서 사용자가 받은 것.
  gotWeth: string;
  gotJusd: string;
  /// 실패한 까닭(컨트랙트의 에러 이름).
  why?: string;
  /// A 에서 보낸 적이 없는데 B 가 받아들인 메시지 (시나리오 6).
  forged: boolean;
};

/// 모든 메시지. 상태는 두 체인의 이벤트를 id 로 맞춰서 정한다. 기다리는 것이 맨 위, 그 아래는 B 가 나중에 처리한 것부터다.
/// 시각으로 줄을 세우지 않는다: 포크의 시계는 복사한 블록의 시각에서 이어지므로 A 보다 며칠 느릴 수 있다.
export async function messages(d: Bridge): Promise<BridgeMessage[]> {
  const [sent, router, paid] = await Promise.all([
    sentLogs(d),
    routerLogs(d),
    publicOf(d.b.url).getContractEvents({ address: d.b.receiver, abi: RECEIVER, eventName: "Paid", fromBlock: onB(d), strict: true }),
  ]);
  const about = (id: Hex, at: number | null, amount: bigint, forged: boolean): BridgeMessage => {
    const mine = router.filter((l) => l.args.id === id);
    const got = paid.find((l) => l.args.id === id)?.args;
    const base = { id, at, jusd: jusdText(amount), gotWeth: wethText(got?.weth ?? 0n), gotJusd: jusdText(got?.jusd ?? 0n), forged };
    if (got) return { ...base, state: got.weth > 0n ? "swapped" : "refunded" };
    const failed = mine.findLast((l) => l.eventName === "MessageFailed");
    return failed?.eventName === "MessageFailed" ? { ...base, state: "failed", why: errorName(failed.args.reason) } : { ...base, state: "waiting" };
  };
  const known = new Set(sent.map((l) => l.args.id));
  const doneAt = (m: BridgeMessage) => {
    const i = router.findLastIndex((l) => l.args.id === m.id);
    return i < 0 ? router.length : i;
  };
  return [
    ...sent.map((l) => about(l.args.id, Number(l.blockTimestamp), l.args.message.amount, false)).reverse(),
    ...router.flatMap((l) => (l.eventName === "MessageDelivered" && !known.has(l.args.id) ? [about(l.args.id, null, l.args.minted, true)] : [])),
  ].sort((x, y) => doneAt(y) - doneAt(x));
}

const errorName = (data: Hex) => {
  try {
    return decodeErrorResult({ abi: RECEIVER, data }).errorName;
  } catch {
    return "reverted";
  }
};

export type Balances = { aUser: bigint; locked: bigint; bUser: bigint; bSupply: bigint; weth: bigint };
/// 사용자가 두 체인에 가진 것, 라우터 A 에 잠긴 것, B 에 있는 jUSD 전체.
export async function balances(d: Bridge): Promise<Balances> {
  const [a, b] = [publicOf(d.a.url), publicOf(d.b.url)];
  const held = (c: typeof a, address: Address, who: Address) => c.readContract({ address, abi: erc20Abi, functionName: "balanceOf", args: [who] });
  const [aUser, locked, bUser, weth, bSupply] = await Promise.all([
    held(a, d.a.jusd, d.a.user),
    held(a, d.a.jusd, d.a.router),
    held(b, d.b.jusd, d.a.user),
    held(b, d.b.weth, d.a.user),
    b.readContract({ address: d.b.jusd, abi: erc20Abi, functionName: "totalSupply" }),
  ]);
  return { aUser, locked, bUser, bSupply, weth };
}

/// 지금 풀의 가격으로 jUSD amount 를 바꾸면 받을 WETH. 수수료 0.30% 는 뺐고, 이 거래가 가격을 미는 만큼은 빼지 않았다(100 jUSD 에 0.1% 안쪽).
/// 풀에서 jUSD 가 token0, WETH 가 token1 이다. 배포 스크립트가 이 순서를 확인한다.
export async function wethFor(d: Bridge, amount: bigint): Promise<bigint> {
  const [sqrtPrice] = await publicOf(d.b.url).readContract({ address: d.b.pool, abi: POOL, functionName: "slot0" });
  return (amount * sqrtPrice * sqrtPrice * 997n) / 1000n / (1n << 192n);
}

export const jusdText = (x: bigint) => formatUnits(x, 6);
export const wethText = (x: bigint) => formatUnits(x, 18);

// ── 쓰기 ──────────────────────────────────────────────────────────────────────────────

/// 사용자가 A 에서 쓸 jUSD. 모자라면 아무나 발행할 수 있는 jUSD 를 채운다.
export async function fund(d: Bridge, amount: bigint): Promise<void> {
  if ((await balances(d)).aUser < amount) await write(d.a.url, { from: d.a.user, address: d.a.jusd, abi: JUSD, functionName: "mint", args: [d.a.user, 1_000_000_000n] });
}

/// A 에서 보낸다: 승인하고, 수수료를 묻고, 보낸다. 라우터가 붙인 메시지 id 를 돌려준다. via 는 시나리오 4 의 "모르는 발신자"다.
export async function send(d: Bridge, amount: bigint, minWeth: bigint, via: Address = d.a.sender): Promise<Hex> {
  const args = [SELECTOR_B, d.b.receiver, amount, minWeth] as const;
  await write(d.a.url, { from: d.a.user, address: d.a.jusd, abi: JUSD, functionName: "approve", args: [via, amount] });
  const fee = await publicOf(d.a.url).readContract({ address: via, abi: SENDER, functionName: "quote", args });
  const r = await write(d.a.url, { from: d.a.user, address: via, abi: SENDER, functionName: "bridgeAndSwap", args, value: fee });
  return parseEventLogs({ abi: ROUTER, eventName: "MessageSent", logs: r.logs })[0].args.id;
}

/// 중계의 계정으로 B 의 라우터에 메시지 하나를 건넨다.
export const deliver = (d: Bridge, m: Message) => write(d.b.url, { from: d.b.relay, address: d.b.router, abi: ROUTER, functionName: "deliver", args: [m] });

// ── 화면의 상태 ────────────────────────────────────────────────────────────────────────

/// why 는 노드가 답은 하지만 쓸 수 없을 때(다른 체인, Anvil 이 아님)의 까닭이다.
export type ChainState = { id: number; up: boolean; block?: number; why?: string };
export type BridgeState = {
  chains: { a: ChainState; b: ChainState };
  /// 두 체인이 떠 있고 컨트랙트도 있을 때만.
  demo?: {
    messages: BridgeMessage[];
    waiting: number;
    /// 1 jUSD 로 받을 WETH (수수료를 뺀 값).
    rate: string;
    fee: string;
    balances: { aJusd: string; locked: string; bJusd: string; weth: string; minted: string; forged: string };
  };
};

const SHOWN = 8;

export async function bridgeState(): Promise<BridgeState> {
  const [a, b] = await Promise.all([chainState(URL_A, CHAIN_A), chainState(URL_B, CHAIN_B)]);
  const chains = { a, b };
  if (!a.up || !b.up) return { chains };
  try {
    const d = await bridge();
    const [all, held, rate, router, fee] = await Promise.all([
      messages(d),
      balances(d),
      wethFor(d, 1_000_000n),
      routerLogs(d),
      publicOf(d.a.url).readContract({ address: d.a.sender, abi: SENDER, functionName: "quote", args: [SELECTOR_B, d.b.receiver, 1n, 0n] }),
    ]);
    const forgedIds = new Set(all.filter((m) => m.forged).map((m) => m.id));
    const minted = (only: (id: Hex) => boolean) => jusdText(router.reduce((sum, l) => (l.eventName === "MessageDelivered" && only(l.args.id) ? sum + l.args.minted : sum), 0n));
    return {
      chains,
      demo: {
        messages: all.slice(0, SHOWN),
        waiting: all.filter((m) => m.state === "waiting").length,
        rate: wethText(rate),
        fee: formatUnits(fee, 18),
        balances: { aJusd: jusdText(held.aUser), locked: jusdText(held.locked), bJusd: jusdText(held.bUser), weth: wethText(held.weth), minted: minted(() => true), forged: minted((id) => forgedIds.has(id)) },
      },
    };
  } catch (e) {
    if (e instanceof DemoError && e.code === "not-deployed") return { chains };
    throw e;
  }
}

async function chainState(url: string, id: number): Promise<ChainState> {
  try {
    await anvilGuard(url, id);
    return { id, up: true, block: Number(await publicOf(url).getBlockNumber()) };
  } catch (e) {
    if (e instanceof DemoError) return { id, up: false, why: e.code === "chain-down" ? undefined : e.message };
    throw e;
  }
}
