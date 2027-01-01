import type { V3 } from "./art";
import { archOf, tintOf } from "./houses";
import type { Put } from "./pieces";
import type { Place, Rect } from "./places";

// 건물 안의 벽과 가구. 광장의 집과 같은 부품 상자(pieces.ts)에서 꺼낸다. 방 가운데가 (0, 0), 안쪽 벽이 -z, 들어오는 문이 +z 다.
// 화면 · 글 · 로봇처럼 부품으로 없는 것은 rooms.tsx 가 그린다. 가구가 막는 자리는 맨 아래 STANDS 에 있다.

type More = Partial<Omit<Put, "p" | "at">> & { y?: number };
const put = (p: string, x: number, z: number, { y = 0, ...more }: More = {}): Put => ({ p, at: [x, y, z], ...more });
/** Pieces made around (0, 0), moved to (x, z) and turned by `r`. */
const moved = (list: Put[], x: number, z: number, r = 0) => list.map((q): Put => { const [a, y, b] = q.at ?? [0, 0, 0], c = Math.cos(r), s = Math.sin(r); return { ...q, at: [x + a * c + b * s, y, z + b * c - a * s], r: typeof q.r === "object" ? [q.r[0], q.r[1] + r, q.r[2]] : (q.r ?? 0) + r }; });
const LEFT = Math.PI / 2, RIGHT = -Math.PI / 2, BACK = Math.PI; // 왼쪽 벽 · 오른쪽 벽에 등을 대고 방을 보게, 그리고 뒤돌게

/* ── the walls ── */

/** Three walls of a room, timber showing. There are windows all along the upper row and at the sides below: every shop is glass now (jay, 2026-12-30: "I want all the
 *  store should be transparent like DeFi store"), and the light comes in inside too. */
