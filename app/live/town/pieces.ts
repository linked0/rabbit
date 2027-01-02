"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { TOWN_FONT, canvasTexture, softenPaint, type V3 } from "./art";
import { ROUND_GAP } from "./places";
import { VILLAGE } from "./village";

// 원더랜드를 짓는 부품 상자 (jay, 2026-12-21: "apply new asset from a free library to all the asset like stores and street and other landscape
// completely"). 벽 · 문 · 지붕 · 나무 · 등불 · 가구는 모두 자유 이용(CC0) 모델이고, Quaternius 의 Medieval Village MegaKit 과 Stylized Nature, Kay
// Lousberg 의 KayKit 에서 왔다. 출처와 만드는 법은 scripts/town-kit.mjs 에 있다. 파일은 하나(kit.glb)이고, 집은 여기서 부품을 합쳐 짓는다.
// 마을을 동아시아 산골 마을처럼 바꾸면서(jay, 2026-12-23: "Can you apply this Naruto style to our town?") 산 모델을 더했다: Midnight Misfit Studio 의
// 일본 마을과 숲 모델. 사서 쓰는 것이라 git 에 넣지 않고(jp.bin, 만드는 법은 scripts/town-jp.mjs), 그 이름은 "jp:" 로 시작한다. 파일이 없으면 그 부품만 빠진다.

const FILE = "/live/town/kit.glb", JP_FILE = "/live/town/jp.bin", JP_MASK = [0x4a, 0x54, 0x77, 0x6e];
/** The kinds of paint in the file. Each piece uses a few of them. */
export type Slot = "wood" | "paint" | "plaster" | "tiles" | "brick" | "stones" | "rock" | "metal" | "glass" | "vine" | "leaf" | "needles" | "blossom" | "hedge" | "bark" | "plant" | "petals" | "grass" | "flat" | "glow" | "pane" | "cloud"
  | "terrazzo" | "roof" | "wall" | "thatch" | "jleaf" | "shoji" | "jp"; // 산 모델의 기와 · 회벽 · 초가 · 잎 · 창호지 · 나머지
/** `base` is a bought shape's own colour. A tint for its slot replaces it, made `shade` times as bright (a dark ridge stays darker than the tiles). */
type Shape = { slot: Slot; pos: Float32Array; nor: Float32Array; uv: Float32Array | null; col: Float32Array | null; idx: ArrayLike<number>; low: number; high: number; base?: [number, number, number]; shade?: number };
export type Tint = Partial<Record<Slot, string>>;
/** One piece, set down: `r` turns it about the vertical (or about all three axes), `s` scales it, `as` swaps one paint for another, `lift` makes it lighter, `over` paints the whole of it one colour. */
export type Put = { p: string; at?: V3; r?: number | V3; s?: number | V3; tint?: Tint; as?: Partial<Record<Slot, Slot>>; lift?: number; over?: string };

// 부품 상자에 없는 단순한 도형. 이름은 "@" 로 시작한다. 유리(@pane · @arc · @dome)는 pane 으로, 나머지는 flat 으로 칠한다. 다른 부품과 함께 합쳐지므로 아무리 많아도
// 그리는 횟수는 물감 수만큼이다. 크기는 반지름이나 한 변이 1 이다.
const prism = () => { // 밑면이 y = 0, 높이 1, z 로 누운 세모기둥
  const g = new THREE.BufferGeometry(), A = [-0.5, 0], B = [0.5, 0], C = [0, 1], pos: number[] = [], quad = (p: number[], q: number[]) => pos.push(...p, 0.5, ...q, 0.5, ...q, -0.5, ...p, 0.5, ...q, -0.5, ...p, -0.5);
  quad(B, C); quad(C, A); pos.push(...A, 0.5, ...B, 0.5, ...C, 0.5, ...B, -0.5, ...A, -0.5, ...C, -0.5);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(pos.slice(0, pos.length / 3).map((_, i) => i)); g.computeVertexNormals(); return g;
};
/** A single fabric panel with a rounded leading edge and a scalloped valance.
 * The panels meet along both sides, so a whole awning uses one opaque batch. */
function canvasPanel() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 6), pos = g.attributes.position;
  const rows = [[0, 0], [0.36, -0.04], [0.7, -0.16], [0.91, -0.32], [1, -0.51], [1.01, -0.72], [1.03, -1]];
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / 9), [z, y] = rows[row], x = pos.getX(i), fold = Math.cos(Math.PI * x);
    pos.setXYZ(i, x, y + (row === 6 ? 0.26 * (1 - fold) : 0.03 * fold), z + 0.018 * fold * z);
  }
  g.computeVertexNormals();
  return g;
}

