import { ROUND_GAP, eaves, frame, type Place } from "./places";
import type { V3 } from "./art";
import type { Put, Slot, Tint } from "./pieces";

// 원더랜드의 집 짓기. 벽 한 칸, 창문, 덧문, 지붕을 부품 상자(pieces.ts)에서 꺼내 층층이 쌓는다. 모든 집은 문이 +z 를 보고, 가운데가 (0, 0) 이다.
// 서비스가 있는 가게는 모두 속이 비치는 유리집이다 (jay, 2026-12-30: "I want all the store should be transparent like DeFi store"): 나무 기둥 사이의 맑은 유리,
// 저마다 다른 색이 도는 유리 지붕, 그리고 안에는 무엇을 하는 가게인지 보여 주는 큼직한 물건(SHOW). 색은 places.ts 에 있다.
// 2027-01-01 부터 앞은 벽도 문도 없이 트여 있고 (jay: "아예 스토어를 오픈 형태로 바꿔주고, 게이트 부분의 벽을 없애고"), 처마 밑에 줄무늬 천만 드리운다. 간판은 지붕 앞에 붙는다(Buildings.tsx).

export type Look = { wall: string; roof: string; trim: string; accent?: string };
type Cell = "door" | "wide" | "flat" | "thin" | "plain" | "left" | "right" | "grid";
type Walls = "stones" | "plaster";
type Storey = { W: number; D: number; y: number; h: number; walls: Walls; front: Cell[]; side: Cell[]; back?: Cell[]; x?: number; z?: number; shutters?: boolean };

/** The door leaf and the hole for it, as wide and high as they come out of a 3 m wide, 3.9 m high piece of wall. */
export const DOOR = { cell: 3, w: 1.62, h: 3.06, floor: 3.9 };
const WALL: Record<Walls, Record<Cell, string>> = {
  stones: { door: "Wall_UnevenBrick_Door_Round", wide: "Wall_UnevenBrick_Window_Wide_Round", flat: "Wall_UnevenBrick_Window_Wide_Flat", thin: "Wall_UnevenBrick_Window_Thin_Round", plain: "Wall_UnevenBrick_Straight", left: "Wall_UnevenBrick_Straight", right: "Wall_UnevenBrick_Straight", grid: "Wall_Plaster_WoodGrid" },
  plaster: { door: "Wall_Plaster_Door_Round", wide: "Wall_Plaster_Window_Wide_Round", flat: "Wall_Plaster_Window_Wide_Flat2", thin: "Wall_Plaster_Window_Thin_Round", plain: "Wall_Plaster_Straight", left: "Wall_Plaster_Straight_L", right: "Wall_Plaster_Straight_R", grid: "Wall_Plaster_WoodGrid" },
};
const PANE: Partial<Record<Cell, [window: string, shutters?: string]>> = { wide: ["Window_Wide_Round1", "WindowShutters_Wide_Round_Open"], flat: ["Window_Wide_Flat1", "WindowShutters_Wide_Flat_Open"], thin: ["Window_Thin_Round1", "WindowShutters_Thin_Round_Open"] };

/** Cells side by side across a wall. A door keeps its width and the rest share what is left. */
function across(cells: Cell[], width: number) {
  const doors = cells.filter((c) => c === "door").length, rest = (width - doors * DOOR.cell) / Math.max(1, cells.length - doors);
  let x = -width / 2;
  return cells.map((cell) => { const w = cell === "door" ? DOOR.cell : rest, at = x + w / 2; x += w; return { cell, w, at }; });
}

function storey(out: Put[], { W, D, y, h, walls, front, side, back = side.length ? front.map((c) => (c === "door" ? "plain" : c)) : front, x: x0 = 0, z: z0 = 0, shutters }: Storey, tint: Tint) {
  const sides: [Cell[], number, number, V3][] = [[front, W, 0, [0, 0, D / 2]], [back, W, Math.PI, [0, 0, -D / 2]], [side, D, Math.PI / 2, [W / 2, 0, 0]], [side, D, -Math.PI / 2, [-W / 2, 0, 0]]];
  for (const [cells, width, r, [cx, , cz]] of sides) for (const { cell, w, at } of across(cells, width)) {
    const pos: V3 = [x0 + cx + Math.cos(r) * at, y, z0 + cz - Math.sin(r) * at], s: V3 = [w / 2, h / 3, 1.15], pane = PANE[cell];
    out.push({ p: WALL[walls][cell], at: pos, r, s, tint });
    // 넓은 칸에서도 창문은 제 모양을 지킨다
    if (pane) { out.push({ p: pane[0], at: pos, r, s, tint }); if (pane[1] && (shutters ?? w > 2.2)) out.push({ p: pane[1], at: pos, r, s: [Math.min(w / 2, (w - 0.1) / 2.5), h / 3, 1.15], tint }); }
  }
  for (const kx of [-1, 1]) for (const kz of [-1, 1]) out.push({ p: "Corner_ExteriorWide_Wood", at: [x0 + kx * (W / 2 - 0.02), y, z0 + kz * (D / 2 - 0.02)], s: [1.25, h / 3 + 0.04, 1.25], tint });
}
/** The underside of a storey that sticks out over the one below, with brackets along the front. */
function jetty(out: Put[], W: number, y: number, from: number, to: number, xs: number[]) {
  out.push({ p: "Floor_WoodDark", at: [0, y + 0.02, (from + to) / 2], s: [W / 2, 1, (to - from) / 2 + 0.1] });
  for (const x of xs) out.push({ p: "Roof_Support2", at: [x, y - 0.06, from + 0.05], s: [1.7, 1.25, (to - from) / 0.75] });
}

