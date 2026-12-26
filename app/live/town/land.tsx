"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { BALL, BOX, DISC, PLANE, Pill, TUBE, canvasTexture, solid, type V3 } from "./art";
import { Cliff, cliffH, cliffZ } from "./cliff";
import { Sign } from "./Buildings";
import { cottage, gatehouse } from "./houses";
import { Kit } from "./kit";
import { build, paintOf, type Built, type Put, type Tint } from "./pieces";
import { ARCH, PLACES, STREETS, inCafe, type Rect, type StreetKey } from "./places";
import { MODELS, ROOFS, VILLAGE, WALL, type Model } from "./village";

// 건물 말고 동네를 이루는 것들: 잔디와 돌길, 연석, 나무와 꽃, 등불, 울타리, 광장 어귀의 문, 간판 없는 집들, 그리고 동네 너머의 언덕과 산과 구름.
// 나무부터 구름까지 모두 부품 상자(pieces.ts)에서 온 모델이다. 같은 모델은 한 번에 그린다(Many).
// 산 모델(jp.bin)이 오면 동아시아 마을이 된다(village.ts): 집 · 나무 · 등 · 흙담이 그것으로 바뀌고, 뒷줄에 집과 둥근 집과 물탱크가 들어차고, 뒤로 절벽이 선다.

type Spot = { at: V3; s?: number | V3; r?: number };

const planted = new Map<string, Built>();
/** Many copies of one piece in one draw per paint. */
function Many({ p, items, tint, as, lift, cast = true, vary = 0 }: { p: string; items: Spot[]; tint?: Tint; as?: Put["as"]; lift?: number; cast?: boolean; vary?: number }) {
  const parts = useMemo(() => { const k = `${p} ${JSON.stringify(tint)}`; let b = planted.get(k); if (!b) planted.set(k, (b = build([{ p, tint, as, lift }]))); return b; }, [p, tint, as, lift]);
  const g = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const x of g.current!.children as THREE.InstancedMesh[]) {
      items.forEach(({ at, s = 1, r = 0 }, i) => {
        o.position.set(...at); o.rotation.set(0, r, 0); if (typeof s === "number") o.scale.setScalar(s); else o.scale.set(...s);
        o.updateMatrix(); x.setMatrixAt(i, o.matrix);
        if (vary) x.setColorAt(i, c.setScalar(1 - vary * ((i * 0.618) % 1))); // 나무마다 밝기가 조금씩 다르다
      });
      x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; x.computeBoundingSphere();
    }
  }, [items, vary, parts]);
  return <group ref={g}>{parts.map(({ slot, geo }) => <instancedMesh key={slot} args={[geo, paintOf(slot), items.length]} castShadow={cast} receiveShadow />)}</group>;
}

/** Many copies of a plain shape, each its own size, turn and colour: the village's round houses and water tanks. */
function Shapes({ geo, items }: { geo: THREE.BufferGeometry; items: { at: V3; s: V3; r?: number; c: string }[] }) {
  const g = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), x = g.current!;
    items.forEach(({ at, s, r = 0, c: col }, i) => { o.position.set(...at); o.rotation.set(0, r, 0); o.scale.set(...s); o.updateMatrix(); x.setMatrixAt(i, o.matrix); x.setColorAt(i, c.set(col)); });
    x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; x.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={g} args={[geo, solid("#ffffff"), items.length]} castShadow receiveShadow />;
}

/* ── where things stand ── */