export function walls(p: Place, [W, D, H]: V3): Put[] {
  const o: Put[] = [], tint = tintOf({ wall: p.color, roof: p.roof, trim: p.trim }), low = Math.min(3.7, H * 0.52), high = H - low;
  const row = (width: number, y: number, h: number, r: number, spot: (a: number) => V3, cell: (i: number, n: number) => string) => {
    const n = Math.round(width / 2.4) | 1, w = width / n;
    for (let i = 0; i < n; i++) {
      const c = cell(i, n), s: V3 = [w / 2, h / 3.06, 1], at = spot(-width / 2 + (i + 0.5) * w); at[1] = y;
      if (c === "window") o.push({ p: "Wall_Plaster_Window_Wide_Round", at, r, s, tint }, { p: "Window_Wide_Round1", at, r, s, tint });
      else o.push({ p: `Wall_Plaster_Straight${c}`, at, r, s, tint });
    }
  };
  const top = (i: number, n: number) => (i % 2 === 0 ? "window" : i === 0 ? "_L" : i === n - 1 ? "_R" : "");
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

/** The middles of the Town Hall's four desks, from left to right. */
export const LAW_X = -15, PAY_X = -5.4, BANK_X = 5.4, MAP_X = 15;
/** Where the six reading tables of the law are: two rows of three. */
export const LAW_AT = [-3, 0.8].flatMap((z) => [-2.8, 0, 2.8].map((x): [number, number] => [LAW_X + x, z]));
/** The five stops of the settlement desk. */
export const STOPS_X = [-3.6, -1.8, 0, 1.8, 3.6].map((x) => PAY_X + x);
/** The middles of the two counters of Wallet & Bridge, and the two banks its bridge joins. */
export const BRIDGE_X = -6.8, WALLET_X = 6.8, SHORES = [BRIDGE_X - 3.2, BRIDGE_X + 3.2], SPAN = { z: -1.6, y: 1.25, high: 1.1 };

export const FURNITURE: Record<string, () => Put[]> = {
  verex: () => [
    rug(0, 1.4, 13, 5.4, "#b9a8ee"),
    put("couch_pillows", -10.4, 2.6, { r: BACK, s: 1.35 }), put("table_low", -10.4, 0.2, { s: 0.95 }), put("coin_stack_small", -10.9, 0.2, { y: 0.48, s: 0.7 }), put("menu", -9.9, 0.2, { y: 0.48, r: BACK - 0.3, s: 0.6 }), put("lamp_standing", -13.4, 2.4, { s: 1.3 }),
    put("table_long", 9.4, 1.2, { r: LEFT, s: [0.8, 1.15, 1.08] }), put("goldchest", 13, -1.6, { r: RIGHT, s: 0.95 }), put("coin_stack_large", 13.2, 0.7, { s: 0.8 }), put("coin_stack_medium", 13, 2.2, { s: 0.8 }),
    ...[-3.6, 0.6].flatMap((z) => [banner("banner_patternA_blue", -14.4, z, 4.4, LEFT, 1.1), banner("banner_patternA_blue", 14.4, z, 4.4, RIGHT, 1.1)]),
    banner("banner_blue", -10.4, -6.9, 5.2, 0, 1.1), banner("banner_blue", 10.4, -6.9, 5.2, 0, 1.1), bush(-13.4, 5.2), bush(13.4, 5.2),
  ],
  // 타운 홀: 왼쪽부터 나라마다 서류철을 하나씩 올린 탁자 여섯과 법전 책장(법률), 물건 다섯을 올린 통 다섯(정산), 저울과 금고(은행), 작은 해와 행성이 도는 받침과 망원경(시장 지도). 큰 화면 넷과 시계는 rooms.tsx
  townhall: () => [
    rug(LAW_X, -0.2, 9, 7.4, "#7fae86"), ...LAW_AT.map(([x, z]) => put("table_small", x, z, { s: [1.3, 1.1, 1] })), ...moved(bookcase(3.4, 4.5, 3), -19.95, -2, LEFT), bush(-19.5, 4.7), put("stool", -19.4, 1.6, { s: 1.4 }), put("book_set", -19.4, 1.6, { y: 1, s: 1.1 }),
    rug(PAY_X, -0.5, 9, 3.6, "#ecc862"), ...STOPS_X.map((x) => put("barrel_large", x, -1.8, { s: [0.68, 0.52, 0.68] })),
    put("building_market_red", STOPS_X[0], -1.8, { y: 1.1, s: 0.46 }), put("coin_stack_medium", STOPS_X[1], -1.8, { y: 1.1, s: 0.66 }), put("trunk_medium_A", STOPS_X[2], -1.8, { y: 1.1, s: 0.68 }), put("menu", STOPS_X[3], -1.8, { y: 1.1, s: 0.66 }), put("goldchest", STOPS_X[4], -1.8, { y: 1.1, s: 0.42 }),
    bush(0, -5), ...[-1, 1].map((k) => put("post_lantern", k * 0.95, -5.2, { s: 0.9 })),
    rug(BANK_X - 0.6, -1, 7.6, 5, "#eac766"), put("plaque", BANK_X - 0.8, -1.4, { s: [0.95, 0.9, 0.95] }), put("goldchest", BANK_X + 3.6, -3.4, { r: -0.4, s: 0.95 }), put("coin_stack_medium", BANK_X + 2.4, -3.2, { s: 0.85 }), put("coin_stack_small", BANK_X + 3.4, -1.8, { s: 0.85 }),
    rug(MAP_X - 1.2, -1, 6.8, 5.4, "#6d86e0", "rug_oval_A"), put("plaque", MAP_X - 1.2, -1.2, { s: [1.35, 1.7, 1.35] }), rug(MAP_X + 3.7, -1, 3.4, 4, "#e3c25c", "rug_oval_A"), put("cabinet_small_decorated", 19.4, -5, { s: 1.3 }), put("armchair", 19, 2.6, { r: RIGHT - 0.3, s: 1.2 }), put("lamp_standing", 19.6, 0.9, { s: 1.3 }),
    ...[-20.4, 20.4].map((x) => banner("banner_green", x, x < 0 ? 1.6 : 0.4, 3, x < 0 ? LEFT : RIGHT, 1.1)), bush(19.5, 4.7),
  ],
  store: () => [
    rug(0, -0.9, 7, 5.4, "#f3a08a"), put("plaque", 0, -1.4, { s: [1.15, 1, 1.15] }), put("barrel_large", 0, -1.4, { y: 0.2, s: [0.95, 0.52, 0.95] }),
    ...moved(counters(2, 4.4), 6.2, 0.6, RIGHT), put("coin_stack_small", 6.2, 2, { y: 1.25, s: 0.7 }), put("menu", 6.1, -0.8, { y: 1.25, r: RIGHT, s: 0.8 }), put("chest", 6.3, 0.9, { y: 1.25, r: RIGHT, s: 0.42 }),
    put("crate_carrots", -6.9, -4.7, { s: 0.92 }), put("crate_carrots", -4.9, -4.8, { r: 0.12, s: 0.86 }), put("crate_carrots", -6.5, -4.8, { y: 0.86, r: -0.2, s: 0.68 }), put("keg_decorated", -8, -1.2, { r: LEFT, s: 0.86 }), put("pumpkin_orange", -8.1, 1.1, { s: 1.1 }), put("pumpkin_yellow_small", -7.7, 1.9, { s: 1.1 }),
    put("shelf_B_large_decorated", 6.6, -5.9, { y: 2.6, s: 1.2 }), put("barrel_small_stack", 5.6, -5, { s: 1 }), bush(8, -4.9), bush(-8.2, 4.6),
  ],
  // 거래소: 왼쪽은 붉은 깔개의 주식 창구, 오른쪽은 푸른 깔개의 코인 창구. 두 창구의 한가운데(x)는 rooms.tsx 의 STOCK_X 와 COIN_X
  exchange: () => [
    rug(-6.8, -1.5, 11, 5, "#e58a9a"), rug(6.8, -1.6, 11, 5.4, "#7fcaa2"),
    ...[-9.4, -4.2].map((x) => put("table_medium_long", x, -1.6, { s: [1.07, 1.15, 0.72] })), put("barrel_large", -11.8, 2.2, { s: [0.48, 0.58, 0.48] }), ...[3.8, 9.8].map((x) => put("plaque", x, -2.4, { s: [1.6, 0.9, 1.6] })),
    banner("banner_yellow", 0, -5.9, 3, 0, 1.15), bush(0, -4.8), put("bench", 0, -2.6, { s: 1.3 }), put("coin_stack_large", 12.6, -4.6, { s: 1.05 }), put("chest", 12.5, -0.6, { r: RIGHT, s: 1 }), put("coin_stack_medium", 12.6, 1.2, { s: 0.9 }),
    ...[-3.4, 0.6].flatMap((z) => [banner("banner_red", -13.4, z, 3.4, LEFT, 1.05), banner("banner_green", 13.4, z, 3.4, RIGHT, 1.05)]), bush(-12.6, -4.8), bush(-12.6, 4.8), bush(12.6, 4.8),
  ],
  // 증권사, 수탁기관, 토큰 발행사 (rooms.tsx 의 BrokerDesk · Vault · IssueDesk)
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
    // 왼쪽은 트레이딩 에이전트의 책상
    rug(-6.8, -1.4, 9.6, 6, "#b98fce"), ...[-8.3, -5.3].map((x) => put("table_long", x, -1.6, { r: LEFT, s: [0.86, 1.15, 0.75] })), put("coin_stack_small", -4.3, -1.3, { y: 1.15, s: 0.65 }), put("book_single", -9.3, -1.3, { y: 1.33, r: [LEFT, 0, 0.3], s: 1.1 }),
    put("goldchest", -12.3, -4.5, { r: 0.3, s: 1.05 }), put("coin_stack_medium", -10.7, -5, { s: 0.95 }), put("lamp_standing", -12.7, -2.4, { s: 1.35 }), put("couch_pillows", -12.5, 0.4, { r: LEFT, s: 1.2 }), put("cabinet_medium_decorated", -12.8, 3.6, { r: LEFT, s: 1.3 }), put("sword_shield_gold", -13.35, 0.4, { y: 4.4, r: LEFT, s: 1.2 }),
    // 가운데
    ...moved(bookcase(2.8, 3.8, 2), 0, -5.5), put("bench", 0, -2.6, { s: 1.3 }),
    // 오른쪽은 쇼핑 에이전트를 만드는 작업대
    rug(6.8, -1.2, 9, 5, "#d99a4e"), ...[5.25, 8.35].map((x) => put("table_long", x, -2, { r: LEFT, s: [0.92, 1.15, 0.77] })),
    put("crate_long_A", 8.5, -2, { y: 1.15, r: 0.3, s: 2.6 }), put("bottle_A_labeled_green", 4.2, -2.3, { y: 1.15, s: 0.75 }), put("candle_triple", 9.5, -2.3, { y: 1.15, s: 0.8 }), put("book_single", 6.9, -1.7, { y: 1.33, r: [LEFT, 0, 0.4], s: 1.1 }), put("stool", 6, -3.5, { s: 1.4 }),
    put("crates_stacked", 12.4, -4.8, { s: 0.98 }), put("barrel_large", 2.8, -5.1, { s: 0.72 }), put("resource_lumber", 12.6, -2.4, { r: LEFT, s: 3.4 }), put("wheelbarrow", 12, 3.6, { r: -0.6, s: 5 }), put("keyring_hanging", 13.35, 2.6, { y: 4.4, r: RIGHT, s: 1.3 }), put("shelf_B_large_decorated", 13.45, -1.4, { y: 3.8, r: RIGHT, s: 1.25 }),
  ],
  // 지갑과 브릿지: 왼쪽은 두 체인을 잇는 나무다리, 오른쪽은 지갑 진열대와 금고
  wallet: () => [
    rug(BRIDGE_X, -1.2, 11, 5.4, "#8fb3e8"), ...SHORES.map((x) => put("plaque", x, SPAN.z, { s: [1.25, 2.6, 1.15] })), ...archOf(SHORES[0] + 0.9, SHORES[1] - 0.9, SPAN.y - 0.35, SPAN.high, SPAN.z, 1.3),
    put("barrel_small_stack", -12.4, -5, { s: 1 }), put("crates_stacked", -12.3, 3.4, { s: 0.9 }), put("post_lantern", -12.6, -1.6, { s: 1.1 }), ...moved(bookcase(2.4, 3.6, 4), 0, -5.5), put("bench", 0, -2.6, { s: 1.3 }),
    rug(WALLET_X, -0.2, 9.6, 5, "#e08a62"), ...moved(counters(3, 5), WALLET_X + 0.2, -1.2), put("lamp_table", WALLET_X - 1.7, -1.3, { y: 1.25, s: 0.75 }),
    put("trunk_medium_A", 12.4, -0.8, { r: RIGHT, s: 1.3 }), put("trunk_medium_A", 12.4, -0.7, { y: 0.96, r: RIGHT - 0.2, s: 0.95 }), put("armchair", 12.2, 2.4, { r: RIGHT - 0.3, s: 1.2 }), bush(12.6, 4.9), bush(-12.7, 5),
  ],
  chains: () => [
    rug(0, 0.6, 18, 2.6, "#8fb3e8"), ...[-3.2, 3.2].map((x) => put("bench", x, -1.6, { r: LEFT, s: [1.6, 1.25, 1.35] })), ...[-3.2, 3.2].map((x) => put("post_lantern", x, -4.9, { s: 1.15 })),
    put("lamp_standing", -9.3, -0.6, { s: 1.3 }), put("stool", -9.3, 0.9, { s: 1.4 }), ...moved(bookcase(2, 3.6, 3), 9.2, -5.5), put("armchair", 9.3, -1.4, { r: RIGHT, s: 1.2 }), put("cabinet_small_decorated", -9.4, -4.8, { r: 0.3, s: 1.2 }), bush(9.5, 4.4), bush(-9.5, 4.8),
  ],
  defi: () => [
    rug(0, 0.2, 9, 5, "#9ccf78", "rug_oval_A"), put("barrel_large", 0, -1.9, { s: [1.72, 0.42, 1.72] }), put("mushrooms", 0.9, -1.1, { y: 0.8, s: 0.9 }), put("violets", -0.9, -1.2, { y: 0.8, s: 1.1 }),
    ...[-6.7, 6.7].flatMap((x, k) => [-4.2, -2.75, -1.3, 0.15].flatMap((z, i) => [put("Prop_Crate", x, z, { r: (i % 2) * 0.06, s: [1.35, 1, 1.28] }), put(["flower1", "bushflower", "flowers", "flower2"][(i + k * 2) % 4], x, z, { y: 0.96, r: i, s: 0.78 })])),
    put("wheelbarrow", 7.4, 3.4, { r: -0.5, s: 4.6 }), put("fern", -8, 3, { s: 0.3 }), put("pumpkin_orange", 4.4, -4.9, { s: 1.3 }), put("pumpkin_yellow_small", 3.5, -5, { s: 1.3 }), put("sack", -4.2, -5, { s: 9 }), put("toadstool", -5, -4.6, { s: 1.3 }), bush(-8.1, 4.9), put("bushflower", 0, -5.1, { s: 0.8 }),
  ],
};

