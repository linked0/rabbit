import { AGORA, BEDS, BENCHES, CAFE, CAFE_BLOCKS, JAY, LANES, PLACES, POOL, SQUARE, START, beyond, edgeAt, halfEdge, inPlace, inRect, type Place, type XZ, type Zone } from "./places";
import { ROOFS, type Model } from "./village";

// 원더랜드의 땅 (jay, 2027-01-01: "앨리스가 저 랜드 가장자리로 가면 원드랜드를 둘러써 바다를 볼수 있으면 좋겠어 … 그러면 잔디도 들어갈수 있겠지?"). 광장(places.ts)은 바다에 뜬 섬의 한가운데에 있다.
// 남쪽은 잔디밭이 곧장 모래밭과 바다로 이어지고, 북쪽에는 높은 잔디 언덕이 병풍처럼 서서 눈길을 광장으로 모은다 (jay, 같은 날, 법률사무소(지금의 타운 홀) 뒤의 언덕과 주황빛 토끼 절벽을 찍은 그림 둘과 함께: "여기 언덕을 없애고 바로
// 바다가 보이도록 해주고, 그 언덕으로 토끼 절벽 부분에 대체해줘. 굳이 토끼 절벽은 필요없을 듯 좀 막힌 느낌이라서", "근데, 언덕을 좀 높게해서 사용자가 스퀘어에 집중하도록"). 언덕 위는 산티아고로 가는 들길이 난 너른 들이다.
// 땅의 높이가 여기 한 곳에 있어서, 그리는 것(land.tsx, heights.tsx)과 걷는 것이 어긋나지 않는다.
// 그림 없이 셈만 하므로 검사할 수 있다 (scripts/town-ground.test.mts).

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0 at `a`, 1 at `b`, and a soft curve between. */
export const ease = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ── the high hill, and the heights behind its brow ── */

const FOOT = -110;
/** The brow of the hill: z for each x. South of it the hill falls to the square, north of it lie the heights. It bends a little south at both ends. */
export const browZ = (x: number) => FOOT + 25 * ease(Math.abs(x), 58, 134);
/** How far the hill reaches to the left and the right at its brow. Out there it comes down to the sea. */
export const HILL_W = 168;
/** How high the brow is. In the middle it is level. */
export const browH = (x: number) => { const calm = clamp((Math.abs(x) - 24) / 16); return 32 + calm * (3.6 * Math.sin(x * 0.045) + 1.6 * Math.sin(x * 0.1 + 1) - 1.6); };
/** How far back the heights go, and how wide they are `d` metres behind the brow (half of it). */
export const TOP_DEEP = 262, topHalf = (d: number) => HILL_W + 30 * ease(d, 20, 190);
/** How much of the hill is left near its two ends: all of it in the middle, and none at the sea. */
const FALL = 60, ends = (x: number, d: number) => ease(topHalf(d) - Math.abs(x), 0, FALL), BED = -4.2; // BED: 바다 밑의 깊이
/** The heights: level at the brow, then a wide dip of fields, and a long rise to the town at the end of the path. */
const topAt = (x: number, z: number) => {
  const d = browZ(x) - z, far = ease(d, 6, 46);
  return BED + (browH(x) + 0.5 - 7.5 * far * (1 - ease(d, 120, 215)) + 9 * ease(d, 150, 225) + far * (2.4 * Math.sin(x * 0.041 + 0.6) * Math.cos(z * 0.033) + 1.5 * Math.sin(z * 0.06 + x * 0.027)) * (1 - 0.8 * ease(d, 190, 225)) - BED) * ends(x, d);
};

/* ── the island ── */

const SHORE = { ax: 114, south: 94, north: 128, mid: -8 }; // 남쪽 바다는 광장에서 가깝다
/** How far inland a spot of the low land is (m, about). Past the shore it is negative. */
export function inland(x: number, z: number) {
  const dz = z - SHORE.mid, a = Math.atan2(x, dz), f = Math.cbrt(Math.abs(x / SHORE.ax) ** 3 + Math.abs(dz / (dz > 0 ? SHORE.south : SHORE.north)) ** 3);
  return (1 + 0.032 * Math.sin(3 * a + 1) + 0.024 * Math.sin(5 * a + 2) - f) * 116;
}
/** How high the sea stands. The square is at 0. */
export const SEA = -1.35;
/** The low hills left and right of the square: the middle, how high, and how wide (most of a hill is within twice that). South of the square there are none: from there the sea is in sight. */
export const HILLS: [x: number, z: number, h: number, wide: number][] = [[-88, 10, 9, 15], [88, 4, 8, 15]];
export type Way = XZ[];
/** A smooth line through the points, with `n` steps from each to the next. */
const curve = (pts: XZ[], n: number): XZ[] => pts.slice(0, -1).flatMap((b, i) => { const a = pts[Math.max(0, i - 1)], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return Array.from({ length: n }, (_, k): XZ => { const t = k / n, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); return [f(0), f(1)]; }); }).concat([pts[pts.length - 1]]);
const by = (way: XZ[], x: number, z: number) => { let d = Infinity; for (let i = 1; i < way.length; i++) { const [a, b] = way[i - 1], [c, e] = way[i], l = (c - a) ** 2 + (e - b) ** 2, t = clamp(((x - a) * (c - a) + (z - b) * (e - b)) / l); d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t)); } return d; };

