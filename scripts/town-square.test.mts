// Tests for the layout of Wonderland's square (app/live/town/places.ts): nothing stands on anything else, every door faces the fountain, and Alice can walk to all of them.
//   npx tsx --test scripts/town-square.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GUESTS } from "../app/live/town/guests.ts";
import { figures } from "../app/live/town/sitters.tsx";
import { DEFAULT_AGENTS } from "../lib/office/spec.ts";
import { AGORA, BEDS, BENCHES, BOARD, CAFE, JAY, LANES, PLACES, POOL, SIDES, SQUARE, START, around, beyond, doorOf, edgeAt, errand, halfEdge, inAgora, inCafe, inPlace, nearest, route, seatAt, seatsOf, toGround, waitAt, walkable } from "../app/live/town/places.ts";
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
const BLOCKS: Block[] = [...SHOPS, { key: "café stall", at: CAFE.counter, turn: Math.PI / 2, w: 5, d: 3 }, { key: "guide board", at: BOARD.at, turn: BOARD.turn, w: BOARD.w + 0.7, d: 1 }, { key: "café lawn", at: [(CAFE.rect[0] + CAFE.rect[2]) / 2 + 2, (CAFE.rect[1] + CAFE.rect[3]) / 2], turn: 0, w: CAFE.rect[2] - CAFE.rect[0] - 4, d: CAFE.rect[3] - CAFE.rect[1] }, { key: "Agora", at: AGORA.at, turn: 0, w: AGORA.r * 2, d: AGORA.r * 2 }];
/** Every spot on the way from one place to another, 20 cm apart. */
const steps = (from: XZ, to: XZ) => { const out: XZ[] = []; let a = from; for (const b of route(from, to)) { const n = Math.max(1, Math.ceil(near(a, b) / 0.2)); for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); a = b; } return out; };

/** On walkable ground, or a hand's width from it: `route` looks every 20 cm, so it may cut a corner by that much. Alice keeps 50 cm from everything. */
const stands = (x: number, z: number) => walkable(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => walkable(x + Math.sin((i * Math.PI) / 4) * 0.12, z + Math.cos((i * Math.PI) / 4) * 0.12));

test("the overlap check can see an overlap", () => {
  const a = { key: "a", at: [0, 0] as XZ, turn: 0, w: 4, d: 4 };
  assert.ok(gap(a, { ...a, at: [3, 0] }) < 0); assert.ok(gap(a, { ...a, at: [5, 0] }) > 0.9); assert.ok(gap(a, { ...a, at: [4.5, 0], turn: Math.PI / 4 }) < 0, "a turned one reaches further");
});

test("no two of the shops, the café, the guide board and the Agora overlap", () => {
  for (const [i, a] of BLOCKS.entries()) for (const b of BLOCKS.slice(i + 1)) assert.ok(gap(a, b) > (SHOPS.includes(a) && SHOPS.includes(b) ? 2 : 0), `${a.key} and ${b.key}: ${gap(a, b).toFixed(2)} m`);
});

test("all fifteen buildings stand off the paving, and each side has some", () => {
  assert.equal(PLACES.length, 15); assert.equal(new Set(PLACES.map((p) => p.key)).size, 15); for (const gone of ["arcade", "map", "docs", "office", "jyse"]) assert.ok(!PLACES.some((p) => p.key === gone), `${gone} is gone`);
  for (const s of SIDES) assert.ok(PLACES.some((p) => p.side === s.key), s.key);
  for (const b of SHOPS) for (const [x, z] of corners(b)) { assert.ok(beyond(x, z) > 0, `${b.key} reaches ${(-beyond(x, z)).toFixed(2)} m into the square`); if (b.key !== "street") for (const [x0, z0, x1, z1] of LANES) assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1), `${b.key} is in a lane`); }
});

test("every building's door faces the fountain", () => {
  for (const p of PLACES) { const [x, z] = doorOf(p), side = (x - p.at[0]) * p.at[1] - (z - p.at[1]) * p.at[0]; assert.ok(Math.abs(side) / near(p.at, [0, 0]) < 0.01, `${p.key}: the line through its door misses the middle of the fountain`); }
});

