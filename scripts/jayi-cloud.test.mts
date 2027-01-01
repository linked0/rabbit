// Tests for jayi on the deployed site (2026-12-19, alice plan-rabbit-cloud-chat-via-local-llm S3/S4):
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/jayi-cloud.test.mts
//
// S3: on Cloud Run the open model opens only with all three of OPEN_MODEL_REMOTE=1, a key and a loopback proxy, and then
//     every request to jayi carries the key and goes through the proxy. Locally nothing changes.
// S4: "auto" answers with jayi when it is healthy, free and quick, and otherwise says why and leaves it to Claude.
// The Agora's Qwen goes the same way (2027-01-01), for everybody, within the same numbers a day.
// No DB here: the ChatSpend ledger falls back to memory, which is what these counts and caps run on.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) {
  throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");
}

const { openModel, chatModelChoices, pickChatModel } = await import("../lib/ai-provider.ts");
const { streamJayChat } = await import("../lib/jay-chat.ts");
const { tryJayi, autoJayi, jayiInstead, takeSeat, dailyCounts, whoKey, autoSettings, _resetAuto } = await import("../lib/jayi-auto.ts");
const { kstDay, _memoryStore } = await import("../lib/jay-chat-spend.ts");
const { answeredLabel } = await import("../app/JayChatClient.tsx");
const { JayiAway, JayiBusy, askLocal } = await import("../lib/office/local-model.ts");
const { reachable } = await import("../lib/office/engine.ts");
const { DEFAULT_AGENTS } = await import("../lib/office/spec.ts");

const KEY = "k".repeat(40);
const LOCAL = { OPEN_MODEL_ENDPOINT: "http://127.0.0.1:4300/v1", OPEN_MODEL_NAME: "qwen-test" };
const CLOUD = { ...LOCAL, OPEN_MODEL_ENDPOINT: "http://100.100.100.100:4301/v1", K_SERVICE: "rabbit" };
const CLOUD_ON = { ...CLOUD, OPEN_MODEL_REMOTE: "1", JAYI_REMOTE_KEY: KEY, OPEN_MODEL_PROXY: "http://localhost:1055" };

beforeEach(() => {
  _resetAuto();
  _memoryStore.clear();
});

// ── S3: the switch ─────────────────────────────────────────────────────────────────────
test("locally nothing changes: no key, no proxy, both choices, jayi accepted", () => {
  const p = openModel(LOCAL)!;
  assert.equal(p.key, undefined);
  assert.equal(p.proxy, undefined);
  assert.deepEqual(chatModelChoices(LOCAL).map((c) => c.id), ["claude", "jayi"]);
  assert.equal(pickChatModel("jayi", LOCAL).ok, true);
  assert.equal(pickChatModel("auto", LOCAL).ok, true); // so auto can be tried on :3100 too
});

test("on Cloud Run it stays shut unless the switch, a long enough key and a loopback proxy are all there", () => {
  assert.equal(openModel(CLOUD), null);
  for (const missing of ["OPEN_MODEL_REMOTE", "JAYI_REMOTE_KEY", "OPEN_MODEL_PROXY"] as const) {
    assert.equal(openModel({ ...CLOUD_ON, [missing]: undefined }), null, missing);
  }
  assert.equal(openModel({ ...CLOUD_ON, OPEN_MODEL_REMOTE: "true" }), null);
  assert.equal(openModel({ ...CLOUD_ON, JAYI_REMOTE_KEY: "short" }), null);
  for (const proxy of ["http://proxy.example.com:1055", "https://localhost:1055", "socks5://localhost:1055", "not a url"]) {
    assert.equal(openModel({ ...CLOUD_ON, OPEN_MODEL_PROXY: proxy }), null, proxy); // the key must never travel elsewhere
  }
  const p = openModel(CLOUD_ON)!;
  assert.equal(p.key, KEY);
  assert.equal(p.proxy, "http://localhost:1055");
  assert.equal(p.endpoint, "http://100.100.100.100:4301/v1/chat/completions");
});


