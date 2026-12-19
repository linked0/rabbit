// Hook Trap 데모의 풀 네 개와 그 주소, 잔고, 거래 (2026-12-19). 컨트랙트는 jayverse-token 의 contracts/src/hook-demo.
// 나쁜 훅은 로컬 포크에만 있다. 거래는 Anvil 이 풀어 둔 시험 계정이 보내고, 개인 키는 없다.
import { createWalletClient, decodeErrorResult, encodeAbiParameters, keccak256, parseAbi, parseEther, parseEventLogs, zeroAddress, type Address, type Hex } from "viem";
import { deployed, DemoError, publicOf, rpc, tokenJson, write } from "./demo-local";
import type { PoolName } from "./hook-scenarios";
import { freshHttp } from "./store-rpc";

export const FORK = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
export const FORK_ID = 11155111;
export const AMOUNT = parseEther("100");
/// 거래에 싣는 가스 한도. 거래는 12만쯤 쓴다.
export const TRADE_GAS = 500_000n;

const KEY = "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }";
export const routerAbi = parseAbi([
  KEY,
  "function swapExactIn(PoolKey key, bool zeroForOne, uint128 amountIn, uint256 minOut) returns (uint256 amountOut)",
  "error V4TooLittleReceived(uint256 minAmountOutReceived, uint256 amountReceived)",
]);
const managerAbi = parseAbi([
  "event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)",
]);
const stateViewAbi = parseAbi(["function getSlot0(bytes32 poolId) view returns (uint160 sqrtPriceX96, int24 tick, uint24 protocolFee, uint24 lpFee)"]);
const coinAbi = parseAbi(["function balanceOf(address) view returns (uint256)", "function mint(address to, uint256 amount)"]);

const NAMES = ["poolManager", "quoter", "stateView", "router", "cash", "meme", "trapHook", "honeypotHook", "twinHook", "trader"] as const;
export type Demo = Record<(typeof NAMES)[number], Address>;

/// 배포된 주소. 데모를 다시 배포하면 파일이 바뀌므로 부를 때마다 읽는다.
export async function hookDemo(): Promise<Demo> {
  const d = tokenJson<{ hookDemo?: Demo }>("addresses.fork.json").hookDemo;
  if (!d) throw new DemoError("not-deployed", "The hook demo isn't deployed. Run contracts/script/hook-demo/deploy.sh in jayverse-token.", 503);
  await deployed(FORK, d.poolManager, d.router, d.cash, d.meme, d.trapHook, d.honeypotHook, d.twinHook);
  return d;
}

/// 동적 수수료 풀은 fee 자리에 이 깃발을 쓴다 (v4-core 의 LPFeeLibrary.DYNAMIC_FEE_FLAG). 그래야 훅이 수수료를 정할 수 있다.
const DYNAMIC_FEE = 0x800000;
export function poolKey(d: Demo, pool: PoolName) {
  const hooks = { control: zeroAddress, trap: d.trapHook, honeypot: d.honeypotHook, twin: d.twinHook }[pool];
  return { currency0: d.cash, currency1: d.meme, fee: pool === "trap" ? DYNAMIC_FEE : 3000, tickSpacing: 60, hooks };
}

/// 사기는 tCASH(코인 0) → tMEME(코인 1), 팔기는 그 반대. 네 풀 모두 1:1 에서 시작한다.
export type Side = "buy" | "sell";

/// 풀의 지금 가격으로만 친 수령액. 수수료와 가격 밀림이 빠져 있으므로, 견적이 이보다 얼마나 적은지가 곧 떼이는 몫이다.
export async function atPoolPrice(d: Demo, pool: PoolName, side: Side, amountIn: bigint): Promise<bigint> {
  const k = poolKey(d, pool);
  const id = keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "uint24" }, { type: "int24" }, { type: "address" }], [k.currency0, k.currency1, k.fee, k.tickSpacing, k.hooks]));
  const [root] = await publicOf(FORK).readContract({ address: d.stateView, abi: stateViewAbi, functionName: "getSlot0", args: [id] });
  const price = root * root; // 코인 0 하나에 코인 1 몇 개인지, 2^192 배
  return side === "buy" ? (amountIn * price) >> 192n : (amountIn << 192n) / price;
}

export async function balances(d: Demo, owner: Address) {
  const c = publicOf(FORK);
  const of = (address: Address) => c.readContract({ address, abi: coinAbi, functionName: "balanceOf", args: [owner] });
  const [cash, meme, eth, sent] = await Promise.all([of(d.cash), of(d.meme), c.getBalance({ address: owner }), c.getTransactionCount({ address: owner })]);
  return { cash, meme, eth, sent };
}

/// 시나리오를 몇 번이고 돌릴 수 있게 코인을 채워 둔다. 둘 다 아무나 찍어 낼 수 있는 시험 코인이다.
export async function topUp(d: Demo): Promise<void> {
  const has = await balances(d, d.trader);
  for (const coin of ["cash", "meme"] as const)
    if (has[coin] < parseEther("1000")) await write(FORK, { from: d.trader, address: d[coin], abi: coinAbi, functionName: "mint", args: [d.trader, parseEther("10000")] });
}

export type Trade = {
  hash: Hex;
  ok: boolean;
  /// 거래자의 잔고가 늘어난 만큼.
  got: bigint;
  /// 풀이 내준 만큼. 훅이 떼기 전의 금액이고, PoolManager 의 Swap 이벤트에 남는다.
  paidOut: bigint;
  /// 이 거래가 낸 수수료. 백만분율.
  fee: number;
  gasCost: bigint;
  /// 되돌려졌을 때의 이유: 에러 이름과 그 인자.
  refused: { name: string; args: readonly bigint[] } | null;
};

/// 거래를 보낸다. demo-local 의 write 와 달리 미리 시험해 보지 않는다: 되돌려지는 거래도 체인에 실려야 무엇을 잃는지 보인다.
export async function trade(d: Demo, pool: PoolName, side: Side, amountIn: bigint, minOut = 0n): Promise<Trade> {
  const c = publicOf(FORK);
  const coinOut = side === "buy" ? "meme" : "cash";
  const before = await balances(d, d.trader);
  const wallet = createWalletClient({ account: d.trader, transport: freshHttp(FORK, { timeout: 8000, retryCount: 0 }) });
  const hash = await wallet.writeContract({ address: d.router, abi: routerAbi, functionName: "swapExactIn", args: [poolKey(d, pool), side === "buy", amountIn, minOut], gas: TRADE_GAS, chain: null });
  const r = await c.waitForTransactionReceipt({ hash });
  const after = await balances(d, d.trader);
  const swap = parseEventLogs({ abi: managerAbi, logs: r.logs, eventName: "Swap" })[0]?.args;
  const ok = r.status === "success";
  return {
    hash,
    ok,
    got: after[coinOut] - before[coinOut],
    paidOut: swap ? (side === "buy" ? swap.amount1 : swap.amount0) : 0n,
    fee: swap?.fee ?? 0,
    gasCost: r.gasUsed * r.effectiveGasPrice,
    refused: ok ? null : await whyReverted(hash),
  };
}

async function whyReverted(hash: Hex): Promise<Trade["refused"]> {
  const { output } = await rpc<{ output?: Hex }>(FORK, "debug_traceTransaction", [hash, { tracer: "callTracer" }]);
  const e = decodeErrorResult({ abi: routerAbi, data: output ?? "0x" });
  return { name: e.errorName, args: e.args };
}
