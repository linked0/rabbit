"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Lang } from "@/lib/i18n";
import { isLocalHost, localUrlOn } from "@/lib/jayverse";
import type { Txt } from "./std";
import { CHECKED, EDGES, LANES, NODES, type JvEdge, type JvId, type JvNode, type Status } from "./jayverse";
import { CASES, COMPARE2, CONNECTOR, DUET, FLOWS, ISSUER, MODEL_MIX, ONCALL, OTC, PICKLE, PROJECT_FLOW, PROOF, SCENARIOS, SECURITY, TOKYO_TAP, WON_ABROAD, type JvCall, type JvScenario } from "./jayverse-scenarios";
import { DEMOS, JBACKED, type JvDemo } from "./jayverse-demos";
import { GUIDES } from "./jayverse-guides";
import { EXHIBIT_HEAD, GROUP_OF_TAB, loadExhibits, type ExhibitGroup, type JvExhibits } from "./jayverse-exhibits";
import { ExhibitDialog, type ExhibitView } from "./ExhibitDialog";

// Jayverse Ecosystem: 시스템 지도 (jay, 2026-11-30: "Add Jayverse under Bird view where my systems are connected" →
// "should be top before Bird View" → "name it Jayverse Ecosystem"). /live/stack?s=jayverse 로 열린다.
// 다른 판처럼 **판에는 그림만** 있고, 설명은 칸을 누르면 옆 패널에 뜬다. 칸을 누르면 그 칸의 선만 켜지고
// 나머지는 흐려진다 — 선이 50개 가까이 되어, 한꺼번에 다 켜면 아무것도 안 읽힌다.
// "어디서 도나"(호스팅) 선은 클라우드 칸을 눌렀을 때만 그린다.

const X = [150, 450, 750]; // 레인 가운데 — 셋 (Rabbit 레인은 입구 레인의 칸 하나로 접었다, 2026-11-30)
const W = 200; // 칸 너비
const VB_W = 880; // viewBox 너비
const H = 54; // 칸 높이
const Y0 = 104; // 첫 줄 가운데
const DY = 96; // 줄 간격
const y = (row: number) => Y0 + row * DY;
const VB_H = y(Math.max(...NODES.map((n) => n.row))) + H / 2 + 40 - 18; // 가장 아래 줄까지 (2026-12-01: 일곱 줄)
const byId = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<JvId, JvNode>;

const STATUS: Record<Status, { color: string; ko: string; en: string }> = {
  live: { color: "var(--green)", ko: "돌아감", en: "running" },
  partial: { color: "var(--jv-warn)", ko: "일부만", en: "partly" },
  down: { color: "var(--red)", ko: "멈춤", en: "down" },
  plan: { color: "var(--muted)", ko: "계획", en: "planned" },
};

// 선 모양: 같은 레인이면 왼쪽 골로 휘고, 이웃 레인이면 S자, 둘 이상 건너면 줄 사이 틈을 따라 간다 —
// 그래야 가운데 레인의 칸을 뚫고 지나가지 않는다.
// 한 칸에 선이 열 개 넘게 모이므로(데브넷) 끝점을 그 변 위에 고르게 벌리고, 같은 틈을 쓰는 선끼리는 몇 px 씩
// 비켜 그린다 — 안 그러면 한 점에 모인 선과 라벨이 겹쳐 아무것도 안 읽힌다.
type Side = "L" | "R";
type Geo = { d: string; near: Record<string, { x: number; y: number }> }; // near[노드 id] = 그 노드 가까운 라벨 자리
const side = (e: JvEdge, id: JvId): Side => {
  const A = byId[e.a], B = byId[e.b];
  if (A.col === B.col) return "L";
  const me = byId[id], other = id === e.a ? B : A;
  return other.col > me.col ? "R" : "L";
};
const GEO: Record<string, Geo> = (() => {
  // 1) 변마다 끝점 벌리기 — 상대 칸의 높이 순으로 정렬해 선이 덜 엇갈리게
  const port: Record<string, number> = {};
  const groups: Record<string, { key: string; oy: number }[]> = {};
  for (const e of EDGES) {
    for (const id of [e.a, e.b] as JvId[]) {
      const other = id === e.a ? e.b : e.a;
      const g = `${id}:${side(e, id)}`;
      (groups[g] ||= []).push({ key: `${e.a}-${e.b}@${id}`, oy: y(byId[other].row) * 10 + byId[other].col });
    }
  }
  for (const list of Object.values(groups)) {
    list.sort((p, q) => p.oy - q.oy);
    const n = list.length, span = Math.min(H - 16, (n - 1) * 7);
    list.forEach((it, i) => { port[it.key] = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1); });
  }
  // 2) 같은 틈(같은 gy)을 지나는 선끼리 비켜 그리기
  const lane: Record<string, number> = {};
  const gaps: Record<string, string[]> = {};
  for (const e of EDGES) {
    const A = byId[e.a], B = byId[e.b];
    if (Math.abs(A.col - B.col) < 2) continue;
    const L = A.col < B.col ? A : B, R = L === A ? B : A;
    const g = String(L.row <= R.row ? L.row + 0.5 : L.row - 0.5);
    (gaps[g] ||= []).push(`${e.a}-${e.b}`);
  }
  for (const list of Object.values(gaps)) list.forEach((k, i) => { lane[k] = (i - (list.length - 1) / 2) * 5; });

  const out: Record<string, Geo> = {};
  for (const e of EDGES) {
    const key = `${e.a}-${e.b}`;
    const A = byId[e.a], B = byId[e.b];
    const pa = port[`${key}@${e.a}`], pb = port[`${key}@${e.b}`];
    if (A.col === B.col) {
      const x = X[A.col] - W / 2, ya = y(A.row) + pa, yb = y(B.row) + pb, bulge = 34;
      out[key] = { d: `M ${x} ${ya} C ${x - bulge} ${ya} ${x - bulge} ${yb} ${x} ${yb}`,
        near: { [e.a]: { x: x - bulge * 0.7, y: ya + (yb - ya) * 0.25 }, [e.b]: { x: x - bulge * 0.7, y: ya + (yb - ya) * 0.75 } } };
      continue;
    }
    const [L, R] = A.col < B.col ? [A, B] : [B, A];
    const sx = X[L.col] + W / 2, sy = y(L.row) + port[`${key}@${L.id}`], tx = X[R.col] - W / 2, ty = y(R.row) + port[`${key}@${R.id}`];
    if (R.col - L.col === 1) {
      out[key] = { d: `M ${sx} ${sy} C ${sx + 28} ${sy} ${tx - 28} ${ty} ${tx} ${ty}`,
        near: { [L.id]: { x: sx + (tx - sx) * 0.3, y: sy + (ty - sy) * 0.2 }, [R.id]: { x: sx + (tx - sx) * 0.7, y: sy + (ty - sy) * 0.8 } } };
      continue;
    }
    const gy = y(L.row <= R.row ? L.row + 0.5 : L.row - 0.5) + lane[key]; // 줄 사이 틈
    const g1 = sx + 50, g2 = tx - 50; // 레인 사이 골
    out[key] = {
      d: `M ${sx} ${sy} C ${sx + 30} ${sy} ${sx + 20} ${gy} ${g1} ${gy} L ${g2} ${gy} C ${tx - 20} ${gy} ${tx - 30} ${ty} ${tx} ${ty}`,
      near: { [L.id]: { x: g1 + 70, y: gy }, [R.id]: { x: g2 - 70, y: gy } },
    };
  }
  return out;
})();

const textW = (s: string, size: number) => [...s].reduce((w, ch) => w + (/[ㄱ-힝]/.test(ch) ? size : size * 0.6), 0);

