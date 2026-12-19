// 코드로 막는 차단 목록 (2026-12-19). 나쁜 훅은 같은 코드를 주소만 바꿔 여러 풀에 단다. 그래서 주소가 아니라 실행 바이트코드의
// 해시로 막는다. 이 서버의 메모리에만 있으므로 rabbit 을 다시 띄우면 비워진다.
import { keccak256, zeroAddress, type Address, type Hex } from "viem";
import { DemoError, publicOf } from "./demo-local";
import { FORK, poolKey, type Demo, type Trade } from "./hook-pools";
import type { PoolName } from "./hook-scenarios";

export type BadSell = { family: Hex; hook: Address; paidOut: bigint; got: bigint; tx: Hex };
// Next 는 라우트마다 모듈을 따로 만들 수 있어서 globalThis 에 둔다.
export const blockList = ((globalThis as { hookBlockList?: Map<Hex, BadSell> }).hookBlockList ??= new Map());

/// 훅의 계열: 실행 바이트코드의 해시. 훅이 없는 풀은 null.
export async function familyOf(d: Demo, pool: PoolName): Promise<Hex | null> {
  const { hooks } = poolKey(d, pool);
  return hooks === zeroAddress ? null : keccak256((await publicOf(FORK).getCode({ address: hooks })) ?? "0x");
}

/// 끝난 거래를 보고 배운다. 풀이 내준 돈의 절반도 거래자에게 가지 않았으면 훅이 가로챈 것이고, 그 코드를 막는다.
export async function learn(d: Demo, pool: PoolName, t: Trade): Promise<void> {
  const family = await familyOf(d, pool);
  if (family && t.ok && t.got * 2n < t.paidOut) blockList.set(family, { family, hook: poolKey(d, pool).hooks, paidOut: t.paidOut, got: t.got, tx: t.hash });
}

/// 지갑이 거래를 보내기 전에 부른다. 막힌 코드면 던지고, 거래는 나가지 않는다.
export async function refuseBlocked(d: Demo, pool: PoolName): Promise<void> {
  const family = await familyOf(d, pool);
  if (family && blockList.has(family)) throw new DemoError("family-blocked", `this pool's hook runs code that cheated a seller before (${family.slice(0, 10)}…)`);
}
