"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DISC, FONT, PLANE, Part, TUBE, canvasTexture, solid } from "./art";
import { POOL } from "./places";

// 광장 한가운데의 분수 (jay, 2026-12-31: "분수도 좀 예쁜걸로 찾아줘"). 흰 대리석 그릇 셋이 층층이 물을 넘기고, 못 가장자리에서 물줄기 열둘이 안쪽으로 휘어 떨어지고, 꼭대기에는 안내 토끼가 금빛
// 조각으로 서 있다. 받을 수 있는 모델은 어두운 중세 돌이거나 벽에 붙는 것뿐이라, 여기서 짓는다. 토끼만 어깨의 토끼(genie.tsx)와 같은 파일이다.
// 12월 26일부터 이날까지는 jay 의 손그림에서 온 나무배 분수였다.
// 걷는 땅(ground.ts 의 walkable)은 못의 테두리 밖까지라, 여기서 무엇을 바꾸든 POOL 안에 들어 있어야 한다.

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

/* ── the marble ── */

// 옆에서 본 반쪽: [가운데에서의 거리, 높이]. 받침에서 시작해 그릇 셋을 지나 토끼가 서는 자리까지 한 줄로 이어진다
const OUTLINE: [r: number, y: number][] = [
  [1.75, 0.2], [1.75, 0.6], [1.62, 0.72], [1.3, 0.8], [0.82, 1], [0.6, 1.35], [0.66, 1.62], [1.05, 1.78], [2, 1.98], [2.72, 2.32], [3, 2.6], [3.12, 2.72], [3.04, 2.8], [2.86, 2.72], [2.3, 2.46], [0.8, 2.3],
  [0.8, 2.86], [0.6, 2.96], [0.36, 3.12], [0.3, 3.4], [0.42, 3.62], [0.76, 3.74], [1.36, 3.88], [1.82, 4.14], [2, 4.32], [2.08, 4.41], [2.01, 4.48], [1.88, 4.41], [1.5, 4.22], [0.5, 4.1],
  [0.5, 4.54], [0.36, 4.62], [0.22, 4.76], [0.2, 4.98], [0.32, 5.14], [0.68, 5.26], [0.98, 5.45], [1.1, 5.58], [1.14, 5.64], [1.09, 5.69], [1, 5.63], [0.72, 5.5], [0.42, 5.44], [0.42, 5.84], [0.36, 5.9], [0, 5.9],
];
/** The three bowls: how wide each is at its lip, how high the lip is, how many scallops it has, and where the water that runs over it comes down. */
const BOWLS = [{ r: 3.12, y: 2.76, lobes: 20, down: 0.42, out: 3.62 }, { r: 2.08, y: 4.45, lobes: 16, down: 2.68, out: 2.46 }, { r: 1.14, y: 5.67, lobes: 12, down: 4.38, out: 1.44 }];
const bowlAt = (y: number) => BOWLS[y < 2.9 ? 0 : y < 4.55 ? 1 : 2];
/** The lip of a bowl goes in and out like a shell's; the nearer the column, the rounder it is. */
const shell = (r: number, y: number, a: number) => { const b = bowlAt(y), k = Math.min(1, r / b.r); return r * (1 + 0.035 * k ** 5 * (y > 1.7 ? 1 : 0) * Math.cos(b.lobes * a)); };
/** A shape turned round the middle: `line` is its half from the side. `v` of its picture runs along the line. */
function turned(line: [number, number][], around = 120, rep = 1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], row = around + 1;
  line.forEach(([r, y], j) => { for (let i = 0; i <= around; i++) { const a = (i / around) * Math.PI * 2, q = shell(r, y, a); pos.push(Math.sin(a) * q, y, Math.cos(a) * q); uv.push((i / around) * rep, j / (line.length - 1)); } });
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < around; i++) { const a = j * row + i, b = a + row; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A thin gold thread that follows a bowl's lip. */
const thread = ({ r, y }: (typeof BOWLS)[number]) => turned(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [r + 0.02 + Math.cos(a) * 0.045, y - 0.03 + Math.sin(a) * 0.045]; }));
/** The water that runs over a bowl's lip: out a little, and down faster and faster. */
const curtain = ({ r, y, down, out }: (typeof BOWLS)[number]) => turned(Array.from({ length: 15 }, (_, i) => { const k = 1 - i / 14; return [r + (out - r) * k, y - (y - down) * k * k]; }), 96, Math.round(r * 3));
/** The name on the front of the pool's rim. */
const nameplate = () => canvasTexture(560, 110, (g) => { g.fillStyle = "#c99a3c"; g.beginPath(); g.roundRect(4, 4, 552, 102, 26); g.fill(); g.strokeStyle = "#fff3cf"; g.lineWidth = 4; g.beginPath(); g.roundRect(14, 14, 532, 82, 18); g.stroke(); g.font = `800 62px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fffaf0"; g.fillText("Wonderland", 280, 58); });
/** The guide rabbit as a statue. Its file has the light painted on and a dark line all round it (the skin that is pushed out); the statue leaves the line out and takes the town's own light. */
const statue = () => {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  return l.loadAsync("/live/town/rabbit-genie.glb").then(({ scene }) => {
    scene.updateMatrixWorld(true); let m: THREE.Mesh | null = null; scene.traverse((o) => { if (!m && o instanceof THREE.Mesh) m = o; });
    const src = m as THREE.Mesh | null; if (!src) return null;
    const p = src.geometry.getAttribute("position"), at = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(src.matrixWorld); at.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setIndex(src.geometry.getIndex()); g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -g.boundingBox!.min.y, 0);
    return g;
  }).catch(() => null);
};

/* ── the water it throws ── */

type Jet = { from: [x: number, z: number]; top: number; to: [x: number, z: number]; low: number };
/** Twelve jets from the edge of the pool that bend inwards, and six small ones round the rabbit's feet. */
const RIMJETS: Jet[] = Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * Math.PI * 2, at = (k: number): [number, number] => [Math.cos(a) * (POOL.a - RIM) * k, Math.sin(a) * (POOL.b - RIM) * k]; return { from: at(0.93), top: 2.5, to: at(Math.abs(Math.sin(a)) > 0.9 ? 0.86 : 0.62), low: WATER }; });
const TOPJETS: Jet[] = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return { from: [Math.cos(a) * 0.36, Math.sin(a) * 0.36], top: 6.32, to: [Math.cos(a) * 0.86, Math.sin(a) * 0.86], low: 5.62 }; });
const JETS = [...RIMJETS, ...TOPJETS];
/** Where the water of one jet is, `k` of the way (0 leaves the spout, 1 meets the water): up fast, over, and down, as thrown water goes. */
function along({ from, top, to, low }: Jet, k: number, out = new THREE.Vector3()) {
  const a = Math.sqrt(top - low), s = k * 2 * a;
  return out.set(from[0] + (to[0] - from[0]) * k, low + 2 * a * s - s * s, from[1] + (to[1] - from[1]) * k);
}
/** A jet as a tube, thin at the spout and wider and looser on the way down. Its picture runs along it. */
function jet(j: Jet) {
  const rows = 22, sides = 6, thin = j.low > 1 ? 0.4 : 0.75, pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), up = new THREE.Vector3(-(j.to[1] - j.from[1]), 0, j.to[0] - j.from[0]).normalize();
  for (let i = 0; i <= rows; i++) {
    const k = i / rows, r = (0.07 + 0.1 * k ** 1.4) * thin;
    along(j, k, p); along(j, Math.min(1, k + 0.01), q); along(j, Math.max(0, k - 0.01), t); t.subVectors(q, t).normalize(); n.crossVectors(t, up).normalize(); m.crossVectors(t, n);
    for (let s = 0; s <= sides; s++) { const a = (s / sides) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r; pos.push(p.x + n.x * c + m.x * d, p.y + n.y * c + m.y * d, p.z + n.z * c + m.z * d); uv.push(s / sides, k * 2); }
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
/** Falling water with gaps in it, so that the marble shows through. */
const threads = () => {
  let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(128, 256, (g) => {
    for (let i = 0; i < 44; i++) { const x = rnd() * 128, y = rnd() * 256, h = 70 + rnd() * 150, w = 2 + rnd() * 7; g.fillStyle = i % 3 ? `rgba(255,255,255,${0.35 + rnd() * 0.4})` : "rgba(150,214,242,.6)"; for (const dx of [-128, 0, 128]) for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + dx, y + dy, w / 2, h / 2, 0, 0, 7); g.fill(); } }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
const DROP = new THREE.IcosahedronGeometry(1, 0), RING = lying(new THREE.RingGeometry(0.72, 1, 24)), FOAM = lying(new THREE.RingGeometry(0.9, 1.08, 64)), DROPS = 9;
const o = new THREE.Object3D();

/** The fountain in the middle of Wonderland. `still` keeps the water in the air without moving it. */
export function Fountain({ night, still }: { night: boolean; still: boolean }) {
  const made = useMemo(() => ({
    step: band(POOL.a - RIM - 0.1, POOL.b - RIM - 0.1, POOL.a - 0.06, POOL.b - 0.06, 0.3), curb: band(POOL.a - RIM, POOL.b - RIM, POOL.a - 0.34, POOL.b - 0.34, 0.62), line: band(POOL.a - 0.36, POOL.b - 0.36, POOL.a - 0.3, POOL.b - 0.3, 0.44),
    water: lying(new THREE.ShapeGeometry(oval(POOL.a - RIM, POOL.b - RIM), 40)), marble: turned(OUTLINE), threads: BOWLS.map(thread), falls: BOWLS.map(curtain), jets: mergeGeometries(JETS.map(jet)),
  }), []);
  const mats = useMemo(() => ({
    water: new THREE.MeshLambertMaterial({ map: ripples() }), stream: new THREE.MeshBasicMaterial({ map: streaks(), transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide }), fall: new THREE.MeshBasicMaterial({ map: threads(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    drop: new THREE.MeshBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.9 }), name: new THREE.MeshBasicMaterial({ map: nameplate(), transparent: true }), gold: new THREE.MeshStandardMaterial({ color: "#e9b949", roughness: 0.38, metalness: 0.35, emissive: "#6b4708", emissiveIntensity: 0.35 }),
    waves: RIMJETS.map(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false })), foam: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(120,210,255,.55)"); c.addColorStop(0.5, "rgba(90,170,240,.22)"); c.addColorStop(1, "rgba(80,150,230,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) }),
  }), []);
  const [rabbit, setRabbit] = useState<THREE.BufferGeometry | null>(null);
  useEffect(() => { let on = true; statue().then((g) => { if (on) setRabbit(g); else g?.dispose(); }); return () => { on = false; }; }, []);
  useEffect(() => () => {
    for (const g of [made.step, made.curb, made.line, made.water, made.marble, made.jets, ...made.threads, ...made.falls]) g.dispose();
    for (const m of [mats.water, mats.stream, mats.fall, mats.name, mats.glow]) { m.map?.dispose(); m.dispose(); } for (const m of [mats.drop, mats.gold, mats.foam, ...mats.waves]) m.dispose();
  }, [made, mats]);
  useEffect(() => { mats.water.emissive.set(night ? "#1c5f86" : "#000000"); for (const m of [mats.stream, mats.fall]) m.color.set(night ? "#a9dcff" : "#ffffff"); }, [mats, night]);
  const spray = useRef<THREE.Group>(null), drops = useRef<THREE.InstancedMesh>(null), rings = useRef<THREE.Group>(null), drawn = useRef(false);
  useFrame(({ clock, camera }) => {
    // 카메라가 못 위로 들어오면 (앨리스가 분수 너머에 설 때) 물줄기가 화면을 덮지 않게 감춘다
    const { x, y, z } = camera.position; spray.current!.visible = !(y < 9.5 && (x / (POOL.a + 1.5)) ** 2 + (z / (POOL.b + 1.5)) ** 2 < 1);
    if (still && drawn.current) return;
    drawn.current = true;
    const t = still ? 0.4 : clock.elapsedTime;
    mats.water.map!.offset.set(t * 0.018, Math.sin(t * 0.3) * 0.03); mats.stream.map!.offset.y = -(t * 1.5) % 1; mats.fall.map!.offset.y = (t * 0.9) % 1; mats.foam.opacity = 0.5 + 0.18 * Math.sin(t * 5);
    JETS.forEach((j, i) => {
      for (let n = 0; n < DROPS; n++) { // 물줄기 곁을 같이 나는 물방울: 솟을 때는 붙어 있고 떨어지며 흩어진다
        const k = (t * 0.9 + n / DROPS + i * 0.13) % 1, a = n * 2.4, off = (0.03 + 0.24 * k * k * (0.4 + ((n * 7) % 5) / 6)) * (j.low > 1 ? 0.4 : 1);
        along(j, k, o.position); o.position.x += Math.cos(a) * off; o.position.y += Math.sin(a * 1.7) * off * 0.6; o.position.z += Math.sin(a) * off; o.scale.setScalar((0.035 + 0.035 * ((n * 3) % 4) / 3) * (j.low > 1 ? 0.6 : 1)); o.updateMatrix();
        drops.current!.setMatrixAt(i * DROPS + n, o.matrix);
      }
    });
    RIMJETS.forEach((_, i) => { const k = (t * 0.7 + i * 0.21) % 1, ring = rings.current!.children[i]; ring.scale.setScalar(0.18 + k * 0.6); mats.waves[i].opacity = (1 - k) * 0.8; });
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  const marble = solid("#f7f2e8");
  return (
    <group>
      <mesh geometry={made.step} material={solid("#ddd1bc")} receiveShadow /><mesh geometry={made.curb} material={marble} castShadow receiveShadow /><mesh geometry={made.line} material={mats.gold} />
      <Part c="#a87b2a" at={[0, 0.36, POOL.b + 0.02]} s={[2.36, 0.56, 0.07]} /><mesh geometry={PLANE} material={mats.name} position={[0, 0.37, POOL.b + 0.062]} scale={[2.3, 0.46, 1]} />
      <mesh geometry={made.water} material={mats.water} position={[0, WATER, 0]} receiveShadow />
      <mesh geometry={made.marble} material={marble} castShadow receiveShadow />{made.threads.map((g, i) => <mesh key={i} geometry={g} material={mats.gold} />)}
      {BOWLS.map(({ r, y }, i) => <mesh key={i} geometry={DISC} material={mats.water} position={[0, y - 0.07, 0]} scale={[r * 0.95, 1, r * 0.95]} />)}
      {rabbit && <mesh geometry={rabbit} material={mats.gold} position={[0, 5.88, 0]} scale={1.35} castShadow />}
      {RIMJETS.map(({ from: [x, z] }, i) => <Part key={i} g={TUBE} c="#e9b949" at={[x, WATER + 0.03, z]} s={[0.12, 0.14, 0.12]} />)}
      <group ref={spray}>
        {made.falls.map((g, i) => <mesh key={i} geometry={g} material={mats.fall} />)}
        <mesh geometry={made.jets} material={mats.stream} />
        <instancedMesh ref={drops} args={[DROP, mats.drop, JETS.length * DROPS]} frustumCulled={false} />
      </group>
      {BOWLS.map(({ down, out }, i) => <mesh key={i} geometry={FOAM} material={mats.foam} position={[0, down + 0.05, 0]} scale={[out, 1, out]} />)}
      <group ref={rings}>{RIMJETS.map(({ to: [x, z] }, i) => <mesh key={i} geometry={RING} material={mats.waves[i]} position={[x, WATER + 0.03, z]} />)}</group>
      {night && <mesh geometry={DISC} material={mats.glow} position={[0, 0.1, 0]} scale={[POOL.a + 7, 1, POOL.b + 7]} />}
    </group>
  );
}
