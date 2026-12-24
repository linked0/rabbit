// Tests for Agent Office's model choice with the local model jayi, and its move to the top menu (2026-12-18).
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/office-model.test.mts
//
// jayi must never be callable on the public site: the server accepts it only where localOpenModel() exists (both settings, and
// not on Cloud Run). Its answers are checked here without a model: a fake fetch stands in for the jayi server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) {
  throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");
}

const { LOCAL_MODEL_ID, isLocalModel, isOfficeModel, modelLabel } = await import("../lib/office/spec.ts");
const { JSON_RULE, askLocal, parseOpinion, pickOfficeModel } = await import("../lib/office/local-model.ts");

const LOCAL_ENV = { OPEN_MODEL_ENDPOINT: "http://127.0.0.1:4300/v1", OPEN_MODEL_NAME: "qwen-test" };
const provider = { endpoint: "http://127.0.0.1:4300/v1/chat/completions", model: "qwen-test", key: undefined, host: "127.0.0.1:4300" };
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("jayi is its own id: not in the Claude list, labelled as itself", () => {
  assert.equal(LOCAL_MODEL_ID, "jayi");
  assert.equal(isLocalModel("jayi"), true);
  assert.equal(isOfficeModel("jayi"), false); // so no effort is sent and no Claude price is reserved
  assert.equal(modelLabel("jayi"), "jayi");
  assert.equal(modelLabel("claude-haiku-5-5"), "Claude Haiku 5.5");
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

test("pickOfficeModel: Claude ids always, jayi only where the local model exists", () => {
  assert.deepEqual(pickOfficeModel(undefined, {}), { ok: true, model: null });
  assert.deepEqual(pickOfficeModel("claude-opus-5-5", {}), { ok: true, model: "claude-opus-5-5" });
  assert.deepEqual(pickOfficeModel("jayi", LOCAL_ENV), { ok: true, model: "jayi" });
  assert.equal(pickOfficeModel("jayi", {}).ok, false); // no settings
  assert.equal(pickOfficeModel("jayi", { ...LOCAL_ENV, K_SERVICE: "rabbit" }).ok, false); // Cloud Run
  assert.equal(pickOfficeModel("gpt-4o", LOCAL_ENV).ok, false);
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

test("Agent Office lives at /office, its tab gave way to Agent, and it is not in the Jayverse rail (2026-12-24)", () => {
  assert.doesNotMatch(src("app/Nav.tsx"), /href: "\/office"/);
  assert.match(src("app/Nav.tsx"), /\{ href: "\/live\/agent", ko: "에이전트", en: "Agent", role: /);
  assert.match(src("app/live/town/places.ts"), /key: "office",[^\n]*href: "\/office"/); // the way in that is left
  assert.doesNotMatch(src("app/live/layout.tsx"), /\/live\/office|OFFICE/);
  assert.match(src("app/live/office/page.tsx"), /permanentRedirect\("\/office"\)/);
  assert.equal(existsSync(new URL("../app/live/office/OfficeClient.tsx", import.meta.url)), false);
  assert.match(src("middleware.ts"), /^\s*"\/office",/m);
  assert.match(src("app/office/page.tsx"), /localModel=\{localOpenModel\(\)\?\.model \?\? null\}/);
});
