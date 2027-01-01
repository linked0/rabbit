// Tests for telling jay's own devices and places from everybody else's (lib/own-device.ts), and for the message about a visit to Wonderland (lib/visitor-notify.ts).
// jay, 2027-01-01: "정말 외부 사용자에 의해서 클라우드 원더랜드에 접속한 사람에 대한 텔레그램 메시지를 받고 싶으니까, 우리집, 사무실, 노트북, 아이폰 등등에서 온거는 빼줄수 있어?"
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/own-device.test.mts
// The table is a map in memory here, and nothing is sent: fetch is replaced, and the token is made up.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");

const nets = new Map<string, number>(), DAY = 86_400_000, T0 = 1_800_000_000_000; let clock = T0, broken = false; const wrote: unknown[] = [];
const sql = (does: (text: string, v: unknown[]) => unknown) => async (q: TemplateStringsArray, ...v: unknown[]) => { if (broken) throw new Error("no table"); return does(q.join("?"), v); };
(globalThis as Record<string, unknown>).prisma = {
  $executeRawUnsafe: async () => { if (broken) throw new Error("no table"); return 0; },
  $executeRaw: sql((text, v) => { wrote.push(...v); if (/^INSERT/.test(text)) nets.set(v[0] as string, clock); else for (const [k, t] of nets) if (clock - t > (v[0] as number) * DAY) nets.delete(k); return 1; }),
  $queryRaw: sql((_, v) => { const t = nets.get(v[0] as string); return t !== undefined && clock - t < (v[1] as number) * DAY ? [1] : []; }),
};
const { OWN_COOKIE, isOwn, markOwn, networkOf, ownValue } = await import("../lib/own-device.ts");
const { _resetChatStarts, notifyOwnDevice, notifyVisit } = await import("../lib/visitor-notify.ts");

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36", IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.2 Mobile/15E148 Safari/604.1";
const HOME = "203.0.113.7", OFFICE = "198.51.100.20", CARRIER = "192.0.2.99", STRANGER = "203.0.113.8";
const req = (ip: string, ua: string, cookie = "") => new Request("https://example.com/api", { headers: { "x-forwarded-for": ip, "user-agent": ua, ...(cookie && { cookie }) } });
const jar = (c: { cookie: string } | null) => c!.cookie.split(";")[0];
let sent: string[] = [];
globalThis.fetch = (async (_: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body)).text); return new Response("{}"); }) as typeof fetch;
beforeEach(() => { nets.clear(); wrote.length = 0; sent = []; clock = T0; broken = false; _resetChatStarts(); Object.assign(process.env, { APP_MODE: "cloud", AUTH_SECRET: "made-up-secret", TELEGRAM_BOT_TOKEN: "made-up", TELEGRAM_CHAT_ID: "1" }); });

