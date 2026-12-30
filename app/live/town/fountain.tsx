"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DISC, FONT, PLANE, Part, TUBE, canvasTexture, solid, type V3 } from "./art";
import { POOL } from "./places";

// 광장 한가운데의 분수 (jay, 2026-12-26, 손그림): 뱃머리가 왼쪽(서쪽)을 보는 나무배가 둥근 못에 떠 있고, 갑판에서 물줄기 다섯이 솟아 왼쪽으로 둘,
// 오른쪽으로 셋 휘어 떨어진다. 오른쪽 가운데 줄기가 가장 높다. 배도 물줄기도 받아 온 모델이 아니라 여기서 짓는다.
// 걷는 땅(places.ts 의 walkable)은 못의 테두리 밖까지라, 여기서 무엇을 바꾸든 POOL 안에 들어 있어야 한다.

const RIM = 0.8, WATER = 0.42; // 돌 테두리의 너비와 물의 높이

/* ── the pool ── */

const oval = (a: number, b: number) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, Math.PI * 2, false, 0); return s; };
const lying = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
/** A flat ring round the pool, from `a0` × `b0` out to `a1` × `b1`, `h` high. */
function band(a0: number, b0: number, a1: number, b1: number, h: number) {
  const s = oval(a1, b1); s.holes.push(oval(a0, b0));
  return lying(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 40 }));
}
/** Soft light and dark patches with a few bright ripples. The picture joins up with itself on every side. */
const ripples = () => {
  let q = 21; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 256, map = canvasTexture(S, S, (g) => {
    g.fillStyle = "#62bfe6"; g.fillRect(0, 0, S, S);
    const all = (draw: (x: number, y: number) => void) => { const x = rnd() * S, y = rnd() * S; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) draw(x + a, y + b); };
    for (let i = 0; i < 34; i++) { const r = 12 + rnd() * 26; g.fillStyle = i % 2 ? "rgba(47,155,206,.22)" : "rgba(150,222,244,.24)"; all((x, y) => { g.beginPath(); g.ellipse(x, y, r * 1.5, r, 0, 0, 7); g.fill(); }); }
    g.lineCap = "round";
    for (let i = 0; i < 30; i++) { const w = 8 + rnd() * 18; g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.6; all((x, y) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 5, x + w, y); g.stroke(); }); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / 6, 1 / 6); // 도형의 자리(m)가 그대로 그림의 자리다
  return map;
};

/* ── the boat ── */

// 배를 앞뒤로 자른 칸: x, 갑판의 반너비, 갑판의 높이. 뱃머리(왼쪽)는 뾰족하게 들리고, 뱃고물(오른쪽)은 반듯하게 잘린다. 바닥은 갑판보다 좁다
const RIBS: [x: number, w: number, y: number][] = [[-6.3, 0.04, 2.55], [-5.5, 0.62, 2.2], [-4.4, 1.16, 1.92], [-3, 1.56, 1.76], [-1.4, 1.75, 1.7], [1, 1.75, 1.7], [3.4, 1.75, 1.72], [5.3, 1.66, 1.8]];
const FLOOR = 0.2, NARROW = 0.68, DECK = 0.24; // 물에 잠기는 밑면의 높이, 갑판에 견준 밑의 너비, 뱃전에서 갑판까지 내려간 깊이
const lean = Math.atan2(1.75 * (1 - NARROW), 1.7 - FLOOR); // 옆판이 바깥으로 기운 각도

