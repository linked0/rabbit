// Tests for the people of J-Square who answer questions (jay, 2026-12-26: "각 캐릭터 npc로 만들기 … 네가지 질문이 보이고 앨리스가 하나를 선택함. 그러면 npc가 대답함").
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/town-npcs.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");

const { NPCS, GUIDES, guideKey, npcOf } = await import("../app/live/town/npcs.ts");
const { SHOWN, within } = await import("../app/live/town/nearby.ts");
const { PLACES } = await import("../app/live/town/places.ts");
const { DRINKS, CAKES, priced } = await import("../app/live/town/menu.ts");
const { MOST, along, flight } = await import("../app/live/town/coins.tsx");
const { boxRoom, fourOf } = await import("../app/live/town/ask.tsx");
const THREE = await import("three");
const { buildChatSystemMessage, NOTES_MARK } = await import("../lib/jay-chat-prompt.ts");
const { sceneOf } = await import("../lib/npc-scene.ts");
const { ownerNotes } = await import("../lib/about-me.ts");

const all = Object.values(NPCS), LANGS = ["ko", "en"] as const;
const prompt = (q: string, npc?: string) => buildChatSystemMessage(q, undefined, npc).content;

test("everybody has four questions or more, each in Korean and in English, none twice", () => {
  assert.ok(all.length >= 28, `${all.length} characters`);
  for (const n of all) {
    assert.ok(n.asks.length >= 4, n.key);
    for (const l of LANGS) assert.equal(new Set(n.asks.map((q) => q[l])).size, n.asks.length, `${n.key} ${l}`);
    for (const q of n.asks) { assert.match(q.ko, /[가-힣]/, q.ko); assert.doesNotMatch(q.en, /[가-힣]/, q.en); }
    assert.match(n.color, /^#[0-9a-f]{6}$/);
  }
});

test("inside a building it is the rabbit on her shoulder that answers, and nobody else rides there", () => {
  for (const p of PLACES) assert.match(sceneOf(guideKey(p.key), "en")!.text, /small rabbit that rides on their shoulder, "The rabbit guide in /, p.key);
  for (const k of ["jay", "barista", "payer"]) assert.match(sceneOf(k, "en")!.text, /they have walked up to/, k);
});

test("the rabbit's card inside a building tells that building's own story, and sends her somewhere else next", () => {
  for (const p of PLACES) {
    const n = within(p, new Set()); assert.equal(n.key, `in:${p.key}`); assert.deepEqual(n.lines, GUIDES[p.key].lines); assert.equal(n.todo.length, SHOWN, p.key);
    assert.ok(n.todo.every((t) => t.id !== `enter:${p.key}`), `${p.key}: not where she already is`); assert.equal(n.todo[0].act, "enter"); const seen = within(p, new Set([n.todo[0].id])); assert.notEqual(seen.todo[0]?.id, n.todo[0].id, "what she has done is left out");
  }
});

test("every building has a guide, and the guide has a key of its own", () => {
  for (const p of PLACES) { assert.ok(GUIDES[p.key], p.key); assert.equal(npcOf(guideKey(p.key))?.key, `in-${p.key}`); }
});

test("only our own names are characters", () => {
  for (const bad of ["", "nobody", "constructor", "__proto__", "toString", "JAY", "in-nowhere", 1, null, undefined, {}, ["jay"]]) { assert.equal(npcOf(bad), undefined, String(bad)); assert.equal(sceneOf(bad, "ko"), null, String(bad)); }
});

test("four questions show at a time; for Jay an answered one makes room for the next", () => {
  const jay = NPCS.jay, first = fourOf(jay, [], "ko"), heard = (q: string) => ({ q, a: "…", state: "done" as const });
  assert.equal(first.length, 4);
  const next = fourOf(jay, [heard(first[0])], "ko");
  assert.deepEqual(next, [jay.asks[4].ko, ...first.slice(1)], "the new one takes its place, and the other three stay where they are");
  assert.deepEqual(fourOf(jay, [heard(first[0])], "ko", first[0]), first, "while its answer shows, the question stays");
  assert.deepEqual(fourOf(jay, [heard(first[2]), heard(first[0])], "ko", first[0]), [first[0], first[1], jay.asks[4].ko, first[3]], "and only the one before it is replaced");
  assert.equal(fourOf(jay, jay.asks.map((q) => heard(q.ko)), "ko").length, 4, "and when all are answered there are still four");
  assert.deepEqual(fourOf(jay, [{ q: first[0], a: "", state: "fail" }], "ko"), first, "one that failed stays");
  assert.deepEqual(fourOf(NPCS.barista, [heard(NPCS.barista.asks[0].en)], "en"), NPCS.barista.asks.map((q) => q.en));
});

// Alice's questions are beside her and the answer is beside the one who gives it (jay, 2026-12-27)
test("the boxes fit beside the two of them, on a wide screen both at once", () => {
  const at = { x: 0.85, z: 0, h: 2.6, w: 0.35 }, alice = { x: -0.85, z: 0 };
  const see = (width: number, height: number, answer: boolean, step = 0) => {
    const c = new THREE.PerspectiveCamera(52, width / height); c.position.set(step, 3.4, 8.5); c.rotation.x = -0.157; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const on = (p: { x: number; z: number }, h: number) => ((new THREE.Vector3(p.x, h, p.z).project(c).x + 1) / 2) * width;
    return { room: boxRoom(c, { width, height }, at, alice, answer), her: on(alice, 2.4), them: on(at, at.h) };
  };
  for (const [w, h] of [[1920, 1020], [1440, 840], [1280, 660], [1100, 640]]) for (const answer of [false, true]) {
    const { room, her, them } = see(w, h, answer);
    assert.ok(room.two, `${w}: both fit`); assert.ok(Math.abs(room.aside) < 0.2, `${w}: the camera hardly has to move`);
    assert.deepEqual(room, see(w, h, !answer).room, `${w}: and nothing swings when the answer comes`);
    assert.ok(her - room.width > 14 && them + room.width < w - 14, `${w}: on the screen`); assert.ok(room.width >= 330 && room.width <= 430);
  }
  for (const [w, h] of [[768, 960], [900, 840]]) {
    const ask = see(w, h, false).room, tell = see(w, h, true).room;
    assert.ok(!ask.two && !tell.two, `${w}: one at a time`); assert.ok(ask.aside < 0 && tell.aside > 0, `${w}: the camera steps left for her questions and right for their answer`);
    const a = see(w, h, false, ask.aside), b = see(w, h, true, tell.aside);
    assert.ok(a.her - ask.width >= 26, `${w}: her box is on the screen`); assert.ok(b.them + tell.width <= w - 26, `${w}: and so is theirs`);
  }
  assert.equal(see(390, 700, false).room.aside, 0, "on a phone the box lies across the top and the camera stays");
});

test("the rules, which are the part that is cached, are the same for everybody", () => {
  const rules = (s: string) => s.slice(0, s.indexOf(NOTES_MARK)), plain = rules(prompt("What are you best at?"));
  assert.ok(plain.length > 2000);
  for (const n of all) for (const l of LANGS) assert.equal(rules(prompt(n.asks[0][l], n.key)), plain, `${n.key} ${l}`);
});

test("without a character the message has no scene", () => {
  for (const q of ["What are you best at?", "제이버스가 뭐예요?"]) assert.doesNotMatch(prompt(q), /this scene\]|J-Square, the little 3D game square/);
});

test("Jay speaks as himself, from the same notes as Jay Chat, and says who answers", () => {
  for (const l of LANGS) for (const q of NPCS.jay.asks) {
    const s = prompt(q[l], "jay");
    assert.match(s, /Speak AS him, in the first person/); assert.match(s, /This replaces the third-person rule above, for this scene only/); assert.match(s, /an AI answers for him here/);
  }
  const career = "경력을 요약해 주세요";
  assert.ok(prompt(career, "jay").includes(ownerNotes(career, undefined, 4)), "the résumé notes are Jay Chat's own");
});

test("Jay has words ready for what nobody wrote down, in the language of the question, and only he does", () => {
  const ko = sceneOf("jay", "ko")!.text, en = sceneOf("jay", "en")!.text;
  assert.match(ko, /그건 적어 둔 게 없어서/); assert.doesNotMatch(ko, /I haven't written that down/);
  assert.match(en, /I haven't written that down/); assert.doesNotMatch(en, /그건 적어 둔 게 없어서/);
  for (const k of Object.keys(NPCS)) if (k !== "jay") assert.doesNotMatch(sceneOf(k, "ko")!.text, /적어 둔 게 없어서/, k);
});

test("nobody else is given the résumé, whatever the question", () => {
  const start = ownerNotes("Can you sum up your career?", undefined, 4).slice(0, 80);
  assert.ok(prompt("Can you sum up your career?").includes(start), "the check can see the résumé where it belongs");
  for (const n of all) if (n.key !== "jay") for (const q of ["Can you sum up your career?", n.asks[0].en]) {
    const s = prompt(q, n.key);
    assert.ok(!s.includes(start), n.key); assert.match(s, /speak of him in the third person/, n.key); assert.doesNotMatch(s, /Speak AS him/, n.key);
  }
});

test("a character knows its own things, in the language of the question", () => {
  for (const l of LANGS) {
    const barista = prompt(NPCS.barista.asks[0][l], "barista"); for (const x of [...DRINKS, ...CAKES]) assert.ok(barista.includes(`${x.name[l]} (${priced(x.price)})`), x.key); assert.doesNotMatch(barista, /everything is free|on the house/i, "nothing says it is free any more");
    for (const p of PLACES) { const s = prompt(NPCS[guideKey(p.key)].asks[0][l], guideKey(p.key)); assert.ok(s.includes(p.blurb[l]), p.key); assert.ok(s.includes(p.href), p.key); for (const line of GUIDES[p.key].lines) assert.ok(s.includes(line[l]), `${p.key}: ${line[l]}`); }
  }
  assert.match(prompt("Who decides how a Verex market ends?", "in-verex"), /operator who runs Verex reports the winner/);
});

test("the last line still sets the language, after the scene", () => {
  for (const n of all) { assert.match(prompt(n.asks[1].ko, n.key), /asked in KOREAN[^\n]*$/); assert.match(prompt(n.asks[1].en, n.key), /asked in ENGLISH[^\n]*$/); }
});

test("nothing about how the site is run gets into what a character is told", () => {
  const secret = /tailscale|tailnet|\/Users\/|127\.0\.0\.1|localhost:\d|\.env\b|Secret Manager|service account|gen-lang-client|API[_ ]KEY|100\.\d+\.\d+\.\d+/i;
  assert.match("see /Users/x/.env", secret);
  for (const n of all) for (const l of LANGS) { const s = sceneOf(n.key, l)!.text, hit = secret.exec(s); assert.equal(hit, null, `${n.key} ${l}: ${hit?.[0]}`); }
});

test("the chat endpoint refuses a name that isn't ours, before it asks any model", async () => {
  const { POST } = await import("../app/api/jay-chat/route.ts");
  const ask = (npc: unknown) => POST(new Request("http://localhost/api/jay-chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ npc, messages: [{ role: "user", content: "hi" }] }) }));
  for (const bad of ["nobody", "constructor", "", 7, null, { key: "jay" }]) { const r = await ask(bad); assert.equal(r.status, 400, JSON.stringify(bad)); assert.match((await r.json()).error, /npc/); }
});

// Prices in JYVE, one coin for each, and the coins go one after another along one path (jay, 2026-12-27)
test("every price is a whole number of coins that fits in one stream, and paying is over in a few seconds", () => {
  for (const x of [...DRINKS, ...CAKES]) { assert.ok(Number.isInteger(x.price) && x.price > 0 && x.price <= MOST, x.key); assert.ok(flight(x.price) < 2.5, x.key); }
  assert.equal(priced(8), "8 JYVE");
});
test("the coins leave the giver, rise over both, and end at the receiver", () => {
  const from = new THREE.Vector3(0, 1.7, 0), to = new THREE.Vector3(-1.7, 1.35, 0.2), p = new THREE.Vector3();
  assert.ok(along(from, to, 0, p).distanceTo(from) < 1e-6); assert.ok(along(from, to, 1, p).distanceTo(to) < 1e-6);
  assert.ok(along(from, to, 0.45, p).y > 2, "over their hands");
});