const ROOFS: Record<number, { len: number[]; rise: number }> = { 4: { len: [4, 6, 8], rise: 2.94 }, 6: { len: [6, 8, 10, 12], rise: 4.38 }, 8: { len: [8, 10, 12], rise: 5.31 } };
/** A tiled roof over W × D, with a gable at each end of its ridge. */
function roof(out: Put[], { W, D, y, rise, ridge, x = 0, z = 0, glass }: { W: number; D: number; y: number; rise: number; ridge: "x" | "z"; x?: number; z?: number; glass?: boolean }, tint: Tint) {
  const span = ridge === "z" ? W : D, long = ridge === "z" ? D : W, turn = ridge === "z" ? 0 : Math.PI / 2, kind = span < 5 ? 4 : span < 7.6 ? 6 : 8, { len, rise: high } = ROOFS[kind], k = span / kind, sy = rise / high;
  const best = len.reduce((a, b) => (Math.abs(b * k - long) < Math.abs(a * k - long) ? b : a)), as: Partial<Record<Slot, Slot>> | undefined = glass ? { tiles: "pane", plaster: "pane" } : undefined;
  out.push({ p: `Roof_RoundTiles_${kind}x${best}`, at: [x, y, z], r: turn, s: [k, sy, long / best], tint, as });
  for (const e of [-1, 1]) out.push({ p: `Roof_Front_Brick${kind}`, at: [x + (ridge === "x" ? (e * long) / 2 : 0), y, z + (ridge === "z" ? (e * long) / 2 : 0)], r: turn + (e < 0 ? Math.PI : 0), s: [k, sy, 1], tint, as });
}
const mix = (a: string, b: string, k: number) => { const n = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), [p, q] = [n(a), n(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
export const tintOf = (l: Look): Tint => ({ plaster: mix(l.wall, "#ffffff", 0.12), tiles: l.roof, paint: l.trim, stones: mix(l.wall, "#f3ebe0", 0.55), brick: mix(l.wall, "#efe6da", 0.5) });

/** A house with a shop on the ground floor and a room above it that leans out over its front. `flip` sets the ridge along the front. */
export function house(W: number, D: number, look: Look, { flip = false, upper = 2.9, rise = 4.1, out: lean = 0.5, walls = "stones" as Walls, chimney = 1 } = {}): Put[] {
  const o: Put[] = [], t = tintOf(look), f = DOOR.floor, D2 = D + lean, z = lean / 2, wide = (W - DOOR.cell) / 2 > 1.9;
  storey(o, { W, D, y: 0, h: f, walls, front: wide ? ["wide", "door", "wide"] : ["thin", "door", "thin"], side: D > 6.6 ? ["thin", "plain", "thin"] : ["thin", "thin"] }, t);
  storey(o, { W, D: D2, y: f, h: upper, walls: "plaster", front: ["flat", "plain", "flat"], side: D > 6.6 ? ["left", "flat", "right"] : ["flat", "right"], z }, t);
  jetty(o, W, f, D / 2, D / 2 + lean, [-W / 2 + 0.2, -DOOR.cell / 2, DOOR.cell / 2, W / 2 - 0.2]);
  roof(o, { W: W + 0.1, D: D2 + 0.1, y: f + upper, rise: flip ? rise * 0.85 : rise, ridge: flip ? "x" : "z", z }, t);
  if (chimney) o.push({ p: chimney > 0 ? "Prop_Chimney" : "Prop_Chimney2", at: flip ? [W * 0.28, f + upper + rise * 0.32, z - D * 0.16] : [W * 0.24, f + upper + rise * 0.34, z - D * 0.2], r: flip ? Math.PI / 2 : Math.PI, s: [1.1, 0.95, 1.1], tint: t });
  o.push({ p: "DoorFrame_Round_Brick", at: [0, 0, D / 2 - 0.05], s: [1.5, 1.3, 1], tint: { rock: "#fff4e4" } });
  return o;
}

/** The kit's round door, as big as its hole. It hangs on its left edge. */
export const doorLeaf = (color: string, at: V3 = [0, 0, 0]): Put => ({ p: "Door_1_Round", at, s: [DOOR.w / 1.08, DOOR.h / 2.34, 1.4], as: { wood: "paint" }, tint: { wood: color } });
/** A house without a sign, 7.4 by 6 m. */
export const cottage = (look: Look, i: number): Put[] => [...house(7.4, 6, look, { flip: i % 3 === 1, walls: i % 4 === 2 ? "plaster" : "stones", chimney: i % 2 ? 1 : -1 }), doorLeaf(look.trim, [-DOOR.w / 2, 0, 2.94])];

/* ── the shops ── */

const TIMBER = "#9a6238";
type At = { W: number; D: number; f: number };
const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: number | V3): Put => ({ p: "@box", at: [x, y + h / 2, z], s: [w, h, d], r, tint: { flat: c } });
/** A flat round thing that faces the door: a coin, a lens, a vault's door. */
const disc = (x: number, y: number, z: number, r: number, deep: number, c: string): Put => ({ p: "@drum", at: [x, y, z], r: [Math.PI / 2, 0, 0], s: [r, deep, r], tint: { flat: c } });
const coin = (x: number, y: number, z: number, r: number, c = "#f2c230", face = "#ffe28a"): Put[] => [disc(x, y, z, r, 0.26, c), disc(x, y, z + 0.06, r * 0.74, 0.26, face)];
const ringAt = (at: V3, r: number, c: string, turn: number | V3 = 0): Put => ({ p: "@ring", at, r: turn, s: r, tint: { flat: c } });
const ball = (x: number, y: number, z: number, r: number, c: string): Put => ({ p: "@ball", at: [x, y, z], s: r, tint: { flat: c } });
/** A price chart of candles, each `[low, high]` in metres above `y`. Green ones went up. */
const candles = (list: [lo: number, hi: number, up: boolean][], x: number, step: number, y: number, z: number, w = step * 0.56): Put[] => list.flatMap(([lo, hi, up], i): Put[] => { const c = up ? "#34b27b" : "#e8506e"; return [box(x + i * step, y + lo, z, w, hi - lo, w, c), box(x + i * step, y + lo - 0.28, z, 0.1, hi - lo + 0.56, 0.1, c)]; });
/** A dark screen on two legs, with bars of colour as its rows. */
const panel = (x: number, y: number, z: number, w: number, h: number, rows: [k: number, c: string][], r = 0): Put[] => {
  const at = (dx: number, dz: number): [number, number] => [x + Math.cos(r) * dx + Math.sin(r) * dz, z - Math.sin(r) * dx + Math.cos(r) * dz], put = (dx: number, dy: number, dz: number, bw: number, bh: number, bd: number, c: string) => { const [a, b] = at(dx, dz); return box(a, dy, b, bw, bh, bd, c, r); }, row = (h - 0.5) / rows.length;
  return [...[-0.36, 0.36].map((k) => put(k * w, 0, -0.05, 0.16, y + 0.1, 0.16, TIMBER)), put(0, y, 0, w + 0.24, h + 0.24, 0.14, "#8a5a36"), put(0, y + 0.12, 0.05, w, h, 0.14, "#232a44"), ...rows.map(([k, c], i) => put(-w * 0.44 + (k * w * 0.88) / 2, y + h - 0.12 - (i + 0.72) * row, 0.12, k * w * 0.88, row * 0.46, 0.08, c))];
};

/** Three walls of clear glass between timber posts, on a low coloured sill. The front is open: two posts and the beam over it. */
function glazed(o: Put[], { W, D, h }: { W: number; D: number; h: number }, glass: string, sill: string) {
  const low = 0.42, wood: Tint = { flat: TIMBER };
  for (const [width, r, cx, cz] of [[W, 0, 0, D / 2], [W, Math.PI, 0, -D / 2], [D, Math.PI / 2, W / 2, 0], [D, -Math.PI / 2, -W / 2, 0]] as const) {
    const at = (a: number, up: number): V3 => [cx + Math.cos(r) * a, up, cz - Math.sin(r) * a], n = Math.max(1, Math.round(width / 2.1)), w = width / n;
    o.push({ p: "@box", at: at(0, h), r, s: [width + 0.3, 0.26, 0.34], tint: wood });
    if (!r) continue;
    o.push({ p: "@pane", at: at(0, low + (h - low) / 2), r, s: [width, h - low, 1], tint: { pane: glass } }, { p: "@box", at: at(0, low / 2), r, s: [width, low, 0.3], tint: { flat: sill } }, { p: "@box", at: at(0, h * 0.7), r, s: [width, 0.11, 0.14], tint: wood });
    for (let i = 1; i < n; i++) o.push({ p: "@box", at: at(i * w - width / 2, h / 2), r, s: [0.17, h, 0.2], tint: wood });
  }
  for (const kx of [-1, 1]) for (const kz of [-1, 1]) o.push(box((kx * W) / 2, 0, (kz * D) / 2, 0.34, h, 0.34, TIMBER));
}
/** The striped cloth under the eaves of an open front, `w` wide, its upper edge at `y`. */
const valance = (w: number, y: number, z: number, c: string, long = 0.5): Put[] => { const n = Math.round(w / 0.62) | 1, s = w / n; return Array.from({ length: n }, (_, i) => box(-w / 2 + (i + 0.5) * s, y - long - (i % 2 ? 0 : 0.08), z, s, long + (i % 2 ? 0 : 0.08), 0.05, i % 2 ? "#fff6e2" : c)); };

/** A round (or oval) hall of glass under a glass dome, `rx` by `rz`, with a telescope looking out of the top: the two observatories. */
function rotunda(o: Put[], rx: number, rz: number, h: number, high: number, glass: string, sill: string) {
  const wood: Tint = { flat: TIMBER }, edge = Math.sin(ROUND_GAP) * rx, front = Math.cos(ROUND_GAP) * rz;
  o.push({ p: "@arc", at: [0, h / 2 + 0.2, 0], s: [rx, h - 0.4, rz], tint: { pane: glass } }, { p: "@arcband", at: [0, 0.22, 0], s: [rx + 0.06, 0.44, rz + 0.06], tint: { flat: sill } }, { p: "@hoop", at: [0, h, 0], s: [rx + 0.1, 0.3, rz + 0.1], tint: wood }, { p: "@dome", at: [0, h, 0], s: [rx, high, rz], tint: { pane: glass } });
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2, x = Math.sin(a) * rx, z = Math.cos(a) * rz; if (Math.min(a, Math.PI * 2 - a) > ROUND_GAP + 0.15) o.push(box(x, 0, z, 0.18, h, 0.18, TIMBER, a)); }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, r = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / rz); o.push({ p: "@arch", at: [0, h, 0], r: a, s: [r, high, (rx + rz) / 2], tint: wood }); }
  for (const k of [-1, 1]) o.push(box(k * edge, 0, front, 0.34, h, 0.34, TIMBER)); // 트인 앞의 두 기둥과 그 위의 들보
  o.push(box(0, h - 0.13, front, edge * 2 + 0.34, 0.26, 0.34, TIMBER), ...valance(edge * 2 - 0.3, h - 0.13, front + 0.2, sill));
  const tilt: V3 = [0.6, 0, -0.62], tube = (m: number, r: number, long: number, c: string): Put => { const e = Math.sin(0.62), k = Math.cos(0.62); return { p: "@drum", at: [m * e, h + high * 0.62 + m * k * Math.cos(0.6), m * k * Math.sin(0.6)], r: tilt, s: [r, long, r], tint: { flat: c } }; };
  o.push(tube(0.6, 0.34, 3.4, "#ffe9b0"), tube(2.2, 0.46, 0.5, sill), tube(-1, 0.42, 0.4, "#7a5a3a"));
}

