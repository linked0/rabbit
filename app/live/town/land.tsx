"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, BOX, PLANE, TUBE, canvasTexture, solid, type V3 } from "./art";
import { Cliff, cliffH, cliffZ } from "./cliff";
import { cottage } from "./houses";
import { Kit } from "./kit";
import { build, paintOf, type Built, type Put, type Tint } from "./pieces";
import { BEDS, BENCHES, BOARD, CAFE, LANES, PLACES, POOL, STALLS, beyond, edgeAt, halfEdge, inPlace, type Rect } from "./places";
import { MODELS, ROOFS, VILLAGE, WALL, type Model } from "./village";

// 건물 말고 광장을 이루는 것들: 돌바닥과 연석, 가게 사이의 등과 덤불, 네 모퉁이의 꽃밭, 벤치와 노점, 광장 뒤의 나무와 간판 없는 집들, 그리고 그 너머의
// 언덕과 산과 구름. 한가운데의 분수는 fountain.tsx, 카페는 cafe.tsx, 안내판은 board.tsx 에 있다.
// 나무부터 구름까지 모두 부품 상자(pieces.ts)에서 온 모델이다. 같은 모델은 한 번에 그린다(Many).
// 산 모델(jp.bin)이 오면 동아시아 마을이 된다(village.ts): 집 · 나무 · 등 · 흙담이 그것으로 바뀌고, 뒤로 집과 둥근 집과 물탱크가 들어차고, 그 뒤에 절벽이 선다.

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