test("a stranger is a stranger, and nothing about them is kept", async () => {
  assert.equal(await isOwn(req(STRANGER, MAC), false, T0), false); assert.equal(await markOwn(req(STRANGER, MAC), false, T0), null); assert.equal(nets.size, 0); assert.deepEqual(wrote, []);
});
test("signed in once, a device is known for good: also after the hour the sign-in lasts, and on any network", async () => {
  const c = await markOwn(req(CARRIER, IPHONE), true, T0); assert.ok(c!.isNew); assert.match(c!.cookie, /^jv_own=.*; Path=\/; Max-Age=34560000; HttpOnly; SameSite=Lax; Secure$/);
  for (const ip of [CARRIER, STRANGER, "2001:db8::1"]) assert.equal(await isOwn(req(ip, IPHONE, `a=1; ${jar(c)}`), false, T0 + 200 * DAY), true, ip);
  const again = await markOwn(req(CARRIER, IPHONE, jar(c)), false, T0 + 200 * DAY); assert.equal(again!.isNew, false); assert.notEqual(jar(again), jar(c), "each visit starts the 400 days again");
  assert.equal(await isOwn(req(STRANGER, IPHONE, jar(again)), false, T0 + 599 * DAY), true); assert.equal(await isOwn(req(STRANGER, IPHONE, jar(c)), false, T0 + 401 * DAY), false);
});
test("the home and the office of his computer are known, so the other devices there are left out too", async () => {
  const c = jar(await markOwn(req(HOME, MAC), true, T0)); await markOwn(req(OFFICE, MAC, c), false, T0 + 1000);
  for (const ip of [HOME, OFFICE]) assert.equal(await isOwn(req(ip, IPHONE), false, T0), true, ip);
  assert.equal(await isOwn(req(STRANGER, IPHONE), false, T0), false, "the neighbour's address isn't his");
});
test("the network a phone uses isn't remembered: many strangers share a carrier's address", async () => {
  const c = jar(await markOwn(req(CARRIER, IPHONE), true, T0)); assert.equal(nets.size, 0); assert.equal(await isOwn(req(CARRIER, IPHONE), false, T0), false); assert.equal(await isOwn(req(CARRIER, IPHONE, c), false, T0), true);
  await markOwn(req(HOME, MAC), true, T0); await isOwn(req(HOME, IPHONE), false, T0); assert.equal(nets.size, 1);
});
test("a network is forgotten after 30 days without his computer, and somebody else there doesn't keep it", async () => {
  const c = jar(await markOwn(req(HOME, MAC), true, T0)); clock = T0 + 29 * DAY; assert.equal(await isOwn(req(HOME, IPHONE), false, clock), true);
  clock = T0 + 31 * DAY; assert.equal(await isOwn(req(HOME, IPHONE), false, clock), false); await markOwn(req(OFFICE, MAC, c), false, clock); assert.equal(nets.size, 1, "the old one is gone from the table");
});
test("no address is written down, only a hash that needs our secret", async () => {
  await markOwn(req(HOME, MAC), true, T0); await markOwn(req("2001:db8:1:2:3:4:5:6", MAC), true, T0);
  assert.equal(nets.size, 2); assert.doesNotMatch(JSON.stringify(wrote), /203\.0|2001|db8/); const before = networkOf(HOME); process.env.AUTH_SECRET = "another"; assert.notEqual(networkOf(HOME), before);
});
test("one home on IPv6 is its /64, however the address is written, and IPv4 counts one by one", () => {
  const a = networkOf("2001:db8:0:12:aaaa:bbbb:cccc:dddd"); assert.ok(a); for (const s of ["2001:db8:0:12::1", "2001:0DB8:0000:0012:0:0:0:9", "2001:db8:0:12:1::"]) assert.equal(networkOf(s), a, s);
  assert.notEqual(networkOf("2001:db8:0:13::1"), a); assert.equal(networkOf("2001:db8::1"), networkOf("2001:db8:0:0:5::")); assert.equal(networkOf("::ffff:203.0.113.7"), networkOf(HOME)); assert.notEqual(networkOf(HOME), networkOf(STRANGER)); for (const s of ["unknown", "", "nonsense"]) assert.equal(networkOf(s), null, s);
});
test("nobody can write the cookie themselves", async () => {
  const good = ownValue(T0), [at, sig] = good.split("."); assert.equal(await isOwn(req(STRANGER, MAC, `${OWN_COOKIE}=${good}`), false, T0), true);
  for (const bad of [`${Number(at) + 1}.${sig}`, `${at}.${sig.slice(0, -2)}xx`, `${at}.`, at, `.${sig}`, "", `x${good}`, `${at}.${"a".repeat(500)}`]) { assert.equal(await isOwn(req(STRANGER, MAC, `${OWN_COOKIE}=${bad}`), false, T0), false, bad); assert.equal(await markOwn(req(STRANGER, MAC, `${OWN_COOKIE}=${bad}`), false, T0), null, bad); }
  assert.equal(await isOwn(req(STRANGER, MAC, `not_${OWN_COOKIE}=${good}`), false, T0), false, "another cookie whose name ends the same");
});
test("without the table a visitor is announced rather than missed, and his own device is still known", async () => {
  broken = true; const say = console.error; console.error = () => {}; try { assert.equal(await isOwn(req(HOME, MAC), false, T0), false); const c = await markOwn(req(HOME, MAC), true, T0); assert.ok(c); assert.equal(await isOwn(req(HOME, MAC, jar(c)), false, T0), true); } finally { console.error = say; }
});
test("only the public site remembers anything", async () => { process.env.APP_MODE = "local"; assert.equal(await markOwn(req(HOME, MAC), true, T0), null); assert.equal(await isOwn(req(HOME, MAC), false, T0), false); assert.equal(await isOwn(req(HOME, MAC), true, T0), true); assert.equal(nets.size, 0); });

