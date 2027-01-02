"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DISC, FONT, canvasTexture, solid, type V3 } from "./art";
import { POOL } from "./places";

// 광장 한가운데의 분수 (jay, 2026-12-31: "분수도 좀 예쁜걸로 찾아줘"). 흰 대리석 그릇 셋이 층층이 물을 넘기고, 못 가장자리에서 물줄기 열둘이 안쪽으로 휘어 떨어지고, 꼭대기에는 안내 토끼가 금빛
// 조각으로 서 있다. 어깨의 토끼(genie.tsx)를 본떠 광장 건너에서도 손짓이 잘 보이게 귀와 앞발을 크게 빚었다.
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
/** Broad, softly warped patches on the pool floor and fine caustics above them.
 * The two drift independently, while the colour of the depths stays put. */
function ripples() {
  const s = 160, floor = new Uint8Array(s * s * 4), light = new Uint8Array(floor.length);
  const { sin, cos, PI } = Math;
  for (let i = 0; i < s * s; ++i) {
    const u = 2 * PI * (i % s) / s, v = 2 * PI * Math.floor(i / s) / s;
    const x = u + 0.13 * sin(3 * v + cos(u)), y = v + 0.14 * cos(3 * u + sin(v));
    const wave = sin(5 * x + 2 * y) + cos(4 * y - 2 * x) + 0.6 * sin(5 * y + 4 * x);
    const pool = 193 + wave * 23, glint = 255 / (1 + wave * wave * 38);
    floor.set([pool, pool, pool, 255], i * 4);
    light.set([glint, glint, glint, 255], i * 4);
  }
  const tile = (bytes: Uint8Array, size: number) => {
    const map = new THREE.DataTexture(bytes, s, s);
    map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / size, 1 / size); map.needsUpdate = true;
    return map;
  };
  return { map: tile(floor, 8), emissiveMap: tile(light, 5) };
}

/** One surface for all four levels. Darken the water right under the rim. */
function water() {
  const pools = [[POOL.a - RIM, POOL.b - RIM, WATER], ...BOWLS.map(({ r, y }) => [r * 0.95, r * 0.95, y - 0.07])];
  return mergeGeometries(pools.map(([a, b, h], level) => {
    const g = new THREE.RingGeometry(0.001, 1, level ? 48 : 80, 10);
    const { position, uv } = g.attributes, color = new THREE.Color(), rgb = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), r = Math.hypot(x, y);
      uv.setXY(i, x * a, y * b);
      color.set("#087fa5").lerp(SHALLOW, Math.sin(r * Math.PI * 0.9) ** 2);
      rgb.push(color.r, color.g, color.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
    return lying(g.scale(a, b, 1)).translate(0, h, 0);
  }));
}
const SHALLOW = new THREE.Color("#4ee2d9");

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
const shell = (r: number, y: number, a: number) => {
  const b = bowlAt(y), k = Math.min(1, r / b.r);
  return y < 1.7 ? r : r * (1 + 0.04 * k ** 2 * Math.cos(b.lobes * a));
};
/** A shape turned round the middle: `line` is its half from the side. `v` of its picture runs along the line. */
function turned(line: [number, number][], around = 160, rep = 1, radius = shell): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], row = around + 1;
  line.forEach(([r, y], j) => { for (let i = 0; i <= around; i++) { const a = (i / around) * Math.PI * 2, q = radius(r, y, a); pos.push(Math.sin(a) * q, y, Math.cos(a) * q); uv.push((i / around) * rep, j / (line.length - 1)); } });
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < around; i++) { const a = j * row + i, b = a + row; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // Share the highlight across the UV seam at the front, including the cap under the rabbit.
  const n = g.attributes.normal, left = new THREE.Vector3(), right = new THREE.Vector3();
  for (let start = 0; start < pos.length / 3; start += row) {
    const end = start + around;
    left.fromBufferAttribute(n, start).add(right.fromBufferAttribute(n, end)).normalize();
    n.setXYZ(start, left.x, left.y, left.z); n.setXYZ(end, left.x, left.y, left.z);
  }
  return g;
}
/** A thin gold thread that follows a bowl's lip. */
const thread = ({ r, y, lobes }: (typeof BOWLS)[number]) => turned(Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2; return [r + 0.02 + Math.cos(a) * 0.055, y - 0.03 + Math.sin(a) * 0.055];
}), lobes * 6);
/** The water that runs over a bowl's lip: out a little, and down faster and faster. */
const curtain = ({ r, y, down, out, lobes }: (typeof BOWLS)[number]) => turned(
  Array.from({ length: 15 }, (_, i) => { const k = 1 - i / 14; return [r + (out - r) * k, y - (y - down) * k * k]; }),
  lobes * 6, lobes / 2, (radius, h, angle) => radius + 0.04 * r * Math.cos(lobes * angle) * (h - down) / (y - down),
);