// 시나리오 탭 (jay, 2026-12-10 — alice docs/tasks/plan-rabbit-ecosystem-scenarios.md, E1~E8).
// 단계의 path 에서 이웃한 두 칸 사이의 선 = EDGES 에서 두 끝이 그 둘인 것(방향 무관). 선이 없을 수도 있다(E3: 선을 새로 긋지 않는다).
const keyOf = (e: JvEdge) => `${e.a}-${e.b}`;
const PAIR: Record<string, JvEdge> = {};
for (const e of EDGES) { PAIR[`${e.a}|${e.b}`] = e; PAIR[`${e.b}|${e.a}`] = e; }
const pairEdge = (a: JvId, b: JvId): JvEdge | undefined => PAIR[`${a}|${b}`];
// 켜질 칸과 선. 칸 → 그 칸에 처음 닿는 단계 번호(배지), 선 → 라벨을 둘 칸(쌍의 뒤쪽 칸). only 를 주면 그 단계만.
function lightOf(scn: JvScenario, only: number | null) {
  const nodes = new Map<JvId, number>();
  const edges = new Map<string, JvId>();
  scn.steps.forEach((s, i) => {
    if (only !== null && i !== only) return;
    s.path.forEach((id, k) => {
      if (!nodes.has(id)) nodes.set(id, i + 1);
      const e = k > 0 ? pairEdge(s.path[k - 1], id) : undefined;
      if (e && !edges.has(keyOf(e))) edges.set(keyOf(e), id);
    });
  });
  return { nodes, edges };
}

// ?tab= 으로 열 수 있는 탭 (2026-12-14) — Protocol Stacks 의 Payment Stack 이 "→ x402 Combos" 처럼 이 지도의 탭으로 링크한다.
// Every scenario on the map by id, for the popup's title. x402 Combos' five are combos, not scenarios, so they're added by hand.
const TITLES = new Map<string, Txt>([
  ...[...CASES, ...SCENARIOS, ...FLOWS, ...[...DEMOS, JBACKED].flatMap((d) => d.scenarios), ...GUIDES.flatMap((g) => g.scenarios), ...TOKYO_TAP, ...PICKLE,
    ...ISSUER, ...OTC, ...CONNECTOR, ...WON_ABROAD, ...PROOF, ...SECURITY, ...DUET, ONCALL, ...MODEL_MIX, ...PROJECT_FLOW].map((s) => [s.id, s.title] as const),
  ...COMPARE2.combos.map((c) => [c.id, { ko: `${c.mark} ${c.title.ko}`, en: `${c.mark} ${c.title.en}` }] as const),
]);

const TAB_IDS = new Set<string>(["detail", "uma", ...SCENARIOS.map((s) => s.id), ...DEMOS.map((d) => d.id), ...GUIDES.map((g) => g.id), "tokyo-tap", "duet", "compare2", ...FLOWS.map((f) => f.id), "pickle", "issuer", JBACKED.id, "otc", "connector", "won-abroad", "proof", "security", ONCALL.id, "model-mix", "project-flow"]);

