"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LIFT, cliffZ, heightAt } from "./ground";
import { Kit } from "./kit";
import type { Put } from "./pieces";

// 토끼 얼굴 옆의 리프트 (jay, 2027-01-01: "토끼 절벽에서 절벽 위로 올라갈때, 리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘"). 지붕도 벽도 없는 둥근 마루라서, 오르는 동안 광장과
// 바다가 한눈에 내려다보인다. 앨리스가 타고 내리는 것과 카메라는 TownScene 이 하고, 여기서는 마루를 lift.y 에 맞춰 둔다.

export const LOW = heightAt(...LIFT.low), HIGH = heightAt(...LIFT.top);
/** Where the platform is now (m above the square), and whether Alice is on it. TownScene moves it. */
export const lift = { y: LOW, riding: false };

const TOWER = 9; // 꼭대기의 들보와 바퀴는 다 올라가도 카메라 위에 있어서, 내려다보는 풍경을 가리지 않는다
const [X, Z] = LIFT.at, R = LIFT.r, WALL = Z - cliffZ(X), TIMBER = "#9a6238", BRASS = "#e0b04a";
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]): Put => ({ p: "@box", at: [x, y, z], r, s: [w, h, d], tint: { flat: c } });
/** The two rails it runs on, braced against the rock on both sides, the wheel at the top, and the bridge to the cliff's edge. Nothing stands between the rider and the view. */
const frame = (): Put[] => {
  const o: Put[] = [], tall = HIGH + TOWER, back = -R - 0.35, deep = WALL - R - 0.35;
  for (const k of [-1, 1]) {
    const x = k * (R + 0.35); o.push(b(x, tall / 2, back, 0.42, tall, 0.42, TIMBER), b(x - k * 0.26, tall / 2, back, 0.12, tall, 0.22, BRASS));
    for (let y = 4; y < tall - 3; y += 5.4) o.push(b(x, y, back - deep / 2, 0.24, 0.24, deep, TIMBER), b(x, y + 2.6, back - deep / 2, 0.16, 0.16, Math.hypot(deep, 5.2), TIMBER, [Math.atan2(5.2, deep), 0, 0]));
  }
  o.push(b(0, tall, back, R * 2 + 1.5, 0.46, 0.5, TIMBER), { p: "@drum", at: [0, tall + 0.5, back], r: [Math.PI / 2, 0, 0], s: [0.72, 0.24, 0.72], tint: { flat: BRASS } }, { p: "@drum", at: [0, tall + 0.5, back], r: [Math.PI / 2, 0, 0], s: [0.5, 0.3, 0.5], tint: { flat: "#7a5a3a" } });
  const from = -R + 0.05, to = -WALL - 1.5, long = from - to; // 위의 다리
  for (let i = 0; i < 9; i++) o.push(b(0, HIGH - 0.06, from - ((i + 0.5) * long) / 9, 2.6, 0.12, long / 9 - 0.05, i % 2 ? "#b98552" : "#c4925d"));
  for (const k of [-1, 1]) { o.push(b(k * 1.34, HIGH + 1, (from + to) / 2, 0.1, 0.1, long, BRASS), b(k * 1.2, HIGH - 0.28, (from + to) / 2, 0.24, 0.34, long, TIMBER)); for (let i = 0; i <= 4; i++) o.push(b(k * 1.34, HIGH + 0.48, from - (i * long) / 4, 0.1, 1, 0.1, TIMBER)); }
  // 아래의 디딤돌
  o.push({ p: "@drum", at: [0, LOW - 0.1, 0], s: [R + 0.5, 0.24, R + 0.5], tint: { flat: "#d9ceb8" } }, b(0, LOW - 0.1, R + 1.1, 3, 0.24, 2.2, "#d9ceb8"));
  return o;
};
/** The platform itself: a round floor, and a brass rail left and right of the two ways on and off it. */
const deck = (): Put[] => [
  { p: "@drum", at: [0, -0.02, 0], s: [R, 0.18, R], tint: { flat: "#c4925d" } }, { p: "@drum", at: [0, 0.075, 0], s: [R * 0.72, 0.03, R * 0.72], tint: { flat: "#7b61e0" } }, { p: "@drum", at: [0, 0.085, 0], s: [R * 0.6, 0.03, R * 0.6], tint: { flat: "#fff6e2" } }, { p: "@hoop", at: [0, -0.02, 0], s: [R + 0.04, 0.26, R + 0.04], tint: { flat: BRASS } }, { p: "@cone", at: [0, -0.6, 0], r: [Math.PI, 0, 0], s: [1.3, 1, 1.3], tint: { flat: TIMBER } },
  ...[-1, 1].flatMap((k): Put[] => Array.from({ length: 9 }, (_, i): Put[] => { const a = k * (0.62 + (i / 8) * 1.9), c = Math.min(1, 9), x = Math.sin(a) * (R - 0.1) * c, z = Math.cos(a) * (R - 0.1), a2 = k * (0.62 + ((i + 1) / 8) * 1.9), x2 = Math.sin(a2) * (R - 0.1), z2 = Math.cos(a2) * (R - 0.1); return [b(x, 0.55, z, 0.08, 1, 0.08, BRASS), ...(i < 8 ? [1.05, 0.58].map((y) => b((x + x2) / 2, y, (z + z2) / 2, y > 1 ? 0.1 : 0.05, y > 1 ? 0.1 : 0.05, Math.hypot(x2 - x, z2 - z) + 0.06, BRASS, Math.atan2(x2 - x, z2 - z))) : [])]; }).flat()),
];

export function Lift({ still }: { still: boolean }) {
  const floor = useRef<THREE.Group>(null), ropes = useRef<THREE.Group>(null), rope = useMemo(() => new THREE.MeshLambertMaterial({ color: "#5c5668" }), []), geo = useMemo(() => new THREE.CylinderGeometry(0.035, 0.035, 1, 6), []);
  useFrame(() => {
    floor.current!.position.y = lift.y; const top = HIGH + TOWER + 0.5, from = lift.y + 0.1, l = Math.max(0.1, top - from);
    for (const r of ropes.current!.children) { r.scale.y = l; r.position.y = from + l / 2; }
  });
  void still;
  return (
    <group position={[X, 0, Z]}>
      <Kit id="lift frame" puts={frame} />
      <group ref={floor}><Kit id="lift deck" puts={deck} /></group>
      <group ref={ropes}>{[-2.05, 2.05].map((k) => <mesh key={k} geometry={geo} material={rope} position={[k, 0, -R - 0.35]} />)}</group>
    </group>
  );
}
