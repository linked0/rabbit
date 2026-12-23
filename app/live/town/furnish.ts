import type { V3 } from "./art";
import { tintOf } from "./houses";
import type { Put } from "./pieces";
import type { Place, Rect } from "./places";

// 건물 안의 벽과 가구. 거리의 집과 같은 부품 상자(pieces.ts)에서 꺼낸다. 방 가운데가 (0, 0), 안쪽 벽이 -z, 들어오는 문이 +z 다.
// 화면 · 글 · 로봇처럼 부품으로 없는 것은 rooms.tsx 가 그린다. 가구가 막는 자리는 맨 아래 STANDS 에 있다.

type More = Partial<Omit<Put, "p" | "at">> & { y?: number };
const put = (p: string, x: number, z: number, { y = 0, ...more }: More = {}): Put => ({ p, at: [x, y, z], ...more });
/** Pieces made around (0, 0), moved to (x, z) and turned by `r`. */
const moved = (list: Put[], x: number, z: number, r = 0) => list.map((q): Put => { const [a, y, b] = q.at ?? [0, 0, 0], c = Math.cos(r), s = Math.sin(r); return { ...q, at: [x + a * c + b * s, y, z + b * c - a * s], r: typeof q.r === "object" ? [q.r[0], q.r[1] + r, q.r[2]] : (q.r ?? 0) + r }; });
const LEFT = Math.PI / 2, RIGHT = -Math.PI / 2, BACK = Math.PI; // 왼쪽 벽 · 오른쪽 벽에 등을 대고 방을 보게, 그리고 뒤돌게

/* ── the walls ── */

/** Three walls of a room, timber showing: a low row with windows at the sides, and a plain row above. `glass` puts windows in the upper row too. */
export function walls(p: Place, [W, D, H]: V3, glass = false): Put[] {
  const o: Put[] = [], tint = tintOf({ wall: p.color, roof: p.roof, trim: p.trim }), low = Math.min(3.7, H * 0.52), high = H - low;
  const row = (width: number, y: number, h: number, r: number, spot: (a: number) => V3, cell: (i: number, n: number) => string) => {
    const n = Math.round(width / 2.4) | 1, w = width / n;
    for (let i = 0; i < n; i++) {
      const c = cell(i, n), s: V3 = [w / 2, h / 3.06, 1], at = spot(-width / 2 + (i + 0.5) * w); at[1] = y;
      if (c === "window") o.push({ p: "Wall_Plaster_Window_Wide_Round", at, r, s, tint }, { p: "Window_Wide_Round1", at, r, s, tint });
      else o.push({ p: `Wall_Plaster_Straight${c}`, at, r, s, tint });
    }
  };
  const top = (i: number, n: number) => (glass && i % 2 === 0 ? "window" : i === 0 ? "_L" : i === n - 1 ? "_R" : "");
  const back = (a: number): V3 => [a, 0, -D / 2 - 0.08];
  row(W, 0, low, 0, back, () => "_Base"); row(W, low, high, 0, back, top);
  for (const k of [-1, 1]) {
    const side = (a: number): V3 => [k * (W / 2 + 0.08), 0, a];
    row(D, 0, low, k < 0 ? LEFT : RIGHT, side, (i) => (i % 2 ? "window" : "_Base")); row(D, low, high, k < 0 ? LEFT : RIGHT, side, (i, n) => top(i, n));
    for (const z of [-D / 2, D / 2]) o.push({ p: "Corner_ExteriorWide_Wood", at: [k * W / 2, 0, z], s: [1.4, H / 3 + 0.03, 1.4] });
    const m = Math.ceil(D / 3); for (let i = 0; i < m; i++) o.push({ p: "Corner_ExteriorWide_Wood", at: [k * (W / 2 + 0.06), H + 0.14, -D / 2 + (i * D) / m], r: [Math.PI / 2, 0, 0], s: [2, D / m / 3, 1.2] });
  }
  const m = Math.ceil(W / 3); for (let i = 0; i < m; i++) o.push({ p: "Corner_ExteriorWide_Wood", at: [-W / 2 + ((i + 1) * W) / m, H + 0.14, -D / 2 - 0.06], r: [0, 0, Math.PI / 2], s: [1.2, W / m / 3, 1.8] });
  return o;
}

/* ── things made of a few pieces ── */