/** How long the hill's slope is from the brow down to its foot: short behind the square, long out west and east, where it runs out round it. */
const slopeLong = (x: number) => 60 + (x < 0 ? 44 : 30) * ease(Math.abs(x), 36, 94), BROW = 14, SKIRT = 18; // 꼭대기와 발치의 둥근 데
/** How much of the height is left `d` metres out from the brow, on a slope `long` metres long: level at the brow, then an even slope, and a soft foot. */
const left = (d: number, long: number) => { const g = 1 / (long - (BROW + SKIRT) / 2); return d <= 0 ? 1 : d >= long ? 0 : d < BROW ? 1 - (g * d * d) / (2 * BROW) : d < long - SKIRT ? 1 - g * (d - BROW / 2) : (g * (long - d) ** 2) / (2 * SKIRT); };
// 리프트의 아래 정거장은 언덕 발치를 조금 깎아 낸 평평한 자리에 있다
const YARD: [x: number, z: number, high: number, r0: number, r1: number] = [16, -57.5, 0.7, 3.6, 14];
/** The island by itself, without the high hill: flat round the square, low hills left and right, and sand where it goes under the sea. */
const island = (x: number, z: number) => {
  const out = beyond(x, z); if (out < 13) return 0;
  const c = inland(x, z), up = ease(out, 13, 30) * ease(c, 5, 26); let h = 0.55 * up * (1 + Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06));
  for (const [a, b, H, w] of HILLS) { const q = ((x - a) ** 2 + (z - b) ** 2) / (2 * w * w); if (q < 7) h += up * H * Math.exp(-q); }
  return BED + (h - BED) * ease(c, -11, 8);
};
/** How much of the high hill stands at a spot: 1 at its brow, 0 past its foot. `hillLine` is the z where that much of it is left. */
export const hillAt = (x: number, z: number) => { const d = z - browZ(x); return d <= 0 ? 1 : d >= 104 ? 0 : left(d, slopeLong(x)) * ease(beyond(x, z), 12, 20); };
export const hillLine = (x: number, k: number) => { let lo = browZ(x), hi = lo + 104; for (let i = 0; i < 14; i++) { const z = (lo + hi) / 2; if (hillAt(x, z) > k) lo = z; else hi = z; } return lo; };
/** The land south of the brow. The hill is laid over the island, and at the brow it is as high as the heights, so there is no step between the two. */
const lowAt = (x: number, z: number) => {
  const d = browZ(x) - z; if (d > 0) return topAt(x, browZ(x)) - Math.min(0.04, d * 0.1) - 0.7 * Math.max(0, d - 3); // 등마루 안쪽에서는 위의 땅 밑으로 숨는다
  const land = island(x, z), k = hillAt(x, z); if (!k) return land;
  const h = land + (topAt(x, browZ(x)) - land) * k, [a, b, high, r0, r1] = YARD, far = Math.hypot(x - a, z - b); return far < r1 ? high + (h - high) * ease(far, r0, r1) : h;
};
/** How steep the low land is there (m a metre). */
export const slopeAt = (x: number, z: number) => Math.hypot(lowAt(x + 0.5, z) - lowAt(x - 0.5, z), lowAt(x, z + 0.5) - lowAt(x, z - 0.5));
/** On the heights, behind the hill's brow. */
export const onTop = (x: number, z: number) => z < browZ(x);
/** How high the ground is (m). */
export const heightAt = (x: number, z: number) => (onTop(x, z) ? topAt(x, z) : lowAt(x, z));
/** The low land's own height, also where it runs on under the heights. */
export const lowland = lowAt;

/* ── the lift ── */

// 언덕을 오르내리는 리프트 (jay, 2027-01-01: "리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘"). 절벽이던 때에는 곧게 섰고, 이제는 스키장의 리프트처럼 줄에 매달려 잔디 비탈 위를 비스듬히 오른다.
/** The lift over the hill's slope: where its platform waits below and above (`at`, `end`), how wide it is, and where you step on it on each level (`low`, `top`). */
export const LIFT = { at: [16, -57.5] as XZ, end: [16, -110] as XZ, r: 2.3, low: [16, -53.6] as XZ, top: [16, -114.2] as XZ };
/** The platform on its way: `k` is 0 below and 1 above. It hangs over the grass, higher in the middle of the way, and its side towards the hill never touches the slope. */
export function liftAt(k: number) {
  const x = LIFT.at[0], z = LIFT.at[1] + (LIFT.end[1] - LIFT.at[1]) * k, y0 = heightAt(...LIFT.at) + 0.24, y1 = heightAt(...LIFT.end) + 0.24, over = Math.max(...[0, 1, 2].map((i) => heightAt(x, z - (i * (LIFT.r + 0.6)) / 2)));
  return { x, z, y: Math.max(y0, Math.min(y1 + 1.2, over + 0.35 + 1.9 * Math.sin(Math.PI * k))) * (1 - ease(k, 0.9, 1)) + y1 * ease(k, 0.9, 1) };
}
/** Does somebody at x, z who walks towards `dir` get on the lift? On the step before it always, and anywhere round the platform (up there also a little farther off) when they walk at it. */
export function boards(x: number, z: number, dir: number, up: boolean) { // 앞의 디딤돌 한 점에 꼭 맞춰 서지 않아도 탄다 (jay, 2027-01-01: "지금 리프트 타기가 너무 어렵거든")
  const [px, pz] = up ? LIFT.top : LIFT.low, [ax, az] = up ? LIFT.end : LIFT.at, by = Math.hypot(x - px, z - pz), dx = ax - x, dz = az - z, d = Math.hypot(dx, dz);
  return by < 1.3 || ((d < LIFT.r + 1 || (up && by < 2.6)) && (Math.sin(dir) * dx + Math.cos(dir) * dz) / d > 0.6);
}
/** The path from the passage to the lift, and the field path from the lift to where it ends before the town. */
export const TRAIL = curve([[0, -52], [4, -53.4], [10, -53.2], [16, -53.6]], 6);
export const CAMINO = curve([[16, -113], [15, -122], [7, -140], [-5, -160], [-6, -182], [6, -202], [15, -222], [9, -244], [-7, -264], [-13, -286], [-10, -306], [-8, -322]], 9);
/** The way to the beach from the square, past the law office. */
export const SHOREWAY = curve([[11.5, 38.6], [14.5, 47], [22, 55], [30, 63], [33, 71]], 7);
/** The way up the front of the hill, in wide bends from the end of the passage to the lookout at the brow. */
export const HILLWAY = curve([[-0.5, -52], [-4, -60], [-15, -68], [-27, -75], [-28, -84], [-16, -90], [-4, -95.5], [-3, -104], [-3, -112], [-3, -121]], 7);
/** Where the other way up, over the west end of the hill, crosses the brow. */
export const GATE: XZ = [-100, browZ(-100)];
/** That way: out of the square behind the café, north of the NFT Market, round the west side of the hill, and along its brow to the field path. */
export const CLIMB = curve([[-39.2, -0.2], [-49, -1], [-58, -7], [-63.5, -23], [-79.5, -36], [-79, -55], [-92.5, -64], [-91.5, -80], GATE, [-97, -107], [-82, -118], [-60, -123], [-38, -124], [-19, -121.5], [-3, -121.5], [15.1, -120.5]], 7);
/** The town at the end of the path: the spot between the two towers. */
export const TOWN: XZ = [-8, -345];
/** The pilgrims' whole way: from the top of the west way along the brow, and on over the fields to the town. `alongWay` is the spot `m` metres along it and the way it runs there. */
const WAY: XZ[] = [...CLIMB.filter((p) => onTop(...p) && p[0] < 11.5), [12.8, -121], [14, -122.2], [14, -123.9], ...CAMINO.filter(([, z]) => z < -125)], // 두 길이 만나는 모퉁이는 둥글게 돈다
  WAY_M = WAY.reduce<number[]>((m, [x, z], i) => [...m, i ? m[i - 1] + Math.hypot(x - WAY[i - 1][0], z - WAY[i - 1][1]) : 0], []);