test("a building's door opens on the square, or on the short lane", () => {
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

test("she can't walk through the fountain, the flower beds, the benches, a café table, or the round table, a column or the board of the Agora", () => {
  for (const [x, z] of [[0, 0], [POOL.a, 0], [0, -POOL.b], ...BEDS.map(([x, z]) => [x, z]), ...BENCHES.map((b) => b.at), AGORA.table.at, ...seatsOf(3).map(({ x, z }): XZ => [x, z]), ...AGORA.columns, AGORA.board.at, ...CAFE.tables, CAFE.counter]) assert.ok(!walkable(x, z), `${x}, ${z}`);
  for (const p of PLACES) assert.ok(!walkable(...p.at), p.key);
});

test("a click anywhere comes out on ground she can stand on", () => {
  for (let x = -60; x <= 60; x += 7.5) for (let z = -60; z <= 60; z += 7.5) { const [a, b] = toGround(x, z); assert.ok(walkable(a, b), `${x}, ${z}`); }
  const [x, z] = around(...JAY); assert.ok(near([x, z], JAY) > 1.3);
});

test("the square's edge runs all the way round and closes", () => {
  for (const grow of [0, 1, 17]) { const h = halfEdge(grow); for (let s = -h; s <= h; s += 1.7) { const { x, z, out } = edgeAt(s, grow); assert.ok(Math.abs(beyond(x, z) - grow) < 1e-6, `${s}`); assert.ok(beyond(x + Math.sin(out) * 0.5, z + Math.cos(out) * 0.5) > grow, `${s} looks out`); } const a = edgeAt(-h, grow), b = edgeAt(h, grow); assert.ok(near([a.x, a.z], [b.x, b.z]) < 1e-6); }
});

test("what Alice sees first is in front of her: Jay, the café to the left of the fountain and the Agora to the right", () => {
  assert.ok(START[1] > JAY[1] && JAY[1] > POOL.b); assert.ok(JAY[0] < 0); assert.ok(BOARD.at[0] > SQUARE.half);
  const lawn = CAFE.rect[2] - CAFE.rect[0]; assert.ok(lawn < 8 && -POOL.a - CAFE.rect[2] > lawn, "the café's lawn is short, and more street than lawn lies before the fountain (jay, 2026-12-31)"); 
  for (const at of [AGORA.stand, AGORA.board.at, AGORA.table.at, ...seatsOf(4).map(({ x, z }): XZ => [x, z]), ...AGORA.columns]) assert.ok(inAgora(...at), `${at} is in the Agora`);
  for (const p of PLACES) { const [x, z] = doorOf(p); assert.ok(!inAgora(x, z, 2) && !inCafe(x, z), `${p.key}'s door is clear of the Agora and the café`); }
  // jay, 2026-12-31: "아고라가 분수를 바라보도록 배치해주고, 증권거래소가 없어지니까, 그 앞에 아고라를 옮기고 까페같은 위치 선정을 해줘 … 약간 앞으로 나온 형태"
  const [x, z] = AGORA.at, back = x + AGORA.r; assert.ok(near([x + Math.sin(AGORA.turn) * x, z + Math.cos(AGORA.turn) * x], [0, 0]) < 1.5, "the Agora's front looks at the fountain");
  assert.ok(Math.abs(x + (CAFE.counter[0] - 2 + CAFE.rect[2]) / 2) < 2 && z === CAFE.counter[1], "it faces the café across the fountain"); assert.ok(beyond(back, z) < 0 && beyond(back, z) > -2, "a little in front of the line of shops"); assert.ok(!PLACES.some((p) => p.at[0] > 20 && Math.abs(p.at[1] - z) < 8), "nothing stands where the stock exchange was, behind it");
  assert.ok(inCafe(...CAFE.order)); assert.ok(LANES.every(([, z0, , z1]) => Math.abs(z1 - z0) <= 16), "the lanes are short");
});

test("the robots on the square walk their arcs without stepping on anything", () => {
  const arcs = [...readFileSync(new URL("../app/live/town/TownScene.tsx", import.meta.url), "utf8").matchAll(/arc[=:]\s*\{?\[(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]/g)].map((m) => m.slice(1).map(Number)); assert.equal(arcs.length, 5);
  for (const [r, a0, a1] of arcs) for (let i = 0; i <= 60; i++) { const a = a0 + ((a1 - a0) * i) / 60, x = Math.sin(a) * r, z = Math.cos(a) * r; assert.ok(walkable(x, z), `${r}: ${x.toFixed(1)}, ${z.toFixed(1)}`); for (const p of [JAY, START]) assert.ok(near([x, z], p) > 2, `${r} passes ${p}`); }
});

test("held straight at a bench or a flower bed she walks around it, and a wall still stops her", () => {
  const push = (x: number, z: number, way: XZ, secs: number) => { const w = { x, z, heading: 0, path: [], keys: new Set() } as unknown as Walker; for (let t = 0; t < secs; t += 1 / 60) { stride(w, way, 1 / 60, walkable); assert.ok(walkable(w.x, w.z), `${w.x}, ${w.z}`); } return w; };
  let tried = 0;
  for (const [x, z, r] of [...BEDS, ...BENCHES.map(({ at }): [number, number, number] => [...at, 0.8])]) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, way: XZ = [Math.sin(a), Math.cos(a)], from: XZ = [x - way[0] * (r + 1.5), z - way[1] * (r + 1.5)], past: XZ = [x + way[0] * (r + 1.5), z + way[1] * (r + 1.5)]; if (!walkable(...from) || !walkable(...past)) continue;
    const w = push(...from, way, 2.6), on = (w.x - x) * way[0] + (w.z - z) * way[1]; tried++; assert.ok(on > r, `stuck at the round thing at ${x}, ${z}, walking ${a.toFixed(2)}: ${on.toFixed(2)}`);
  }
  assert.ok(tried > 80, `${tried}`); const w = push(-28, 0, [1, 0], 0); assert.ok(w.x === -28);
  const wall = push(14, 26, [0, 1], 3); assert.ok(near([wall.x, wall.z], [14, 26]) < 9 && beyond(wall.x, wall.z) < 0, `${wall.x}, ${wall.z}`);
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

test("the café has four tables with somebody at each, under two parasols, and shows their faces to whoever comes in", () => {
  assert.equal(CAFE.tables.length, 4); assert.equal(CAFE.parasols.length, 2, "two parasols, no more (jay, 2026-12-30)"); assert.deepEqual(GUESTS.map((g) => g.key), ["host", "nietzsche", "confucius", "zhuangzi"]);
  const drawn = readFileSync(new URL("../app/live/town/cafe.tsx", import.meta.url), "utf8"); assert.match(drawn, /\.\.\.CAFE\.tables\.flatMap/); assert.match(drawn, /CAFE\.parasols\.map/);
  for (const [i, t] of CAFE.tables.entries()) {
    const { at, chair, guest } = seatAt(i); assert.ok(guest.x < t[0] && t[0] < chair.x, "the guest sits behind the table and Alice in front of it");
    // jay, 2026-12-31: at first only their backs were in sight. The camera stands 12.5 m behind where Alice starts (EYE.walk)
    const turned = (x: number, z: number) => { const a = Math.atan2(x - guest.x, z - guest.z) - guest.heading; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
    assert.ok(turned(START[0], START[1] + 12.5) < Math.PI / 4, `${GUESTS[i].key}'s face is in sight from the start`); assert.ok(turned(0, 0) < Math.PI / 5, "and from the fountain");
    for (const [a, b] of [[chair, guest], [guest, chair]]) assert.ok(near([a.x + Math.sin(a.heading) * 2.2, a.z + Math.cos(a.heading) * 2.2], [b.x, b.z]) < 1e-6, "they look at each other");
    assert.ok(inCafe(guest.x, guest.z, -0.3), `table ${i + 1} is on the lawn`); assert.ok(walkable(...at) && near(at, [chair.x, chair.z]) < 1.6, "she gets up onto open ground beside her chair");
    for (const [k, other] of CAFE.tables.entries()) if (k > i) assert.ok(near(t, other) > 3.5, "room between the tables"); for (const p of CAFE.parasols) for (const s of [chair, guest]) assert.ok(near(p, [s.x, s.z]) > 0.5, "nobody sits in a parasol's pole");
  }
  for (const g of GUESTS) assert.ok(existsSync(new URL(`../public/live/town/${g.key}.vrm`, import.meta.url)), g.key);
});

// jay, 2026-12-31: "한 건물로 합쳐줘" · 2026-12-30: "거래소도 명확해야할 것 같은데, 브릿지인지, 코인거래소인지"
test("the Exchange is one building with a counter for coins and one for stocks, says so, and leads to both real pages", async () => {
  const p = PLACES.find((x) => x.key === "exchange")!; assert.deepEqual([p.sign.ko, p.sign.en], ["거래소", "Exchange"]); assert.deepEqual([p.href, p.also?.href], ["/live/exchange", "/jyse"]);
  assert.match(p.blurb.ko, /코인 창구는 .*DEX.*주식 창구는 지어낸 증권거래소 JYSE.*브리지[가는] 아/); assert.match(p.blurb.en, /coin counter is .*DEX.*stock counter is JYSE, a make-believe stock exchange.*not a bridge/);
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"); assert.match(read("app/Nav.tsx"), /site\("token", "코인 거래소", "Coin Exchange"/); assert.match(read("app/Nav.tsx"), /href: "\/jyse"/); assert.match(read("app/live/exchange/page.tsx"), /코인 거래소/);
  const { ROOMS } = await import("../app/live/town/rooms.tsx"), { size: [w, d], blocks, spots } = ROOMS.exchange; assert.deepEqual(spots.map((s) => s.href), ["/jyse", "/live/exchange"]); assert.ok(spots[0].at[0] < 0 && spots[1].at[0] > 0, "stocks on the left, coins on the right");
  for (const s of spots) assert.ok(Math.abs(s.at[0]) < w / 2 && Math.abs(s.at[1]) < d / 2 && !blocks.some(([x0, z0, x1, z1]) => s.at[0] > x0 - 0.5 && s.at[0] < x1 + 0.5 && s.at[1] > z0 - 0.5 && s.at[1] < z1 + 0.5), `${s.key}: she can stand there`);
  assert.match(read("app/live/town/TownScene.tsx"), /key === "jyse" \? "exchange"/, "an old link to the stock exchange still opens it");
});

// The two model files that git doesn't have go up with a deploy and are never committed, and the font comes with its licence
test("the models that aren't ours to give away stay out of git, go up with a deploy and stop one that lacks them; the font files are there", () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), lines = (f: string) => read(f).split("\n");
  for (const n of ["jp", "kip"]) { assert.ok(lines(".gitignore").includes(`/public/live/town/${n}.bin`), n); assert.ok(lines(".gcloudignore").includes(`!public/live/town/${n}.bin`), n); assert.match(read("scripts/deploy.sh"), new RegExp(`for town in [^;]*\\b${n}\\b[^;]*; do\\n  if \\[ ! -s "public/live/town/\\$town\\.bin" \\]`), n); }
  const faces = [...read("app/globals.css").matchAll(/@font-face \{ font-family: "JTown"; src: url\("([^"]+)"\)/g)].map((m) => m[1]); assert.equal(faces.length, 3);
  for (const f of faces) assert.equal(readFileSync(new URL(`../public${f}`, import.meta.url)).subarray(0, 4).toString(), "wOF2", f);
  assert.match(read("public/live/town/pretendard-OFL.txt"), /SIL OPEN FONT LICENSE Version 1\.1/i);
});
