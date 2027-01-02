"use client";

import { useEffect, useMemo } from "react";
import { type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { PLANE, canvasTexture, solid, FONT, type V3 } from "./art";
import { Garden, benchBox } from "./garden";
import { SPRUCES, grove } from "./foliage";
import { BUSHES, CLIMB, GAPS, HILLWAY, HOUSES, LAMPS, PINE_CROWNS, SHOREWAY, TALL, TRAIL, TREES, WAY_OUT, WOOD_CROWNS, heightAt, inland, WIDE, offEdge, onStone, onTop, taken } from "./ground";
import { inlay } from "./inlay";
import { Heights } from "./heights";
import { cottage } from "./houses";
import { Kit, Many, type Spot } from "./kit";
import { Lift } from "./lift";
import type { Put, Tint } from "./pieces";
import { BEDS, BENCHES, LANES, SPANS, ZONES, beyond, edgeAt, halfEdge, type Zone } from "./places";
import { Sea } from "./sea";
import { earth, lowNet, mottled, ribbon } from "./terrain";
import { MODELS, VILLAGE, WALL, type Model } from "./village";

// 건물 말고 원더랜드를 이루는 것들: 돌바닥과 연석, 네 구역의 띠와 이름, 가게 사이의 등과 덤불, 네 모퉁이의 꽃밭, 벤치, 그리고 그 둘레의 풀밭과 언덕, 나무와 간판 없는 집들. 한가운데의 분수는
// fountain.tsx, 카페는 cafe.tsx, 아고라와 주제 판은 agora.tsx, 바다는 sea.tsx, 언덕 위의 들은 heights.tsx, 리프트는 lift.tsx 에 있다. 땅의 높이와 나무의 자리는 모두 ground.ts 에서 온다.
// 땅은 비워 둔다 (jay, 2026-12-30: "I want to clear unnecessary mess in the land"): 노점과 우물, 술통과 쌀섬, 물탱크, 등 줄과 남쪽 골목을 걷어 냈다.
// 2027-01-01 까지 풀밭은 네모난 판이었고 언덕은 그 끝에 놓인 공이었다. 이제 바다에 뜬 섬이라 앨리스가 언덕을 넘어 바닷가까지 걸어간다.
// 나무부터 가로등까지 모두 부품 상자(pieces.ts)에서 온 모델이다. 같은 모델은 한 번에 그린다(Many). 산 모델(jp.bin)이 오면 집 · 나무 · 등이 동아시아 마을의 것으로 바뀐다(village.ts).

/* ── where things stand ── */

const EDGE1 = 1; // 돌바닥은 가게의 앞까지, 가장자리보다 1m 넓게 깐다
/** The trees' crowns, as circles on the ground: the camera that looks at two people talking stays out of them (TownScene). */
export const CROWNS: [x: number, z: number, r: number][] = [...PINE_CROWNS.map(([x, z, r]): V3 => [x, z, r]), ...TREES.map(([x, z, s]): [number, number, number] => [x, z, 2.2 * s]), ...WOOD_CROWNS];
// 꽃밭 한가운데의 작은 벚나무도 두 사람을 보는 카메라가 비켜 간다
for (const [x, z] of BEDS) CROWNS.push([x, z, 1.7]);
// 언덕 위 들길의 포플러도 (heights.tsx): 두세 그루가 한 줄로 선다
for (const [x, z, s, side] of TALL) for (const k of [0, 1, 2]) CROWNS.push([x + k * 3.1 * side, z + k * 1.7, 1.3 * s]);
// 서비스가 없는 집들은 산 모델로 짓고, 그것이 없으면 부품 상자의 오두막을 놓는다
const LOOKS: [wall: string, roof: string, trim: string][] = [["#fff29a", "#f08a3a", "#5b9fe3"], ["#fdf0da", "#ee5a72", "#3fae93"], ["#d3e6ff", "#5b8fe8", "#ef6a5a"], ["#ffdfae", "#f07059", "#5b9fe3"], ["#e4e0ec", "#a99be3", "#e8506e"], ["#f9d5d8", "#e8506e", "#8f7fdc"], ["#d2f3e0", "#f08a3a", "#e8506e"]];
/** The lowest ground under a house, so that no corner of it hangs in the air. */
const under = (x: number, z: number) => Math.min(...[[0, 0], [3.5, 3], [3.5, -3], [-3.5, 3], [-3.5, -3]].map(([a, b]) => heightAt(x + a, z + b)));

/** Stones along the edge of the paving, where grass meets it: between the shops and beside the passage. None where a way out leads to the grass. */
const KERBS: Spot[] = [
  ...GAPS.filter(({ wide }) => wide < WAY_OUT).flatMap(({ s, wide }) => { const n = Math.max(1, Math.round(wide / 2)); return Array.from({ length: n }, (_, i) => { const { x, z, out } = edgeAt(s - wide / 2 + ((i + 0.5) * wide) / n, EDGE1); return { at: [x, 0, z] as V3, s: [wide / n / 2, 1.1, 0.8] as V3, r: out }; }); }),
  ...LANES.flatMap(([x0, z0, x1, z1]) => [-1, 1].flatMap((k) => Array.from({ length: 7 }, (_, i) => ({ at: [k < 0 ? x0 - 1 : x1 + 1, 0, z0 + ((i + 0.5) * (z1 - z0)) / 7] as V3, s: [(z1 - z0) / 14, 1.1, 0.8] as V3, r: (k * Math.PI) / 2 }))).filter(({ at: [x, , z] }) => beyond(x, z) > EDGE1 && !taken(x, z, 0.2))),
];
/** Small plants on the grass round the square, always in the same spots. */
const scatter = (n: number, seed: number, near: number, far: number, s: [number, number]): Spot[] => {
  let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = (rnd() - 0.5) * 210, z = (rnd() - 0.5) * 210, size = s[0] + rnd() * (s[1] - s[0]), r = rnd() * 7;
    if (!onStone(x, z, near) && onStone(x, z, far) && !taken(x, z, 0.7) && inland(x, z) > 9 && !onTop(x, z - 5) && offEdge(x, z) > 0.6) out.push({ at: [x, heightAt(x, z), z], s: size, r });
  }
  return out;
};
const by = <T,>(list: T[], n: number, i: number) => list.filter((_, k) => k % n === i);
const grown = (list: [number, number, number][], k: number, bury = 0.06): Spot[] => list.map(([x, z, s], i) => ({ at: [x, heightAt(x, z) - bury, z], s: s * k, r: i * 2.4 }));
const GREEN: Tint[] = [{ leaf: "#69b961" }, { leaf: "#47a884" }, { leaf: "#abd95e" }], PINK: Tint = { blossom: "#ff9dbc" }, NEEDLES: Tint = { needles: "#318970" };
const HEDGE: Tint = { hedge: "#41945b" }, BLADES: Tint = { grass: "#77be68" }, KERB: Tint = { rock: "#ffe9da" };
const green = TREES.filter((_, i) => i % 4 !== 1), trees = [0, 1, 2].map((i) => grown(by(green, 3, i), [0.81, 0.71, 0.84][i])), cherries = grown(TREES.filter((_, i) => i % 4 === 1), 0.37);
const spruces = grown(SPRUCES, 0.98, 0.24);
const hedges = [0, 1].map((i) => by(BUSHES, 2, i).map(({ x, z, k }, j): Spot => ({ at: [x, 0.05, z], s: [k, k * 1.2, k], r: j * 1.7 })));
const LAWN = {
  tuft: scatter(420, 7, 0.9, 70, [0.5, 0.9]), wisp: scatter(260, 11, 0.8, 70, [0.6, 1.1]), red: scatter(110, 23, 0.9, 60, [0.45, 0.7]), yellow: scatter(110, 31, 0.9, 60, [0.45, 0.66]), violet: scatter(90, 43, 0.8, 56, [0.9, 1.5]),
  fern: scatter(26, 57, 2.4, 50, [0.28, 0.4]), rock: scatter(26, 71, 1.8, 60, [0.4, 1]), shroom: scatter(26, 83, 1.2, 44, [1, 2.6]),
};
const LEAVES: Tint[] = [{ jleaf: "#66b95d" }, { jleaf: "#48a775" }, { jleaf: "#a4ce55" }, { jleaf: "#31856c" }];
/** The bought trees are their real size, the kit's were small: `k` makes up the difference. */
const big = (list: Spot[], k: number): Spot[] => list.map((x) => ({ ...x, s: typeof x.s === "number" ? x.s * k : x.s ? [x.s[0] * k, x.s[1] * k, x.s[2] * k] : k }));
const lamps: Spot[] = LAMPS.map(({ x, z, r }) => ({ at: [x, heightAt(x, z), z], s: 1.2, r })); // 등은 광장 쪽으로 걸린다
const poles: Spot[] = lamps.map((l) => ({ ...l, s: 1.55 }));
/** A house of the village for each cottage spot: a bought model, about 7.4 by 6 m, under one of the village's roofs. */
const HOME: Record<Model, number> = { machiya: 1, shop: 1.1, kura: 1.2, teahouse: 1.1, minka: 0.86, servery: 1.3 };
const homeOf = (m: Model, at: V3, r: number, roof: string, k = 1): Put => ({ p: `jp:${m}`, at: [at[0] - Math.cos(r) * (MODELS[m].mid ?? 0) * HOME[m] * k, at[1], at[2] + Math.sin(r) * (MODELS[m].mid ?? 0) * HOME[m] * k], r, s: HOME[m] * k, tint: { roof, wall: WALL } });

