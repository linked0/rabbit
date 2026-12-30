// Tests for the Agora's advisors (2026-12-30; Agent Office before that): whose model speaks for whom, OpenAI and the local model jayi, what a click plays, and the first topics.
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/office-model.test.mts
//
// No model is called here: a fake fetch stands in for OpenAI and for the jayi server. That jayi stays local is in scripts/jayi-cloud.test.mts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import type { Vendor } from "../lib/office/spec";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) {
  throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");
}

const { ALICE, DEFAULT_AGENTS, OFFICE_MODELS, isOfficeModel, isOpenAiModel, langOf, modelLabel, modelOf, nextBy, parseAgentLines, vendorOf } = await import("../lib/office/spec.ts");
const { JSON_RULE, askLocal, parseOpinion } = await import("../lib/office/local-model.ts");
const { askOpenAi } = await import("../lib/office/openai.ts");
const { userPrompt } = await import("../lib/office/engine.ts");
const { SEEDS } = await import("../lib/office/seed.ts");

const provider = { endpoint: "http://127.0.0.1:4300/v1/chat/completions", model: "qwen-test", key: undefined, host: "127.0.0.1:4300" };
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const by = (v?: Vendor) => ({ by: v });
test("each advisor speaks through the model of the company in its name, all of the same class", () => {
  assert.deepEqual(DEFAULT_AGENTS.map((a) => a.by), ["claude", "openai", "qwen"]);
  for (const a of DEFAULT_AGENTS) { assert.equal(vendorOf(a.name), a.by, a.name); assert.equal(vendorOf(a.nameKo), a.by, a.nameKo); }
  assert.equal(ALICE.by, "claude");
  for (const m of OFFICE_MODELS) {
    assert.equal(modelOf(by("claude"), m.id), m.id); assert.equal(modelOf(by(), m.id), m.id); // nobody's company: the topic's own model
    assert.equal(modelOf(by("openai"), m.id), m.openai); assert.ok(isOpenAiModel(m.openai) && !isOfficeModel(m.openai), m.openai);
    assert.equal(modelOf(by("qwen"), m.id), null); // jayi, whatever the class
  }
  assert.equal(modelOf(by("openai"), "claude-something-old"), OFFICE_MODELS[0].openai); // a topic from before keeps working, on the cheapest
});

test("model names read as names", () => {
  assert.deepEqual(["claude-haiku-5-5", "gpt-6-luna", "gpt-6.3-astra", "qwen3.8:27b", "jayi"].map(modelLabel), ["Claude Haiku 5.5", "GPT-6 Luna", "GPT-6.3 Astra", "Qwen3.8 27B", "jayi"]);
});

test("a hand-written advisor gets a company from its name, and Gemini is refused while there is no key", () => {
  const r = parseAgentLines("Claude Lawyer: reads the contract\nGPT Engineer: builds it\nThe Neighbour: lives next door");
  assert.ok("agents" in r); assert.deepEqual(r.agents.map((a) => a.by), ["claude", "openai", undefined]);
  for (const bad of ["Gemini Critic: x\nClaude A: y", "Alice: x\nClaude A: y", "Jay: x\nClaude A: y", "Only One: x"]) assert.ok("error" in parseAgentLines(bad), bad);
});

test("a click plays that person's next line, going round, and says so when there is none", () => {
  const talk = ["coordinator", "optimist", "alice", "coordinator", "pessimist"].map((agent) => ({ agent }));
  assert.equal(nextBy(talk, -1, "coordinator"), 0); // nobody clicked yet
  assert.equal(nextBy(talk, 0, "coordinator"), 3);
  assert.equal(nextBy(talk, 3, "coordinator"), 0); // round again
  assert.equal(nextBy(talk, 2, "alice"), 2); // the only one they have
  assert.equal(nextBy(talk, 0, "jay"), -1); assert.equal(nextBy([], -1, "alice"), -1);
});

test("parseOpinion reads the JSON object, with or without fences and extra words", () => {
  assert.deepEqual(parseOpinion('{"text":"Start small.","ko":"작게 시작해요."}'), { text: "Start small.", ko: "작게 시작해요." });
  assert.deepEqual(parseOpinion('```json\n{"text": " A ", "ko": " 가 "}\n```'), { text: "A", ko: "가" });
  assert.deepEqual(parseOpinion('Sure. {"text":"B","ko":"나"} Hope that helps.'), { text: "B", ko: "나" });
  assert.deepEqual(parseOpinion('{"text":"Only English"}'), { text: "Only English", ko: null });
  assert.equal(parseOpinion("no json here"), null);
  assert.equal(parseOpinion('{"text": ""}'), null);
  assert.equal(parseOpinion('{"ko":"한국어만"}'), null);
  assert.equal(parseOpinion('{"text": 5, "ko": "오"}'), null);
  assert.equal(parseOpinion('{"text": "cut off'), null);
});

