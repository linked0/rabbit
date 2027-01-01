// Tests for the five pilgrims on the field path on top of Rabbit Hill (app/live/town/pilgrims.ts, walkers.tsx): who they are, what the model is told, how they walk, and how Alice comes to talk with them.
// jay, 2027-01-01, with a picture of Alice beside two of them: "이 사람들과도 대화할 수 있도록 이들은 산티아고 여행자들이야"
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/town-pilgrims.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import * as THREE from "three";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");

const { PILGRIMS } = await import("../app/live/town/pilgrims.ts");
const { NPCS, npcOf } = await import("../app/live/town/npcs.ts");
const { introOf, boxRoom, needed, placesOf } = await import("../app/live/town/ask.tsx");
const { nearby } = await import("../app/live/town/nearby.ts");
const { aside } = await import("../app/live/town/walkers.tsx");
const { march, strideOf } = await import("../app/live/town/body.ts");
const { CAMINO, GATE, LIFT, TOWN, VIEWS, WAY_LONG, alongWay, heightAt, offPath, onTop, toGround, walkable } = await import("../app/live/town/ground.ts");
const { sceneOf } = await import("../lib/npc-scene.ts");
const { buildChatSystemMessage } = await import("../lib/jay-chat-prompt.ts");

const LANGS = ["ko", "en"] as const, none = new Set<string>();

test("there are five of them, each from somewhere else, with a story of their own and the same facts about the way", () => {
  assert.equal(PILGRIMS.length, 5); for (const k of ["key", "color"] as const) assert.equal(new Set(PILGRIMS.map((p) => p[k])).size, 5, k); assert.equal(new Set(PILGRIMS.map((p) => p.name.en.split(" from ")[1])).size, 5, "five places");
  const shared = PILGRIMS[0].facts!.filter((f) => PILGRIMS.every((p) => p.facts!.includes(f))); assert.equal(shared.length, 8);
  for (const p of PILGRIMS) {
    assert.equal(npcOf(p.key), p); assert.equal(NPCS[p.key], p); assert.ok(p.pilgrim && p.free && !p.guest && !p.topic && !p.ready, p.key); assert.ok(p.facts!.length - shared.length >= 4, `${p.key} has a story`); assert.equal(p.asks.length, 20, "as many as the café's four have");
    for (const l of LANGS) assert.ok(p.hello![l].length > 20 && p.hello![l].length < 160, `${p.key} ${l}: a greeting of three lines at most (${p.hello![l].length})`);
    assert.match(p.note!.ko, /지어낸 순례자.*AI가 답해요.*틀릴 수/); assert.match(p.note!.en, /made up.*AI answers.*can be wrong/);
    for (const x of [p.name, p.about!, p.hello!, p.note!, ...p.asks, ...(p.facts as { ko: string; en: string }[])]) { assert.match(x.ko, /[가-힣]/); assert.doesNotMatch(x.ko, /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u, x.ko); assert.doesNotMatch(x.en, /[가-힣]/, x.en); }
    for (const l of LANGS) { assert.equal(introOf(p, [], l), p.hello![l], "they greet her first"); const news = [{ ko: "비가 오면 어떻게 걸어요?", en: "How do you walk in the rain?" }, { ko: "길을 잃은 적 있어요?", en: "Have you ever got lost?" }], four = placesOf(p.asks, news, true, [], l);
      assert.deepEqual(four.map((x) => !!x.made), [false, false, true, true], "two written questions, and two that were made for this visit"); assert.equal(needed([], []), 2); const next = placesOf(p.asks, news, true, [{ q: four[0].q, a: "…", state: "done" }], l); assert.ok(next.length === 4 && !next.some((x) => x.q === four[0].q), "and an answered question makes room for the next"); }
  }
  // the numbers of the way are the same in both languages
  for (const f of shared as { ko: string; en: string }[]) { const n = (s: string) => (s.match(/\d[\d,]*/g) ?? []).map((v) => v.replace(",", "")).filter((v) => +v > 99 && !/531000|^53$/.test(v)).sort().join(); assert.equal(n(f.ko), n(f.en), f.en); }
});

