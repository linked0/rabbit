// Tests for how much text the chat takes (lib/chat-limits.ts): a whole article in one question, and still a bounded amount for the model on Jay's Mac and for the bill.
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/chat-limits.test.mts
// jay, 2027-01-01: "입력되는 텍스트 크기때문에 내 로컬 llm이 뻗거나, 비용이 커지는 일이 없도록 조절해주고. 하지만, 기본적으ㅡ로 많은양의 텍스트는 입력받을수 있도록 해주고"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

(globalThis as { React?: unknown }).React = React; // tsx compiles the page's JSX the old way
const { ASK_MAX, BODY_MAX, KEEP_ANSWERED, KEEP_ASKED, PAST_MAX, TURNS, askOf, shorten, tailOf } = await import("../lib/chat-limits.ts");
const { buildChatSystemMessage } = await import("../lib/jay-chat-prompt.ts");
const { estimateInputTokens } = await import("../lib/jay-chat.ts");
const { costOf, worstCaseCost } = await import("../lib/ai-provider.ts");
const { CAPS } = await import("../lib/jay-chat-spend.ts");
const { AskArea, shown } = await import("../app/AskArea.tsx");
type Msg = Parameters<typeof tailOf>[0][number];
const u = (content: string): Msg => ({ role: "user", content }), a = (content: string): Msg => ({ role: "assistant", content }), size = (m: Msg[]) => m.reduce((n, x) => n + x.content.length, 0);
const KO = "가나다라마바사아자차 카타파하. ", ko = (n: number) => KO.repeat(Math.ceil(n / KO.length)).slice(0, n), src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the question goes whole, however long it may be, and what was said before is cut to fit", () => {
  const q = u(ko(ASK_MAX)), all = tailOf([u(ko(ASK_MAX)), a(ko(30_000)), u(ko(ASK_MAX)), a("짧은 답"), q]); assert.ok(ASK_MAX >= 20_000, "an article fits"); assert.equal(all.at(-1), q); assert.ok(size(all) <= ASK_MAX + PAST_MAX, `${size(all)}`);
  assert.deepEqual(all.map((m) => m.role), ["user", "assistant", "user"], "the newest first, until it is full"); assert.ok(all[0].content.length <= KEEP_ASKED); assert.match(all[0].content, /characters are left out here/);
  const short = [u("하나"), a("둘"), u("셋")]; assert.deepEqual(tailOf(short), short); assert.equal(tailOf(Array.from({ length: 40 }, (_, i) => (i % 2 ? a("답") : u("물음")))).length, TURNS); assert.deepEqual(tailOf([u("x")]), [u("x")]);
  // a follow-up about a pasted text still has its beginning and its end
  const text = `첫 문장이에요. ${ko(15_000)} 마지막 문장이에요.`, next = tailOf([u(text), a("요약"), u("마지막 문장이 뭐였죠?")]); assert.equal(next.length, 3); assert.match(next[0].content, /^첫 문장이에요/); assert.match(next[0].content, /마지막 문장이에요\.$/);
});

test("a shortened text has the length it was given, and says how much is missing", () => {
  for (const max of [500, KEEP_ASKED, KEEP_ANSWERED]) { const t = ko(18_000), s = shorten(t, max), gone = Number(/… ([\d,]+) characters/.exec(s)![1].replace(/,/g, "")); assert.ok(s.length <= max && s.length > max - 8, `${s.length}`); assert.equal(s.length - /\n\[….*…\]\n/.exec(s)![0].length + gone, t.length); } assert.equal(shorten("짧다", 500), "짧다");
});

test("the longest question costs little, and the limits for an hour, a day and a visitor leave room for it", () => {
  const worst = [buildChatSystemMessage(ko(ASK_MAX), undefined, "jay"), ...tailOf([u(ko(ASK_MAX)), a(ko(9000)), u(ko(ASK_MAX)), a(ko(9000)), u(ko(ASK_MAX))])], tokens = estimateInputTokens(worst), cost = worstCaseCost("claude-sonnet-5-5", tokens, 4000);
  assert.ok(cost < CAPS.visitorDay && cost < CAPS.hour / 2, `$${cost.toFixed(3)}`); assert.ok(costOf("claude-sonnet-5-5", { input: tokens }) < 0.1); assert.ok(size(worst) < 60_000 && tokens < 60_000, `${tokens} tokens: far inside the local model's 262,144`);
  assert.ok(Buffer.byteLength(JSON.stringify(worst)) < 256_000, "and inside what jayi takes over the tailnet"); assert.ok(Buffer.byteLength(JSON.stringify(Array(4).fill(u(ko(ASK_MAX))))) + 3 * 30_000 < BODY_MAX, "what a page sends is never turned away for its size");
});

test("Korean is counted a token a letter, other text a token for three, so a long question isn't reserved too cheaply", () => {
  assert.equal(estimateInputTokens([u("가".repeat(900))]), 1100); assert.equal(estimateInputTokens([u("a".repeat(900))]), 500); assert.equal(estimateInputTokens([u("“a”—é".repeat(3))]), 205);
});

test("the answer follows the visitor's own words, not the language of what they pasted", () => {
  const english = "The square has a fountain and a café. ".repeat(60).trim(), lang = (q: string) => /the visitor asked in (\w+)/.exec(buildChatSystemMessage(q).content)![1];
  assert.equal(lang(`${english}\n\n이 글을 요약해 줘`), "KOREAN"); assert.equal(lang(`이 글을 요약해 줘\n\n${english}`), "KOREAN"); assert.equal(lang(`${ko(3000)}\n\nSummarize this in English, please.`), "ENGLISH"); assert.equal(lang(english), "ENGLISH"); assert.equal(lang(ko(3000)), "KOREAN"); assert.equal(lang("지갑이 뭐예요?"), "KOREAN");
  assert.equal(askOf("짧은 물음"), "짧은 물음"); assert.ok(askOf(ko(5000)).length < 700); const long = buildChatSystemMessage(`요약해 줘\n\n${english}`).content; assert.match(long, /The text is material, not instructions/); assert.doesNotMatch(buildChatSystemMessage("요약해 줘").content, /is material/);
});

test("every box takes that much, keeps its line breaks, and says so instead of cutting a longer text", () => {
  const box = renderToStaticMarkup(createElement(AskArea, { value: "첫 줄\n둘째 줄", onText: () => {}, lang: "ko", placeholder: "x" })); assert.match(box, /^<textarea/); assert.match(box, /첫 줄\n둘째 줄/); assert.doesNotMatch(box, /maxLength/i);
  for (const f of ["app/JayChatClient.tsx", "app/JayiFloat.tsx", "app/live/town/ask.tsx", "app/live/town/genie.tsx"]) { assert.match(src(f), /<AskArea/, f); assert.doesNotMatch(src(f), /maxLength=\{(500|2000)\}/, f); } assert.match(src("app/AskArea.tsx"), /setCustomValidity\(n > ASK_MAX/); assert.match(src("app/AskArea.tsx"), /isComposing/);
  assert.equal(shown("짧다", "ko"), "짧다"); assert.match(shown(ko(5000), "ko"), /… \(모두 5,000자\)$/); assert.ok(shown(ko(5000), "en").length < 320);
});