const visit = (who: string, at = T0, more: object = {}) => notifyVisit({ who, ua: IPHONE, lang: "ko", again: false, ...more }, at);
test("a visit says the device, the language and whether they were here before, and nothing that tells who it is", async () => {
  await visit("203.0.113.0/24"); await visit("b", T0, { ua: MAC, lang: "en", again: true }); await visit("c", T0, { ua: "something" });
  assert.match(sent[0], /원더랜드에 들어왔어요\.\n아이폰 · 한국어 화면 · 처음 온 사람$/); assert.match(sent[1], /\n맥 · 영어 화면 · 다시 온 사람$/); assert.match(sent[2], /모르는 기기/); assert.doesNotMatch(sent.join(), /203\.0|Mozilla/);
});
test("one visitor is announced once in six hours, 20 an hour at most, and the chats are counted apart", async () => {
  await visit("a"); await visit("a", T0 + 5 * 3_600_000); assert.equal(sent.length, 1); await visit("a", T0 + 7 * 3_600_000); assert.equal(sent.length, 2);
  _resetChatStarts(); sent = []; for (let i = 0; i < 50; i++) await visit(`v${i}`); assert.equal(sent.length, 20); assert.match(sent[19], /쉬어요/);
  const { notifyChatStart } = await import("../lib/visitor-notify.ts"); await notifyChatStart({ place: "town", who: "v1", question: "hi" }, T0); assert.equal(sent.length, 21);
  process.env.APP_MODE = "local"; await visit("z", T0 + 9 * 3_600_000); assert.equal(sent.length, 21, "only the public site sends it");
});
test("he hears once that a device is known, though the home page asks twice as it opens", async () => { await notifyOwnDevice(IPHONE, T0); await notifyOwnDevice(IPHONE, T0 + 300); await notifyOwnDevice(MAC, T0 + 400); assert.equal(sent.length, 2); assert.match(sent[0], /이 기기\(아이폰\)를 기억했어요/); });

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
test("every message about a visitor asks first whether it is one of his, and every page remembers his device", () => {
  assert.match(read("app/api/jay-chat/route.ts"), /\? isOwn\(req, false\)\.then\(\(own\) => own \? undefined : notifyChatStart\(/); assert.match(read("app/api/jay-chat/started/route.ts"), /if \(await isOwn\(req, [^\n]*\) return nothing\(\)/);
  const route = read("app/api/town/visit/route.ts"); assert.ok(route.indexOf("await isOwn(") > 0 && route.indexOf("await isOwn(") < route.indexOf("await notifyVisit(")); for (const w of ["foreignOrigin(req)", "burstLimited(ip)", "verifyTicket("]) assert.ok(route.includes(w), w);
  assert.match(read("app/api/jay-chat/ticket/route.ts"), /markOwn\(req, isListedOwner\(/); assert.match(read("middleware.ts"), /"\/api\/town\/visit"/); assert.match(read("app/JayiFloat.tsx"), /fetch\("\/api\/jay-chat\/ticket"/);
  assert.match(read("app/live/town/TownScene.tsx"), /if \(ready\) void came\(lang\)/); assert.match(read("app/live/town/came.ts"), /navigator\.webdriver/);
});
test("a robot that reads pages isn't a visitor", async () => {
  const r = new Function(`return ${read("app/api/town/visit/route.ts").match(/ROBOT = (\/.*\/i);/)![1]}`)() as RegExp;
  for (const ua of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/149.0", "facebookexternalhit/1.1", "curl/8.7.1", "TelegramBot (like TwitterBot)"]) assert.match(ua, r);
  for (const ua of [MAC, IPHONE, "Mozilla/5.0 (Linux; Android 16; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36 KAKAOTALK 11.5", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36 Edg/149.0"]) assert.doesNotMatch(ua, r, ua);
});