// 거래소 거리 북쪽 건물 사이의 나무와 덤불은 길 건너 회사 셋(JBroker · JCustody · JBacked)의 문 앞 카메라를 가리지 않게 건물 뒤(북쪽)로 물렸다.
// 광장 동쪽 입구 곁의 나무 한 그루는 안내판(places.ts 의 BOARD) 뒤로, 광장 남쪽 한가운데의 소나무는 처음 보는 카메라(TownScene 의 WIDE) 뒤로 물렸다
const TREES: [number, number, number][] = [
  [-8.6, 24.8, 1], [8.7, 25, 0.95], [-9, 0.2, 0.85], [-15.5, -44, 1.1], [7.2, -51.5, 1.1], [-7.4, -52, 1.15],
  [-22, 0.6, 0.8], [32.6, -9.6, 1], [20.8, -37, 0.9], [-30.8, -37, 1], [-15.6, -36.5, 0.9], [47.6, -8.6, 1], [-35, -1, 1], [-46, -37, 1],
  [-30, 30.5, 1.2], [18.6, 24.8, 1.2], [-31, 44.5, 1.1], [20, 45, 1.2], // 광장 서쪽의 두 그루는 카페(places.ts 의 CAFE)를 비켜 더 서쪽으로
  [-24, 25, 1.1], [26, 26, 1.1], [35, 25, 1.1], [27.6, -11.5, 1], [38, -11.5, 1.1], [-29.6, -11, 1], [-40, -11.5, 1.1],
  [-9, 51, 1.2], [7, 53, 1.1], [-27, 50, 1.2], [26, 51, 1.2],
];
const PINES: [number, number, number][] = [
  [-14, 25.6, 1], [14.5, 25.2, 1.1], [-16, 55, 1.3], [2, 66.5, 1.3], [15, 57, 1.2], [36, 46, 1.3], [-36, 45, 1.3], [-20.5, 26.6, 1.1], [22, 26.6, 1.1], [41, 27, 1.2], [-38, 25, 1.2],
  [-14, -52, 1.3], [-10.5, -56.5, 1.1], [10.5, -56, 1.2], [14.5, -52, 1.3], [-14, -61, 1.4], [14, -61, 1.4], [-20, -57, 1.3], [20, -56, 1.3], [-9, -66, 1.3], [9, -66, 1.3], [28, -52, 1.2], [-29, -53, 1.2], [42, -51, 1.3], [-42, -50, 1.3], [-31.5, 37.5, 1.2], [24.5, 38, 1.2],
];
/** The trees' crowns, as circles on the ground: the camera that looks at two people talking stays out of them (TownScene). */
export const CROWNS: [x: number, z: number, r: number][] = [...TREES, ...PINES].map(([x, z, s]) => [x, z, 2.2 * s]);
const BUSHES: [number, number][] = [[-7.6, 23], [7.8, 26.2], [-7.4, 26.2], [7.4, -1.4], [-7.4, -22.2], [-6.5, -38.4], [6.6, -38.4], [-6.6, -49.8], [6.5, -49.6], [31.6, -6.8], [-22.4, 1.8], [20.8, -33.8], [-31, -34], [-12.6, 27.9], [14, 31], [-14.2, 44], [14.2, 44]];
// 울타리: 집과 집 사이 — [x0, z0, x1, z1]
const FENCES: [number, number, number, number][] = [[-5.3, -39.6, -5.3, -33.4], [5.3, -39.6, 5.3, -33.4], [-5.3, -58, -5.3, -48.4], [5.3, -58, 5.3, -48.4], [-23.6, 3.2, -19.8, 3.2], [31.6, 3.2, 34.6, 3.2], [-33.6, -33.2, -28, -33.2], [20.4, -33.2, 25.4, -33.2], [-26, 14.4, -22, 14.4], [-33.4, 14.4, -36, 14.4], [25.8, -21.8, 29.2, -21.8], [36.8, -21.8, 39.4, -21.8], [-31.6, -21.8, -27.8, -21.8], [-41.4, -21.8, -38.8, -21.8]];
// 지갑 거리 남쪽의 등 하나는 옮겨 온 도서관(places.ts) 앞을 비켜 도서관과 옆집 사이로
const LAMPS: [number, number][] = [[-4.8, 13], [4.8, 13], [-4.8, 3], [4.8, 3], [-4.8, -23], [4.8, -23], [-4.8, -33], [4.8, -33], [-4.8, -37.5], [4.8, -37.5], [7.5, 12.8], [21.7, 12.8], [39.25, 12.8], [47.8, 12.8], [-7.5, 12.8], [-21, 12.8], [15.6, -23.2], [25, -23.2], [43, -23.2], [-13, -23.2], [-30.5, -23.2], [-46.8, -23.2]]; // 문을 마주 보는 카메라를 가리지 않는 자리
export const CROSSINGS = [8, -28]; // 사거리 두 곳의 z
// 서비스가 없는 집들: 거리의 끝과, 갈라지는 거리의 남쪽(거래소 거리 남쪽은 회사 셋이 쓰고 한 채만 남았다)
const COTTAGES: { at: V3; turn: number; look: [wall: string, roof: string, trim: string] }[] = [
  { at: [52, 0, 8], turn: -Math.PI / 2, look: ["#fff29a", "#f08a3a", "#5b9fe3"] }, { at: [-38, 0, 8], turn: Math.PI / 2, look: ["#fdf0da", "#ee5a72", "#3fae93"] },
  { at: [52, 0, -28], turn: -Math.PI / 2, look: ["#fdf0da", "#ef5148", "#a99be3"] }, { at: [-52, 0, -28], turn: Math.PI / 2, look: ["#ffdfae", "#f07059", "#5b9fe3"] },
  { at: [17.4, 0, 17.4], turn: Math.PI, look: ["#d3e6ff", "#5b8fe8", "#ef6a5a"] }, // 거래소 거리 남쪽의 나머지는 회사 셋(places.ts). 이 집 자리는 코인거래소(JCEX)가 생기면 쓴다
  { at: [-18.4, 0, 17.4], turn: Math.PI, look: ["#fff29a", "#f0633f", "#3fae93"] }, { at: [-29.6, 0, 17.4], turn: Math.PI, look: ["#e4e0ec", "#a99be3", "#e8506e"] },
  { at: [22, 0, -18.8], turn: Math.PI, look: ["#fdf0da", "#f08a3a", "#5b9fe3"] }, { at: [33, 0, -18.8], turn: Math.PI, look: ["#f9d5d8", "#e8506e", "#8f7fdc"] }, { at: [43.4, 0, -18.8], turn: Math.PI, look: ["#fff29a", "#ef5148", "#3fae93"] },
  { at: [-24, 0, -18.8], turn: Math.PI, look: ["#ffdfae", "#ee5a72", "#5b9fe3"] }, { at: [-35, 0, -18.8], turn: Math.PI, look: ["#d3e6ff", "#f07059", "#a99be3"] }, { at: [-45, 0, -18.8], turn: Math.PI, look: ["#d2f3e0", "#f08a3a", "#e8506e"] },
];
const HILLS: [x: number, z: number, r: number, h: number][] = [[-92, -118, 52, 20], [-40, -122, 46, 13], [44, -124, 50, 14], [98, -116, 54, 21], [-118, -50, 34, 17], [120, -48, 34, 17], [-116, 20, 32, 14], [118, 22, 32, 14], [-70, 104, 52, 18], [6, 112, 62, 21], [84, 102, 50, 17]];
const PEAKS: Spot[] = [[-74, -168, 17, 15], [4, -190, 19, 17], [84, -172, 18, 16], [150, -140, 16, 14], [-150, -132, 16, 14]].map(([x, z, s, h], i) => ({ at: [x, -1, z], s: [s, h, s], r: i * 1.1 }));
const CLOUDS: Spot[] = [[-70, 62, -120, 9], [-18, 74, -150, 11], [40, 60, -130, 9], [104, 70, -90, 11], [-120, 66, -40, 10], [128, 60, 10, 9], [-104, 68, 60, 10], [60, 74, 100, 11], [-20, 66, 120, 10]].map(([x, y, z, s], i) => ({ at: [x, y, z], s: [s, s * 0.62, s], r: (i % 3) * 0.5 }));

