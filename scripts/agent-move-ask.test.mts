// Tests for lib/agent-move-ask.ts — the scenario panel's "Move the YES ask" helper (spec 6.4 and 6.6, 2026-12-11).
//
// No network: the loop runs against a fake Verex whose YES ask moves 1 cent per 5 jUSD, the way the operator's LMSR
// quote moves near 0.5 with b = 250. Run it like the rule tests:
//   node --test scripts/agent-move-ask.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { askIsPast, chunkJusd, isLoopbackUrl, moveAsk, type VerexOps } from "../lib/agent-move-ask.ts";

test("loopback guard: only this machine passes (spec 6.6)", () => {
  for (const ok of ["http://127.0.0.1:4000", "http://localhost:4000", "http://[::1]:4000", "https://localhost"]) {
    assert.equal(isLoopbackUrl(ok), true, ok);
  }
  for (const no of [
    "https://api.verex.example",
    "http://10.0.0.5:4000",
    "http://127.0.0.1.evil.example:4000",
    "http://localhost.evil.example",
    "not a url",
    "",
  ]) {
    assert.equal(isLoopbackUrl(no), false, no);
  }
});

test("askIsPast is strict and compares whole cents", () => {
  assert.equal(askIsPast("under", 0.49, 0.5), true);
  assert.equal(askIsPast("under", 0.5, 0.5), false);
  assert.equal(askIsPast("over", 0.51, 0.5), true);
  assert.equal(askIsPast("over", 0.5, 0.5), false);
  assert.equal(askIsPast("under", null, 0.5), false);
});

test("chunk size stays between 2 and 20 jUSD and never above what is left", () => {
  assert.equal(chunkJusd(0.001, 200), 2);
  assert.equal(chunkJusd(0.03, 200), 8);
  assert.equal(chunkJusd(0.3, 200), 20);
  assert.equal(chunkJusd(0.3, 6), 6);
});

/// A two-outcome market whose YES ask is `ask`; buying No lowers it, buying Yes raises it, 1 cent per 5 jUSD.
function fakeVerex(start: number, opts: { fills?: boolean } = {}) {
  let center = start - 0.01;
  const buys: { outcome: string; jusd: number }[] = [];
  const ops: VerexOps = {
    outcomes: async () => ["Yes", "No"],
    bestAsk: async () => Number((center + 0.01).toFixed(2)),
    buy: async (_slug, outcome, jusd) => {
      buys.push({ outcome, jusd });
      if (opts.fills === false) return 0;
      center += (outcome === "Yes" ? 1 : -1) * (jusd / 5) * 0.01;
      return jusd;
    },
  };
  return { ops, buys };
}

test("under: buys No until the YES ask is under the price", async () => {
  const { ops, buys } = fakeVerex(0.52);
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "under", price: 0.5 });
  assert.equal(r.ok, true, r.message);
  assert.equal(r.before, 0.52);
  // one cent of room under the price, for the agent's own buy (UNDER_ROOM)
  assert.ok(r.after! <= 0.48, `after ${r.after}`);
  assert.ok(buys.every((b) => b.outcome === "No"));
  assert.equal(r.bought, "No");
  assert.ok(r.spentJusd > 0 && r.spentJusd < 40, `spent ${r.spentJusd}`);
});

test("over: buys Yes until the YES ask is over the price", async () => {
  const { ops, buys } = fakeVerex(0.47);
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "over", price: 0.5 });
  assert.equal(r.ok, true, r.message);
  assert.ok(r.after! > 0.5);
  assert.ok(buys.every((b) => b.outcome === "Yes"));
});

test("under with no room yet: 0.49 is under 0.50 but still buys down to 0.48", async () => {
  const { ops, buys } = fakeVerex(0.49);
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "under", price: 0.5 });
  assert.equal(r.ok, true, r.message);
  assert.ok(buys.length > 0);
  assert.ok(r.after! <= 0.48);
});

test("already past: buys nothing", async () => {
  const { ops, buys } = fakeVerex(0.55);
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "over", price: 0.5 });
  assert.equal(r.ok, true);
  assert.equal(buys.length, 0);
  assert.equal(r.spentJusd, 0);
});

test("the spending limit holds: stops at maxJusd and reports failure", async () => {
  const { ops, buys } = fakeVerex(0.9);
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "under", price: 0.2, maxJusd: 30 });
  assert.equal(r.ok, false);
  assert.ok(r.spentJusd <= 30 + 1e-9, `spent ${r.spentJusd}`);
  assert.ok(buys.reduce((a, b) => a + b.jusd, 0) <= 30 + 1e-9);
  assert.match(r.message, /could not get/);
});

test("an order that fills nothing ends the loop at once", async () => {
  const { ops, buys } = fakeVerex(0.52, { fills: false });
  const r = await moveAsk(ops, { slug: "m", outcome: "Yes", side: "under", price: 0.5 });
  assert.equal(r.ok, false);
  assert.equal(buys.length, 1);
  assert.match(r.message, /filled nothing/);
});

test("a market without two outcomes is refused before any trade", async () => {
  const { ops, buys } = fakeVerex(0.52);
  const r = await moveAsk({ ...ops, outcomes: async () => ["A", "B", "C"] }, { slug: "m", outcome: "Yes", side: "under", price: 0.5 });
  assert.equal(r.ok, false);
  assert.equal(buys.length, 0);
});
