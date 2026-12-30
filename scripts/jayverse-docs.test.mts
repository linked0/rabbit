// The Docs pages and what the chat takes from them (2026-12-20):
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/jayverse-docs.test.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { DOCS, SCENARIO_GROUPS, docHtml, docText } from "../lib/jayverse-docs";
import { jayverseContext, searchJayverse } from "../lib/jayverse-rag";
import { NOTES_MARK, buildChatSystemMessage } from "../lib/jay-chat-prompt";

const LANGS = ["en", "ko"] as const;
const prompt = (q: string, before?: string) => buildChatSystemMessage(q, before).content;

// ── The pages ─────────────────────────────────────────────────────────────────────────
test("every page is there in both languages, with each status filled in", () => {
  for (const { slug } of DOCS) for (const lang of LANGS) {
    const html = docHtml(slug, lang), text = docText(slug, lang);
    assert.ok(text.length > 300, `${slug} ${lang}`);
    for (const x of [html, text]) assert.doesNotMatch(x, /\{\{|\}\}|undefined/, `${slug} ${lang}`);
    assert.equal(/[가-힣]{2}/.test(text.replace(/원화|[가-힣]+\)/g, "")), lang === "ko", `${slug} ${lang} is in its own language`);
  }
});

test("both languages of a page have the same sections", () => {
  const headings = (slug: (typeof DOCS)[number]["slug"], lang: "en" | "ko") => [...docHtml(slug, lang).matchAll(/<h([23])/g)].map((m) => m[1]).join("");
  for (const { slug } of DOCS) assert.equal(headings(slug, "en"), headings(slug, "ko"), slug);
});

test("nothing about the owner's computer or the cloud account is in the pages, the profile or the prompt", () => {
  const files = ["content/docs", "content/profile"].flatMap((d) => fs.readdirSync(d).map((f) => `${d}/${f}`));
  const all = [...files.map((f) => [f, fs.readFileSync(f, "utf8")]), ["prompt", prompt("What is jayi?")]];
  for (const [name, text] of all) assert.doesNotMatch(text, /\/Users\/|\b100\.\d+\.\d+\.\d+|:430[01]\b|tailscale|tailnet|JAYI_|_KEY\b|doubletree|\.env\b/i, name);
});

test("scenarios: only the demos are called runnable, and each has steps", () => {
  const n = (kind: string) => SCENARIO_GROUPS.filter((g) => g.kind === kind).flatMap((g) => g.scenarios).length;
  assert.equal(n("demo"), 39); // 데모 다섯의 31개에 JBacked 의 8개 (2026-12-22)
  assert.ok(n("design") > 0);
  for (const g of SCENARIO_GROUPS) for (const s of g.scenarios) assert.ok(s.steps.length > 0, s.id);
});

// ── What a question finds ─────────────────────────────────────────────────────────────
const FINDS: [string, RegExp][] = [
  ["What is Jayverse?", /Jayverse/], ["Jayverse가 뭐예요?", /Jayverse/],
  ["What is Verex?", /Verex/], ["What can I do with the Jayverse Wallet?", /wallet/i], ["지갑으로 뭘 할 수 있어요?", /지갑/],
  ["Is jUSD real money?", /jUSD/], ["jKRW는 진짜 원화로 바꿀 수 있나요?", /jKRW/], ["What is JYVE?", /JYVE/],
  ["Which blockchains does Jayverse run on?", /chain/i], ["Is JYSE a real stock exchange?", /JYSE/], ["Which parts are only plans?", /plan/i],
  ["가짜인 부분은 뭐예요?", /가짜|지어낸|진짜/], ["What is jayi?", /jayi/], ["What happens if the bridge relay stops halfway?", /relay|bridge/i],
  ["Hook Trap에서는 뭘 보여 주나요?", /Hook/],
  ["What is Chainlink CRE?", /CRE/], ["CRE는 어떻게 써요?", /CRE/], ["What is harness engineering?", /harness/i], ["하네스 엔지니어링이 뭐예요?", /하네스/],
  ["What is Wonderland?", /3D square/], ["원더랜드는 어떤 곳인가요?", /3D 광장/], ["Is there a game here?", /3D square/], ["게임도 있나요?", /3D 광장/],
  ["What is the Agora?", /round table/], ["아고라에서는 뭘 하나요?", /둘러앉는/],
];
test("a question about Jayverse gets the part that answers it", () => {
  for (const [q, want] of FINDS) {
    const top = searchJayverse(q).slice(0, 4).map((h) => `${h.title} ${h.text}`).join("\n");
    assert.match(top, want, q);
    assert.ok(jayverseContext(q), q);
    assert.ok(jayverseContext(q)!.length <= 5_500, q); // a small model reads every character of this
  }
});