const roads: { key: StreetKey; rect: Rect }[] = STREETS.map(({ key, rect: [x0, z0, x1, z1] }) => { const side = key !== "plaza" && key !== "verex"; return { key, rect: [side ? x0 : x0 - 1, z0 - 1, side ? x1 : x1 + 1, z1 + 1] }; }); // 길은 건물 벽까지 1m 넓게 깐다
const inside = ([x0, z0, x1, z1]: Rect, x: number, z: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
const onRoad = (x: number, z: number, m = 0) => roads.some((r) => inside(r.rect, x, z, m));
const built: Rect[] = [...PLACES.map(({ at: [x, z], size: [w, , d] }): Rect => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]), ...COTTAGES.map(({ at: [x, , z], turn }): Rect => { const side = Math.abs(Math.sin(turn)) > 0.5, w = side ? 6 : 7.4, d = side ? 7.4 : 6; return [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; })];
/** Stones along the edge of every road, except where another road joins it. */
const KERBS: Spot[] = roads.flatMap(({ rect: [x0, z0, x1, z1] }) => ([[x0, z0, x1, z0, Math.PI], [x0, z1, x1, z1, 0], [x0, z0, x0, z1, -Math.PI / 2], [x1, z0, x1, z1, Math.PI / 2]] as const).flatMap(([ax, az, bx, bz, r]) => {
  const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2);
  return Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return { at: [ax + (bx - ax) * k, 0, az + (bz - az) * k] as V3, s: [len / n / 2, 1.1, 0.8] as V3, r }; }).filter(({ at: [x, , z] }) => !onRoad(x + Math.sin(r) * 0.4, z + Math.cos(r) * 0.4) && !inCafe(x + Math.sin(r) * 0.6, z + Math.cos(r) * 0.6)); // 광장에서 카페로는 턱 없이 걸어 들어간다
}));
/** Small plants on the grass beside the roads, always in the same spots. */
const scatter = (n: number, seed: number, near: number, far: number, s: [number, number]): Spot[] => {
  let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = (rnd() - 0.5) * 122, z = -72 + rnd() * 132, size = s[0] + rnd() * (s[1] - s[0]), r = rnd() * 7;
    if (!onRoad(x, z, near) && onRoad(x, z, far) && !built.some((b) => inside(b, x, z, 0.7)) && !inCafe(x, z, -0.8)) out.push({ at: [x, 0, z], s: size, r }); // 카페 잔디는 깔끔하게
  }
  return out;
};
const by = <T,>(list: T[], n: number, i: number) => list.filter((_, k) => k % n === i);
const grown = (list: [number, number, number][], k: number): Spot[] => list.map(([x, z, s], i) => ({ at: [x, 0, z], s: s * k, r: i * 2.4 }));
const GREEN: Tint[] = [{ leaf: "#7fce5c" }, { leaf: "#6cc573" }, { leaf: "#a2d85c" }], PINK: Tint = { blossom: "#ffc4d6" }, NEEDLES: Tint = { needles: "#5fb784" }, CLOUD: Put["as"] = { flat: "cloud" };
const HEDGE: Tint = { hedge: "#5dbb5a" }, BLADES: Tint = { grass: "#8ecb62" }, KERB: Tint = { rock: "#ffe9da" }, RAIL: Tint = { wood: "#ffe2bd" };
const green = TREES.filter((_, i) => i % 4 !== 1), trees = [0, 1, 2].map((i) => grown(by(green, 3, i), 0.74)), cherries = grown(TREES.filter((_, i) => i % 4 === 1), 0.37), pines = [0, 1].map((i) => grown(by(PINES, 2, i), 0.98));
const hedges = [0, 1].map((i) => by(BUSHES, 2, i).map(([x, z], k): Spot => ({ at: [x, 0.1, z], s: i ? 1.05 : [1.15, 1.35, 1.15], r: k * 1.7 })));
// 언덕 앞쪽에 선 소나무와 풍차
const far: Spot[] = HILLS.flatMap(([x, z, r, h], i) => [[-0.5, 0.3], [-0.22, 0.62], [0.12, 0.35], [0.38, 0.55], [0.6, 0.2]].map(([a, b], k) => ({ at: [x + r * a, -1.4 + h * Math.sqrt(1 - a * a - b * b), z + r * 0.45 * b * (z > 60 ? -1 : 1)] as V3, s: 1.5 + ((i * 3 + k * 5) % 4) * 0.3, r: i + k * 2 })));
const peaks = [0, 1].map((i) => by(PEAKS, 2, i)), clouds = [0, 1].map((i) => by(CLOUDS, 2, i));
const mills: Spot[] = [{ at: [-40, 11.4, -120], s: 15, r: 0.35 }, { at: [-68, 0, -43], s: 11, r: 1.1 }, { at: [70, 0, 26], s: 11, r: -1.5 }];
const LAWN = {
  tuft: scatter(150, 7, 0.9, 9, [0.5, 0.85]), wisp: scatter(110, 11, 0.8, 12, [0.6, 1]), red: scatter(46, 23, 0.9, 7, [0.45, 0.65]), yellow: scatter(40, 31, 0.9, 7, [0.45, 0.62]), violet: scatter(44, 43, 0.8, 8, [0.9, 1.4]),
  fern: scatter(14, 57, 2.4, 12, [0.28, 0.4]), rock: scatter(12, 71, 1.8, 12, [0.4, 0.8]), shroom: scatter(16, 83, 1.2, 9, [1, 2.4]),
};
const fences: Spot[] = FENCES.flatMap(([x0, z0, x1, z1]) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2)); return Array.from({ length: n }, (_, i) => ({ at: [x0 + ((x1 - x0) * (i + 0.5)) / n, 0, z0 + ((z1 - z0) * (i + 0.5)) / n] as V3, s: [len / n / 2, 1.25, 1.3] as V3, r: x0 === x1 ? Math.PI / 2 : 0 })); });
const LEAVES: Tint[] = [{ jleaf: "#7cc35c" }, { jleaf: "#69b86a" }, { jleaf: "#9ccc58" }, { jleaf: "#4f9a62" }];
/** The bought trees are their real size, the kit's were small: `k` makes up the difference. */
const big = (list: Spot[], k: number): Spot[] => list.map((x) => ({ ...x, s: typeof x.s === "number" ? x.s * k : x.s ? [x.s[0] * k, x.s[1] * k, x.s[2] * k] : k }));
// 흙담: 2m 짜리 한 칸을 길이에 맞게 늘인다
const walls: Spot[] = FENCES.flatMap(([x0, z0, x1, z1]) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2)); return Array.from({ length: n }, (_, i) => ({ at: [x0 + ((x1 - x0) * (i + 0.5)) / n, 0, z0 + ((z1 - z0) * (i + 0.5)) / n] as V3, s: [len / n / 2, 0.8, 0.9] as V3, r: x0 === x1 ? Math.PI / 2 : 0 })); });
// 절벽 위의 숲
const ridge = [0, 1, 2].map((j) => Array.from({ length: 70 }, (_, i): Spot => { const x = -200 + i * 5.8 + ((i * 7 + j * 3) % 5) - 2, d = (cliffZ(x + 0.5) - cliffZ(x - 0.5)), l = Math.hypot(d, 1), back = 5 + ((i * 13 + j * 29) % 23); return { at: [x + (d / l) * back, cliffH(x) + 1 + back * 0.11, cliffZ(x) - back / l], s: 1.5 + ((i + j * 2) % 4) * 0.25, r: i + j }; }));
const lamps: Spot[] = LAMPS.map(([x, z]) => ({ at: [x, 0, z], s: 1.2, r: Math.abs(x) < 5 ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI })); // 등은 길 쪽으로 걸린다
const poles: Spot[] = lamps.map((l) => ({ ...l, s: 1.55 }));
/** A house of the village for each cottage spot: a bought model, about 7.4 by 6 m, under one of the village's roofs. */
const HOME: Record<Model, number> = { machiya: 1, shop: 1.1, kura: 1.2, teahouse: 1.1, minka: 0.86, servery: 1.3 };
const HOMES = Object.keys(HOME) as Model[];
const homeOf = (m: Model, at: V3, r: number, roof: string, k = 1): Put => ({ p: `jp:${m}`, at: [at[0] - Math.cos(r) * (MODELS[m].mid ?? 0) * HOME[m] * k, at[1], at[2] + Math.sin(r) * (MODELS[m].mid ?? 0) * HOME[m] * k], r, s: HOME[m] * k, tint: { roof, wall: WALL } });

