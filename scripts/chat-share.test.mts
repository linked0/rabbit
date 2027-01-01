// Tests for who has a share of the day's money of their own (lib/jay-chat-gate.ts, app/api/jay-chat/route.ts). A stranger has one; jay's own devices and the local site only have the limits that everybody shares.
// jay, 2027-01-01, with a picture of an answer that Qwen gave because "Claude Sonnet 5.5 한도가 차서": "일단 클로드 한도를 좀 늘릴까?", "적당히 늘려줘봐", "한사람 몫을 1달러로 해줘", "하루에 2달러. 일주일 10달러 그대로"
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/chat-share.test.mts
// There is no database here, so the ledger is the one in memory.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");
const none = async () => { throw new Error("no database"); };
(globalThis as Record<string, unknown>).prisma = { $queryRaw: none, $executeRaw: none, $executeRawUnsafe: none };
console.error = () => {};

const { CAPS, _memoryStore, kstDay } = await import("../lib/jay-chat-spend.ts");
const { _resetGate, admit } = await import("../lib/jay-chat-gate.ts");
const { ownDevice, ownValue } = await import("../lib/own-device.ts");

const NOW = Date.UTC(2027, 0, 1, 3), ASK = 5000, day = kstDay(NOW); // ASK: tokens that go in with one question
const who = (owner: boolean) => ({ ip: "203.0.113.8", cookieId: "abc", returning: false, owner });
beforeEach(() => { _memoryStore.clear(); _resetGate(); });
/** How many questions of a cent each are let through before a limit stops them. */
const until = async (owner: boolean) => { for (let n = 0; n < 400; n++) { const g = await admit(who(owner), ASK, NOW); if (!g.ok) return { n, said: g.message, status: g.status }; await g.settle(0.01); } return { n: 400, said: "", status: 200 }; };

test("the limits: a dollar a day for one visitor, a dollar an hour for all, and jay's own numbers for the day and the week", () => {
  assert.deepEqual(CAPS, { week: 10, day: 2, hour: 1, visitorDay: 1, reservedDay: 0.5 });
});

test("a stranger is stopped by their own share, after some ninety questions, and hears that it is theirs", async () => {
  const { n, said, status } = await until(false); assert.ok(n >= 90 && n <= 100, `${n}`); assert.equal(status, 429); assert.match(said, /한 분당 하루 사용량/);
  assert.ok((_memoryStore.get(`day:${day}`)?.used ?? 0) <= CAPS.day / 2, "and there is room for others");
});

test("jay has no share of his own: only the day's limit stops him, and nothing is written on his address", async () => {
  const { n, said } = await until(true); assert.ok(n > 180, `${n}`); assert.match(said, /오늘의 채팅 한도/); assert.deepEqual([..._memoryStore.keys()].filter((k) => /^(ip|ck|anon):/.test(k)), []);
});

test("his device is known by its signed cookie alone, and not by a network that others share", () => {
  const ask = (cookie = "") => new Request("https://example.com/api", { headers: { "x-forwarded-for": "203.0.113.7", "user-agent": "Macintosh", ...(cookie && { cookie }) } });
  Object.assign(process.env, { APP_MODE: "cloud", AUTH_SECRET: "made-up-secret" });
  assert.equal(ownDevice(ask(`jv_own=${ownValue(NOW)}`), NOW), true); for (const c of ["", "jv_own=1.abc", `jv_own=${ownValue(NOW)}x`]) assert.equal(ownDevice(ask(c), NOW), false, c);
  process.env.APP_MODE = "local"; assert.equal(ownDevice(ask(`jv_own=${ownValue(NOW)}`), NOW), false);
  const route = readFileSync(new URL("../app/api/jay-chat/route.ts", import.meta.url), "utf8");
  assert.match(route, /const his = owner \|\| !process\.env\.K_SERVICE \|\| ownDevice\(req\)/); assert.match(route, /owner: his \}/); assert.match(route, /const anonymous = !his && /);
});
