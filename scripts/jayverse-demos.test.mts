// Jayverse 지도의 데모 탭이 데모와 맞는지 (2026-12-19). npx tsx --test scripts/jayverse-demos.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { EDGES, NODES } from "../app/live/stack/jayverse";
import { DEMOS } from "../app/live/stack/jayverse-demos";
import { GUIDES } from "../app/live/stack/jayverse-guides";
import { DOCS, docHref } from "../lib/jayverse-docs";
import { BRIDGE_SCENARIOS } from "../lib/bridge-scenarios";
import { SCENARIOS as COMBO_SCENARIOS } from "../lib/combo-scenarios";
import type { DemoScenario } from "../lib/demo-scenarios";
import { HOOK_SCENARIOS } from "../lib/hook-scenarios";
import { JKRW_SCENARIOS } from "../lib/jkrw-scenarios";
import { WEEKEND_SCENARIOS } from "../lib/weekend-scenarios";

const REAL: Record<string, DemoScenario[]> = {
  jkrw: JKRW_SCENARIOS, "bridge-swap": BRIDGE_SCENARIOS, "hook-trap": HOOK_SCENARIOS, "combo-vault": COMBO_SCENARIOS, "weekend-price": WEEKEND_SCENARIOS,
};
const all = [...DEMOS, ...GUIDES].flatMap((d) => d.scenarios);

test("every scenario a demo runs is on the map, in the same order", () => {
  assert.deepEqual(DEMOS.map((d) => d.id), Object.keys(REAL));
  for (const d of DEMOS) assert.deepEqual(d.scenarios.map((s) => [s.id, s.title.en]), REAL[d.id].map((s) => [`${d.id}-${s.id}`, `${s.id}. ${s.title.en}`]));
});

test("each one has steps, in both languages, along lines that are drawn", () => {
  const boxes = new Set(NODES.map((n) => n.id));
  const lines = new Set(EDGES.flatMap((e) => [`${e.a}|${e.b}`, `${e.b}|${e.a}`]));
  for (const s of all) {
    assert.ok(s.steps.length >= 3, `${s.id} has ${s.steps.length} steps`);
    for (const st of s.steps) {
      for (const x of [st.title, st.what]) assert.ok(x.ko.trim() && x.en.trim() && /[가-힣]/.test(x.ko) && !/[가-힣]/.test(x.en), `${s.id}: ${x.en}`);
      st.path.forEach((id, i) => {
        assert.ok(boxes.has(id), `${s.id}: no box ${id}`);
        if (i) assert.ok(lines.has(`${st.path[i - 1]}|${id}`), `${s.id}: no line ${st.path[i - 1]}–${id}`);
      });
    }
  }
});

test("the CRE and Harness tabs link to a docs page of their own", () => {
  for (const g of GUIDES) assert.ok(DOCS.some((d) => docHref(d.slug) === g.links[0].href && d.slug === g.id), g.id);
});
