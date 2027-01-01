// "Ask about me" RAG core (docs/features/ai-chat.md).
// A visitor — possibly an employer or client — asks the AI Chat about Hyunjae Lee.
// We RETRIEVE the most relevant pieces of his profile/project material and AUGMENT
// the chat with them as grounded context, so answers stay factual (no hallucinated
// résumé). Retrieval here is lexical (keyword overlap) — zero new deps, works in both
// local (Ollama) and cloud (OpenAI/Anthropic) modes. Upgrade path: swap `retrieve()`
// for an embedding search without touching the route/UI.

import { PROFILE, PROJECTS } from "@/lib/home-content";
import { POC_CARDS } from "@/lib/poc-cards";
import { TIL_CARDS } from "@/lib/til-cards";
import type { DemoCard } from "@/lib/demo-cards";

// A labeled unit of knowledge about Hyunjae. `source` shows up in the grounded
// context so the model (and a curious reader) can see where a fact came from.
export type Chunk = { source: string; text: string };

// --- Corpus: structured profile + projects (always bundled — no filesystem) ---
// PROFILE/PROJECTS come from lib/home-content.ts, which is imported (so it is always
// present in the Next standalone bundle). This is the reliable backbone of the corpus.
function structuredChunks(): Chunk[] {
  const chunks: Chunk[] = [];

  chunks.push({
    source: "profile",
    text: [
      `Name: ${PROFILE.name}.`,
      `${PROFILE.heading} (KO: ${PROFILE.headingKo}).`,
      `${PROFILE.tagline}`,
      `(KO: ${PROFILE.taglineKo})`,
      // 어떤 말로 물어도 지금 다니는 회사처럼 답하지 않게, 늘 붙는 조각에 적는다 (2026-12-20). 자세한 것은 content/profile/resume-career.md
      "Last company role: Blockchain Lead at Sapiens AI (사피엔스 AI), July 2025 – March 2026. That job has ended and no employer after " +
        "it is listed. Since September 2026 he builds Jayverse, his own set of demo blockchain services. (KO: 마지막 회사는 사피엔스 AI" +
        "(블록체인 리드, 2025년 7월 ~ 2026년 3월)였고 그 뒤의 직장은 이력에 없습니다. 2026년 9월부터 Jayverse를 만들고 있습니다.)",
      // 주소를 물으면 "웹사이트에 있다"고만 하거나, 어디로 하면 답이 빠르다고 지어냈다 (2026-12-28)
      `Contact — email: ${PROFILE.email}${PROFILE.links.filter((l) => l.label !== "GitHub").map((l) => `, ${l.label}: ${l.handle.startsWith("@") ? `${l.handle} (${l.url})` : l.url}`).join("")}. ` +
        "These are his only addresses: write them exactly, and never any other. Never say that one of them is faster or better.",
      `Links: ${PROFILE.links.map((l) => `${l.label} ${l.url}`).join(", ")}.`,
    ].join(" "),
  });

  for (const p of PROJECTS) {
    chunks.push({
      source: `project:${p.slug}`,
      text: [
        `Project: ${p.title}${p.titleKo ? ` (${p.titleKo})` : ""}.`,
        `Date: ${p.date}.`,
        `${p.description}`,
        p.descriptionKo ? `(KO: ${p.descriptionKo})` : "",
        p.liveUrl ? `Live: ${p.liveUrl}.` : "",
        `Source: ${p.sourceUrl}.`,
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  return chunks;
}

// --- PoCs and TIL cards (always bundled, same as PROFILE/PROJECTS) ---
// 방문자가 큰 프로젝트만이 아니라 작은 데모들도 궁금해한다 (jay, 2026-08-06). 카드는 이미
// 제목·요약·목적·동작 설명을 양쪽 언어로 들고 있으므로, 별도 코퍼스를 쓰지 않고 그대로 청크로
// 만든다 — 카드가 원본이라 페이지와 챗의 설명이 어긋날 수 없다.
//
// 카드 하나가 청크 둘(영문/국문)이 되는 이유: 한 청크에 두 언어를 다 넣으면 글자수 상한에서
// 한쪽이 잘리고, 검색에 걸려도 절반이 엉뚱한 언어라 컨텍스트가 지저분해진다. 언어별로 나누면
// 한국어 질문은 한국어 청크를, 영어 질문은 영어 청크를 가져간다.
//
// 상태(status)를 반드시 함께 넣는다 — TIL 카드는 전부 미구현이고 /live/agent 는 각본만 도는
// 목업이다. 상태 없이 넣으면 챗이 없는 데모를 있다고 말하게 된다.
const DEMO_CHUNK_CHARS = 1400;

function demoStatusLine(card: DemoCard, ko: boolean): string {
  if (card.status === "live") {
    return ko
      ? `상태: 동작함 — ${card.href} 에서 직접 해볼 수 있습니다.`
      : `Status: working — a visitor can try it at ${card.href}.`;
  }
  if (card.href) {
    return ko
      ? `상태: 목업 — ${card.href} 페이지는 열리지만 각본만 돌고 실제 동작은 아직 없습니다.`
      : `Status: mockup — the page at ${card.href} opens, but it only walks a script; nothing is live yet.`;
  }
  // "not built yet" 이라고 쓰면 안 된다 — 어휘 검색이라 "무엇을 만들었나(built)?"라는 질문이
  // *만들지 않은* 카드들을 최상위로 끌어온다(2026-08-06 실측). 부정문에 그 단어를 쓰지 않는
  // 것만으로 해결된다.
  return ko
    ? "상태: 계획 단계 — 아직 페이지가 없습니다."
    : "Status: planned — no page exists yet.";
}

function demoChunks(): Chunk[] {
  const out: Chunk[] = [];
  const groups: Array<{ kind: string; kindKo: string; cards: DemoCard[] }> = [
    { kind: "PoC / technical demo", kindKo: "PoC(기술 데모)", cards: POC_CARDS },
    { kind: "TIL (Today I Learned) demo", kindKo: "TIL(오늘 배운 것) 데모", cards: TIL_CARDS },
  ];

  for (const g of groups) {
    const prefix = g.cards === POC_CARDS ? "poc" : "til";
    for (const c of g.cards) {
      out.push({
        source: `${prefix}:${c.key}`,
        text: [
          `${g.kind}: ${c.title}.`,
          demoStatusLine(c, false),
          c.description,
          `How to run: ${c.howTo}`,
          `Why it exists: ${c.purpose}`,
          `How it works: ${c.howItWorks}`,
        ]
          .join(" ")
          .slice(0, DEMO_CHUNK_CHARS),
      });
      out.push({
        source: `${prefix}:${c.key}:ko`,
        text: [
          `${g.kindKo}: ${c.titleKo}.`,
          demoStatusLine(c, true),
          c.descriptionKo,
          `실행 방법: ${c.howToKo}`,
          `왜 만들었나: ${c.purposeKo}`,
          `동작 방식: ${c.howItWorksKo}`,
        ]
          .join(" ")
          .slice(0, DEMO_CHUNK_CHARS),
      });
    }
  }
  return out;
}

// --- Optional depth: content/profile/*.md bodies (local dev only) ---
// The Dockerfile ships only .next/standalone + .next/static + public, NOT content/,
// so these files are absent at runtime on Cloud Run. We read them best-effort and
// degrade silently to the structured chunks above when they are missing. To get this
// extra depth in the cloud too, add one line to the Dockerfile:
//   COPY --from=builder /app/content ./content
function markdownChunks(): Chunk[] {
  try {
    // Required lazily so a bundler/edge context that lacks node:fs never breaks import.
    const fs = require("node:fs") as typeof import("node:fs");
    const path = require("node:path") as typeof import("node:path");
    const dir = path.join(process.cwd(), "content", "profile");
    if (!fs.existsSync(dir)) return [];
    // Split each doc on its top-level "## " headings so a long file contributes SEVERAL
    // retrievable chunks. Previously each file was one chunk truncated to 1200 chars, which
    // silently discarded everything past that point — e.g. resume-career.md is ~8.6k chars,
    // so its later sections (career-summary guidance) could never be retrieved at all.
    const out: Chunk[] = [];
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".md"))) {
      const raw = fs.readFileSync(path.join(dir, f), "utf8");
      // Split on "##" AND "###" — the per-employer "###" sections of a long career doc each
      // become their own chunk, instead of everything after the first 1500 chars being lost.
      for (const part of raw.split(/\n(?=###?\s)/)) {
        const heading = (part.match(/^###?\s+(.+)$/m)?.[1] ?? "").trim();
        // Still cap per chunk, so one very long section can't crowd out the rest.
        const text = stripMarkdown(part).slice(0, 1500);
        if (text.length > 0) {
          out.push({ source: heading ? `doc:${f} — ${heading}` : `doc:${f}`, text });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

// Strip Jekyll front matter, HTML, and Markdown syntax down to plain prose.
function stripMarkdown(raw: string): string {
  let s = raw;
  if (s.startsWith("---")) s = s.replace(/^---[\s\S]*?---/, ""); // front matter (top only)
  return s
    .replace(/<[^>]+>/g, " ") // HTML tags
    .replace(/```[\s\S]*?```/g, " ") // fenced code
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // md links/images → their text
    .replace(/[#*_>`|-]/g, " ") // residual md punctuation
    .replace(/\s+/g, " ")
    .trim();
}

// Build the corpus once and cache it (module lifetime).
let CORPUS: Chunk[] | null = null;
function corpus(): Chunk[] {
  if (!CORPUS) CORPUS = [...structuredChunks(), ...demoChunks(), ...markdownChunks()];
  return CORPUS;
}

// Tokenize into lowercase words — ASCII alphanumerics and Korean syllables.
const KO_PARTICLE = /(은|는|이|가|을|를|에|의|도|와|과|로|으로|에서|에게|부터|까지|만|이나|나)$/;

export function tokenize(s: string): string[] {
  const raw = s.toLowerCase().match(/[a-z0-9]+|[가-힣]+/g) ?? [];
  // Korean glues particles onto nouns ("지금은", "회사에서"), so a bare token never matches
  // the corpus form. Emit the particle-stripped stem alongside the raw token.
  const out: string[] = [];
  for (const t of raw) {
    out.push(t);
    if (/[가-힣]/.test(t) && t.length > 2) {
      const stem = t.replace(KO_PARTICLE, "");
      if (stem.length >= 2 && stem !== t) out.push(stem);
    } else if (/^[a-z]+$/.test(t) && t.length >= 4) {
      // Crude English stemming so a query and the corpus meet in the middle: asking
      // "what did he study?" scored zero against a corpus that says "Studies"
      // (2026-08-02). Applied to BOTH sides, so studies/study, worked/work, building/build
      // all collapse to the same key.
      const stem = t
        .replace(/ies$/, "y")
        .replace(/(ing|ed|es|s)$/, "");
      if (stem.length >= 3 && stem !== t) out.push(stem);
    }
  }
  return out;
}

// Common words that shouldn't drive retrieval (so "what does he do?" doesn't match on
// "what"/"does"/"do"). Kept deliberately small — just the high-frequency glue words.
export const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "do", "does", "did", "of", "to",
  "in", "on", "for", "and", "or", "his", "he", "him", "her", "she", "you", "your", "me",
  "my", "i", "it", "this", "that", "what", "who", "how", "about", "tell", "with", "know",
  "은", "는", "이", "가", "을", "를", "에", "의", "도", "고", "무슨", "어떤", "그", "및",
]);

// Lexical retrieval: score each chunk by how many query terms it contains, weighted
// mildly by frequency, and return the top matches. `profile` is always included so the
// model never loses the person's name and contact info even on an off-topic query.
export function retrieve(query: string, k = 4): Chunk[] {
  const all = corpus();
  const terms = new Set(tokenize(query).filter((t) => !STOPWORDS.has(t)));
  if (terms.size === 0) return all.filter((c) => c.source === "profile");

  const scored = all.map((c) => {
    const toks = tokenize(c.text);
    const counts = new Map<string, number>();
    for (const t of toks) counts.set(t, (counts.get(t) ?? 0) + 1);
    let distinct = 0;
    let total = 0;
    for (const term of terms) {
      const n = counts.get(term) ?? 0;
      if (n > 0) {
        distinct++;
        total += n;
        continue;
      }
      // Korean compounds words without spaces: "학교" (school) is a substring of
      // "한국외국어대학교", never its own token, so exact matching alone can never find it —
      // asking 학교는 어디 나왔나요? scored ZERO against the education section (2026-08-02).
      // Fall back to substring containment for Korean terms, weighted below an exact hit.
      if (term.length >= 2 && /[가-힣]/.test(term)) {
        const hits = toks.filter((t) => t.length > term.length && t.includes(term)).length;
        if (hits > 0) {
          distinct += 0.7;
          total += hits;
        }
      }
    }
    return { chunk: c, score: distinct + 0.1 * total };
  });

  const top = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.chunk);

  const profile = all.find((c) => c.source === "profile")!;

  // Broad/subjective questions ("what's his strength?") and Korean phrasings that share no
  // literal keyword with the corpus ("지금은 어디서 일해요?" vs a corpus that says "현재")
  // score zero everywhere. Fall back to a CORE set — profile, current role, the career
  // summary and its guidance — rather than dumping all ~83 chunks: a huge unfocused context
  // costs far more tokens and measurably answers worse (2026-08-02, "지금은 어디서 일해요?"
  // returned "no information" while the same question with an explicit subject worked).
  if (top.length === 0) {
    const core = all.filter(
      (c) =>
        c.source === "profile" ||
        /Most recent role|Education|Experience summary|How to answer|Skills|Certifications/i.test(c.source)
    );
    return core.length > 0 ? core : all.slice(0, 8);
  }

  return top.some((c) => c.source === "profile") ? top : [profile, ...top].slice(0, k + 1);
}

// 이력에 대한 질문처럼 들리는 말. 이력의 글과 낱말이 하나도 겹치지 않을 때, 핵심 묶음을 붙일지(이력 질문) 말지(일상 질문)만 가른다.
const ABOUT_HIM =
  /이현재|현재\s?(씨|님)|제이|개발자|경력|이력|회사|직장|일하|일해|일했|근무|퇴사|퇴직|그만|왜\s?나(왔|오)|이직|학교|대학|전공|학번|학력|강점|약점|장점|단점|스타일|연락|이메일|나이|몇\s?살|기술|자격|경험|리드|당신|누구|hyunjae|\bjay\b|\b(he|his|him|you|your)\b|career|résumé|resume|contact|strength|weakness|experience|skill|\bjobs?\b|employer|compan|universit|degree/i;

// 퇴사 이유는 그것을 물었을 때만 모델에게 준다 (jay, 2026-12-20). content/profile 이 아니라 여기에 두는 까닭: 그쪽 글은
// 늘 검색에 걸리고, 문서 사이트의 웹 페이지로도 만들어진다 (scripts/generate-docs-html.mjs).
const WHY_HE_LEFT = /퇴사|퇴직|이직|그만\s?(두|둔|뒀|둬)|왜\s?나(왔|오)|관두|관뒀|\b(leave|left|leaving|quit|resign|resigned|fired|laid off)\b/i;
const REASON: Chunk = {
  source: "why he left Sapiens AI",
  text:
    "He left because of unpaid wages at the company. Say it in one plain, calm sentence and nothing more: no amounts, no dates, " +
    'no further details, no opinion about the company. In Korean answer with exactly this sentence: "회사의 임금체불 때문에 퇴사했습니다."',
};

// 회사와 해를 한 줄씩 적은 요약. 이력 이야기를 하는 동안에는 늘 붙인다: 다음 질문에서 빠지면, 모델이 앞에서 맞게 한 말을 근거가 없다며 거둬들였다 (2027-01-01)
const CAREER = { ko: /주요 경력 요약/, en: /How to answer "Summarize his career"/ };

/** 채팅의 시스템 메시지에 붙일 이력 조각들. 일상 질문이면 프로필 한 조각만 준다. him: 원더랜드의 Jay 에게 묻는 말이라, 무엇을 물어도 그에 대한 이야기다. */
export function ownerNotes(query: string, previous?: string, k = 4, him = false): string {
  let found = retrieve(query, k);
  const missed = found.length > k + 1; // 겹친 것이 없어 핵심 묶음이 통째로 온 경우
  if (missed && previous && ABOUT_HIM.test(previous)) found = retrieve(`${query} ${previous}`, k);
  else if (missed && !ABOUT_HIM.test(query)) found = found.filter((c) => c.source === "profile");
  if (WHY_HE_LEFT.test(query) && ABOUT_HIM.test(query)) found = [...found, REASON];
  if (him || ABOUT_HIM.test(query) || (previous && ABOUT_HIM.test(previous))) found = [...found, ...corpus().filter((c) => CAREER[/[가-힣]/.test(query) ? "ko" : "en"].test(c.source) && !found.includes(c))];
  return found.map((c) => `- [${c.source}] ${c.text}`).join("\n");
}