// Half an ellipse with both fanlights, open underneath. Like the pitched
// greenhouse module it spans x,z = ±0.5 and rises from y = 0 to y = 1.
function vault() {
  const points: number[] = [];
  const ends = (i: number, z: number) => [Math.cos(i * Math.PI / 24) / 2, Math.sin(i * Math.PI / 24), z];
  for (let i = 0; i < 24; i++) {
    const a = ends(i, 0.5), b = ends(i + 1, 0.5), c = ends(i + 1, -0.5), d = ends(i, -0.5);
    points.push(...a, ...d, ...b, ...b, ...d, ...c, ...a, ...b, 0, 0, 0.5, ...c, ...d, 0, 0, -0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/** Overlapping courses of slate. Keep the small lip under each course sharp
 *  and vary the patina between facets, even on the untextured Unity mesh. */
function slate(sides: number, courses: number) {
  const points: number[] = [], shades: number[] = [];
  const section = (i: number, y: number, lip: number) => {
    const a = (i + 0.5) * Math.PI * 2 / sides;
    const r = (0.09 + 0.91 * (1 - y) ** (sides === 4 ? 1.55 : 1.25) + lip) / Math.cos(Math.PI / sides);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const face = (a: number[], b: number[], c: number[], d: number[], bottom: number, top: number) => {
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const shade of [bottom, bottom, top, bottom, top, top]) shades.push(shade, shade, shade);
  };
  for (let j = 0; j < courses; j++) {
    const y = j / courses, h = (j + 1) / courses;
    for (let i = 0; i < sides; i++) {
      const a = section(i, y, 0.045), b = section(i + 1, y, 0.045);
      const shine = 1 + 0.14 * Math.sin(12.87 * i + 2.4 * j);
      face(a, b, section(i + 1, h, 0), section(i, h, 0), shine, shine * 0.78);
      face(section(i, y, 0), section(i + 1, y, 0), b, a, 0.56, 0.78);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  g.computeVertexNormals();
  return g;
}

const UNITS: [name: string, slot: Slot, make: () => THREE.BufferGeometry][] = [
  ["@vault", "flat", vault],
  ["@spire", "flat", () => slate(12, 6)],
  ["@steeple", "flat", () => slate(4, 8)],
  ["@rib", "flat", () => new THREE.TorusGeometry(1, 0.035, 5, 24, Math.PI)],
  ["@finial", "flat", () => new THREE.SphereGeometry(1, 12, 8)],
  ["@band", "flat", () => new THREE.CylinderGeometry(1, 1, 1, 20)],
  ["@copper", "flat", () => new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)],
  ["@roundBox", "flat", () => new RoundedBoxGeometry(1, 1, 1, 1, 0.075)],
  ["@canvas", "flat", canvasPanel],
  ["@pane", "pane", () => new THREE.PlaneGeometry(1, 1)], ["@dome", "pane", () => new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2)],
  ["@arc", "pane", () => new THREE.CylinderGeometry(1, 1, 1, 36, 1, true, ROUND_GAP, Math.PI * 2 - ROUND_GAP * 2)], ["@arcband", "flat", () => new THREE.CylinderGeometry(1, 1, 1, 36, 1, true, ROUND_GAP, Math.PI * 2 - ROUND_GAP * 2)], // 앞이 트인 둥근 벽
  ["@box", "flat", () => new THREE.BoxGeometry(1, 1, 1)], ["@drum", "flat", () => new THREE.CylinderGeometry(1, 1, 1, 32)], ["@hoop", "flat", () => new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)], ["@cone", "flat", () => new THREE.ConeGeometry(1, 1, 24)],
  ["@prism", "flat", prism], ["@pyramid", "flat", () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4)], // 박공지붕과 네모난 뾰족지붕: 밑변의 한 변이 1
  ["@ball", "flat", () => new THREE.SphereGeometry(1, 24, 16)], ["@ring", "flat", () => new THREE.TorusGeometry(1, 0.16, 10, 30)], ["@arch", "flat", () => new THREE.TorusGeometry(1, 0.022, 6, 30, Math.PI)],
];
const LEAFY = new Set<Slot>(["leaf", "needles", "blossom", "hedge", "grass", "jleaf"]); // 아래는 짙고 위는 밝게 물들인다
const THIN = new Set<Slot>([...LEAFY, "vine", "plant", "petals"]); // 종이처럼 얇아 양면을 그린다
let shapes: Map<string, Shape[]> | null = null, loading: Promise<void> | null = null;
const paints = new Map<Slot, THREE.Material>();

const flat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) => { const out = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { out[i * n] = a.getX(i); out[i * n + 1] = a.getY(i); if (n > 2) out[i * n + 2] = a.getZ(i); } return out; };
type JpIndex = Record<string, { lo: number[]; hi: number[]; parts: { slot: Slot; rgb: [number, number, number]; shade: number; v: number; n: number; wide: boolean; pos: number; nor: number; idx: number }[] }>;
/** The bought models, unpacked from Wonderland's own format (scripts/town-jp.mjs writes it). */
async function loadJp(found: Map<string, Shape[]>) {
  const res = await fetch(JP_FILE); if (!res.ok) throw new Error(`${JP_FILE}: ${res.status}`);
  const buf = await res.arrayBuffer(), head = new DataView(buf);
  if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== "JTW1") throw new Error(`${JP_FILE}: not a Wonderland file`);
  const jl = head.getUint32(4, true), index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))) as JpIndex, body = new Uint8Array(buf, 8 + jl).slice();
  delete index["@models"]; // 하루 동안의 jp.bin 은 토끼와 고양이를 여기에 실었다. 이제는 쓰지 않는다
  for (let i = 0; i < body.length; i++) body[i] ^= JP_MASK[i % 4];
  for (const [name, { lo, hi, parts }] of Object.entries(index)) {
    const step = hi.map((h, k) => (h - lo[k]) / 65535 || 1);
    found.set(`jp:${name}`, parts.map(({ slot, rgb, shade, v, n, wide, pos: po, nor: no, idx: io }) => {
      const q = new Uint16Array(body.buffer, po, v * 3), nb = new Int8Array(body.buffer, no, v * 3), pos = new Float32Array(v * 3), nor = new Float32Array(v * 3);
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < v * 3; i++) { pos[i] = lo[i % 3] + q[i] * step[i % 3]; nor[i] = nb[i] / 127; if (i % 3 === 1) { low = Math.min(low, pos[i]); high = Math.max(high, pos[i]); } }
      return { slot, pos, nor, uv: null, col: null, idx: wide ? new Uint32Array(body.buffer, io, n) : new Uint16Array(body.buffer, io, n), low, high, base: rgb, shade };
    }));
  }
}
// 마을의 글꼴(Pretendard, SIL OFL). 간판과 말풍선은 캔버스에 한 번 그려 두고 다시 쓰므로, 글꼴이 다 온 다음에 마을을 짓는다. 늦으면 기다리지 않는다
/** Wait for Wonderland's font (globals.css loads it), at most a few seconds. */
const fontReady = () => Promise.race([Promise.all([700, 800].map((w) => document.fonts.load(`${w} 64px ${TOWN_FONT}`, "원더랜드 W"))).catch(() => []), new Promise((ok) => setTimeout(ok, 4000))]);
// One inlaid floor shared by every shop. The front is open to the sun, so
// bake the soft edge shadows only along the other three walls.
function terrazzo() {
  return canvasTexture(320, 320, (g) => {
    g.fillStyle = "#c7b9a4"; g.fillRect(0, 0, 320, 320);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
      const x = i * 32, y = j * 32;
      g.fillStyle = (i + j) % 2 ? "#fffdf4" : "#ece9e4";
      g.fillRect(x + 0.5, y + 0.5, 31, 31);
    }
    let seed = 409;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 3300; i++) {
      g.fillStyle = i % 2 ? "#95662b26" : "#2753601a";
      g.fillRect(rand() * 320, rand() * 320, 0.4 + rand(), 0.65 + rand());
    }
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
      g.save(); g.translate(i * 32, j * 32); g.rotate(Math.PI / 4);
      g.fillStyle = "#8a735b"; g.fillRect(-2, -2, 4, 4); g.restore();
    }
    g.lineWidth = 6; g.strokeStyle = "#386072"; g.strokeRect(10, 10, 300, 300);
    g.lineWidth = 1.5; g.strokeStyle = "#efb85a"; g.strokeRect(10, 10, 300, 300);
    for (const [x, y, a, b] of [[0, 0, 44, 0], [320, 0, 276, 0], [0, 0, 0, 40]]) {
      const fade = g.createLinearGradient(x, y, a, b);
      fade.addColorStop(0, "#29153566"); fade.addColorStop(1, "#29153500");
      g.fillStyle = fade; g.fillRect(0, 0, 320, 320);
    }
  });
}

