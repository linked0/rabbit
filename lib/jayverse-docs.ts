import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { pick, type Lang } from "./i18n";
import { NODES, type Status } from "@/app/live/stack/jayverse";
import { CASES, COMPARE2, CONNECTOR, DUET, FLOWS, ISSUER, MODEL_MIX, ONCALL, OTC, PICKLE, PROJECT_FLOW, PROOF, SCENARIOS, SECURITY, TOKYO_TAP, WON_ABROAD, type JvScenario } from "@/app/live/stack/jayverse-scenarios";
import { DEMOS, JBACKED, type JvDemo } from "@/app/live/stack/jayverse-demos";
import { GUIDES } from "@/app/live/stack/jayverse-guides";
import type { Txt } from "@/app/live/stack/std";

// Jayverse 문서 (2026-12-20). 글은 content/docs/<slug>.<lang>.md 에 있고, 페이지(/live/docs)와 채팅(lib/jayverse-rag.ts)이 같은
// 파일을 읽는다 — 그래서 문서와 채팅의 말이 어긋날 수 없다. 상태는 글에 적지 않고 지도 데이터에서 가져온다:
//   {{status:verex}}  지도에 있는 그 칸의 상태      {{status:=live}}  지도에 칸이 없는 것의 상태
//   {{plans}}         상태가 "계획"인 칸의 이름들
// 서버에서만 쓴다(fs). 공개 문서다: 지도 파일의 머리말이 금하는 것은 여기에도 넣지 않는다.

export const DOCS = [
  { slug: "what-is-jayverse", title: { ko: "Jayverse란?", en: "What is Jayverse?" } },
  { slug: "parts", title: { ko: "구성 요소", en: "The parts" } },
  { slug: "real-and-fake", title: { ko: "진짜와 가짜", en: "What is real and what is not" } },
  { slug: "scenarios", title: { ko: "시나리오", en: "Scenarios" } },
  { slug: "cre", title: { ko: "코드로 보는 Chainlink CRE", en: "Chainlink CRE, in code" } },
  { slug: "harness-loop", title: { ko: "하네스와 루프 엔지니어링", en: "Harness and loop engineering" } },
] as const satisfies readonly { slug: string; title: Txt }[];
export type DocSlug = (typeof DOCS)[number]["slug"];
export const isDoc = (slug: string): slug is DocSlug => DOCS.some((d) => d.slug === slug);
export const docHref = (slug: DocSlug) => (slug === DOCS[0].slug ? "/live/docs" : `/live/docs/${slug}`);

export const STATUS: Record<Status, Txt> = {
  live: { ko: "돌아감", en: "Running" },
  partial: { ko: "일부만", en: "Partly" },
  down: { ko: "멈춤", en: "Down" },
  plan: { ko: "계획", en: "Planned" },
};

function statusOf(ref: string): Status {
  const s = ref.startsWith("=") ? (ref.slice(1) as Status) : NODES.find((n) => n.id === ref)?.status;
  if (!s || !(s in STATUS)) throw new Error(`docs: no status for "${ref}"`);
  return s;
}

function fill(md: string, lang: Lang, badge: (s: Status) => string): string {
  return md
    .replace(/\{\{status:([^}]+)\}\}/g, (_, ref: string) => badge(statusOf(ref.trim())))
    .replace(/\{\{plans\}\}/g, () => NODES.filter((n) => n.status === "plan").map((n) => pick(lang, n.title.ko, n.title.en)).join(", "));
}

