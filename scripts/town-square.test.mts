// Tests for the layout of Wonderland's square (app/live/town/places.ts): nothing stands on anything else, every shop's open front faces the fountain, the four quarters stay whole, and Alice can walk to all of it.
// The island, the hill and the lift round it have their own: scripts/town-ground.test.mts.
//   npx tsx --test scripts/town-square.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GUESTS } from "../app/live/town/guests.ts";
import { figures } from "../app/live/town/sitters.tsx";
import { DEFAULT_AGENTS } from "../lib/office/spec.ts";
import { LIFT, around, errand, route, toGround, walkable, PATROL } from "../app/live/town/ground.ts";
import { AGORA, BEDS, BENCHES, CAFE, JAY, LANES, PLACES, POOL, SPANS, SQUARE, START, ZONES, alongEdge, beyond, doorOf, edgeAt, halfEdge, inAgora, inCafe, inPlace, nearest, seatAt, seatsOf, waitAt, type Place } from "../app/live/town/places.ts";
import { stride, type Walker } from "../app/live/town/walk.ts";

type XZ = [number, number];
type Block = { key: string; at: XZ; turn: number; w: number; d: number };
const near = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const corners = ({ at: [x, z], turn, w, d }: Block): XZ[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = (a * w) / 2, v = (b * d) / 2; return [x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn)]; });
/** The gap between two turned rectangles, measured along the four ways they face. Below 0 they overlap. */
const gap = (a: Block, b: Block) => Math.max(...[a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].map((t) => {
  const on = (p: XZ) => p[0] * Math.sin(t) + p[1] * Math.cos(t), p = corners(a).map(on), q = corners(b).map(on);
  return Math.max(Math.min(...q) - Math.max(...p), Math.min(...p) - Math.max(...q));
}));
const SHOPS: Block[] = PLACES.map((p) => ({ key: p.key, at: p.at, turn: p.turn, w: p.size[0], d: p.size[2] }));
const BLOCKS: Block[] = [...SHOPS, { key: "café stall", at: CAFE.counter, turn: Math.PI / 2, w: 5, d: 3 }, { key: "the Agora's board", at: AGORA.board.at, turn: AGORA.turn, w: AGORA.board.w + 0.7, d: 1 }, { key: "café lawn", at: [(CAFE.rect[0] + CAFE.rect[2]) / 2 + 2, (CAFE.rect[1] + CAFE.rect[3]) / 2], turn: 0, w: CAFE.rect[2] - CAFE.rect[0] - 4, d: CAFE.rect[3] - CAFE.rect[1] }, { key: "Agora", at: AGORA.at, turn: 0, w: AGORA.r * 2, d: AGORA.r * 2 }];
/** Every spot on the way from one place to another, 20 cm apart. */
const steps = (from: XZ, to: XZ) => { const out: XZ[] = []; let a = from; for (const b of route(from, to)) { const n = Math.max(1, Math.ceil(near(a, b) / 0.2)); for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); a = b; } return out; };

/** On walkable ground, or a hand's width from it: `route` looks every 20 cm, so it may cut a corner by that much. Alice keeps 50 cm from everything. */
const stands = (x: number, z: number) => walkable(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => walkable(x + Math.sin((i * Math.PI) / 4) * 0.12, z + Math.cos((i * Math.PI) / 4) * 0.12));

test("the overlap check can see an overlap", () => {
  const a = { key: "a", at: [0, 0] as XZ, turn: 0, w: 4, d: 4 };
  assert.ok(gap(a, { ...a, at: [3, 0] }) < 0); assert.ok(gap(a, { ...a, at: [5, 0] }) > 0.9); assert.ok(gap(a, { ...a, at: [4.5, 0], turn: Math.PI / 4 }) < 0, "a turned one reaches further");
});

test("no two of the shops, the café, the Agora and its board overlap", () => {
  for (const [i, a] of BLOCKS.entries()) for (const b of BLOCKS.slice(i + 1)) if (!(/Agora/.test(a.key) && /Agora/.test(b.key))) assert.ok( /* the board stands at the back of the Agora's own floor */ gap(a, b) > (SHOPS.includes(a) && SHOPS.includes(b) ? 2 : 0), `${a.key} and ${b.key}: ${gap(a, b).toFixed(2)} m`);
});