/** What stands on the square: flower beds in its corners, benches by the fountain, a pair of pots at the passage, and Wonderland's mushrooms. */
const flowers = (): Put[] => BEDS.flatMap(([x, z, r]): Put[] => {
  const at = (k: number, n: number, off = 0) => Array.from({ length: n }, (_, i): V3 => { const a = ((i + off) / n) * Math.PI * 2; return [x + Math.sin(a) * r * k, 0.26, z + Math.cos(a) * r * k]; });
  return [
    { p: "@hoop", at: [x, 0.16, z], s: [r + 0.065, 0.2, r + 0.065], tint: { flat: "#346361" } },
    { p: "@hoop", at: [x, 0.27, z], s: [r + 0.07, 0.045, r + 0.07], tint: { flat: "#d69c54" } },
    ...at(0.57, 9).map((p, i): Put => ({ p: i % 3 === 2 ? "flower1" : "flowers", at: p, r: i * 1.9, s: 0.51 + (i % 3) * 0.06 })),
    ...at(0.36, 6, 0.5).map((p, i): Put => ({ p: "violets", at: p, r: i * 2.3, s: 1.3 })),
    { p: "toadstool", at: [x + r * 0.35, 0.24, z + r * 0.3], s: 1.3 }, // 이상한 나라의 버섯
  ];
});
const SQUARE = (jp: boolean): Put[] => [
  ...flowers(), ...BENCHES.map(({ at: [x, z], turn }): Put => ({ p: jp ? "jp:redbench" : "bench", at: [x, 0, z], r: turn, s: jp ? 1.25 : 1.3 })),
  ...BENCHES.flatMap(benchBox),
  ...[-1, 1].map((k): Put => (jp ? { p: "jp:pottedpine", at: [k * 5.4, 0, -37.4], s: 1.3 } : { p: "potted", at: [k * 5.4, 0, -37.4], s: 4.2 })),
];

