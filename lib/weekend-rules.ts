// Weekend Price 데모의 규칙 다섯 개 — 순수 함수 (2026-12-19). 스펙: plan-rabbit-ccip-uniswap-bridge-demo.md E1.
// 대출 하나를 주말 내내 한 시간씩 지켜본다. 규칙은 그 시각까지의 값만 본다. 테스트: scripts/weekend-rules.test.mts
import { bi, type Bi } from "./demo-scenarios";
import { FRIDAY_CLOSE, LINE, REOPEN, VOLUME_BAR, type Weekend } from "./weekend-data";

export type RuleId = "freeze" | "instant" | "smoothed" | "two" | "warning";
export const RULES: { id: RuleId; name: Bi; acts: Bi }[] = [
  { id: "freeze", name: bi("Friday freeze", "금요일 고정"), acts: bi("Friday's close, until Sunday 20:00", "일요일 20시까지 금요일 종가") },
  { id: "instant", name: bi("Token, instant", "토큰, 즉시"), acts: bi("The token's price each hour", "매시간의 토큰 가격") },
  { id: "smoothed", name: bi("Token, smoothed", "토큰, 완만하게"), acts: bi("A price that closes 11% of the gap to the token each hour", "토큰과의 차이를 매시간 11%씩 좁히는 가격") },
  { id: "two", name: bi("Two markets", "두 시장"), acts: bi("The higher of token and futures, so both must be under the line", "토큰과 선물 중 높은 쪽. 둘 다 기준 아래여야 청산") },
  { id: "warning", name: bi("Warning only", "경고만"), acts: bi("The token stops new loans. Liquidation waits for the official price", "토큰은 새 대출만 멈추고, 청산은 공식 가격을 기다림") },
];

export const SMOOTHING = 0.11;

/// price: 이 규칙이 그 시각에 청산을 판단한 가격. stopped: 새 대출과 출금이 멈춰 있는지.
export type Step = { price: number; stopped: boolean };
/// liquidatedAt: 청산한 시각, 없으면 null. right: 다시 열린 공식 가격도 기준 아래였는지. 청산하지 않았으면 null.
export type Replay = { rule: RuleId; liquidatedAt: number | null; right: boolean | null; steps: Step[] };

export function replay(rule: RuleId, weekend: Weekend, bar = VOLUME_BAR): Replay {
  let smoothed = FRIDAY_CLOSE;
  let traded = 0;
  const steps = weekend.hours.map((now, h): Step => {
    smoothed += SMOOTHING * (now.token - smoothed);
    traded += now.volume;
    if (h === REOPEN || rule === "freeze") return { price: now.official, stopped: false };
    // 거래가 모자라면 토큰을 쓰는 규칙은 모두 "경고만"으로 물러난다.
    if (rule === "warning" || traded < bar) return { price: now.official, stopped: now.token <= LINE };
    return { price: rule === "instant" ? now.token : rule === "smoothed" ? smoothed : Math.max(now.token, now.futures), stopped: false };
  });
  const first = steps.findIndex((s) => s.price <= LINE);
  const liquidatedAt = first < 0 ? null : first;
  return { rule, liquidatedAt, right: liquidatedAt === null ? null : weekend.hours[REOPEN].official <= LINE, steps };
}