// jay, 2027-01-01: "우리 스토어들의 배치를 좀 카테고리별로 한 4개로 구획을 나눠서 정리하고 … 예측시장은 내 중점 과제라서 좀 특별하게, 그걸 중심으로" · "합쳐줘. 그리고 남은 자리에 정산소를 만들면 좋을 듯한데"
const QUARTERS = { market: ["verex"], assets: ["exchange", "jbroker", "jcustody", "jbacked", "townhall"], money: ["defi", "wallet", "store"], chain: ["agent", "chains"] };
test("the eleven buildings stand off the paving, each in the quarter it belongs to", () => {
  assert.equal(PLACES.length, 11); assert.equal(new Set(PLACES.map((p) => p.key)).size, 11); for (const gone of ["arcade", "map", "docs", "office", "jyse", "trader", "universe", "jlex", "street", "jkrw"]) assert.ok(!PLACES.some((p) => p.key === gone), `${gone} is gone`);
  for (const z of ZONES) assert.deepEqual(PLACES.filter((p) => p.zone === z.key).map((p) => p.key).sort(), [...QUARTERS[z.key]].sort(), z.key);
  for (const b of SHOPS) for (const [x, z] of corners(b)) { assert.ok(beyond(x, z) > 0, `${b.key} reaches ${(-beyond(x, z)).toFixed(2)} m into the square`); for (const [x0, z0, x1, z1] of LANES) assert.ok(!(x > x0 - 1 && x < x1 + 1 && z > z0 && z < z1), `${b.key} is in the passage`); }
});

test("the quarters follow each other round the square without mixing, and the prediction market is straight ahead, with the biggest building in it", () => {
  const long = 2 * halfEdge(), at = (p: Place) => alongEdge(...p.at), spans = ZONES.map((z) => ({ key: z.key, from: SPANS[z.key][0], to: SPANS[z.key][1] }));
  for (const p of PLACES) for (const { key, from, to } of spans) assert.equal(at(p) > from && at(p) < to, key === p.zone, `${p.key} and the ${key} quarter`);
  for (const [i, a] of spans.entries()) for (const b of spans.slice(i + 1)) assert.ok(a.to < b.from || b.to < a.from, `${a.key} and ${b.key} share no metre of the edge`);
  assert.ok(spans.reduce((m, { from, to }) => m + to - from, 0) > long * 0.6, "most of the edge belongs to a quarter"); assert.equal(new Set(ZONES.map((z) => z.color)).size, 4); assert.equal(new Set(ZONES.map((z) => z.bot)).size, 4);
  const area = (p: Place) => p.size[0] * p.size[1] * p.size[2], verex = PLACES.find((p) => p.key === "verex")!; assert.ok(PLACES.every((p) => p === verex || area(p) < area(verex)), "Verex is the biggest"); assert.ok(verex.at[1] < -SQUARE.half && Math.abs(verex.at[0]) < 20, "north, ahead of whoever comes in");
  const [x0, , x1] = LANES[0]; assert.ok(x0 < 0 && x1 > 0 && walkable(0, -45) && walkable(0, -56), "the passage leads out of the square"); assert.ok(near(route([0, -30], [0, -56]).at(-1)!, [0, -56]) < 1e-6); assert.equal(route([0, -30], [0, -56]).length, 1, "straight through");
});

// jay, 2027-01-01: "시계 반대 방향으로 폴리마켓, DeFi, 브릿지(월릿), 까페, NFT 시장, 에이전트 공방, 체인전망대... 이러면 동쪽에 6개 , 서쪽에 6개가 되네"
test("counter-clockwise from the Polymarket sign come DeFi, Wallet & Bridge, the café, the NFT Market, the Agent Workshop and the Chains Observatory, and six stand on the east side too", () => {
  const all = [...PLACES.map((p) => ({ key: p.key, at: p.at })), { key: "café", at: CAFE.counter }, { key: "Agora", at: AGORA.at }], turned = ({ at: [x, z] }: { at: XZ }) => { const a = Math.atan2(x, z); return a < -Math.PI * 0.9 ? a + Math.PI * 2 : a; };
  const order = all.map((p) => ({ ...p, a: turned(p) })).sort((p, q) => p.a - q.a).map((p) => p.key), west = all.filter((p) => p.at[0] < 0 && p.key !== "verex"); assert.deepEqual(order, ["verex", "defi", "wallet", "café", "store", "agent", "chains", "townhall", "jbacked", "jcustody", "Agora", "jbroker", "exchange"]);
  assert.equal(west.length, 6); assert.equal(all.filter((p) => p.at[0] > 0).length, 6);
});

test("every building's door faces the fountain", () => {
  for (const p of PLACES) { const [x, z] = doorOf(p), side = (x - p.at[0]) * p.at[1] - (z - p.at[1]) * p.at[0]; assert.ok(Math.abs(side) / near(p.at, [0, 0]) < 0.01, `${p.key}: the line through its door misses the middle of the fountain`); }
});