// 자리는 모두 광장의 가장자리(places.ts 의 edgeAt)를 따라 셈한다. 가게를 옮기면 등과 덤불, 나무도 따라간다.
const EDGE1 = 1; // 돌바닥은 가게의 앞벽까지, 가장자리보다 1m 넓게 깐다
const onLane = (x: number, z: number, m = 0) => LANES.some(([x0, z0, x1, z1]) => x > x0 - 1 - m && x < x1 + 1 + m && z > z0 - m && z < z1 + m);
/** On the square or in one of its lanes, or within `m` metres of them. */
const onStone = (x: number, z: number, m = 0) => beyond(x, z) < EDGE1 + m || onLane(x, z, m);
const taken = (x: number, z: number, m = 0) => PLACES.some((p) => inPlace(p, x, z, m)) || (Math.abs(x - CAFE.counter[0]) < 2.4 + m && Math.abs(z - CAFE.counter[1]) < 3.4 + m) || (Math.abs(x - BOARD.at[0]) < 2 + m && Math.abs(z - BOARD.at[1]) < BOARD.w / 2 + 0.6 + m);
/** The gaps between the shops round the square, as distances along its edge: the middle of each, and how wide it is. */
const GAPS = (() => {
  const out: { s: number; wide: number }[] = [], step = 0.1, end = halfEdge(); let from: number | null = null;
  for (let s = -end; s <= end; s += step) {
    const { x, z } = edgeAt(s, 2.2), free = !taken(x, z, 0.12) && !onLane(x, z, 0.3);
    if (free && from === null) from = s;
    if (!free && from !== null) { out.push({ s: (from + s) / 2, wide: s - from }); from = null; }
  }
  return out.filter(({ wide }) => wide > 0.5);
})();
const rnd = (() => { let q = 9; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
/** Trees behind the shops, in two rows that follow the square, and none where the camera stands at the start (south of the square, over its lane). */
const behind = (grow: number, every: number, s0: number): [number, number, number][] => {
  const n = Math.floor((2 * halfEdge(grow)) / every);
  return Array.from({ length: n }, (_, i): [number, number, number] => { const { x, z } = edgeAt(-halfEdge(grow) + (i + 0.5) * every + (rnd() - 0.5) * 3, grow + (rnd() - 0.5) * 3); return [x, z, s0 + rnd() * 0.3]; }).filter(([x, z]) => !taken(x, z, 2.4) && !onLane(x, z, 3.5) && !(Math.abs(x) < 12 && z > 30));
};
const TREES = behind(17, 9.5, 0.95), PINES: [number, number, number][] = [...behind(26, 10, 1.1), [-7.6, -51, 1.1], [7.8, -51.5, 1.15], [-13, 49, 1], [13.4, 49.4, 1.05]];
/** The trees' crowns, as circles on the ground: the camera that looks at two people talking stays out of them (TownScene). */
export const CROWNS: [x: number, z: number, r: number][] = [...TREES, ...PINES].map(([x, z, s]) => [x, z, 2.2 * s]);
// 꽃밭 한가운데의 작은 벚나무도 두 사람을 보는 카메라가 비켜 간다
for (const [x, z] of BEDS) CROWNS.push([x, z, 1.7]);
const BUSHES = GAPS.map(({ s, wide }) => { const { x, z } = edgeAt(s, 2.6); return { x, z, k: Math.min(1.15, 0.45 + wide * 0.32) }; }); // 가게 사이의 틈을 덤불로 메운다
/** Lamps in the gaps between the shops, at the edge of the paving. They look at the square. */
const LAMPS: { x: number; z: number; r: number }[] = [...GAPS.map(({ s }) => { const { x, z, out } = edgeAt(s, 0.35); return { x, z, r: out + Math.PI }; }), ...[-43, 43].flatMap((z) => [-1, 1].map((k) => ({ x: k * 4.7, z, r: k < 0 ? Math.PI / 2 : -Math.PI / 2 })))];
// 서비스가 없는 집들: 산 모델이 없을 때 가게들 뒤에 띄엄띄엄 선다 (산 모델이 있으면 BACK 이 대신한다)
const LOOKS: [wall: string, roof: string, trim: string][] = [["#fff29a", "#f08a3a", "#5b9fe3"], ["#fdf0da", "#ee5a72", "#3fae93"], ["#d3e6ff", "#5b8fe8", "#ef6a5a"], ["#ffdfae", "#f07059", "#5b9fe3"], ["#e4e0ec", "#a99be3", "#e8506e"], ["#f9d5d8", "#e8506e", "#8f7fdc"], ["#d2f3e0", "#f08a3a", "#e8506e"]];
const COTTAGES = Array.from({ length: 13 }, (_, i) => { const { x, z, out } = edgeAt(-halfEdge(23) + (i + 0.5) * ((2 * halfEdge(23)) / 13), 23); return { at: [x, 0, z] as V3, turn: out + Math.PI, look: LOOKS[i % LOOKS.length] }; }).filter(({ at: [x, , z] }) => !(Math.abs(x) < 16 && z > 30) && !onLane(x, z, 6));
const HILLS: [x: number, z: number, r: number, h: number][] = [[-92, -118, 52, 20], [-40, -122, 46, 13], [44, -124, 50, 14], [98, -116, 54, 21], [-118, -50, 34, 17], [120, -48, 34, 17], [-116, 20, 32, 14], [118, 22, 32, 14], [-70, 104, 52, 18], [6, 112, 62, 21], [84, 102, 50, 17]];
const PEAKS: Spot[] = [[-74, -168, 17, 15], [4, -190, 19, 17], [84, -172, 18, 16], [150, -140, 16, 14], [-150, -132, 16, 14]].map(([x, z, s, h], i) => ({ at: [x, -1, z], s: [s, h, s], r: i * 1.1 }));
const CLOUDS: Spot[] = [[-70, 62, -120, 9], [-18, 74, -150, 11], [40, 60, -130, 9], [104, 70, -90, 11], [-120, 66, -40, 10], [128, 60, 10, 9], [-104, 68, 60, 10], [60, 74, 100, 11], [-20, 66, 120, 10]].map(([x, y, z, s], i) => ({ at: [x, y, z], s: [s, s * 0.62, s], r: (i % 3) * 0.5 }));

/** Stones along the edge of the paving, where grass meets it: between the shops and beside the lanes. */
const KERBS: Spot[] = [
  ...GAPS.flatMap(({ s, wide }) => { const n = Math.max(1, Math.round(wide / 2)); return Array.from({ length: n }, (_, i) => { const { x, z, out } = edgeAt(s - wide / 2 + ((i + 0.5) * wide) / n, EDGE1); return { at: [x, 0, z] as V3, s: [wide / n / 2, 1.1, 0.8] as V3, r: out }; }); }),
  ...LANES.flatMap(([x0, z0, x1, z1]) => [-1, 1].flatMap((k) => Array.from({ length: 7 }, (_, i) => ({ at: [k < 0 ? x0 - 1 : x1 + 1, 0, z0 + ((i + 0.5) * (z1 - z0)) / 7] as V3, s: [(z1 - z0) / 14, 1.1, 0.8] as V3, r: (k * Math.PI) / 2 }))).filter(({ at: [x, , z] }) => beyond(x, z) > EDGE1 && !taken(x, z, 0.2))),
];
/** Small plants on the grass round the square, always in the same spots. */
const scatter = (n: number, seed: number, near: number, far: number, s: [number, number]): Spot[] => {
  let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = (rnd() - 0.5) * 136, z = (rnd() - 0.5) * 136, size = s[0] + rnd() * (s[1] - s[0]), r = rnd() * 7;
    if (!onStone(x, z, near) && onStone(x, z, far) && !taken(x, z, 0.7)) out.push({ at: [x, 0, z], s: size, r });
  }
  return out;
};
const by = <T,>(list: T[], n: number, i: number) => list.filter((_, k) => k % n === i);
const grown = (list: [number, number, number][], k: number): Spot[] => list.map(([x, z, s], i) => ({ at: [x, 0, z], s: s * k, r: i * 2.4 }));
const GREEN: Tint[] = [{ leaf: "#7fce5c" }, { leaf: "#6cc573" }, { leaf: "#a2d85c" }], PINK: Tint = { blossom: "#ffc4d6" }, NEEDLES: Tint = { needles: "#5fb784" }, CLOUD: Put["as"] = { flat: "cloud" };
const HEDGE: Tint = { hedge: "#5dbb5a" }, BLADES: Tint = { grass: "#8ecb62" }, KERB: Tint = { rock: "#ffe9da" }, RAIL: Tint = { wood: "#ffe2bd" };
const green = TREES.filter((_, i) => i % 4 !== 1), trees = [0, 1, 2].map((i) => grown(by(green, 3, i), 0.74)), cherries = grown(TREES.filter((_, i) => i % 4 === 1), 0.37), pines = [0, 1].map((i) => grown(by(PINES, 2, i), 0.98));
const hedges = [0, 1].map((i) => by(BUSHES, 2, i).map(({ x, z, k }, j): Spot => ({ at: [x, 0.05, z], s: [k, k * 1.2, k], r: j * 1.7 })));
// 언덕 앞쪽에 선 소나무와 풍차
const far: Spot[] = HILLS.flatMap(([x, z, r, h], i) => [[-0.5, 0.3], [-0.22, 0.62], [0.12, 0.35], [0.38, 0.55], [0.6, 0.2]].map(([a, b], k) => ({ at: [x + r * a, -1.4 + h * Math.sqrt(1 - a * a - b * b), z + r * 0.45 * b * (z > 60 ? -1 : 1)] as V3, s: 1.5 + ((i * 3 + k * 5) % 4) * 0.3, r: i + k * 2 })));
const peaks = [0, 1].map((i) => by(PEAKS, 2, i)), clouds = [0, 1].map((i) => by(CLOUDS, 2, i));
const mills: Spot[] = [{ at: [-40, 11.4, -120], s: 15, r: 0.35 }, { at: [-68, 0, -43], s: 11, r: 1.1 }, { at: [70, 0, 26], s: 11, r: -1.5 }];
const LAWN = {
  tuft: scatter(170, 7, 0.9, 24, [0.5, 0.85]), wisp: scatter(130, 11, 0.8, 26, [0.6, 1]), red: scatter(46, 23, 0.9, 20, [0.45, 0.65]), yellow: scatter(40, 31, 0.9, 20, [0.45, 0.62]), violet: scatter(44, 43, 0.8, 20, [0.9, 1.4]),
  fern: scatter(14, 57, 2.4, 22, [0.28, 0.4]), rock: scatter(12, 71, 1.8, 22, [0.4, 0.8]), shroom: scatter(16, 83, 1.2, 18, [1, 2.4]),
};
const LEAVES: Tint[] = [{ jleaf: "#7cc35c" }, { jleaf: "#69b86a" }, { jleaf: "#9ccc58" }, { jleaf: "#4f9a62" }];
/** The bought trees are their real size, the kit's were small: `k` makes up the difference. */
const big = (list: Spot[], k: number): Spot[] => list.map((x) => ({ ...x, s: typeof x.s === "number" ? x.s * k : x.s ? [x.s[0] * k, x.s[1] * k, x.s[2] * k] : k }));
// 남쪽 골목의 끝을 막는 담: 골목은 짧고, 거기서 끝난다 (jay, 2026-12-26: "너무 깊숙히 들어갈 필요 없음")
const WALLS = [-4, -2, 0, 2, 4].map((x): Spot => ({ at: [x, 0, 45.2], s: [1, 0.8, 0.9] }));
// 절벽 위의 숲
const ridge = [0, 1, 2].map((j) => Array.from({ length: 70 }, (_, i): Spot => { const x = -200 + i * 5.8 + ((i * 7 + j * 3) % 5) - 2, d = (cliffZ(x + 0.5) - cliffZ(x - 0.5)), l = Math.hypot(d, 1), back = 5 + ((i * 13 + j * 29) % 23); return { at: [x + (d / l) * back, cliffH(x) + 1 + back * 0.11, cliffZ(x) - back / l], s: 1.5 + ((i + j * 2) % 4) * 0.25, r: i + j }; }));
const lamps: Spot[] = LAMPS.map(({ x, z, r }) => ({ at: [x, 0, z], s: 1.2, r })); // 등은 광장 쪽으로 걸린다
const poles: Spot[] = lamps.map((l) => ({ ...l, s: 1.55 }));
/** A house of the village for each cottage spot: a bought model, about 7.4 by 6 m, under one of the village's roofs. */
const HOME: Record<Model, number> = { machiya: 1, shop: 1.1, kura: 1.2, teahouse: 1.1, minka: 0.86, servery: 1.3 };
const HOMES = Object.keys(HOME) as Model[];
const homeOf = (m: Model, at: V3, r: number, roof: string, k = 1): Put => ({ p: `jp:${m}`, at: [at[0] - Math.cos(r) * (MODELS[m].mid ?? 0) * HOME[m] * k, at[1], at[2] + Math.sin(r) * (MODELS[m].mid ?? 0) * HOME[m] * k], r, s: HOME[m] * k, tint: { roof, wall: WALL } });

/* ── the village behind the square (village.ts) ── */

// 뒷마을 집들: 가게들 뒤로 물러난 자리마다 하나씩. 가게 바로 뒤와 두 골목의 끝, 처음 보는 카메라가 서는 광장 남쪽, 절벽 밑은 비운다
const BACK: { m: Model; at: V3; r: number; roof: string; k: number }[] = [];
for (let x = -118; x <= 118; x += 12.5) for (let z = -90; z <= 78; z += 12) {
  const px = x + (rnd() - 0.5) * 4, pz = z + (rnd() - 0.5) * 3, m = HOMES[Math.floor(rnd() * HOMES.length)], roof = ROOFS[Math.floor(rnd() * ROOFS.length)], turn = Math.floor(rnd() * 4) * (Math.PI / 2) + (rnd() - 0.5) * 0.3, k = 0.9 + rnd() * 0.3;
  if (beyond(px, pz) < 21 || onLane(px, pz, 9) || (Math.abs(px) < 20 && pz > 20) || pz < cliffZ(px) + 10 || Math.hypot(px, pz) > 128) continue;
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
// 골목 어귀를 가로지르는 축제 등 줄: 양쪽에 높은 기둥, 그 사이에 등 줄. 골목 안 가게의 문 앞 카메라를 가리지 않는 자리에만 단다
const STRINGS: { at: V3; r: number }[] = [-32.6, 32.6].map((z) => ({ at: [0, 7.6, z], r: 0 }));
const POLES: { at: V3; s: V3; c: string }[] = STRINGS.flatMap(({ at: [x, , z], r }) => [-1, 1].map((k) => ({ at: [x + (r ? 0 : k * 4.85), 4.1, z + (r ? k * 4.85 : 0)] as V3, s: [0.08, 8.2, 0.08] as V3, c: "#5c3c22" })));

/** What stands on the square: flower beds in its corners, benches round the fountain, stalls and pots at the south lane, and Wonderland's mushrooms. */
const flowers = (jp: boolean): Put[] => BEDS.flatMap(([x, z, r], b): Put[] => {
  const at = (k: number, n: number, off = 0) => Array.from({ length: n }, (_, i): V3 => { const a = ((i + off) / n) * Math.PI * 2; return [x + Math.sin(a) * r * k, 0.26, z + Math.cos(a) * r * k]; });
  return [
    jp ? { p: "jp:cherrysmall", at: [x, 0.2, z], r: b * 1.3, s: 1.15 } : { p: "maple1", at: [x, 0.2, z], r: b * 1.3, s: 0.2, tint: PINK },
    ...at(0.8, 9).map((p, i): Put => ({ p: i % 3 === 2 ? "flower1" : "flowers", at: p, r: i * 1.9, s: 0.55 })), ...at(0.5, 6, 0.5).map((p, i): Put => ({ p: "violets", at: p, r: i * 2.3, s: 1.3 })),
    { p: "toadstool", at: [x + r * 0.35, 0.24, z + r * 0.3], s: 1.3 }, // 이상한 나라의 버섯
  ];
});
const SQUARE = (): Put[] => [
  ...flowers(false), ...BENCHES.map(({ at: [x, z], turn }): Put => ({ p: "bench", at: [x, 0, z], r: turn, s: 1.3 })), ...STALLS.map(({ at: [x, z], turn }): Put => ({ p: "building_market_red", at: [x, 0.02, z], r: turn, s: 2.6 })),
  ...[-1, 1].flatMap((k) => [-1, 1].map((e): Put => ({ p: "potted", at: [k * 5, 0, e * 32.2], s: 4.2 }))), { p: "well", at: [0, 0.6, 48.6], r: 0.5, s: 2.7 },
];
const SQUARE_JP = (): Put[] => [
  ...flowers(true), ...BENCHES.map(({ at: [x, z], turn }): Put => ({ p: "jp:redbench", at: [x, 0, z], r: turn, s: 1.25 })), ...STALLS.map(({ p, at: [x, z], turn, s }): Put => ({ p: `jp:${p}`, at: [x, 0, z], r: turn, s })),
  ...[-1, 1].map((k): Put => ({ p: "jp:pottedpine", at: [k * 5, 0, -32.2], s: 1.3 })), { p: "jp:well", at: [0, 0, 48.8], r: 0.5, s: 1.3 }, { p: "jp:sake", at: [14.6, 0, 31], r: -0.2, s: 1 }, { p: "jp:bales", at: [-14.4, 0, 31], r: 0.3, s: 0.9 },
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
/** Paving laid on a `w` by `d` surface whose corner is at (x0, z0): the slabs run on from one piece into the next. */
export function paved(w: number, d: number, color: string, x0 = 0, z0 = 0) {
  const map = paving().clone();
  map.repeat.set(w / PAVE, d / PAVE); map.offset.set(x0 / PAVE, -(z0 + d) / PAVE); map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color });
}

/** The same paving on a flat shape whose corners are metres on the ground (`slab`), with the slabs running on into the lanes. */
function pavedShape(color: string) { const map = paving().clone(); map.repeat.set(1 / PAVE, 1 / PAVE); map.needsUpdate = true; return new THREE.MeshLambertMaterial({ map, color }); }
/** The square's outline, moved out by `grow`. */
const outline = (grow: number) => { const n = 160, h = halfEdge(grow); return Array.from({ length: n }, (_, i) => { const { x, z } = edgeAt(-h + (2 * h * i) / n, grow); return new THREE.Vector2(x, -z); }); };
const ovalAt = (g: number) => Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2; return new THREE.Vector2(Math.cos(a) * (POOL.a + g), Math.sin(a) * (POOL.b + g)); });
/** A flat piece of the ground with one outline, and the middle left out when there is a second. */
const slab = (out: THREE.Vector2[], hole?: THREE.Vector2[]) => { const s = new THREE.Shape(out); if (hole) s.holes.push(new THREE.Path(hole)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
const round = (x: number, z: number, r: number, n = 40) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return new THREE.Vector2(x + Math.cos(a) * r, -z + Math.sin(a) * r); });