function mesh(quads: V3[][]) {
  const pos: number[] = [];
  for (const [a, b, c, d] of quads) for (const p of [a, b, c, a, c, d]) pos.push(...p);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
/** One strip of the hull's side, from `k0` to `k1` of the way up, pushed out by `out`. `z` is 1 for the south side and -1 for the north. */
const strake = (z: 1 | -1, k0: number, k1: number, out = 0): V3[][] => RIBS.slice(1).map((b, i) => {
  const at = ([x, w, y]: (typeof RIBS)[number], k: number): V3 => [x + (x < -6 ? (1 - k) * 1.1 : 0), FLOOR + (y - FLOOR) * k, z * (w * (NARROW + (1 - NARROW) * k) + out)], a = RIBS[i], q = [at(a, k0), at(b, k0), at(b, k1), at(a, k1)];
  return z > 0 ? q : q.reverse();
});
const boat = () => {
  const [ex, ew, ey] = RIBS[RIBS.length - 1], stern = (k: number, z: number): V3 => [ex, FLOOR + (ey - FLOOR) * k, z * ew * (NARROW + (1 - NARROW) * k)];
  return {
    hull: mesh([...strake(1, 0, 1), ...strake(-1, 0, 1), [stern(0, 1), stern(0, -1), stern(1, -1), stern(1, 1)]]),
    stripe: mesh([...strake(1, 0.74, 0.9, 0.03), ...strake(-1, 0.74, 0.9, 0.03)]),
    deck: mesh(RIBS.slice(1).map(([x, w, y], i): V3[] => { const [x0, w0, y0] = RIBS[i]; return [[x0, y0 - DECK, w0], [x, y - DECK, w], [x, y - DECK, -w], [x0, y0 - DECK, -w0]]; })),
    rails: ([1, -1] as const).map((z) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(RIBS.map(([x, w, y]) => new THREE.Vector3(x, y, z * w)), false, "catmullrom", 0.2), 48, 0.11, 7)),
  };
};
/** The name on the boat's side. */
const nameplate = () => canvasTexture(560, 110, (g) => { g.font = `800 84px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff6e2"; g.fillText("Wonderland", 280, 58); });

/* ── the water it throws ── */

/** Five jets: where each leaves the deck, how high it goes, and where it comes down on the pool (jay's drawing, from left to right). */
const JETS: { from: [x: number, z: number]; top: number; to: [x: number, z: number] }[] = [
  { from: [-2.9, 0], top: 4.7, to: [-8.3, 0.5] }, { from: [-0.6, -0.2], top: 6.4, to: [-6.3, -2.5] },
  { from: [0.3, 0.1], top: 8, to: [6.4, -2.6] }, { from: [1.5, 0.3], top: 6, to: [7.4, 1.7] }, { from: [3.1, 0], top: 4.6, to: [8.5, 0.1] },
];
const SPRING = 1.62; // 물이 솟는 높이: 갑판 위의 놋쇠 꼭지
/** Where the water of one jet is, `k` of the way (0 leaves the boat, 1 meets the pool): up fast, over, and down, as thrown water goes. */
function along({ from, top, to }: (typeof JETS)[number], k: number, out = new THREE.Vector3()) {
  const a = Math.sqrt(top - SPRING), b = Math.sqrt(top - WATER), s = k * (a + b);
  return out.set(from[0] + (to[0] - from[0]) * k, SPRING + 2 * a * s - s * s, from[1] + (to[1] - from[1]) * k);
}
/** A jet as a tube, thin at the boat and wider and looser on the way down. Its picture runs along it. */
function jet(j: (typeof JETS)[number]) {
  const rows = 34, sides = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), up = new THREE.Vector3(-(j.to[1] - j.from[1]), 0, j.to[0] - j.from[0]).normalize();
  for (let i = 0; i <= rows; i++) {
    const k = i / rows, r = 0.1 + 0.17 * k ** 1.4;
    along(j, k, p); along(j, Math.min(1, k + 0.01), q); along(j, Math.max(0, k - 0.01), t); t.subVectors(q, t).normalize(); n.crossVectors(t, up).normalize(); m.crossVectors(t, n);
    for (let s = 0; s <= sides; s++) { const a = (s / sides) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r; pos.push(p.x + n.x * c + m.x * d, p.y + n.y * c + m.y * d, p.z + n.z * c + m.z * d); uv.push(s / sides, k * 3); }
  }
  for (let i = 0; i < rows; i++) for (let s = 0; s < sides; s++) { const a = i * (sides + 1) + s, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Long bright streaks on clear water. */
const streaks = () => {
  let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(64, 256, (g) => {
    g.fillStyle = "rgba(196,236,252,.6)"; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 26; i++) { const x = rnd() * 64, y = rnd() * 256, h = 30 + rnd() * 90, w = 3 + rnd() * 6; g.fillStyle = i % 3 ? "rgba(255,255,255,.75)" : "rgba(120,200,236,.5)"; for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + dy, w / 2, h / 2, 0, 0, 7); g.fill(); } }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
const DROP = new THREE.IcosahedronGeometry(1, 1), RING = lying(new THREE.RingGeometry(0.72, 1, 28)), DROPS = 26, WAVES = 2;
const o = new THREE.Object3D();

/** The boat fountain in the middle of Wonderland. `still` keeps the water in the air without moving it. */
export function Fountain({ night, still }: { night: boolean; still: boolean }) {
  const made = useMemo(() => ({
    ...boat(), curb: band(POOL.a - RIM, POOL.b - RIM, POOL.a - 0.06, POOL.b - 0.06, 0.62), wall: band(POOL.a - RIM - 0.1, POOL.b - RIM - 0.1, POOL.a - RIM + 0.06, POOL.b - RIM + 0.06, 0.5),
    water: lying(new THREE.ShapeGeometry(oval(POOL.a - RIM, POOL.b - RIM), 40)), jets: JETS.map(jet),
  }), []);
  const mats = useMemo(() => ({
    water: new THREE.MeshLambertMaterial({ map: ripples() }), stream: new THREE.MeshBasicMaterial({ map: streaks(), transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide }),
    drop: new THREE.MeshBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.9 }), name: new THREE.MeshBasicMaterial({ map: nameplate(), transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    waves: JETS.flatMap(() => Array.from({ length: WAVES }, () => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }))),
    glow: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(120,210,255,.55)"); c.addColorStop(0.5, "rgba(90,170,240,.22)"); c.addColorStop(1, "rgba(80,150,230,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) }),
  }), []);
  useEffect(() => () => {
    for (const g of [made.hull, made.stripe, made.deck, made.curb, made.wall, made.water, ...made.rails, ...made.jets]) g.dispose();
    for (const m of [mats.water, mats.stream, mats.name, mats.glow]) { m.map?.dispose(); m.dispose(); } for (const m of [mats.drop, ...mats.waves]) m.dispose();
  }, [made, mats]);
  useEffect(() => { mats.water.emissive.set(night ? "#1c5f86" : "#000000"); mats.stream.color.set(night ? "#a9dcff" : "#ffffff"); }, [mats, night]);
  const spray = useRef<THREE.Group>(null), drops = useRef<THREE.InstancedMesh>(null), rings = useRef<THREE.Group>(null), drawn = useRef(false);
  useFrame(({ clock, camera }) => {
    // 카메라가 못 위로 들어오면 (앨리스가 분수 너머에 설 때) 물줄기가 화면을 덮지 않게 감춘다
    const { x, y, z } = camera.position; spray.current!.visible = !(y < 9.5 && (x / (POOL.a + 1.5)) ** 2 + (z / (POOL.b + 1.5)) ** 2 < 1);
    if (still && drawn.current) return;
    drawn.current = true;
    const t = still ? 0.4 : clock.elapsedTime;
    mats.water.map!.offset.set(t * 0.018, Math.sin(t * 0.3) * 0.03); mats.stream.map!.offset.y = -(t * 1.5) % 1;
    JETS.forEach((j, i) => {
      for (let n = 0; n < DROPS; n++) { // 물줄기 곁을 같이 나는 물방울: 솟을 때는 붙어 있고 떨어지며 흩어진다
        const k = (t * 0.62 + n / DROPS + i * 0.13) % 1, a = n * 2.4, off = 0.06 + 0.42 * k * k * (0.4 + ((n * 7) % 5) / 6);
        along(j, k, o.position); o.position.x += Math.cos(a) * off; o.position.y += Math.sin(a * 1.7) * off * 0.6; o.position.z += Math.sin(a) * off; o.scale.setScalar(0.05 + 0.05 * ((n * 3) % 4) / 3); o.updateMatrix();
        drops.current!.setMatrixAt(i * DROPS + n, o.matrix);
      }
      for (let n = 0; n < WAVES; n++) { const k = (t * 0.7 + n / WAVES + i * 0.21) % 1, ring = rings.current!.children[i * WAVES + n]; ring.scale.setScalar(0.25 + k * 0.85); mats.waves[i * WAVES + n].opacity = (1 - k) * 0.8; }
    });
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  const hull = solid("#b5532f"), wood = solid("#e0a86a");
  return (
    <group>
      <mesh geometry={made.curb} material={solid("#e6dac6")} castShadow receiveShadow /><mesh geometry={made.wall} material={solid("#b9a98f")} receiveShadow />
      <mesh geometry={made.water} material={mats.water} position={[0, WATER, 0]} receiveShadow />
      <mesh geometry={made.hull} material={hull} castShadow receiveShadow /><mesh geometry={made.stripe} material={solid("#fff1d6")} />
      <mesh geometry={made.deck} material={wood} receiveShadow />{made.rails.map((g, i) => <mesh key={i} geometry={g} material={solid("#7a3a20")} castShadow />)}
      <Part c="#7a3a20" at={[5.3, 1.8, 0]} s={[0.2, 0.22, 3.5]} />
      {[-3.9, 2.4, 4.4].map((x) => <Part key={x} c="#c98d52" at={[x, 1.6, 0]} s={[0.4, 0.12, x < -3 ? 2.3 : 3.2]} />)}
      {[1, -1].map((k) => <mesh key={k} geometry={PLANE} material={mats.name} position={[1.3, 0.93, k * 1.63]} rotation={[-lean * k, k > 0 ? 0 : Math.PI, 0]} scale={[4.3, 0.845, 1]} />)}
      {JETS.map(({ from: [x, z] }, i) => <group key={i} position={[x, 0, z]}><Part g={TUBE} c="#d9a441" at={[0, 1.52, 0]} s={[0.24, 0.16, 0.24]} /><Part g={TUBE} c="#f0c766" at={[0, 1.62, 0]} s={[0.15, 0.2, 0.15]} /></group>)}
      <group ref={spray}>
        {made.jets.map((g, i) => <mesh key={i} geometry={g} material={mats.stream} renderOrder={2} />)}
        <instancedMesh ref={drops} args={[DROP, mats.drop, JETS.length * DROPS]} frustumCulled={false} />
      </group>
      <group ref={rings}>{JETS.flatMap(({ to: [x, z] }, i) => Array.from({ length: WAVES }, (_, n) => <mesh key={`${i} ${n}`} geometry={RING} material={mats.waves[i * WAVES + n]} position={[x, WATER + 0.03 + n * 0.01, z]} renderOrder={1} />))}</group>
      {night && <mesh geometry={DISC} material={mats.glow} position={[0, 0.1, 0]} scale={[POOL.a + 7, 1, POOL.b + 7]} />}
    </group>
  );
}