export const WAY_LONG = WAY_M[WAY_M.length - 1];
const onWay = (at: number): XZ => { const m = Math.max(0, Math.min(WAY_LONG, at)), i = Math.max(1, WAY_M.findIndex((v) => v >= m)), [a, b] = WAY[i - 1], [c, d] = WAY[i], k = (m - WAY_M[i - 1]) / (WAY_M[i] - WAY_M[i - 1]); return [a + (c - a) * k, b + (d - b) * k]; };
export function alongWay(m: number) { const at = Math.max(0, Math.min(WAY_LONG, m)), [x, z] = onWay(at), [a, b] = onWay(at - 1), [c, d] = onWay(at + 1); return { x, z, turn: Math.atan2(c - a, d - b) }; }
// 들길은 세 배로 넓다 (jay, 2027-01-01, 꽃이 길 위까지 자란 그림과 함께: "길이 좁아서 좀 답답하네", "세배로 넓게 해줘"). 리프트에서 내리는 자리와 가게 사이에서는 좁게 시작해 넓어지고, 비탈에서는 그보다 좁다.
const grows = (way: Way, ...at: [i: number, w: number][]) => way.map((_, i) => { const k = at.findIndex(([j]) => j >= i), [j1, b] = at[k < 0 ? at.length - 1 : k], [j0, a] = at[Math.max(0, (k < 0 ? at.length : k) - 1)]; return j1 === j0 ? b : a + (b - a) * ease(i, j0, j1); });
/** How wide each path is at each of its points (m). */
export const WIDE = { trail: TRAIL.map(() => 2.9), shore: grows(SHOREWAY, [0, 2.6], [9, 4.4]), hill: grows(HILLWAY, [0, 2.9], [7, 4.4]), climb: grows(CLIMB, [0, 2.6], [9, 5.2], [57, 5.2], [68, 8.7]), camino: grows(CAMINO, [0, 2.9], [9, 8.7]) };
const past = (way: Way, wide: number[], x: number, z: number) => { let d = Infinity; for (let i = 1; i < way.length; i++) { const [a, b] = way[i - 1], [c, e] = way[i], l = (c - a) ** 2 + (e - b) ** 2, t = clamp(((x - a) * (c - a) + (z - b) * (e - b)) / l); d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t) - (wide[i - 1] + (wide[i] - wide[i - 1]) * t) / 2); } return d; };
/** How far a spot is from the edge of the nearest path (m). On a path it is below 0. */
export const offEdge = (x: number, z: number) => Math.min(past(CLIMB, WIDE.climb, x, z), past(HILLWAY, WIDE.hill, x, z), onTop(x, z) ? past(CAMINO, WIDE.camino, x, z) : Math.min(past(TRAIL, WIDE.trail, x, z), past(SHOREWAY, WIDE.shore, x, z)));
/** How far a spot is from the middle of the nearest path (m). */
export const offPath = (x: number, z: number) => Math.min(by(CLIMB, x, z), by(HILLWAY, x, z), onTop(x, z) ? by(CAMINO, x, z) : Math.min(by(TRAIL, x, z), by(SHOREWAY, x, z)));

/** Spots with a view. When Alice stops in one, the camera turns to it. `yaw` is the side the camera stands on. */
export type Outlook = { key: "sea" | "camino" | "town" | "ridge" | "santiago"; at: XZ; r: number; yaw: number; y: number; back: number; tilt: number };
const ARRIVAL: XZ = [TOWN[0], -316];
export const VIEWS: Outlook[] = [
  { key: "sea", at: [33, 71], r: 7, yaw: Math.atan2(-0.24, -0.97), y: 5.6, back: 12, tilt: 5 },
  { key: "camino", at: [14, -124], r: 7, yaw: 0, y: 6, back: 9, tilt: 9 },
  { key: "town", at: [-2, -114.5], r: 6, yaw: Math.PI, y: 6.4, back: 9, tilt: 22 },
  { key: "ridge", at: [-98.5, -101], r: 5, yaw: -2.4, y: 6.6, back: 10, tilt: 19 },
  { key: "santiago", at: ARRIVAL, r: 6, yaw: 0, y: 11.5, back: 27, tilt: -3.5 },
];
export const viewAt = (x: number, z: number) => VIEWS.find((v) => Math.hypot(x - v.at[0], z - v.at[1]) < v.r);