const BOOKS = ["#ffffff", "#ffd2d8", "#cfffd6", "#e2d4ff", "#ffe9b0", "#c9ecff"];
function bookcase(w: number, h: number, seed = 0): Put[] {
  const o: Put[] = [], rows = Math.floor(h / 1.02), n = Math.max(1, Math.floor((w - 0.4) / 0.98)), step = (w - 0.4) / n;
  for (const k of [-1, 1]) o.push(put("Corner_ExteriorWide_Wood", k * (w / 2 - 0.1), 0, { s: [0.8, h / 3, 1.7] }));
  for (let i = 0; i <= rows; i++) o.push(put("shelf_A_big", 0, -0.3, { y: 0.14 + (i * (h - 0.24)) / rows, s: [w / 2 - 0.1, 0.8, 1.2] }));
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const q = (i * 5 + j * 3 + seed) % 7, x = -w / 2 + 0.2 + (j + 0.5) * step, y = 0.23 + (i * (h - 0.24)) / rows;
    if (q === 3) o.push(put("cactus_small_B", x, 0.02, { y, s: 1.1 })); else if (q === 6) o.push(put("candle_triple", x - 0.05, 0.02, { y, s: 0.75 }));
    else o.push(put("book_set", x, 0.02, { y: y + 0.32, s: [step / 0.86, 1.28, 1.3], tint: { flat: BOOKS[(q + j) % BOOKS.length] } }));
  }
  return o;
}
const rug = (x: number, z: number, w: number, d: number, over: string, p = "rug_rectangle_A") => put(p, x, z, { s: [w / 3, 0.3, d / 2], over });
const bush = (x: number, z: number, s = 5.4) => put("potted", x, z, { s, lift: 1.3 });
/** A banner on a wall. `r` is the way it faces. */
const banner = (p: string, x: number, z: number, y: number, r = 0, s = 1) => moved([put(p, 0, -0.42 * s, { y, s })], x, z, r)[0];
const counters = (n: number, long: number, h = 1.25): Put[] => Array.from({ length: n }, (_, i) => put("kitchencounter_straight_A", -long / 2 + ((i + 0.5) * long) / n, 0, { s: [long / n / 2, h, 0.68] }));

/* ── every room ── */

/** Where the reading stands of the Library are. */
export const STAND_X = [-6.5, -3.9, -1.3, 1.3, 3.9, 6.5];
const STOPS_X = [-8, -4, 0, 4, 8]; // 정산실의 다섯 자리

