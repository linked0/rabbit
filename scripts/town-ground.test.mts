// Tests for the land round Wonderland's square (app/live/town/ground.ts, terrain.ts): the open sea south of it, the high Rabbit Hill behind it, the three ways up (the lift, the front path and the west path), and the field path on top.
//   npx tsx --test scripts/town-ground.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { CAMINO, CLIMB, FRAMES, GAPS, GATE, HILLS, HILLWAY, HILL_W, HOUSES, LAMPS, LIFT, PINES, SEA, SHORELINE, SHOREWAY, TALL, TOP_DEEP, TOWN, TRAIL, TREES, VIEWS, WAY_OUT, WIDE, WOODS, WOOD_CROWNS, boards, browH, browZ, heightAt, hidden, hike, hillAt, inland, liftAt, lowland, metres, offEdge, offPath, onTop, route, slopeAt, toGround, topHalf, viewAt, walkable } from "../app/live/town/ground.ts";
import { GROWS, POSTS } from "../app/live/town/heights.tsx";
import { AGORA, LANES, PLACES, SQUARE, START, beyond, doorOf, edgeAt, frontOf, inPlace } from "../app/live/town/places.ts";
import { highNet, lowNet, ribbon } from "../app/live/town/terrain.ts";
import { stride, type Walker } from "../app/live/town/walk.ts";

type XZ = [number, number];
const near = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const src = (f: string) => readFileSync(new URL(`../app/live/town/${f}`, import.meta.url), "utf8");
/** Every spot on the way from one place to another, 20 cm apart. */
const steps = (from: XZ, to: XZ, by = route) => { const out: XZ[] = []; let a = from; for (const b of by(from, to)) { const n = Math.max(1, Math.ceil(near(a, b) / 0.2)); for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); a = b; } return out; };
const stands = (x: number, z: number) => walkable(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => walkable(x + Math.sin((i * Math.PI) / 4) * 0.12, z + Math.cos((i * Math.PI) / 4) * 0.12));
const gets = (name: string, from: XZ, to: XZ, by = route) => { const way = steps(from, to, by); assert.ok(near(way.at(-1)!, to) < 1e-6, `${name} gets there`); for (const [x, z] of way) assert.ok(stands(x, z), `${name} steps off at ${x.toFixed(1)}, ${z.toFixed(1)}`); return way.reduce((m, p, i) => m + near(i ? way[i - 1] : from, p), 0); };
/** How high a net is drawn at a spot: the highest of its triangles there. */
const drawn = (g: ReturnType<typeof lowNet>) => {
  const p = g.getAttribute("position"), ix = g.getIndex()!, C = 6, cells = new Map<string, number[]>();
  for (let i = 0; i < ix.count; i += 3) { const v = [0, 1, 2].map((k) => ix.getX(i + k)), xs = v.map((n) => p.getX(n)), zs = v.map((n) => p.getZ(n)); for (let a = Math.floor(Math.min(...xs) / C); a <= Math.floor(Math.max(...xs) / C); a++) for (let b = Math.floor(Math.min(...zs) / C); b <= Math.floor(Math.max(...zs) / C); b++) { const k = `${a} ${b}`, had = cells.get(k); if (had) had.push(i); else cells.set(k, [i]); } }
  return (x: number, z: number) => { let top = -Infinity; for (const i of cells.get(`${Math.floor(x / C)} ${Math.floor(z / C)}`) ?? []) { const [a, b, c] = [0, 1, 2].map((k) => ix.getX(i + k)), ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) top = Math.max(top, u * p.getY(a) + v * p.getY(b) + (1 - u - v) * p.getY(c)); } return top; };
};
const view = (k: string) => VIEWS.find((v) => v.key === k)!;