/** A stand-in for the jayi server: answers in order, and keeps every request body. */
function fakeJayi(answers: Array<string | number>) {
  const bodies: Array<{ model: string; stream: boolean; messages: { role: string; content: string }[] }> = [];
  const doFetch = async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    const a = answers.shift();
    if (typeof a === "number") return new Response("down", { status: a });
    return Response.json({ choices: [{ message: { content: a ?? "" } }] });
  };
  return { bodies, doFetch };
}

test("askLocal: one call when the answer is right, with the JSON rule and no stream", async () => {
  const f = fakeJayi(['{"text":"Pilot it on Swap first.","ko":"먼저 Swap 에서 시험해요."}']);
  const op = await askLocal(provider, "SYSTEM", "USER", f.doFetch);
  assert.deepEqual(op, { text: "Pilot it on Swap first.", ko: "먼저 Swap 에서 시험해요." });
  assert.equal(f.bodies.length, 1);
  assert.equal(f.bodies[0].model, "qwen-test");
  assert.equal(f.bodies[0].stream, false);
  assert.equal(f.bodies[0].messages[0].content, "SYSTEM" + JSON_RULE);
  assert.equal(f.bodies[0].messages[1].content, "USER");
});

test("askLocal: asks once more when the form is wrong, or when the Korean line has Hanja", async () => {
  const bad = fakeJayi(["I think we should start small.", '{"text":"Start small.","ko":"작게 시작해요."}']);
  assert.equal((await askLocal(provider, "S", "U", bad.doFetch)).text, "Start small.");
  assert.equal(bad.bodies.length, 2);
  assert.match(bad.bodies[1].messages.at(-1)!.content, /not the JSON object/);

  const hanja = fakeJayi(['{"text":"Care.","ko":"博爱가 필요해요."}', '{"text":"Care.","ko":"배려가 필요해요."}']);
  assert.equal((await askLocal(provider, "S", "U", hanja.doFetch)).ko, "배려가 필요해요.");
  assert.match(hanja.bodies[1].messages.at(-1)!.content, /Hangul only/);
});

test("askLocal: fails loudly after two wrong answers, or on an HTTP error, so the page can offer Claude", async () => {
  await assert.rejects(askLocal(provider, "S", "U", fakeJayi(["nope", "still nope"]).doFetch), /local model/);
  await assert.rejects(askLocal(provider, "S", "U", fakeJayi([503]).doFetch), /local model answered HTTP 503/);
  await assert.rejects(askLocal(provider, "S", "x".repeat(60_001), fakeJayi([]).doFetch), /too long for the local model/);
});

/** A stand-in for OpenAI: one answer, and what it was sent. */
function fakeOpenAi(status: number, body: object) {
  const sent: { url: string; headers: Record<string, string>; body: Record<string, any> }[] = [];
  return { sent, doFetch: async (url: string, init: RequestInit) => { sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }); return Response.json(body, { status }); } };
}
const said = (content: object[]) => ({ status: "completed", output: [{ type: "reasoning" }, { type: "message", content }], usage: { input_tokens: 1000, output_tokens: 90, input_tokens_details: { cached_tokens: 300 } } });
const ASK = { model: "gpt-6-luna", effort: "low" as const, system: "SYSTEM", user: "USER", maxOut: 2000 };

test("askOpenAi: a strict form, nothing kept at OpenAI, and the tokens it used", async () => {
  const f = fakeOpenAi(200, said([{ type: "output_text", text: '{"text":"Go.","ko":"가요."}' }]));
  assert.deepEqual(await askOpenAi("KEY", ASK, f.doFetch), { op: { text: "Go.", ko: "가요." }, usage: { input: 700, cacheRead: 300, cacheWrite: 0, output: 90 } });
  const { url, headers, body } = f.sent[0];
  assert.equal(url, "https://api.openai.com/v1/responses"); assert.equal(headers.authorization, "Bearer KEY");
  assert.equal(body.store, false); assert.equal(body.text.format.strict, true); assert.equal(body.max_output_tokens, 2000); assert.equal(body.reasoning.effort, "none");
  assert.doesNotMatch(JSON.stringify(body), /KEY/);
  const sol = fakeOpenAi(200, said([{ type: "output_text", text: '{"text":"A","ko":"가"}' }])); await askOpenAi("KEY", { ...ASK, model: "gpt-6.2-sol" }, sol.doFetch);
  assert.equal(sol.sent[0].body.reasoning.effort, "low"); // it refuses "none"
});

