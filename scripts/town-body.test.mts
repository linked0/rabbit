import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { FORK_GRIP, biteOf, enjoy, sipOf, wave, type Turn } from "../app/live/town/body";

// Jay's wave (app/live/town/body.ts). The bones stand as VRM names them, arms held straight out: his right arm along +x, palms down, his face toward -z.
function armAt(now: number) {
  const chain = ["rightUpperArm", "rightLowerArm", "rightHand", "rightMiddleProximal"].map(() => new THREE.Object3D()), names = ["rightUpperArm", "rightLowerArm", "rightHand", "rightMiddleProximal"];
  chain.forEach((o, i) => { if (i) { chain[i - 1].add(o); o.position.set(1, 0, 0); } });
  const turn: Turn = (b, x, y = 0, z = 0) => { const i = names.indexOf(b); if (i >= 0) chain[i].rotation.set(x, y, z); };
  wave(turn, now); chain[0].updateMatrixWorld(true);
  const way = (i: number, v: THREE.Vector3) => v.applyQuaternion(chain[i].getWorldQuaternion(new THREE.Quaternion())), at = (i: number) => chain[i].getWorldPosition(new THREE.Vector3());
  return { palm: way(2, new THREE.Vector3(0, -1, 0)), fingers: way(3, new THREE.Vector3(1, 0, 0)), inside: way(0, new THREE.Vector3(0, 0, -1)), forearm: at(2).sub(at(1)).normalize(), upper: at(1).sub(at(0)).normalize() };
}

test("Jay waves with his palm to the visitor and his fingers up", () => {
  for (let t = 0; t < 2; t += 0.05) { const a = armAt(t); assert.ok(a.palm.z < -0.8, `palm ${a.palm.toArray()}`); assert.ok(a.fingers.y > 0.75, `fingers ${a.fingers.toArray()}`); assert.ok(a.forearm.y > 0.75); }
});

test("his elbow bends the way an elbow bends, and his hand swings from side to side", () => {
  const xs: number[] = [];
  // 팔꿈치는 위팔의 안쪽(팔을 옆으로 뻗고 손바닥을 아래로 했을 때의 앞쪽)으로만 접힌다
  for (let t = 0; t < 2; t += 0.05) { const a = armAt(t); assert.ok(a.forearm.dot(a.inside) > 0.6, `bent ${a.forearm.dot(a.inside)}`); xs.push(a.fingers.x); }
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.4);
});

// Alice's fork at the café. Her right arm's joints as they are in her model (m), and how she sits: `S` times that size, her chair at the origin.
const S = 2.75 / 1.4121845960617065, DROP = 0.7765 * S - 0.88, JOINTS = [["rightUpperArm", 0.0929, 1.0934, 0.0041], ["rightLowerArm", 0.279, 1.0847, 0.0027], ["rightHand", 0.4582, 1.0843, -0.0122]] as const;
/** Where the tip of her fork is, from her chair: forward, to her left, up. */
function tipAt(t: number, food: "" | "fork" | "hand" = "fork") {
  const bones = JOINTS.map(() => new THREE.Object3D()), tip = new THREE.Object3D(), turned = new Set<string>();
  bones.forEach((o, i) => { const [, x, y, z] = JOINTS[i], [, a, b, c] = i ? JOINTS[i - 1] : ["", 0, 0, 0] as const; if (i) bones[i - 1].add(o); o.position.set(x - a, y - b, z - c); });
  tip.position.set(...FORK_GRIP.at).addScaledVector(new THREE.Vector3(...FORK_GRIP.out).normalize(), FORK_GRIP.reach / S); bones[2].add(tip);
  enjoy((b, x, y = 0, z = 0) => { turned.add(b); const i = JOINTS.findIndex(([n]) => n === b); if (i >= 0) bones[i].rotation.set(x, y, z); }, 0, t, "lip", "latte", 0.081, food);
  bones[0].updateMatrixWorld(true); const v = tip.getWorldPosition(new THREE.Vector3());
  return { at: [-v.z * S, -v.x * S, v.y * S - DROP], turned };
}
const off = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]));
const MOUTH = [0.215, 0, 1.715], CAKE = [0.755, -0.2, 1.3], TABLE = 1.2, CUP = [0.682, 0.136], BITE = 5; // 입, 접시 위 케이크의 끝, 탁자 윗면, 잔의 축(cafe.tsx SPOT)

test("the fork goes into the cake, then to her mouth, with a piece on it only in between", () => {
  assert.ok(off(tipAt(BITE + 0.95).at, CAKE) < 0.02, `cake ${tipAt(BITE + 0.95).at}`); assert.ok(off(tipAt(BITE + 2.2).at, MOUTH) < 0.02, `mouth ${tipAt(BITE + 2.2).at}`);
  assert.equal(biteOf(BITE + 0.5).full, false); assert.equal(biteOf(BITE + 1.5).full, true); assert.equal(biteOf(BITE + 3).full, false); assert.equal(biteOf(-1).full, false);
});
test("on its way it keeps off the table and off her drink", () => {
  for (let t = 0; t < 16; t += 0.05) { const [f, l, h] = tipAt(t).at; assert.ok(h > TABLE + 0.03, `height ${h} at ${t}`); assert.ok(Math.hypot(f - CUP[0], l - CUP[1]) > 0.2, `cup ${f},${l} at ${t}`); }
  let was = tipAt(0).at; for (let t = 0.02; t < 16; t += 0.02) { const at = tipAt(t).at; assert.ok(off(at, was) < 0.05, `a jump at ${t}`); was = at; } // 튀는 데가 없다
});
test("a sip and a bite take turns, and each comes round", () => {
  let sips = 0, bites = 0;
  for (let t = 0; t < 16; t += 0.05) { const a = sipOf(t), b = biteOf(t).e; assert.ok(Math.min(a, b) < 0.01, `both at ${t}`); if (a > 0.99) sips++; if (b > 0.99) bites++; }
  assert.ok(sips > 10 && bites > 10, `${sips} ${bites}`);
});
test("with nothing to eat, her right hand stays where it was", () => { assert.ok(!tipAt(6, "").turned.has("rightHand") || off(tipAt(6, "").at, tipAt(20, "").at) < 1e-9); });

// jay, 2027-01-01: "리프트 타면 가만히 좀 서 있도록 해줘. 계속 걷고 있는데"
test("she walks only on her own feet: not on a chair, and not while the lift carries her, though her place changes", async () => {
  const { afoot, pose } = await import("../app/live/town/walk.ts"), her = new THREE.Object3D(), was = { x: 0, z: 0 }, w = { x: 0, y: 0, z: 0, heading: 0, step: 0, path: [], keys: new Set() } as unknown as Parameters<typeof pose>[1];
  const goes = () => { w.z -= 0.15; pose(her, w, false, false, 1 / 60); return afoot(her, was); };
  assert.ok(goes(), "walking up to it"); w.ride = { up: true, stage: "on", t: 0 }; assert.ok(goes(), "and on to its floor"); w.ride.stage = "ride"; for (let i = 0; i < 30; i++) assert.ok(!goes(), "carried, she stands still"); assert.ok(Math.abs(her.position.z - w.z) < 1e-9, "but she goes along with it"); w.ride.stage = "off"; assert.ok(goes(), "and walks off"); w.ride = undefined; assert.ok(goes());
  for (const f of ["alice.tsx", "vivi.tsx", "bag.tsx"]) { const s = readFileSync(new URL(`../app/live/town/${f}`, import.meta.url), "utf8"); assert.match(s, /= afoot\(/, `${f} asks the same question`); assert.doesNotMatch(s, /> 0\.004/, f); }
});