test("the model plays the pilgrim: a made-up person, with no invented numbers, no advice and an honest word about the AI", () => {
  for (const p of PILGRIMS) for (const l of LANGS) {
    const { text, jay, topic } = sceneOf(p.key, l)!, whole = buildChatSystemMessage(p.asks[0][l], undefined, p.key).content; assert.ok(!jay && !topic);
    assert.match(text, new RegExp(`stopped beside a walking pilgrim, "${p.name.en}"`)); assert.match(text, /"you" is the pilgrim, not Jay/); assert.match(text, /a number, a date, a price or a rule only if it is in the lines below/); assert.match(text, /add no big event to it, such as an illness, a death or a love story/);
    assert.match(text, /an AI speaks here for a made-up pilgrim/); assert.match(text, /no medical, legal or investment advice/); assert.match(text, /suicide prevention line 109/); assert.match(text, /speak of him in the third person/); assert.match(text, /send them to the rabbit on their shoulder, or to Jay/); assert.ok(text.includes(p.hello![l]), "it knows what it has already said");
    for (const f of p.facts!) assert.ok(typeof f !== "string" && whole.includes(f[l]), `${p.key} knows its own lines`); for (const other of PILGRIMS) if (other !== p) assert.ok(!text.includes((other.facts![0] as { ko: string; en: string })[l]), `${p.key} doesn't tell ${other.key}'s story`);
  }
});

test("their figures are free ones, small enough to fetch on the way up, and fetched only then", () => {
  let all = 0; for (const { key, walks } of PILGRIMS) {
    const f = readFileSync(`public${walks.file}`), size = statSync(`public${walks.file}`).size, { extensions } = JSON.parse(f.toString("utf8", 20, 20 + f.readUInt32LE(12))); all += size;
    assert.equal(extensions.VRM.meta.licenseName, "CC0", key); assert.ok(size < 1_600_000, `${key}: ${size}`); const bones = new Set(extensions.VRM.humanoid.humanBones.map((b: { bone: string }) => b.bone)); for (const b of ["leftUpperLeg", "rightLowerLeg", "rightHand", "rightMiddleProximal", "head"]) assert.ok(bones.has(b), `${key}: ${b}`);
  }
  assert.ok(all < 6_000_000, `${all}`); const src = readFileSync("app/live/town/walkers.tsx", "utf8"); assert.match(src, /return come \? /); assert.match(src, /lift\.riding \|\| a\.y > 5/);
});

test("their way runs from the top of the west way to the town, on ground they can walk on, without a jump", () => {
  const first = alongWay(0), last = alongWay(WAY_LONG); assert.ok(Math.hypot(first.x - GATE[0], first.z - GATE[1]) < 6, "in at the brow"); assert.ok(Math.hypot(last.x - TOWN[0], last.z - TOWN[1]) < 32, "and out at the town"); assert.deepEqual(alongWay(WAY_LONG + 50), last);
  let was = first; for (let m = 1; m < WAY_LONG; m += 1) { const at = alongWay(m), d = Math.hypot(at.x - was.x, at.z - was.z); assert.ok(d > 0.85 && d < 1.01, `${d.toFixed(2)} m after one at ${m}`); assert.ok(onTop(at.x, at.z) && offPath(at.x, at.z) < 1.2, `off the path at ${m}: ${offPath(at.x, at.z).toFixed(1)}`); const bend = Math.abs(Math.atan2(Math.sin(at.turn - was.turn), Math.cos(at.turn - was.turn))); assert.ok(bend < 0.5, `a corner at ${m}: ${bend.toFixed(2)}`);
    if (m < WAY_LONG - 14) for (const side of [-3.5, -1.25, 1.25, 3.5]) assert.ok(walkable(at.x - Math.cos(at.turn) * side, at.z + Math.sin(at.turn) * side), `no room ${side} m beside it at ${m}`); was = at; }
  for (const { key, walks } of PILGRIMS) assert.ok(Math.abs(walks.side) < 2.4, `${key} keeps to the path, with room to step aside`); for (const { key, walks } of PILGRIMS) assert.ok(walks.from > 0 && walks.from < WAY_LONG - 60, `${key} is on the way when the visit starts`);
  for (const at of [LIFT.top, [CAMINO[20][0], CAMINO[20][1]]]) assert.ok(PILGRIMS.filter(({ walks }) => { const p = alongWay(walks.from); return Math.hypot(p.x - at[0], p.z - at[1]) < 60; }).length >= 2, "whoever comes up by the lift meets some of them");
});

