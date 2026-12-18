// Tests for the model choice in Jay Chat (2026-12-18): Claude, or an open model on a local server.
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/jay-chat-model.test.mts
//
// The open model must never reach the public site. Two locks, each tested here:
//   1. without both settings there is no second choice;
//   2. with the settings but on Cloud Run (K_SERVICE set) there is none either.
// In both cases the page draws no radio buttons and the server refuses `model: "jayi"` sent by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const { createElement } = React;

if (!(globalThis as { __noEnv?: boolean }).__noEnv) {
  throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");
}

// tsx compiles the component's JSX the classic way (tsconfig keeps "jsx": "preserve" for Next), which needs React in scope.
(globalThis as { React?: typeof React }).React = React;

const { openModel, chatModelChoices, pickChatModel } = await import("../lib/ai-provider.ts");
const { streamJayChat, acquire, OpenModelUnavailable } = await import("../lib/jay-chat.ts");
const { CAPS } = await import("../lib/jay-chat-spend.ts");
const { default: JayChatClient } = await import("../app/JayChatClient.tsx");

const SETTINGS = { OPEN_MODEL_ENDPOINT: "http://open-model.test/v1", OPEN_MODEL_NAME: "open-test" };
const ON_CLOUD_RUN = { ...SETTINGS, K_SERVICE: "rabbit" };

const radios = (models: ReturnType<typeof chatModelChoices>) =>
  (renderToStaticMarkup(createElement(JayChatClient, { models })).match(/type="radio"/g) ?? []).length;

test("no settings: one choice, no radio buttons, jayi refused", () => {
  const choices = chatModelChoices({});
  assert.deepEqual(choices.map((c) => c.id), ["claude"]);
  assert.equal(radios(choices), 0);
  assert.equal(pickChatModel("jayi", {}).ok, false);
});

test("only one of the two settings counts as none", () => {
  assert.equal(openModel({ OPEN_MODEL_ENDPOINT: SETTINGS.OPEN_MODEL_ENDPOINT }), null);
  assert.equal(openModel({ OPEN_MODEL_NAME: SETTINGS.OPEN_MODEL_NAME }), null);
  assert.equal(openModel({ ...SETTINGS, OPEN_MODEL_NAME: "  " }), null);
});

test("settings on Cloud Run: one choice, no radio buttons, jayi refused", () => {
  const choices = chatModelChoices(ON_CLOUD_RUN);
  assert.deepEqual(choices.map((c) => c.id), ["claude"]);
  assert.equal(radios(choices), 0);
  assert.equal(pickChatModel("jayi", ON_CLOUD_RUN).ok, false);
});

test("settings off Cloud Run: two choices, two radio buttons, Claude checked", () => {
  const choices = chatModelChoices(SETTINGS);
  assert.deepEqual(choices.map((c) => c.id), ["claude", "jayi"]);
  assert.equal(radios(choices), 2);
  const html = renderToStaticMarkup(createElement(JayChatClient, { models: choices }));
  assert.match(html, /<input[^>]*checked=""[^>]*value="claude"/);
  assert.doesNotMatch(html, /<input[^>]*checked=""[^>]*value="jayi"/);
  const picked = pickChatModel("jayi", SETTINGS);
  assert.ok(picked.ok && picked.id === "jayi");
  assert.equal(picked.provider.endpoint, "http://open-model.test/v1/chat/completions");
  assert.equal(picked.provider.key, undefined);
});

test("a full chat/completions address is kept as it is", () => {
  const full = "http://open-model.test/v1/chat/completions";
  assert.equal(openModel({ ...SETTINGS, OPEN_MODEL_ENDPOINT: full })?.endpoint, full);
});

test("model values: none and claude mean Claude, anything else is refused", () => {
  for (const env of [{}, SETTINGS, ON_CLOUD_RUN]) {
    assert.deepEqual(pickChatModel(undefined, env), { ok: true, id: "claude" });
    assert.deepEqual(pickChatModel("claude", env), { ok: true, id: "claude" });
    for (const bad of ["gpt", "JAYI", "", 1, {}, ["jayi"]]) assert.equal(pickChatModel(bad, env).ok, false, String(bad));
  }
});