const load = () => (loading ??= (async () => {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const font = fontReady(), jp = new Map<string, Shape[]>(), bought = loadJp(jp).then(() => true, (e) => { console.warn("Wonderland: the bought models are not here, so they are left out.", e); return false; });
  const { scene } = await loader.loadAsync(FILE), found = new Map<string, Shape[]>(), c = new THREE.Color();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry, g = new THREE.BufferGeometry(), src = o.material as THREE.MeshStandardMaterial, slot = src.name as Slot, name = (o.parent && o.parent !== scene && o.parent.name !== "kit" ? o.parent.name : o.name);
    // 파일 안의 자리는 -1 ~ 1 로 눌러 담겨 있고, 똑같은 들보는 여러 부품이 나눠 쓴다. 따로 베껴 보통 숫자로 푼 다음에 제 크기로 옮긴다
    for (const k of ["position", "normal"]) g.setAttribute(k, new THREE.BufferAttribute(flat(from.attributes[k] as THREE.BufferAttribute, 3), 3));
    g.applyMatrix4(o.matrixWorld);
    const pos = g.attributes.position.array as Float32Array, rgb = from.attributes.color as THREE.BufferAttribute | undefined;
    const col = rgb ? flat(rgb, 3) : null;
    if (col) for (let i = 0; i < col.length; i += 3) { c.setRGB(col[i], col[i + 1], col[i + 2], THREE.SRGBColorSpace); col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; } // 파일에는 화면 색으로 적혀 있다
    let low = Infinity, high = -Infinity; for (let i = 1; i < pos.length; i += 3) { low = Math.min(low, pos[i]); high = Math.max(high, pos[i]); }
    const list = found.get(name) ?? []; if (!list.length) found.set(name, list);
    list.push({ slot, pos, nor: g.attributes.normal.array as Float32Array, uv: from.attributes.uv ? flat(from.attributes.uv as THREE.BufferAttribute, 2) : null, col, idx: from.index!.array, low, high });
    if (!paints.has(slot)) {
      const map = src.map; if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; }
      paints.set(slot, slot === "glass" ? new THREE.MeshBasicMaterial({ color: "#cdf0fb" }) : slot === "glow" ? new THREE.MeshBasicMaterial({ vertexColors: true })
        : new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THIN.has(slot) || slot === "flat" ? THREE.DoubleSide : THREE.FrontSide, alphaTest: THIN.has(slot) && map ? 0.45 : 0 }));
    }
  });
  paints.set("pane", new THREE.MeshPhongMaterial({ vertexColors: true, specular: "#d5f5ff", shininess: 40, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  paints.set("terrazzo", new THREE.MeshLambertMaterial({ vertexColors: true, map: terrazzo() }));
  paints.set("cloud", new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#b9cddd" }));
  const flatPaint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const s of ["roof", "wall", "thatch", "jleaf", "jp"] as Slot[]) paints.set(s, flatPaint);
  paints.set("shoji", new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  if (await bought) { for (const [k, v] of jp) found.set(k, v); VILLAGE.on = true; }
  for (const [name, slot, make] of UNITS) {
    const g = make(), pos = g.attributes.position.array as Float32Array;
    if (!g.index) g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
    g.computeBoundingBox();
    found.set(name, [{
      slot, pos, nor: g.attributes.normal.array as Float32Array, idx: g.index!.array,
      uv: g.attributes.uv ? g.attributes.uv.array as Float32Array : null,
      col: g.attributes.color ? g.attributes.color.array as Float32Array : null,
      low: g.boundingBox!.min.y, high: g.boundingBox!.max.y,
    }]);
  }
  await font;
  shapes = found;
})().catch((e) => { loading = null; throw e; }));
if (typeof window !== "undefined") load().catch(() => {});

/** "wait" until the pieces are here, "lost" when they can't be loaded. */
export function useKit(): "wait" | "here" | "lost" {
  // Keep the loaded set itself as the readiness signal. During live editing
  // React may preserve state across a reload of the module that owns the kit.
  const [ready, set] = useState<Map<string, Shape[]> | null | "lost">(shapes);
  useEffect(() => {
    let active = true;
    load().then(() => { if (active) set(shapes); }, () => { if (active) set("lost"); });
    return () => { active = false; };
  }, []);
  return ready === "lost" ? "lost" : ready && ready === shapes ? "here" : "wait";
}
/** True when the bought models came (jp.bin), so the town can be built with them. */
export const hasJp = () => !!shapes?.has("jp:machiya");
export const paintOf = (slot: Slot) => paints.get(slot)!;
/** A paint with a picture, laid on a big surface: one picture every `size` metres. */
export function spread(slot: Slot, w: number, d: number, size: number, color: string, x0 = 0, z0 = 0) {
  const map = (paints.get(slot) as THREE.MeshLambertMaterial).map!.clone();
  map.repeat.set(w / size, d / size); map.offset.set(x0 / size, -(z0 + d) / size); map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color });
}