/** 글 그대로. 첫 줄의 "# 제목" 은 떼고 준다 — 제목은 DOCS 에 있다. */
function source(slug: DocSlug, lang: Lang): string {
  return fs.readFileSync(path.join(process.cwd(), "content/docs", `${slug}.${lang}.md`), "utf8").replace(/^# .*\n+/, "");
}

export function docHtml(slug: DocSlug, lang: Lang): string {
  const md = fill(source(slug, lang), lang, (s) => `<span class="doc-status" data-s="${s}">${pick(lang, STATUS[s].ko, STATUS[s].en)}</span>`);
  return (marked.parse(md, { async: false, gfm: true, breaks: false }) as string)
    .replace(/<table>/g, '<div class="doc-table"><table>')
    .replace(/<\/table>/g, "</table></div>");
}

/** 채팅이 읽을 글: 상태는 글자로, 링크는 "글 (주소)"로. */
export function docText(slug: DocSlug, lang: Lang): string {
  return fill(source(slug, lang), lang, (s) => `(${pick(lang, `상태: ${STATUS[s].ko}`, `Status: ${STATUS[s].en}`)})`);
}

// ── 시나리오 ────────────────────────────────────────────────────────────────────────
// 지도 옆 상자의 탭과 같은 순서, 같은 데이터. kind 는 정직함을 위한 칸이다: 로컬 데모(데모 다섯과 JBacked)만 실제로 돌고, 나머지는 설계를 그린 글이다.
export type DocScenario = { id: string; title: Txt; summary: Txt; steps: { actor?: Txt; title?: Txt; what: Txt }[] };
export type ScenarioGroup = { tab: string; label: string; kind: "demo" | "design"; intro?: Txt; scenarios: DocScenario[] };

const own = (s: JvScenario): DocScenario => ({ id: s.id, title: s.title, summary: s.summary, steps: s.steps });
const oneTab = (s: JvScenario): ScenarioGroup => ({ tab: s.id, label: s.tabLabel ?? s.id, kind: "design", scenarios: [own(s)] });
const demoGroup = (d: JvDemo): ScenarioGroup => ({ tab: d.id, label: d.label, kind: "demo", intro: d.intro, scenarios: d.scenarios.map(own) });

export const SCENARIO_GROUPS: ScenarioGroup[] = [
  { tab: "uma", label: "UMA", kind: "design", scenarios: CASES.map(own) },
  ...SCENARIOS.map(oneTab),
  {
    tab: "compare2", label: COMPARE2.tabLabel, kind: "design",
    scenarios: COMPARE2.combos.map((c) => ({
      id: c.id,
      title: { ko: `${c.mark} ${c.title.ko}`, en: `${c.mark} ${c.title.en}` },
      summary: { ko: `결제 서명: ${c.signs.ko}. 한도: ${c.limit.ko}.`, en: `Who signs the payment: ${c.signs.en}. Limit: ${c.limit.en}.` },
      steps: c.lines.map((l) => ({ what: l.text })),
    })),
  },
  ...FLOWS.map(oneTab),
  { tab: "pickle", label: "Pickle", kind: "design", scenarios: PICKLE.map(own) }, // 파란 묶음의 마지막 (2026-12-23)
  // 둘째 묶음 (2026-12-22)
  ...DEMOS.map(demoGroup),
  ...GUIDES.map((g): ScenarioGroup => ({ tab: g.id, label: g.label, kind: "design", intro: g.intro, scenarios: g.scenarios.map(own) })),
  { tab: "tokyo-tap", label: "Tokyo Tap", kind: "design", scenarios: TOKYO_TAP.map(own) }, // 초록 묶음의 마지막 (2026-12-23)
  // 마지막 묶음
  { tab: "issuer", label: "Issuer · STO", kind: "design", scenarios: ISSUER.map(own) },
  demoGroup(JBACKED),
  { tab: "otc", label: "OTC", kind: "design", scenarios: OTC.map(own) },
  { tab: "connector", label: "Connector", kind: "design", scenarios: CONNECTOR.map(own) },
  { tab: "won-abroad", label: "Won Abroad", kind: "design", scenarios: WON_ABROAD.map(own) },
  { tab: "proof", label: "Proof", kind: "design", scenarios: PROOF.map(own) }, // 노란 묶음 (2026-12-22)
  { tab: "security", label: "Security", kind: "design", scenarios: SECURITY.map(own) }, // 노란 묶음 (2026-12-22)
  { tab: "duet", label: "Duet", kind: "design", scenarios: DUET.map(own) },
  oneTab(ONCALL), // 빨간 묶음: Duet, On-call (2026-12-22)
  { tab: "model-mix", label: "Model Mix", kind: "design", scenarios: MODEL_MIX.map(own) }, // 빨간 묶음 (2026-12-23)
  { tab: "project-flow", label: "Project Flow", kind: "design", scenarios: PROJECT_FLOW.map(own) }, // 빨간 묶음의 마지막 (2026-12-23)
];
export const KIND: Record<ScenarioGroup["kind"], Txt> = {
  demo: { ko: "로컬 데모", en: "Local demo" },
  design: { ko: "설계", en: "Design" },
};
