// 같은 거래에 견적을 내는 두 방법 (2026-12-19). 하나는 많은 앱이 하는 대로, 하나는 지갑이 해야 하는 대로.
import { decodeFunctionResult, encodeFunctionData, parseAbi, type Hex } from "viem";
import { publicOf, rpc } from "./demo-local";
import { FORK, poolKey, routerAbi, TRADE_GAS, type Demo, type Side } from "./hook-pools";
import type { PoolName } from "./hook-scenarios";

const quoterAbi = parseAbi([
  "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }",
  "struct QuoteExactSingleParams { PoolKey poolKey; bool zeroForOne; uint128 exactAmount; bytes hookData; }",
  "function quoteExactInputSingle(QuoteExactSingleParams params) returns (uint256 amountOut, uint256 gasEstimate)",
]);

/// 허술한 견적: 유니스왑의 Quoter 를 발신자도 가스 한도도 없이 부른다. 노드는 블록 하나만큼의 가스를 얹어 주고, 훅은 그것을 본다.
export const carelessCall = (d: Demo, pool: PoolName, side: Side, amountIn: bigint) => ({
  to: d.quoter,
  data: encodeFunctionData({ abi: quoterAbi, functionName: "quoteExactInputSingle", args: [{ poolKey: poolKey(d, pool), zeroForOne: side === "buy", exactAmount: amountIn, hookData: "0x" }] }),
});
export async function carelessQuote(d: Demo, pool: PoolName, side: Side, amountIn: bigint): Promise<bigint> {
  const { data } = await publicOf(FORK).call(carelessCall(d, pool, side, amountIn));
  return decodeFunctionResult({ abi: quoterAbi, functionName: "quoteExactInputSingle", data: data! })[0];
}

/// 꼼꼼한 견적 한 번: 곧 보낼 거래를 그대로 돌려 본다. 컨트랙트도 발신자도 가스 한도도 진짜 거래와 같다.
export async function carefulQuote(d: Demo, pool: PoolName, side: Side, amountIn: bigint): Promise<bigint> {
  const { result } = await publicOf(FORK).simulateContract({
    address: d.router, abi: routerAbi, functionName: "swapExactIn", args: [poolKey(d, pool), side === "buy", amountIn, 0n], account: d.trader, gas: TRADE_GAS,
  });
  return result;
}

/// 꼼꼼한 견적을 세 블록에 걸쳐 낸다. 블록마다 값을 바꾸는 훅은 한 번만 물으면 놓친다.
export async function carefulQuotes(d: Demo, pool: PoolName, side: Side, amountIn: bigint): Promise<bigint[]> {
  const quotes: bigint[] = [];
  for (let i = 0; i < 3; i++) {
    await rpc(FORK, "evm_mine");
    quotes.push(await carefulQuote(d, pool, side, amountIn));
  }
  return quotes;
}

type Frame = { to?: string; gas: Hex; calls?: Frame[] };
/// 훅이 불렸을 때 받은 가스. 견적 함정은 이 숫자 하나로 견적과 거래를 가른다.
export async function gasAtHook(d: Demo, pool: PoolName, what: { call: { to: string; data: Hex } } | { tx: Hex }): Promise<bigint> {
  const tracer = { tracer: "callTracer" };
  const top = "tx" in what ? await rpc<Frame>(FORK, "debug_traceTransaction", [what.tx, tracer]) : await rpc<Frame>(FORK, "debug_traceCall", [what.call, "latest", tracer]);
  const hook = poolKey(d, pool).hooks.toLowerCase();
  const find = (f: Frame): Frame | undefined => (f.to?.toLowerCase() === hook ? f : f.calls?.map(find).find(Boolean));
  return BigInt(find(top)?.gas ?? 0);
}