// jay, 2027-01-01: "앨리스가 저 랜드 가장자리로 가면 원드랜드를 둘러써 바다를 볼수 있으면 좋겠어 … 그러면 잔디도 들어갈수 있겠지?"
test("the sea is round the island on every side but the hill's, and she can walk over the grass to the shore but not into the water", () => {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, d: XZ = [Math.sin(a), Math.cos(a)]; if (d[1] < -0.72) continue; // the hill and the heights behind it close the north
    let r = 40, dry = 0; while (r < 300 && heightAt(d[0] * r, d[1] * r) > SEA) { if (walkable(d[0] * r, d[1] * r)) dry = r; r += 0.5; }
    assert.ok(r < 300, `water at ${((a * 180) / Math.PI).toFixed(0)}°`);
    const last: XZ = [d[0] * (dry + 1.5), d[1] * (dry + 1.5)], steep = Math.hypot(heightAt(last[0] + 0.5, last[1]) - heightAt(last[0] - 0.5, last[1]), heightAt(last[0], last[1] + 0.5) - heightAt(last[0], last[1] - 0.5)) > 0.7; // where the hill itself falls into the sea, its side is too steep to go down
    assert.ok(r - dry < 11 || steep, `${((a * 180) / Math.PI).toFixed(0)}°: dry land to walk on reaches the shore (${dry} of ${r})`);
    for (let k = r; k < 310; k += 2) assert.ok(!walkable(d[0] * k, d[1] * k), "she doesn't walk on water");
  }
  for (const [x, z] of SHORELINE) assert.ok(Math.abs(heightAt(x, z) - SEA) < 0.1, `the shore on the map is the shore: ${heightAt(x, z).toFixed(2)} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  const swim = { x: 0, z: 70, heading: 0, path: [], keys: new Set() } as unknown as Walker; for (let t = 0; t < 12; t += 1 / 60) stride(swim, [0, 1], 1 / 60, walkable); assert.ok(swim.z > 75 && heightAt(swim.x, swim.z) > SEA, `held straight at the sea she stops on the beach: ${heightAt(swim.x, swim.z).toFixed(2)}`);
});

test("the square is flat, and nowhere that she can walk is the ground a wall", () => {
  for (let x = -37; x <= 37; x += 1.5) for (let z = -52; z <= 37; z += 1.5) if (beyond(x, z) < 1) assert.equal(heightAt(x, z), 0);
  for (const [x0, z0, x1, z1] of LANES) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) assert.ok(Math.abs(heightAt(x, z)) < 0.3);
  for (const p of PLACES) { const [x, z] = p.at; for (const a of [-1, 1]) for (const b of [-1, 1]) assert.ok(Math.abs(heightAt(x + (a * p.size[0]) / 2, z + (b * p.size[2]) / 2)) < 0.25, `${p.key} stands on level ground`); }
  let most = 0; for (let x = -150; x < 150; x += 1.5) for (let z = -314; z < 120; z += 1.5) if (walkable(x, z)) most = Math.max(most, Math.abs(heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), Math.abs(heightAt(x, z + 0.5) - heightAt(x, z - 0.5)));
  assert.ok(most < 1, `steepest: ${most.toFixed(2)} m a metre`); // 45°
});

// jay, 2027-01-01, with a picture of the hill behind the law office: "여기 언덕을 없애고 바로 바다가 보이도록 해주고", "탁트인 바다를 볼수 있는거라는거 잊지 말아"
test("south of the square nothing stands between her and the sea: no hill, no tree, no house, and the water begins close by", () => {
  for (let x = -24; x <= 24; x += 3) for (const aim of [-0.35, 0, 0.35]) { let water = 0; for (let m = 0; m < 75 && !water; m += 0.5) { const px = x + Math.sin(aim) * m, pz = 40 + Math.cos(aim) * m, y = heightAt(px, pz); if (y < SEA) water = m; else assert.ok(y < 1.3, `the ground is ${y.toFixed(1)} m high at ${px.toFixed(0)}, ${pz.toFixed(0)}`); } assert.ok(water, `water within 75 m of ${x}, 40`); }
  for (const [what, all] of [["a tree", TREES], ["a pine", PINES]] as [string, [number, number, number][]][]) for (const [x, z] of all) assert.ok(z < 32 || Math.abs(x) > 24 + (z - 30) * 1.1, `${what} before the sea at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  for (const { at: [x, z] } of HOUSES) assert.ok(z < 32 || Math.abs(x) > 24 + (z - 30) * 1.1, `a house before the sea at ${x.toFixed(0)}, ${z.toFixed(0)}`); for (const [x, z] of HILLS) assert.ok(z < 20 && Math.abs(x) > 70, "the low hills are left and right of the square");
  // the lookout is on the beach past the Town Hall, and the camera looks the way `yaw` says: away from it, out over the water
  const sea = view("sea"), hall = PLACES.find((p) => p.key === "townhall")!; assert.ok(near(sea.at, hall.at) < 45 && sea.at[1] > hall.at[1] + 15 && near(SHOREWAY.at(-1) as XZ, sea.at) < 2); assert.ok(gets("the way to the beach", START, sea.at) < 110);
  const ahead: XZ = [-Math.sin(sea.yaw), -Math.cos(sea.yaw)]; assert.ok(ahead[1] > 0.9, "south"); for (let m = 20; m < 160; m += 5) assert.ok(heightAt(sea.at[0] + ahead[0] * m, sea.at[1] + ahead[1] * m) < SEA, `water ${m} m ahead`);
});