export default function JayverseMap({ lang, initialTab }: { lang: Lang; initialTab?: string | null }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const tx = (x: Txt) => (lang === "ko" ? x.ko : x.en);
  const [sel, setSel] = useState<JvId | null>(null);
  // 이 사이트 안의 화면이 된 서비스는 주소가 "/" 로 시작하고 그대로 쓴다 (2026-12-20).
  // 칸을 누르면 그 칸의 사이트가 열린다 (jay, 2026-12-01): 이 판을 로컬에서 열었으면 로컬 서버로, 클라우드에서 열었으면
  // 클라우드 주소로. 서버 렌더와 어긋나지 않게 마운트 뒤에 정한다.
  // Tailscale 로 연 것도 로컬이다 (2026-12-15) — 그때 localhost 는 폰 자신이라, 지금 연 호스트에 포트만 붙인다.
  const [host, setHost] = useState("");
  useEffect(() => { setHost(window.location.host); }, []);
  const isLocal = isLocalHost(host);
  const onThisSite = (n: JvNode) => !!n.url?.startsWith("/");
  const siteOf = (n: JvNode) => ((isLocal && n.local && localUrlOn(n.local, host)) || n.url);
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  // 링크는 제목 옆의 **↗ 에만** 건다 (jay, 2026-12-01: 제목 글자에만 → 2026-12-02: 글자 대신 ↗). 칸의 나머지는 선택만.
  // 이미 이 사이트인 칸(Rabbit 포털 · Jay Chat)은 링크로 만들지 않는다.
  const linkOf = (n: JvNode) => { const h = siteOf(n); return h && (onThisSite(n) || (origin && new URL(h).origin !== origin)) ? h : undefined; };

  // 패널의 탭: "detail" | "uma" | 시나리오 id | "duet" | 흐름 id. 탭은 탭을 누를 때만 바뀐다(E7 은 뺐다). 칸을 누르면 어느 탭이든 sel 이 정해진다.
  const [tab, setTab] = useState<string>(initialTab && TAB_IDS.has(initialTab) ? initialTab : "detail");
  const [step, setStep] = useState<number | null>(null); // 펼친 단계 — 지도의 빛을 그 단계로 좁힌다
  const [casePick, setCasePick] = useState<string | null>(null); // 목록 탭에서 펼친 시나리오. null 이면 첫째, "" 이면 모두 접힘
  const [exhibit, setExhibit] = useState<{ id: string; view: ExhibitView } | null>(null); // 시나리오의 그림 · 코드 팝업
  // Each tab group's tables, diagrams and code load when one of its tabs first opens.
  const [exhibits, setExhibits] = useState<JvExhibits>({});
  const asked = useRef(new Set<ExhibitGroup>());
  const exhibitGroup = GROUP_OF_TAB[tab];
  useEffect(() => {
    if (!exhibitGroup || asked.current.has(exhibitGroup)) return;
    asked.current.add(exhibitGroup);
    loadExhibits(exhibitGroup)
      .then((more) => setExhibits((had) => ({ ...had, ...more })))
      .catch(() => asked.current.delete(exhibitGroup)); // try again the next time a tab of this group opens
  }, [exhibitGroup]);
  // 📌 지도 보이기/감추기 (jay, 2026-12-22: "if the table is so narrow we can add pin button to show the relation diagram or not").
  // 감추면 표가 전체 폭을 쓴다. 고른 것은 이 브라우저에 남는다.
  const [mapOn, setMapOn] = useState(true);
  useEffect(() => { try { if (localStorage.getItem("jv-map") === "off") setMapOn(false); } catch { /* 저장소가 막힌 브라우저 */ } }, []);
  const toggleMap = () => {
    setMapOn(!mapOn);
    try { localStorage.setItem("jv-map", mapOn ? "off" : "on"); } catch { /* 저장소가 막힌 브라우저 */ }
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // ?tab= 으로 들어왔을 때(Payment Stack 의 "→ x402 Combos" 등) 좁은 화면에서는 패널이 지도 아래에 있다 — 그 탭까지 내려 준다.
  useEffect(() => {
    if (!initialTab || !TAB_IDS.has(initialTab)) return;
    const el = document.getElementById(`jv-tab-${initialTab}`);
    if (el && el.getBoundingClientRect().top > window.innerHeight) el.scrollIntoView({ block: "center" });
  }, [initialTab]);
  // UMA · Duet 은 목록 탭: 고를 것이 하나면 바로 열고, 여럿이면 제목 목록 안에서 하나를 펼친다. 목록과 단계가 한 창에 함께 보인다
  // (jay, 2026-12-20: "this two content in one window", "apply all the scenarios"). 그전에는 고르면 목록이 단계로 바뀌었다.
  // UMA 는 옛 Case 탭이다 — 고른 칸과 상관없이
  // 늘 열리고 사례를 모두 보인다 (jay, 2026-12-14: "change Case to UMA that should be always enabled"). Flow 는 흐름마다 탭 하나(Flow 1 …, jay, 2026-12-11:
  // "separate all the Flow case to tabs"), 시나리오 탭처럼 바로 열린다.
  // Issuer · STO (2026-12-15)도 Duet 처럼 목록 탭이다 — 흐름 다섯 중 하나를 고른다.
  // 새 기능의 데모 다섯도 목록 탭이다 (jay, 2026-12-19: "Add all the related scenarios using these new features in this table").
  const demo = [...DEMOS, JBACKED].find((d) => d.id === tab);
  const guide = GUIDES.find((g) => g.id === tab); // CRE · Harness Loop: 도는 데모가 아니라 설계 (jay, 2026-12-21)
  const group = tab === "uma" ? CASES : tab === "duet" ? DUET : tab === "issuer" ? ISSUER : tab === "otc" ? OTC : tab === "connector" ? CONNECTOR : tab === "won-abroad" ? WON_ABROAD : tab === "tokyo-tap" ? TOKYO_TAP : tab === "pickle" ? PICKLE : tab === "proof" ? PROOF : tab === "security" ? SECURITY : tab === "model-mix" ? MODEL_MIX : tab === "project-flow" ? PROJECT_FLOW : demo ? demo.scenarios : guide ? guide.scenarios : null;
  const activeCase = group ? (group.length === 1 || casePick === null ? group[0] : group.find((c) => c.id === casePick) ?? null) : null;
  const flowAt = FLOWS.findIndex((f) => f.id === tab);
  const scn: JvScenario | null =
    tab === "detail" ? null : group ? activeCase : flowAt >= 0 ? FLOWS[flowAt] : [...SCENARIOS, ONCALL].find((s) => s.id === tab) ?? null;
  const lit = scn ? lightOf(scn, step) : null;
  // 칸 고르기. 탭은 그대로 둔다 — UMA 탭도 이제 칸과 상관없이 열려 있다.
  const pickBox = (id: JvId | null) => setSel(id);

  const touches = (e: JvEdge) => (lit ? lit.edges.has(keyOf(e)) : sel !== null && (e.a === sel || e.b === sel));
  const visible = EDGES.filter((e) => e.kind !== "host" || (lit ? lit.edges.has(keyOf(e)) : sel === "cloud"));
  // 흐린 선 먼저, 켜진 선은 위에
  const ordered = [...visible.filter((e) => !touches(e)), ...visible.filter(touches)];
  const lighting = lit !== null || sel !== null; // 무언가 켜져 있으면 나머지를 흐린다
  // 라벨: 칸을 골랐으면 그 칸의 선마다 **상대** 칸 가까이, 시나리오면 쌍의 **뒤쪽** 칸 가까이.
  const labelled = lighting ? visible.filter(touches) : [];
  const labelAt = (e: JvEdge): JvId => (lit ? lit.edges.get(keyOf(e))! : e.a === sel ? e.b : e.a);
  const node = sel ? byId[sel] : null;
  const links = node ? EDGES.filter((e) => e.a === node.id || e.b === node.id) : [];
  const counts = (Object.keys(STATUS) as Status[]).map((s) => [s, NODES.filter((n) => n.status === s).length] as const);

  // 탭 바: Detail | UMA | Agent Team | Duet | x402 Combos | MPP Data | ACP Checkout | Issuer · STO | (데모 다섯) (E1 · E8; Duet · Flow 는 jay, 2026-12-11 — Flow 는 "next to Duet").
  // 2026-12-14 jay: "Remove Scenario 1 to 3 and change Case to UMA that should be always enabled, change Make Scenario 4 to Agent Team".
  // 2026-12-11 jay: "change the name S1, S2, S3, S4 to Scenario1, S2, S3, S4", "separate all the Flow case to tabs like Flow1, F2, F3, F4",
  // "the lines of tabs could be expandable" — 줄 수에 제한 없이 폭에 맞춰 접힌다. 전체 이름은 툴팁과 탭 안 제목에.
  // 탭은 네 묶음이고, 같은 묶음은 글자 색이 같다 (jay, 2026-12-22: "The following group should have same color in text. group1 :
  // Detail to ACP Checkout, move Issuer/STO to last which will be Group last with the scenario for the JBlacked. Group 2: jKRW to CRE,
  // You can remove Harness/Loop"). g 가 묶음 번호이고 CSS 의 .jv-tab.g1 · g2 · g3 · g4 · g5 가 색을 정한다. lib/jayverse-docs.ts 의 순서도 같다.
  // 화면에 나오는 차례대로 빨강(g1), 노랑(g2), 파랑(g3), 금(g5), 은(g4)이다. 묶음이 더 생기면 주황, 보라, 연두를 쓴다 (jay, 2027-01-01). 이 아래의 주석이 부르는
  // 색 이름은 그전 것이라서, 파란 묶음은 g1, 초록은 g2, 주황은 g3, 노란 묶음은 g5, 빨간 묶음은 g4 다.
  // 빨간 묶음은 Duet, On-call, Model Mix, Project Flow (jay, 2026-12-22: "Add this scenario to this table as red color", "Move Duet to Red group"; 2026-12-23: "이거 Red group에 넣어주고").
  const demoTab = (d: JvDemo, g: 2 | 3) => ({ id: d.id, g, label: d.label, title: t(`${d.label} 데모의 시나리오 ${d.scenarios.length}개`, `The ${d.scenarios.length} scenarios of the ${d.label} demo`) });
  const TABS: { id: string; g: 1 | 2 | 3 | 4 | 5; label: string; title: string }[] = [
    { id: "detail", g: 1, label: "Detail", title: t("고른 칸의 설명", "The selected box") },
    { id: "uma", g: 1, label: "UMA", title: t("UMA 투표로 넘어간 실제 사례", "A real case that went to a UMA vote") },
    ...SCENARIOS.map((s, i) => { const label = s.tabLabel ?? `Scenario ${i + 1}`; return { id: s.id, g: 1 as const, label, title: `${label} · ${tx(s.title)}` }; }),
    // Payment Stack 탭(에이전트 결제 프로토콜의 층 그림)은 같은 날 레일의 Protocol Stacks 섹션으로 옮겼다 — app/live/protocols/payments
    // (jay, 2026-12-14: "I want the Payment stack moved to some new title after Jayverse …").
    // x402 조합 넷 (jay, 2026-12-11: "add this in the new compare 2 tab and make the tab section wider")
    // 이름은 2026-12-14 jay: "Change compare 2 as proper name as you recommend" → "x402 Combos". 경우마다 x402 에 무엇을 더하는지
    // (① + 7702, ② + 7710 …) 견주는 탭이라 조합이라는 이름. id 는 그대로 둔다.
    // 자리는 Duet 바로 뒤였다가 (jay, 2026-12-14), 2026-12-22 Duet 이 빨간 묶음으로 가서 Human Proof 뒤가 됐다.
    { id: "compare2", g: 1, label: COMPARE2.tabLabel, title: t("x402로 내는 다섯 가지 방법", "Five ways to pay with x402") },
    ...FLOWS.map((f, i) => { const label = f.tabLabel ?? `Flow ${i + 1}`; return { id: f.id, g: 1 as const, label, title: `${label} · ${tx(f.title)}` }; }),
    // 피클의 미니앱 생태계 — 파란 묶음의 마지막 (jay, 2026-12-23: "이거는 blue group에 추가하는데, 스토어에 올리는게 무슨 말인지 모르겠으니까").
    { id: "pickle", g: 1, label: "Pickle", title: t("피클의 미니앱: 만들고, 스토어에 올리고, 큰 플랫폼이 문을 닫을 때", "Pickle's mini apps: making them, putting them in a store, and the platforms that close the door") },
    // 둘째 묶음: 로컬 데모 다섯과 CRE (2026-12-19: "last things to last in scenarios" 로 맨 뒤였다가, 2026-12-22 Issuer · STO 가 그 뒤로 갔다).
    ...DEMOS.map((d) => demoTab(d, 2)),
    ...GUIDES.map((g) => ({ id: g.id, g: 2 as const, label: g.label, title: t(`${g.label} 시나리오 ${g.scenarios.length}개와 관련 페이지`, `${g.scenarios.length} ${g.label} scenarios and related pages`) })),
    // 도쿄의 터치 결제 — 초록 묶음의 마지막 (jay, 2026-12-23: "add an imaginary scenario for this with all the participant showing in the Green group").
    { id: "tokyo-tap", g: 2, label: "Tokyo Tap", title: t("Mastercard의 일본 Apple Pay 캠페인에 기대어 지어낸 도쿄의 하루", "An imaginary day in Tokyo, built on Mastercard's Apple Pay campaign in Japan") },
    // 마지막 묶음: 원화 스테이블코인 발행사와 토큰증권 (jay, 2026-12-15: "여기에 박스도 만들고 그 시나리오 테이블에 연계된 시나리오를 설명해줘"),
    // 그리고 주식 토큰 발행사 JBacked.
    { id: "issuer", g: 3, label: "Issuer · STO", title: t("원화 스테이블코인 발행사와 토큰증권이 움직이는 흐름", "How a won stablecoin issuer and tokenized securities work") },
    demoTab(JBACKED, 3),
    // 장외거래(OTC) — 기사에 나온 흐름 셋 (jay, 2026-12-22: "add this scenarios to Orange group"). 
    { id: "otc", g: 3, label: "OTC", title: t("기관 장외거래의 세 흐름: KDAC, 넥스트블록, 법안의 한국 딜러", "Three OTC flows for institutions: KDAC, NextBlock, and the draft law's Korean dealer") },
    // 에이전트 데려오기 (jay, 2026-12-22: "이거 오렌지 그룹에 추가").
    { id: "connector", g: 3, label: "Connector", title: t("쓰던 AI로 거래하는 세 방법: 로빈후드의 전용 계좌, Verex 제안 모드, Verex 거래 모드", "Three ways to trade from your own AI: Robinhood's separate account, Verex propose mode, Verex trade mode") },
    // 해외로 가는 원화 (jay, 2026-12-22: "그런 상세한 내용을 포함해서 시나리오에 넣어줘 오렌지 그룹"). 주황 묶음의 마지막.
    { id: "won-abroad", g: 3, label: "Won Abroad", title: t("원화로 내고 해외 가게는 달러로 받는 네 흐름: 카카오 · 코인베이스 기사와 우리 설계", "Paying in won while a shop abroad gets dollars, in four flows: the Kakao and Coinbase news, and our design") },
    // 보여 주지 않고 증명하기 — 노란 묶음, 주황 다음 (jay, 2026-12-22: "Add a scenarios to new Yellow group after Orange group with specific
    // entities that could be real entity in Korea or US"). 묶음 번호 g5 는 색 이름일 뿐이고, 자리는 이 배열의 순서가 정한다.
    { id: "proof", g: 5, label: "Proof", title: t("보여 주지 않고 증명하기: 업비트 · 코인베이스 · 넥스트블록 · jKRW · 크라켄 · 이더리움", "Prove it without showing it: Upbit, Coinbase, NextBlock, jKRW, Kraken, Ethereum") },
    // 보안 점검 — 노란 묶음의 둘째 (jay, 2026-12-22: "add this security issues to Yellow group").
    { id: "security", g: 5, label: "Security", title: t("실제 사고 열과 점검 열하나: 무슨 일이 있었고 무엇이 막나", "Ten real incidents and eleven checks: what happened, and what stops it") },
    // 빨간 묶음: Duet, On-call, Model Mix, Project Flow (jay, 2026-12-22: "Move Duet to Red group"; 2026-12-23).
    { id: "duet", g: 4, label: "Duet", title: t("Slack 에서 시작해 Claude Duet 을 거치는 흐름", "Flows that start in Slack and go through Claude Duet") },
    { id: ONCALL.id, g: 4, label: ONCALL.tabLabel!, title: `${ONCALL.tabLabel} · ${tx(ONCALL.title)}` },
    // 역할마다 다른 회사 모델을 쓰는 하네스 (jay, 2026-12-23: 하네스 설정 캡처를 보내며 "이거 Red group에 넣어주고").
    { id: "model-mix", g: 4, label: "Model Mix", title: t("하네스 하나, 역할마다 다른 회사 모델: 한 개발자의 설정, 멈출 때, 우리 설계", "One harness, a different company's model per role: one developer's setup, a provider that stops, and our design") },
    // 프로젝트 진행 — 빨간 묶음의 마지막 (jay, 같은 날: "하나더 레드 그룹에 넣어줄게 있는 프로젝트 진행이야 … 네가 중요하다고 생각하는것도 넣어줘").
    { id: "project-flow", g: 4, label: "Project Flow", title: t("일을 잇고, 맡기고, 되돌리고, 맡기는 게 남는지 재는 법", "How the work is resumed, handed over, rolled back, and checked for whether handing over pays") },
    // Compare 탭(계정 · 권한 · 결제망 표)은 뺐다 — 2026-12-14 jay: "remove Compare tab".
  ];
  // 묶음마다 1부터 번호를 단다 (jay, 2026-12-23: "각 그룹마다 번호 달아줘. 각 그룹의 시작 번호는 1이구"). Detail 은 시나리오가 아니라
  // 고른 칸의 설명이라 번호가 없고, 파란 묶음은 UMA 가 1이다. 번호는 이 배열의 순서를 따른다.
  const tabNo = new Map<string, number>();
  { const seen: Record<number, number> = {}; for (const tb of TABS) if (tb.id !== "detail") tabNo.set(tb.id, (seen[tb.g] = (seen[tb.g] ?? 0) + 1)); }
  const PHASE = { setup: t("준비", "Setup"), buy: t("구매", "Buy"), trade: t("거래", "Trade"), guard: t("안전", "Guard") } as const;
  // Compare 2: 사용자 주소에서 불리는 함수들 — "DelegationManager → isValidSignature, then DelegationManager → executeFromExecutor"
  const callsView = (calls: JvCall[]) =>
    calls.length === 0 ? (
      <em>{t("없음", "none")}</em>
    ) : (
      calls.map((c, i) => (
        <span key={i}>{i > 0 && t(", 그다음 ", ", then ")}{tx(c.by)} → <code className="jv-fn">{c.fn}</code></span>
      ))
    );
  // 탭 이름(Agent Team, MPP Data …) — 패널 제목과 x402 Combos 의 "→ 탭" 링크에 쓴다
  const tabLabel = (id: string) => TABS.find((tb) => tb.id === id)?.label ?? id;
  const openTab = (id: string) => {
    if (id === "detail") setMapOn(true); // Detail 은 지도의 칸을 골라야 읽을 것이 있다
    setTab(id);
    setStep(null);
    setCasePick(null);
  };
  const onTabKey = (ev: KeyboardEvent, i: number) => {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    ev.preventDefault();
    const d = ev.key === "ArrowRight" ? 1 : -1;
    const j = (i + d + TABS.length) % TABS.length;
    openTab(TABS[j].id);
    tabRefs.current[j]?.focus();
  };

  // 목록에서 시나리오 하나를 펼치거나 접는다. 위에 펼쳐 있던 긴 시나리오가 접히면 누른 제목이 화면 위로 밀려날 수 있어, 그때만 도로 보이게 한다.
  const toggleCase = (id: string, btn: HTMLButtonElement) => {
    setCasePick(activeCase?.id === id ? "" : id);
    setStep(null);
    requestAnimationFrame(() => btn.scrollIntoView({ block: "nearest" }));
  };

  // 시나리오 아래의 표와 버튼: 누가 무엇을 (놓쳤나 · 잘못하나 · 잘못할 수 있나), 그리고 그림과 코드 팝업. 머리글은 exhibit 의 kind 가 정한다.
  // table=false 면 버튼(과 링크)만 — x402 Combos 의 c4 는 자기 표(누가 잡나)가 이미 있다.
  const exhibitView = (id: string, table = true) => {
    const d = exhibits[id];
    if (!d) return null;
    return (
      <>
        {d.more?.map((l) => <p key={l.url} className="jv-src"><a href={l.url} target="_blank" rel="noopener noreferrer">{tx(l.text)}</a></p>)}
        {table && (
          <table className="jv-table jv-mistakes">
            <thead><tr><th scope="col">{t("누가", "Who")}</th><th scope="col">{tx(EXHIBIT_HEAD[d.kind])}</th></tr></thead>
            <tbody>{d.mistakes.map((x, i) => <tr key={i}><td>{tx(x.who)}</td><td>{tx(x.what)}</td></tr>)}</tbody>
          </table>
        )}
        <div className="jv-ex-btns">
          <button type="button" className="jv-ex-btn" aria-haspopup="dialog" onClick={() => setExhibit({ id, view: "diagram" })}>{t("그림 보기", "See the diagram")}</button>
          <button type="button" className="jv-ex-btn" aria-haspopup="dialog" onClick={() => setExhibit({ id, view: "code" })}>{t("코드 보기", "See the code")}</button>
        </div>
      </>
    );
  };

  // 시나리오(또는 사례) 하나: (목록 안이 아니면) 제목, 요약, (사례면) 출처, 단계 목록. 단계는 버튼 — 누르면 설명이 펼쳐지고 지도의 빛이 그 단계로 좁혀진다.
  const scenarioBody = (s: JvScenario, heading?: string) => (
    <>
      {heading && <div className="stack-bubble-h">{heading}</div>}
      <p>{tx(s.summary)}</p>
      {s.basedOn && (
        <p className="jv-src">
          {s.basedOn.url ? <a href={s.basedOn.url} target="_blank" rel="noopener noreferrer">{tx(s.basedOn.text)}</a> : tx(s.basedOn.text)}
        </p>
      )}
      {exhibitView(s.id)}
      <ol className="jv-steps">
        {s.steps.map((st, i) => {
          const open = step === i;
          const gaps = st.path.slice(1).map((b, k) => [st.path[k], b] as const).filter(([a, b]) => !pairEdge(a, b));
          return (
            <li key={i} className={`jv-step${open ? " on" : ""}`}>
              <button type="button" className="jv-step-btn" aria-expanded={open} onClick={() => setStep(open ? null : i)}>
                <span className="jv-step-n">{i + 1}</span>
                <span>{st.actor && <b>{tx(st.actor)} · </b>}{tx(st.title)}</span>
              </button>
              {open && (
                <div className="jv-step-what">
                  <p>{tx(st.what)}</p>
                  {gaps.map(([a, b]) => (
                    <p key={`${a}-${b}`} className="sub" style={{ fontSize: 12 }}>
                      {t(`지도에는 ${tx(byId[a].title)} 와 ${tx(byId[b].title)} 사이에 선이 없습니다.`, `No line on the map between ${tx(byId[a].title)} and ${tx(byId[b].title)}.`)}
                    </p>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );

  return (
    <div className={`jv-wrap jv-wide${mapOn ? "" : " jv-nomap"}`}>
      <div className="jv-board" id="jv-board" hidden={!mapOn}>
        <p className="sub" style={{ fontSize: 13, margin: "0 0 10px" }}>
          {t("칸을 누르면 그 칸의 연결만 켜지고, 설명 패널이 열립니다. 화면이 있는 칸은 오른쪽 위의 ↗ 를 누르면 열립니다. 이 사이트의 화면은 바로, 다른 사이트는 새 탭에 열립니다. 패널의 UMA 탭은 UMA 투표로 넘어간 실제 사례를, Agent Team 탭은 에이전트 다섯이 포지션 하나를 함께 굴리는 시나리오를 지도에 순서 번호와 함께 켭니다. Human Proof 탭은 봇이 아니라 사람인지 확인하는 흐름을, Duet 탭은 Slack 에서 시작해 Claude Duet 을 거치는 흐름을, x402 Combos 탭은 x402로 내는 다섯 가지 방법을, MPP Data 탭과 ACP Checkout 탭은 에이전트가 MPP 와 ACP 로 대신 사는 흐름을 하나씩 보여 줍니다. Pickle 탭은 AI 에이전트 앱 피클에서 말로 미니앱을 만들고, 그것을 스토어에 올린다는 것이 무슨 뜻인지(피클의 심사, 다른 사용자의 검색과 별점), 큰 플랫폼들이 피클을 막는 사이 생태계가 피클 안에서 자라는 모습, 그리고 돈을 쓰는 미니앱에 대한 우리 설계를 보여 줍니다. 둘째 묶음의 jKRW, Bridge & Swap, Hook Trap, Combo Vault, Weekend Price 탭은 로컬 데모가 실제로 돌리는 시나리오를 보여 주고, CRE 탭은 설계를 보여 주며 자세한 페이지로 이어집니다. Tokyo Tap 탭은 Mastercard의 일본 Apple Pay 캠페인 소식에 기대어 지어낸 하루를 보여 주는데, 카드를 휴대폰에 넣는 일부터 개찰구, 가게, 해외 결제, 분실까지 그 길에 있는 회사를 모두 칸으로 켭니다. 셋째 묶음의 Issuer · STO 탭은 원화 스테이블코인 발행사와 토큰증권이 움직이는 흐름 다섯을, JBacked 탭은 주식을 토큰으로 바꿔 주는 가상의 발행사가 돌리는 시나리오 여덟을, OTC 탭은 기사에 나온 기관 장외거래의 흐름 셋(연결만 하는 수탁사 KDAC, 해외 딜러에게 가격을 묻는 넥스트블록, 법안대로라면 생길 한국 딜러)을, Connector 탭은 쓰던 AI로 거래하는 세 방법(로빈후드의 전용 계좌와 Verex의 설계 둘)을, Won Abroad 탭은 원화로 내고 해외 가게는 달러로 받는 흐름 넷(카카오와 코인베이스의 기사 하나와 우리 설계 셋)을 보여 줍니다. 노란 Proof 탭은 개인정보를 보이지 않고 규칙을 지켰다는 것을 증명하는 여섯 흐름을 보여 줍니다. 업비트, 넥스트블록, jKRW의 것은 설계이고, 코인베이스의 지갑 인증과 크라켄의 준비금 증명은 지금 실제로 하는 일이며, 이더리움의 비공개 계정은 아직 제안입니다. 노란 Security 탭은 실제로 있었던 보안 사고 열 가지와, 같은 일을 막는 점검을 보여 줍니다. 빨간 On-call 탭은 오류 알림이 담당자의 승인을 거쳐 배포가 되는 설계를, Model Mix 탭은 하네스 하나에서 역할마다 다른 회사 모델을 쓰는 한 개발자의 설정과 우리 설계를, Project Flow 탭은 이 사이트를 만드는 방식(멈춘 곳에서 다시 시작하기, 에이전트에게 맡기기, 깨지면 되돌리기, 맡기는 게 남는지 재기)을 보여 줍니다. 같은 묶음의 탭은 글자 색이 같고, 묶음마다 1부터 번호가 붙습니다.", "Press a box to light up only its connections and open its panel. On a box with a page of its own, press the ↗ in its top-right corner to open it: pages on this site open here, other sites in a new tab. The panel's UMA tab and Agent Team tab light up, numbered in order, a real case that went to a UMA vote and five agents working one position together; the Human Proof tab shows how a service can check that a person, not a bot, is there; the Duet tab shows flows that start in Slack and go through Claude Duet, the x402 Combos tab shows five ways to pay with x402, and the MPP Data and ACP Checkout tabs each show an agent buying for a user, over MPP and over ACP. The Pickle tab shows how people make mini apps by talking to the AI agent app Pickle, what putting one in its store means (Pickle's review, other users' searches and ratings), how an ecosystem grows inside Pickle while big platforms block it, and our design for a mini app that spends money. In the second group, the jKRW, Bridge & Swap, Hook Trap, Combo Vault and Weekend Price tabs show the scenarios our local demos really run, and the CRE tab shows a design and links to its page. The Tokyo Tap tab shows an imaginary day built on Mastercard's Apple Pay campaign in Japan, and lights every company on the way as a box: putting the card on the phone, the ticket gate, a shop, a payment abroad and a lost phone. In the third group, the Issuer · STO tab shows five flows of a won stablecoin issuer and tokenized securities, the JBacked tab shows the eight scenarios of a make-believe issuer that turns shares into tokens, the OTC tab shows three OTC flows for institutions from the news: KDAC, a custodian that only matches; NextBlock, which asks global dealers for prices; and the Korean dealer the draft law would allow; the Connector tab shows three ways to trade from your own AI, Robinhood's separate account and two Verex designs; and the Won Abroad tab shows four flows in which a buyer pays won and a shop abroad gets dollars, one from the Kakao and Coinbase news and three of our own designs. The yellow Proof tab shows six ways to prove a rule was kept without showing private data: designs with Upbit, NextBlock and jKRW, what Coinbase (wallet verification) and Kraken (proof of reserves) really do today, and a proposal for private accounts on Ethereum. The yellow Security tab shows ten security incidents that really happened, and the checks that stop the same thing. The red On-call tab shows a design in which an error alert becomes a deploy, once the person in charge approves; the Model Mix tab shows one developer's harness with a different company's model for each role, and our design; and the Project Flow tab shows how this site is built: picking up where you left off, handing work to an agent, rolling back when something breaks, and checking that handing over pays. Tabs in the same group share a text color and are numbered from 1.")}
        </p>
        <div style={{ overflowX: "auto" }}>
          <svg viewBox={`0 18 ${VB_W} ${VB_H}`} className="jv-svg" role="img"
            aria-label={t("Jayverse Ecosystem 지도: 방문자, Rabbit 포털과 데모, 서비스, 체인과 인프라 사이의 연결", "Jayverse system map: connections between visitors, the Rabbit portal and demos, services, and chains and infra")}
            onClick={() => (scn ? setStep(null) : pickBox(null))}>
            {LANES.map((l, i) => (
              <text key={i} x={X[i]} y={46} textAnchor="middle" fontSize={11.5} fontWeight={700} letterSpacing=".04em" fill="var(--muted)">{tx(l).toUpperCase()}</text>
            ))}

            {ordered.map((e) => {
              const geo = GEO[`${e.a}-${e.b}`];
              const on = touches(e);
              const g = { d: geo.d };
              const dim = lighting && !on;
              const dashed = e.kind === "plan" || e.kind === "host" || e.kind === "ops" || e.kind === "deploy";
              // 시나리오는 이상적인 흐름이라 계획인 선도 강조색으로 켠다(점선은 그대로). 칸 선택일 때는 예전처럼 계획 선은 흐린 색.
              const color = on ? (e.kind === "plan" && !lit ? "var(--muted)" : "var(--accent)") : "var(--border)";
              return (
                <g key={`${e.a}-${e.b}`} style={{ opacity: dim ? 0.18 : 1, transition: "opacity 200ms" }}>
                  <path d={g.d} fill="none" stroke={color} strokeWidth={on ? 2.2 : 1.3} strokeDasharray={dashed ? "5 4" : undefined} />
                </g>
              );
            })}

            {NODES.map((n) => {
              const isSel = sel === n.id;
              const on = !lit && isSel; // 시나리오가 켜져 있으면 고른 칸의 테두리는 강조하지 않는다 — 지도는 시나리오를 보여 준다
              const linked = lit ? lit.nodes.has(n.id) : sel !== null && EDGES.some((e) => (e.kind !== "host" || sel === "cloud") && ((e.a === sel && e.b === n.id) || (e.b === sel && e.a === n.id)));
              const dim = lighting && !on && !linked;
              const cx = X[n.col], cy = y(n.row);
              const st = STATUS[n.status];
              const isPrivate = n.id === "operator";
              return (
                <g key={n.id} className="jv-box" role="button" tabIndex={0} aria-pressed={isSel}
                  aria-label={`${tx(n.title)} — ${t(st.ko, st.en)}`}
                  style={{ opacity: dim ? 0.35 : 1, transition: "opacity 200ms" }}
                  onClick={(ev) => { ev.stopPropagation(); pickBox(isSel ? null : n.id); }}
                  onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickBox(isSel ? null : n.id); } }}>
                  <rect x={cx - W / 2} y={cy - H / 2} width={W} height={H} rx={9} fill={isPrivate ? "var(--muted-surface)" : "var(--panel)"}
                    stroke={on ? "var(--accent)" : "var(--border)"} strokeWidth={on ? 2.4 : 1.4}
                    strokeDasharray={n.status === "plan" || isPrivate ? "6 3" : undefined} />
                  <circle cx={cx - W / 2 + 13} cy={cy - 6} r={4.5} fill={st.color} />
                  <text x={cx - W / 2 + 24} y={cy - 2} fontSize={13} fontWeight={600} fill="var(--text)">{tx(n.title)}</text>
                  {/* 사이트로 가는 길은 칸 오른쪽 위의 ↗ 하나 (jay, 2026-12-02: "an arrow icon going top-right direction" →
                      "placed on the top right part of the box"). 제목 글자는 칸 선택만. 그린 화살표 + 그 둘레의 투명 판(누르기 쉬운 넓이).
                      Enter 가 칸의 onKeyDown 으로 올라가 링크 대신 칸을 토글하지 않게 막는다. */}
                  {linkOf(n) && (() => {
                    // 아이콘 가운데. 가장 긴 제목("Street game · Rabbit Hole", 162px)이 cx+86 까지 오므로, 화살표는 그 글자 윗선보다
                    // 위(아래 끝 cy-12)에 두고 누르는 판도 칸 위쪽 15px 만 — 제목 끝 글자를 눌러도 칸 선택이 되게.
                    const ax = cx + W / 2 - 14, ay = cy - H / 2 + 11;
                    return (
                      <a href={linkOf(n)} {...(onThisSite(n) ? {} : { target: "_blank", rel: "noopener noreferrer" })} className="jv-site-link"
                        aria-label={onThisSite(n) ? t(`${tx(n.title)} 열기`, `Open ${tx(n.title)}`) : t(`${tx(n.title)} 사이트 열기 (새 탭)`, `Open ${tx(n.title)} (new tab)`)}
                        onClick={(ev) => ev.stopPropagation()} onKeyDown={(ev) => ev.stopPropagation()}>
                        <title>{linkOf(n)}</title>
                        <rect x={ax - 10} y={cy - H / 2 + 1} width={20} height={ay + 5 - (cy - H / 2 + 1)} rx={5} className="jv-site-hit" />
                        <path d={`M${ax - 4} ${ay + 4} L${ax + 4} ${ay - 4} M${ax - 2} ${ay - 4} L${ax + 4} ${ay - 4} L${ax + 4} ${ay + 2}`}
                          fill="none" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="jv-site-arrow" />
                      </a>
                    );
                  })()}
                  <text x={cx - W / 2 + 24} y={cy + 15} fontSize={11} fill="var(--muted)">{tx(n.sub)}</text>
                </g>
              );
            })}

            {/* 켜진 선의 라벨은 칸 위에 — 칸보다 먼저 그리면 칸에 가린다. 자리는 고른 칸이 아니라 **상대** 칸 가까이라
                고른 칸 둘레에 라벨이 몰리지 않는다. 시나리오면 쌍의 뒤쪽 칸 가까이. */}
            {labelled.length > 0 && (() => {
              // 판 안에 들어오게 좌우를 묶고, 이미 놓인 라벨과 겹치면 위아래로 조금씩 비킨다.
              const placed: { x: number; y: number; w: number }[] = [];
              return labelled.map((e) => {
                const p0 = GEO[`${e.a}-${e.b}`].near[labelAt(e)];
                const w = textW(e.via, 11) + 12;
                const x = Math.max(w / 2 + 4, Math.min(VB_W - w / 2 - 4, p0.x));
                let yy = p0.y;
                for (const step of [0, 20, -20, 40, -40, 60]) {
                  const cand = p0.y + step;
                  if (!placed.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 2 && Math.abs(q.y - cand) < 20)) { yy = cand; break; }
                }
                placed.push({ x, y: yy, w });
                return (
                  <g key={`label-${e.a}-${e.b}`} style={{ pointerEvents: "none" }}>
                    <rect x={x - w / 2} y={yy - 9} width={w} height={18} rx={9} fill="var(--bg)" stroke="var(--border)" />
                    <text x={x} y={yy + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text)">{e.via}</text>
                  </g>
                );
              });
            })()}
            {/* 시나리오 배지: 칸마다 그 칸에 처음 닿는 단계의 번호, 칸의 왼쪽 위 모서리에(오른쪽 위는 ↗ 자리). 맨 마지막에 그린다 — 칸에도 선 라벨에도 가리지 않게. */}
            {lit && NODES.filter((n) => lit.nodes.has(n.id)).map((n) => {
              const bx = X[n.col] - W / 2, by = y(n.row) - H / 2;
              return (
                <g key={`badge-${n.id}`} style={{ pointerEvents: "none" }} aria-hidden>
                  <circle cx={bx} cy={by} r={10} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />
                  <text x={bx} y={by + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--primary-foreground)">{lit.nodes.get(n.id)}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="jv-legend">
          {counts.filter(([, c]) => c > 0).map(([s, c]) => (
            <span key={s}><i style={{ background: STATUS[s].color }} />{t(STATUS[s].ko, STATUS[s].en)} {c}</span>
          ))}
          <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--muted)" strokeWidth="1.5" /></svg>{t("호출", "calls")}</span>
          <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>{t("배포 · 계획 · 호스팅", "deploy · planned · hosting")}</span>
          <span>{tx(CHECKED)}</span>
        </div>
      </div>

      <aside className="jv-panel" aria-live="polite">
        <div className="jv-pinbar">
          <button type="button" className={`jv-pin${mapOn ? " on" : ""}`} aria-pressed={mapOn} aria-controls="jv-board" onClick={toggleMap}
            title={mapOn ? t("지도를 감추고 표를 넓게 봅니다", "Hide the map and widen this table") : t("지도를 다시 보입니다", "Show the map again")}>
            📌 {mapOn ? t("지도 고정됨", "Map pinned") : t("지도 보이기", "Show the map")}
          </button>
        </div>
        <div className="jv-tabs" role="tablist" aria-label={t("패널 보기", "Panel views")}>
          {TABS.map((tb, i) => {
            const cur = tab === tb.id;
            return (
              <button key={tb.id} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" id={`jv-tab-${tb.id}`}
                aria-controls="jv-tabpanel" aria-selected={cur} tabIndex={cur ? 0 : -1}
                title={tb.title} className={`jv-tab g${tb.g}${cur ? " on" : ""}`}
                onClick={() => openTab(tb.id)} onKeyDown={(ev) => onTabKey(ev, i)}>
                {tabNo.has(tb.id) && <span className="jv-tab-n">{tabNo.get(tb.id)}</span>}{tb.label}
              </button>
            );
          })}
        </div>
        <div role="tabpanel" id="jv-tabpanel" aria-labelledby={`jv-tab-${tab}`} style={{ position: "relative" }}>
        {tab === "compare2" ? (
          <>
            <div className="stack-bubble-h">{t("x402로 내는 다섯 가지 방법", "Five ways to pay with x402")}</div>
            <p>{tx(COMPARE2.intro)}</p>
            {COMPARE2.combos.map((c) => (
              <section key={c.id} className="jv-combo">
                <div className="jv-combo-h">{c.mark} {tx(c.title)}</div>
                {c.lead && (
                  <ul className="jv-combo-lead">{c.lead.map((l, i) => <li key={i}>{tx(l)}</li>)}</ul>
                )}
                <ol className="jv-flow">
                  {c.lines.map((l, i) => (
                    <li key={i}>
                      <span className="jv-flow-phase">{i === 0 || c.lines[i - 1].phase !== l.phase ? PHASE[l.phase] : ""}</span>
                      <span>{tx(l.text)}{l.tag && <span className="jv-tag">{tx(l.tag)}</span>}</span>
                    </li>
                  ))}
                </ol>
                {c.catches && (
                  <table className="jv-table">
                    <thead><tr><th>{t("에이전트의 잘못", "The agent misbehaves")}</th><th>{t("AP2가 잡나?", "AP2 catches it?")}</th><th>{t("7715가 잡나?", "7715 catches it?")}</th></tr></thead>
                    <tbody>
                      {c.catches.map((r, i) => <tr key={i}><td>{tx(r.wrong)}</td><td>{tx(r.ap2)}</td><td>{tx(r.p7715)}</td></tr>)}
                    </tbody>
                  </table>
                )}
                {exhibitView(c.id, !c.catches)}
                <p className="jv-combo-who">
                  <strong>{t("결제 서명", "Who signs the payment")}:</strong> {tx(c.signs)} · <strong>{t("한도", "Limit")}:</strong> {tx(c.limit)}
                </p>
                <p className="jv-combo-who">
                  <strong>{t("사용자 주소에서 불리는 함수", "Called on the user's address")}:</strong> {callsView(c.calls)}
                </p>
                {c.note && <p className="sub" style={{ fontSize: 12 }}>{tx(c.note)}</p>}
                {c.tab && (
                  <button type="button" className="jv-link" style={{ fontSize: 12, marginTop: 4 }} onClick={() => openTab(c.tab!)}>
                    → {tabLabel(c.tab)}{t(" 탭에서 지도로 보기", ": see it on the map")}
                  </button>
                )}
              </section>
            ))}
            <div className="jv-combo-h" style={{ marginTop: 14 }}>{t("사용자 주소에서 어떤 함수가 불리나", "Which function runs on the user's address")}</div>
            <p style={{ fontSize: 12, margin: "4px 0 0" }}>{tx(COMPARE2.fns.intro)}</p>
            <table className="jv-table jv-fns">
              <thead><tr><th>{t("경우", "Case")}</th><th>{t("부르는 쪽 → 함수", "Caller → function")}</th><th>{t("하는 일", "What it does")}</th></tr></thead>
              <tbody>
                {COMPARE2.combos.map((c) => (
                  <tr key={c.id}><td><strong>{c.mark} {tx(c.title).split(":")[0]}</strong></td><td>{callsView(c.calls)}</td><td>{tx(c.does)}</td></tr>
                ))}
                {COMPARE2.fns.extra.map((r, i) => (
                  <tr key={i}><td><span className="jv-sub">{tx(r.name)}</span></td><td>{callsView(r.calls)}</td><td>{tx(r.does)}</td></tr>
                ))}
              </tbody>
            </table>
            <ul className="jv-combo-lead" style={{ fontSize: 12 }}>
              {COMPARE2.fns.pattern.map((p, i) => (
                <li key={i}>
                  {p.fn.map((f, j) => <span key={f}>{j > 0 && " / "}<code className="jv-fn">{f}</code></span>)}
                  {p.fn.length > 0 && " = "}{tx(p.text)}
                </li>
              ))}
            </ul>
            <div className="jv-combo-h" style={{ marginTop: 14 }}>{t("나란히 보기", "Side by side")}</div>
            <table className="jv-table">
              <thead><tr><th>{t("조합", "Combo")}</th><th>{t("x402에 더해 주는 것", "What it adds to x402")}</th><th>{t("빠진 것", "Missing")}</th></tr></thead>
              <tbody>
                {COMPARE2.summary.map((r) => <tr key={r.combo}><td><strong>{r.combo}</strong></td><td>{tx(r.adds)}</td><td>{tx(r.missing)}</td></tr>)}
              </tbody>
            </table>
            <p><strong>{tx(COMPARE2.closing)}</strong></p>
          </>
        ) : group ? (
          group.length === 1 ? (
            scenarioBody(group[0], `${tab === "uma" ? "UMA" : tabLabel(tab)} · ${tx(group[0].title)}`)
          ) : (
            <>
              {demo ? (
                <>
                  <div className="stack-bubble-h">{demo.label}</div>
                  <p>{tx(demo.intro)}</p>
                  <p><a className="jv-link" href={demo.href}>{t("데모 페이지 열기", "Open the demo page")}</a> <span className="sub" style={{ fontSize: 12 }}>{t("시나리오는 Rabbit을 내 컴퓨터에서 켰을 때만 돌아갑니다.", "The scenarios run only when Rabbit is started on your own computer.")}</span></p>
                </>
              ) : guide ? (
                <>
                  <div className="stack-bubble-h">{guide.label}</div>
                  <p>{tx(guide.intro)}</p>
                  <p>
                    {guide.links.map((l, i) => (
                      <span key={l.href}>{i > 0 && " · "}<a className="jv-link" href={l.href} {...(l.href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{tx(l.text)}{!l.href.startsWith("/") && " ↗"}</a></span>
                    ))}
                  </p>
                </>
              ) : tab === "duet" ? (
                <>
                  <div className="stack-bubble-h">Claude Duet</div>
                  <p>{t("Slack 에서 시작한 일이 Claude Duet 을 거쳐 개발, 거래, 결제로 이어지는 흐름입니다. Duet 은 Anthropic 의 능동형 업무 에이전트로(2026년 10월 공개), 연결된 앱을 살피고, 아침 브리핑을 보내고, 민감한 메시지를 보내거나 결제하기 전에는 먼저 묻습니다. 아래는 Jayverse 의 설계이지 Duet 의 기능 목록이 아닙니다.", "Work that starts in Slack and goes through Claude Duet into development, trading and payments. Duet is Anthropic's proactive work agent (launched October 2026): it checks connected apps, sends a morning brief and checks with you before a sensitive message or a payment. These flows are the Jayverse design, not a list of Duet's features.")}</p>
                </>
              ) : tab === "issuer" ? (
                <>
                  <div className="stack-bubble-h">Issuer · STO</div>
                  <p>{t("원화 스테이블코인(jKRW) 발행사와 토큰증권이 Jayverse 에서 움직이는 흐름입니다. 돈이 들어오고 나가는 길, 법적 명령으로 주소를 묶는 길, 그 동결을 나중에 검증하는 두 방법, 배당, 그리고 결제를 다섯 흐름으로 나눴습니다. 발행과 서명한 송금은 가상의 은행과 함께 로컬 데모로 돌고 있고, 그 시나리오는 jKRW 탭에 있습니다. 나머지는 설계입니다. 아래쪽의 점선 칸들이 아직 설계인 기관과 기술입니다.", "How a won stablecoin (jKRW) issuer and tokenized securities would work in Jayverse, in five flows: money in and out, freezing an address on a lawful order, two ways to make that freeze checkable later, a dividend, and settlement. Minting and signed transfers already run as a local demo with an imaginary bank, and those scenarios are under the jKRW tab. The rest is a design. The dashed boxes at the bottom are the institutions and technologies that are still designs.")}</p>
                </>
              ) : tab === "security" ? (
                <>
                  <div className="stack-bubble-h">Security</div>
                  <p>{t("다른 회사와 프로토콜에서 실제로 있었던 사고와, 같은 일을 막는 점검입니다. 지도에서 켜지는 칸은 사고가 난 곳이 아니라 같은 일을 맡는 자리입니다. 1~5는 올겨울 회사들의 사고, 6~10은 디파이 해킹, 11은 영지식 회로의 버그입니다.", "Real incidents at other companies and protocols, and the check that stops each one. The boxes that light up show who does that job on this map, not where it happened. 1 to 5 come from this winter's company breaches, 6 to 10 are DeFi hacks, and 11 is a bug in a zero-knowledge circuit.")}</p>
                </>
              ) : tab === "model-mix" ? (
                <>
                  <div className="stack-bubble-h">Model Mix</div>
                  <p>{t("코딩 에이전트의 역할(계획, 나누기, 코드 쓰기, 리뷰, 마무리)마다 다른 회사의 모델을 두는 방식입니다. 토큰을 많이 쓰는 자리에는 싼 모델을, 리뷰에는 빌더와 다른 회사의 비싼 모델을 둡니다. 1은 한 개발자가 공개한 설정이고, 2와 3은 Jayverse 의 설계입니다.", "Giving each role of a coding agent (planning, splitting, writing code, review, finishing) a model from a different company: a cheap model where the tokens pile up, and a pricier model from another company than the builder's for review. 1 is a setup one developer posted; 2 and 3 are the Jayverse design.")}</p>
                </>
              ) : tab === "project-flow" ? (
                <>
                  <div className="stack-bubble-h">Project Flow</div>
                  <p>{t("이 사이트를 만드는 방식입니다. 일의 상태는 대화가 아니라 문서에 두고, 에이전트에게는 일 크기만큼만 열어 주고, 커밋은 작게 자주 하고, 깨지면 기록을 지우지 않고 되돌립니다. 4는 맡기는 게 정말 남는지 재는 방법으로, 이제 해 보려는 설계입니다.", "How this site is built. The state of the work lives in documents, not in a chat; an agent gets only as much access as the task needs; commits are small and frequent; and when something breaks, it is undone without erasing the history. 4 is a way to measure whether handing work over really pays, a design we're about to try.")}</p>
                </>
              ) : (
                <div className="stack-bubble-h">{tabLabel(tab)}</div>
              )}
              <ul className="jv-cases">
                {group.map((c) => {
                  const open = activeCase?.id === c.id;
                  return (
                    <li key={c.id} className={`jv-case${open ? " on" : ""}`}>
                      <button type="button" className="jv-case-btn" aria-expanded={open} onClick={(ev) => toggleCase(c.id, ev.currentTarget)}>
                        <span>{tx(c.title)}</span>
                        <span className="jv-case-mark" aria-hidden>{open ? "−" : "+"}</span>
                      </button>
                      {open && <div className="jv-case-body">{scenarioBody(c)}</div>}
                    </li>
                  );
                })}
              </ul>
            </>
          )
        ) : scn && flowAt >= 0 ? (
          scenarioBody(scn, `${tabLabel(scn.id)} · ${tx(scn.title)}`)
        ) : scn ? (
          scenarioBody(scn, `${tabLabel(scn.id)} · ${tx(scn.title)}`)
        ) : !node ? (
          <>
            <div className="stack-bubble-h">{t("Jayverse 한눈에", "Jayverse at a glance")}</div>
            <p>{t("왼쪽부터: 사람이 들어오는 입구와 이 사이트(Rabbit 포털 — 데모 · 에이전트 콘솔 · Bird View 가 모두 그 안에 있다), 따로 도는 서비스들, 그 아래의 체인과 인프라.", "Left to right: where people come in and this site (the Rabbit portal — the demos, the agent console and Bird View all live inside it), the services that run on their own, and the chains and infrastructure underneath.")}</p>
            <p>{t("가운데 축은 데브넷(313370)이다. 데모, 지갑, 에이전트, Verex 가 모두 이 체인을 쓰고, 데브넷은 Sepolia 를 포크한다. 그래서 데브넷이 멈추면 여러 칸이 함께 멈춘다 — 11/23~11/30 이 그랬다.", "The spine is the devnet (313370). The demos, the wallet, the agent and Verex all use it, and the devnet forks Sepolia — so when the devnet stops, several boxes stop with it, as they did from 11/23 to 11/30.")}</p>
            <p className="sub" style={{ fontSize: 12 }}>{t("칸을 누르세요. 빈 곳을 누르면 처음으로 돌아옵니다. 클라우드 칸을 누르면 무엇이 어디서 도는지 선이 켜집니다.", "Press a box. Press an empty spot to come back here. Press the cloud box to light up what runs where.")}</p>
          </>
        ) : (
          <>
            <button className="stack-bubble-x" aria-label={t("닫기", "Close")} onClick={() => pickBox(null)}>×</button>
            <div className="stack-bubble-h">
              <span className="jv-dot" style={{ background: STATUS[node.status].color }} />
              {tx(node.title)}
              <span className="stack-chip" style={{ marginLeft: 4 }}>{t(STATUS[node.status].ko, STATUS[node.status].en)}</span>
            </div>
            {node.note && <p className="jv-note">{tx(node.note)}</p>}
            <p>{tx(node.role)}</p>
            <dl className="jv-dl">
              <dt>{t("어디서 도나", "Runs on")}</dt><dd>{tx(node.runs)}</dd>
              {siteOf(node) && (<><dt>URL</dt><dd><a href={siteOf(node)} {...(onThisSite(node) ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{siteOf(node)!.replace(/^https?:\/\//, "")}</a> <span className="sub">({onThisSite(node) ? t("이 사이트", "this site") : isLocal && node.local ? t("로컬", "local") : t("클라우드", "cloud")})</span></dd></>)}
              {node.repo && (<><dt>{t("저장소", "Repo")}</dt><dd>{node.repo.name} <span className="sub">({node.repo.open ? t("공개", "public") : t("비공개", "private")})</span></dd></>)}
            </dl>
            {node.parts && node.parts.length > 0 && (
              <ul className="jv-list">{node.parts.map((p, i) => <li key={i}>{tx(p)}</li>)}</ul>
            )}
            {links.length > 0 && (
              <>
                <div className="jv-k">{t("연결", "Connections")} · {links.length}</div>
                <ul className="jv-list jv-links">
                  {links.map((e) => {
                    const other = e.a === node.id ? e.b : e.a;
                    const dir = e.a === node.id ? "→" : "←";
                    return (
                      <li key={`${e.a}-${e.b}`}>
                        <button type="button" className="jv-link" onClick={() => pickBox(other)}>{dir} {tx(byId[other].title)}</button>
                        <span className="stack-chip" style={{ marginLeft: 6 }}>{e.via}</span>
                        {e.kind === "plan" && <span className="sub"> {t("계획", "planned")}</span>}
                        <div className="sub" style={{ fontSize: 12 }}>{tx(e.what)}</div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
        </div>
      </aside>
      {exhibit && exhibits[exhibit.id] && (
        <ExhibitDialog title={tx(TITLES.get(exhibit.id) ?? { ko: exhibit.id, en: exhibit.id })} exhibit={exhibits[exhibit.id]} view={exhibit.view}
          onView={(view) => setExhibit({ ...exhibit, view })} onClose={() => setExhibit(null)} t={t} tx={tx} />
      )}
    </div>
  );
}