test("askOpenAi: a refusal is no opinion, a cut-off answer and an HTTP error are thrown, and a 401 never repeats what the server said about the key", async () => {
  assert.equal((await askOpenAi("KEY", ASK, fakeOpenAi(200, said([{ type: "refusal", refusal: "no" }])).doFetch)).op, null);
  await assert.rejects(askOpenAi("KEY", ASK, fakeOpenAi(200, { status: "incomplete", incomplete_details: { reason: "max_output_tokens" } }).doFetch), /cut off \(max_output_tokens\)/);
  await assert.rejects(askOpenAi("KEY", ASK, fakeOpenAi(429, { error: { message: "slow down" } }).doFetch), /HTTP 429: slow down/);
  await assert.rejects(askOpenAi("KEY", ASK, fakeOpenAi(401, { error: { message: "Incorrect API key provided: sk-ab***yz" } }).doFetch), (e: Error) => e.message === "OpenAI answered HTTP 401");
});

test("what is asked of the local model fits its 2,000-character last message, however long the talk is", () => {
  const history = Array.from({ length: 12 }, (_, i) => ({ seq: i, agent: i % 2 ? "jay" : "pessimist", text: "word ".repeat(1500), ko: null, en: null, model: null, effort: null, at: "" }));
  const claim = { id: 1, title: "t".repeat(200), note: SEEDS[0].note, agents: DEFAULT_AGENTS, model: "claude-haiku-5-5", effort: "low" as const, n: 40 };
  for (const a of [...DEFAULT_AGENTS, ALICE]) for (const last of [history, history.slice(0, -1), []]) {
    const { talk, ask } = userPrompt(claim, a, last, ["earlier ".repeat(500)]);
    assert.ok(ask.length < 2000, `${a.key}: ${ask.length}`); assert.match(ask, new RegExp(`by ${a.name}\\.$`)); assert.match(talk, /^Topic: "t+"/);
  }
});

test("the first three topics: real lines by all four, in both languages, short enough for the bubble", () => {
  assert.equal(SEEDS.length, 3);
  for (const s of SEEDS) {
    assert.equal(langOf(s.title), "en"); assert.equal(langOf(s.titleKo), "ko"); assert.ok(s.note.ko && s.note.en, s.title);
    for (const k of [...DEFAULT_AGENTS, ALICE]) assert.ok(s.lines.some((l) => l.agent === k.key), `${k.key} says something on "${s.title}"`);
    for (const l of s.lines) { assert.equal(langOf(l.text), "en"); assert.equal(langOf(l.ko ?? ""), "ko"); assert.ok(l.text.length < 600 && l.ko!.length < 360, l.text); assert.ok(modelLabel(l.model!) !== l.model, `${l.model}`); }
  }
});

test("the Agora lives at /agora, both old addresses lead there, and it is not in the menus", () => {
  assert.doesNotMatch(src("app/Nav.tsx"), /href: "\/(office|agora)"/);
  assert.match(src("app/Nav.tsx"), /\{ href: "\/live\/agent", ko: "에이전트", en: "Agent", role: /);
  assert.match(src("app/Nav.tsx"), /href: "\/live\/town", ko: "원더랜드", en: "Wonderland"/);
  assert.match(src("app/live/town/TownScene.tsx"), /<Link href="\/agora"/); // the way in
  for (const p of ["app/office/page.tsx", "app/live/office/page.tsx"]) assert.match(src(p), /permanentRedirect\("\/agora"\)/);
  assert.equal(existsSync(new URL("../app/office/OfficeClient.tsx", import.meta.url)), false);
  for (const p of ["/agora", "/office", "/api/office"]) assert.ok(src("middleware.ts").includes(`\n  "${p}",`), p);
});

test("a new line costs money, so only the owner can ask for one: every POST is checked before anything is made", () => {
  const post = src("app/api/office/route.ts").split("export async function POST")[1];
  assert.ok(post.search(/isListedOwner/) > 0 && post.search(/isListedOwner/) < post.search(/generate\(|createTopic\(|addLine\(|translate\(|setTopicModel\(/));
});
