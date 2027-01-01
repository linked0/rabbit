// Tests for the land round Wonderland's square (app/live/town/ground.ts, terrain.ts): the island with the sea round it, the hills, the cliff, the lift up it, and the field path on top.
//   npx tsx --test scripts/town-ground.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CAMINO, CLIFF_W, GAPS, HILLS, HILLWAY, HOUSES, LAMPS, LIFT, PINES, SEA, SHORELINE, TALL, TOP_DEEP, TOWN, TRAIL, TREES, VIEWS, WAY_OUT, cliffZ, heightAt, hidden, inland, lowland, offPath, onTop, route, toGround, topHalf, viewAt, walkable } from "../app/live/town/ground.ts";
import { AGORA, LANES, PLACES, SQUARE, START, beyond, doorOf, edgeAt, frontOf, inPlace } from "../app/live/town/places.ts";
import { WALL, highNet, lowNet, wallNet } from "../app/live/town/terrain.ts";
import { stride, type Walker } from "../app/live/town/walk.ts";

type XZ = [number, number];
const near = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const src = (f: string) => readFileSync(new URL(`../app/live/town/${f}`, import.meta.url), "utf8");
/** Every spot on the way from one place to another, 20 cm apart. */
const steps = (from: XZ, to: XZ) => { const out: XZ[] = []; let a = from; for (const b of route(from, to)) { const n = Math.max(1, Math.ceil(near(a, b) / 0.2)); for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); a = b; } return out; };
const stands = (x: number, z: number) => walkable(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => walkable(x + Math.sin((i * Math.PI) / 4) * 0.12, z + Math.cos((i * Math.PI) / 4) * 0.12));
const gets = (name: string, from: XZ, to: XZ) => { const way = steps(from, to); assert.ok(near(way.at(-1)!, to) < 1e-6, `${name} gets there`); for (const [x, z] of way) assert.ok(stands(x, z), `${name} steps off at ${x.toFixed(1)}, ${z.toFixed(1)}`); return way.reduce((m, p, i) => m + near(i ? way[i - 1] : from, p), 0); };
const view = (k: string) => VIEWS.find((v) => v.key === k)!;

// jay, 2027-01-01: "앨리스가 저 랜드 가장자리로 가면 원드랜드를 둘러써 바다를 볼수 있으면 좋겠어 … 그러면 잔디도 들어갈수 있겠지?"
test("the sea is round the island on every side but the cliff's, and she can walk over the grass to the shore but not into the water", () => {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, d: XZ = [Math.sin(a), Math.cos(a)]; if (d[1] < -0.72) continue; // the cliff closes the north
    let r = 40, dry = 0; while (r < 170 && heightAt(d[0] * r, d[1] * r) > SEA && !onTop(d[0] * r, d[1] * r)) { if (walkable(d[0] * r, d[1] * r)) dry = r; r += 0.5; }
    assert.ok(r < 170, `water at ${((a * 180) / Math.PI).toFixed(0)}°`); assert.ok(r - dry < 11, `${((a * 180) / Math.PI).toFixed(0)}°: dry land to walk on reaches the shore (${dry} of ${r})`);
    for (let k = r; k < 180; k += 2) assert.ok(onTop(d[0] * k, d[1] * k) || !walkable(d[0] * k, d[1] * k), "she doesn't walk on water");
  }
  for (const [x, z] of SHORELINE) assert.ok(Math.abs(inland(x, z)) < 0.5, "the shore on the map is the shore");
  const swim = { x: 0, z: 100, heading: 0, path: [], keys: new Set() } as unknown as Walker; for (let t = 0; t < 12; t += 1 / 60) stride(swim, [0, 1], 1 / 60, walkable); assert.ok(heightAt(swim.x, swim.z) > SEA, `held straight at the sea she stops on the beach: ${heightAt(swim.x, swim.z).toFixed(2)}`);
});

test("the square is flat, and nowhere that she can walk is the ground a wall", () => {
  for (let x = -37; x <= 37; x += 1.5) for (let z = -52; z <= 37; z += 1.5) if (beyond(x, z) < 1) assert.equal(heightAt(x, z), 0);
  for (const [x0, z0, x1, z1] of LANES) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) assert.ok(Math.abs(heightAt(x, z)) < 0.3);
  for (const p of PLACES) { const [x, z] = p.at; for (const a of [-1, 1]) for (const b of [-1, 1]) assert.ok(Math.abs(heightAt(x + (a * p.size[0]) / 2, z + (b * p.size[2]) / 2)) < 0.25, `${p.key} stands on level ground`); }
  let most = 0; for (let x = -150; x < 150; x += 1.5) for (let z = -314; z < 120; z += 1.5) if (walkable(x, z) && onTop(x - 0.5, z - 0.5) === onTop(x + 0.5, z + 0.5)) most = Math.max(most, Math.abs(heightAt(x + 0.5, z) - heightAt(x - 0.5, z)), Math.abs(heightAt(x, z + 0.5) - heightAt(x, z - 0.5)));
  assert.ok(most < 1, `steepest: ${most.toFixed(2)} m a metre`); // 45°
});

