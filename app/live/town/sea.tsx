"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { canvasTexture } from "./art";
import { SEA, SHORELINE, VIEWS } from "./ground";
import { Kit } from "./kit";
import type { Put } from "./pieces";

// 원더랜드를 둘러싼 바다 (jay, 2027-01-01: "원드랜드를 둘러써 바다를 볼수 있으면 좋겠어", "제이렉스 뒤쪽의 잔디 언덕에 올라가면 돌고래와 유람선이 지니가는 멋진 바다로 만들어줘").
// 그 언덕은 없어지고 (jay, 같은 날: "여기 언덕을 없애고 바로 바다가 보이도록 해주고") 이제는 광장에서도 바다가 바로 보인다. 남쪽 바닷가 앞에서 돌고래 떼가 뛰고, 그 너머로 유람선이 지나간다. 모두 여기서 지은 모양이다.

const BEACH = VIEWS.find((v) => v.key === "sea")!, LOOK = [-Math.sin(BEACH.yaw), -Math.cos(BEACH.yaw)], SIDE = [LOOK[1], -LOOK[0]];
/** A spot `m` metres out from the lookout on the beach along the way it looks, and `k` metres to the side. */
const off = (m: number, k: number): [number, number] => [BEACH.at[0] + LOOK[0] * m + SIDE[0] * k, BEACH.at[1] + LOOK[1] * m + SIDE[1] * k];

/** Waves from above: two blues with thin bright crests. The picture joins up with itself on every side. */
const waves = (strong: boolean) => {
  let q = strong ? 31 : 12; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 512, map = canvasTexture(S, S, (g) => {
    if (!strong) { g.fillStyle = "#49aede"; g.fillRect(0, 0, S, S); }
    const all = (draw: (x: number, y: number) => void) => { const x = rnd() * S, y = rnd() * S; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) draw(x + a, y + b); };
    if (!strong) for (let i = 0; i < 90; i++) { const r = 20 + rnd() * 54; g.fillStyle = i % 2 ? "rgba(36,138,196,.2)" : "rgba(126,212,240,.2)"; all((x, y) => { g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.7, 0, 0, 7); g.fill(); }); }
    g.lineCap = "round";
    for (let i = 0; i < (strong ? 60 : 46); i++) { const w = 7 + rnd() * 20; g.strokeStyle = `rgba(255,255,255,${strong ? 0.6 : 0.34})`; g.lineWidth = strong ? 1.5 : 2.4; all((x, y) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 6, x + w, y); g.stroke(); }); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