/* ── what stands on the land ── */

const rnd = (() => { let q = 9; return () => (q = (q * 16807) % 2147483647) / 2147483647; })();
const EDGE1 = 1; // 돌바닥은 가게의 앞까지, 가장자리보다 1m 넓게 깐다
export const onLane = (x: number, z: number, m = 0) => LANES.some(([x0, z0, x1, z1]) => x > x0 - 1 - m && x < x1 + 1 + m && z > z0 - m && z < z1 + m);
/** On the square or in its passage, or within `m` metres of them. */
export const onStone = (x: number, z: number, m = 0) => beyond(x, z) < EDGE1 + m || onLane(x, z, m);
/** Where a building stands, or the café's stall or the Agora's board, or within `m` metres of one. */
export const taken = (x: number, z: number, m = 0) => PLACES.some((p) => inPlace(p, x, z, m)) || (Math.abs(x - CAFE.counter[0]) < 2.4 + m && Math.abs(z - CAFE.counter[1]) < 3.4 + m) || (Math.abs(x - AGORA.board.at[0] - 0.4) < 1.2 + m && Math.abs(z - AGORA.board.at[1]) < AGORA.board.w / 2 + 0.7 + m);
/** Before a shop's open front, up to 6 m from it. A big shop stands turned to the fountain, so one end of its front is farther from the paving than the other. */
const before = (x: number, z: number) => PLACES.some(({ at: [a, b], turn, size: [w, , d] }) => { const dx = x - a, dz = z - b, c = Math.cos(turn), k = Math.sin(turn), out = dx * k + dz * c - d / 2; return out > -0.1 && out < 6 && Math.abs(dx * c - dz * k) < w / 2; });
/** The gaps between the shops round the square, as distances along its edge: the middle of each, and how wide it is. A wide one is a way out to the grass. */
export const GAPS = (() => {
  const out: { s: number; wide: number }[] = [], step = 0.1, end = halfEdge(); let from: number | null = null;
  for (let s = -end; s <= end; s += step) {
    const { x, z } = edgeAt(s, 2.2), free = !taken(x, z, 0.12) && !before(x, z) && !onLane(x, z, 0.3);
    if (free && from === null) from = s;
    if (!free && from !== null) { out.push({ s: (from + s) / 2, wide: s - from }); from = null; }
  }
  if (from !== null) out.push({ s: (from + end) / 2, wide: end - from });
  return out.filter(({ wide }) => wide > 0.5);
})();
export const WAY_OUT = 3.6;
/** The south of the island, between the square and the sea. No tree and no house stands there: the sea is seen straight from the square (jay, 2027-01-01: "여기 언덕을 없애고 바로 바다가 보이도록 해주고"). */
const seaward = (x: number, z: number) => z > 30 && Math.abs(x) < 24 + (z - 30) * 1.2;
/** The places of a row of things behind the shops: it follows the square, and leaves the south open, where the camera stands at the start. */
const behind = (grow: number, every: number, s0: number): [number, number, number][] => {
  const n = Math.floor((2 * halfEdge(grow)) / every);
  return Array.from({ length: n }, (_, i): [number, number, number] => { const { x, z } = edgeAt(-halfEdge(grow) + (i + 0.5) * every + (rnd() - 0.5) * 3, grow + (rnd() - 0.5) * 3, SQUARE.round + grow); return [x, z, s0 + rnd() * 0.3]; }).filter(([x, z]) => !taken(x, z, 2.4) && !onLane(x, z, 3.5) && offPath(x, z) > 4.5 && !seaward(x, z));
};
/** Every tree: x, z and size. The pines stand farther out, and a few of them on the hills' slopes. */
export const TREES = behind(18, 10.5, 0.95);
const slopes = HILLS.flatMap(([a, b, , w], i): [number, number, number][] => Array.from({ length: i ? 6 : 4 }, (_, k): [number, number, number] => { const t = i * 1.3 + (k / (i ? 6 : 4)) * Math.PI * 2, r = w * (0.9 + 0.5 * rnd()); return [a + Math.sin(t) * r, b + Math.cos(t) * r, 1.1 + rnd() * 0.4]; }));
// Keep the whole ride clear of branches, including the bend in the tree line just above the bottom station.
const byLift = (x: number, z: number) => Math.hypot(x - LIFT.at[0], z - Math.max(LIFT.end[1], Math.min(LIFT.at[1], z))) <= 6;
export const PINES: [number, number, number][] = [...behind(28, 12, 1.1), ...slopes, [-11, -58, 1.1], [24.5, -58, 1.1]].filter(([x, z]) => beyond(x, z) > 14 && inland(x, z) > 12 && offPath(x, z) > 4 && !seaward(x, z) && hillAt(x, z) < 0.3 && !byLift(x, z)) as [number, number, number][];
// Small stands above the glass roofs. Keep the trails, lift and lookout clear.
// Adding them to PINES also gives the camera and the walker the same trunk positions.
for (const [cx, cz] of [[-73, -64], [-59, -87], [-44, -64], [-30, -98], [-12, -79], [6, -90], [34, -94], [41, -65], [59, -78], [74, -63]]) {
  for (let i = 0; i < 6; i++) {
    const angle = cx + i * 2.4, r = Math.sqrt(i) * 4.6;
    const x = cx + Math.cos(angle) * r, z = cz + Math.sin(angle) * r;
    if (offEdge(x, z) < 3 || byLift(x, z) || hillAt(x, z) < 0.15 || z < browZ(x) + 6) continue;
    if (PINES.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue;
    PINES.push([x, z, 1.14 + 0.45 * Math.cos(angle) ** 2]);
  }
}
/** The bushes that fill the narrow gaps between the shops. The wide ones stay open. */
export const BUSHES = GAPS.filter(({ wide }) => wide < WAY_OUT).map(({ s, wide }) => { const { x, z } = edgeAt(s, 2.6); return { x, z, k: Math.min(1.15, 0.45 + wide * 0.32) }; });
/** Lamps at the edge of the paving, one in each narrow gap and one on each side of a way out. They look at the square. */
export const LAMPS: { x: number; z: number; r: number }[] = [
  ...GAPS.flatMap(({ s, wide }) => (wide < WAY_OUT ? [s] : [s - wide / 2 + 0.5, s + wide / 2 - 0.5]).map((a) => { const { x, z, out } = edgeAt(a, 0.5); return { x, z, r: out + Math.PI }; })).filter(({ x, z }) => !(Math.abs(x) < 14 && z > 30) && !(Math.abs(z - AGORA.at[1]) < 8 && x > 30)),
  ...[-1, 1].map((k) => ({ x: k * 5.1, z: -51, r: k < 0 ? Math.PI / 2 : -Math.PI / 2 })), { x: 11.8, z: -56.6, r: Math.PI / 2 }, { x: 20.2, z: -56.6, r: -Math.PI / 2 },
];
/** How much the ground rises or falls within `r` metres. */
const spread = (x: number, z: number, r: number) => { const h = [[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]].map(([a, b]) => lowAt(x + a, z + b)); return Math.max(...h) - Math.min(...h); };
/** The houses with no service in them, in loose groups out on the grass: away from the hills, the paths and the shore. */
export const HOUSES: { m: Model; at: XZ; r: number; roof: string; k: number }[] = (() => {
  const out: { m: Model; at: XZ; r: number; roof: string; k: number }[] = [], kinds: Model[] = ["machiya", "shop", "kura", "teahouse", "minka", "servery"];
  for (let x = -100; x <= 100; x += 13.5) for (let z = -92; z <= 78; z += 13) {
    const px = x + (rnd() - 0.5) * 4, pz = z + (rnd() - 0.5) * 3, m = kinds[Math.floor(rnd() * 6)], roof = ROOFS[Math.floor(rnd() * ROOFS.length)], r = Math.floor(rnd() * 4) * (Math.PI / 2) + (rnd() - 0.5) * 0.3, k = 0.9 + rnd() * 0.25, some = rnd();
    if (some < 0.25 || beyond(px, pz) < 26 || offPath(px, pz) < 10 || seaward(px, pz) || pz > 50 || inland(px, pz) < 14 || lowAt(px, pz) > 3.2 || hillAt(px, pz) > 0.06 || spread(px, pz, 4.2) > 1.1) continue;
    out.push({ m, at: [px, pz], r, roof, k });
  }
  return out;
})();
/** Poplars and a few oaks on the heights, along the field path. */
export const TALL: [x: number, z: number, s: number, side: number][] = CAMINO.flatMap(([x, z], i): [number, number, number, number][] => {
  if (i % 7 !== 3 || z >= -128 || z <= -312) return [];
  const [vx, vz] = VIEWS[1].at, line = vx + ((TOWN[0] - vx) * (z - vz)) / (TOWN[1] - vz), a = i % 2 ? 1 : -1, side = (x + a * 8 - line) * a > 7 ? a : -a; // 전망 자리에서 대성당까지의 시선은 비워 둔다
  let px = x + side * 9 + rnd() * 3 - 1.5; const pz = z + rnd() * 4; while (offEdge(px, pz) < 3) px += side * 0.5; // 굽이에서는 넓은 길이 나무 쪽으로 들어온다
  return [[px, pz, 1 + rnd() * 0.4, side]];
});
/** The woods on the heights, left and right of the fields: they stop where the path goes through. */
export const WOODS: [x: number, z: number, s: number, kind: number][] = Array.from({ length: 300 }, (_, i): [number, number, number, number] => { const x = (rnd() * 2 - 1) * 120, d = 5 + rnd() ** 1.6 * 70; return [x, browZ(x) - d, 1.5 + rnd() * 0.8, i % 3]; }).filter(([x, z]) => Math.abs(x - 6) > 27 + (browZ(x) - z) * 0.5 && offEdge(x, z) > 2 && by(CLIMB, x, z) > 9 && Math.hypot(x - VIEWS[3].at[0] + 5, z - VIEWS[3].at[1] + 5) > 11);

/* ── walking ── */

const EDGE = 0.7, BODY = 0.5; // EDGE: 못의 테두리에서, BODY: 나머지에서 떨어져 서는 만큼 (m)
// 밟지 않는 둥근 자리: 꽃밭, 벤치, 아고라의 탁자와 의자, 판의 기둥
const ROUNDS: [x: number, z: number, r: number][] = [
  ...BEDS, ...BENCHES.map(({ at: [x, z] }): [number, number, number] => [x, z, 0.8]), [...AGORA.table.at, AGORA.table.clear], ...[-1, 1].map((k): [number, number, number] => [AGORA.board.at[0] + 0.42, AGORA.board.at[1] + k * (AGORA.board.w / 2 - 0.5), 0.35]),
];
// 나무와 등, 덤불은 많아서 8 m 칸으로 나눠 둔다
const CELL = 8, near = new Map<string, [number, number, number][]>();
const keep = (x: number, z: number, r: number) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const k = `${Math.floor(x / CELL) + a} ${Math.floor(z / CELL) + b}`; near.set(k, [...(near.get(k) ?? []), [x, z, r]]); } };
for (const [x, z, s] of [...TREES, ...PINES]) keep(x, z, 0.35 * s);
for (const [x, z, s] of [...TALL, ...WOODS]) keep(x, z, 0.3 * s);
for (const { x, z } of LAMPS) keep(x, z, 0.2);
for (const { x, z, k } of BUSHES) keep(x, z, 0.95 * k);
const blocked = (x: number, z: number) => !!near.get(`${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`)?.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + BODY);
const inPool = (x: number, z: number, m: number) => (x / (POOL.a + m)) ** 2 + (z / (POOL.b + m)) ** 2 < 1;
/** In the way of somebody walking: inside a shop but for a step in from its open front, where walking on takes you in (TownScene). */
const inShop = (p: Place, x: number, z: number) => {
  if (!inPlace(p, x, z, BODY)) return false;
  const dx = x - p.at[0], dz = z - p.at[1], c = Math.cos(p.turn), k = Math.sin(p.turn), across = dx * c - dz * k, deep = p.size[2] / 2 - (dx * k + dz * c);
  return !(Math.abs(across) < DOORWAY && deep < 1.6);
};
/** Half the width of the way in at a shop's front (m). */
export const DOORWAY = 1.9;
/** The shop whose open front she has just stepped through. */
export const stepIn = (x: number, z: number) => PLACES.find((p) => inPlace(p, x, z, -0.7));
export function walkable(x: number, z: number): boolean {
  if (beyond(x, z) < 0) return !inPool(x, z, EDGE) && !CAFE_BLOCKS.some((b) => inRect(b, x, z, -BODY)) && !ROUNDS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + BODY) && !blocked(x, z);
  if (z < ARRIVAL[1] || steep(x, z) || heightAt(x, z) < SEA + 0.45 || blocked(x, z)) return false;
  if ([LIFT.at, LIFT.end].some(([a, b]) => Math.hypot(x - a, z - b) < LIFT.r + 0.3)) return false;
  if (onTop(x, z)) return true;
  if (CAFE_BLOCKS.some((b) => inRect(b, x, z, -BODY)) || ROUNDS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + BODY) || PLACES.some((p) => inShop(p, x, z))) return false;
  return !inHouse(x, z, BODY);
}