/* ── ground ── */

// 길바닥: 반듯하게 다듬은 돌판을 줄지어 엇갈려 깐다 (jay, 2026-12-23: "I don't like the road surface. Can you search a more clean and neat
// texture?"). 산 모델 가운데 신사 앞 돌바닥(Jpn_Shrine_Paving)의 판 모양과 색을 따르되, 마을이 밝으니 한결 옅게 칠했다. 사진 질감은 이 마을의 평평한
// 색과 어울리지 않아서 쓰지 않았다. 한 장의 그림이 PAVE m 를 덮고, 줄과 판이 그림 가장자리에서 이어진다.
const PAVE = 7.5;
let slabs: THREE.CanvasTexture | null = null;
const paving = () => (slabs ??= (() => {
  let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 1024, ROWS = 10, rh = S / ROWS, gap = 5;
  const map = canvasTexture(S / 2, S / 2, (g) => {
    g.setTransform(1, 0, 0, 1, 0, 0); // canvasTexture 는 두 배로 그린다. 여기서는 한 픽셀씩 그린다
    g.fillStyle = "#c8bda9"; g.fillRect(0, 0, S, S); // 줄눈
    for (let r = 0; r < ROWS; r++) {
      let x = rnd() * S * 0.3; const end = x + S, y = r * rh;
      while (x < end) {
        const next = Math.round((0.85 + rnd() * 0.65) * rh * 1.7);
        const w = x + next + rh > end ? end - x : next, k = rnd(), tone = k < 0.12 ? "#eddbc2" : k < 0.24 ? "#e2dfd5" : k < 0.6 ? "#f0e9d9" : "#ede6d7";
        for (const dx of [-S, 0, S]) {
          const x0 = x + dx + gap / 2, w0 = w - gap;
          if (x0 > S || x0 + w0 < 0) continue;
          g.fillStyle = tone; g.beginPath(); g.roundRect(x0, y + gap / 2, w0, rh - gap, 7); g.fill();
          g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x0 + 5, y + gap / 2 + 3, w0 - 10, 3); // 윗날의 빛
          g.fillStyle = "rgba(120,100,80,.12)"; g.fillRect(x0 + 5, y + rh - gap / 2 - 6, w0 - 10, 3); // 아랫날의 그늘
        }
        x += w;
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
})());
/** Paving laid on a `w` by `d` surface whose corner is at (x0, z0): the slabs run on from one piece into the next. */
export function paved(w: number, d: number, color: string, x0 = 0, z0 = 0) {
  const map = paving().clone();
  map.repeat.set(w / PAVE, d / PAVE); map.offset.set(x0 / PAVE, -(z0 + d) / PAVE); map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color });
}

/** The same paving on a flat shape whose corners are metres on the ground (`slab`), with the slabs running on into the lane. */
function pavedShape(color: string) { const map = paving().clone(); map.repeat.set(1 / PAVE, 1 / PAVE); map.needsUpdate = true; return new THREE.MeshLambertMaterial({ map, color }); }
/** The square's outline, moved out by `grow`. */
const outline = (grow: number) => { const n = 160, h = halfEdge(grow); return Array.from({ length: n }, (_, i) => { const { x, z } = edgeAt(-h + (2 * h * i) / n, grow); return new THREE.Vector2(x, -z); }); };
/** A flat piece of the ground with one outline, and the middle left out when there is a second. */
const slab = (out: THREE.Vector2[], hole?: THREE.Vector2[]) => { const s = new THREE.Shape(out); if (hole) s.holes.push(new THREE.Path(hole)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
const round = (x: number, z: number, r: number, n = 40) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return new THREE.Vector2(x + Math.cos(a) * r, -z + Math.sin(a) * r); });

/** A strip of the paving along the square's edge, from `a` to `b` metres along it, between `g0` and `g1` metres out from it. */
const strip = (a: number, b: number, g0: number, g1: number) => {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / 1.2)), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; for (const g of [g0, g1]) { const { x, z } = edgeAt(s, 0), { out } = edgeAt(s, 0); pos.push(x + Math.sin(out) * g, 0, z + Math.cos(out) * g); } if (i) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
};
/** Where each quarter's name is painted on the paving: metres along the edge, and how far in from it. */
const NAMES: Record<Zone, [s: number, inward: number]> = { market: [9.5, 6.4], assets: [38.5, 6.2], money: [-46, 6], chain: [-88, 6.2] };
/** A quarter's name in its colour, flat on the ground. It reads the right way up from the middle of the square. */
function ZoneName({ zone, text, color }: { zone: Zone; text: string; color: string }) {
  const { map, w } = useMemo(() => { const g0 = document.createElement("canvas").getContext("2d")!, font = `800 96px ${FONT}`; g0.font = font; const W = Math.ceil(g0.measureText(text).width) + 30; return { w: W / 130, map: canvasTexture(W, 130, (g) => { g.font = font; g.textBaseline = "middle"; g.lineWidth = 12; g.strokeStyle = "rgba(255,252,242,.85)"; g.strokeText(text, 15, 68); g.fillStyle = color; g.fillText(text, 15, 68); }) }; }, [text, color]);
  useEffect(() => () => map.dispose(), [map]);
  const [s, inward] = NAMES[zone], { x, z, out } = edgeAt(s, -inward), h = 1.9;
  return <mesh geometry={PLANE} position={[x, 0.07, z]} rotation={[-Math.PI / 2, 0, out - Math.PI]} scale={[w * h, h, 1]} receiveShadow><meshLambertMaterial map={map} transparent depthWrite={false} opacity={0.9} /></mesh>;
}