export const FURNITURE: Record<string, () => Put[]> = {
  verex: () => [
    rug(0, 1.4, 13, 5.4, "#b9a8ee"),
    put("couch_pillows", -10.4, 2.6, { r: BACK, s: 1.35 }), put("table_low", -10.4, 0.2, { s: 0.95 }), put("coin_stack_small", -10.9, 0.2, { y: 0.48, s: 0.7 }), put("menu", -9.9, 0.2, { y: 0.48, r: BACK - 0.3, s: 0.6 }), put("lamp_standing", -13.4, 2.4, { s: 1.3 }),
    put("table_long", 9.4, 1.2, { r: LEFT, s: [0.8, 1.15, 1.08] }), put("goldchest", 13, -1.6, { r: RIGHT, s: 0.95 }), put("coin_stack_large", 13.2, 0.7, { s: 0.8 }), put("coin_stack_medium", 13, 2.2, { s: 0.8 }),
    ...[-3.6, 0.6].flatMap((z) => [banner("banner_patternA_blue", -14.4, z, 4.4, LEFT, 1.1), banner("banner_patternA_blue", 14.4, z, 4.4, RIGHT, 1.1)]),
    banner("banner_blue", -10.4, -6.9, 5.2, 0, 1.1), banner("banner_blue", 10.4, -6.9, 5.2, 0, 1.1), bush(-13.4, 5.2), bush(13.4, 5.2),
  ],
  office: () => [
    rug(-1.2, -1.1, 11, 6.4, "#86aee6"),
    ...[-3, 0.6].map((x) => put("table_long", x, -0.9, { r: LEFT, s: [1.28, 1.15, 0.9] })), put("candle_triple", -1.3, -1, { y: 1.15, s: 0.7 }), put("book_single", -4.3, -0.4, { y: 1.33, r: [LEFT, 0, 0.5], s: 1.1 }), put("book_single", 1.9, -1.5, { y: 1.33, r: [LEFT, 0, -0.6], s: 1.1, tint: { flat: "#9fd0ff" } }), put("bottle_A_labeled_green", 0.4, -0.5, { y: 1.15, s: 0.7 }),
    ...[-3.6, 0].map((z) => put("table_medium_long", 8, z, { r: LEFT, s: [0.95, 1.15, 0.72] })), put("lamp_table", 8.2, -4.7, { y: 1.15, s: 0.8 }), put("book_set", 8.3, 1.1, { y: 1.44, r: RIGHT, s: 1.1 }),
    put("cabinet_medium_decorated", -8.4, -5.7, { s: 1.45 }), ...moved(bookcase(2.8, 3.7), 6.6, -5.95), put("couch_pillows", -9.3, 1.2, { r: LEFT, s: 1.2 }), put("lamp_standing", -9.5, -1.6, { s: 1.3 }), put("cabinet_small_decorated", 9.7, 2.6, { r: RIGHT, s: 1.25 }),
    bush(-9.4, 4.4), bush(9.4, 4.8), banner("banner_blue", -8.4, -6.4, 3.6), banner("banner_blue", 6.6, -6.4, 3.9),
  ],
  map: () => [
    rug(0, -0.6, 9.6, 8.6, "#ef8371"),
    ...[-1.45, 1.45].flatMap((x) => [-1.45, 1.45].map((z) => put("table_medium", x, -0.6 + z, { s: [1.45, 1, 1.45] }))),
    banner("banner_red", -7.5, -5.9, 2.4, 0, 1.1), banner("banner_red", 7.5, -5.9, 2.4, 0, 1.1), put("cabinet_medium_decorated", -7.6, -5.2, { s: 1.35 }), put("cabinet_medium_decorated", 7.6, -5.2, { s: 1.35 }),
    put("bench", -8.6, 0, { r: LEFT, s: 1.5 }), put("bench", 8.6, 0, { r: RIGHT, s: 1.5 }), put("lamp_standing", 8.4, 3.2, { s: 1.3 }), bush(-8.5, 4.4), put("sword_shield_gold", 9.35, -2.6, { y: 4.6, r: RIGHT, s: 1.2 }), put("sword_shield_gold", -9.35, -2.6, { y: 4.6, r: LEFT, s: 1.2 }),
  ],
  docs: () => [
    rug(0, 0.5, 15.4, 3.6, "#e0705a"),
    ...[-7, -3.5, 0, 3.5, 7].flatMap((x, i) => moved(bookcase(3.4, 4.5, i * 2), x, -5.5)), ...moved(bookcase(3.4, 4.5, 1), -8.95, -1.4, LEFT), ...moved(bookcase(3.4, 4.5, 4), 8.95, -1.4, RIGHT),
    ...STAND_X.map((x) => put("table_small", x, -1.2, { s: [1.35, 1.2, 1] })),
    put("armchair", 7.8, 3, { r: RIGHT - 0.4, s: 1.25, lift: 1.1 }), put("lamp_standing", 8.6, 1.4, { s: 1.35 }), put("stool", -8.2, 1.9, { s: 1.5 }), put("book_set", -8.2, 1.9, { y: 1.06, s: 1.1 }), bush(-8.5, 4.6),
  ],
  // 규제연구소: 나라마다 서류철을 하나씩 올린 낮은 탁자 여섯, 양옆 벽의 법전 책장, 뒷벽의 큰 화면(rooms.tsx) 아래 서랍장 둘
  jlex: () => [
    rug(0, 0.5, 15.4, 3.6, "#7fae86"),
    ...STAND_X.map((x) => put("table_small", x, -1.2, { s: [1.35, 1.2, 1] })), ...moved(bookcase(3.4, 4.5, 3), -8.95, -1.4, LEFT), ...moved(bookcase(3.4, 4.5, 5), 8.95, -1.4, RIGHT),
    banner("banner_green", -7.5, -5.9, 2.4, 0, 1.1), banner("banner_green", 7.5, -5.9, 2.4, 0, 1.1), put("cabinet_medium_decorated", -7.6, -5.2, { s: 1.35 }), put("cabinet_medium_decorated", 7.6, -5.2, { s: 1.35 }),
    put("armchair", 7.8, 3, { r: RIGHT - 0.4, s: 1.25, lift: 1.1 }), put("lamp_standing", 8.6, 1.4, { s: 1.35 }), put("stool", -8.2, 1.9, { s: 1.5 }), put("book_set", -8.2, 1.9, { y: 1.06, s: 1.1 }), bush(-8.5, 4.6),
  ],
  store: () => [
    rug(0, -0.9, 7, 5.4, "#f3a08a"), put("plaque", 0, -1.4, { s: [1.15, 1, 1.15] }), put("barrel_large", 0, -1.4, { y: 0.2, s: [0.95, 0.52, 0.95] }),
    ...moved(counters(2, 4.4), 6.2, 0.6, RIGHT), put("coin_stack_small", 6.2, 2, { y: 1.25, s: 0.7 }), put("menu", 6.1, -0.8, { y: 1.25, r: RIGHT, s: 0.8 }), put("chest", 6.3, 0.9, { y: 1.25, r: RIGHT, s: 0.42 }),
    put("crate_carrots", -6.9, -4.7, { s: 0.92 }), put("crate_carrots", -4.9, -4.8, { r: 0.12, s: 0.86 }), put("crate_carrots", -6.5, -4.8, { y: 0.86, r: -0.2, s: 0.68 }), put("keg_decorated", -8, -1.2, { r: LEFT, s: 0.86 }), put("pumpkin_orange", -8.1, 1.1, { s: 1.1 }), put("pumpkin_yellow_small", -7.7, 1.9, { s: 1.1 }),
    put("shelf_B_large_decorated", 6.6, -5.9, { y: 2.6, s: 1.2 }), put("barrel_small_stack", 5.6, -5, { s: 1 }), bush(8, -4.9), bush(-8.2, 4.6),
  ],
  universe: () => [
    rug(-2.4, -1, 7, 5.6, "#6d86e0", "rug_oval_A"), put("plaque", -2.4, -1, { s: [1.35, 1.7, 1.35] }), rug(5.6, -1.4, 4, 4, "#e3c25c", "rug_oval_A"),
    ...moved(bookcase(3, 3.8, 3), 6.4, -5.5), put("cabinet_small_decorated", 3.6, -5.2, { s: 1.3 }), put("armchair", -7.7, 0.8, { r: LEFT - 0.3, s: 1.25 }), put("lamp_standing", -8.1, -1.1, { s: 1.35 }), put("table_low", -7.9, -4.6, { s: 1.05 }), put("book_set", -8.3, -4.6, { y: 0.8, s: 1.1 }), put("candle_triple", -7.4, -4.6, { y: 0.52, s: 0.9 }),
    banner("banner_patternA_blue", 8.9, 1.6, 2.8, RIGHT, 1.1), banner("banner_patternA_blue", -8.9, 2.8, 2.8, LEFT, 1.1), bush(8.1, 4.4), bush(8.1, -4.9),
  ],
  arcade: () => [
    rug(0, -1.3, 13, 3.4, "#e06a92"), rug(5.2, 1.6, 4.4, 3.4, "#6fb6e8", "rug_oval_A"),
    put("table_medium", 5.2, 1.6, { s: [0.95, 1.05, 0.8] }), put("bottle_A_labeled_green", 4.8, 1.5, { y: 1.05, s: 0.8 }), put("candle_triple", 5.6, 1.7, { y: 1.05, s: 0.8 }), put("stool", 3.6, 1.7, { s: 1.4 }), put("stool", 6.9, 1.5, { s: 1.4 }), put("stool", 5.3, 3.1, { s: 1.4 }),
    put("keg_decorated", 0, -5, { s: 0.92 }), put("couch_pillows", -8, 0.8, { r: LEFT, s: 1.2 }), put("target", 8.2, -5, { r: -0.5, s: 7 }), put("crates_stacked", -8, -5, { s: 0.8 }), put("coin_stack_medium", 4.6, -5, { s: 0.9 }),
    banner("banner_patternA_red", -6.9, -5.9, 3, 0, 1.1), banner("banner_patternA_red", 6.9, -5.9, 3, 0, 1.1), bush(8.1, 4.6),
  ],
  street: () => [
    rug(0, 0.5, 20, 2.8, "#ecc862"), ...STOPS_X.map((x) => put("barrel_large", x, -1.8, { s: [1.02, 0.58, 1.02] })),
    put("building_market_red", -8, -1.8, { y: 1.24, s: 0.72 }), put("coin_stack_medium", -4, -1.8, { y: 1.24, s: 0.95 }), put("trunk_medium_A", 0, -1.8, { y: 1.24, s: 1 }), put("menu", 4, -1.8, { y: 1.24, s: 0.95 }), put("goldchest", 8, -1.8, { y: 1.24, s: 0.62 }),
    ...[-6, -2, 2, 6].map((x) => put("Prop_WoodenFence_Single", x, -3.7, { s: [1.7, 1.3, 1.3] })), ...[-8.8, 8.8].map((x) => banner("banner_yellow", x, -5.9, 2.8, 0, 1.15)), bush(-10.1, -4.9), bush(10.1, -4.9), put("bench", 9.9, 2.6, { r: RIGHT, s: 1.4 }), put("lamp_standing", -9.9, 3.8, { s: 1.3 }),
  ],
  exchange: () => [
    rug(0, -1.6, 12, 6, "#7fcaa2"), ...[-3.4, 3.4].map((x) => put("plaque", x, -2.4, { s: [1.75, 0.9, 1.75] })),
    put("coin_stack_large", -7.2, -4.4, { s: 1.05 }), put("coin_stack_small", -5.9, -5, { s: 1 }), put("chest", 7.2, -4.7, { r: -0.3, s: 1.05 }), put("coin_stack_medium", 7.6, -2.8, { s: 0.9 }), put("barrel_small_stack", -8, -1.4, { r: LEFT, s: 1 }),
    put("bench", 8.2, 1, { r: RIGHT, s: 1.4 }), put("lamp_standing", -8.2, 1, { s: 1.3 }), ...[-7.1, 7.1].map((x) => banner("banner_green", x, -5.9, 2.9, 0, 1.1)), bush(8.1, 4.4), bush(-8.1, 4.8),
  ],
  jyse: () => [
    rug(0, -1.5, 15, 5, "#e58a9a"), ...[-4.8, 0, 4.8].map((x) => put("table_medium_long", x, -1.6, { s: [1.07, 1.15, 0.72] })),
    put("barrel_large", 6.4, 2.2, { s: [0.48, 0.58, 0.48] }), ...moved(bookcase(2.6, 3.6, 2), -7.8, -5.5), ...moved(bookcase(2.6, 3.6, 5), 7.8, -5.5),
    ...[-3.4, 0.6].flatMap((z, i) => [banner(i ? "banner_red" : "banner_green", -9.4, z, 3.4, LEFT, 1.05), banner(i ? "banner_red" : "banner_green", 9.4, z, 3.4, RIGHT, 1.05)]), put("coin_stack_medium", -8.4, 1.2, { s: 0.9 }), put("couch_pillows", 8.5, -1.4, { r: RIGHT, s: 1.1 }), bush(-8.6, 4.6), bush(8.6, 4.8),
  ],
  jkrw: () => [
    rug(-0.6, -1, 8, 5.4, "#eac766"), put("plaque", -0.6, -1.4, { s: [1.1, 1, 1.1] }),
    put("coin_stack_large", 4.3, -4.4, { s: 1.05 }), put("coin_stack_medium", 5.3, -3.6, { s: 1 }), put("coin_stack_small", 3.5, -3.4, { s: 1 }), put("goldchest", 7.5, -2.4, { r: RIGHT + 0.3, s: 1.05 }),
    ...moved(counters(2, 4), -7.6, 0.2, LEFT), put("coin_stack_small", -7.6, -0.8, { y: 1.25, s: 0.75 }), put("lamp_table", -7.6, 1.6, { y: 1.25, s: 0.8 }), banner("banner_yellow", -8, -5.9, 3.2, 0, 1), bush(8, 1.6), bush(8.1, 4.6), bush(-8.1, 4.8), put("chest", -6.3, -4.9, { s: 1 }),
  ],
  // 거래소 거리 남쪽의 세 회사 (rooms.tsx 의 BrokerDesk · Vault · IssueDesk)
  jbroker: () => [
    rug(0, -1.6, 12, 5, "#8fb3e8"), ...moved(counters(3, 7.2), 0, -1.6), put("coin_stack_small", -2.9, -1.6, { y: 1.25, s: 0.7 }), put("book_set", 2.9, -1.5, { y: 1.25, s: 0.9 }),
    put("cabinet_small_decorated", -7.6, -5.3, { s: 1.3 }), put("cabinet_small_decorated", 7.6, -5.3, { s: 1.3 }), put("bench", 8.2, 1.2, { r: RIGHT, s: 1.4 }), put("lamp_standing", -8.2, 1.4, { s: 1.3 }),
    banner("banner_blue", -8.2, -5.9, 3.4, 0, 1), banner("banner_blue", 8.2, -5.9, 3.4, 0, 1), bush(8.1, 4.4), bush(-8.1, 4.8),
  ],
  jcustody: () => [
    rug(0, -0.6, 9, 5, "#9aa7c9"), put("plaque", 0, -0.9, { s: [1.1, 1, 1.1] }),
    put("chest", -7.3, -4.7, { s: 1.05 }), put("chest", -5.8, -5.1, { r: 0.2, s: 0.9 }), put("trunk_medium_A", 7.7, -4.6, { s: 1.1 }), put("chest", 7.8, -2.7, { r: RIGHT, s: 0.95 }),
    ...moved(bookcase(2.6, 3.6, 4), -8.6, 0.8, LEFT), put("lamp_standing", 8.2, 1.2, { s: 1.3 }), bush(8.1, 4.6), bush(-8.1, 4.8),
  ],
  jbacked: () => [
    rug(0, -1.4, 11, 5, "#f3c07a"), ...moved(counters(2, 4.8), 0, -1.8), put("coin_stack_medium", -1.5, -1.8, { y: 1.25, s: 0.7 }), put("lamp_table", 1.7, -1.8, { y: 1.25, s: 0.8 }),
    put("coin_stack_large", -7.6, -4.4, { s: 1.05 }), put("coin_stack_small", -6.3, -5, { s: 1 }), put("chest", 7.6, -4.6, { r: -0.3, s: 1.05 }), put("coin_stack_medium", 7.8, -2.8, { s: 0.9 }),
    put("bench", -8.2, 1, { r: LEFT, s: 1.4 }), put("lamp_standing", 8.2, 1.4, { s: 1.3 }), banner("banner_yellow", -8.2, -5.9, 3.4, 0, 1), banner("banner_yellow", 8.2, -5.9, 3.4, 0, 1), bush(8.1, 4.6), bush(-8.1, 4.8),
  ],
  agent: () => [
    rug(1.2, -1.2, 9, 5, "#d99a4e"), ...[-0.35, 2.75].map((x) => put("table_long", x, -2, { r: LEFT, s: [0.92, 1.15, 0.77] })),
    put("crate_long_A", 2.9, -2, { y: 1.15, r: 0.3, s: 2.6 }), put("bottle_A_labeled_green", -1.4, -2.3, { y: 1.15, s: 0.75 }), put("candle_triple", 3.9, -2.3, { y: 1.15, s: 0.8 }), put("book_single", 1.3, -1.7, { y: 1.33, r: [LEFT, 0, 0.4], s: 1.1 }),
    put("resource_lumber", -8, -1.4, { r: LEFT, s: 3.4 }), put("crates_stacked", -7.4, -4.6, { s: 0.98 }), put("barrel_large", -5.3, -5, { s: 0.72 }), put("wheelbarrow", 7.8, 2.4, { r: -0.6, s: 5 }), put("Prop_Crate", 7.6, -4.9, { r: 0.2, s: 1.25 }), put("Prop_Crate", 7.7, -4.9, { y: 1.33, r: -0.2, s: 0.9 }), put("target", 5.6, -5.2, { s: 6 }),
    put("keyring_hanging", -8.85, 1.8, { y: 4.4, r: LEFT, s: 1.3 }), put("shelf_B_large_decorated", 8.95, -1.4, { y: 3.8, r: RIGHT, s: 1.25 }), put("stool", 0.4, -3.5, { s: 1.4 }), bush(-8.1, 4.8),
  ],
  wallet: () => [
    rug(0.6, -0.2, 9.6, 5, "#e08a62"), ...moved(counters(3, 5), 0.8, -1.2), put("lamp_table", -1.1, -1.3, { y: 1.25, s: 0.75 }),
    put("trunk_medium_A", 7.9, -1.2, { r: RIGHT, s: 1.35 }), put("trunk_medium_A", 7.9, 0.4, { r: RIGHT + 0.2, s: 1.1 }), put("trunk_medium_A", 7.95, -1.1, { y: 0.98, r: RIGHT - 0.2, s: 0.95 }), put("keyring_hanging", 7.6, -5.75, { y: 4.7, s: 1.6 }), put("chest", 8, -4.4, { r: RIGHT + 0.5, s: 0.95 }),
    put("cabinet_medium_decorated", -7.4, -5.2, { s: 1.35 }), put("armchair", -7.7, 0.2, { r: LEFT - 0.3, s: 1.25 }), put("lamp_standing", -8.1, -2, { s: 1.35 }), bush(-8.1, 4.8), bush(8.1, 4.4),
  ],
  chains: () => [
    ...[-3.2, 3.2].map((x) => put("bench", x, -1.6, { r: LEFT, s: [1.6, 1.25, 1.35] })), ...[-3.2, 3.2].map((x) => put("post_lantern", x, -4.9, { s: 1.15 })),
    put("trunk_medium_A", -9.3, -0.6, { r: LEFT, s: 1.2 }), put("trunk_medium_A", -9.3, 0.9, { r: LEFT + 0.3, s: 0.95 }), put("box_stacked", 9.2, -4.6, { s: 0.62 }), put("barrel_large", 9.5, -1.4, { s: 0.75 }), put("cabinet_small_decorated", -9.4, -4.8, { r: 0.3, s: 1.2 }), bush(9.5, 4.4), bush(-9.5, 4.8),
  ],
  defi: () => [
    rug(0, 0.2, 9, 5, "#9ccf78", "rug_oval_A"), put("barrel_large", 0, -1.9, { s: [1.72, 0.42, 1.72] }), put("mushrooms", 0.9, -1.1, { y: 0.8, s: 0.9 }), put("violets", -0.9, -1.2, { y: 0.8, s: 1.1 }),
    ...[-6.7, 6.7].flatMap((x, k) => [-4.2, -2.75, -1.3, 0.15].flatMap((z, i) => [put("Prop_Crate", x, z, { r: (i % 2) * 0.06, s: [1.35, 1, 1.28] }), put(["flower1", "bushflower", "flowers", "flower2"][(i + k * 2) % 4], x, z, { y: 0.96, r: i, s: 0.78 })])),
    put("wheelbarrow", 7.4, 3.4, { r: -0.5, s: 4.6 }), put("fern", -8, 3, { s: 0.3 }), put("pumpkin_orange", 4.4, -4.9, { s: 1.3 }), put("pumpkin_yellow_small", 3.5, -5, { s: 1.3 }), put("sack", -4.2, -5, { s: 9 }), put("toadstool", -5, -4.6, { s: 1.3 }), bush(-8.1, 4.9), put("bushflower", 0, -5.1, { s: 0.8 }),
  ],
  trader: () => [
    rug(0.6, -1.4, 9.6, 6, "#b98fce"), ...[-0.9, 2.1].map((x) => put("table_long", x, -1.6, { r: LEFT, s: [0.86, 1.15, 0.75] })), put("coin_stack_small", 3.1, -1.3, { y: 1.15, s: 0.65 }), put("book_single", -1.9, -1.3, { y: 1.33, r: [LEFT, 0, 0.3], s: 1.1 }),
    ...moved(bookcase(2.8, 3.8, 2), -7.4, -5.5), put("goldchest", 7.4, -4.6, { r: -0.3, s: 1.05 }), put("coin_stack_medium", 5.7, -5, { s: 0.95 }), put("couch_pillows", -8, 0.4, { r: LEFT, s: 1.2 }), put("lamp_standing", -8.2, -2.4, { s: 1.35 }), put("cabinet_medium_decorated", 8.3, -0.6, { r: RIGHT, s: 1.3 }), put("sword_shield_gold", 8.85, -0.6, { y: 4.4, r: RIGHT, s: 1.2 }), bush(8.1, 4.6), bush(-8.1, 4.8),
  ],
};

