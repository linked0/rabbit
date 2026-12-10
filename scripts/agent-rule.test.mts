// Tests for lib/agent-rule.ts — the threshold strategy's decision (spec 4.2, 2026-12-10).
//
// rabbit has no test runner, and none is added: node's own test module runs this file directly,
// and node strips the TypeScript types itself.
//   node --test scripts/agent-rule.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideRule, type RuleDecision, type RuleInput } from "../lib/agent-rule.ts";

const base: RuleInput = { direction: "BELOW", threshold: 0.5, sizeJusd: 5, maxBuys: 2, buys: 0, armed: true };
const BUDGET = 20;

function skip(d: RuleDecision) {
  assert.equal(d.action, "SKIP", `expected SKIP, got ${JSON.stringify(d)}`);
  return d as Extract<RuleDecision, { action: "SKIP" }>;
}
function buy(d: RuleDecision) {
  assert.equal(d.action, "BUY", `expected BUY, got ${JSON.stringify(d)}`);
  return d as Extract<RuleDecision, { action: "BUY" }>;
}

test("1. ask 0.62 → SKIP_NOT_CROSSED, no re-arm", () => {
  const d = skip(decideRule(base, 0.62, BUDGET));
  assert.equal(d.verdict, "SKIP_NOT_CROSSED");
  assert.equal(d.rearm, false);
});

test("2. ask 0.50 → SKIP_NOT_CROSSED (equal is not under)", () => {
  assert.equal(skip(decideRule(base, 0.5, BUDGET)).verdict, "SKIP_NOT_CROSSED");
});

test("3. ask 0.49 → BUY at 0.49", () => {
  assert.equal(buy(decideRule(base, 0.49, BUDGET)).price, 0.49);
});

test("4. not armed, ask 0.45 → SKIP_NOT_ARMED, no re-arm", () => {
  const d = skip(decideRule({ ...base, armed: false }, 0.45, BUDGET));
  assert.equal(d.verdict, "SKIP_NOT_ARMED");
  assert.equal(d.rearm, false);
});

test("5. not armed, ask 0.50 → SKIP_NOT_CROSSED with re-arm", () => {
  const d = skip(decideRule({ ...base, armed: false }, 0.5, BUDGET));
  assert.equal(d.verdict, "SKIP_NOT_CROSSED");
  assert.equal(d.rearm, true);
});

test("6. not armed, ask 0.70 → SKIP_NOT_CROSSED with re-arm", () => {
  const d = skip(decideRule({ ...base, armed: false }, 0.7, BUDGET));
  assert.equal(d.verdict, "SKIP_NOT_CROSSED");
  assert.equal(d.rearm, true);
});

test("7. budget 4, ask 0.40 → SKIP_BUDGET", () => {
  assert.equal(skip(decideRule(base, 0.4, 4)).verdict, "SKIP_BUDGET");
});

test("8. budget 5, ask 0.40 → BUY (equal budget is enough)", () => {
  buy(decideRule(base, 0.4, 5));
});

test("9. buys 2 of 2, ask 0.40 → SKIP with done", () => {
  assert.equal(skip(decideRule({ ...base, buys: 2 }, 0.4, BUDGET)).done, true);
});

test("10. no ask → SKIP_EDGE", () => {
  assert.equal(skip(decideRule(base, null, BUDGET)).verdict, "SKIP_EDGE");
});

test("11. ABOVE, ask 0.51 → BUY at 0.51", () => {
  assert.equal(buy(decideRule({ ...base, direction: "ABOVE" }, 0.51, BUDGET)).price, 0.51);
});

test("12. ABOVE, ask 0.50 → SKIP_NOT_CROSSED", () => {
  assert.equal(skip(decideRule({ ...base, direction: "ABOVE" }, 0.5, BUDGET)).verdict, "SKIP_NOT_CROSSED");
});

test("13. ABOVE, not armed, ask 0.50 → SKIP_NOT_CROSSED with re-arm", () => {
  const d = skip(decideRule({ ...base, direction: "ABOVE", armed: false }, 0.5, BUDGET));
  assert.equal(d.verdict, "SKIP_NOT_CROSSED");
  assert.equal(d.rearm, true);
});

test("14. threshold 0.3, ask 0.1 + 0.2 (0.30000000000000004) → SKIP_NOT_CROSSED", () => {
  assert.equal(skip(decideRule({ ...base, threshold: 0.3 }, 0.1 + 0.2, BUDGET)).verdict, "SKIP_NOT_CROSSED");
});

test("sequence 0.60, 0.48, 0.47, 0.55, 0.49 → skip, buy, not armed, re-arm, buy; buys ends at 2", () => {
  // Applies each decision the way the rule tick does: disarm and count on BUY, arm on rearm.
  const state: RuleInput = { ...base };
  const seen: string[] = [];
  for (const ask of [0.6, 0.48, 0.47, 0.55, 0.49]) {
    const d = decideRule(state, ask, BUDGET);
    if (d.action === "BUY") {
      state.armed = false;
      state.buys += 1;
      seen.push("BUY");
    } else {
      if (d.rearm) state.armed = true;
      seen.push(d.verdict + (d.rearm ? "+rearm" : ""));
    }
  }
  assert.deepEqual(seen, ["SKIP_NOT_CROSSED", "BUY", "SKIP_NOT_ARMED", "SKIP_NOT_CROSSED+rearm", "BUY"]);
  assert.equal(state.buys, 2);
});
