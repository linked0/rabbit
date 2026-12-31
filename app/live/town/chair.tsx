"use client";

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { solid } from "./art";

// 아고라와 건물 안의 의자 (jay, 2026-12-31: "The chair is too weird. Can you change it to modern style chairs?"). 두꺼운 통나무 의자 대신, 앉는 데와 등받이가 하나로 이어진
// 얇은 껍데기에 방석을 대고, 가는 나무 다리 넷으로 받친다. 사 온 부품 없이 여기서 모양을 셈한다. 앉는 높이는 walk.ts 의 SEAT (0.8 m) 이다.

/** The middle line of the shell from the side, from the front edge over the seat and up the back: [z, y]. It looks to +z. */
const LINE = new THREE.CatmullRomCurve3([[0.5, 0.75], [0.43, 0.795], [0.12, 0.785], [-0.2, 0.775], [-0.4, 0.83], [-0.5, 1], [-0.55, 1.22], [-0.6, 1.5]].map(([z, y]) => new THREE.Vector3(0, y, z)));
const THICK = 0.034;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A point of the shell's upper side: `u` goes across it (-1 to 1) and `t` along the line. The sides curl up round whoever sits there, and the corners are round. */
function at(u: number, t: number, out = new THREE.Vector3()) {
  const p = LINE.getPointAt(t), d = LINE.getTangentAt(t), top = smooth(0.72, 1, t), front = 1 - smooth(0, 0.16, t), wide = 0.47 - 0.07 * top - 0.03 * front, curl = (0.05 + 0.1 * smooth(0.1, 0.55, t)) * Math.abs(u) ** 2.3;
  // d 를 옆에서 본 선의 왼쪽으로 90도 돌리면 앉는 쪽(위, 앞)을 본다
  out.set(u * wide, p.y - d.z * curl, p.z + d.y * curl);
  return out.addScaledVector(d, (front - top) * 0.13 * Math.abs(u) ** 3.2); // 네 귀퉁이를 안으로 당겨 둥글게
}
/** The way out of the upper side there. */
function out(u: number, t: number) {
  const e = 0.01, a = at(Math.min(1, u + e), t).sub(at(Math.max(-1, u - e), t)), b = at(u, Math.min(1, t + e)).sub(at(u, Math.max(0, t - e)));
  return b.cross(a).normalize();
}
/** A sheet over part of the shell: `lift` is how far off it each side of the sheet lies. */
function sheet(us: [number, number], ts: [number, number], over: (a: number, b: number) => number, under: number): THREE.BufferGeometry {
  const N = 16, M = 34, pos: number[] = [], ix: number[] = [], row = N + 1, side = row * (M + 1);
  for (const face of [0, 1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 - 1, b = (j / M) * 2 - 1, u = us[0] + ((us[1] - us[0]) * i) / N, t = ts[0] + ((ts[1] - ts[0]) * j) / M, p = at(u, t).addScaledVector(out(u, t), face ? under : over(a, b));
    pos.push(p.x, p.y, p.z);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; ix.push(a, c, b, b, c, d, side + a, side + b, side + c, side + b, side + d, side + c); }
  const rim = [...Array.from({ length: N }, (_, i) => i), ...Array.from({ length: M }, (_, j) => j * row + N), ...Array.from({ length: N }, (_, i) => M * row + N - i), ...Array.from({ length: M }, (_, j) => (M - j) * row)];
  rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length]; ix.push(a, b, side + a, b, side + b, side + a); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
/** A straight leg or rod from `a` to `b`. */
function rod(a: [number, number, number], b: [number, number, number], ra: number, rb: number) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = p.clone().sub(q), g = new THREE.CylinderGeometry(ra, rb, d.length(), 10);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}
const FEET = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => ({ up: [x * 0.2, 0.775, z > 0 ? 0.24 : -0.22] as [number, number, number], down: [x * 0.4, 0, z > 0 ? 0.42 : -0.44] as [number, number, number] }));
const along = ({ up, down }: (typeof FEET)[number], k: number) => up.map((v, i) => v + (down[i] - v) * k) as [number, number, number];
let made: { shell: THREE.BufferGeometry; pad: THREE.BufferGeometry; legs: THREE.BufferGeometry; rods: THREE.BufferGeometry } | null = null;
/** The four parts of the chair, made once. */
export const chairParts = () => (made ??= {
  shell: sheet([-1, 1], [0, 1], () => 0, -THICK),
  pad: sheet([-0.84, 0.84], [0.045, 0.95], (a, b) => 0.004 + 0.034 * (1 - a ** 8) * (1 - b ** 12), -0.004), // 가장자리로 갈수록 얇아지는 방석
  legs: mergeGeometries(FEET.map((f) => rod(f.up, f.down, 0.036, 0.022))),
  rods: mergeGeometries(FEET.flatMap((a, i) => { const b = FEET[(i + 1) % 4]; return [rod(along(a, 0.08), along(b, 0.5), 0.01, 0.01), rod(along(b, 0.08), along(a, 0.5), 0.01, 0.01)]; })), // 다리 사이를 엇갈려 잡아 주는 가는 쇠
});

/** The chair everybody sits on. */
export function Seat() {
  const g = chairParts();
  return <>
    <mesh geometry={g.shell} material={solid("#f6f3ec")} castShadow receiveShadow /><mesh geometry={g.pad} material={solid("#7f99ad")} receiveShadow />
    <mesh geometry={g.legs} material={solid("#d8ac79")} castShadow /><mesh geometry={g.rods} material={solid("#3f3a45")} />
  </>;
}