// jay, 2027-01-01: "언덕을 올라가거나 하면서 말야 토끼 절벽도 올라갈수 있도록 하구"
test("she can walk up every hill, and the one behind the law office looks out over the open sea", () => {
  for (const [x, z, h] of HILLS) { const top = toGround(x, z); assert.ok(near(top, [x, z]) < 3, `${x}, ${z}`); assert.ok(heightAt(...top) > h * 0.75, `${x}, ${z} is ${heightAt(...top).toFixed(1)} m high`); assert.ok(gets(`the hill at ${x}, ${z}`, START, top) < near(START, top) * 1.7 + 10); }
  const sea = view("sea"), law = PLACES.find((p) => p.key === "jlex")!; assert.equal(Math.max(...HILLS.map((h) => h[2])), HILLS[0][2], "the highest"); assert.ok(near(sea.at, [HILLS[0][0], HILLS[0][1]]) < 4); assert.ok(beyond(...sea.at) > 20 && near(sea.at, law.at) < 45 && near(sea.at, [0, 0]) > near(law.at, [0, 0]), "behind the law office");
  // the camera looks the way `yaw` says: away from it, out over the water
  const ahead: XZ = [-Math.sin(sea.yaw), -Math.cos(sea.yaw)], far = (m: number): XZ => [sea.at[0] + ahead[0] * m, sea.at[1] + ahead[1] * m]; assert.ok(heightAt(...far(70)) < SEA && heightAt(...far(110)) < SEA, "water ahead"); let hi = 0; for (let m = 4; m < 70; m += 1) hi = Math.max(hi, heightAt(...far(m))); assert.ok(hi < heightAt(...sea.at) + 0.5, "nothing in the way");
});

// jay, 2027-01-01 with a picture of the cliff's end floating over the grass: "이 단차 공간을 잘 이어줘"
test("no gap between the cliff and the land: its foot goes into the ground or the sea all along, its edge meets the heights, and both ends turn the corner and run back", () => {
  const wall = wallNet().getAttribute("position"), low = lowNet(), high = highNet(); let corners = 0;
  for (const g of [low, high]) { g.computeBoundingBox(); assert.ok(g.boundingBox); }
  for (let i = 0; i < wall.count; i++) { const y = wall.getY(i); if (y > -2.5) continue; corners++; const x = wall.getX(i), z = wall.getZ(i); assert.ok(y < Math.min(SEA - 1, lowland(x, z) - 1), `the foot at ${x.toFixed(0)}, ${z.toFixed(0)} is ${y.toFixed(1)}, the ground ${lowland(x, z).toFixed(1)}`); }
  assert.ok(corners > WALL.length, `${corners}`);
  for (const [i, { x, z, nx, nz }] of WALL.entries()) { assert.ok(Math.abs(Math.hypot(nx, nz) - 1) < 1e-6); if (i) assert.ok(near([x, z], [WALL[i - 1].x, WALL[i - 1].z]) < 22, "no hole in the line"); }
  const ends = [WALL[0], WALL.at(-1)!]; for (const e of ends) assert.ok(e.side && Math.abs(Math.abs(e.x) - topHalf(TOP_DEEP)) < 1 && Math.abs(cliffZ(e.x) - TOP_DEEP - e.z) < 1, "it runs back as far as the heights do");
  // the low land goes on under the rock, and the heights start at its edge
  for (let x = -CLIFF_W; x <= CLIFF_W; x += 2) { const z = cliffZ(x); assert.ok(heightAt(x, z - 0.1) - heightAt(x, z + 0.1) > 30, "a cliff"); low.boundingBox!.min.z < z - 1 || assert.fail(`the land stops before the rock at ${x}`); }
  assert.ok(low.boundingBox!.min.x < -CLIFF_W && low.boundingBox!.max.x > CLIFF_W, "the land's net is wider than the cliff"); assert.ok(high.boundingBox!.max.z >= cliffZ(0) - 4, "the heights reach the edge");
  const edge = (x: number, z: number) => { const g = high.getAttribute("position"); let d = Infinity; for (let i = 0; i < g.count; i++) d = Math.min(d, Math.hypot(g.getX(i) - x, g.getZ(i) - z)); return d; };
  for (const w of WALL) assert.ok(edge(w.x, w.z) < 7, `the heights end ${edge(w.x, w.z).toFixed(1)} m short of the edge at ${w.x.toFixed(0)}, ${w.z.toFixed(0)}`);
});