// jay, 2027-01-01: "그 언덕으로 토끼 절벽 부분에 대체해줘 … 좀 막힌 느낌이라서", "언덕을 좀 높게해서 사용자가 스퀘어에 집중하도록", "우리느 지금 토끼 절벽 자리에 토끼 언덕을 만드는거구"
test("Rabbit Hill stands behind the square where the cliff was: high, all along, grass from its foot to its brow, and the rock with the rabbit's face is gone", () => {
  for (let x = -90; x <= 90; x += 5) assert.ok(browH(x) > 26 && heightAt(x, browZ(x) + 0.01) > 26, `${browH(x).toFixed(0)} m at ${x}`); for (const [, , h] of HILLS) assert.ok(h < 12, "no other hill is half as high");
  for (const p of PLACES) assert.ok(Math.abs(hillAt(...p.at)) < 0.01, `${p.key} isn't on its slope`); let most = 0; for (let x = -60; x <= 60; x += 2) for (let z = browZ(x); z < -45; z += 1) most = Math.max(most, slopeAt(x, z)); assert.ok(most < 1.4, `a slope, not a wall: ${most.toFixed(2)} m a metre`);
  const low = lowNet(), p = low.getAttribute("position"), c = low.getAttribute("color"); let green = 0; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (hillAt(x, z) < 0.1 || onTop(x, z) || y < 6 || Math.abs(x) > 90) continue; green++; assert.ok(c.getY(i) > c.getX(i) && c.getY(i) > c.getZ(i) * 1.4, `green at ${x}, ${z}`); } assert.ok(green > 500, `${green}`);
  assert.ok(!existsSync(new URL("../app/live/town/cliff.tsx", import.meta.url))); for (const f of ["TownScene.tsx", "hud.tsx", "nearby.ts", "npcs.ts", "pilgrims.ts", "places.ts", "page.tsx"]) { const said = src(f).replace(/^\s*\/\/.*$/gm, "").replace(/\/\/ .*$/gm, ""); assert.doesNotMatch(said, /절벽|cliff/i, `${f} still tells of a cliff`); }
  for (const [x, z, h] of HILLS) { const top = toGround(x, z); assert.ok(near(top, [x, z]) < 3, `${x}, ${z}`); assert.ok(heightAt(...top) > h * 0.75, `${x}, ${z} is ${heightAt(...top).toFixed(1)} m high`); assert.ok(gets(`the hill at ${x}, ${z}`, START, top) < near(START, top) * 1.7 + 10); }
});

test("Rabbit Hill keeps twenty trees on the crest and an open slope below", () => {
  const hill = [...PINES, ...TREES].filter(([x, z]) => hillAt(x, z) >= 0.15);
  assert.equal(hill.length, 20);
  for (const [x, z, size] of hill) {
    assert.ok(z >= browZ(x) && z <= browZ(x) + 4);
    assert.ok(offEdge(x, z) > 2.6 * size, "branches clear the walking paths");
    assert.ok(!walkable(x, z), "the trunk blocks walking at its new position");
  }
});