/** Too steep to walk on: where the hill and the heights fall to the sea. */
const sides = new Map<number, boolean>(), steep = (x: number, z: number) => {
  const a = Math.round(x * 2), b = Math.round(z * 2), key = a * 1000 + b, had = sides.get(key); if (had !== undefined) return had; // 반 미터 칸마다 한 번만 잰다
  const px = a / 2, pz = b / 2, is = Math.hypot(heightAt(px + 0.5, pz) - heightAt(px - 0.5, pz), heightAt(px, pz + 0.5) - heightAt(px, pz - 0.5)) > 0.94; sides.set(key, is); return is;
};
/** What a house out on the grass covers, with `m` metres round it. */
const inHouse = (x: number, z: number, m: number) => HOUSES.some(({ at: [a, b], r, k }) => { const dx = x - a, dz = z - b; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) return false; const c = Math.cos(r), s = Math.sin(r); return Math.abs(dx * c - dz * s) < 3.9 * k + m && Math.abs(dx * s + dz * c) < 3.1 * k + m; });
// 나무 머리는 카메라가 그 속에 들어가지 않게 따로 나눠 둔다
/** The tall woods on the heights, as circles on the ground (an oak is wider than a pine). */
export const WOOD_CROWNS = WOODS.map(([x, z, s, kind]): [x: number, z: number, r: number] => [x, z, (kind === 2 ? 2.9 : 2.3) * s]);
export const PINE_CROWNS = PINES.map(([x, z, s]): [number, number, number, number] => [x, z, 2.6 * s, Math.max(9, 7.6 * s)]);
const crowns = new Map<string, [x: number, z: number, r: number, high: number][]>();
for (const [x, z, r, high] of [...PINE_CROWNS, ...[...TREES, ...TALL].map(([x, z, s]) => [x, z, 2.1 * s, 9]), ...WOOD_CROWNS.map(([x, z, r], i) => [x, z, r, 9 * WOODS[i][2]])])
  for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) crowns.set(`${a} ${b}`, [...(crowns.get(`${a} ${b}`) ?? []), [x, z, r, high]]);