const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), v = new THREE.Vector3(), tone = new THREE.Color(), top = new THREE.Color(), SUN = new THREE.Color("#fff6b0");
export type Built = { slot: Slot; geo: THREE.BufferGeometry }[];
/** Pieces joined into one shape per paint, coloured corner by corner. */
export function build(puts: Put[]): Built {
  const jobs = new Map<Slot, { s: Shape; put: Put }[]>();
  for (const put of puts) {
    const list = shapes?.get(put.p); if (!list) { if (put.p.startsWith("jp:")) continue; throw new Error(`Wonderland has no piece called ${put.p}`); } // 산 모델이 없으면 빼고 짓는다
    for (const s of list) { const slot = put.as?.[s.slot] ?? s.slot, l = jobs.get(slot); if (l) l.push({ s, put }); else jobs.set(slot, [{ s, put }]); }
  }
  return [...jobs].map(([slot, list]) => {
    const n = list.reduce((a, { s }) => a + s.pos.length / 3, 0), m = list.reduce((a, { s }) => a + s.idx.length, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
    let i = 0, j = 0;
    for (const { s, put } of list) {
      const { at = [0, 0, 0], r = 0, s: size = 1, lift = 1 } = put, count = s.pos.length / 3;
      Q.setFromEuler(typeof r === "number" ? E.set(0, r, 0) : E.set(...r)); M.compose(P.set(...at), Q, typeof size === "number" ? S.set(size, size, size) : S.set(...size)); NM.getNormalMatrix(M);
      const paint = put.over ?? put.tint?.[s.slot];
      if (s.base && !put.over) { if (paint) tone.set(paint).multiplyScalar(s.shade ?? 1); else tone.setRGB(...s.base); } else tone.set(paint ?? "#ffffff");
      const leafy = LEAFY.has(s.slot); top.copy(tone); if (leafy) top.lerp(SUN, 0.22);
      const low = tone.toArray(), up = top.toArray();
      for (let k = 0; k < count; k++) {
        const a = k * 3, b = (i + k) * 3;
        v.set(s.pos[a], s.pos[a + 1], s.pos[a + 2]).applyMatrix4(M).toArray(pos, b); v.set(s.nor[a], s.nor[a + 1], s.nor[a + 2]).applyMatrix3(NM).normalize(); if (leafy) { v.y += 1.3; v.normalize(); } v.toArray(nor, b); // 잎은 위를 보게 해서 속까지 밝힌다
        if (s.uv) { uv[(i + k) * 2] = s.uv[k * 2]; uv[(i + k) * 2 + 1] = s.uv[k * 2 + 1]; }
        const h = leafy ? (s.pos[a + 1] - s.low) / (s.high - s.low || 1) : 0, dark = (leafy ? 0.72 + 0.36 * h : 1) * lift;
        for (let q = 0; q < 3; q++) col[b + q] = (low[q] + (up[q] - low[q]) * h) * dark * (s.col && !put.over ? s.col[a + q] : 1);
      }
      for (let k = 0; k < s.idx.length; k++) idx[j + k] = s.idx[k] + i;
      i += count; j += s.idx.length;
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, arr, w] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2], ["color", col, 3]] as const) geo.setAttribute(name, new THREE.BufferAttribute(arr, w));
    if (slot !== "cloud" && slot !== "glow" && slot !== "glass" && slot !== "pane") softenPaint(geo.attributes.color);
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    return { slot, geo };
  });
}