/* ── the village behind the streets (village.ts) ── */

// 뒷줄 집들: 거리에서 한 줄 물러난 자리마다 하나씩. 길에서 7.5m 안, 서비스 건물 곁, 광장 둘레, 절벽 밑은 비운다
const rnd = (() => { let q = 9; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
const BACK: { m: Model; at: V3; r: number; roof: string; k: number }[] = [];
for (let x = -118; x <= 118; x += 12.5) for (let z = -86; z <= 74; z += 12) {
  const px = x + (rnd() - 0.5) * 4, pz = z + (rnd() - 0.5) * 3, m = HOMES[Math.floor(rnd() * HOMES.length)], roof = ROOFS[Math.floor(rnd() * ROOFS.length)], turn = Math.floor(rnd() * 4) * (Math.PI / 2) + (rnd() - 0.5) * 0.3, k = 0.9 + rnd() * 0.3;
  if (onRoad(px, pz, 7.5) || built.some((b) => inside(b, px, pz, 4.5)) || inCafe(px, pz, -5) || (Math.abs(px) < 26 && pz > 20) || pz < cliffZ(px) + 10 || (Math.abs(px) < 17 && pz < -48) || Math.hypot(px, pz) > 128) continue;
  BACK.push({ m, at: [px, 0, pz], r: turn, roof, k });
}
// 둥근 집과 물탱크는 뒷줄 집 몇 채 곁에
const DRUMS = BACK.filter((_, i) => i % 6 === 2).map(({ at: [x, , z], roof }, i) => ({ at: [x + 5.5, 0, z + 1] as V3, r: 2.4 + (i % 3) * 0.5, h: 4.6 + (i % 2) * 1.6, roof }));
const TANKS = BACK.filter((_, i) => i % 4 === 1).map(({ at: [x, , z] }, i) => ({ at: [x - 3.2, 0, z - 2.6] as V3, h: 6.8 + (i % 3) * 1.1 }));
const drumParts = (() => {
  const body: { at: V3; s: V3; c: string }[] = [], band: typeof body = [], roof: typeof body = [], rim: typeof body = [];
  for (const { at: [x, , z], r, h, roof: c } of DRUMS) {
    body.push({ at: [x, h / 2, z], s: [r, h, r], c: WALL }); band.push({ at: [x, h * 0.62, z], s: [r + 0.06, 0.9, r + 0.06], c: "#6b4a30" });
    roof.push({ at: [x, h + 0.75, z], s: [r + 0.9, 1.5, r + 0.9], c }); rim.push({ at: [x, h + 0.02, z], s: [r + 0.94, 0.2, r + 0.94], c: "#7a5636" });
  }
  return { body, band, roof, rim };
})();
const tankParts = (() => {
  const legs: { at: V3; s: V3; r?: number; c: string }[] = [], barrel: typeof legs = [], hoops: typeof legs = [], lid: typeof legs = [];
  for (const { at: [x, , z], h } of TANKS) {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) legs.push({ at: [x + a * 0.95, h / 2, z + b * 0.95], s: [0.22, h, 0.22], c: "#6b4a30" });
    barrel.push({ at: [x, h + 1.1, z], s: [1.35, 2.2, 1.35], c: "#9a6a40" });
    for (const y of [0.45, 1.75]) hoops.push({ at: [x, h + y, z], s: [1.4, 0.16, 1.4], c: "#3d2a1c" });
    lid.push({ at: [x, h + 2.55, z], s: [1.55, 0.7, 1.55], c: "#7a5636" });
  }
  return { legs, barrel, hoops, lid };
})();
const CONE = new THREE.ConeGeometry(1, 1, 20);
// 큰길을 가로지르는 축제 등 줄: 거리 양쪽에 높은 기둥, 그 사이에 등 줄
// 문 앞에서 문을 볼 때 기둥이 가리지 않게, 문과 문 사이에만 단다
// 거래소 거리의 동쪽 줄은 x 30.5: 남쪽 회사 JBacked 와 JCustody 사이 틈에 기둥이 선다(문 앞 카메라를 가리지 않게). 그 틈의 가로등은 JCustody 와 JBroker 사이로
// 베렉스 거리의 등불 줄 하나는 옮겨 온 도서관 문 앞을 비켜 도서관과 시청 사이(z -16)로
const STRINGS: { at: V3; r: number }[] = [...[25, 0, -16, -36, -53].map((z) => ({ at: [0, 7.6, z] as V3, r: 0 })), ...[19.5, 30.5, -21].map((x) => ({ at: [x, 7.6, 8] as V3, r: Math.PI / 2 })), ...[25, 43, -12, -30.5].map((x) => ({ at: [x, 7.6, -28] as V3, r: Math.PI / 2 }))];
const POLES: { at: V3; s: V3; c: string }[] = STRINGS.flatMap(({ at: [x, , z], r }) => [-1, 1].map((k) => ({ at: [x + (r ? 0 : k * 4.85), 4.1, z + (r ? k * 4.85 : 0)] as V3, s: [0.11, 8.2, 0.11] as V3, c: "#5c3c22" })));

/** The square: a well, a market stall, a cart, benches and pots. All of it stands at the edge, clear of the way. */
// 광장 서쪽 잔디는 카페 자리다(cafe.tsx). 거기 있던 우물과 수레는 광장 남쪽 잔디로 옮겼고, 서쪽에는 모퉁이의 화분만 남겼다
const SQUARE = (): Put[] => [
  { p: "well", at: [0, 0.6, 50], r: 0.5, s: 2.7 }, { p: "building_market_red", at: [18.4, 0.02, 37], r: -Math.PI / 2, s: 4.6 }, { p: "Prop_Wagon", at: [-5.6, 0, 48.6], r: 1.9, s: 1.15, tint: { paint: "#c98a55" } }, { p: "Prop_Crate", at: [-3.6, 0, 47.8], r: 0.4 }, { p: "crate_carrots", at: [14.4, 0, 33.6], r: -0.2, s: 0.8 }, { p: "crate_carrots", at: [14.6, 0, 40.6], r: 0.3, s: 0.8 }, { p: "barrel_large", at: [14.5, 0, 42.6], s: 0.6 },
  { p: "bench", at: [12.2, 0, 34.2], r: -Math.PI / 2, s: 1.3 }, { p: "bench", at: [12.2, 0, 39.4], r: -Math.PI / 2, s: 1.3 }, { p: "potted", at: [12.3, 0, 36.8], s: 4.6 },
  { p: "potted", at: [12.3, 0, 32], s: 4.6 }, { p: "potted", at: [12.3, 0, 41.8], s: 4.6 }, { p: "potted", at: [-12.3, 0, 29.4], s: 4.6 }, { p: "potted", at: [-12.3, 0, 42.6], s: 4.6 },
  { p: "toadstool", at: [-28.4, 0, 44.2], s: 3.4 }, { p: "toadstool", at: [-29.3, 0, 43.6], s: 2.2 }, { p: "toadstool", at: [13.8, 0, 44.6], s: 3 }, { p: "toadstool", at: [-9.8, 0, 46.2], s: 3.8 }, { p: "toadstool", at: [-8.6, 0, 46.9], s: 2.2 }, // 이상한 나라의 버섯
];

/** The square in the village: food stalls under the trees, a well, sake barrels, red benches under a parasol, and the mushrooms that were always here. */
// 광장 서쪽 잔디는 카페 자리다(cafe.tsx). 거기 있던 우물과 채소 가게, 붕어빵 가게는 광장 남쪽 잔디로 옮겨 광장을 보게 했고, 서쪽에는 모퉁이의 화분만 남겼다
const SQUARE_JP = (): Put[] => [
  { p: "jp:well", at: [0, 0, 50.2], r: 0.5, s: 1.3 }, { p: "jp:foodstall", at: [17.6, 0, 35.4], r: -Math.PI / 2, s: 1.5 }, { p: "jp:ramen", at: [17.6, 0, 40.6], r: -Math.PI / 2, s: 1.45 },
  { p: "jp:taiyaki", at: [5.6, 0, 48.4], r: Math.PI, s: 1.45 }, { p: "jp:vegstall", at: [-5.6, 0, 48.4], r: Math.PI, s: 1.3 }, { p: "jp:sake", at: [14.6, 0, 43.4], r: -0.4, s: 1.1 }, { p: "jp:bales", at: [-14.4, 0, 44.6], r: 0.3 },
  { p: "jp:redbench", at: [12.4, 0, 34.4], r: -Math.PI / 2, s: 1.25 }, { p: "jp:redbench", at: [12.4, 0, 39.6], r: -Math.PI / 2, s: 1.25 }, { p: "jp:parasol", at: [13.4, 0, 37], s: 1.35 },
  { p: "jp:pottedpine", at: [12.3, 0, 31.6], s: 1.3 }, { p: "jp:pottedpine", at: [12.3, 0, 42.2], s: 1.3 }, { p: "jp:pottedpine", at: [-12.3, 0, 29.4], s: 1.3 }, { p: "jp:pottedpine", at: [-12.3, 0, 42.6], s: 1.3 }, // 서쪽 둘은 카페 모퉁이에
  { p: "jp:carp", at: [20.5, 0, 46], s: 1.6 }, { p: "jp:notice", at: [11.6, 0, 46.6], r: -0.3, s: 1.3 }, // 잉어 깃대는 동쪽 잔디에: 서쪽에 두면 카페 자리를 비추는 카메라 앞을 막는다
  { p: "toadstool", at: [-28.4, 0, 44.2], s: 3.4 }, { p: "toadstool", at: [-29.3, 0, 43.6], s: 2.2 }, { p: "toadstool", at: [13.8, 0, 46], s: 3 }, { p: "toadstool", at: [-9.8, 0, 46.2], s: 3.8 }, { p: "toadstool", at: [-8.6, 0, 46.9], s: 2.2 }, // 이상한 나라의 버섯
];

/* ── ground ── */

/** Grass, mown in soft patches. */
const meadow = () => {
  let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 512, map = canvasTexture(S, S, (g) => {
    g.fillStyle = "#9ccb76"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, r = 14 + rnd() * 46; g.fillStyle = i % 2 ? "rgba(126,186,96,.2)" : "rgba(190,222,140,.2)"; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(16, 14);
  return new THREE.MeshLambertMaterial({ map });
};

// 길바닥: 반듯하게 다듬은 돌판을 줄지어 엇갈려 깐다 (jay, 2026-12-23: "I don't like the road surface. Can you search a more clean and neat
// texture?"). 산 모델 가운데 신사 앞 돌바닥(Jpn_Shrine_Paving)의 판 모양과 색을 따르되, 마을이 밝으니 한결 옅게 칠했다. 사진 질감은 이 마을의 평평한
// 색과 어울리지 않아서 쓰지 않았다. 한 장의 그림이 PAVE m 를 덮고, 줄과 판이 그림 가장자리에서 이어진다.
const PAVE = 6;
let slabs: THREE.CanvasTexture | null = null;
const paving = () => (slabs ??= (() => {
  let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 1024, ROWS = 10, rh = S / ROWS, gap = 5;
  const map = canvasTexture(S / 2, S / 2, (g) => {
    g.setTransform(1, 0, 0, 1, 0, 0); // canvasTexture 는 두 배로 그린다. 여기서는 한 픽셀씩 그린다
    g.fillStyle = "#c9bca8"; g.fillRect(0, 0, S, S); // 줄눈
    for (let r = 0; r < ROWS; r++) {
      let x = rnd() * S * 0.3; const end = x + S, y = r * rh;
      while (x < end) {
        const w = Math.min(Math.round((0.85 + rnd() * 0.65) * rh * 1.7), end - x), k = rnd(), tone = k < 0.12 ? "#e8d6bd" : k < 0.22 ? "#ddd8ce" : "#ece3d3";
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
/** Paving laid on a `w` by `d` surface whose corner is at (x0, z0): the slabs run on from one street into the next. */
export function paved(w: number, d: number, color: string, x0 = 0, z0 = 0) {
  const map = paving().clone();
  map.repeat.set(w / PAVE, d / PAVE); map.offset.set(x0 / PAVE, -(z0 + d) / PAVE); map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color });
}

/** The light a lamp throws on the road at night. */
const pool = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(255,206,110,.5)"); c.addColorStop(0.45, "rgba(255,190,90,.2)"); c.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) });

export function Land({ night, onPick }: { night: boolean; onPick: (x: number, z: number) => void }) {
  // 돌길의 돌은 거리끼리 이어진다
  const jp = VILLAGE.on, road = jp ? "#ffffff" : "#fff1ea";
  const mats = useMemo(() => ({ grass: meadow(), roads: roads.map(({ rect: [x0, z0, x1, z1] }) => paved(x1 - x0, z1 - z0, road, x0, z0)), ring: new THREE.MeshLambertMaterial({ color: "#c4b39c" }), heart: paved(6.6, 6.6, "#fffaf2"), pool: pool() }), [road]);
  useEffect(() => () => { for (const x of [mats.grass, ...mats.roads, mats.heart, mats.pool]) { x.map?.dispose(); x.dispose(); } mats.ring.dispose(); }, [mats]);
  const sky = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (sky.current) sky.current.position.x = Math.sin(clock.elapsedTime * 0.02) * 14; });
  return (
    <group>
      <mesh geometry={BOX} material={mats.grass} position={[0, -0.5, 0]} scale={[300, 1, 250]} receiveShadow onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) onPick(e.point.x, e.point.z); }} />
      {roads.map(({ key, rect: [x0, z0, x1, z1] }, i) => <mesh key={key} geometry={PLANE} material={mats.roads[i]} position={[(x0 + x1) / 2, 0.02 + i * 0.002, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[x1 - x0, z1 - z0, 1]} receiveShadow />)}
      {/* 사거리 한가운데의 둥근 돌 무늬 */}
      {CROSSINGS.map((z) => <group key={z} position={[0, 0, z]}><mesh geometry={DISC} material={mats.ring} position={[0, 0.04, 0]} scale={[3.7, 1, 3.7]} receiveShadow /><mesh geometry={DISC} material={mats.heart} position={[0, 0.05, 0]} scale={[3.3, 1, 3.3]} receiveShadow /></group>)}
      <Many p="Prop_ExteriorBorder_Straight1" items={KERBS} tint={KERB} lift={1.5} cast={false} />

      {jp ? (<>
        {[0, 1, 2].map((i) => <Many key={i} p={["jp:oak", "jp:oakwide", "jp:maple"][i]} items={big(trees[i], 1.05)} tint={LEAVES[i]} vary={0.12} />)}
        <Many p="jp:cherry" items={big(cherries, 1.75)} vary={0.06} />
        <Many p="jp:pine" items={big(pines[0], 0.9)} tint={LEAVES[3]} vary={0.15} /><Many p="jp:gardenpine" items={big(pines[1], 1.4)} tint={LEAVES[3]} vary={0.15} />
        <Many p="jp:bushlarge" items={big(hedges[0], 1)} tint={LEAVES[0]} vary={0.1} /><Many p="jp:bushbloom" items={big(hedges[1], 1)} vary={0.1} />
      </>) : (<>
      {[0, 1, 2].map((i) => <Many key={i} p={["tree1", "tree2", "tree3"][i]} items={trees[i]} tint={GREEN[i]} lift={1.25} vary={0.12} />)}
      <Many p="maple1" items={cherries} tint={PINK} vary={0.06} />
      <Many p="pine1" items={pines[0]} tint={NEEDLES} vary={0.15} /><Many p="pine2" items={pines[1]} tint={NEEDLES} vary={0.15} />
      <Many p="bush" items={hedges[0]} tint={HEDGE} lift={1.25} vary={0.1} /><Many p="bushflower" items={hedges[1]} tint={GREEN[0]} vary={0.1} />
      </>)}
      <Many p="grass1" items={LAWN.tuft} tint={BLADES} cast={false} vary={0.15} /><Many p="wispy" items={LAWN.wisp} tint={BLADES} cast={false} vary={0.15} />
      <Many p="flowers" items={LAWN.red} cast={false} /><Many p="flower1" items={LAWN.yellow} cast={false} /><Many p="violets" items={LAWN.violet} cast={false} /><Many p="fern" items={LAWN.fern} cast={false} />
      <Many p="rock1" items={LAWN.rock} /><Many p="toadstool" items={LAWN.shroom} />
      {jp ? <Many p="jp:earthwall" items={walls} tint={{ wall: WALL, roof: "#6d6a66" }} /> : <Many p="Prop_WoodenFence_Single" items={fences} tint={RAIL} />}
      {jp ? <Many p="jp:lanternpole" items={poles} /> : <Many p="post_lantern" items={lamps} />}
      {night && lamps.map(({ at: [x, , z], r }) => <mesh key={`${x} ${z}`} geometry={PLANE} material={mats.pool} position={[x + Math.sin(r!) * 1.6, 0.08, z + Math.cos(r!) * 1.6]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} />)}
      <Kit id={jp ? "square jp" : "square"} puts={jp ? SQUARE_JP : SQUARE} />
      {COTTAGES.map(({ at, turn, look: [wall, roof, trim] }, i) => {
        const side = Math.abs(Math.sin(turn)) > 0.5; // 옆으로 돌린 집은 너비와 깊이가 바뀐다
        return <group key={i} position={at} userData={{ solid: true, w: side ? 6 : 7.4, d: side ? 7.4 : 6 }}><group rotation={[0, turn, 0]}>
          <Kit id={jp ? `home ${i}` : `cottage ${i}`} puts={() => (jp ? [homeOf(HOMES[i % HOMES.length], [0, 0, 0], 0, ROOFS[(i * 3) % ROOFS.length])] : cottage({ wall, roof, trim }, i))} />
        </group></group>;
      })}
      {jp && <>
        <Kit id="back row" puts={() => BACK.map(({ m, at, r, roof, k }) => homeOf(m, at, r, roof, k))} />
        {(["body", "band", "roof", "rim"] as const).map((k) => <Shapes key={k} geo={k === "roof" ? CONE : TUBE} items={drumParts[k]} />)}
        {(["legs", "barrel", "hoops", "lid"] as const).map((k) => <Shapes key={k} geo={k === "legs" ? BOX : k === "lid" ? CONE : TUBE} items={tankParts[k]} />)}
        <Shapes geo={TUBE} items={POLES} />
        <Many p="jp:lanterns" items={STRINGS.map(({ at, r }) => ({ at, r, s: [1.85, 1.3, 1.3] }))} cast={false} />
      </>}

      {jp ? (<>
        {/* 마을 너머: 북쪽의 사암 절벽(토끼 얼굴)과 그 위의 숲, 남쪽의 풀 언덕 */}
        <Cliff />
        <Many p="jp:spruce" items={ridge[0]} tint={LEAVES[3]} cast={false} vary={0.15} /><Many p="jp:pine" items={ridge[1]} tint={LEAVES[3]} cast={false} vary={0.15} /><Many p="jp:oak" items={ridge[2]} tint={LEAVES[1]} cast={false} vary={0.12} />
        {HILLS.filter(([, z]) => z > -100).map(([x, z, r, h], i) => <mesh key={i} geometry={BALL} material={mats.grass} position={[x, -1, z]} scale={[r, h, r * 0.45]} />)}
        <Many p="jp:pine" items={far.filter(({ at: [, , z] }) => z > -90)} tint={LEAVES[3]} cast={false} vary={0.15} />
      </>) : (<>
        {/* 동네 너머: 바다, 풀 언덕과 소나무, 풍차, 산, 구름 */}
        <mesh geometry={BOX} position={[0, -1.2, -300]} scale={[1200, 1, 360]}><meshLambertMaterial color="#8fccf2" /></mesh>
        {HILLS.map(([x, z, r, h], i) => <mesh key={i} geometry={BALL} material={mats.grass} position={[x, -1, z]} scale={[r, h, r * 0.45]} />)}
        <Many p="pine1" items={far} tint={NEEDLES} cast={false} vary={0.15} />
        <Many p="building_windmill_blue" items={mills} cast={false} />
        <Many p="mountains1" items={peaks[0]} cast={false} /><Many p="mountains2" items={peaks[1]} cast={false} />
      </>)}
      <group ref={sky}><Many p="cloud_big" items={clouds[0]} as={CLOUD} cast={false} /><Many p="cloud_small" items={clouds[1]} as={CLOUD} cast={false} /></group>
    </group>
  );
}

/** The gate between the square and Verex Street, and a sign for each street at its crossroads. The arrows are right for the way you face. */
export function Signs({ lang, facing, street }: { lang: Lang; facing: number; street: StreetKey }) {
  const name = (k: StreetKey) => { const s = STREETS.find((x) => x.key === k)!; return pick(lang, s.name.ko, s.name.en); };
  // facing: 0 북 · 1 서 · 2 남 · 3 동
  const sign = (k: StreetKey, x: number, z: number) => {
    const arrow = "→↓←↑"[(facing + (x > 0 ? 0 : 2)) % 4], left = arrow === "←";
    return <Pill key={k} text={left ? `← ${name(k)}` : `${name(k)} ${arrow}`} at={[x, 5.6, z]} h={0.78} bg="#c9f0d2" />;
  };
  const cross = CROSSINGS.find((z) => STREETS.some((s) => s.key === street && s.axisZ === z));
  return (
    <group>
      <group position={[ARCH[0], 0, ARCH[1]]}>
        {VILLAGE.on ? <Kit id="torii" puts={() => [{ p: "jp:torii", s: 3 }]} /> : <Kit id="gatehouse" puts={() => gatehouse({ wall: "#fff29a", roof: "#a99be3", trim: "#ee5a72" })} />}
        <Sign text={`🐇 ${pick(lang, "제이타운에 어서 오세요", "Welcome to J-Town")}`} at={[0, 6.1, 1.25]} wide={9} tall={1.45} />
      </group>
      {sign("exchange", 4.7, 3)}{sign("agents", -4.7, 3)}{sign("wallet", 4.7, -33)}{sign("defi", -4.7, -33)}
      {/* 표지판은 사거리 북쪽 모퉁이에 — 남쪽 모퉁이는 상점과 도서관 지붕에 가린다. 갈라진 거리에서 돌아올 때 보이는 큰길 이름 */}
      {cross !== undefined && <Pill text={name("verex")} at={[0, 5.6, cross]} h={0.9} bg="#c9f0d2" />}
    </group>
  );
}