/** The light a lamp throws on the ground at night. */
const pool = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(255,206,110,.5)"); c.addColorStop(0.45, "rgba(255,190,90,.2)"); c.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) });

export function Land({ night, still, names, onPick, onLift }: { night: boolean; still: boolean; names: Record<Zone, string>; onPick: (x: number, z: number) => void; onLift: () => void }) {
  // 광장의 돌과 통로의 돌은 이어진다
  const jp = VILLAGE.on, road = "#ffffff";
  const crowns = useMemo(grove, []);
  useEffect(() => () => crowns.dispose(), [crowns]);
  const mats = useMemo(() => ({ grass: new THREE.MeshLambertMaterial({ map: mottled(), vertexColors: true }), path: earth(), climb: earth(undefined, 5.2), square: pavedShape(road), lanes: LANES.map(([x0, z0, x1, z1]) => paved(x1 - x0 + 2, z1 - z0, road, x0 - 1, z0)), line: new THREE.MeshLambertMaterial({ color: "#cdb798" }), heart: inlay(), soil: new THREE.MeshLambertMaterial({ color: "#7f9e58" }), pool: pool() }), [road]);
  // 돌바닥의 무늬: 가장자리의 띠, 분수를 두른 띠와 그 안의 밝은 바닥. 꽃밭은 낮은 돌 테두리 안에 있다. 가장자리에는 구역마다 그 색의 띠를 두른다
  const geos = useMemo(() => ({ low: lowNet(), trail: ribbon([[0, -51.6], ...TRAIL.slice(1)], WIDE.trail), hill: ribbon(HILLWAY, WIDE.hill), shore: ribbon(SHOREWAY, WIDE.shore), climb: ribbon(CLIMB, WIDE.climb), zones: ZONES.map(({ key }) => strip(...SPANS[key], -1.5, 0.1)), square: slab(outline(EDGE1)), line: slab(outline(-1.5), outline(-1.9)), soil: BEDS.map(([x, z, r]) => slab(round(x, z, r))), curbs: BEDS.map(([x, z, r]) => { const s = new THREE.Shape(round(x, z, r + 0.02)); s.holes.push(new THREE.Path(round(x, z, r - 0.32))); return new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).rotateX(-Math.PI / 2); }) }), []);
  useEffect(() => () => { for (const x of [mats.grass, mats.path, mats.climb, mats.square, ...mats.lanes, mats.heart, mats.pool]) { x.map?.dispose(); x.dispose(); } mats.line.dispose(); mats.soil.dispose(); }, [mats]);
  useEffect(() => () => { for (const g of [geos.low, geos.trail, geos.hill, geos.shore, geos.climb, ...geos.zones, geos.square, geos.line, ...geos.soil, ...geos.curbs]) g.dispose(); }, [geos]);
  const pick = (e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) { e.stopPropagation(); onPick(e.point.x, e.point.z); } };
  return (
    <group>
      <mesh geometry={geos.low} material={mats.grass} receiveShadow onClick={pick} />
      <mesh geometry={geos.trail} material={mats.path} receiveShadow renderOrder={1} /><mesh geometry={geos.shore} material={mats.path} receiveShadow renderOrder={1} /><mesh geometry={geos.hill} material={mats.climb} receiveShadow renderOrder={1} /><mesh geometry={geos.climb} material={mats.climb} receiveShadow renderOrder={1} />
      {LANES.map(([x0, z0, x1, z1], i) => <mesh key={i} geometry={PLANE} material={mats.lanes[i]} position={[(x0 + x1) / 2, 0.02, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[x1 - x0 + 2, z1 - z0, 1]} receiveShadow />)}
      <mesh geometry={geos.square} material={mats.square} position={[0, 0.03, 0]} receiveShadow />
      <mesh geometry={geos.square} material={mats.heart} position={[0, 0.034, 0]} receiveShadow />
      <mesh geometry={geos.line} material={mats.line} position={[0, 0.05, 0]} receiveShadow />
      {ZONES.map(({ key, color }, i) => <mesh key={key} geometry={geos.zones[i]} material={solid(color)} position={[0, 0.045, 0]} receiveShadow />)}{ZONES.map(({ key, color }) => <ZoneName key={key} zone={key} text={names[key]} color={color} />)}
      {geos.soil.map((g, i) => <mesh key={i} geometry={g} material={mats.soil} position={[0, 0.24, 0]} receiveShadow />)}{geos.curbs.map((g, i) => <mesh key={i} geometry={g} material={solid("#e6dac6")} castShadow receiveShadow />)}
      <Many p="Prop_ExteriorBorder_Straight1" items={KERBS} tint={KERB} lift={1.5} cast={false} />

      <mesh geometry={crowns} castShadow receiveShadow><meshLambertMaterial vertexColors /></mesh>
      {jp ? (<>
        {[0, 1, 2].map((i) => <Many key={i} p={["jp:oak", "jp:oakwide", "jp:maple"][i]} items={big(trees[i], 1.05)} tint={LEAVES[i]} vary={0.12} />)}
        <Many p="jp:cherry" items={big(cherries, 1.75)} vary={0.06} />
        <Many p="jp:spruce" items={spruces} tint={LEAVES[3]} vary={0.15} />
        <Many p="jp:bushlarge" items={big(hedges[0], 1)} tint={LEAVES[0]} vary={0.1} /><Many p="jp:bushbloom" items={big(hedges[1], 1)} vary={0.1} />
      </>) : (<>
      {[0, 1, 2].map((i) => <Many key={i} p={["tree1", "tree2", "tree3"][i]} items={trees[i]} tint={GREEN[i]} lift={1.25} vary={0.12} />)}
      <Many p="maple1" items={cherries} tint={PINK} vary={0.06} />
      <Many p="pine1" items={spruces} tint={NEEDLES} vary={0.15} />
      <Many p="bush" items={hedges[0]} tint={HEDGE} lift={1.25} vary={0.1} /><Many p="bushflower" items={hedges[1]} tint={GREEN[0]} vary={0.1} />
      </>)}
      <Many p="grass1" items={LAWN.tuft} tint={BLADES} cast={false} vary={0.15} /><Many p="wispy" items={LAWN.wisp} tint={BLADES} cast={false} vary={0.15} />
      <Many p="flowers" items={LAWN.red} cast={false} /><Many p="flower1" items={LAWN.yellow} cast={false} /><Many p="violets" items={LAWN.violet} cast={false} /><Many p="fern" items={LAWN.fern} cast={false} />
      <Many p="rock1" items={LAWN.rock} /><Many p="toadstool" items={LAWN.shroom} />
      {jp ? <Many p="jp:lanternpole" items={poles} /> : <Many p="post_lantern" items={lamps} />}
      {night && lamps.map(({ at: [x, y, z], r }) => <mesh key={`${x} ${z}`} geometry={PLANE} material={mats.pool} position={[x + Math.sin(r!) * 1.6, y + 0.08, z + Math.cos(r!) * 1.6]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} />)}
      <Kit id={jp ? "square jp" : "square"} puts={() => SQUARE(jp)} />
      <Garden still={still} />
      {jp ? <Kit id="homes" puts={() => HOUSES.map(({ m, at: [x, z], r, roof, k }) => homeOf(m, [x, under(x, z) - 0.05, z], r, roof, k))} /> : HOUSES.map(({ at: [x, z], r }, i) => { const [wall, roof, trim] = LOOKS[i % LOOKS.length]; return <group key={i} position={[x, under(x, z) - 0.05, z]} rotation={[0, r, 0]}><Kit id={`cottage ${i}`} puts={() => cottage({ wall, roof, trim }, i)} /></group>; })}

      <Heights jp={jp} grass={mats.grass} onPick={pick} />
      <Lift onPick={onLift} />
      <Sea still={still} night={night} />
    </group>
  );
}
