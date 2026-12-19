// Weekend Price demo: five liquidation rules on four made-up weekends, and the page's five scenarios (2026-12-19).
//   npx tsx --test scripts/weekend-rules.test.mts
// Spec: plan-rabbit-ccip-uniswap-bridge-demo.md, Part E. Hour 0 is Friday 20:00 in New York, hour 48 is Sunday 20:00.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FRIDAY_CLOSE, LINE, REOPEN, VOLUME_BAR, WEEKENDS, type WeekendId } from "../lib/weekend-data.ts";
import { RULES, SMOOTHING, replay, type RuleId } from "../lib/weekend-rules.ts";
import { WEEKEND_SCENARIOS, runWeekendScenario } from "../lib/weekend-scenarios.ts";

const weekend = (id: WeekendId) => WEEKENDS.find((w) => w.id === id)!;

// All twenty results: [hour of the liquidation or null, did the official open prove it right, hours without new loans].
type Row = [number | null, boolean | null, number];
const EXPECTED: Record<WeekendId, Record<RuleId, Row>> = {
  calm: { freeze: [null, null, 0], instant: [null, null, 0], smoothed: [null, null, 0], two: [null, null, 0], warning: [null, null, 0] },
  drop: { freeze: [null, null, 0], instant: [39, false, 0], smoothed: [null, null, 0], two: [null, null, 0], warning: [null, null, 1] },
  gap: { freeze: [48, true, 0], instant: [22, true, 0], smoothed: [37, true, 0], two: [23, true, 0], warning: [48, true, 26] },
  thin: { freeze: [null, null, 0], instant: [null, null, 9], smoothed: [null, null, 9], two: [null, null, 9], warning: [null, null, 9] },
};

for (const id of Object.keys(EXPECTED) as WeekendId[])
  for (const rule of Object.keys(EXPECTED[id]) as RuleId[])
    test(`${id} / ${rule}`, () => {
      const r = replay(rule, weekend(id));
      assert.deepEqual([r.liquidatedAt, r.right, r.steps.filter((s) => s.stopped).length], EXPECTED[id][rule]);
    });

test("the table covers every rule and every weekend", () => {
  assert.deepEqual(RULES.map((r) => r.id), ["freeze", "instant", "smoothed", "two", "warning"]);
  assert.deepEqual(WEEKENDS.map((w) => w.id), Object.keys(EXPECTED));
});

test("the weekends have the shapes the plan asks for", () => {
  for (const w of WEEKENDS) {
    assert.equal(w.hours.length, REOPEN + 1);
    assert.ok(w.hours.slice(0, REOPEN).every((h) => h.official === FRIDAY_CLOSE), `${w.id}: the official price is frozen until the reopening`);
  }
  const total = (id: WeekendId) => weekend(id).hours.reduce((sum, h) => sum + h.volume, 0);
  assert.equal(LINE, FRIDAY_CLOSE * 0.95);
  assert.equal(Math.min(...weekend("drop").hours.map((h) => h.token)), 93.3); // 6.7% down, for one hour
  assert.equal(weekend("drop").hours.filter((h) => h.token <= LINE).length, 1);
  assert.equal(Math.round(FRIDAY_CLOSE - weekend("gap").hours[REOPEN].official), 5);
  assert.ok(total("thin") < VOLUME_BAR);
  for (const id of ["calm", "drop", "gap"] as const) assert.ok(total(id) > VOLUME_BAR, id);
});

test("no rule looks ahead: changing the later hours changes nothing before them", () => {
  for (const w of WEEKENDS)
    for (const { id } of RULES)
      for (const cut of [10, 22, 39, 47]) {
        const other = { ...w, hours: w.hours.map((h, i) => (i > cut ? { ...h, official: 1, token: 1, futures: 1, volume: 9e9 } : h)) };
        assert.deepEqual(replay(id, other).steps.slice(0, cut + 1), replay(id, w).steps.slice(0, cut + 1), `${w.id}/${id}/${cut}`);
      }
});

test("the smoothed price closes half of a gap in six hours", () => {
  assert.ok(Math.abs((1 - SMOOTHING) ** 6 - 0.5) < 0.01);
});

test("without the volume bar the thin token fools the instant rule", () => {
  const r = replay("instant", weekend("thin"), 0);
  assert.deepEqual([r.liquidatedAt, r.right], [30, false]);
});

test("five scenarios, each passes its own checks; an unknown one is refused", () => {
  assert.deepEqual(WEEKEND_SCENARIOS.map((s) => s.id), ["1", "2", "3", "4", "5"]);
  for (const s of WEEKEND_SCENARIOS) {
    const r = runWeekendScenario(s.id);
    assert.ok(r && r.ok && r.checks.length >= 3, `${s.id}: ${JSON.stringify(r?.checks.filter((c) => !c.ok))}`);
  }
  assert.equal(runWeekendScenario("6"), null);
});

test("the routes: state and scenarios locally, 403 on the deployed site", async () => {
  const state = await import("../app/api/weekend/state/route.ts");
  const scenario = await import("../app/api/weekend/scenario/route.ts");
  const post = (id: string) => scenario.POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }));
  const before = process.env.APP_MODE;
  try {
    process.env.APP_MODE = "local";
    const ok = await state.GET(new Request("http://localhost/x"));
    const j = await ok.json();
    assert.equal(ok.status, 200);
    assert.deepEqual(j.weekends.map((w: { results: unknown[] }) => w.results.length), [5, 5, 5, 5]);
    assert.equal((await (await post("2")).json()).ok, true);
    assert.equal((await post("9")).status, 400);
    process.env.APP_MODE = "cloud";
    assert.equal((await state.GET(new Request("http://localhost/x"))).status, 403);
    assert.equal((await post("2")).status, 403);
  } finally {
    if (before === undefined) delete process.env.APP_MODE; else process.env.APP_MODE = before;
  }
});
