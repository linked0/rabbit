// Tests for lib/store-rule.ts — the shopping rule on Store prices (ST5, 2026-12-15).
//   npx tsx --test scripts/store-rule.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { decidePurchase, type ShoppingRule } from "../lib/store-rule.ts";

const base: ShoppingRule = { limit: 3, quantity: 1, maxBuys: 2, buys: 0, armed: true };
const said = (d: ReturnType<typeof decidePurchase>) => (d.action === "BUY" ? "BUY" : d.verdict + (d.rearm ? "+rearm" : "") + (d.done ? "+done" : ""));

const cases: [string, Partial<ShoppingRule>, number, number, string][] = [
  ["the regular price is over the limit", {}, 5, 10, "SKIP_NOT_CROSSED"],
  ["one unit over the limit", {}, 3.000001, 10, "SKIP_NOT_CROSSED"],
  ["exactly the limit buys", {}, 3, 10, "BUY"],
  ["under the limit buys", {}, 2.5, 10, "BUY"],
  ["a free item buys, even with no budget", {}, 0, 0, "BUY"],
  ["already bought in this sale", { armed: false, buys: 1 }, 3, 10, "SKIP_NOT_ARMED"],
  ["the sale ended, so the rule can buy again", { armed: false, buys: 1 }, 5, 10, "SKIP_NOT_CROSSED+rearm"],
  ["one unit over the limit already ends the sale", { armed: false, buys: 1 }, 3.000001, 10, "SKIP_NOT_CROSSED+rearm"],
  ["all purchases made", { armed: false, buys: 2 }, 3, 10, "SKIP_NOT_ARMED+done"],
  ["the budget is one unit short", {}, 3, 2.999999, "SKIP_BUDGET"],
  ["the budget is exactly enough", {}, 3, 3, "BUY"],
  ["three need three prices' worth", { quantity: 3 }, 3, 8.999999, "SKIP_BUDGET"],
  ["three with exactly that much", { quantity: 3 }, 3, 9, "BUY"],
  ["0.1 × 3 is 0.3, not a little more", { limit: 0.1, quantity: 3 }, 0.1, 0.3, "BUY"],
  ["a limit with six decimals", { limit: 0.000001 }, 0.000001, 1, "BUY"],
  ["the highest limit the route accepts", { limit: 9999.999999 }, 9999.999999, 10000, "BUY"],
];
for (const [what, rule, price, budget, want] of cases) {
  test(what, () => assert.equal(said(decidePurchase({ ...base, ...rule }, price, budget)), want));
}

test("price 5, 3, 3, 5, 3, 5, 3 → buys once in each of the first two sales, then is done", () => {
  const r = { ...base };
  const seen = [5, 3, 3, 5, 3, 5, 3].map((price) => {
    const d = decidePurchase(r, price, 100);
    if (d.action === "BUY") Object.assign(r, { armed: false, buys: r.buys + 1 });
    else if (d.rearm) r.armed = true;
    return said(d);
  });
  assert.deepEqual(seen, ["SKIP_NOT_CROSSED", "BUY", "SKIP_NOT_ARMED", "SKIP_NOT_CROSSED+rearm", "BUY", "SKIP_NOT_ARMED+done", "SKIP_NOT_ARMED+done"]);
});
