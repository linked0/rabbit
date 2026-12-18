// Tests for app/live/universe/universe-effect.ts — what the Effect button shows
// (alice docs/tasks/plan-rabbit-universe-ecosystem.md 3.2, 2026-12-15).
//
// rabbit has no test runner, and none is added: node's own test module runs this file directly,
// and node strips the TypeScript types itself.
//   node --test scripts/universe-effect.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { effectOf } from "../app/live/universe/universe-effect.ts";
import { BOXES, EDGES, RULES, SCENARIOS, type UvId } from "../app/live/universe/universe.ts";

const signs = (o: ReturnType<typeof effectOf>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v!.sign]));

test("1 no tick: empty result", () => {
  assert.deepEqual(effectOf({}, RULES), {});
});

test("2 Fed higher: yields up, liquidity down, stock down, coin down", () => {
  assert.deepEqual(signs(effectOf({ fed: "higher" }, RULES)), { yields: "up", liquidity: "down", stock: "down", coin: "down" });
});

test("3 Fed lower: the four reversed", () => {
  assert.deepEqual(signs(effectOf({ fed: "lower" }, RULES)), { yields: "down", liquidity: "up", stock: "up", coin: "up" });
});

test("4 Binance down: liq down, coin note", () => {
  assert.deepEqual(signs(effectOf({ binance: "down" }, RULES)), { liq: "down", coin: "note" });
});

test("5 Fed higher + Binance down (jay's drawing): coin down, with the down rule and the note", () => {
  const o = effectOf({ fed: "higher", binance: "down" }, RULES);
  assert.equal(o.coin!.sign, "down");
  assert.deepEqual(o.coin!.rules.map((r) => r.id), ["fed-higher-coin", "binance-down-coin"]);
  assert.deepEqual(signs(o), { yields: "up", liquidity: "down", stock: "down", coin: "down", liq: "down" });
});

test("6 Fed higher + Spot stronger: coin mixed, two rules", () => {
  const o = effectOf({ fed: "higher", spot: "stronger" }, RULES);
  assert.equal(o.coin!.sign, "mixed");
  assert.equal(o.coin!.rules.length, 2);
});

test("7 Fed lower + Spot stronger: coin up, two rules", () => {
  const o = effectOf({ fed: "lower", spot: "stronger" }, RULES);
  assert.equal(o.coin!.sign, "up");
  assert.equal(o.coin!.rules.length, 2);
});

test("8 a choice id no rule has: empty result, no error", () => {
  assert.deepEqual(effectOf({ fed: "sideways" }, RULES), {});
});

test("9 RSI below 50: coin note, one rule", () => {
  const o = effectOf({ rsi: "below" }, RULES);
  assert.deepEqual(signs(o), { coin: "note" });
  assert.equal(o.coin!.rules.length, 1);
});

test("10 Binance down + RSI below 50 (scenario S2): liq down; coin note, two rules", () => {
  const o = effectOf({ binance: "down", rsi: "below" }, RULES);
  assert.deepEqual(signs(o), { liq: "down", coin: "note" });
  assert.equal(o.coin!.rules.length, 2);
});

test("12 Dollar momentum above 70 (scenario S4): a note on yields and nothing else", () => {
  const o = effectOf({ dxy: "over" }, RULES);
  assert.deepEqual(signs(o), { yields: "note" });
  // a reading never overrules a cause: a hike still pushes the dollar up
  assert.equal(effectOf({ dxy: "over", fed: "higher" }, RULES).yields!.sign, "up");
});

test("a note after a direction keeps the direction; the order of rules does not matter", () => {
  const back = [...RULES].reverse();
  assert.equal(effectOf({ fed: "higher", binance: "down" }, back).coin!.sign, "down");
  assert.equal(effectOf({ fed: "higher", spot: "stronger" }, back).coin!.sign, "mixed");
});

// ── checks on the data, not on the function ──
const byId = Object.fromEntries(BOXES.map((b) => [b.id, b]));
const hasEdge = (a: UvId, b: UvId) => EDGES.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));

test("11 every rule from a gauge box gives a note (U13)", () => {
  for (const r of RULES) if (byId[r.when.box].gauge) assert.equal(r.sign, "note", r.id);
});

test("data: every rule names a real choice, has a note when it is a note, and its via follows drawn lines", () => {
  for (const r of RULES) {
    const box = byId[r.when.box];
    assert.ok(box.choices?.some((c) => c.id === r.when.choice), `${r.id}: choice`);
    assert.equal(r.sign === "note", r.note !== undefined, `${r.id}: note`);
    assert.equal(r.via[0], r.when.box, `${r.id}: via starts at the trigger`);
    assert.equal(r.via[r.via.length - 1], r.to, `${r.id}: via ends at the target`);
    for (let i = 1; i < r.via.length; i++) assert.ok(hasEdge(r.via[i - 1], r.via[i]), `${r.id}: no line ${r.via[i - 1]}–${r.via[i]}`);
  }
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length, "rule ids are unique");
});

test("data: scenarios tick real choices and name real boxes", () => {
  for (const s of SCENARIOS) {
    for (const [box, choice] of Object.entries(s.picks)) assert.ok(byId[box].choices?.some((c) => c.id === choice), `${s.id}: ${box}=${choice}`);
    for (const st of s.steps) for (const id of st.path) assert.ok(byId[id], `${s.id}: ${id}`);
    assert.ok(Object.keys(effectOf(s.picks, RULES)).length > 0, `${s.id}: has an effect`);
  }
});