/** The two red frames at the ends of the lift, where the beam over the way on and off is: the camera doesn't go into it (lift.tsx draws it). */
export const FRAMES = [LIFT.at[1] + LIFT.r + 0.7, LIFT.end[1] - LIFT.r - 0.7];
const inFrame = (x: number, y: number, z: number) => Math.abs(x - LIFT.at[0]) < LIFT.r + 2.1 && FRAMES.some((at) => Math.abs(z - at) < 1.38 && y > heightAt(x, at) + 2.6 && y < heightAt(x, at) + 7.8);
/** Would a camera at this spot, `y` high, be in the ground, in a house, in the lift's frame or among a tree's leaves? */
export function hidden(x: number, y: number, z: number) {
  const ground = heightAt(x, z);
  return y < ground + 1.1 || inFrame(x, y, z) || (y < ground + 7.2 && !onTop(x, z) && inHouse(x, z, 0.9)) || !!crowns.get(`${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`)?.some(([a, b, r, high]) => y < ground + high && Math.hypot(x - a, z - b) < r);
}

/** Where each quarter's robot walks: a part of a circle round the fountain in front of its shops (the radius, and from where to where: 0 is south, π/2 east), and how fast. */
export const PATROL: Record<Zone, { arc: [r: number, a0: number, a1: number]; pace: number }> = {
  market: { arc: [25, -2.62, -3.02], pace: 1.8 }, assets: { arc: [24.5, 2.2, 0.9], pace: 2.9 }, money: { arc: [24, -2.38, -1.25], pace: 2.2 }, chain: { arc: [25, -1.05, -0.45], pace: 2.2 },
};