test("nobody walks through somebody else: who comes from behind steps round, and back again", () => {
  const me = { m: 10, side: 0.7, held: false }, alone = aside(me, 0.7, [me]); assert.equal(alone, 0.7);
  for (const side of [-0.72, 0.72]) { const other = { m: 12, side, held: true }, to = aside({ ...me, side }, side, [other]); assert.ok(Math.abs(to - side) > 1.1 && Math.abs(to) < 1.3, `round them, and still on the path: ${to}`); }
  assert.equal(aside(me, 0.7, [me, { m: 16, side: 0.7, held: true }]), 0.7, "not before it is time"); assert.equal(aside(me, 0.7, [me, { m: 8, side: 0.7, held: false }]), 0.7, "nor for somebody behind"); assert.equal(aside(me, 0.7, [me, { m: 12, side: -0.72, held: true }]), 0.7, "nor for somebody on the other side");
});

test("they walk with both feet, at a walker's pace, and the right hand closes round the staff", () => {
  const pose = (go: number, t: number, say = 0, look = 0) => { const b: Record<string, number[]> = {}; march((k, x, y = 0, z = 0) => { b[k] = [x, y, z]; }, go, t, 3, say, look); return b; };
  let far = 0; for (let t = 0; t < Math.PI * 2; t += 0.05) { const { leftUpperLeg: [l], rightUpperLeg: [r], leftLowerLeg: [lk], rightLowerLeg: [rk] } = pose(1, t); far = Math.max(far, l); assert.ok(Math.abs(l + r) < 1e-9, "one leg forward, one back"); assert.ok(lk <= 0 && rk <= 0, "knees bend backwards only"); }
  for (const { walks: { tall, pace } } of PILGRIMS) { assert.ok(Math.abs(strideOf(tall) - 4 * Math.sin(far) * tall * 0.49) < 0.01, "the body moves on as far as the legs reach: no sliding feet"); const beat = (2 * pace) / strideOf(tall); assert.ok(beat > 1.2 && beat < 2.1, `${beat.toFixed(2)} steps a second`); }
  const still = pose(0, 1.7); assert.ok(Math.abs(still.leftUpperLeg[0]) < 1e-9 && Math.abs(still.leftLowerLeg[0]) < 1e-9, "they stand straight to talk"); for (const p of [still, pose(1, 1.7)]) for (const f of ["Index", "Middle", "Ring", "Little"]) assert.ok(p[`right${f}Proximal`][2] < -0.9 && p[`left${f}Proximal`][2] < 0.7, f);
  assert.ok(Math.abs(pose(0, 0, 0, 0.8).head[1] + pose(0, 0, 0, 0.8).neck[1] - 0.8) < 1e-9, "they look round at her");
});

test("up there the rabbit's card sends her to the nearest pilgrim she hasn't asked, and down in the square to none", () => {
  const at = alongWay(120), [x, z] = toGround(at.x, at.z), folk = Object.fromEntries(PILGRIMS.map((p, i) => [p.key, { x: x + 3 + i * 4, z, y: heightAt(x, z), h: 2.4, w: 0.5 }])), ids = (done: Set<string>, a = { x, z }) => nearby(a, folk, null, done).todo.map((t) => t.id).filter((id) => /pilgrim/.test(id));
  assert.deepEqual(ids(none), [`now:${PILGRIMS[0].key}`]); assert.deepEqual(ids(new Set([`ask:${PILGRIMS[0].key}`])), [`now:${PILGRIMS[1].key}`]); assert.deepEqual(ids(new Set(PILGRIMS.map((p) => `ask:${p.key}`))), []); for (const [a, b] of [[0, 20], VIEWS[0].at, LIFT.low]) assert.deepEqual(ids(none, { x: a, z: b }), []);
  const t = nearby({ x, z }, folk, null, none).todo[0]; assert.match(t.text.ko, /^순례자 아나에게 말 걸기$/); assert.match(t.text.en, /^Talk to Ana from Seville, a pilgrim$/);
});

test("the two boxes find their place beside heads high up on the hill as they do down in the square", () => {
  const see = (y: number, width: number, height: number) => { const c = new THREE.PerspectiveCamera(52, width / height); c.position.set(0, 3.4 + y, 8.5); c.rotation.x = -0.157; c.updateProjectionMatrix(); return boxRoom(c, { width, height }, { x: 0.85, z: 0, h: 2.4, w: 0.5, y }, { x: -0.85, z: 0, y }, false); };
  for (const [w, h] of [[1440, 840], [1100, 640], [900, 840]]) { const low = see(0, w, h), high = see(41.8, w, h); assert.equal(low.two, high.two); assert.ok(Math.abs(low.width - high.width) < 0.01 && Math.abs(low.aside - high.aside) < 0.001, `${w}: ${JSON.stringify([low, high])}`); }
});