test("the ground before every open front is free, and the building's own card opens there", () => {
  for (const p of PLACES) { const [x, z] = doorOf(p); assert.ok(walkable(x, z), `${p.key}'s door`); assert.ok(near([x, z], [0, 0]) < near(p.at, [0, 0]), p.key); assert.ok(!inPlace(p, x, z)); assert.equal(nearest(x, z)?.key, p.key, "its own card opens there"); }
});

test("Alice can walk from the start to every door, and between any two doors, without stepping on anything", () => {
  const spots: [string, XZ][] = [["start", START], ["Jay", toGround(JAY[0], JAY[1] + 1.7)], ["the counter", CAFE.order], ["the Agora", AGORA.stand], ...CAFE.tables.map((_, i): [string, XZ] => [`table ${i + 1}`, seatAt(i).at]), ...PLACES.map((p): [string, XZ] => [p.key, doorOf(p)])];
  for (const [name, at] of spots) assert.ok(walkable(...at), name);
  for (const [a, from] of spots) for (const [b, to] of spots) if (a !== b) {
    const way = steps(from, to); assert.ok(near(way.at(-1)!, to) < 1e-6, `${a} → ${b} gets there`);
    for (const [x, z] of way) assert.ok(stands(x, z), `${a} → ${b} steps off at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    const long = way.reduce((m, p, i) => m + near(i ? way[i - 1] : from, p), 0); assert.ok(long < near(from, to) * 1.6 + 4, `${a} → ${b} is ${long.toFixed(0)} m for ${near(from, to).toFixed(0)}`);
  }
});

// jay, 2026-12-31: "철학자를 선택했을때, 그냥 앉은 자리에서 주문 받도록 배치해봐"
test("the robot can come to every table of the café, to a place behind the two who sit there, without walking through a table or a chair", () => {
  const blocks = CAFE.tables.flatMap(([x, z], i) => { const { chair: a, guest: b } = seatAt(i); return [[x, z, 0.65], [a.x, a.z, 0.45], [b.x, b.z, 0.45]]; }), spots: [string, XZ][] = [["home", CAFE.home], ...CAFE.tables.map((_, i): [string, XZ] => [`table ${i + 1}`, waitAt(i)])];
  for (const [i, [, z]] of CAFE.tables.entries()) { const [x, at] = waitAt(i), { chair, guest } = seatAt(i); assert.ok(at < z - 1.2 && at < Math.min(chair.z, guest.z) - 0.5, `table ${i + 1}: behind them, as the camera in the south sees it`); assert.ok(x > guest.x && x < chair.x, "between the two"); assert.ok(inCafe(x, at), "on the lawn"); }
  for (const [a, from] of spots) for (const [b, to] of spots) {
    const way = errand(from, to); if (a === b) { assert.deepEqual(way, []); continue; }
    assert.deepEqual(way.at(-1), to, `${a} → ${b} gets there`); let p = from, long = 0;
    for (const q of way) { const n = Math.ceil(near(p, q) / 0.1); for (let k = 0; k <= n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, z = p[1] + ((q[1] - p[1]) * k) / n; for (const [bx, bz, r] of blocks) assert.ok(near([x, z], [bx, bz]) > r + 0.3, `${a} → ${b} walks into something at ${x.toFixed(1)}, ${z.toFixed(1)}`); } long += near(p, q); p = q; }
    assert.ok(long < 19, `${a} → ${b}: ${long.toFixed(1)} m`);
  }
});

test("she can't walk through the fountain, the flower beds, the benches, a café table, or the round table, or a post of the board of the Agora", () => {
  for (const [x, z] of [[0, 0], [POOL.a, 0], [0, -POOL.b], ...BEDS.map(([x, z]) => [x, z]), ...BENCHES.map((b) => b.at), AGORA.table.at, ...seatsOf(3).map(({ x, z }): XZ => [x, z]), ...[-1, 1].map((k): XZ => [AGORA.board.at[0] + 0.42, AGORA.board.at[1] + k * (AGORA.board.w / 2 - 0.5)]), ...CAFE.tables, CAFE.counter]) assert.ok(!walkable(x, z), `${x}, ${z}`);
  for (const p of PLACES) assert.ok(!walkable(...p.at), p.key);
});

test("a click anywhere comes out on ground she can stand on", () => {
  for (let x = -60; x <= 60; x += 7.5) for (let z = -60; z <= 60; z += 7.5) { const [a, b] = toGround(x, z); assert.ok(walkable(a, b), `${x}, ${z}`); }
  const [x, z] = around(...JAY); assert.ok(near([x, z], JAY) > 1.3);
});

test("the square's edge runs all the way round and closes, and its metres are its own however far out a spot is", () => {
  for (const grow of [0, 1, 17]) for (const by of [SQUARE.round, SQUARE.round + grow]) {
    const h = halfEdge(by - SQUARE.round); for (let s = -h; s <= h; s += 1.7) { const { x, z, out } = edgeAt(s, grow, by); assert.ok(Math.abs(beyond(x, z) - grow) < 1e-6, `${s}`); assert.ok(beyond(x + Math.sin(out) * 0.5, z + Math.cos(out) * 0.5) > grow, `${s} looks out`); }
    const a = edgeAt(-h, grow, by), b = edgeAt(h, grow, by); assert.ok(near([a.x, a.z], [b.x, b.z]) < 1e-6);
  }
  for (let s = -halfEdge() + 0.1; s < halfEdge(); s += 1.3) for (const grow of [0, 2.2, 8]) { const { x, z } = edgeAt(s, grow); assert.ok(Math.abs(alongEdge(x, z) - s) < 1e-6, `${grow} m out at ${s.toFixed(1)} it is ${alongEdge(x, z).toFixed(1)}`); }
});

test("what Alice sees first is in front of her: Jay, the café to the left of the fountain and the Agora to the right", () => {
  assert.ok(START[1] > JAY[1] && JAY[1] > POOL.b); assert.ok(JAY[0] < 0);
  const lawn = CAFE.rect[2] - CAFE.rect[0]; assert.ok(lawn < 8 && -POOL.a - CAFE.rect[2] > lawn, "the café's lawn is short, and more street than lawn lies before the fountain (jay, 2026-12-31)");
  for (const at of [AGORA.stand, AGORA.table.at, ...seatsOf(4).map(({ x, z }): XZ => [x, z])]) assert.ok(inAgora(...at), `${at} is in the Agora`);
  for (const p of PLACES) { const [x, z] = doorOf(p); assert.ok(!inAgora(x, z, 1) && !inCafe(x, z), `${p.key}'s front is clear of the Agora and the café`); }
  // jay, 2026-12-31: "아고라가 분수를 바라보도록 배치해주고 … 까페같은 위치 선정을 해줘 … 약간 앞으로 나온 형태"
  const [x, z] = AGORA.at; assert.ok(near([x + Math.sin(AGORA.turn) * x, z + Math.cos(AGORA.turn) * x], [0, 0]) < 1.5, "the Agora's front looks at the fountain");
  assert.ok(Math.abs(x + CAFE.counter[0]) < 3 && z === CAFE.counter[1], "it faces the café across the fountain"); assert.ok(beyond(x, z) < -4, "in front of the line of shops");
  // jay, 2027-01-01: "안내판 보드 밑, 앞쪽에 아고라가 있으면 좋겠어"
  const { at: [bx, bz], low, h, w } = AGORA.board; assert.ok(Math.abs(bz - z) < 0.01 && bx > AGORA.table.at[0] + AGORA.table.clear && beyond(bx, bz) > 0, "the board stands behind the table, past the paving"); assert.ok(low > 2.6 && low + h > 9, "and high: its lower edge is above everybody's head"); assert.ok(!PLACES.some((p) => inPlace(p, bx, bz, w / 2)), "with no shop behind it");
  assert.ok(inCafe(...CAFE.order)); assert.ok(LANES.length === 1 && LANES.every(([, z0, , z1]) => Math.abs(z1 - z0) <= 20), "one short passage and no lanes");
});

test("one robot walks in front of each quarter's shops and steps on nothing", () => {
  assert.deepEqual(Object.keys(PATROL).sort(), ZONES.map((z) => z.key).sort());
  for (const { key } of ZONES) {
    const { arc: [r, a0, a1] } = PATROL[key], [from, to] = SPANS[key], seen = new Set<string>();
    for (let i = 0; i <= 60; i++) { const a = a0 + ((a1 - a0) * i) / 60, x = Math.sin(a) * r, z = Math.cos(a) * r, s = alongEdge(x, z); assert.ok(walkable(x, z), `${key}: ${x.toFixed(1)}, ${z.toFixed(1)}`); for (const p of [JAY, START]) assert.ok(near([x, z], p) > 2, `${key} passes ${p}`); assert.ok(s > from - 6 && s < to + 6, `${key}'s robot leaves its quarter at ${x.toFixed(1)}, ${z.toFixed(1)}`); const p = PLACES.reduce((m, q) => (near(doorOf(q), [x, z]) < near(doorOf(m), [x, z]) ? q : m)); seen.add(p.zone); }
    assert.ok(seen.has(key), key);
  }
});

test("held straight at a bench or a flower bed she walks around it, and a wall still stops her", () => {
  const push = (x: number, z: number, way: XZ, secs: number) => { const w = { x, z, heading: 0, path: [], keys: new Set() } as unknown as Walker; for (let t = 0; t < secs; t += 1 / 60) { stride(w, way, 1 / 60, walkable); assert.ok(walkable(w.x, w.z), `${w.x}, ${w.z}`); } return w; };
  let tried = 0;
  for (const [x, z, r] of [...BEDS, ...BENCHES.map(({ at }): [number, number, number] => [...at, 0.8])]) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, way: XZ = [Math.sin(a), Math.cos(a)], from: XZ = [x - way[0] * (r + 1.5), z - way[1] * (r + 1.5)], past: XZ = [x + way[0] * (r + 1.5), z + way[1] * (r + 1.5)]; if (!walkable(...from) || !walkable(...past)) continue;
    const w = push(...from, way, 2.6), on = (w.x - x) * way[0] + (w.z - z) * way[1]; tried++; assert.ok(on > r, `stuck at the round thing at ${x}, ${z}, walking ${a.toFixed(2)}: ${on.toFixed(2)}`);
  }
  assert.ok(tried > 80, `${tried}`); const w = push(-28, 0, [1, 0], 0); assert.ok(w.x === -28);
  const shop = PLACES.find((p) => p.key === "wallet")!, c = Math.cos(shop.turn), k = Math.sin(shop.turn), side: XZ = [shop.at[0] + c * (shop.size[0] / 2 - 0.4) + k * (shop.size[2] / 2 + 2), shop.at[1] - k * (shop.size[0] / 2 - 0.4) + c * (shop.size[2] / 2 + 2)];
  const wall = push(...side, [-k, -c], 3); assert.ok(!inPlace(shop, wall.x, wall.z, 0.4), `the post at the side of an open front: ${wall.x}, ${wall.z}`);
});

test("everybody at the Agora's table has a chair of their own on its far side, looks over the middle, and Alice has the first", () => {
  for (const n of [2, 3, 4]) {
    const chairs = seatsOf(n), [x, z] = AGORA.table.at, t = AGORA.turn, front = (c: { x: number; z: number }) => (c.x - x) * Math.sin(t) + (c.z - z) * Math.cos(t), right = (c: { x: number; z: number }) => (c.x - x) * Math.cos(t) - (c.z - z) * Math.sin(t); assert.equal(chairs.length, n + 1);
    for (const [i, c] of chairs.entries()) {
      assert.ok(Math.abs(near([c.x, c.z], [x, z]) - AGORA.table.seat) < 1e-9); assert.ok(front(c) < 0, "the camera on the fountain's side sees every face");
      const d = near([c.x, c.z], [x, z]); assert.ok(near([c.x + Math.sin(c.heading) * d, c.z + Math.cos(c.heading) * d], [x, z]) < 1e-6, "looks at the middle");
      if (i) assert.ok(right(c) > right(chairs[i - 1]) && near([c.x, c.z], [chairs[i - 1].x, chairs[i - 1].z]) > 1.3, "from left to right, an arm's length apart");
    }
    assert.equal(Math.min(...chairs.map(right)), right(chairs[0]));
  }
  assert.ok(near(AGORA.stand, AGORA.table.at) > AGORA.table.clear); assert.ok(near(AGORA.stand, [seatsOf(3)[0].x, seatsOf(3)[0].z]) < 2.5, "she stands next to her own chair");
});

test("each company's agent is a different figure, once, and anybody else is a robot", () => {
  assert.deepEqual(figures(DEFAULT_AGENTS), ["ada", "turing", "babbage"]); assert.deepEqual(figures([{ by: "qwen" }, { by: "claude" }]), ["babbage", "ada"]);
  assert.deepEqual(figures([{ by: "claude" }, { by: "claude" }, {}]), ["ada", null, null]);
  const said = readFileSync(new URL("../app/live/town/pioneers.ts", import.meta.url), "utf8"); assert.doesNotMatch(said, /jobs|altman|잡스|올트먼/i, "nobody living, or gone only lately, speaks a machine's words here");
});

test("the café has four tables with somebody at each, no parasol over them, and shows their faces to whoever comes in", () => {
  assert.equal(CAFE.tables.length, 4); assert.ok(!("parasols" in CAFE), "no parasols (jay, 2027-01-01: \"카페에 파라솔 없애줘. 거추장스럽네.\")"); assert.deepEqual(GUESTS.map((g) => g.key), ["host", "nietzsche", "confucius", "zhuangzi"]);
  const drawn = readFileSync(new URL("../app/live/town/cafe.tsx", import.meta.url), "utf8"); assert.match(drawn, /\.\.\.CAFE\.tables\.flatMap/); assert.doesNotMatch(drawn, /parasol/i);
  for (const [i, t] of CAFE.tables.entries()) {
    const { at, chair, guest } = seatAt(i); assert.ok(guest.x < t[0] && t[0] < chair.x, "the guest sits behind the table and Alice in front of it");
    // jay, 2026-12-31: at first only their backs were in sight. The camera stands 12.5 m behind where Alice starts (EYE.walk)
    const turned = (x: number, z: number) => { const a = Math.atan2(x - guest.x, z - guest.z) - guest.heading; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
    assert.ok(turned(START[0], START[1] + 12.5) < Math.PI / 4, `${GUESTS[i].key}'s face is in sight from the start`); assert.ok(turned(0, 0) < Math.PI / 5, "and from the fountain");
    for (const [a, b] of [[chair, guest], [guest, chair]]) assert.ok(near([a.x + Math.sin(a.heading) * 2.2, a.z + Math.cos(a.heading) * 2.2], [b.x, b.z]) < 1e-6, "they look at each other");
    assert.ok(inCafe(guest.x, guest.z, -0.3), `table ${i + 1} is on the lawn`); assert.ok(walkable(...at) && near(at, [chair.x, chair.z]) < 1.6, "she gets up onto open ground beside her chair");
    for (const [k, other] of CAFE.tables.entries()) if (k > i) assert.ok(near(t, other) > 3.5, "room between the tables");
  }
  for (const g of GUESTS) assert.ok(existsSync(new URL(`../public/live/town/${g.key}.vrm`, import.meta.url)), g.key);
});

// jay, 2027-01-01: "베렉스는 이름을 일단 폴리마켓으로 바꿔줘", "간판만 바꿔달라는 얘기고. 내부에 들어가면 우리 진짜 이름은 Verex라고 뜨면 돼잖아"
test("only Verex's sign says Polymarket: the door and the inside say the real name, and that it has nothing to do with Polymarket", async () => {
  const { GUIDES } = await import("../app/live/town/npcs.ts"), p = PLACES.find((x) => x.key === "verex")!; assert.deepEqual([p.sign.ko, p.sign.en], ["폴리마켓", "Polymarket"]); assert.match(p.name.ko + p.name.en, /베렉스.*Verex/); assert.equal(p.href, "/live/verex");
  assert.match(p.blurb.ko, /진짜 이름은 Verex.*Polymarket과는 관계없이 Jay가 만든 데모/); assert.match(p.blurb.en, /real name is Verex.*(not connected|nothing to do|no connection) with Polymarket/i);
  const first = GUIDES.verex.lines[0]; assert.match(first.ko, /진짜 이름은 Verex.*간판만 폴리마켓.*Polymarket과는 관계가 없어요/); assert.match(first.en, /real name is Verex.*sign says Polymarket.*aren't connected with Polymarket/); assert.match(readFileSync(new URL("../app/live/town/rooms.tsx", import.meta.url), "utf8"), /Verex · 지금 열린 시장/); for (const q of PLACES) if (q.key !== "verex") assert.doesNotMatch(q.sign.ko + q.name.ko + q.sign.en + q.name.en, /폴리마켓|Polymarket/, q.key);
  assert.doesNotMatch(readFileSync(new URL("../app/Nav.tsx", import.meta.url), "utf8"), /Polymarket|폴리마켓/, "the real page and the menu keep their name");
});

// jay, 2026-12-31: "한 건물로 합쳐줘" · 2026-12-30: "거래소도 명확해야할 것 같은데, 브릿지인지, 코인거래소인지"
test("the Exchange is one building with a counter for coins and one for stocks, says so, and leads to both real pages", async () => {
  const p = PLACES.find((x) => x.key === "exchange")!; assert.deepEqual([p.sign.ko, p.sign.en], ["거래소", "Exchange"]); assert.deepEqual([p.href, p.also?.map((a) => a.href)], ["/live/exchange", ["/jyse"]]);
  assert.match(p.blurb.ko, /코인 창구는 .*DEX.*주식 창구는 지어낸 증권거래소 JYSE.*브리지[가는] 아/); assert.match(p.blurb.en, /coin counter is .*DEX.*stock counter is JYSE, a make-believe stock exchange.*not a bridge/);
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"); assert.match(read("app/Nav.tsx"), /site\("token", "코인 거래소", "Coin Exchange"/); assert.match(read("app/Nav.tsx"), /href: "\/jyse"/); assert.match(read("app/live/exchange/page.tsx"), /코인 거래소/);
  const { ROOMS } = await import("../app/live/town/rooms.tsx"), { size: [w, d], blocks, spots } = ROOMS.exchange; assert.deepEqual(spots.map((s) => s.href), ["/jyse", "/live/exchange"]); assert.ok(spots[0].at[0] < 0 && spots[1].at[0] > 0, "stocks on the left, coins on the right");
  for (const s of spots) assert.ok(Math.abs(s.at[0]) < w / 2 && Math.abs(s.at[1]) < d / 2 && !blocks.some(([x0, z0, x1, z1]) => s.at[0] > x0 - 0.5 && s.at[0] < x1 + 0.5 && s.at[1] > z0 - 0.5 && s.at[1] < z1 + 0.5), `${s.key}: she can stand there`);
  const moved = /const MOVED[^=]*= \{([^}]*)\}/.exec(read("app/live/town/TownScene.tsx"))![1]; assert.match(moved, /jyse: "exchange"/, "an old link to the stock exchange still opens it"); assert.match(moved, /trader: "agent"/, "and one to the trading agent's own building opens the workshop"); for (const k of ["jlex", "universe", "street", "jkrw"]) { assert.match(moved, new RegExp(`${k}: "townhall"`), `and one to ${k} opens the Town Hall`); assert.ok(!PLACES.some((x) => (x.key as string) === k)); }
});

// jay, 2027-01-01: "공방하고 트레이딩 에이전트하고 합칠수는 없나?" · "합쳐줘"
test("the Agent Workshop is one building with two counters, and both real pages are a step away", async () => {
  const p = PLACES.find((x) => x.key === "agent")!; assert.deepEqual([p.sign.ko, p.href, p.also?.map((a) => a.href)], ["에이전트 공방", "/live/agent", ["/live/trader"]]);
  const { ROOMS } = await import("../app/live/town/rooms.tsx"), { size: [w, d], blocks, spots } = ROOMS.agent; assert.ok(!("trader" in ROOMS)); assert.deepEqual(spots.map((s) => s.href).sort(), ["/live/agent", "/live/trader"]); assert.ok(Math.abs(spots[0].at[0] - spots[1].at[0]) > 8, "one on each side");
  for (const s of spots) assert.ok(Math.abs(s.at[0]) < w / 2 && Math.abs(s.at[1]) < d / 2 && !blocks.some(([x0, z0, x1, z1]) => s.at[0] > x0 - 0.5 && s.at[0] < x1 + 0.5 && s.at[1] > z0 - 0.5 && s.at[1] < z1 + 0.5), `${s.key}: she can stand there`);
});

// jay, 2027-01-01: "제이백트와 제이렉스 이름을 그냥 일반명사로 바꿔줘. 일테면 법륩사무소라든지... 토큰 발행사라든지..."
test("the shops' signs are plain words", () => {
  const sign = (k: string) => { const { sign } = PLACES.find((p) => p.key === k)!; return [sign.ko, sign.en]; }; assert.deepEqual(sign("store"), ["NFT 시장", "NFT Market"]); assert.deepEqual(["jbacked", "townhall", "wallet", "jbroker", "jcustody"].map(sign), [["토큰 발행사", "Token Issuer"], ["타운 홀", "Town Hall"], ["지갑과 브릿지", "Wallet & Bridge"], ["증권사", "Broker"], ["수탁기관", "Custodian"]]);
  for (const p of PLACES) assert.doesNotMatch(p.sign.ko + p.name.ko + p.sign.en + p.name.en, /제이백트|제이렉스|JBacked|JLex/i, p.key);
});

const free = ({ size: [w, d], blocks, spots }: { size: readonly number[]; blocks: readonly (readonly number[])[]; spots: readonly { key: string; at: readonly [number, number] }[] }) => { for (const s of spots) assert.ok(Math.abs(s.at[0]) < w / 2 && Math.abs(s.at[1]) < d / 2 && !blocks.some(([x0, z0, x1, z1]) => s.at[0] > x0 - 0.5 && s.at[0] < x1 + 0.5 && s.at[1] > z0 - 0.5 && s.at[1] < z1 + 0.5), `${s.key}: she can stand there`); };
// jay, 2027-01-01: "법률 사무소 대신 타운 홀을 만들어주고, 거기에 법률사무소와 시장 전망대를 기능을 넣어줘" · "정산소는 있을 필요가 없으니까 타운홀에 그냥 넣어줘" · "사실 은행도 필요없잖아. 그것도 그냥 일단 타운홀에 넣어주고 없애줘"
test("the Town Hall stands where the Law Office was and has four desks from left to right, law, settlement, the bank and the market map, each with its real page, and gives no advice", async () => {
  const p = PLACES.find((x) => x.key === "townhall")!, { ROOMS } = await import("../app/live/town/rooms.tsx"), { spots } = ROOMS.townhall, { REGIONS } = await import("../lib/jlex.ts"); assert.ok(near(p.at, [24.3, 39]) < 4, "the same spot");
  assert.deepEqual([...(p.also ?? []).map((a) => a.href), p.href], ["/live/jlex", "/live/street", "/live/jkrw/reserve", "/live/universe"]); for (const gone of ["jlex", "universe", "street", "jkrw"]) assert.ok(!(gone in ROOMS), gone); assert.match(p.blurb.en, /It gives no legal or investment advice/); assert.match(p.blurb.ko, /법률 자문이나 투자 조언은 하지 않습니다/);
  const desks = ["/live/jlex", "/live/street", "/live/jkrw/reserve", "/live/universe"].map((h) => spots.filter((s) => s.href!.split("#")[0] === h)); assert.equal(desks.flat().length, spots.length); assert.ok(desks.every((d) => d.length));
  for (const [i, d] of desks.entries()) if (i) assert.ok(Math.min(...d.map((s) => s.at[0])) > Math.max(...desks[i - 1].map((s) => s.at[0])), `desk ${i + 1} is right of desk ${i}`);
  for (const r of REGIONS) assert.ok(desks[0].some((s) => s.who.ko.includes(r.name.ko) && s.text.ko.includes(r.room.ko)), `${r.key} has a table`); free(ROOMS.townhall);
});

// jay, 2027-01-01: "그 지라에 브릿지를 만들어줘" · "월릿과 브릿지를 합쳐서, 하나의 스토어로 만들어줘"
test("Wallet & Bridge is one shop with two counters, the bridge on the left and the wallets on the right, and both real pages are a step away", async () => {
  const p = PLACES.find((x) => x.key === "wallet")!, { ROOMS } = await import("../app/live/town/rooms.tsx"), { spots } = ROOMS.wallet; assert.deepEqual([...(p.also ?? []).map((a) => a.href), p.href], ["/live/bridge", "/live/wallet"]);
  assert.deepEqual([...spots].sort((a, b) => a.at[0] - b.at[0]).map((s) => s.href), ["/live/bridge", "/live/wallet"]); assert.ok(near(p.at, [-41.4, -18.6]) < 1, "where the settlement office was"); free(ROOMS.wallet);
});

test("the mini map names the four ways", () => {
  const hud = readFileSync(new URL("../app/live/town/hud.tsx", import.meta.url), "utf8"); assert.match(hud, /\["n", "북", "N"\], \["e", "동", "E"\], \["s", "남", "S"\], \["w", "서", "W"\]/); assert.match(readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"), /\.jt-map \.jt-way \{[^}]*pointer-events: none/);
});

// jay, 2027-01-01: "리프트가 시장 전망대에 가려서 안보이는데. 시장 전망대는 일단 없애줘봐"
test("from the first spot, and from either side of the fountain, no building stands before the lift", () => {
  for (const from of [START, [-9, 15.5], [9, 15.5], [0, 27]] as XZ[]) for (const side of [-2.2, 0, 2.2]) for (let k = 0; k <= 1; k += 0.01) { const x = from[0] + (LIFT.at[0] + side - from[0]) * k, z = from[1] + (LIFT.at[1] - from[1]) * k; for (const p of PLACES) assert.ok(!inPlace(p, x, z), `${p.key} hides it from ${from}`); }
});

// The two model files that git doesn't have go up with a deploy and are never committed, and the font comes with its licence
test("the models that aren't ours to give away stay out of git, go up with a deploy and stop one that lacks them; the font files are there", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), lines = (f: string) => read(f).split("\n");
  for (const n of ["jp", "kip"]) { assert.ok(lines(".gitignore").includes(`/public/live/town/${n}.bin`), n); assert.ok(lines(".gcloudignore").includes(`!public/live/town/${n}.bin`), n); assert.match(read("scripts/deploy.sh"), new RegExp(`for town in [^;]*\\b${n}\\b[^;]*; do\\n  if \\[ ! -s "public/live/town/\\$town\\.bin" \\]`), n); }
  const faces = [...read("app/globals.css").matchAll(/@font-face \{ font-family: "JTown"; src: url\("([^"]+)"\)/g)].map((m) => m[1]); assert.equal(faces.length, 3);
  for (const f of faces) assert.equal(readFileSync(new URL(`../public${f}`, import.meta.url)).subarray(0, 4).toString(), "wOF2", f);
  assert.match(read("public/live/town/pretendard-OFL.txt"), /SIL OPEN FONT LICENSE Version 1\.1/i);
});