/** Where that furniture stands on the floor, so nobody walks through it. The things in the middle of a room are in its own `blocks` (rooms.tsx). */
export const STANDS: Record<string, Rect[]> = {
  verex: [[-12.3, 1.6, -8.5, 3.5], [-11.4, -0.4, -9.4, 0.8], [-14, 1.9, -12.9, 2.9], [12.5, -2.3, 13.8, -0.8], [12.7, 0.1, 13.7, 1.3], [12.7, 1.9, 13.3, 2.5], [-13.8, 4.8, -13, 5.6], [13, 4.8, 13.8, 5.6]],
  townhall: [[-20.5, -3.9, -19, -0.1], [-19.9, 1.1, -18.9, 2.1], [-19.9, 4.3, -19.1, 5.1], [-1.5, -5.7, 1.5, -4.6], [BANK_X + 1.9, -3.9, BANK_X + 4.6, -2.6], [BANK_X + 3, -2.2, BANK_X + 3.8, -1.4], [18.8, -5.7, 20, -4.4], [18, 1.5, 20, 3.7], [19.1, 0.4, 20.1, 1.4], [19.1, 4.3, 19.9, 5.1]],
  wallet: [[-13.2, -5.8, -11.6, -4.2], [-13.2, 2.6, -11.4, 4.3], [-12.9, -2, -12.3, -1.2], [-1.3, -5.8, 1.3, -5], [-1.3, -3.1, 1.3, -2.1], [11.9, -1.5, 13, -0.1], [11.2, 1.3, 13.2, 3.5], [12.2, 4.5, 13, 5.3], [-13.1, 4.6, -12.3, 5.4]],
  store: [[-5.8, -5.7, -4, -3.9], [-8.7, -2.6, -7.2, 0.3], [-8.6, 0.7, -7.6, 1.6], [-7.9, 1.7, -7.5, 2.1], [4.8, -5.4, 6.4, -4.6], [7.6, -5.3, 8.4, -4.5], [-8.6, 4.2, -7.8, 5]],
  exchange: [[-0.4, -5.2, 0.4, -4.4], [-1.3, -3.1, 1.3, -2.1], [11.9, -5.2, 13.3, -3.9], [11.9, -1.4, 13.1, 0.2], [12.2, 0.8, 13, 1.6], [-13, -5.2, -12.2, -4.4], [-13, 4.4, -12.2, 5.2], [12.2, 4.4, 13, 5.2]],
  jbroker: [[-8.3, -5.9, -6.9, -4.7], [6.9, -5.9, 8.3, -4.7], [7.6, -0.1, 8.8, 2.5], [-8.6, 1, -7.8, 1.8], [7.7, 4, 8.5, 4.8], [-8.5, 4.4, -7.7, 5.2]],
  jcustody: [[-8, -5.4, -6.6, -4], [-6.5, -5.8, -5.1, -4.4], [7, -5.3, 8.4, -3.9], [7.2, -3.4, 8.4, -2], [-9, -0.6, -8.1, 2.2], [-8.6, 0.8, -7.8, 1.6], [7.8, 0.8, 8.6, 1.6], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2]],
  jbacked: [[-8.3, -5.1, -6.9, -3.7], [-6.8, -5.5, -5.8, -4.5], [6.8, -5.4, 8.4, -3.8], [7.3, -3.3, 8.3, -2.3], [-8.8, -0.3, -7.6, 2.3], [7.8, 1, 8.6, 1.8], [7.7, 4.2, 8.5, 5], [-8.5, 4.4, -7.7, 5.2]],
  agent: [[-13.1, -5.3, -11.5, -3.7], [-11.1, -5.4, -10.3, -4.6], [-13.3, -3, -12.1, -1.8], [-13.3, -1.3, -11.6, 2.1], [-13.4, 2.4, -12.3, 4.8], [-1.4, -5.8, 1.4, -5.2], [-1.3, -3.1, 1.3, -2.1], [5.6, -3.9, 6.4, -3.1], [11.4, -5.8, 13.4, -3.8], [2.3, -5.6, 3.3, -4.6], [12.1, -3.5, 13, -1.3], [10.8, 2.5, 13, 5]],
  chains: [[-3.7, -3.1, -2.7, -0.1], [2.7, -3.1, 3.7, -0.1], [-3.5, -5.1, -2.9, -3.4], [2.9, -5.1, 3.5, -3.4], [-9.7, -1.1, -8.9, -0.1], [-9.7, 0.4, -8.9, 1.4], [8.2, -5.8, 10.2, -5], [8.4, -2.2, 10.1, -0.6], [-10.1, -5.5, -8.7, -4], [9.1, 4, 9.9, 4.8], [-9.9, 4.4, -9.1, 5.2]],
  defi: [[6.4, 2.4, 8.2, 4.7], [-9.2, 1.9, -6.7, 4.2], [3.9, -5.5, 5, -4.4], [3.2, -5.3, 3.8, -4.7], [-5.4, -5.7, -3.9, -4.3], [-8.5, 4.5, -7.7, 5.3], [-0.6, -5.8, 0.7, -4.4]],
};
