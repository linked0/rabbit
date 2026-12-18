import type { UvId, UvPicked, UvRule } from "./universe";

// Universe Ecosystem 의 Effect 버튼이 부르는 계산 — 순수 함수, React 도 다른 import 도 없다
// (alice docs/tasks/plan-rabbit-universe-ecosystem.md 3.2). 테스트: node --test scripts/universe-effect.test.mts
//
// 영향은 **계산하지 않고 적어 둔다** (U6): 규칙끼리 이어 붙이지 않고, 체크와 맞는 규칙을 칸별로 모으기만 한다.
// 한 칸에 위와 아래가 함께 오면 "mixed" — 어느 쪽이 이기는지 정하지 않는다 (U5).

export type UvOut = { sign: "up" | "down" | "mixed" | "note"; rules: UvRule[] };

export function effectOf(picked: UvPicked, rules: UvRule[]): Partial<Record<UvId, UvOut>> {
  const out: Partial<Record<UvId, UvOut>> = {};
  for (const r of rules) {
    if (picked[r.when.box] !== r.when.choice) continue;
    const cur = out[r.to];
    if (!cur) { out[r.to] = { sign: r.sign, rules: [r] }; continue; }
    cur.rules.push(r);
    if (r.sign === "note") continue; // 글은 방향을 바꾸지 않는다
    if (cur.sign === "note") cur.sign = r.sign;
    else if (cur.sign !== r.sign) cur.sign = "mixed";
  }
  return out;
}