// jay, 2027-01-01: "토끼 절벽에서 절벽 위로 올라갈때, 리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘"
test("only the lift leads up the cliff: the path from the square ends at it, and she steps off on the field path", () => {
  assert.ok(walkable(...LIFT.low) && walkable(...LIFT.top)); assert.ok(!onTop(...LIFT.low) && onTop(...LIFT.top)); assert.ok(!walkable(...LIFT.at), "she doesn't walk through its floor");
  assert.ok(Math.abs(LIFT.at[0]) > 10 && Math.abs(LIFT.at[0]) < 24, "beside the rabbit's face"); assert.ok(Math.abs(heightAt(...LIFT.top) - LIFT.up) < 0.5 && heightAt(...LIFT.low) < 2); assert.ok(near(TRAIL.at(-1) as XZ, LIFT.low) < 1 && near(CAMINO[0] as XZ, LIFT.top) < 3);
  assert.ok(gets("the way to the lift", START, LIFT.low) < 140); for (const p of PLACES) gets(`${p.key} to the lift`, doorOf(p), LIFT.low);
  for (let x = -CLIFF_W; x <= CLIFF_W; x += 0.5) for (let d = -2.9; d <= 2.1; d += 0.5) assert.ok(!walkable(x, cliffZ(x) - d), `the edge at ${x}`); // nobody falls off it or climbs it
  const scene = src("TownScene.tsx"), ride = scene.slice(scene.indexOf("function ride("), scene.indexOf("function ride(") + 3200); assert.match(ride, /r\.stage = "ride"; r\.t = 0; v\.to = Math\.PI/, "the camera turns to the south, where the square is, for the whole ride"); assert.match(scene, /w\.ride\?\.stage === "ride"\) return;|ride\?\.stage === "ride"\) return/, "and can't be turned away by mistake");
  assert.match(scene, /lift\.y = up \? HIGH : LOW/, "the floor waits on her level");
});

test("a way over the land never goes through a lamp, a tree, a house or a shop, wherever it starts and ends", () => {
  const spots: XZ[] = []; for (let a = 0; a < 14; a++) for (const r of [46, 62, 80]) { const t = a * 0.449 + r, at = toGround(Math.sin(t) * r, Math.cos(t) * r); if (!onTop(...at) && near(at, [Math.sin(t) * r, Math.cos(t) * r]) < 6) spots.push(at); }
  assert.ok(spots.length > 30, `${spots.length}`); for (const [i, from] of spots.entries()) for (const hop of [7, 16, 25]) gets(`${from.map((v) => v.toFixed(0))}`, from, spots[(i + hop) % spots.length]);
  // on both sides of every lamp and trunk, straight through it
  for (const { x, z } of LAMPS) for (let k = 0; k < 4; k++) { const t = k * 0.785, a: XZ = [x + Math.sin(t) * 2.2, z + Math.cos(t) * 2.2], b: XZ = [x - Math.sin(t) * 2.2, z - Math.cos(t) * 2.2]; if (walkable(...a) && walkable(...b)) gets(`round the lamp at ${x.toFixed(1)}, ${z.toFixed(1)}`, a, b); }
});

// jay, 2027-01-01: "토끼 절벽위에 오르면 산티아고 가는 저 아름다운 들길을 보여주고"
test("on top the path runs through the fields to the town with the two towers, and nothing tall stands on it or hides the cathedral", () => {
  assert.ok(gets("the field path", LIFT.top, toGround(...(CAMINO.at(-1) as XZ))) < 260); for (const [x, z] of CAMINO) assert.ok(onTop(x, z) && offPath(x, z) < 0.01);
  assert.ok(near(CAMINO.at(-1) as XZ, TOWN) < 30, "it ends at the town"); for (const [x, z] of [...TALL]) assert.ok(offPath(x, z) > 2, `a poplar on the path at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  const camino = view("camino"), eye: XZ = [camino.at[0] + Math.sin(camino.yaw) * camino.back, camino.at[1] + Math.cos(camino.yaw) * camino.back], l = near(eye, TOWN);
  for (const [x, z] of TALL) { const t = ((x - eye[0]) * (TOWN[0] - eye[0]) + (z - eye[1]) * (TOWN[1] - eye[1])) / l; if (t > 2 && t < l - 30) { const side = Math.abs((x - eye[0]) * (TOWN[1] - eye[1]) - (z - eye[1]) * (TOWN[0] - eye[0])) / l; assert.ok(side > 1.4, `a poplar before the cathedral at ${x.toFixed(0)}, ${z.toFixed(0)}: ${side.toFixed(1)} m off the line`); } }
  for (const v of VIEWS) { const at = toGround(...v.at); assert.ok(near(at, v.at) < 0.5, `${v.key}: she can stand there`); assert.equal(viewAt(...v.at)?.key, v.key); assert.ok(!hidden(v.at[0] + Math.sin(v.yaw) * v.back, heightAt(...v.at) + v.y, v.at[1] + Math.cos(v.yaw) * v.back, onTop(...v.at)) || v.key === "town", `${v.key}: the camera isn't in the ground`); }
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
  for (const [x, z] of [...TRAIL, ...HILLWAY] as XZ[]) assert.ok(stands(x, z) || near([x, z], LIFT.low) < 1, `the path at ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(SQUARE.half > 30);
});