/** The light a lamp throws on the ground at night. */
const pool = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.addColorStop(0, "rgba(255,206,110,.5)"); c.addColorStop(0.45, "rgba(255,190,90,.2)"); c.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); }) });

export function Land({ night, onPick }: { night: boolean; onPick: (x: number, z: number) => void }) {
  // 광장의 돌과 골목의 돌은 이어진다
  const jp = VILLAGE.on, road = jp ? "#ffffff" : "#fff1ea";
  const mats = useMemo(() => ({ grass: meadow(), square: pavedShape(road), lanes: LANES.map(([x0, z0, x1, z1]) => paved(x1 - x0 + 2, z1 - z0, road, x0 - 1, z0)), line: new THREE.MeshLambertMaterial({ color: "#cdb798" }), heart: pavedShape("#fff3dc"), soil: new THREE.MeshLambertMaterial({ color: "#7f9e58" }), pool: pool() }), [road]);
  // 돌바닥의 무늬: 가장자리의 띠, 분수를 두른 띠와 그 안의 밝은 바닥. 꽃밭은 낮은 돌 테두리 안에 있다
  const geos = useMemo(() => ({ square: slab(outline(EDGE1)), lines: [slab(outline(-1.5), outline(-1.9)), slab(ovalAt(4.4), ovalAt(4)), slab(ovalAt(0.5), ovalAt(-0.3))], heart: slab(ovalAt(4), ovalAt(0)), soil: BEDS.map(([x, z, r]) => slab(round(x, z, r))), curbs: BEDS.map(([x, z, r]) => { const s = new THREE.Shape(round(x, z, r + 0.02)); s.holes.push(new THREE.Path(round(x, z, r - 0.32))); return new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).rotateX(-Math.PI / 2); }) }), []);
  useEffect(() => () => { for (const x of [mats.grass, mats.square, ...mats.lanes, mats.heart, mats.pool]) { x.map?.dispose(); x.dispose(); } mats.line.dispose(); mats.soil.dispose(); }, [mats]);
  useEffect(() => () => { for (const g of [geos.square, ...geos.lines, geos.heart, ...geos.soil, ...geos.curbs]) g.dispose(); }, [geos]);
  const sky = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (sky.current) sky.current.position.x = Math.sin(clock.elapsedTime * 0.02) * 14; });
  return (
    <group>
      <mesh geometry={BOX} material={mats.grass} position={[0, -0.5, 0]} scale={[300, 1, 250]} receiveShadow onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) onPick(e.point.x, e.point.z); }} />
      {LANES.map(([x0, z0, x1, z1], i) => <mesh key={i} geometry={PLANE} material={mats.lanes[i]} position={[(x0 + x1) / 2, 0.02, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[x1 - x0 + 2, z1 - z0, 1]} receiveShadow />)}
      <mesh geometry={geos.square} material={mats.square} position={[0, 0.03, 0]} receiveShadow />
      <mesh geometry={geos.heart} material={mats.heart} position={[0, 0.04, 0]} receiveShadow />{geos.lines.map((g, i) => <mesh key={i} geometry={g} material={mats.line} position={[0, 0.05, 0]} receiveShadow />)}
      {geos.soil.map((g, i) => <mesh key={i} geometry={g} material={mats.soil} position={[0, 0.24, 0]} receiveShadow />)}{geos.curbs.map((g, i) => <mesh key={i} geometry={g} material={solid("#e6dac6")} castShadow receiveShadow />)}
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
      {jp ? <Many p="jp:earthwall" items={WALLS} tint={{ wall: WALL, roof: "#6d6a66" }} /> : <Many p="Prop_WoodenFence_Single" items={WALLS} tint={RAIL} />}
      {jp ? <Many p="jp:lanternpole" items={poles} /> : <Many p="post_lantern" items={lamps} />}
      {night && lamps.map(({ at: [x, , z], r }) => <mesh key={`${x} ${z}`} geometry={PLANE} material={mats.pool} position={[x + Math.sin(r!) * 1.6, 0.08, z + Math.cos(r!) * 1.6]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 10, 1]} />)}
      <Kit id={jp ? "square jp" : "square"} puts={jp ? SQUARE_JP : SQUARE} />
      {!jp && COTTAGES.map(({ at, turn, look: [wall, roof, trim] }, i) => (
        <group key={i} position={at} userData={{ solid: true, w: 7.4, d: 6, turn }}><group rotation={[0, turn, 0]}><Kit id={`cottage ${i}`} puts={() => cottage({ wall, roof, trim }, i)} /></group></group>
      ))}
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