/** Where that furniture stands on the floor, so nobody walks through it. The things in the middle of a room are in its own `blocks` (rooms.tsx). */
export const STANDS: Record<string, Rect[]> = {
  verex: [[-12.3, 1.6, -8.5, 3.5], [-11.4, -0.4, -9.4, 0.8], [-14, 1.9, -12.9, 2.9], [12.5, -2.3, 13.8, -0.8], [12.7, 0.1, 13.7, 1.3], [12.7, 1.9, 13.3, 2.5], [-13.8, 4.8, -13, 5.6], [13, 4.8, 13.8, 5.6]],
  office: [[-9.7, -6.3, -7, -5.1], [5.3, -6.1, 5.3, -5.8], [-10.1, -0.5, -8.4, 2.9], [-10.1, -2.2, -8.9, -1.1], [9, 2, 10.2, 3.1], [-9.8, 4, -9, 4.8], [9, 4.4, 9.8, 5.2]],
  map: [[-8.8, -5.8, -6.3, -4.6], [6.4, -5.8, 8.9, -4.6], [-9.1, -1.4, -8.1, 1.4], [8.1, -1.4, 9.1, 1.4], [7.9, 2.7, 9, 3.8], [-8.9, 4, -8.1, 4.8]],
  docs: [[6.5, 0.8, 9.2, 4.3], [-8.7, 1.4, -7.7, 2.4], [-8.9, 4.2, -8.1, 5]],
  jlex: [[-8.8, -5.8, -6.3, -4.6], [6.4, -5.8, 8.9, -4.6], [6.5, 0.8, 9.2, 4.3], [-8.7, 1.4, -7.7, 2.4], [-8.9, 4.2, -8.1, 5]],
  store: [[-5.8, -5.7, -4, -3.9], [-8.7, -2.6, -7.2, 0.3], [-8.6, 0.7, -7.6, 1.6], [-7.9, 1.7, -7.5, 2.1], [4.8, -5.4, 6.4, -4.6], [7.6, -5.3, 8.4, -4.5], [-8.6, 4.2, -7.8, 5]],
  universe: [[5, -5.7, 5, -5.3], [5.1, -5.7, 8.5, -4.5], [3, -5.8, 4.2, -4.5], [-8.8, -1.7, -6.5, 2.1], [-9.1, -5.3, -6.7, -3.9], [7.7, 4, 8.5, 4.8]],
  arcade: [[3.2, 1.3, 4, 2.1], [6.5, 1.1, 7.3, 1.9], [4.9, 2.7, 5.7, 3.5], [-1.6, -5.8, 1.5, -4.2], [-8.8, -0.9, -7.1, 2.5], [-8.8, -5.8, -7.3, -4.2], [4.3, -5.4, 5, -4.6], [7.7, 4.2, 8.5, 5]],
  street: [[-7.7, -3.7, -4.3, -3.7], [-3.7, -3.7, -0.3, -3.7], [0.3, -3.7, 3.7, -3.7], [4.3, -3.7, 7.7, -3.7], [-10.5, -5.3, -9.7, -4.5], [9.7, -5.3, 10.5, -4.5], [9.5, 1.3, 10.3, 3.9], [-10.5, 3.2, -9.4, 4.4]],
  exchange: [[-7.9, -5.2, -6.5, -3.6], [-6.3, -5.4, -5.5, -4.7], [6.2, -5.6, 8.2, -3.8], [7.3, -3.2, 8, -2.4], [-8.4, -2.2, -7.6, -0.6], [7.8, -0.3, 8.6, 2.3], [-8.7, 0.4, -7.6, 1.5], [7.7, 4, 8.5, 4.8], [-8.5, 4.4, -7.7, 5.2]],
  jyse: [[-6.6, -5.7, -6.6, -5.3], [-8.9, -5.7, -6.7, -5.3], [6.6, -5.7, 6.6, -5.3], [6.7, -5.7, 8.9, -5.3], [-8.7, 0.8, -8, 1.6], [7.7, -2.9, 9.2, 0.2], [-9, 4.2, -8.2, 5], [8.2, 4.4, 9, 5.2]],
  jkrw: [[4.9, -4, 5.7, -3.2], [3.1, -3.8, 3.9, -3.1], [6.7, -3.5, 8.6, -1.4], [-8.2, 0.3, -7, 2.1], [-8.2, -1.7, -7, 0.1], [7.6, 1.2, 8.4, 2], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2], [-7, -5.5, -5.6, -4.3]],
  jbroker: [[-8.3, -5.9, -6.9, -4.7], [6.9, -5.9, 8.3, -4.7], [7.6, -0.1, 8.8, 2.5], [-8.6, 1, -7.8, 1.8], [7.7, 4, 8.5, 4.8], [-8.5, 4.4, -7.7, 5.2]],
  jcustody: [[-8, -5.4, -6.6, -4], [-6.5, -5.8, -5.1, -4.4], [7, -5.3, 8.4, -3.9], [7.2, -3.4, 8.4, -2], [-9, -0.6, -8.1, 2.2], [-8.6, 0.8, -7.8, 1.6], [7.8, 0.8, 8.6, 1.6], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2]],
  jbacked: [[-8.3, -5.1, -6.9, -3.7], [-6.8, -5.5, -5.8, -4.5], [6.8, -5.4, 8.4, -3.8], [7.3, -3.3, 8.3, -2.3], [-8.8, -0.3, -7.6, 2.3], [7.8, 1, 8.6, 1.8], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2]],
  agent: [[-8.4, -2.5, -7.5, -0.3], [-8.4, -5.6, -6.5, -3.6], [-5.8, -5.5, -4.8, -4.5], [6.6, 1.3, 8.8, 3.8], [6.9, -5.6, 8.3, -4.2], [5, -5.7, 6.2, -5.1], [0, -3.9, 0.8, -3.1], [-8.5, 4.4, -7.7, 5.2]],
  wallet: [[7.4, -1.7, 8.4, -0.7], [7.4, -0.1, 8.4, 0.9], [7.1, -5.3, 8.9, -3.4], [-8.7, -5.8, -6.1, -4.6], [-8.8, -1.1, -6.5, 1.5], [-8.7, -2.6, -7.5, -1.4], [-8.5, 4.4, -7.7, 5.2], [7.7, 4, 8.5, 4.8]],
  chains: [[-3.5, -5.1, -2.9, -3.4], [2.9, -5.1, 3.5, -3.4], [-9.7, -1.1, -8.9, -0.1], [-9.7, 0.4, -8.9, 1.4], [8.2, -5.6, 10.2, -3.5], [8.9, -2, 10.1, -0.8], [-10.1, -5.5, -8.7, -4], [9.1, 4, 9.9, 4.8], [-9.9, 4.4, -9.1, 5.2]],
  defi: [[6.4, 2.4, 8.2, 4.7], [-9.2, 1.9, -6.7, 4.2], [3.9, -5.5, 5, -4.4], [3.2, -5.3, 3.8, -4.7], [-5.4, -5.7, -3.9, -4.3], [-8.5, 4.5, -7.7, 5.3], [-0.6, -5.8, 0.7, -4.4]],
  trader: [[-6.1, -5.7, -6.1, -5.3], [-8.6, -5.7, -6.2, -5.3], [6.4, -5.7, 8.5, -3.8], [5.4, -5.4, 6.1, -4.6], [-8.8, -1.3, -7.1, 2.1], [-8.8, -3, -7.6, -1.8], [7.8, -1.8, 8.9, 0.7], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2]],
};