test("cloud choices: auto and Claude for those allowed (D2), Claude alone for the rest; jayi by hand is refused", () => {
  assert.deepEqual(chatModelChoices(CLOUD_ON, { signedIn: true }).map((c) => c.id), ["claude", "auto"]);
  assert.deepEqual(chatModelChoices(CLOUD_ON, { signedIn: false }).map((c) => c.id), ["claude"]);
  assert.deepEqual(chatModelChoices({ ...CLOUD_ON, JAYI_FOR: "everyone" }).map((c) => c.id), ["claude", "auto"]);
  assert.deepEqual(chatModelChoices(CLOUD, { signedIn: true }).map((c) => c.id), ["claude"]); // switch off
  assert.equal(chatModelChoices(CLOUD_ON, { signedIn: true })[1].jayiLabel, "jayi (qwen-test)");
  assert.equal(pickChatModel("jayi", CLOUD_ON).ok, false);
  assert.equal(pickChatModel("auto", CLOUD_ON).ok, true);
  assert.equal(pickChatModel("auto", CLOUD).ok, false);
});

// ── A stand-in for jayi's remote listener, and for tailscaled's HTTP proxy ───────────────
type Jayi = { healthy?: boolean; status?: number; delayFirstMs?: number; words?: string[]; line?: string; seen: { auth?: string; path?: string }[]; closedEarly: number };