export function shopOf(p: Place): Put[] {
  const { W, D } = frame(p), f = D / 2, h = eaves(p), o: Put[] = [], t = tintOf({ wall: p.color, roof: p.roof, trim: p.trim }), glass = mix(p.roof, "#ffffff", 0.5), clear = mix(p.roof, "#ffffff", 0.72), top: Tint = { ...t, tiles: glass, plaster: glass };
  if (p.shape === "dome") o.push({ p: "@drum", at: [0, 0.05, 0], s: [W / 2 - 0.05, 0.1, D / 2 - 0.05], tint: { flat: mix(p.color, "#ffffff", 0.3) } }); else o.push(box(0, 0, 0, W - 0.1, 0.1, D - 0.1, mix(p.color, "#ffffff", 0.3)));
  switch (p.shape) {
    case "hall": { // 천장이 높은 홀. 넓은 홀은 길게 놓인 지붕 가운데로 박공 하나가 앞으로 솟고, 간판은 거기에 붙는다
      glazed(o, { W, D, h }, clear, p.trim);
      if (W > 12) { const big = p.key === "verex"; roof(o, { W: W + 0.2, D: D + 0.2, y: h, rise: 4.6, ridge: "x", glass: true }, top); roof(o, { W: big ? 9.4 : 7.8, D: D / 2 + 1.6, y: h, rise: big ? 5 : 4, ridge: "z", z: f / 2 + 0.5, glass: true }, top); }
      else roof(o, { W: W + 0.2, D: D + 0.2, y: h, rise: 4.4, ridge: "z", glass: true }, top);
      break;
    }
    case "dome": rotunda(o, W / 2, D / 2, h, W > 10 ? 4.4 : 4, clear, p.roof); break;
    case "greenhouse": storey(o, { W, D, y: 0, h, walls: "plaster", front: [], side: ["grid", "grid", "grid", "grid"], back: ["grid", "grid", "grid", "grid", "grid"] }, { ...t, plaster: "#ffffff" }); roof(o, { W: W + 0.2, D: D + 0.2, y: h, rise: 5.2, ridge: "z", glass: true }, top); o.push(box(0, h - 0.13, f, W + 0.3, 0.26, 0.34, TIMBER)); break; // 온실: 나무 격자 벽과 유리 지붕
    default: glazed(o, { W, D, h }, clear, p.trim); roof(o, { W: W + 0.2, D: D + 0.2, y: h, rise: W > 9 ? 4.2 : 4, ridge: "z", glass: true }, top);
  }
  if (p.shape !== "dome") o.push(...valance(W - 0.5, h - 0.13, f + 0.2, p.trim, p.key === "verex" ? 0.8 : 0.5));
  for (const k of [-1, 1]) o.push({ p: "potted", at: [k * (p.shape === "dome" ? W * 0.42 : W / 2 - 0.3), 0, f + 0.75], s: 4 }); // 앞의 양쪽 끝에 화분 하나씩
  if (p.key === "verex") o.push(...crown(W, h, f));
  if (p.key === "townhall") o.push(...belfry(h + 4.6));
  o.push(...(SHOW[p.key]?.({ W, D, f }) ?? []));
  return o;
}
/** What only Verex has, the one in the middle of it all (jay, 2027-01-01: "예측시장은 내 중점 과제라서 좀 특별하게"): gilded pillars, a banner for each answer, a carpet towards the fountain, and a great coin on the ridge. */
const crown = (W: number, h: number, f: number): Put[] => [
  ...[-0.5, -0.27, 0.27, 0.5].flatMap((k): Put[] => { const x = k * W, z = f + 0.55; return [box(x, 0, z, 1.1, 0.34, 1.1, "#fff6e2"), { p: "@drum", at: [x, h / 2, z], s: [0.36, h - 0.5, 0.36], tint: { flat: "#f2c230" } }, ...[0.55, h - 0.55].map((y): Put => ({ p: "@ring", at: [x, y, z], r: [Math.PI / 2, 0, 0], s: 0.38, tint: { flat: "#fff0b8" } })), box(x, h - 0.3, z, 1, 0.34, 1, "#fff6e2")]; }),
  box(0, h + 0.02, f + 0.55, W + 1.2, 0.3, 1.2, "#f2c230"),
  ...([[-1, "#34b27b"], [1, "#e8506e"]] as const).flatMap(([k, c]): Put[] => [box(k * W * 0.385, 1.5, f + 0.62, 2, h - 2.3, 0.08, c), box(k * W * 0.385, h - 0.85, f + 0.62, 2.3, 0.14, 0.14, "#f2c230"), box(k * W * 0.385, 1.42, f + 0.62, 2, 0.16, 0.1, "#f2c230")]),
  box(0, 0.012, f + 5.2, 5, 0.03, 9.2, "#7b61e0"), ...[-1, 1].map((k) => box(k * 2.32, 0.02, f + 5.2, 0.18, 0.035, 9.2, "#f2c230")), box(0, 0.02, f + 9.6, 4.8, 0.035, 0.18, "#f2c230"),
  ...coin(0, h + 6.3, f + 0.6, 1.15), box(0, h + 4.7, f + 0.6, 0.3, 0.7, 0.3, "#f2c230"), ...[-1, 1].flatMap((k): Put[] => [box(k * W * 0.47, h + 0.3, f + 0.2, 0.12, 3.4, 0.12, "#8a5a36"), box(k * (W * 0.47 + 0.75), h + 2.5, f + 0.2, 1.4, 1, 0.06, "#7b61e0")]),
];