/** Brass collars are widest at the foot of each carved stem. */
function brass() {
  const collars = [[1.7, 0.63], [0.65, 1.42], [0.78, 2.87], [0.36, 3.48], [0.5, 4.54], [0.43, 5.85]];
  const nozzle = turned([[0.24, 0], [0.21, 0.06], [0.12, 0.1], [0.1, 0.16], [0.06, 0.16]], 16);
  return mergeGeometries([
    ...BOWLS.map(thread),
    ...collars.map(([r, y]) => lying(new THREE.TorusGeometry(r, 0.065, 6, 48)).translate(0, y, 0)),
    ...RIMJETS.map(({ from: [x, z] }) => nozzle.clone().translate(x, WATER - 0.02, z)),
  ]);
}

/** The enamel frieze and the plaque follow the same ellipse as the stonework. */
function face(inset: number, height: number, arc = Math.PI) {
  const g = new THREE.PlaneGeometry(2 * arc, height, arc === Math.PI ? 96 : 20);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i);
    position.setXYZ(i, (POOL.a - inset) * Math.sin(a), 0.42 + position.getY(i), (POOL.b - inset) * Math.cos(a));
  }
  g.computeVertexNormals();
  return g;
}
const frieze = () => {
  const map = canvasTexture(256, 48, (g) => {
    g.fillStyle = "#277e85"; g.fillRect(0, 0, 256, 48);
    g.fillStyle = "#ebbd68"; g.fillRect(0, 0, 256, 6); g.fillRect(0, 42, 256, 6);
    for (let x = 16; x < 256; x += 32) {
      g.fillStyle = x === 112 ? "#fff0af" : "#70b8af";
      g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 13, 24); g.lineTo(x, 36); g.lineTo(x - 13, 24); g.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping; map.repeat.x = 36;
  return map;
};
/** The name on the front of the pool's rim. */
const nameplate = () => canvasTexture(560, 96, (g) => {
  g.fillStyle = "#f3c678"; g.beginPath(); g.roundRect(0, 0, 560, 96, 20); g.fill();
  g.fillStyle = "#134754"; g.beginPath(); g.roundRect(6, 6, 548, 84, 16); g.fill();
  g.fillStyle = "#fff5da"; g.font = `800 64px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Wonderland", 280, 51);
  for (const x of [42, 518]) { g.beginPath(); g.arc(x, 48, 6, 0, Math.PI * 2); g.fill(); }
});

/** A single casting of the guide, facing the square's arrival point. The raised paw clears
 * the cheek, and the ears splay differently so they stay distinct from the side as well. */
function statue() {
  const gold = 0xffb53b, pale = 0xffe9ac, rose = 0xd36b43, ink = 0x322334, teal = 0x097778;
  const pieces: THREE.BufferGeometry[] = [];
  function finish(g: THREE.BufferGeometry, tint: number) {
    const n = g.attributes.normal, rgb = new Float32Array(n.count * 3);
    const base = new THREE.Color(tint), c = new THREE.Color(), sky = new THREE.Color(0xfff3a7);
    for (let i = 0; i < n.count; i++) {
      const up = n.getY(i);
      c.copy(base);
      if (tint === gold) {
        // A broad reflection of the sunlit square, above a darker band of bronze.
        c.lerp(sky, THREE.MathUtils.smoothstep(up, -0.1, 0.8) * 0.7);
        c.multiplyScalar(0.72 + 0.55 * THREE.MathUtils.smoothstep(up, -0.35, 0.1) + 0.32 * up ** 4);
      }
      c.toArray(rgb, 3 * i);
    }
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  function form(at: V3, size: V3, color: number, roll = 0, yaw = 0, sides = 16) {
    finish(new THREE.SphereGeometry(1, sides, Math.round(sides * 0.625)).scale(...size).rotateZ(roll).rotateY(yaw).translate(...at), color);
  }
  // The head and all of its inlays tilt together, looking slightly up towards the camera.
  form([0, 0, 0], [0.59, 0.51, 0.48], gold, 0, 0, 32);
  form([0, -0.025, 0.2], [0.46, 0.38, 0.365], pale, 0, 0, 24);
  for (const k of [-1, 1]) {
    const lean = k < 0 ? 0.22 : -0.3, back = k < 0 ? -0.28 : 0.04;
    for (const inner of [false, true]) {
      const ear = new THREE.SphereGeometry(1, 20, 14);
      if (inner) ear.scale(0.106, 0.485, 0.071).translate(0, 0, 0.077);
      else ear.scale(0.17, 0.595, 0.135);
      finish(ear.rotateX(back).rotateZ(lean).translate(k * 0.29, 0.69, -0.045), inner ? rose : gold);
    }
    form([k * 0.18, 0.015, 0.532], [0.072, 0.106, 0.04], ink, 0, k * 0.34);
    form([k * 0.18 - 0.016, 0.055, 0.564], [0.024, 0.026, 0.013], 0xffffff, 0, k * 0.34, 10);
    form([k * 0.281, -0.11, 0.481], [0.061, 0.031, 0.017], rose, 0, k * 0.54);
    const smile = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.12, 0.554),
      new THREE.Vector3(k * 0.035, -0.181, 0.55), new THREE.Vector3(k * 0.082, -0.13, 0.545));
    finish(new THREE.TubeGeometry(smile, 7, 0.012, 6), ink);
  }
  form([0, -0.11, 0.563], [0.046, 0.033, 0.025], 0x9d3e35);
  pieces.forEach((g) => g.rotateZ(-0.08).rotateX(-0.12).translate(0, 0.995, 0));
  // Small feet fit within the six spouts. A raised paw, a pompom and an enamel bow.
  form([0, 0.372, 0], [0.379, 0.365, 0.32], gold, 0, 0, 24);
  form([0, 0.33, 0.145], [0.249, 0.222, 0.204], pale);
  form([0, 0.27, -0.326], [0.147, 0.145, 0.14], pale);
  form([-0.521, 0.563, 0.17], [0.135, 0.353, 0.138], gold, 0.96);
  form([-0.748, 0.777, 0.17], [0.14, 0.184, 0.137], gold, 0.27);
  form([0.34, 0.405, 0.21], [0.142, 0.233, 0.145], gold, 0.46);
  for (const k of [-1, 1]) {
    form([k * 0.173, 0.084, 0.056], [0.146, 0.095, 0.201], gold, 0, k * 0.22);
    form([k * 0.113, 0.528, 0.322], [0.123, 0.083, 0.061], teal, k * 0.32);
  }
  form([0, 0.526, 0.35], [0.078, 0.077, 0.064], gold);
  return mergeGeometries(pieces);
}

/* ── the water it throws ── */

type Jet = { from: [x: number, z: number]; top: number; to: [x: number, z: number]; low: number };
/** Twelve jets from the edge of the pool that bend inwards, and six small ones round the rabbit's feet. */
const RIMJETS: Jet[] = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 0.5) / 12) * Math.PI * 2, short = Math.abs(Math.sin(a)) > 0.9;
  const at = (k: number, theta = a): [number, number] => [Math.cos(theta) * (POOL.a - RIM) * k, Math.sin(theta) * (POOL.b - RIM) * k];
  // At the narrow ends the jets fan sideways so the spray clears the lowest bowl.
  return { from: at(0.92), top: short ? 1.68 : 2.65, to: short ? at(0.74, a - Math.sign(Math.sin(2 * a)) * 0.17) : at(0.62), low: WATER };
});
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
    const fill = g.createLinearGradient(0, 0, 64, 0);
    fill.addColorStop(0, "rgba(85,215,232,.65)"); fill.addColorStop(0.25, "#edffff"); fill.addColorStop(0.5, "rgba(122,228,249,.55)"); fill.addColorStop(0.75, "#ffffff"); fill.addColorStop(1, "rgba(85,215,232,.65)");
    g.fillStyle = fill; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 26; i++) { const x = rnd() * 64, y = rnd() * 256, h = 30 + rnd() * 90, w = 3 + rnd() * 6; g.fillStyle = i % 3 ? "rgba(255,255,255,.75)" : "rgba(120,200,236,.5)"; for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + dy, w / 2, h / 2, 0, 0, 7); g.fill(); } }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
/** Falling water with gaps in it, so that the marble shows through. */
const threads = () => {
  let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(128, 256, (g) => {
    for (let i = 0; i < 38; i++) {
      const x = (i % 2) * 64 + (rnd() - 0.5) * 38, y = rnd() * 256, h = 70 + rnd() * 150, w = 2 + rnd() * 7;
      g.fillStyle = i % 3 ? `rgba(242,255,255,${0.35 + rnd() * 0.4})` : "rgba(88,207,233,.6)";
      for (const dx of [0, 128]) for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + dx, y + dy, w / 2, h / 2, 0, 0, 7); g.fill(); }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
/** A broken line of bubbles where each curtain hits the next level. */
const froth = () => {
  let q = 25;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const map = canvasTexture(128, 48, (g) => {
    for (let i = 0; i < 98; ++i) {
      const x = rnd() * 128, y = 24 + (rnd() - rnd()) * 19, r = 1 + rnd() * 5;
      g.fillStyle = i % 3 ? "rgba(230,255,252,.78)" : "rgba(255,255,255,.3)";
      for (const dx of [-128, 0, 128]) { g.beginPath(); g.ellipse(x + dx, y, r * 1.6, r, 0, 0, 7); g.fill(); }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
};
const DROP = new THREE.IcosahedronGeometry(1, 0), RING = lying(new THREE.RingGeometry(0.84, 1, 24)), DROPS = 9;
const o = new THREE.Object3D(), glint = new THREE.Color();

/** The fountain in the middle of Wonderland. `still` keeps the water in the air without moving it. */
export function Fountain({ night, still }: { night: boolean; still: boolean }) {
  const made = useMemo(() => ({
    step: band(POOL.a - RIM - 0.1, POOL.b - RIM - 0.1, POOL.a - 0.06, POOL.b - 0.06, 0.13),
    curb: band(POOL.a - RIM, POOL.b - RIM, POOL.a - 0.34, POOL.b - 0.34, 0.62),
    frieze: face(0.25, 0.24), plaque: face(0.21, 0.49, 0.15),
    water: water(), marble: turned(OUTLINE), brass: brass(), rabbit: statue(),
    falls: mergeGeometries(BOWLS.map(curtain)), jets: mergeGeometries(JETS.map(jet)),
    foam: mergeGeometries(BOWLS.map(({ out, down, lobes }) =>
      turned([[out * 1.09, down + 0.05], [out * 0.91, down + 0.05]], 72, lobes, (r) => r))),
  }), []);
  const mats = useMemo(() => ({
    water: new THREE.MeshPhongMaterial({ ...ripples(), vertexColors: true, specular: "#c1fdff", shininess: 60 }),
    stream: new THREE.MeshBasicMaterial({ map: streaks(), transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide }),
    fall: new THREE.MeshBasicMaterial({ map: threads(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    drop: new THREE.MeshBasicMaterial({ color: "#eefaff", transparent: true, opacity: 0.9 }),
    name: new THREE.MeshBasicMaterial({ map: nameplate(), alphaTest: 0.5 }),
    frieze: new THREE.MeshLambertMaterial({ map: frieze() }),
    marble: new THREE.MeshPhongMaterial({ color: "#fff7e6", specular: "#ecdabd", shininess: 42 }),
    gold: new THREE.MeshStandardMaterial({ color: "#edb649", roughness: 0.3, metalness: 0.28, emissive: "#d58318" }),
    rabbit: new THREE.MeshPhongMaterial({ vertexColors: true, specular: "#ffdd99", shininess: 42 }),
    waves: new THREE.MeshBasicMaterial({ color: "#ceffff", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
    foam: new THREE.MeshBasicMaterial({ map: froth(), transparent: true, opacity: 0.6, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(120,210,255,.55)"); c.addColorStop(0.5, "rgba(90,170,240,.22)"); c.addColorStop(1, "rgba(80,150,230,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) }),
  }), []);
  useEffect(() => () => {
    for (const g of Object.values(made)) g.dispose();
    mats.water.emissiveMap?.dispose();
    for (const m of Object.values(mats)) { m.map?.dispose(); m.dispose(); }
  }, [made, mats]);
  useEffect(() => {
    mats.water.emissive.set(night ? "#38dcff" : "#89e3eb");
    mats.gold.emissiveIntensity = night ? 0.64 : 0.11;
    if (night) mats.rabbit.color.setRGB(3.25, 2.32, 1.24);
    else mats.rabbit.color.setScalar(1);
    mats.marble.emissive.set(night ? "#2a5b6c" : "#000000");
    mats.frieze.emissive.set(night ? "#1a4548" : "#000000");
    for (const m of [mats.stream, mats.fall, mats.foam]) m.color.set(night ? "#a9eaff" : "#ffffff");
  }, [mats, night]);
  const spray = useRef<THREE.Group>(null), drops = useRef<THREE.InstancedMesh>(null), rings = useRef<THREE.InstancedMesh>(null), drawn = useRef(false);
  useFrame(({ clock, camera }) => {
    // 카메라가 못 위로 들어오면 (앨리스가 분수 너머에 설 때) 물줄기가 화면을 덮지 않게 감춘다
    const { x, y, z } = camera.position; spray.current!.visible = !(y < 9.5 && (x / (POOL.a + 1.5)) ** 2 + (z / (POOL.b + 1.5)) ** 2 < 1);
    if (still && drawn.current) return;
    drawn.current = true;
    const t = still ? 0.4 : clock.elapsedTime;
    mats.water.map!.offset.set(t * 0.018, Math.sin(t * 0.3) * 0.03);
    mats.water.emissiveMap!.offset.set(-t * 0.026, Math.sin(t * 0.64) * 0.038);
    mats.stream.map!.offset.y = -(t * 1.5) % 1; mats.fall.map!.offset.y = (t * 0.9) % 1;
    mats.foam.map!.offset.x = (t * 0.32) % 1;
    JETS.forEach((j, i) => {
      for (let n = 0; n < DROPS; n++) { // 물줄기 곁을 같이 나는 물방울: 솟을 때는 붙어 있고 떨어지며 흩어진다
        const k = (t * 0.9 + n / DROPS + i * 0.13) % 1, a = n * 2.4, off = (0.03 + 0.24 * k * k * (0.4 + ((n * 7) % 5) / 6)) * (j.low > 1 ? 0.4 : 1);
        along(j, k, o.position); o.position.x += Math.cos(a) * off; o.position.y += Math.sin(a * 1.7) * off * 0.6; o.position.z += Math.sin(a) * off; o.scale.setScalar((0.035 + 0.035 * ((n * 3) % 4) / 3) * (j.low > 1 ? 0.6 : 1)); o.updateMatrix();
        drops.current!.setMatrixAt(i * DROPS + n, o.matrix);
      }
    });
    RIMJETS.forEach(({ to: [x, z] }, i) => {
      const k = (t * 0.7 + i * 0.21) % 1;
      o.position.set(x, WATER + 0.03, z); o.scale.setScalar(0.18 + k * 0.6); o.updateMatrix();
      rings.current!.setMatrixAt(i, o.matrix); rings.current!.setColorAt(i, glint.setScalar((1 - k) * 0.62));
    });
    rings.current!.instanceMatrix.needsUpdate = true; rings.current!.instanceColor!.needsUpdate = true;
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={made.step} material={solid("#d0bda4")} receiveShadow />
      <mesh geometry={made.curb} material={mats.marble} castShadow receiveShadow />
      <mesh geometry={made.frieze} material={mats.frieze} receiveShadow />
      <mesh geometry={made.plaque} material={mats.name} />
      <mesh geometry={made.water} material={mats.water} receiveShadow />
      <mesh geometry={made.marble} material={mats.marble} castShadow receiveShadow />
      <mesh geometry={made.brass} material={mats.gold} />
      <mesh geometry={made.rabbit} material={mats.rabbit} position={[0, 5.9, 0]} castShadow />
      <group ref={spray}>
        <mesh geometry={made.falls} material={mats.fall} />
        <mesh geometry={made.jets} material={mats.stream} />
        <instancedMesh ref={drops} args={[DROP, mats.drop, JETS.length * DROPS]} frustumCulled={false} />
      </group>
      <mesh geometry={made.foam} material={mats.foam} />
      <instancedMesh ref={rings} args={[RING, mats.waves, RIMJETS.length]} frustumCulled={false} />
      {night && <mesh geometry={DISC} material={mats.glow} position={[0, 0.1, 0]} scale={[POOL.a + 7, 1, POOL.b + 7]} />}
    </group>
  );
}
