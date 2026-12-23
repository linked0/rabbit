"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BALL, type V3 } from "./art";

// 마을 뒤의 사암 절벽 (village.ts): 북쪽에 서서 양옆으로 휘어 내려와 마을을 감싼다. 켜켜이 다른 빛깔의 돌결이 있고, 위는 숲이다.
// 베렉스 거리 끝에서 보이는 가운데에 J-Town 의 토끼 얼굴을 새겼다.

/** The foot of the cliff: z for each x. It bends south at both ends. */
export const cliffZ = (x: number) => FOOT + Math.max(0, Math.abs(x) - 60) ** 2 / 110;
const FOOT = -110, K = 0.84; // 토끼는 원래 높이 50 절벽(-96)에 맞춰 그렸고, 절벽을 낮추고 물리면서 같이 줄였다
/** The height of its top. It is level behind the rabbit. */
export const cliffH = (x: number) => { const calm = Math.min(1, Math.max(0, (Math.abs(x) - 22) / 16)); return 42 + calm * (5 * Math.sin(x * 0.05) + 3.5 * Math.sin(x * 0.13 + 1) - 3); };
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const BANDS = ["#d6a76d", "#c8915c", "#e1b983", "#bb8550", "#d1a067", "#e6c38f"].map((c) => new THREE.Color(c));
const GRASS = new THREE.Color("#86a95c"), BROWN = new THREE.Color("#9c7a4c");

function rock() {
  const xs: number[] = []; for (let x = -210; x <= 210; x += 5) xs.push(x);
  const rows = 10, pos: number[] = [], col: number[] = [];
  // each column: the rock face from the ground to the top, a lip, then the forest floor going back
  const grid = xs.map((x) => {
    const z = cliffZ(x), d = (cliffZ(x + 0.5) - cliffZ(x - 0.5)), l = Math.hypot(d, 1), nx = -d / l, nz = 1 / l, H = cliffH(x), smooth = Math.min(1, Math.max(0.15, (Math.abs(x) - 18) / 14));
    const pts: { p: V3; c: THREE.Color }[] = [];
    for (let r = 0; r <= rows; r++) {
      const y = r === 0 ? -2 : (H * r) / rows, out = (hash(x, r) - 0.5) * 5 * smooth + (r === rows ? 1.2 : 0) - r * 0.25, band = BANDS[(Math.floor(Math.max(0, y) / 4.5 + hash(x * 0.1, r) * 0.6)) % BANDS.length];
      pts.push({ p: [x + nx * out, y, z + nz * out], c: band });
    }
    pts.push({ p: [x - nx * 3, H + 0.8, z - nz * 3], c: BROWN }, { p: [x - nx * 14, H + 2.4 + hash(x, 99) * 2, z - nz * 14], c: GRASS }, { p: [x - nx * 80, H + 6, z - nz * 80], c: GRASS });
    return pts;
  });
  const put = ({ p, c }: { p: V3; c: THREE.Color }) => { pos.push(...p); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < grid.length - 1; i++) for (let r = 0; r < grid[i].length - 1; r++) {
    const a = grid[i][r], b = grid[i + 1][r], c = grid[i + 1][r + 1], d = grid[i][r + 1];
    put(a); put(b); put(c); put(a); put(c); put(d); // 마을 쪽을 본다
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The rabbit carved in the rock: its face, its long ears, and eyes and a nose cut a little deeper. */
const RABBIT: { at: V3; s: V3; r?: number; c: string }[] = [
  { at: [0, 25, -96.2], s: [10.5, 9.2, 3.4], c: "#e8c793" },
  { at: [-4.4, 42, -96.6], s: [2.9, 11.5, 2.3], r: 0.13, c: "#e8c793" }, { at: [4.4, 42, -96.6], s: [2.9, 11.5, 2.3], r: -0.13, c: "#e8c793" },
  { at: [-4.45, 42.6, -95.4], s: [1.5, 8.2, 1.3], r: 0.13, c: "#d9a37f" }, { at: [4.45, 42.6, -95.4], s: [1.5, 8.2, 1.3], r: -0.13, c: "#d9a37f" },
  { at: [-3.5, 27.4, -93.5], s: [1.05, 1.5, 0.7], c: "#5e4029" }, { at: [3.5, 27.4, -93.5], s: [1.05, 1.5, 0.7], c: "#5e4029" },
  { at: [0, 23.4, -93.1], s: [1.3, 0.95, 0.7], c: "#c78a68" },
  { at: [-3.4, 21.2, -93.9], s: [3, 2.3, 1.1], c: "#ecd0a2" }, { at: [3.4, 21.2, -93.9], s: [3, 2.3, 1.1], c: "#ecd0a2" },
];

export function Cliff() {
  const { geo, mat, carve } = useMemo(() => ({ geo: rock(), mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), carve: new Map<string, THREE.MeshLambertMaterial>() }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); for (const m of carve.values()) m.dispose(); }, [geo, mat, carve]);
  const stone = (c: string) => { let m = carve.get(c); if (!m) carve.set(c, (m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }))); return m; };
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow />
      <group position={[0, 0, FOOT]} scale={K}>
        {RABBIT.map(({ at: [x, y, z], s, r = 0, c }, i) => <mesh key={i} geometry={BALL} material={stone(c)} position={[x, y, z + 96]} scale={s} rotation={[0, 0, r]} />)}
      </group>
    </group>
  );
}
