// JYSE, the make-believe stock exchange: its sessions, its official prices, and the quote route (2026-12-19).
//   npx tsx --test scripts/jyse-rules.test.mts
// Spec: plan-rabbit-ccip-uniswap-bridge-demo.md, Part G. Times are given in UTC; New York is UTC-5 in winter and UTC-4 in summer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STOCKS, nextChange, officialAt, replayQuote, sessionAt } from "../lib/jyse.ts";
import { REOPEN, WEEKENDS } from "../lib/weekend-data.ts";
import { GET } from "../app/api/jyse/quote/route.ts";

const at = (iso: string) => new Date(iso);

test("sessions on a winter weekday, at each edge", () => {
  for (const [utc, want] of [
    ["2026-12-16T08:59:59Z", "overnight"], // Wed 03:59:59
    ["2026-12-16T09:00:00Z", "pre"], // 04:00
    ["2026-12-16T14:29:59Z", "pre"],
    ["2026-12-16T14:30:00Z", "regular"], // 09:30
    ["2026-12-16T20:59:59Z", "regular"],
    ["2026-12-16T21:00:00Z", "post"], // 16:00
    ["2026-12-17T00:59:59Z", "post"],
    ["2026-12-17T01:00:00Z", "overnight"], // 20:00
  ]) assert.equal(sessionAt(at(utc)), want, utc);
});

test("the weekend: from Friday 20:00 to Sunday 20:00", () => {
  for (const [utc, want] of [
    ["2026-12-19T00:59:59Z", "post"], // Fri 19:59:59
    ["2026-12-19T01:00:00Z", "weekend"], // Fri 20:00
    ["2026-12-21T00:59:59Z", "weekend"], // Sun 19:59:59
    ["2026-12-21T01:00:00Z", "overnight"], // Sun 20:00
  ]) assert.equal(sessionAt(at(utc)), want, utc);
});

test("daylight saving: the same New York hours in summer, and a weekend one hour short or long", () => {
  assert.equal(sessionAt(at("2026-07-15T13:30:00Z")), "regular"); // Wed 09:30, UTC-4
  assert.equal(sessionAt(at("2026-07-15T13:29:59Z")), "pre");
  // 2026-03-08 the clocks go forward: Fri 20:00 is 01:00Z, Sun 20:00 is 00:00Z
  assert.deepEqual(["2026-03-07T00:59:59Z", "2026-03-07T01:00:00Z", "2026-03-08T23:59:59Z", "2026-03-09T00:00:00Z"].map((t) => sessionAt(at(t))), ["post", "weekend", "weekend", "overnight"]);
  // 2026-11-01 they go back: Fri 20:00 is 00:00Z, Sun 20:00 is 01:00Z
  assert.deepEqual(["2026-10-30T23:59:59Z", "2026-10-31T00:00:00Z", "2026-11-02T00:59:59Z", "2026-11-02T01:00:00Z"].map((t) => sessionAt(at(t))), ["post", "weekend", "weekend", "overnight"]);
});

test("the official price stands still all weekend, at Friday's last price, and moves again after it", () => {
  for (const s of STOCKS) {
    const friday = officialAt(s, at("2026-12-19T00:59:59.999Z"));
    for (const t of ["2026-12-19T01:00:00Z", "2026-12-19T15:20:00Z", "2026-12-21T00:59:59Z"]) {
      const q = officialAt(s, at(t));
      assert.deepEqual([q.price, q.asOf.toISOString()], [friday.price, "2026-12-19T01:00:00.000Z"], `${s.symbol} ${t}`);
    }
    const week = Array.from({ length: 40 }, (_, i) => officialAt(s, new Date(Date.UTC(2026, 11, 16, 15, i * 7))).price);
    assert.ok(new Set(week).size > 10, `${s.symbol} moves on a weekday`);
    assert.ok(week.every((p) => Math.abs(p / s.base - 1) < 0.03));
  }
  // across both clock changes too
  assert.equal(officialAt(STOCKS[0], at("2026-03-08T20:00:00Z")).asOf.toISOString(), "2026-03-07T01:00:00.000Z");
  assert.equal(officialAt(STOCKS[0], at("2026-11-01T20:00:00Z")).asOf.toISOString(), "2026-10-31T00:00:00.000Z");
});

test("the next change of session", () => {
  assert.deepEqual(nextChange(at("2026-12-16T15:00:00Z")), { at: at("2026-12-16T21:00:00Z"), to: "post" });
  assert.deepEqual(nextChange(at("2026-12-19T15:20:00Z")), { at: at("2026-12-21T01:00:00Z"), to: "overnight" });
});

test("the test clock gives JAYX the same official price as the Weekend Price demo, every hour of every weekend", () => {
  for (const w of WEEKENDS)
    for (let h = 0; h <= REOPEN; h++) {
      const q = replayQuote(w.id, h)!;
      assert.equal(q.price, w.hours[h].official);
      assert.equal(q.session, h < REOPEN ? "weekend" : "overnight");
    }
  assert.equal(replayQuote("gap", 49), null);
  assert.equal(replayQuote("gap", 1.5), null);
  assert.equal(replayQuote("nope", 1), null);
});

test("the route", async () => {
  const get = async (q: string) => { const r = await GET(new Request(`http://localhost/api/jyse/quote?${q}`)); return { status: r.status, json: await r.json() }; };
  const gap = await get("symbol=JAYX&weekend=gap&hour=48");
  assert.deepEqual([gap.status, gap.json.price, gap.json.session, gap.json.madeUp], [200, 94.8, "overnight", true]);
  assert.equal((await get("symbol=jayx")).json.symbol, "JAYX");
  assert.equal((await get("symbol=CARRT")).status, 200);
  assert.equal((await get("symbol=IBM")).status, 404);
  assert.equal((await get("")).status, 404);
  assert.equal((await get("symbol=JAYX&weekend=gap&hour=99")).status, 400);
  assert.equal((await get("symbol=JAYX&weekend=gap")).status, 400);
  assert.equal((await get("symbol=CARRT&weekend=gap&hour=3")).status, 400); // only JAYX has test weekends
});