/** The foam where the water meets the sand: a band along the shore that fades on its seaward side. */
function foam(out: number, w: number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let m = 0;
  SHORELINE.forEach(([x, z], i) => {
    const [ax, az] = SHORELINE[Math.max(0, i - 1)], [bx, bz] = SHORELINE[Math.min(SHORELINE.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), cx = x, cz = z + 8, r = Math.hypot(cx, cz);
    if (i) m += Math.hypot(x - SHORELINE[i - 1][0], z - SHORELINE[i - 1][1]);
    let nx = -(bz - az) / l, nz = (bx - ax) / l; if (nx * cx + nz * cz < 0) { nx = -nx; nz = -nz; }
    void r; for (const k of [0, 1]) { pos.push(x + nx * (out + k * w), 0, z + nz * (out + k * w)); uv.push(m / 14, k); }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const lace = () => {
  let q = 77; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(256, 64, (g) => {
    const e = g.createLinearGradient(0, 64, 0, 0); e.addColorStop(0, "rgba(255,255,255,.95)"); e.addColorStop(0.45, "rgba(255,255,255,.5)"); e.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = e; g.fillRect(0, 0, 256, 64);
    g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 60; i++) { const x = rnd() * 256, y = rnd() * 54, r = 2 + rnd() * 6; for (const d of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + d, y, r * 1.6, r, 0, 0, 7); g.fill(); } }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
};

/* ── the dolphins ── */

const flat = (c: string) => ({ flat: c }), BACK = "#5f7f9c", BELLY = "#e6eef3";
/** One dolphin, nose towards +z, about 4 m long. */
const dolphin = (): Put[] => [
  { p: "@ball", at: [0, 0, 0], s: [0.52, 0.56, 1.75], tint: flat(BACK) }, { p: "@ball", at: [0, -0.14, 0.12], s: [0.46, 0.46, 1.5], tint: flat(BELLY) }, { p: "@ball", at: [0, 0.02, 1.2], s: [0.4, 0.42, 0.62], tint: flat(BACK) },
  { p: "@ball", at: [0, -0.1, 1.86], s: [0.15, 0.13, 0.46], tint: flat(BACK) }, { p: "@ball", at: [0, -0.18, 1.82], s: [0.13, 0.09, 0.42], tint: flat(BELLY) }, ...[-1, 1].map((k): Put => ({ p: "@ball", at: [k * 0.35, 0.02, 1.42], s: 0.065, tint: flat("#1d2436") })),
  { p: "@ball", at: [0, 0.02, -1.75], r: [0.12, 0, 0], s: [0.2, 0.24, 0.8], tint: flat(BACK) }, { p: "@pyramid", at: [0, 0.74, -0.2], r: [-0.55, 0, 0], s: [0.1, 0.8, 0.62], tint: flat(BACK) },
  ...[-1, 1].flatMap((k): Put[] => [{ p: "@ball", at: [k * 0.44, 0.08, -2.5], r: [0, k * 0.55, 0], s: [0.5, 0.06, 0.24], tint: flat(BACK) }, { p: "@ball", at: [k * 0.62, -0.28, 0.62], r: [0, k * 0.6, k * 0.5], s: [0.5, 0.06, 0.2], tint: flat(BACK) }]),
];
// 저마다 다른 때에, 오른쪽으로 헤엄쳐 가며 뛴다
const POD = [[38, -20, 0, 1], [42, -12, 0.9, 1.1], [35, -4, 1.7, 0.95], [46, 4, 2.5, 1.15], [39, 13, 3.3, 1]] as const, LEAP = 5.2, RUN = 30;

/* ── the cruise ship ── */

const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string): Put => ({ p: "@box", at: [x, y + h / 2, z], s: [w, h, d], tint: flat(c) });
/** A white ship with four decks of windows and two red funnels, 74 m long, its bow towards +x. */
const ship = (): Put[] => [
  b(-2, -2, 0, 62, 7, 11, "#fbfbf8"), { p: "@prism", at: [29, 1.5, 0], r: [0, Math.PI / 2, -Math.PI / 2], s: [11, 11, 7], tint: flat("#fbfbf8") }, b(-2, -2.2, 0, 62.3, 1.6, 11.3, "#2f6fb0"), b(-3, 4.2, 0, 60, 0.35, 11.4, "#e0a63c"),
  ...[0, 1, 2, 3].flatMap((i): Put[] => { const w = 50 - i * 6, x = -6 + i * 0.6, y = 5 + i * 2.9; return [b(x, y, 0, w, 2.7, 9.6 - i * 0.5, "#ffffff"), b(x, y + 1, 0, w - 1.4, 1, 9.75 - i * 0.5, "#4d86b5"), b(x, y + 2.7, 0, w + 1.2, 0.2, 10.3 - i * 0.5, "#e9eef2"), ...Array.from({ length: Math.floor(w / 3) }, (_, k) => b(x - w / 2 + 2 + k * 3, y + 0.9, 0, 0.35, 1.2, 9.85 - i * 0.5, "#ffffff"))]; }),
  b(16, 16.6, 0, 7, 2.4, 9, "#ffffff"), b(17.6, 17.3, 0, 4.2, 1, 9.2, "#23405c"), ...[-12, -2].flatMap((x): Put[] => [{ p: "@drum", at: [x, 19, 0], s: [1.9, 5.4, 1.5], tint: flat("#e0503f") }, { p: "@drum", at: [x, 21.3, 0], s: [1.96, 1, 1.56], tint: flat("#23314a") }]),
  b(8, 18.6, 0, 0.3, 6, 0.3, "#c9d3e4"), ...[-20, -10, 0, 10].flatMap((x) => [-1, 1].map((k) => b(x, 5.6, k * 5.3, 4.4, 1.3, 1, "#f2a23c"))),
];

const SHEET = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SPLASH = new THREE.RingGeometry(0.55, 1, 22).rotateX(-Math.PI / 2);
export function Sea({ night, still }: { night: boolean; still: boolean }) {
  const made = useMemo(() => {
    const low = waves(false), high = waves(true); low.repeat.set(56, 56); high.repeat.set(83, 83);
    return { low: new THREE.MeshLambertMaterial({ map: low }), high: new THREE.MeshBasicMaterial({ map: high, transparent: true, opacity: 0.5, depthWrite: false }), foam: new THREE.MeshBasicMaterial({ map: lace(), transparent: true, depthWrite: false, side: THREE.DoubleSide }), wash: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7, depthWrite: false }), near: foam(-2.6, 5), far: foam(1, 4) };
  }, []);
  useEffect(() => () => { for (const m of [made.low, made.high, made.foam]) { m.map?.dispose(); m.dispose(); } made.wash.dispose(); made.near.dispose(); made.far.dispose(); }, [made]);
  useEffect(() => { made.low.emissive.set(night ? "#123a5e" : "#0d3f5c"); made.low.emissiveIntensity = night ? 0.6 : 0.5; made.high.opacity = night ? 0.22 : 0.5; made.foam.color.set(night ? "#9fbfe0" : "#ffffff"); }, [made, night]);
  const edge = useRef<THREE.Group>(null), pod = useRef<THREE.Group>(null), splash = useRef<THREE.Group>(null), liner = useRef<THREE.Group>(null), done = useRef(false);
  useFrame(({ clock }) => {
    if (still && done.current) return; done.current = true;
    const t = still ? 46 : clock.elapsedTime + 40;
    made.low.map!.offset.set(t * 0.006, t * 0.004); made.high.map!.offset.set(-t * 0.009, t * 0.007);
    edge.current!.children.forEach((m, i) => { const k = Math.sin(t * 0.7 + i * 2.4); m.scale.setScalar(1 + k * 0.006); (m as THREE.Mesh).position.y = SEA + 0.05 + i * 0.01; });
    POD.forEach(([m, side, at, size], i) => {
      const k = ((t + at * 1.3) % LEAP) / LEAP, up = Math.min(1, k / 0.5), g = pod.current!.children[i], way = (((t * 3.2 + side + 40) % (RUN * 2.6)) - RUN * 1.3), [x, z] = off(m, way);
      // 앞의 절반은 물 위로 뛰고, 나머지 절반은 물속을 간다
      const y = k < 0.5 ? Math.sin(up * Math.PI) * 4.6 * size - 0.5 : -2.4; g.position.set(x, SEA + y, z); g.visible = k < 0.53; g.rotation.set(0, Math.atan2(SIDE[0], SIDE[1]), 0); g.children[0].rotation.x = k < 0.5 ? -Math.cos(up * Math.PI) * 0.95 : 0.9; g.scale.setScalar(size);
      const w = splash.current!.children[i], s = ((k - 0.47 + 1) % 1) / 0.3; w.visible = s < 1; w.position.set(x, SEA + 0.1, z); w.scale.setScalar(0.6 + s * 2.6);
    });
    const go = ((t * 5.2) % 820) - 380, [x, z] = off(118, go); liner.current!.position.set(x, SEA + Math.sin(t * 0.5) * 0.25, z); liner.current!.rotation.set(Math.sin(t * 0.4) * 0.008, Math.atan2(-SIDE[1], SIDE[0]), 0);
  });
  return (
    <group>
      <mesh geometry={SHEET} material={made.low} position={[0, SEA, -40]} scale={[2000, 1, 2000]} />
      <mesh geometry={SHEET} material={made.high} position={[0, SEA + 0.03, -40]} scale={[2000, 1, 2000]} />
      <group ref={edge}><mesh geometry={made.near} material={made.foam} /><mesh geometry={made.far} material={made.foam} /></group>
      <group ref={pod}>{POD.map((_, i) => <group key={i}><group><Kit id="dolphin" puts={dolphin} cast={false} /></group></group>)}</group>
      <group ref={splash}>{POD.map((_, i) => <mesh key={i} geometry={SPLASH} material={made.wash} />)}</group>
      <group ref={liner}><Kit id="liner" puts={ship} cast={false} clear /><mesh geometry={SHEET} material={made.wash} position={[-46, 0.12, 0]} scale={[30, 1, 5]} /></group>
    </group>
  );
}