/** Step around Jay instead of through him. */
export function around(x: number, z: number): XZ {
  const [px, pz] = JAY, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
  if (d >= 1.4) return [x, z];
  return d > 0.01 ? [px + (dx / d) * 1.4, pz + (dz / d) * 1.4] : [px + 1.4, pz];
}

/** The nearest spot you can stand on. */
export function toGround(x: number, z: number): XZ {
  for (let r = 0; r < 240; r += r < 12 ? 0.25 : 1) for (let i = 0, n = r ? 24 : 1; i < n; i++) {
    const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    if (walkable(px, pz)) return [px, pz];
  }
  return START;
}

/* ── the way from one spot to another ── */

const apart = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Can you walk straight from one to the other? */
const clear = (a: XZ, b: XZ) => { const n = Math.ceil(apart(a, b) / 0.25); for (let i = 1; i < n; i++) if (!walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };

// 광장 안에서는 곧장 걷고, 분수와 꽃밭, 카페 탁자, 아고라만 돌아간다. 돌아갈 만한 자리(TURNS)를 미리 정해 두고, 서로 보이는 자리끼리 이어 가장 짧은 길을 고른다
const ring = (cx: number, cz: number, a: number, b: number, n: number): XZ[] => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2, k = 1 / Math.cos(Math.PI / n); return [cx + Math.sin(t) * a * k, cz + Math.cos(t) * b * k]; });
const TURNS: XZ[] = [
  ...ring(0, 0, POOL.a + EDGE + 0.15, POOL.b + EDGE + 0.15, 14), ...ROUNDS.flatMap(([x, z, r]) => ring(x, z, r + 0.6, r + 0.6, 8)),
  ...CAFE_BLOCKS.flatMap(([x0, z0, x1, z1]): XZ[] => [[x0 - 0.6, z0 - 0.6], [x1 + 0.6, z0 - 0.6], [x1 + 0.6, z1 + 0.6], [x0 - 0.6, z1 + 0.6]]),
].filter(([x, z]) => beyond(x, z) < 0.5 && walkable(x, z)) as XZ[];
const links: [to: number, m: number][][] = []; // 처음 지나갈 때 한 번만 센다
const linksOf = (i: number) => (links[i] ??= TURNS.flatMap((b, j): [number, number][] => (j !== i && clear(TURNS[i], b) ? [[j, apart(TURNS[i], b)]] : [])));
/** The way across the square, or nothing when it can't be found there. */
function across(from: XZ, to: XZ): XZ[] | null {
  const far = TURNS.map((t) => (clear(from, t) ? apart(from, t) : Infinity)), back = TURNS.map(() => -1), left = new Set(TURNS.keys()), home = TURNS.map((t) => (clear(t, to) ? apart(t, to) : Infinity));
  let end = -1, best = Infinity;
  while (left.size) {
    let i = -1; for (const k of left) if (i < 0 || far[k] < far[i]) i = k;
    if (far[i] >= best) break;
    left.delete(i);
    if (far[i] + home[i] < best) { best = far[i] + home[i]; end = i; }
    for (const [j, m] of linksOf(i)) if (far[i] + m < far[j]) { far[j] = far[i] + m; back[j] = i; }
  }
  if (end < 0) return null;
  const out: XZ[] = [to];
  for (let i = end; i >= 0; i = back[i]) out.unshift(TURNS[i]);
  return out;
}

// 풀밭과 들에는 나무와 집이 많아서, 땅을 칸으로 나눠 지나갈 수 있는 칸을 이어 간다(A*). 칸은 처음 쓸 때 한 번만 본다
const STEP = 1.5, X0 = -165, Z0 = -320, COLS = 221, ROWS = 300, free = new Int8Array(COLS * ROWS);
const spotAt = (i: number): XZ => [X0 + (i % COLS) * STEP, Z0 + Math.floor(i / COLS) * STEP];
const open = (i: number) => (free[i] ||= walkable(...spotAt(i)) ? 1 : -1) > 0;
/** Can you walk from one free cell to the one beside it? A lamp can stand just between the two. Each pair is looked at once. */
const pairs = new Int8Array(COLS * ROWS * 9), joined = (i: number, j: number, a: number, b: number) => (pairs[i * 9 + (b + 1) * 3 + a + 1] ||= pairs[j * 9 + (1 - b) * 3 + 1 - a] || (clear(spotAt(i), spotAt(j)) ? 1 : -1)) > 0;
const cellNear = ([x, z]: XZ): number => {
  const c = Math.round((x - X0) / STEP), r = Math.round((z - Z0) / STEP); let best = -1, d = Infinity;
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const i = (r + b) * COLS + c + a; if (c + a < 0 || c + a >= COLS || r + b < 0 || r + b >= ROWS || !open(i)) continue; const s = spotAt(i), m = apart(s, [x, z]); if (m < d && clear([x, z], s)) { d = m; best = i; } }
  return best;
};
function overland(from: XZ, to: XZ): XZ[] | null {
  const start = cellNear(from), end = cellNear(to); if (start < 0 || end < 0) return null;
  const cost = new Float32Array(COLS * ROWS).fill(Infinity), back = new Int32Array(COLS * ROWS).fill(-1), goal = spotAt(end), heap: [f: number, i: number][] = [];
  const push = (f: number, i: number) => { let k = heap.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  cost[start] = 0; push(apart(spotAt(start), goal), start);
  while (heap.length) {
    const [f, i] = pop(); if (i === end) break;
    if (f > cost[i] + apart(spotAt(i), goal) + 1e-3) continue;
    const c = i % COLS, r = Math.floor(i / COLS);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if ((!a && !b) || c + a < 0 || c + a >= COLS || r + b < 0 || r + b >= ROWS) continue;
      const j = i + b * COLS + a; if (!open(j) || (a && b && (!open(i + a) || !open(i + b * COLS))) || !joined(i, j, a, b)) continue;
      const g = cost[i] + STEP * Math.hypot(a, b); if (g < cost[j] - 1e-4) { cost[j] = g; back[j] = i; push(g + apart(spotAt(j), goal), j); }
    }
  }
  if (back[end] < 0 && end !== start) return null;
  const all: XZ[] = [to]; for (let i = end; i >= 0; i = back[i]) all.unshift(spotAt(i)); all.unshift(from);
  // 곧장 갈 수 있는 데까지 줄을 팽팽하게 당긴다
  const out: XZ[] = []; let at = 0;
  while (at < all.length - 1) { let k = at + 1, hop = 1; while (at + hop < all.length && clear(all[at], all[at + hop])) { k = at + hop; hop = hop < 4 ? hop + 1 : Math.ceil(hop * 1.4); } for (let j = Math.min(all.length - 1, at + hop - 1); j > k; j--) if (clear(all[at], all[j])) { k = j; break; } out.push(all[k]); at = k; }
  return out;
}
/** Where to turn on the way from one spot to another, ending there: the short way round whatever is between them. It knows nothing of paths: for a long way up or down the hill there is `hike`, and the lift is TownScene's. */
export function route(from: XZ, to: XZ): XZ[] {
  if (clear(from, to)) return [to];
  return (beyond(...from) < 1 && beyond(...to) < 1 && across(from, to)) || overland(from, to) || across(from, to) || [to];
}

