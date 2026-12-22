// Jayverse 지도의 데모 탭이 데모와 맞는지 (2026-12-19). npx tsx --test scripts/jayverse-demos.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { EDGES, NODES } from "../app/live/stack/jayverse";
import { DEMOS, JBACKED } from "../app/live/stack/jayverse-demos";
import { GUIDES } from "../app/live/stack/jayverse-guides";
import { SECURITY_DETAIL } from "../app/live/stack/jayverse-security";
import { CONNECTOR, ONCALL, OTC, PROOF, SECURITY, WON_ABROAD } from "../app/live/stack/jayverse-scenarios";
import { DOCS, SCENARIO_GROUPS, docHref } from "../lib/jayverse-docs";
import { BRIDGE_SCENARIOS } from "../lib/bridge-scenarios";
import { SCENARIOS as COMBO_SCENARIOS } from "../lib/combo-scenarios";
import type { DemoScenario } from "../lib/demo-scenarios";
import { HOOK_SCENARIOS } from "../lib/hook-scenarios";
import { SCENARIOS as JBACKED_SCENARIOS } from "../lib/jbacked-scenarios";
import { JKRW_SCENARIOS } from "../lib/jkrw-scenarios";
import { WEEKEND_SCENARIOS } from "../lib/weekend-scenarios";

const REAL: Record<string, DemoScenario[]> = {
  jkrw: JKRW_SCENARIOS, "bridge-swap": BRIDGE_SCENARIOS, "hook-trap": HOOK_SCENARIOS, "combo-vault": COMBO_SCENARIOS, "weekend-price": WEEKEND_SCENARIOS,
  jbacked: JBACKED_SCENARIOS,
};
const demos = [...DEMOS, JBACKED];
const all = [...[...demos, ...GUIDES].flatMap((d) => d.scenarios), ...CONNECTOR, ...WON_ABROAD, ONCALL];