/** A wooden bridge that arches from `x0` to `x1`, `high` over its ends at `y`. */
export const archOf = (x0: number, x1: number, y: number, high: number, z: number, deep: number): Put[] => { const n = 9, w = (x1 - x0) / n, up = (k: number) => Math.sin(k * Math.PI) * high, lean = (k: number): V3 => [0, 0, Math.atan2(Math.cos(k * Math.PI) * Math.PI * high, x1 - x0)]; return Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n, x = x0 + k * (x1 - x0); return [box(x, y + up(k), z, w * 1.15, 0.12, deep, i % 2 ? "#c98d52" : "#b97a42", lean(k)), ...[-1, 1].flatMap((s) => [box(x, y + up(k) + 0.1, z + s * deep * 0.48, 0.07, 0.42, 0.07, TIMBER), box(x, y + up(k) + 0.48, z + s * deep * 0.48, w * 1.2, 0.08, 0.08, TIMBER, lean(k))])]; }).flat(); };
/** The Town Hall's little bell tower, astride the ridge of its roof at `y`. */
const belfry = (y: number): Put[] => [
  box(0, y - 1.1, 0, 1.9, 1.3, 1.9, "#fff6e2"), box(0, y + 0.16, 0, 2.2, 0.16, 2.2, TIMBER), ...[-0.75, 0.75].flatMap((x) => [-0.75, 0.75].map((z) => box(x, y + 0.3, z, 0.2, 1.7, 0.2, TIMBER))), box(0, y + 1.95, 0, 2.2, 0.16, 2.2, TIMBER),
  { p: "@cone", at: [0, y + 2.8, 0], r: Math.PI / 4, s: [1.75, 1.45, 1.75], tint: { flat: "#5f8f6a" } }, box(0, y + 1.6, 0, 0.1, 0.4, 0.1, "#8a5a36"), { p: "@cone", at: [0, y + 1.15, 0], s: [0.52, 0.85, 0.52], tint: { flat: "#f2c230" } }, ball(0, y + 0.72, 0, 0.16, "#c9a24a"),
  box(0, y + 3.4, 0, 0.09, 1.5, 0.09, "#8a5a36"), box(0.55, y + 4.2, 0, 1, 0.62, 0.05, "#e0604a"),
];