/** The church marker joins the nearest bend, then follows the same path as the pilgrims.
 * The last few metres of the painted road are scenery beyond the field boundary. */
const trail = [...CAMINO.filter(([, z]) => z <= -120 && z > ARRIVAL[1]), ARRIVAL];
export function toSantiago(from: XZ): XZ[] {
  const i = trail.reduce((best, p, j) => apart(p, from) < apart(trail[best], from) ? j : best, 0);
  return [...route(from, trail[i]), ...trail.slice(i + 1)];
}

/** How long a way is (m). */
export const metres = (from: XZ, way: XZ[]) => way.reduce((m, p, i) => m + apart(i ? way[i - 1] : from, p), 0);
const UPS = [HILLWAY, CLIMB].map((way) => ({ way, step: way.findIndex((p) => onTop(...p)), along: way.reduce<number[]>((m, p, i) => [...m, i ? m[i - 1] + apart(way[i - 1], p) : 0], []) }));
/** From one level to the other on foot. Near the brow she goes straight there; from farther off she takes the shorter of the two paths up the hill, from where it is the least out of her way to where it is again. */
export function hike(from: XZ, to: XZ): XZ[] {
  if (apart(from, to) < 30) return route(from, to);
  const up = onTop(...to), [low, high] = up ? [from, to] : [to, from];
  const [{ way, i, j }] = UPS.map(({ way, step, along }) => { // 길 밖은 가팔라서 길보다 멀게 친다
    const best = (a: XZ, i0: number, i1: number) => { const off = (i: number) => apart(a, way[i]) * 1.4 + Math.abs(along[i] - along[step]); let k = i0; for (let i = i0; i <= i1; i++) if (off(i) < off(k)) k = i; return k; }, i = best(low, 0, step), j = best(high, step, way.length - 1);
    return { way, i, j, m: apart(low, way[i]) * 1.4 + along[j] - along[i] + apart(way[j], high) * 1.4 };
  }).sort((a, b) => a.m - b.m);
  const mid = way.slice(i, j + 1).filter((_, k, all) => k % 3 === 0 || k === all.length - 1); if (!up) mid.reverse();
  return [...route(from, mid[0]), ...mid.slice(1), ...route(mid[mid.length - 1], to)];
}

/** The robot's way at the café from where it is to `to`, round the tables and the chairs. Its place at the counter is nearer to the stall than Alice can walk, so it steps out and in. */
export function errand(from: XZ, to: XZ): XZ[] {
  if (apart(from, to) < 0.1) return [];
  const a = toGround(...from), b = toGround(...to);
  return [...(apart(a, from) > 0.01 ? [a] : []), ...route(a, b), ...(apart(b, to) > 0.01 ? [to] : [])];
}

/** Where the land goes under the sea, as a line: down the left side of the heights from their back, round the south of the island, and up the right side again. */
export const SHORELINE: XZ[] = (() => {
  const dry = (x: number, z: number) => heightAt(x, z) > SEA, edge = (at: (r: number) => XZ, lo: number): XZ => { while (lo < 240 && dry(...at(lo + 1))) lo++; let hi = lo + 1; for (let k = 0; k < 12; k++) { const r = (lo + hi) / 2; if (dry(...at(r))) lo = r; else hi = r; } return at(lo); };
  const round = Array.from({ length: 129 }, (_, i) => { const a = (i / 64 - 1) * 1.96; return edge((r) => [Math.sin(a) * r, SHORE.mid + Math.cos(a) * r], 60); }), side = (k: number, z0: number) => { const n = Math.ceil((z0 + 372) / 8); return Array.from({ length: n }, (_, i) => edge((r) => [k * r, z0 - ((i + 1) * (z0 + 370)) / n], 100)); };
  return [...side(-1, round[0][1]).reverse(), ...round, ...side(1, round[128][1])];
})();