async function fakeJayi(opts: Omit<Jayi, "seen" | "closedEarly">) {
  const state: Jayi = { ...opts, seen: [], closedEarly: 0 };
  const server = http.createServer((req, res) => {
    state.seen.push({ auth: req.headers.authorization, path: req.url });
    if (req.headers.authorization !== `Bearer ${KEY}`) return res.writeHead(401).end();
    if (req.url === "/health") return res.writeHead(state.healthy === false ? 503 : 200, { "Content-Type": "application/json" }).end("{}");
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", async () => {
      if (state.status && state.status !== 200) return res.writeHead(state.status, { "Content-Type": "application/json" }).end(JSON.stringify({ error: { message: "busy" } }));
      if (!JSON.parse(raw).stream) return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ choices: [{ message: { content: state.line ?? "" } }] }));
      res.on("close", () => { if (!res.writableFinished) state.closedEarly++; });
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      if (state.delayFirstMs) await new Promise((r) => setTimeout(r, state.delayFirstMs));
      for (const w of state.words ?? ["안녕", "하세요"]) {
        if (res.destroyed) return;
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`);
      }
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return { state, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, close: () => { server.closeAllConnections(); server.close(); } };
}

/** Like tailscaled's proxy: only absolute-form requests, which it passes on. Remembers what it was asked. */
async function fakeProxy() {
  const asked: string[] = [];
  const server = http.createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    if (!/^http:\/\//.test(req.url ?? "")) return res.writeHead(400).end("bogus RequestURI; must be absolute URL or CONNECT");
    const target = new URL(req.url!);
    const up = http.request({ host: target.hostname, port: target.port, path: target.pathname, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode!, r.headers);
      r.pipe(res);
    });
    up.on("error", () => res.writeHead(502).end());
    res.on("close", () => up.destroy());
    req.pipe(up);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return { asked, url: `http://localhost:${(server.address() as AddressInfo).port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

const readAll = async (s: ReadableStream<Uint8Array>) => new TextDecoder().decode(Buffer.concat(await Array.fromAsync(s as AsyncIterable<Uint8Array>)));
const cloudProvider = (base: string, proxy: string) => openModel({ ...CLOUD_ON, OPEN_MODEL_ENDPOINT: base, OPEN_MODEL_PROXY: proxy })!;
const Q = [{ role: "user" as const, content: "hi" }];

test("in the cloud every jayi request carries the key and goes through the proxy", async () => {
  const jayi = await fakeJayi({});
  const proxy = await fakeProxy();
  try {
    const p = cloudProvider(jayi.base, proxy.url);
    assert.equal(await readAll(await streamJayChat(Q, undefined, { provider: p })), "안녕하세요");
    assert.deepEqual(proxy.asked, [`POST ${jayi.base}/chat/completions`]);
    assert.equal(jayi.state.seen[0].auth, `Bearer ${KEY}`);
  } finally {
    jayi.close();
    proxy.close();
  }
});

// ── The Agora's Qwen on the public site (jay, 2027-01-01) ──────────────────────────────
const LINE = '{"text":"Start with one task.","ko":"일 하나부터 시작해요."}';

test("the Agora's Qwen on the site: its line is asked of jayi with the key, through the proxy", async () => {
  const jayi = await fakeJayi({ line: LINE }), proxy = await fakeProxy();
  try {
    assert.equal((await askLocal(cloudProvider(jayi.base, proxy.url), "S", "U")).ko, "일 하나부터 시작해요.");
    assert.deepEqual(proxy.asked, [`POST ${jayi.base}/chat/completions`]);
    assert.equal(jayi.state.seen[0].auth, `Bearer ${KEY}`);
  } finally { jayi.close(); proxy.close(); }
  const here = await fakeJayi({ line: LINE }); // on this Mac there is no key and no proxy
  try { await assert.rejects(askLocal(openModel({ ...LOCAL, OPEN_MODEL_ENDPOINT: here.base })!, "S", "U"), /HTTP 401/); assert.equal(here.state.seen[0].auth, undefined); } finally { here.close(); }
});

test("the Agora's Qwen: a Mac that is off is an empty chair, one that is writing is busy, and anything else is a fault", async () => {
  const off = await fakeJayi({ line: LINE }), busy = await fakeJayi({ status: 429 }), odd = await fakeJayi({ status: 400 }), proxy = await fakeProxy();
  off.close();
  try {
    await assert.rejects(askLocal(cloudProvider(off.base, proxy.url), "S", "U"), JayiAway); // the proxy is up, and the Mac behind it isn't
    await assert.rejects(askLocal(openModel({ ...LOCAL, OPEN_MODEL_ENDPOINT: off.base })!, "S", "U"), JayiAway);
    await assert.rejects(askLocal(cloudProvider(busy.base, proxy.url), "S", "U"), JayiBusy);
    await assert.rejects(askLocal(cloudProvider(odd.base, proxy.url), "S", "U"), (e) => !(e instanceof JayiAway) && !(e instanceof JayiBusy));
  } finally { busy.close(); odd.close(); proxy.close(); }
  await assert.rejects(askLocal(cloudProvider(off.base, proxy.url), "S", "U"), JayiAway); // no proxy either
});

test("the Agora's Qwen can be asked on the site only while the Mac answers; on this Mac nobody checks first", async () => {
  const well = await fakeJayi({}), sick = await fakeJayi({ healthy: false }), proxy = await fakeProxy(), qwen = DEFAULT_AGENTS.find((a) => a.by === "qwen")!, was = { ...process.env };
  const as = async (env: Record<string, string>) => { _resetAuto(); Object.assign(process.env, env); try { return await reachable(qwen); } finally { for (const k of Object.keys(env)) if (k in was) process.env[k] = was[k]; else delete process.env[k]; } };
  try {
    const on = { ...CLOUD_ON, OPEN_MODEL_PROXY: proxy.url };
    assert.equal(await as({ ...on, OPEN_MODEL_ENDPOINT: well.base }), true);
    assert.equal(await as({ ...on, OPEN_MODEL_ENDPOINT: sick.base }), false);
    assert.equal(await as({ ...on, OPEN_MODEL_ENDPOINT: well.base, OPEN_MODEL_REMOTE: "0" }), false);
    const n = well.state.seen.length; assert.equal(await as({ ...LOCAL, OPEN_MODEL_ENDPOINT: well.base }), true); assert.equal(well.state.seen.length, n);
  } finally { well.close(); sick.close(); proxy.close(); }
});

test("a seat for the Agora's Qwen: open to everybody, one at a time together with Jay Chat, and only answers count", async () => {
  const jayi = await fakeJayi({ delayFirstMs: 50 }), proxy = await fakeProxy(), env = { ...CLOUD_ON, OPEN_MODEL_ENDPOINT: jayi.base, OPEN_MODEL_PROXY: proxy.url, JAYI_FOR: "signed-in", JAYI_DAY_PER_USER: "2", JAYI_DAY_TOTAL: "3" };
  const p = openModel(env)!, used = (who: string) => _memoryStore.get(`jayi:${who}:${kstDay()}`)?.used ?? 0, me = { signedIn: true, email: "a@b.c", ip: "1.2.3.4" };
  const sit = async (who: string) => { const s = await takeSeat(p, who, env); assert.ok(s.ok, who); return s; };
  try {
    const first = await sit("office:1.2.3");
    assert.deepEqual(await takeSeat(p, "office:9.9.9", env), { ok: false, reason: "busy" });
    assert.deepEqual(await autoJayi(Q, p, me, { env }), { ok: false, reason: "busy" }, "Jay Chat waits for no one: Claude answers");
    await first.done(false); await first.done(false); // no answer came: nothing is used up, and the place is free once
    assert.deepEqual([used("office:1.2.3"), used("site")], [0, 0]);
    const second = await sit("office:1.2.3"); assert.deepEqual(await takeSeat(p, "office:9.9.9", env), { ok: false, reason: "busy" }, "and still only one"); await second.done(true);
    await (await sit("office:1.2.3")).done(true);
    assert.deepEqual(await takeSeat(p, "office:1.2.3", env), { ok: false, reason: "daily-cap" });
    await (await sit("office:9.9.9")).done(true);
    assert.deepEqual(await takeSeat(p, "office:9.9.9", env), { ok: false, reason: "site-cap" });
    assert.deepEqual([used("office:1.2.3"), used("office:9.9.9"), used("site")], [2, 1, 3]);
    _memoryStore.clear(); await (await sit("office:9.9.9")).done(true); // a refusal never keeps the place
  } finally { jayi.close(); proxy.close(); }
});

// ── S4: auto ──────────────────────────────────────────────────────────────────────────
const fast = { ...autoSettings({}), firstTokenMs: 300 };

test("healthy and free: jayi answers, its first words included", async () => {
  const jayi = await fakeJayi({ words: ["첫", " 글자", " 다음"] });
  const proxy = await fakeProxy();
  try {
    const r = await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: fast });
    assert.ok(r.ok);
    assert.equal(await readAll(r.stream), "첫 글자 다음");
    assert.deepEqual(jayi.state.seen.map((s) => s.path), ["/health", "/v1/chat/completions"]);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("jayi off, Mac asleep, or the proxy down: unhealthy, without trying to chat", async () => {
  const sick = await fakeJayi({ healthy: false });
  const proxy = await fakeProxy();
  try {
    assert.deepEqual(await tryJayi(Q, cloudProvider(sick.base, proxy.url), { settings: fast }), { ok: false, reason: "unhealthy" });
    assert.deepEqual(sick.state.seen.map((s) => s.path), ["/health"]);
    _resetAuto();
    assert.deepEqual(await tryJayi(Q, cloudProvider(sick.base, "http://localhost:9"), { settings: fast }), { ok: false, reason: "unhealthy" });
  } finally {
    sick.close();
    proxy.close();
  }
});

test("health is asked at most once in five seconds", async () => {
  const jayi = await fakeJayi({});
  const proxy = await fakeProxy();
  try {
    const p = cloudProvider(jayi.base, proxy.url);
    for (let i = 0; i < 3; i++) {
      const r = await tryJayi(Q, p, { settings: fast });
      assert.ok(r.ok);
      await readAll(r.stream);
    }
    assert.equal(jayi.state.seen.filter((s) => s.path === "/health").length, 1);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("while jayi writes one answer, the next goes to Claude at once (queue 1), and the place is free again afterwards", async () => {
  const jayi = await fakeJayi({ words: ["a", "b"] });
  const proxy = await fakeProxy();
  try {
    const p = cloudProvider(jayi.base, proxy.url);
    const first = await tryJayi(Q, p, { settings: fast });
    assert.ok(first.ok);
    assert.deepEqual(await tryJayi(Q, p, { settings: fast }), { ok: false, reason: "busy" });
    await readAll(first.stream);
    const again = await tryJayi(Q, p, { settings: fast });
    assert.ok(again.ok);
    await readAll(again.stream);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("no first word in time: jayi is stopped and Claude takes it", async () => {
  const jayi = await fakeJayi({ delayFirstMs: 1_000 });
  const proxy = await fakeProxy();
  try {
    const t = Date.now();
    assert.deepEqual(await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: fast }), { ok: false, reason: "slow" });
    assert.ok(Date.now() - t < 900);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(jayi.state.closedEarly, 1); // the Mac does not go on writing an answer nobody reads
    const after = await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: { ...fast, firstTokenMs: 5_000 } });
    assert.ok(after.ok, "the place in the queue was given back");
    await readAll(after.stream);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("jayi's 429 counts as busy, any other failure as error", async () => {
  for (const [status, reason] of [[429, "busy"], [502, "error"]] as const) {
    _resetAuto();
    const jayi = await fakeJayi({ status });
    const proxy = await fakeProxy();
    try {
      assert.deepEqual(await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: fast }), { ok: false, reason });
    } finally {
      jayi.close();
      proxy.close();
    }
  }
});

test("the visitor leaving stops jayi", async () => {
  const jayi = await fakeJayi({ words: Array(50).fill("w "), delayFirstMs: 10 });
  const proxy = await fakeProxy();
  try {
    const gone = new AbortController();
    const r = await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: fast, signal: gone.signal });
    assert.ok(r.ok);
    await r.stream.cancel();
    await new Promise((res) => setTimeout(res, 100));
    const next = await tryJayi(Q, cloudProvider(jayi.base, proxy.url), { settings: fast });
    assert.ok(next.ok, "cancelling gave the place back");
    await readAll(next.stream);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("auto: signed-out visitors, a daily cap that counts only jayi's answers, and the day's counts", async () => {
  const jayi = await fakeJayi({});
  const proxy = await fakeProxy();
  const env = { ...CLOUD_ON, OPEN_MODEL_ENDPOINT: jayi.base, OPEN_MODEL_PROXY: proxy.url, JAYI_DAY_PER_USER: "2" };
  const p = openModel(env)!;
  const me = { signedIn: true, email: "Someone@Example.com", ip: "1.2.3.4" };
  try {
    assert.deepEqual(await autoJayi(Q, p, { signedIn: false, ip: "1.2.3.4" }, { env }), { ok: false, reason: "signed-out" });
    for (let i = 0; i < 2; i++) {
      const r = await autoJayi(Q, p, me, { env });
      assert.ok(r.ok);
      await readAll(r.stream);
    }
    assert.deepEqual(await autoJayi(Q, p, me, { env }), { ok: false, reason: "daily-cap" });
    // someone else still has their own two
    const other = await autoJayi(Q, p, { signedIn: true, email: "other@example.com", ip: "1.2.3.4" }, { env });
    assert.ok(other.ok);
    await readAll(other.stream);
    const counts = await dailyCounts(kstDay());
    assert.equal(counts.jayi, 3);
    assert.deepEqual(counts.fallbacks, { "signed-out": 1, "daily-cap": 1, "site-cap": 0, unhealthy: 0, busy: 0, slow: 0, error: 0 });
    // the email itself is never written to the ledger
    assert.ok(![..._memoryStore.keys()].some((k) => /example\.com/i.test(k)));
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("the limits jay set: 50 answers a day for one visitor, 1,000 for everyone together", () => {
  assert.equal(autoSettings({}).perUserDay, 50);
  assert.equal(autoSettings({}).siteDay, 1_000);
  assert.equal(autoSettings({ JAYI_DAY_PER_USER: "0", JAYI_DAY_TOTAL: "many" }).siteDay, 1_000); // a bad value never lifts a limit
  assert.equal(autoSettings({ JAYI_DAY_PER_USER: "0" }).perUserDay, 50);
});

test("the site's own daily limit: the next visitor goes to Claude, and no turn of theirs is used up", async () => {
  const jayi = await fakeJayi({});
  const proxy = await fakeProxy();
  const env = { ...CLOUD_ON, OPEN_MODEL_ENDPOINT: jayi.base, OPEN_MODEL_PROXY: proxy.url, JAYI_DAY_TOTAL: "2", JAYI_FOR: "everyone" };
  const visitor = (n: number) => ({ signedIn: false, cookieId: `c${n}`, ip: `5.6.7.${n}` });
  try {
    for (const n of [1, 2]) {
      const r = await autoJayi(Q, openModel(env)!, visitor(n), { env });
      assert.ok(r.ok);
      await readAll(r.stream);
    }
    assert.deepEqual(await autoJayi(Q, openModel(env)!, visitor(3), { env }), { ok: false, reason: "site-cap" });
    assert.equal(_memoryStore.get(`jayi:${whoKey(visitor(3))}:${kstDay()}`)?.used, 0);
    assert.equal(_memoryStore.get(`jayi:site:${kstDay()}`)?.used, 2);
    assert.equal((await dailyCounts(kstDay())).fallbacks["site-cap"], 1);
  } finally {
    jayi.close();
    proxy.close();
  }
});

test("a turn that falls back to Claude is given back", async () => {
  const sick = await fakeJayi({ healthy: false });
  const proxy = await fakeProxy();
  const env = { ...CLOUD_ON, OPEN_MODEL_ENDPOINT: sick.base, OPEN_MODEL_PROXY: proxy.url, JAYI_DAY_PER_USER: "1", JAYI_FOR: "everyone" };
  try {
    const visitor = { signedIn: false, cookieId: "c1", ip: "5.6.7.8" };
    for (let i = 0; i < 3; i++) assert.deepEqual(await autoJayi(Q, openModel(env)!, visitor, { env }), { ok: false, reason: "unhealthy" });
    assert.equal(_memoryStore.get(`jayi:${whoKey(visitor)}:${kstDay()}`)?.used, 0);
    assert.equal(_memoryStore.get(`jayi:site:${kstDay()}`)?.used, 0);
  } finally {
    sick.close();
    proxy.close();
  }
});

// jay, 2027-01-01: "혹시 소네트 한도가 찻을때, 크웬으로 자동 전환되도록 해주고"
test("when Claude's limit is reached jayi stands in: for whoever may use it, within the same numbers a day, and it waits longer for the first word", async () => {
  const jayi = await fakeJayi({ delayFirstMs: 400 }), proxy = await fakeProxy();
  const env = { ...CLOUD_ON, OPEN_MODEL_ENDPOINT: jayi.base, OPEN_MODEL_PROXY: proxy.url, JAYI_DAY_PER_USER: "1", JAYI_FIRST_TOKEN_MS: "100" }, p = openModel(env)!, me = { signedIn: true, email: "someone@example.com", ip: "1.2.3.4" };
  try {
    assert.deepEqual(await jayiInstead(Q, p, { signedIn: false, ip: "1.2.3.4" }, { env }), { ok: false, reason: "signed-out" }, "D2 holds on the site");
    assert.deepEqual(await autoJayi(Q, p, me, { env }), { ok: false, reason: "slow" }, "with Claude waiting behind it, a slow start is given up");
    const r = await jayiInstead(Q, p, me, { env }); assert.ok(r.ok, "with nobody behind it, it isn't"); assert.equal(await readAll(r.stream), "안녕하세요");
    assert.deepEqual(await jayiInstead(Q, p, me, { env }), { ok: false, reason: "daily-cap" }); const counts = await dailyCounts(kstDay()); assert.equal(counts.jayi, 1); assert.equal(counts.fallbacks["daily-cap"], 0, "it didn't go to Claude, so it isn't counted as that");
    const here = { OPEN_MODEL_ENDPOINT: jayi.base, OPEN_MODEL_NAME: "qwen-test" }, local = await jayiInstead(Q, { ...openModel(here)!, key: KEY }, { signedIn: false, ip: "::1" }, { env: here }); assert.ok(local.ok, "on this Mac anybody may"); await readAll(local.stream);
  } finally {
    jayi.close(); proxy.close();
  }
  const models = chatModelChoices(CLOUD_ON, { signedIn: true }), h = new Headers({ "X-Answered-By": "jayi", "X-Claude-Fallback": "limit" }), claude = models[0].label;
  assert.equal(answeredLabel(h, "claude", models, "ko"), `jayi (qwen-test) · ${claude} 한도가 차서 대신 답함`); assert.equal(answeredLabel(h, "claude", chatModelChoices(LOCAL), "en"), `jayi (qwen-test) · ${claude} has reached its limit`);
  const route = readFileSync(new URL("../app/api/jay-chat/route.ts", import.meta.url), "utf8"); assert.match(route, /gate\.status === 429 \? await stand\(\) : null/, "an address that is shut out (403) gets nothing from jayi either"); assert.match(route, /const open = fellBack \? null : openModel\(\)/); assert.equal(route.match(/await stand\(\)/g)?.length, 3);
});

test("each answer is labelled with the model that wrote it, and why when it fell back", () => {
  const models = chatModelChoices(CLOUD_ON, { signedIn: true });
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(answeredLabel(h({ "X-Answered-By": "jayi" }), "auto", models, "en"), "jayi (qwen-test)");
  const claude = models.find((m) => m.id === "claude")!.label; // the configured Claude (or other) model's name
  assert.equal(answeredLabel(h({ "X-Answered-By": "claude", "X-Jayi-Fallback": "busy" }), "auto", models, "en"), `${claude} · jayi is busy`);
  assert.equal(answeredLabel(h({ "X-Answered-By": "claude", "X-Jayi-Fallback": "unhealthy" }), "auto", models, "ko"), `${claude} · jayi 가 꺼져 있음`);
  assert.equal(answeredLabel(h({ "X-Answered-By": "claude", "X-Jayi-Fallback": "site-cap" }), "auto", models, "en"), `${claude} · jayi has given all its answers for today`);
  assert.equal(answeredLabel(h({}), "claude", models, "en"), claude);
});