/** What stands inside each glass shop, big enough to tell from the square what it does. */
const SHOW: Record<string, (a: At) => Put[]> = {
  // 예측 시장: 예(초록)와 아니요(빨강)가 맞서는 큰 호가판, 주문을 받는 탁자
  verex: () => [
    ...panel(0, 1.5, -2.4, 8.4, 3.5, [[0.62, "#34b27b"], [0.48, "#34b27b"], [0.3, "#34b27b"], [0.36, "#e8506e"], [0.55, "#e8506e"], [0.74, "#e8506e"]]), { p: "table_long", at: [-3.9, 0.1, 1.6], r: Math.PI / 2, s: [0.8, 1.1, 1.1] }, { p: "table_long", at: [3.9, 0.1, 1.6], r: Math.PI / 2, s: [0.8, 1.1, 1.1] },
    { p: "coin_stack_medium", at: [-3.6, 1.2, 1.6], s: 0.9 }, { p: "coin_stack_medium", at: [4.2, 1.2, 1.6], s: 0.9 }, ...coin(-6, 1.3, -2.4, 1.05, "#34b27b", "#8fe0b4"), ...coin(6, 1.3, -2.4, 1.05, "#e8506e", "#ffb0bd"),
  ],
  // 거래소: 왼쪽은 두 층을 뚫고 오르는 주가(주식 창구), 오른쪽은 두 돈과 서로 오가는 화살표(코인 창구)
  exchange: () => [
    ...candles([[0, 1.2, true], [0.7, 2.1, true], [1.2, 1.9, false], [1.4, 3.2, true], [2.4, 4.3, true], [3.2, 5, true]], -5.5, 0.86, 0.42, -1.4), box(-3.35, 0.1, -1.4, 5.4, 0.24, 1.2, "#5b9fe3"), box(0, 0.1, -1.4, 0.18, 3.4, 2.2, "#fff6e2"),
    ...coin(1.75, 1.7, -1.3, 1.1, "#e06a92", "#ffc0d6"), ...coin(5.35, 1.7, -1.3, 1.1, "#4da3ff", "#bfe0ff"), ...[1.75, 5.35].map((x) => box(x, 0.1, -1.3, 1.6, 0.42, 1.1, "#2fa58a")),
    ...([[1, 2.2, "#e06a92"], [-1, 1.25, "#4da3ff"]] as const).flatMap(([k, y, c]): Put[] => [box(3.55 - k * 0.17, y - 0.12, -1.3, 0.95, 0.24, 0.24, c), { p: "@cone", at: [3.55 + k * 0.52, y, -1.3], r: [0, 0, (-k * Math.PI) / 2], s: [0.34, 0.46, 0.34], tint: { flat: c } }])],
  // 증권사: 주문을 받는 책상과 서류 가방
  jbroker: () => [...panel(0, 1.5, -2, 4.6, 2, [[0.8, "#8fc6f5"], [0.5, "#34b27b"], [0.66, "#e8506e"]]), { p: "table_medium_long", at: [0, 0.1, 0.3], s: [1, 1.1, 0.7] }, { p: "trunk_medium_A", at: [-0.7, 1.2, 0.3], s: 0.95 }, { p: "coin_stack_small", at: [0.9, 1.2, 0.3], s: 0.9 }],
  // 수탁기관: 둥근 금고 문과 상자
  jcustody: () => [box(0, 0.1, -1.9, 4.8, 3.5, 0.5, "#8d9db8"), disc(0, 1.85, -1.5, 1.35, 0.4, "#5f6f8c"), ringAt([0, 1.85, -1.28], 1.12, "#c9d3e4"), ...[0, 1, 2].map((i): Put => ({ p: "@box", at: [0, 1.85, -1.18], r: [0, 0, (i * Math.PI) / 3], s: [1.5, 0.14, 0.14], tint: { flat: "#ffd84d" } })), disc(0, 1.85, -1.15, 0.26, 0.3, "#ffd84d"), { p: "chest", at: [-2.2, 0.1, 0.5], s: 1.05 }, { p: "chest", at: [2.2, 0.1, 0.5], s: 1.05 }],
  // 발행사: 주식 한 주마다 코인 하나
  jbacked: () => [-2, 0, 2].flatMap((x): Put[] => [box(x, 0.1, -1.1, 1.5, 0.9, 1.1, "#f07059"), ...[0, 1, 2].map((i) => box(x, 1 + i * 0.13, -1.1, 1.15, 0.1, 0.85, i % 2 ? "#ffe9b0" : "#ffffff")), ...coin(x, 2.15, -1.1, 0.62)]),
  // 타운 홀: 왼쪽부터 법전과 저울(법률), 커다란 카드(정산), 금화(은행), 지구본과 시세(시장 지도)
  townhall: () => [
    box(-5.6, 0.1, -1.2, 1.3, 0.3, 1.1, "#7a5a3a"), box(-5.6, 0.3, -1.2, 0.18, 2.5, 0.18, "#c9a24a"), box(-5.6, 2.6, -1.2, 2.3, 0.14, 0.14, "#c9a24a"), ball(-5.6, 2.9, -1.2, 0.18, "#c9a24a"),
    ...[-1.05, 1.05].flatMap((x): Put[] => [box(x - 5.6, 1.5, -1.2, 0.05, 1.1, 0.05, "#c9a24a"), { p: "@drum", at: [x - 5.6, 1.45, -1.2], s: [0.46, 0.12, 0.46], tint: { flat: "#e8c66a" } }]), ...["#5f8f6a", "#b5532f", "#5b7fd6", "#8d6aa6", "#d8a23f"].map((c, i) => box(-6.2 + i * 0.3, 0.1, 0.7, 0.26, 1.2 + (i % 2) * 0.2, 0.9, c)),
    box(-1.85, 0.1, -1.4, 2.4, 0.4, 1.3, "#d9774f"), box(-1.85, 0.5, -1.35, 0.3, 0.5, 0.3, "#8a5a36"), box(-1.85, 0.95, -1.3, 2.3, 1.45, 0.12, "#5b7fd6"), box(-1.85, 1.85, -1.22, 2.3, 0.28, 0.06, "#232a44"), box(-2.4, 1.2, -1.22, 0.5, 0.34, 0.06, "#ffd84d"),
    ...coin(1.85, 1.75, -1.4, 1.15), box(1.85, 0.1, -1.4, 1.9, 0.5, 1.1, "#d9774f"), { p: "coin_stack_medium", at: [2.9, 0.1, 0.2], s: 0.85 },
    ball(5.3, 1.9, -1.3, 0.85, "#5b9fe3"), ringAt([5.3, 1.9, -1.3], 1.1, "#f2c230", [0.4, 0.5, 0]), { p: "@cone", at: [5.3, 0.55, -1.3], s: [0.75, 1, 0.75], tint: { flat: "#8a5a36" } }, ...candles([[0, 0.7, true], [0.4, 1.2, true], [0.7, 1, false], [0.9, 1.8, true]], 5, 0.42, 0.5, 0.5, 0.24),
    ...[-3.7, 0, 3.7].map((x) => box(x, 0.1, -1.6, 0.16, 2.6, 2, "#fff6e2"))],
  // 스토어: 선반의 상자들과 당근
  store: () => [...[0.9, 2, 3.1].flatMap((y, j): Put[] => [box(0, y, -2, 5.6, 0.12, 0.9, "#a8693c"), ...[-2.2, -1.1, 0, 1.1, 2.2].filter((_, i) => (i + j) % 4 !== 3).map((x, i) => box(x, y + 0.12, -2, 0.72, 0.52 + ((i + j) % 3) * 0.12, 0.6, ["#5b9fe3", "#f2b632", "#e8506e", "#6fcb84", "#a99be3"][(i + j * 2) % 5]))]), ...[-2.8, 2.8].map((x) => box(x, 0.1, -2, 0.14, 3.7, 0.9, "#a8693c")), { p: "crate_carrots", at: [-2.2, 0.1, 1], s: 1 }, { p: "pumpkin_orange", at: [2.3, 0.1, 1.1], s: 1.2 }],
  // 지갑과 브릿지: 왼쪽은 두 체인을 잇는 다리와 그 위의 동전, 오른쪽은 카드가 꽂힌 커다란 지갑
  wallet: () => [
    ...([[-4.7, "#5b8fe8"], [-1, "#6fcb84"]] as const).flatMap(([x, c]): Put[] => [box(x, 0.1, -1.2, 1.1, 1.1, 1.5, c), box(x, 1.2, -1.2, 1.2, 0.14, 1.6, "#fff6e2")]), ...archOf(-4.25, -1.45, 1.2, 0.9, -1.2, 1), ...coin(-2.85, 2.85, -1.2, 0.52), box(0.3, 0.1, -1.4, 0.18, 3, 2.4, "#fff6e2"),
    box(3, 0.1, -1.1, 3.4, 0.5, 1.7, "#3fae93"), ...["#5b9fe3", "#f2c230", "#e8506e"].map((c, i) => box(2.7 + i * 0.3, 2 + i * 0.16, -1.3 + i * 0.12, 2.2, 0.85, 0.08, c)), box(3, 0.6, -1.1, 2.9, 1.9, 0.66, "#a8622f"), box(3, 1.35, -0.74, 3, 1.15, 0.12, "#8a4c22"), box(4.05, 1.35, -0.64, 0.9, 0.5, 0.12, "#c98d52"), ball(4.2, 1.6, -0.56, 0.16, "#ffd84d")],
  // 체인 전망대: 고리로 이어진 블록 셋
  chains: () => ["#5b8fe8", "#f2b632", "#6fcb84"].flatMap((c, i): Put[] => { const x = (i - 1) * 3.3, y = 0.9 + (i % 2) * 0.35; return [box(x, y, -0.8, 1.7, 1.7, 1.7, c), box(x, y + 0.45, 0.07, 1.1, 0.8, 0.1, "#ffffff"), box(x, 0.1, -0.8, 0.5, y, 0.5, "#8a5a36"), ...(i < 2 ? [ringAt([x + 1.3, y + 0.95, -0.8], 0.42, "#7d8ba6"), ringAt([x + 2, y + 1.05, -0.8], 0.42, "#7d8ba6", [Math.PI / 2, 0, 0])] : [])]; }),
  // 디파이 온실: 자라는 나무와 꽃
  defi: () => [{ p: "tree3", at: [2.6, 0.1, -1.6], s: 0.86, tint: { leaf: "#7fd06a" } }, { p: "maple1", at: [-2.4, 0.1, -1.6], s: 0.36, tint: { blossom: "#f7a8c4" } }, { p: "bushflower", at: [-3.6, 0.1, 2.6], s: 1.2, tint: { leaf: "#6fcb84" } }, { p: "bushflower", at: [3.7, 0.1, 2.5], s: 1.2, tint: { leaf: "#8fdc6b" } }, { p: "flowers", at: [2, 0.1, 3.6] }, { p: "flower1", at: [-2, 0.1, 3.7] }],
  // 에이전트 공방: 왼쪽은 시세를 보며 베렉스에서 사는 매매 창구, 오른쪽은 스토어의 물건을 사 오는 쇼핑 창구. 로봇은 Buildings.tsx 가 세운다
  agent: () => [
    ...candles([[0.4, 1.4, false], [0.2, 1, true], [0.7, 1.9, true], [1.4, 2.1, false], [1.5, 3, true]], -4.5, 0.86, 0.5, -3.1), { p: "table_medium_long", at: [-2.75, 0.1, 0.6], s: [0.85, 1.05, 0.65] }, { p: "coin_stack_medium", at: [-3.5, 1.2, 0.6], s: 0.85 }, box(0, 0.1, -1.6, 0.18, 2.6, 4, "#fff6e2"),
    ...panel(2.75, 1.5, -3.2, 3.8, 1.9, [[0.7, "#8fd98a"], [0.45, "#f8d648"], [0.85, "#8fc6f5"]]), { p: "table_medium_long", at: [2.75, 0.1, 0.6], s: [0.85, 1.05, 0.65] }, ...["#5b9fe3", "#f2b632", "#e8506e"].map((c, i) => box(3 + i * 0.5, 1.2, 0.6, 0.42, 0.36 + (i % 2) * 0.16, 0.42, c)), { p: "crates_stacked", at: [4.6, 0.1, -1.9], s: 0.7 }],
};
