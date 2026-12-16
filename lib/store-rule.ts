import { decideRule, type RuleDecision } from "./agent-rule";

// 쇼핑 규칙을 스토어의 가격에 대 본다 (순수 함수, 2026-12-15, ST5). 판단은 전부 lib/agent-rule.ts 의 decideRule 이 한다:
// 매도호가 자리에 한 개 값이, 한 번에 쓸 금액 자리에 "값 × 수량"이, 예산 자리에 체인에서 읽은 남은 예산이 들어간다.

export type ShoppingRule = { limit: number; quantity: number; maxBuys: number; buys: number; armed: boolean };

/** decideRule 은 기준값보다 **낮을 때만** 산다. 규칙은 "한도 이하"라고 말하므로 토큰의 가장 작은 단위 하나를 더해 넘긴다. */
const ONE_UNIT = 1e-6;

export const decidePurchase = (r: ShoppingRule, price: number, budget: number): RuleDecision =>
  decideRule(
    { direction: "BELOW", threshold: r.limit + ONE_UNIT, sizeJusd: price * r.quantity, maxBuys: r.maxBuys, buys: r.buys, armed: r.armed },
    price,
    budget,
  );
