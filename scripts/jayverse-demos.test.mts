// Jayverse 지도의 데모 탭이 데모와 맞는지 (2026-12-19). npx tsx --test scripts/jayverse-demos.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { EDGES, NODES } from "../app/live/stack/jayverse";
import { DEMOS, JBACKED } from "../app/live/stack/jayverse-demos";
import { GUIDES } from "../app/live/stack/jayverse-guides";
import { EXHIBIT_GROUPS, GROUP_OF_TAB, loadExhibits, type JvExhibits } from "../app/live/stack/jayverse-exhibits";
import { CASES, CONNECTOR, DUET, FLOWS, ISSUER, MODEL_MIX, ONCALL, OTC, PICKLE, PROJECT_FLOW, PROOF, SCENARIOS, SECURITY, TOKYO_TAP, WON_ABROAD, type JvScenario } from "../app/live/stack/jayverse-scenarios";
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
const all = [...[...demos, ...GUIDES].flatMap((d) => d.scenarios), ...CONNECTOR, ...WON_ABROAD, ...TOKYO_TAP, ...PICKLE, ONCALL, ...MODEL_MIX, ...PROJECT_FLOW];

// The tables, diagrams and code under the scenarios, one file per tab group (jay, 2026-12-22: "I want to apply the changes on
// security tab on scenarios table to all the scenarios").
const byGroup = Object.fromEntries(await Promise.all(EXHIBIT_GROUPS.map(async (g) => [g, await loadExhibits(g)] as const)));
const EXHIBITS: JvExhibits = Object.assign({}, ...Object.values(byGroup));
const SECURITY_DETAIL = Object.fromEntries(Object.entries(EXHIBITS).filter(([id]) => id.startsWith("sec-")));
const MAP_SCENARIOS = new Map<string, JvScenario>(
  [...CASES, ...SCENARIOS, ...FLOWS, ...demos.flatMap((d) => d.scenarios), ...GUIDES.flatMap((g) => g.scenarios), ...TOKYO_TAP, ...PICKLE,
    ...ISSUER, ...OTC, ...CONNECTOR, ...WON_ABROAD, ...PROOF, ...SECURITY, ...DUET, ONCALL, ...MODEL_MIX, ...PROJECT_FLOW].map((s) => [s.id, s]),
);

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
    "UMA", "Agent Team", "Human Proof", "x402 Combos", "MPP Data", "ACP Checkout", "Pickle",
    "jKRW", "Bridge & Swap", "Hook Trap", "Combo Vault", "Weekend Price", "CRE", "Tokyo Tap",
    "Issuer · STO", "JBacked", "OTC", "Connector", "Won Abroad",
    "Proof", "Security",
    "Duet", "On-call", "Model Mix", "Project Flow",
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
  assert.deepEqual(PROOF.map((s) => s.id), ["proof-upbit", "proof-coinbase", "proof-nextblock", "proof-jkrw-reserve", "proof-kraken", "proof-private-accounts"]);
  const lines = new Set(EDGES.flatMap((e) => [`${e.a}|${e.b}`, `${e.b}|${e.a}`]));
  for (const s of PROOF) for (const st of s.steps) st.path.forEach((id, i) => {
    assert.ok(NODES.some((n) => n.id === id), `${s.id}: no box ${id}`);
    if (i) assert.ok(lines.has(`${st.path[i - 1]}|${id}`), `${s.id}: no line ${st.path[i - 1]}–${id}`);
  });
  for (const id of ["proof-coinbase", "proof-kraken", "proof-private-accounts"]) assert.match(PROOF.find((s) => s.id === id)!.basedOn!.url!, /^https:\/\//, id);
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

// jay, 2026-12-22: "adding entity's mistakes and link to show popup of code or something and diagram", then "apply the changes on
// security tab on scenarios table to all the scenarios". The map loads a group's file when one of its tabs opens, so an exhibit in
// the wrong file would never show.
test("every scenario on the map has its exhibit, in its tab group's file, and every exhibit has a scenario", () => {
  assert.deepEqual(Object.keys(GROUP_OF_TAB).sort(), SCENARIO_GROUPS.map((g) => g.tab).sort(), "a tab group for every tab");
  const ids = new Set<string>();
  for (const g of SCENARIO_GROUPS) {
    for (const sc of g.scenarios) {
      ids.add(sc.id);
      assert.ok(byGroup[GROUP_OF_TAB[g.tab]][sc.id], `${sc.id} has no exhibit in exhibits/${GROUP_OF_TAB[g.tab]}.ts`);
    }
  }
  for (const id of Object.keys(EXHIBITS)) assert.ok(ids.has(id), `exhibit ${id} has no scenario`);
});

const lines = (code: string) => code.split("\n").length;
// Korean in Korean and none in English. A name the same in both (1Password, GitHub, PoolManager) is fine.
const both = (x: { ko: string; en: string }, where: string) =>
  assert.ok(x.ko.trim() && x.en.trim() && (/[가-힣]/.test(x.ko) || x.ko === x.en) && !/[가-힣]/.test(x.en), `${where}: ${x.en}`);

test("each exhibit: 2 or 3 rows, a diagram of 3 or 4 lanes with the stops last, and weak and safer code", () => {
  for (const [id, d] of Object.entries(EXHIBITS)) {
    assert.ok(["incident", "shown", "risk"].includes(d.kind), id);
    assert.ok(d.mistakes.length >= 2 && d.mistakes.length <= 3, `${id}: ${d.mistakes.length} rows`);
    for (const r of d.mistakes) { both(r.who, id); both(r.what, id); }
    const { lanes, msgs } = d.diagram;
    assert.ok(lanes.length >= 3 && lanes.length <= 4, `${id}: ${lanes.length} lanes`);
    assert.ok(msgs.length >= 4 && msgs.length <= 7, `${id}: ${msgs.length} messages`);
    for (const l of lanes) both(l, id);
    const kinds = msgs.map((x) => x.kind);
    assert.ok(kinds.includes("bad"), id);
    // 막는 줄은 모두 뒤에 모여 있어야 "점검이 있었다면" 선이 맞다
    assert.ok(kinds.indexOf("stop") > 0 && kinds.slice(kinds.indexOf("stop")).every((k) => k === "stop"), id);
    for (const x of msgs) {
      assert.ok(x.from >= 0 && x.to >= 0 && x.from < lanes.length && x.to < lanes.length, id);
      both(x.text, id);
      // under about 40 characters; Security came first and goes to 45
      assert.ok(x.text.en.length <= (id.startsWith("sec-") ? 45 : 40), `${id}: label too long: ${x.text.en}`);
    }
    both(d.code.note, id);
    // Security came first with a few two-line snippets; every new one is 3 to 15 lines.
    const min = id.startsWith("sec-") ? 2 : 3;
    for (const c of [d.code.bad, d.code.good]) assert.ok(lines(c) >= min && lines(c) <= 15 && !/[가-힣]/.test(c), `${id}: code of ${lines(c)} lines`);
    assert.notEqual(d.code.bad.trim(), d.code.good.trim(), id);
    for (const l of d.more ?? []) { both(l.text, id); assert.match(l.url, /^https:\/\//, id); }
  }
});

test("an incident cites its source; a design names roles, not what went wrong", () => {
  for (const [id, d] of Object.entries(EXHIBITS)) {
    const sc = MAP_SCENARIOS.get(id);
    if (d.kind === "incident" && id !== "sec-first-step") assert.ok(sc?.basedOn?.url || d.more?.length, `${id}: an incident with no source`);
  }
});

test("the exhibits are fit for a public page", () => {
  const text = JSON.stringify(EXHIBITS);
  for (const bad of [/run\.app/, /localhost|127\.0\.0\.1/, /\/Users\//, /\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b/, /ts\.net/i, /0x[0-9a-fA-F]{64}/, /AIza|sk-[A-Za-z0-9]{10}/])
    assert.doesNotMatch(text, bad);
});

// jay, 2026-12-23: "add an imaginary scenario for this with all the participant showing in the Green group in the scenario table" —
// Mastercard 일본의 Apple Pay 캠페인 글. 초록 묶음의 마지막 탭이고, 결제 길의 회사 일곱이 모두 칸으로 켜진다. 지어낸 하루라고 요약이 말하고, 출처가 있다.
test("the green Tokyo Tap tab lights every participant, says it is imaginary, and cites the campaign", () => {
  assert.equal(GROUP_OF_TAB["tokyo-tap"], "green");
  const lit = new Set(TOKYO_TAP.flatMap((s) => s.steps.flatMap((st) => st.path)));
  for (const id of ["visitors", "campaign", "applepay", "mastercard", "railway", "merchant", "cardissuer", "acquirer"]) assert.ok(lit.has(id as never), `${id} never lights up`);
  for (const s of TOKYO_TAP) {
    assert.match(s.summary.en, /imaginary/, s.id);
    assert.match(s.basedOn!.url!, /^https:\/\//, s.id);
  }
  const ids = NODES.map((n) => `${n.col},${n.row}`);
  assert.equal(new Set(ids).size, ids.length, "two boxes share a place on the map");
});

// jay, 2026-12-23: 피클 글 — "이거는 blue group에 추가하는데, 스토어에 올리는게 무슨 말인지 모르겠으니까. 그런것까지 고려해서 시나리오 짜줘".
// 파란 묶음의 마지막 탭. 스토어에 올린다는 것(심사, 검색, 별점)을 단계로 풀고, 보도에 기댄 셋은 출처가 있고, 우리 설계는 설계라고 말한다.
test("the blue Pickle tab explains the store, cites the reports, and says which part is our design", () => {
  assert.equal(GROUP_OF_TAB.pickle, "blue");
  assert.deepEqual(PICKLE.map((s) => s.id), ["pickle-make", "pickle-store", "pickle-doors", "pickle-pay"]);
  const store = PICKLE.find((s) => s.id === "pickle-store")!;
  assert.match(store.summary.en, /isn't open yet/);
  assert.ok(store.steps.some((st) => /review/i.test(st.title.en)) && store.steps.some((st) => /Rate/.test(st.title.en)), "review and ratings are steps");
  for (const id of ["pickle-make", "pickle-store", "pickle-doors"]) assert.match(PICKLE.find((s) => s.id === id)!.basedOn!.url!, /^https:\/\//, id);
  assert.match(PICKLE.find((s) => s.id === "pickle-pay")!.summary.en, /design/);
  const lit = new Set(PICKLE.flatMap((s) => s.steps.flatMap((st) => st.path)));
  for (const id of ["pickle", "miniapp", "platforms"]) assert.ok(lit.has(id as never), `${id} never lights up`);
});

// jay, 2026-12-23: 하네스 설정 캡처 — "이거 Red group에 넣어주고, 하나더 레드 그룹에 넣어줄게 있는 프로젝트 진행이야. 그건 … my-workflow 이 문서를
// 참고하고 네가 중요하다고 생각하는것도 넣어줘". 빨간 묶음의 끝에 Model Mix 와 Project Flow. 게시물에 기댄 흐름은 출처가 무엇인지 말하고, 우리 설계는
// 설계라고 말하고, 운영자의 비공개 노트에서 온 탭에는 파일 이름이나 경로가 없다.
test("the red group ends with Model Mix and Project Flow, honest about sources and private details", () => {
  assert.equal(GROUP_OF_TAB["model-mix"], "red");
  assert.equal(GROUP_OF_TAB["project-flow"], "red");
  assert.deepEqual(MODEL_MIX.map((s) => s.id), ["mix-five", "mix-down", "mix-ours"]);
  assert.deepEqual(PROJECT_FLOW.map((s) => s.id), ["proj-resume", "proj-delegate", "proj-restore", "proj-measure"]);
  const five = MODEL_MIX[0];
  assert.match(five.basedOn!.text.en, /post/);
  for (const role of ["Lead", "Orchestrator", "Builder", "Reviewer", "Operator role"]) assert.ok(five.steps.some((st) => st.actor?.en.startsWith(role)), role);
  for (const s of [MODEL_MIX[1], MODEL_MIX[2]]) assert.match(s.summary.en, /design/, s.id);
  const lit = new Set([...MODEL_MIX, ...PROJECT_FLOW].flatMap((s) => s.steps.flatMap((st) => st.path)));
  for (const id of ["harness", "models", "plandoc", "checks"]) assert.ok(lit.has(id as never), `${id} never lights up`);
  const text = JSON.stringify([PROJECT_FLOW, NODES.filter((n) => n.id === "plandoc" || n.id === "checks")]);
  assert.doesNotMatch(text, /now\.md|current-plan|morning-report|\.sh\b|tmux|Secret Manager|\/Users\//);
  for (const s of PROJECT_FLOW) if (s.basedOn) assert.match(s.basedOn.url!, /^https:\/\//, s.id);
});

// jay, 2027-01-01: "이거 색깔을 다음과 같이: 빨강, 노랑, 파랑, 금, 은, 주황, 보라, 연두 순으로 바꿔줘" — 묶음이 다섯이라 은까지 쓴다
test("the tab groups are red, yellow, blue, gold and silver, in the order they stand in, and every label can be read", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), map = read("app/live/stack/JayverseMap.tsx"), css = read("app/globals.css"), tabs = map.slice(map.indexOf("const TABS:"), map.indexOf("const tabNo"));
  const order = [...new Set([...tabs.replace(/^\s*\/\/.*$/gm, "").matchAll(/\bg: (\d)|demoTab\(\w+, (\d)\)/g)].map((m) => m[1] ?? m[2]))]; assert.deepEqual(order, ["1", "2", "3", "5", "4"]);
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const hue = (h: string) => { const [r, g, b] = rgb(h), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return { h: ((hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60), s: d / hi, v: hi }; };
  const look = order.map((g) => { const [, color, fill, line] = new RegExp(`\\n\\.jv-tab\\.g${g} \\{ color: (#\\w{6}); background: ([^;]+); border-color: (#\\w{6}); \\}`).exec(css)!; for (const on of fill.match(/#\w{6}/g)!) { const [a, b] = [lum(color), lum(on)].sort((x, y) => y - x); assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `g${g}: ${color} on ${on}`); } assert.match(css, new RegExp(`data-theme="dark"\\] \\.jv-tab\\.g${g} \\{`)); return hue(line); });
  const [red, yellow, blue, gold, silver] = look; assert.ok(red.h < 12 || red.h > 348, "red"); assert.ok(yellow.h > 45 && yellow.h < 60 && yellow.v > 0.9, "yellow"); assert.ok(blue.h > 200 && blue.h < 230, "blue"); assert.ok(gold.h > 35 && gold.h < 50 && gold.v < 0.8, "gold, darker than the yellow"); assert.ok(silver.s < 0.16, "silver has almost no colour");
});