// A stand-in for the local model server, in the OpenAI streaming format.
async function fakeServer(handler: http.RequestListener) {
  const server = http.createServer(handler);
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}/v1`, close: () => new Promise<void>((ok) => server.close(() => ok())) };
}

async function readAll(stream: ReadableStream<Uint8Array>) {
  return new TextDecoder().decode(Buffer.concat(await Array.fromAsync(stream as AsyncIterable<Uint8Array>)));
}

test("the open model streams text, gets no key and costs nothing", async () => {
  let seen: { auth?: string; body?: { model: string; messages: { role: string; content: string }[] } } = {};
  const srv = await fakeServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      seen = { auth: req.headers.authorization, body: JSON.parse(raw) };
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "안녕" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "하세요" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { total_tokens: 900_000 } })}\n\n`);
      res.end("data: [DONE]\n\n");
    });
  });
  try {
    const provider = openModel({ OPEN_MODEL_ENDPOINT: srv.base, OPEN_MODEL_NAME: "open-test" })!;
    const messages = [{ role: "user", content: "hi", label: "extra" }] as unknown as Parameters<typeof streamJayChat>[0];
    assert.equal(await readAll(await streamJayChat(messages, undefined, { provider })), "안녕하세요");
    assert.equal(seen.auth, undefined);
    assert.deepEqual(seen.body?.messages, [{ role: "user", content: "hi" }]); // only role and content go out
    // 900k tokens at the unknown-model price would be $9. Nothing was written, so the whole hour is still free.
    acquire(CAPS.hour).settle(0.000001);
  } finally {
    await srv.close();
  }
});

test("a busy open model says so instead of answering", async () => {
  const srv = await fakeServer((_req, res) => {
    res.writeHead(429, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "busy: two answers are running" }));
  });
  try {
    const provider = openModel({ OPEN_MODEL_ENDPOINT: srv.base, OPEN_MODEL_NAME: "open-test" })!;
    await assert.rejects(streamJayChat([{ role: "user", content: "hi" }], undefined, { provider }), (e: Error) => {
      assert.ok(e instanceof OpenModelUnavailable);
      assert.match(e.message, /HTTP 429 — busy/);
      return true;
    });
  } finally {
    await srv.close();
  }
});

test("an open model that is off is reported, not swapped for Claude", async () => {
  const srv = await fakeServer(() => {});
  const base = srv.base;
  await srv.close(); // nothing listens there now
  const provider = openModel({ OPEN_MODEL_ENDPOINT: base, OPEN_MODEL_NAME: "open-test" })!;
  await assert.rejects(streamJayChat([{ role: "user", content: "hi" }], undefined, { provider }), OpenModelUnavailable);
});

// ── The floating rabbit and the general mode (2026-12-18) ──────────────────────────────
const { pickChatMode, buildGeneralSystemMessage } = await import("../lib/jay-chat-general.ts");
const { default: JayiFloat } = await import("../app/JayiFloat.tsx");

test("mode values: none and about mean the résumé persona, general is general, anything else is refused", () => {
  assert.deepEqual(pickChatMode(undefined), { ok: true, mode: "about" });
  assert.deepEqual(pickChatMode(null), { ok: true, mode: "about" });
  assert.deepEqual(pickChatMode("about"), { ok: true, mode: "about" });
  assert.deepEqual(pickChatMode("general"), { ok: true, mode: "general" });
  for (const bad of ["GENERAL", "system", "", 1, {}, ["general"]]) assert.equal(pickChatMode(bad).ok, false, String(bad));
});

test("the general prompt is one fixed system message with no résumé in it", () => {
  const a = buildGeneralSystemMessage();
  assert.equal(a.role, "system");
  assert.deepEqual(buildGeneralSystemMessage(), a); // same text every time, so it caches
  assert.match(a.content, /language of the visitor's latest message/);
  assert.doesNotMatch(a.content, /\[resume|context below/i);
});

test("Jay Chat no longer draws the rabbit", () => {
  for (const models of [chatModelChoices({}), chatModelChoices(SETTINGS)]) {
    assert.doesNotMatch(renderToStaticMarkup(createElement(JayChatClient, { models })), /rabbit-/);
  }
});

test("the floating rabbit starts closed: a draggable rabbit over a pencil button, no chat box", () => {
  for (const models of [chatModelChoices({}), chatModelChoices(SETTINGS)]) {
    const html = renderToStaticMarkup(createElement(JayiFloat, { models }));
    assert.equal((html.match(/src="\/jayi\/rabbit-(front|look|blink)\.png"/g) ?? []).length, 3);
    assert.match(html, /position:fixed/);
    assert.match(html, /touch-action:none/); // dragging on a phone must not scroll the page
    assert.match(html, /aria-label="(대화 열기|Open the chat)"/); // the pencil: the only way to open it
    assert.doesNotMatch(html, /<input|<form|aria-live|open-test/); // no box, no model name until it is opened
  }
});