test("every scenario a demo runs is on the map, in the same order", () => {
  assert.deepEqual(demos.map((d) => d.id), Object.keys(REAL));
  for (const d of demos) assert.deepEqual(d.scenarios.map((s) => [s.id, s.title.en]), REAL[d.id].map((s) => [`${d.id}-${s.id}`, `${s.id}. ${s.title.en}`]));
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

test("the CRE tab links to a docs page of its own", () => {
  for (const g of GUIDES) assert.ok(DOCS.some((d) => docHref(d.slug) === g.links[0].href && d.slug === g.id), g.id);
});

// jay, 2026-12-22: "group1 : Detail to ACP Checkout, move Issuer/STO to last which will be Group last with the scenario for the JBlacked.
// Group 2: jKRW to CRE, You can remove Harness/Loop". 문서의 시나리오 페이지는 지도의 탭과 같은 순서다(Detail 은 지도에만 있다).
test("the scenarios come in the tabs' five groups, and Harness · Loop is gone", () => {
  assert.deepEqual(SCENARIO_GROUPS.map((g) => g.label), [
    "UMA", "Agent Team", "Human Proof", "x402 Combos", "MPP Data", "ACP Checkout",
    "jKRW", "Bridge & Swap", "Hook Trap", "Combo Vault", "Weekend Price", "CRE",
    "Issuer · STO", "JBacked", "OTC", "Connector", "Won Abroad",
    "Proof", "Security",
    "Duet", "On-call",
  ]);
  assert.ok(!GUIDES.some((g) => g.id === "harness-loop"));
});

// jay, 2026-12-22: "add this scenarios to Orange group" — 기사에 나온 장외거래 흐름 셋이 주황 묶음의 OTC 탭에 있고,
// 단계마다 지도에 선이 있다(지도는 선이 없는 칸 쌍을 "선이 없습니다"로 알린다).
test("the OTC tab has the three flows from the news, each step on a line of the map", () => {
  assert.deepEqual(OTC.map((s) => s.id), ["otc-kdac", "otc-nextblock", "otc-kr-dealer"]);
  const lines = new Set(EDGES.flatMap((e) => [`${e.a}|${e.b}`, `${e.b}|${e.a}`]));
  for (const s of OTC) for (const st of s.steps) st.path.forEach((id, i) => {
    assert.ok(NODES.some((n) => n.id === id), `${s.id}: no box ${id}`);
    if (i) assert.ok(lines.has(`${st.path[i - 1]}|${id}`), `${s.id}: no line ${st.path[i - 1]}–${id}`);
  });
  const ids = NODES.map((n) => `${n.col},${n.row}`);
  assert.equal(new Set(ids).size, ids.length, "two boxes share a place on the map");
});

// jay, 2026-12-22: "Add a scenarios to new Yellow group after Orange group with specific entities that could be real entity in Korea
// or US" — 노란 Proof 탭: 한국(업비트 · 넥스트블록 · jKRW)과 미국(코인베이스 · 크라켄)의 다섯 흐름. 실제로 하는 일(코인베이스, 크라켄)은
// 출처가 있고, 설계인 것은 요약이 그렇게 말한다. 단계마다 지도에 선이 있다.
test("the yellow Proof tab names real Korean and US entities, cites the real ones, and every step is on a line", () => {
  assert.deepEqual(PROOF.map((s) => s.id), ["proof-upbit", "proof-coinbase", "proof-nextblock", "proof-jkrw-reserve", "proof-kraken"]);
  const lines = new Set(EDGES.flatMap((e) => [`${e.a}|${e.b}`, `${e.b}|${e.a}`]));
  for (const s of PROOF) for (const st of s.steps) st.path.forEach((id, i) => {
    assert.ok(NODES.some((n) => n.id === id), `${s.id}: no box ${id}`);
    if (i) assert.ok(lines.has(`${st.path[i - 1]}|${id}`), `${s.id}: no line ${st.path[i - 1]}–${id}`);
  });
  for (const id of ["proof-coinbase", "proof-kraken"]) assert.match(PROOF.find((s) => s.id === id)!.basedOn!.url!, /^https:\/\//, id);
  for (const id of ["proof-upbit", "proof-nextblock"]) assert.match(PROOF.find((s) => s.id === id)!.summary.en, /design/, id);
  const ids = NODES.map((n) => `${n.col},${n.row}`);
  assert.equal(new Set(ids).size, ids.length, "two boxes share a place on the map");
});

// jay, 2026-12-22: "add this security issues to Yellow group" → "as one box like security" — 탭 하나, 칸 하나. 사건마다 출처가 있고(5번은
// 사건이 아니라 첫 대응), 마지막 단계는 보안 점검 칸에서 나간다. 공개 페이지라 우리 쪽 상태는 적지 않는다.
test("the yellow Security tab: eleven checks, each incident cited, each ending at the Security box, on lines of the map", () => {
  assert.equal(SECURITY.length, 11);
  const lines = new Set(EDGES.flatMap((e) => [`${e.a}|${e.b}`, `${e.b}|${e.a}`]));
  for (const s of SECURITY) {
    if (s.id !== "sec-first-step") assert.match(s.basedOn!.url!, /^https:\/\//, s.id);
    assert.equal(s.steps.at(-1)!.path[0], "security", s.id);
    for (const st of s.steps) st.path.forEach((id, i) => {
      assert.ok(NODES.some((n) => n.id === id), `${s.id}: no box ${id}`);
      if (i) assert.ok(lines.has(`${st.path[i - 1]}|${id}`), `${s.id}: no line ${st.path[i - 1]}–${id}`);
    });
  }
  const ids = NODES.map((n) => `${n.col},${n.row}`);
  assert.equal(new Set(ids).size, ids.length, "two boxes share a place on the map");
  assert.doesNotMatch(JSON.stringify([SECURITY, SECURITY_DETAIL]), /pnpm|JYVE|Verex|jUSD|jKRW/, "nothing about our own setup");
});

// jay, 2026-12-22: "adding entity's mistakes and link to show popup of code or something and diagram"
test("every Security scenario has its mistakes, a diagram with a stop, and weak and safer code", () => {
  assert.deepEqual(Object.keys(SECURITY_DETAIL), SECURITY.map((s) => s.id));
  for (const [id, d] of Object.entries(SECURITY_DETAIL)) {
    assert.ok(d.mistakes.length >= 2, id);
    assert.ok(d.code.bad && d.code.good && d.code.note.ko && d.code.note.en, id);
    const kinds = d.diagram.msgs.map((x) => x.kind);
    assert.ok(kinds.includes("bad"), id);
    // 막는 줄은 모두 뒤에 모여 있어야 "점검이 있었다면" 선이 맞다
    assert.ok(kinds.indexOf("stop") > 0 && kinds.slice(kinds.indexOf("stop")).every((k) => k === "stop"), id);
    for (const x of d.diagram.msgs) assert.ok(x.from < d.diagram.lanes.length && x.to < d.diagram.lanes.length, id);
  }
});
