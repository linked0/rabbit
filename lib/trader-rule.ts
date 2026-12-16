import { formatUnits, parseUnits } from "viem";
import { limitAmountsE6 } from "@verex/sdk";

// Trading Agent 의 계산 (B5, 2026-12-16). 순수 함수만 있다. 살지 말지는 lib/agent-rule.ts 의 decideRule 이 정하고,
// 여기는 그 앞뒤의 셈이다: 승인이 아직 살아 있나, 이미 묶인 돈이 얼마인가, 주문에 어떤 정수를 적나.

/// 화면과 규칙이 보는 결과. 이 페이지는 YES 만 산다.
export const YES = "Yes";

/// 거래소의 `agentLimits` 를 이 승인의 기록과 견준다. null 이면 아직 살 수 있다.
/// 여기서 멈추는 것은 헛된 주문을 내지 않으려는 것일 뿐이다. 한도와 만료를 지키는 것은 거래소다.
export function approvalOver(
  limit: { remaining: bigint; expiry: bigint },
  recordedExpiry: number,
  nowSec: number,
): { verdict: "SKIP_EXPIRED" | "SKIP_EXHAUSTED"; reason: string } | null {
  const expiry = Number(limit.expiry);
  const ended = (reason: string) => ({ verdict: "SKIP_EXPIRED" as const, reason });
  if (expiry === 0) return ended("the owner revoked the approval");
  if (expiry !== recordedExpiry) return ended("a later approval replaced this one");
  // 거래소처럼 만료 시각의 그 초까지는 유효하다.
  if (expiry < nowSec) return ended(`the approval expired at ${new Date(expiry * 1000).toISOString()}`);
  if (limit.remaining === 0n) return { verdict: "SKIP_EXHAUSTED", reason: "the whole cap is spent" };
  return null;
}

export type BookOrder = { price: string | number; size: string | number; sizeFilled: string | number };

/// 아직 체결되지 않은 주문 하나가 묶고 있는 jUSD(6자리 정수). Verex 가 한도를 셀 때와 같은 올림이다.
export function waitingE6(o: BookOrder): bigint {
  const rest = parseUnits(String(o.size), 6) - parseUnits(String(o.sizeFilled), 6);
  return rest > 0n ? limitAmountsE6("BUY", rest, Number(o.price)).jusdE6 : 0n;
}

/// 쓸 수 있는 돈: 체인에 남은 한도에서 에이전트의 미체결 주문을 뺀 것.
export function budgetE6(remaining: bigint, waiting: BookOrder[]): bigint {
  const left = remaining - waiting.reduce((sum, o) => sum + waitingE6(o), 0n);
  return left > 0n ? left : 0n;
}

/// 주문의 두 금액. 토큰 수를 내림으로 정해서, 올림한 jUSD 가 규칙의 크기를 넘지 않는다.
export function buyTerms(sizeJusd: number, price: number): { tokensE6: bigint; jusdE6: bigint } {
  const tokensE6 = (parseUnits(sizeJusd.toFixed(6), 6) * 1_000_000n) / parseUnits(price.toFixed(6), 6);
  return { tokensE6, jusdE6: limitAmountsE6("BUY", tokensE6, price).jusdE6 };
}

export const jusdOf = (e6: bigint) => Number(formatUnits(e6, 6));
