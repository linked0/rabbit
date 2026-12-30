// Tests for the Telegram alert when a visitor starts talking with Jay (jay, 2026-12-30: "홈에서 제이챗과 대화를 시작하거나 제이스퀘어에서 제이와 대화를 시작한 경우 텔레그램 메시지를 날려줘").
//   npx tsx --test scripts/chat-start-alert.test.mts
// Nothing is sent: fetch is replaced, and the token is made up.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import net from "node:net";
import { _resetChatStarts, notifyChatStart } from "../lib/visitor-notify.ts";

const MIN = 60_000, T0 = 1_800_000_000_000;
let status = 200, sent: { url: string; body: { chat_id: string; text: string; link_preview_options?: { is_disabled: boolean } } }[] = [], fail = false;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  if (fail) throw new Error("no network");
  sent.push({ url: String(url), body: JSON.parse(String(init.body)) });
  return new Response("{}", { status });
}) as typeof fetch;
beforeEach(() => { sent = []; fail = false; status = 200; _resetChatStarts(); Object.assign(process.env, { APP_MODE: "cloud", TELEGRAM_BOT_TOKEN: "made-up", TELEGRAM_CHAT_ID: "1" }); });
const ask = (place: "home" | "town", who: string, question = "안녕하세요", at = T0) => notifyChatStart({ place, who, question }, at);

test("each place says where the visitor is, with the question", async () => {
  await ask("home", "a", "What did you build?"); await ask("town", "a", "당신은 누구인가요?");
  assert.equal(sent.length, 2);
  assert.match(sent[0].body.text, /홈의 Jay Chat에서/); assert.match(sent[0].body.text, /What did you build\?/);
  assert.match(sent[1].body.text, /원더랜드에서 Jay와/); assert.match(sent[1].body.text, /당신은 누구인가요\?/);
});
test("only the public site sends it", async () => {
  delete process.env.APP_MODE; await ask("home", "a"); process.env.APP_MODE = "local"; await ask("home", "a");
  assert.equal(sent.length, 0);
});
test("one visitor is announced once in 30 minutes, another one at once", async () => {
  await ask("home", "a"); await ask("home", "a", "또 왔어요", T0 + 29 * MIN); assert.equal(sent.length, 1);
  await ask("home", "b", "hi", T0 + 29 * MIN); assert.equal(sent.length, 2);
  await ask("home", "a", "hi", T0 + 31 * MIN); assert.equal(sent.length, 3);
});
test("a script can't flood it: 20 an hour at most, and the last one says so", async () => {
  for (let i = 0; i < 60; i++) await ask("home", `v${i}`);
  assert.equal(sent.length, 20); assert.match(sent[19].body.text, /쉬어요/); assert.doesNotMatch(sent[18].body.text, /쉬어요/);
  await ask("home", "later", "hi", T0 + 61 * MIN); assert.equal(sent.length, 21);
});
test("a long question is cut, a link in it shows no preview, and the visitor's key isn't sent", async () => {
  await ask("home", "203.0.113.0/24", `https://example.com ${"가".repeat(900)}`);
  assert.ok(sent[0].body.text.length < 280, `${sent[0].body.text.length}`); assert.equal(sent[0].body.link_preview_options?.is_disabled, true);
  assert.doesNotMatch(JSON.stringify(sent[0].body), /203\.0\.113/);
});
test("a failure to send never reaches the chat", async () => { fail = true; const say = console.error; console.error = () => {}; try { await ask("home", "a"); } finally { console.error = say; } });
test("Telegram is far away: the first address gets two seconds, not Node's quarter of one, and a refusal is logged", async () => {
  assert.equal(net.getDefaultAutoSelectFamilyAttemptTimeout(), 2000);
  const say = console.error, logged: unknown[][] = []; console.error = (...a) => { logged.push(a); }; status = 400;
  try { await ask("home", "a"); } finally { console.error = say; }
  assert.deepEqual(logged, [["visitor-notify telegram answered", 400]]);
});
test("the chat asks for it only on the first question, never for the owner, and the page says it is the home chat", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), route = read("app/api/jay-chat/route.ts");
  assert.match(route, /place && !owner && messages\.filter\(\(m\) => m\.role === "user"\)\.length === 1/);
  assert.match(read("app/JayChatClient.tsx"), /from: "home"/); assert.doesNotMatch(read("app/JayiFloat.tsx"), /from: "home"/);
  assert.match(read("app/live/town/ask.tsx"), /api\/jay-chat\/started/); assert.match(read("middleware.ts"), /"\/api\/jay-chat\/started"/);
});