test("what is made up: the notes name the money and the companies, in both languages", () => {
  assert.match(jayverseContext("가짜인 부분은 뭐예요?")!, /돈은 가짜입니다[\s\S]*기관도 가짜입니다/);
  assert.match(jayverseContext("Which parts of Jayverse are made up?")!, /JYSE/);
});

test("an everyday question gets no Jayverse notes", () => {
  for (const q of ["When was the French Revolution?", "프랑스 혁명은 언제 일어났나요?", "How do I boil an egg?", "김치찌개 끓이는 법 알려줘", "Tell me a joke", "오늘 날씨 어때?", "How tall is Mount Everest?"]) {
    assert.equal(jayverseContext(q), null, q);
  }
});

test("a follow-up keeps the subject, a new subject drops it", () => {
  assert.match(jayverseContext("Is it real money?", "What is Verex?") ?? "", /Verex/);
  assert.match(jayverseContext("그건 진짜 돈이에요?", "jKRW가 뭐예요?") ?? "", /jKRW/);
  assert.equal(jayverseContext("When was the French Revolution?", "What is Verex?"), null);
});

// ── One prompt ────────────────────────────────────────────────────────────────────────
test("the rules are the same characters for every question, so they can be cached", () => {
  const rules = (q: string, before?: string) => prompt(q, before).split(NOTES_MARK)[0];
  const first = rules("What is Jayverse?");
  assert.ok(first.length > 1_500);
  for (const [q, b] of [["이현재는 누구인가요?"], ["When was the French Revolution?"], ["why?", "What is Verex?"]]) assert.equal(rules(q, b), first, q);
});

test("the answer's language follows the question", () => {
  assert.match(prompt("What is Verex?"), /entire answer in ENGLISH/);
  assert.match(prompt("Verex가 뭐예요?"), /entire answer in KOREAN/);
});

// ── His last job (2026-12-20) ─────────────────────────────────────────────────────────
test("where he works now: the notes say the Sapiens AI job ended in March 2026", () => {
  for (const q of ["Where does he work now?", "What is his current job?", "지금은 어디서 일하나요?", "현재 직장이 어디예요?", "Tell me about his time at Sapiens AI", "경력을 요약해 주세요"]) {
    assert.match(prompt(q), /March 2026|2026\.03|2026년 3월/, q);
  }
  for (const f of fs.readdirSync("content/profile")) assert.doesNotMatch(fs.readFileSync(`content/profile/${f}`, "utf8"), /Sapiens[^\n]*(present|현재까지|~ 현재)|currently works at Sapiens/i, f);
});

test("a Korean question about his career gets the Korean summary, whole", () => {
  for (const q of ["주요 경력을 요약해주세요", "경력을 요약해 주세요"]) {
    const p = prompt(q);
    for (const x of ["1997년부터 일해 온 개발자", "2025년 7월~2026년 3월, 사피엔스 AI", "Jayverse를 직접 만들고 있습니다"]) assert.ok(p.includes(x), `${q}: ${x}`);
  }
  assert.match(prompt("사피엔스 AI에서 무슨 일을 했나요?"), /토크노믹스(와 |·)베스팅/);
  assert.match(prompt("Summarize his career."), /How to answer "Summarize his career"/);
});

test("why he left is given to the model only when that is the question", () => {
  const why = /unpaid wages/;
  for (const q of ["Why did he leave Sapiens AI?", "Why did he quit his last job?", "왜 그만두었나요?", "사피엔스 AI를 왜 그만뒀어요?", "퇴사 이유가 뭐예요?", "왜 나왔어요?", "왜 그만두셨어요?"]) assert.match(prompt(q), why, q);
  for (const q of ["What are his strengths?", "What is Jayverse?", "When was the French Revolution?", "How can I contact him?", "학력이 어떻게 되나요?", "Where does he work now?", "지금은 어디서 일하나요?", "Tell me about his time at Sapiens AI", "What did he do at Sapiens AI?", "경력을 요약해 주세요", "Why did Britain leave the EU?"]) assert.doesNotMatch(prompt(q), why, q);
  // content/ and docs/ become web pages, so the reason must not be written there
  for (const f of fs.readdirSync("content/profile")) assert.doesNotMatch(fs.readFileSync(`content/profile/${f}`, "utf8"), /unpaid wages|임금\s?체불/, f);
});