// jay, 2027-01-01 with a picture of the cliff's end floating over the grass: "이 단차 공간을 잘 이어줘"
test("no gap and no step where the slope meets the heights, and the heights run down into the sea at both sides", () => {
  const low = lowNet(), high = highNet(), on = drawn(low), over = drawn(high); for (const g of [low, high]) g.computeBoundingBox();
  for (let x = -HILL_W + 1; x < HILL_W; x += 1) { const z = browZ(x); assert.ok(Math.abs(heightAt(x, z + 0.02) - heightAt(x, z - 0.02)) < 0.1, `a step at ${x}`); for (const d of [0.5, 2, 5, 9]) assert.ok(lowland(x, z - d) < heightAt(x, z - d) + 0.01, `the slope's net shows through the heights at ${x}, ${d} m in`); }
  for (let x = -130; x <= 130; x += 2.3) for (const d of [-1.2, -0.3, 0.3, 1.2]) { const z = browZ(x) + d, y = Math.max(on(x, z), over(x, z)); assert.ok(Math.abs(y - heightAt(x, z)) < 0.3, `drawn ${(y - heightAt(x, z)).toFixed(2)} m off at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  assert.ok(low.boundingBox!.min.x < -HILL_W && low.boundingBox!.max.x > HILL_W, "the slope's net is as wide as the hill"); for (const d of [5, 60, 150, 250]) for (const k of [-1, 1]) { const x = k * topHalf(d); assert.ok(heightAt(x, browZ(x) - d) < SEA, `the heights end under the sea ${d} m in`); } assert.ok(high.boundingBox!.min.z < browZ(0) - TOP_DEEP + 1);
});

// jay, 2027-01-01: "리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘"
test("the lift leads up the hill: the path from the square ends at it, its floor never touches the slope, and she steps off on the field path", () => {
  assert.ok(walkable(...LIFT.low) && walkable(...LIFT.top)); assert.ok(!onTop(...LIFT.low) && onTop(...LIFT.top)); assert.ok(!walkable(...LIFT.at) && !walkable(...LIFT.end), "she doesn't walk through its floor");
  assert.ok(heightAt(...LIFT.top) - heightAt(...LIFT.low) > 28 && heightAt(...LIFT.low) < 2); assert.ok(near(TRAIL.at(-1) as XZ, LIFT.low) < 1 && near(CAMINO[0] as XZ, LIFT.top) < 3);
  assert.ok(gets("the way to the lift", START, LIFT.low) < 140); for (const p of PLACES) gets(`${p.key} to the lift`, doorOf(p), LIFT.low);
  let was = liftAt(0); assert.ok(near([was.x, was.z], LIFT.at) < 1e-6 && near([liftAt(1).x, liftAt(1).z], LIFT.end) < 1e-6);
  for (let i = 0; i <= 200; i++) { const at = liftAt(i / 200); for (let a = 0; a < 16; a++) for (const r of [0, LIFT.r * 0.6, LIFT.r]) { const t = (a / 16) * Math.PI * 2, x = at.x + Math.sin(t) * r, z = at.z + Math.cos(t) * r; assert.ok(at.y > heightAt(x, z) - 0.02, `its floor is ${(heightAt(x, z) - at.y).toFixed(2)} m in the grass at ${i / 2}%`); } assert.ok(at.y - was.y > -0.12 && at.y - was.y < 0.6, `it goes up evenly, at ${i / 2}%: ${(at.y - was.y).toFixed(2)}`); was = at; }
  for (const [end, up] of [[LIFT.at, 0], [LIFT.end, 1]] as [XZ, number][]) assert.ok(Math.abs(liftAt(up).y - heightAt(...end)) < 0.4, "and it waits at the height of the ground");
  const scene = src("TownScene.tsx"), ride = scene.slice(scene.indexOf("function ride("), scene.indexOf("function ride(") + 3200); assert.match(ride, /r\.stage = "ride"; r\.t = 0; v\.to = Math\.PI/, "the camera turns to the south, where the square is, for the whole ride"); assert.match(scene, /w\.ride\?\.stage === "ride"\) return;|ride\?\.stage === "ride"\) return/, "and can't be turned away by mistake");
  // in the middle of each red beam there is no room for the camera, and beside it there is
  for (const at of FRAMES) { const x = LIFT.at[0], g = heightAt(x, at); assert.ok(hidden(x, g + 4.5, at), "the camera stays out of the beam"); assert.ok(!hidden(x, g + 4.5, at + (at > -80 ? 4 : -4)), "but not away from it"); }
});

test("a way over the land never goes through a lamp, a tree, a house or a shop, wherever it starts and ends", () => {
  const spots: XZ[] = []; for (let a = 0; a < 14; a++) for (const r of [46, 62, 80]) { const t = a * 0.449 + r, at = toGround(Math.sin(t) * r, Math.cos(t) * r); if (!onTop(...at) && hillAt(...at) < 0.05 && near(at, [Math.sin(t) * r, Math.cos(t) * r]) < 6) spots.push(at); }
  assert.ok(spots.length > 30, `${spots.length}`); for (const [i, from] of spots.entries()) for (const hop of [7, 16, 25]) gets(`${from.map((v) => v.toFixed(0))}`, from, spots[(i + hop) % spots.length]);
  // on both sides of every lamp and trunk, straight through it
  for (const { x, z } of LAMPS) for (let k = 0; k < 4; k++) { const t = k * 0.785, a: XZ = [x + Math.sin(t) * 2.2, z + Math.cos(t) * 2.2], b: XZ = [x - Math.sin(t) * 2.2, z - Math.cos(t) * 2.2]; if (walkable(...a) && walkable(...b)) gets(`round the lamp at ${x.toFixed(1)}, ${z.toFixed(1)}`, a, b); }
});

// jay, 2027-01-01: "산티아고 가는 저 아름다운 들길을 보여주고"
test("on top the path runs through the fields to the town with the two towers, and nothing tall stands on it or hides the cathedral", () => {
  assert.ok(gets("the field path", LIFT.top, toGround(...(CAMINO.at(-1) as XZ))) < 260); for (const [x, z] of CAMINO) assert.ok(onTop(x, z) && offPath(x, z) < 0.01);
  assert.ok(near(CAMINO.at(-1) as XZ, TOWN) < 30, "it ends at the town"); for (const [x, z] of [...TALL]) assert.ok(offPath(x, z) > 2, `a poplar on the path at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  const camino = view("camino"), eye: XZ = [camino.at[0] + Math.sin(camino.yaw) * camino.back, camino.at[1] + Math.cos(camino.yaw) * camino.back], l = near(eye, TOWN);
  for (const [x, z] of TALL) { const t = ((x - eye[0]) * (TOWN[0] - eye[0]) + (z - eye[1]) * (TOWN[1] - eye[1])) / l; if (t > 2 && t < l - 30) { const side = Math.abs((x - eye[0]) * (TOWN[1] - eye[1]) - (z - eye[1]) * (TOWN[0] - eye[0])) / l; assert.ok(side > 1.4, `a poplar before the cathedral at ${x.toFixed(0)}, ${z.toFixed(0)}: ${side.toFixed(1)} m off the line`); } }
  for (const v of VIEWS) { const at = toGround(...v.at); assert.ok(near(at, v.at) < 0.5, `${v.key}: she can stand there`); assert.equal(viewAt(...v.at)?.key, v.key); assert.ok(!hidden(v.at[0] + Math.sin(v.yaw) * v.back, heightAt(...v.at) + v.y, v.at[1] + Math.cos(v.yaw) * v.back), `${v.key}: the camera isn't in the ground`); }
  for (const x of [-60, 0, 60]) assert.ok(Math.abs(x) < topHalf(100) - 6 && walkable(...toGround(x, -210)), "the fields are open on both sides of it");
});

// jay, 2027-01-01: "원래 정산소 자리는 그 뒤쪽으로 나아갈수 있는 통로로 만들어줘"
test("there are ways out to the grass all round, and no lamp, tree or house in front of a shop, in a passage or on a path", () => {
  const wide = GAPS.filter((g) => g.wide > WAY_OUT); assert.ok(wide.length >= 8, `${wide.length}`); for (const { s } of wide) { const a = edgeAt(s, -1.5), b = edgeAt(s, 15); gets(`out at ${s.toFixed(0)}`, toGround(a.x, a.z), toGround(b.x, b.z)); }
  const things: [string, number, number][] = [...LAMPS.map(({ x, z }): [string, number, number] => ["a lamp", x, z]), ...TREES.map(([x, z]): [string, number, number] => ["a tree", x, z]), ...PINES.map(([x, z]): [string, number, number] => ["a pine", x, z]), ...HOUSES.map(({ at: [x, z] }): [string, number, number] => ["a house", x, z])];
  for (const [what, x, z] of things) {
    for (const p of PLACES) { const dx = x - p.at[0], dz = z - p.at[1], across = dx * Math.cos(p.turn) - dz * Math.sin(p.turn), out = dx * Math.sin(p.turn) + dz * Math.cos(p.turn) - p.size[2] / 2; assert.ok(!inPlace(p, x, z, 0.2) && !(out > 0 && out < 8 && Math.abs(across) < frontOf(p).w / 2 - 0.3), `${what} at ${x.toFixed(1)}, ${z.toFixed(1)} stands before ${p.key}`); }
    assert.ok(!LANES.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1), `${what} in the passage`); assert.ok(offPath(x, z) > (what === "a lamp" ? 0.9 : 2), `${what} on a path at ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.ok(heightAt(x, z) > SEA + 0.5, `${what} in the sea`); assert.ok(near([x, z], AGORA.at) > AGORA.r, `${what} in the Agora`);
  }
  for (const [x, z] of [...TRAIL, ...SHOREWAY, ...HILLWAY] as XZ[]) assert.ok(stands(x, z) || near([x, z], LIFT.low) < 1, `the path at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(SQUARE.half > 30);
});

// jay, 2027-01-01: "우리가 리프트가 있기는 하지만, 자연스럽게 연결해서 올라갈수 있으면 좋을것 같은데", "걸어서 올라갈 수 있도록 말야"
test("she can walk up the hill: by the front path to the lookout or round the west side, over the brow to the field path, and down again", () => {
  const top = LIFT.top as XZ, up = gets("up the front", START, top, hike); assert.ok(up < 250, `${up.toFixed(0)} m`); assert.ok(Math.abs(gets("down again", top, START, hike) - up) < 30); assert.ok(Math.abs(metres(START, hike(START, top)) - up) < 1);
  for (const p of PLACES) for (const k of ["town", "ridge"]) gets(`${p.key} to the ${k} lookout`, doorOf(p), view(k).at, hike); gets("the cathedral", START, toGround(...(CAMINO.at(-1) as XZ)), hike); gets("from the beach", view("sea").at, view("camino").at, hike); gets("just over the brow", [GATE[0] + 2, GATE[1] + 5], [GATE[0] - 2, GATE[1] - 6], hike);
  for (const to of [view("town").at, view("ridge").at]) { let was = heightAt(...START), most = 0; for (const at of steps(START, to, hike)) { const y = heightAt(...at); most = Math.max(most, Math.abs(y - was)); was = y; } assert.ok(most < 0.21, `no step on the way: ${most.toFixed(2)} m in 20 cm`); }
  const bank = PLACES.find((p) => p.key === "wallet")!, by = hike(doorOf(bank), view("ridge").at), from = (way: XZ[]) => by.filter((p) => way.some((q) => near(p, q) < 0.5)).length; assert.ok(from(CLIMB) > 5 && from(HILLWAY) < 3, "from the west side of the square she takes the west way"); const front = hike(START, view("town").at); assert.ok(front.filter((p) => HILLWAY.some((q) => near(p, q) < 0.5)).length > 5, "and from the fountain the front one");
  assert.ok(near(HILLWAY[0] as XZ, [0, -52]) < 2 && onTop(...(HILLWAY.at(-1) as XZ)) && near(CLIMB[0], START) < 50 && CLIMB.some((p) => near(p, GATE) < 1) && offPath(...top) < 3);
  for (const way of [CLIMB, HILLWAY] as XZ[][]) for (const [i, p] of way.entries()) { assert.ok(stands(...p), `the path at ${p.map((v) => v.toFixed(0))}`); if (i) assert.ok(Math.abs(heightAt(...p) - heightAt(...way[i - 1])) / near(p, way[i - 1]) < 0.8, `not too steep to walk up at ${p.map((v) => v.toFixed(0))}`); }
});

test("the brow is no fence: she crosses it wherever the slope lets her, and a picture of her never jumps there", () => {
  let over = 0; const at = new Set<number>(); for (let x = -130; x <= 130; x += 0.5) for (let d = -1.5; d < 1.5; d += 0.5) { const z = browZ(x) + d; if (!walkable(x, z) || !walkable(x, z + 0.5) || onTop(x, z) === onTop(x, z + 0.5)) continue; over++; at.add(Math.round(x / 10)); assert.ok(Math.abs(heightAt(x, z) - heightAt(x, z + 0.5)) < 0.5, `a step at ${x}, ${z.toFixed(1)}`); }
  assert.ok(over > 250, `${over}`); for (let x = -9; x <= 9; x++) assert.ok(at.has(x), `closed at ${x * 10}`);
});

test("the paths lie on the ground that is drawn, and no tree or house stands on the way up or hangs over it", () => {
  const low = drawn(lowNet()), high = drawn(highNet());
  for (const [name, way, w] of [["the way up", CLIMB, WIDE.climb], ["the field path", CAMINO, WIDE.camino], ["the path to the lift", TRAIL, WIDE.trail], ["the front path up the hill", HILLWAY, WIDE.hill], ["the path to the beach", SHOREWAY, WIDE.shore]] as [string, XZ[], number[]][]) {
    assert.equal(w.length, way.length);
    const path = drawn(ribbon(way, w)); let seen = 0;
    for (let i = 1; i < way.length; i++) for (const t of [0, 0.25, 0.5, 0.75]) { const [a, b] = way[i - 1], [c, d] = way[i], l = near(way[i - 1], way[i]); for (const k of [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45]) { const s = k * w[i - 1], x = a + (c - a) * t - ((d - b) / l) * s, z = b + (d - b) * t + ((c - a) / l) * s, y = path(x, z), g = Math.max(low(x, z), high(x, z)); if (y < -99) continue; seen++; assert.ok(g - y < 0.02, `${name}: ${(g - y).toFixed(2)} m of grass over it at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(g - heightAt(x, z) < 0.2, `${name}: her feet go ${(g - heightAt(x, z)).toFixed(2)} m into the ground at ${x.toFixed(0)}, ${z.toFixed(0)}`); } }
    assert.ok(seen > way.length * 20, `${name}: ${seen} spots looked at`);
  }
  const clear = (x: number, z: number) => Math.min(...[...CLIMB, ...HILLWAY].map((p) => near(p, [x, z]))); for (const [x, z] of [...TREES, ...PINES, ...TALL]) assert.ok(clear(x, z) > 2, `a tree on the way up at ${x.toFixed(0)}, ${z.toFixed(0)}`); for (const { at } of HOUSES) assert.ok(clear(...(at as XZ)) > 6);
  assert.ok(WOODS.length > 120); for (const [x, z] of WOODS) assert.ok(clear(x, z) > 8.5, `the woods come too near at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  for (const [x, z] of WOOD_CROWNS) assert.ok(hidden(x, heightAt(x, z) + 6, z), "the camera doesn't go in among their leaves"); assert.ok(!hidden(CLIMB.at(-20)![0], heightAt(...CLIMB.at(-20)!) + 4, CLIMB.at(-20)![1]));
});

// jay, 2027-01-01, with a picture of the field path, flowers growing over its edge: "길이 좁아서 좀 답답하네", "세배로 넓게 해줘"
test("the field path is three times as wide as it was, all of it can be walked on, and nothing grows or stands on it", () => {
  const at = (way: XZ[], wide: number[], i: number, k: number): XZ => { const [a, b] = way[i - 1], [c, d] = way[i + 1], l = near(way[i - 1], way[i + 1]); return [way[i][0] - ((d - b) / l) * wide[i] * k, way[i][1] + ((c - a) / l) * wide[i] * k]; };
  for (const w of WIDE.camino.slice(9)) assert.ok(w >= 2.9 * 3 - 0.01, `${w}`); const top = CLIMB.findIndex((p) => onTop(...p)); for (const w of WIDE.climb.slice(top + 11)) assert.ok(w >= 8.7 - 0.01); for (const w of WIDE.climb.slice(9)) assert.ok(w >= 2.6 * 2 - 0.01);
  assert.ok(WIDE.climb[0] < 3 && WIDE.camino[0] < 3, "narrow between the shops and where the lift's bridge ends"); for (const wide of Object.values(WIDE)) for (const [i, w] of wide.entries()) if (i) assert.ok(Math.abs(w - wide[i - 1]) < 1.2, "it widens little by little");
  for (const [way, wide, to] of [[CLIMB, WIDE.climb, CLIMB.length - 1], [CAMINO, WIDE.camino, 92]] as [XZ[], number[], number][]) for (let i = 1; i < to; i++) for (const k of [-0.48, -0.25, 0.25, 0.48]) { const p = at(way, wide, i, k); assert.ok(walkable(...p), `she can't walk at ${p.map((v) => v.toFixed(0))}`); assert.ok(offEdge(...p) < 0, "it is on the path"); }
  assert.ok(Math.abs(offEdge(...at(CAMINO, WIDE.camino, 40, 0.5 + 1 / 8.7)) - 1) < 0.15, "a metre beside it"); const grown = Object.entries(GROWS).flatMap(([kind, list]) => list.map((g) => ({ kind, at: g.at }))); assert.ok(grown.length > 1000, `${grown.length}`);
  for (const { kind, at: [x, , z] } of grown) assert.ok(offEdge(x, z) > 0.55, `${kind} on the path at ${x.toFixed(0)}, ${z.toFixed(0)}`); for (const { at: [x, , z] } of POSTS) assert.ok(offEdge(x, z) > 0.4 && offEdge(x, z) < 1.2, `a stone post ${offEdge(x, z).toFixed(1)} m beside it`);
  for (const [x, z] of [...TALL, ...WOODS, ...TREES, ...PINES]) assert.ok(offEdge(x, z) > 1.3, `a tree at ${x.toFixed(0)}, ${z.toFixed(0)}: ${offEdge(x, z).toFixed(1)}`);
});

// jay, 2027-01-01: "지금 리프트 타기가 너무 어렵거든... 일단 리프트 영역의 어떤 일부라도 누르면 탑승 상태가 되도록 해줘", "리프트 가드 높이도 좀 높게 해줘 잘보이게", "리프트 색깔이 눈에 띄도록 보색으로 해주고"
test("she gets on the lift from any side when she walks at it, and not when she walks past; its guard is high and it is red before the green hill", () => {
  const [x, z] = LIFT.at as XZ, r = LIFT.r + 0.7; for (let a = -1.6; a <= 1.6; a += 0.2) { const p: XZ = [x + Math.sin(a) * r, z + Math.cos(a) * r], to = Math.atan2(x - p[0], z - p[1]); assert.ok(boards(...p, to, false), `walking at it from ${a.toFixed(1)}`); if (near(p, LIFT.low) > 1.3) { assert.ok(!boards(...p, to + Math.PI, false), "not when she walks away"); assert.ok(!boards(...p, to + Math.PI / 2, false), "nor past it"); } }
  assert.ok(boards(...(LIFT.low as XZ), 2, false) && boards(...(LIFT.top as XZ), 2, true), "on the step it doesn't matter which way she looks"); assert.ok(!boards(x, z + 9, Math.PI, false), "nor from far away"); assert.ok(!boards(...(LIFT.low as XZ), Math.PI, true), "the step below is not the step above");
  const lift = src("lift.tsx"), num = (k: string) => Number(new RegExp(`${k} = ([\\d.]+)`).exec(lift)?.[1]), hue = (k: string) => { const h = { h: 0, s: 0, l: 0 }; new THREE.Color(new RegExp(`${k} = "(#\\w{6})"`).exec(lift)![1]).getHSL(h); return h; };
  assert.ok(num("GUARD") > 1.5 && num("GUARD") < 2, "up to her chest, and she still looks over it"); for (const k of ["FRAME", "RAIL"]) { const { h, s } = hue(k); assert.ok((h > 0.94 || h < 0.04) && s > 0.6, `${k}: ${h.toFixed(2)}`); } assert.match(lift, /onClick=\{\(e: ThreeEvent<MouseEvent>\) => \{ if \(e\.delta > 8\) return; e\.stopPropagation\(\); onPick\(\); \}\}/);
});
