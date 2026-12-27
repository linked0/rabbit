import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { wave, type Turn } from "../app/live/town/body";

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
