import { frame, type Place } from "./places";
import { VILLAGE, WALL as CREAM } from "./village";
import type { V3 } from "./art";
import type { Put, Slot, Tint } from "./pieces";

// 원더랜드의 집 짓기. 벽 한 칸, 창문, 덧문, 지붕을 부품 상자(pieces.ts)에서 꺼내 층층이 쌓는다. 모든 집은 문이 +z 를 보고, 가운데가 (0, 0) 이다.
// 서비스가 있는 가게는 모두 속이 비치는 유리집이다 (jay, 2026-12-30: "I want all the store should be transparent like DeFi store"): 나무 기둥 사이의 맑은 유리,
// 저마다 다른 색이 도는 유리 지붕, 그리고 안에는 무엇을 하는 가게인지 보여 주는 큼직한 물건(SHOW). 색은 places.ts 에 있다.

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

/** Four walls of clear glass between timber posts, on a low coloured sill. `door` leaves room for the round door in the middle of the front. */
function glazed(o: Put[], { W, D, y, h, door }: { W: number; D: number; y: number; h: number; door?: boolean }, glass: string, sill: string) {
  const low = door ? 0.42 : 0, wood: Tint = { flat: TIMBER };
  for (const [width, r, cx, cz, gate] of [[W, 0, 0, D / 2, door], [W, Math.PI, 0, -D / 2, false], [D, Math.PI / 2, W / 2, 0, false], [D, -Math.PI / 2, -W / 2, 0, false]] as const) {
    const at = (a: number, up: number): V3 => [cx + Math.cos(r) * a, up, cz - Math.sin(r) * a], parts: [from: number, to: number][] = gate ? [[-width / 2, -DOOR.cell / 2], [DOOR.cell / 2, width / 2]] : [[-width / 2, width / 2]];
    if (gate) o.push({ p: "Wall_Plaster_Door_Round", at: at(0, y), r, s: [DOOR.cell / 2, h / 3, 1.15], as: { plaster: "pane" }, tint: { plaster: glass } });
    for (const [a, b] of parts) {
      const n = Math.max(1, Math.round((b - a) / 2.1)), w = (b - a) / n, mid = (a + b) / 2;
      o.push({ p: "@pane", at: at(mid, y + low + (h - low) / 2), r, s: [b - a, h - low, 1], tint: { pane: glass } });
      if (low) o.push({ p: "@box", at: at(mid, y + low / 2), r, s: [b - a, low, 0.3], tint: { flat: sill } });
      for (let i = 0; i <= n; i++) if (Math.abs(Math.abs(a + i * w) - width / 2) > 0.1) o.push({ p: "@box", at: at(a + i * w, y + h / 2), r, s: [0.17, h, 0.2], tint: wood });
      if (h > 3) o.push({ p: "@box", at: at(mid, y + h * 0.7), r, s: [b - a, 0.11, 0.14], tint: wood });
    }
    o.push({ p: "@box", at: at(0, y + h), r, s: [width + 0.3, 0.26, 0.34], tint: wood });
  }
  for (const kx of [-1, 1]) for (const kz of [-1, 1]) o.push(box((kx * W) / 2, y, (kz * D) / 2, 0.34, h, 0.34, TIMBER));
}

/** A round (or oval) hall of glass under a glass dome, `rx` by `rz`, with a telescope looking out of the top: the two observatories. */
function rotunda(o: Put[], rx: number, rz: number, h: number, high: number, glass: string, sill: string) {
  const wood: Tint = { flat: TIMBER }, f = rz;
  o.push({ p: "@tube", at: [0, h / 2 + 0.2, 0], s: [rx, h - 0.4, rz], tint: { pane: glass } }, { p: "@hoop", at: [0, 0.22, 0], s: [rx + 0.06, 0.44, rz + 0.06], tint: { flat: sill } }, { p: "@hoop", at: [0, h, 0], s: [rx + 0.1, 0.3, rz + 0.1], tint: wood }, { p: "@dome", at: [0, h, 0], s: [rx, high, rz], tint: { pane: glass } });
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2, x = Math.sin(a) * rx, z = Math.cos(a) * rz; if (z < 0 || Math.abs(x) > 1.7) o.push(box(x, 0, z, 0.18, h, 0.18, TIMBER, a)); }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, r = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / rz); o.push({ p: "@arch", at: [0, h, 0], r: a, s: [r, high, (rx + rz) / 2], tint: wood }); }
  // 문은 둥근 벽 앞으로 조금 나온 네모난 문간에 단다
  o.push({ p: "Wall_Plaster_Door_Round", at: [0, 0, f], s: [DOOR.cell / 2, 1.24, 1.15], as: { plaster: "pane" }, tint: { plaster: glass } }, box(0, 3.72, f - 0.35, DOOR.cell + 0.3, 0.2, 1, TIMBER));
  for (const k of [-1, 1]) o.push(box((k * DOOR.cell) / 2, 0, f, 0.24, 3.8, 0.24, TIMBER));
  const tilt: V3 = [0.6, 0, -0.62], tube = (m: number, r: number, long: number, c: string): Put => { const e = Math.sin(0.62), k = Math.cos(0.62); return { p: "@drum", at: [m * e, h + high * 0.62 + m * k * Math.cos(0.6), m * k * Math.sin(0.6)], r: tilt, s: [r, long, r], tint: { flat: c } }; };
  o.push(tube(0.6, 0.34, 3.4, "#ffe9b0"), tube(2.2, 0.46, 0.5, sill), tube(-1, 0.42, 0.4, "#7a5a3a"));
}

export function shopOf(p: Place): Put[] {
  const { W, D } = frame(p), f = D / 2, F = DOOR.floor, o: Put[] = [], t = tintOf({ wall: p.color, roof: p.roof, trim: p.trim }), glass = mix(p.roof, "#ffffff", 0.5), clear = mix(p.roof, "#ffffff", 0.72), top: Tint = { ...t, tiles: glass, plaster: glass };
  if (p.shape === "gate") { // 정산 문: 붉은 기둥의 큰 문, 문짝은 Buildings.tsx. 산 모델이 없으면 돌 아치
    if (VILLAGE.on) return [{ p: "jp:torii2", s: [2.15, 2.1, 2.1], tint: { wall: CREAM } }];
    for (const k of [-1, 1]) { const x = k * (W / 2 - 0.4); storey(o, { W: 2.8, D: 2.8, y: 0, h: 4, walls: "stones", front: ["plain"], side: ["plain"], x }, t); storey(o, { W: 2.8, D: 2.8, y: 4, h: 3.4, walls: "plaster", front: ["thin"], side: ["thin"], x, shutters: true }, t); o.push({ p: "Roof_Tower_RoundTiles", at: [x, 7.4, 0], s: 0.66, tint: t }); }
    return [...o, { p: "arch", s: [1.72, 1.5, 1.6], tint: { flat: "#fff4e4" } }];
  }
  if (p.shape === "dome") o.push({ p: "@drum", at: [0, 0.05, 0], s: [W / 2 - 0.05, 0.1, D / 2 - 0.05], tint: { flat: mix(p.color, "#ffffff", 0.3) } }); else o.push(box(0, 0, 0, W - 0.1, 0.1, D - 0.1, mix(p.color, "#ffffff", 0.3)));
  switch (p.shape) {
    case "hall": { // 이층 유리집. 베렉스 홀은 길게 놓인 지붕 가운데로 박공 하나가 문 위에 솟는다
      const wide = W > 12, up = wide ? 2.6 : 3.6;
      glazed(o, { W, D, y: 0, h: F, door: true }, clear, p.trim); glazed(o, { W, D, y: F, h: up }, clear, p.trim);
      if (wide) { roof(o, { W: W + 0.2, D: D + 0.2, y: F + up, rise: 4.6, ridge: "x", glass: true }, top); roof(o, { W: 6.6, D: D / 2 + 1.6, y: F + up, rise: 3.6, ridge: "z", z: f / 2 + 0.5, glass: true }, top); }
      else roof(o, { W: W + 0.2, D: D + 0.2, y: F + up, rise: 3.6, ridge: "z", glass: true }, top);
      break;
    }
    case "dome": rotunda(o, W / 2, D / 2, 4.3, W > 10 ? 4.4 : 4, clear, p.roof); break;
    case "greenhouse": storey(o, { W, D, y: 0, h: F, walls: "plaster", front: ["grid", "grid", "door", "grid", "grid"], side: ["grid", "grid", "grid", "grid"] }, { ...t, plaster: "#ffffff" }); roof(o, { W: W + 0.2, D: D + 0.2, y: F, rise: 5.2, ridge: "z", glass: true }, top); break; // 온실: 나무 격자 벽과 유리 지붕
    default: glazed(o, { W, D, y: 0, h: F, door: true }, clear, p.trim); roof(o, { W: W + 0.2, D: D + 0.2, y: F, rise: W > 9 ? 4.2 : 4, ridge: "z", glass: true }, top);
  }
  o.push({ p: "DoorFrame_Round_Brick", at: [0, 0, f - 0.05], s: [1.5, 1.3, 1], tint: { rock: "#fff4e4" } });
  for (const k of [-2, 2]) o.push({ p: "potted", at: [k, 0, f + 0.62], s: 4 }); // 문 앞에는 화분 둘뿐이다
  o.push(...(SHOW[p.key]?.({ W, D, f }) ?? []));
  return o;
}

/** What stands inside each glass shop, big enough to tell from the square what it does. */
const SHOW: Record<string, (a: At) => Put[]> = {
  // 예측 시장: 예(초록)와 아니요(빨강)가 맞서는 큰 호가판, 주문을 받는 탁자
  verex: () => [
    ...panel(0, 1.5, -2.4, 8.4, 3.5, [[0.62, "#34b27b"], [0.48, "#34b27b"], [0.3, "#34b27b"], [0.36, "#e8506e"], [0.55, "#e8506e"], [0.74, "#e8506e"]]), { p: "table_long", at: [-3.9, 0.1, 1.6], r: Math.PI / 2, s: [0.8, 1.1, 1.1] }, { p: "table_long", at: [3.9, 0.1, 1.6], r: Math.PI / 2, s: [0.8, 1.1, 1.1] },
    { p: "coin_stack_medium", at: [-3.6, 1.2, 1.6], s: 0.9 }, { p: "coin_stack_medium", at: [4.2, 1.2, 1.6], s: 0.9 }, ...coin(-6, 1.3, -2.4, 1.05, "#34b27b", "#8fe0b4"), ...coin(6, 1.3, -2.4, 1.05, "#e8506e", "#ffb0bd"),
  ],
  // 시장 전망대: 지구본과 책
  universe: () => [ball(0, 2.1, -0.9, 1.15, "#5b9fe3"), ringAt([0, 2.1, -0.9], 1.45, "#f2c230", [0.4, 0.5, 0]), { p: "@cone", at: [0, 0.55, -0.9], s: [0.9, 1, 0.9], tint: { flat: "#8a5a36" } }, ...candles([[0, 0.7, true], [0.4, 1.3, true], [0.7, 1.1, false], [0.9, 2, true]], 1.7, 0.42, 0.5, -1.3, 0.24), { p: "table_small", at: [-2.3, 0.1, -0.6], s: 1.3 }, { p: "book_set", at: [-2.3, 1.25, -0.6], s: 1.2 }],
  // 은행: 커다란 금화와 금고
  jkrw: () => [...coin(0, 1.95, -1.4, 1.5), box(0, 0.1, -1.4, 2.4, 0.36, 1.2, "#d9774f"), { p: "coin_stack_large", at: [-3.2, 0.1, -1], s: 1.25 }, { p: "goldchest", at: [3.2, 0.1, -0.9], s: 1.15 }, { p: "coin_stack_medium", at: [-2.7, 0.1, 1.4], s: 1 }],
  // 거래소: 두 돈과, 서로 오가는 화살표
  exchange: () => [...coin(-2.9, 1.9, -1.3, 1.35, "#e06a92", "#ffc0d6"), ...coin(2.9, 1.9, -1.3, 1.35, "#4da3ff", "#bfe0ff"), ...[-2.9, 2.9].map((x) => box(x, 0.1, -1.3, 1.9, 0.42, 1.1, "#2fa58a")),
    ...([[1, 2.45, "#e06a92"], [-1, 1.4, "#4da3ff"]] as const).flatMap(([k, y, c]): Put[] => [box(-k * 0.2, y - 0.14, -1.3, 1.3, 0.28, 0.28, c), { p: "@cone", at: [k * 0.72, y, -1.3], r: [0, 0, (-k * Math.PI) / 2], s: [0.42, 0.6, 0.42], tint: { flat: c } }])],
  // 증권거래소: 두 층을 뚫고 오르는 주가
  jyse: () => [...candles([[0, 1.2, true], [0.7, 2.1, true], [1.2, 1.9, false], [1.4, 3.2, true], [2.4, 4.3, true], [3.2, 4.1, false], [3.5, 5.6, true]], -3.6, 1.2, 0.5, -1.4), box(0, 0.1, -1.4, 8.6, 0.24, 1.2, "#5b9fe3"), { p: "table_medium_long", at: [-2.9, 0.1, 1.9], s: [0.85, 1.05, 0.65] }, { p: "book_set", at: [-2.9, 1.3, 1.9], s: 1 }],
  // 증권사: 주문을 받는 책상과 서류 가방
  jbroker: () => [...panel(0, 1.5, -2, 4.6, 2, [[0.8, "#8fc6f5"], [0.5, "#34b27b"], [0.66, "#e8506e"]]), { p: "table_medium_long", at: [0, 0.1, 0.3], s: [1, 1.1, 0.7] }, { p: "trunk_medium_A", at: [-0.7, 1.2, 0.3], s: 0.95 }, { p: "coin_stack_small", at: [0.9, 1.2, 0.3], s: 0.9 }],
  // 수탁기관: 둥근 금고 문과 상자
  jcustody: () => [box(0, 0.1, -1.9, 4.8, 3.5, 0.5, "#8d9db8"), disc(0, 1.85, -1.5, 1.35, 0.4, "#5f6f8c"), ringAt([0, 1.85, -1.28], 1.12, "#c9d3e4"), ...[0, 1, 2].map((i): Put => ({ p: "@box", at: [0, 1.85, -1.18], r: [0, 0, (i * Math.PI) / 3], s: [1.5, 0.14, 0.14], tint: { flat: "#ffd84d" } })), disc(0, 1.85, -1.15, 0.26, 0.3, "#ffd84d"), { p: "chest", at: [-2.2, 0.1, 0.5], s: 1.05 }, { p: "chest", at: [2.2, 0.1, 0.5], s: 1.05 }],
  // 발행사: 주식 한 주마다 코인 하나
  jbacked: () => [-2, 0, 2].flatMap((x): Put[] => [box(x, 0.1, -1.1, 1.5, 0.9, 1.1, "#f07059"), ...[0, 1, 2].map((i) => box(x, 1 + i * 0.13, -1.1, 1.15, 0.1, 0.85, i % 2 ? "#ffe9b0" : "#ffffff")), ...coin(x, 2.15, -1.1, 0.62)]),
  // 규제연구소: 저울과 법전
  jlex: () => [box(0, 0.1, -1.2, 1.6, 0.3, 1.2, "#7a5a3a"), box(0, 0.3, -1.2, 0.2, 2.9, 0.2, "#c9a24a"), box(0, 3, -1.2, 3.5, 0.16, 0.16, "#c9a24a"), ball(0, 3.3, -1.2, 0.2, "#c9a24a"), ...[-1.65, 1.65].flatMap((x): Put[] => [box(x, 1.75, -1.2, 0.05, 1.3, 0.05, "#c9a24a"), { p: "@drum", at: [x, 1.7, -1.2], s: [0.62, 0.12, 0.62], tint: { flat: "#e8c66a" } }]), ...[-3, 3].flatMap((x): Put[] => ["#5f8f6a", "#b5532f", "#5b7fd6", "#8d6aa6", "#d8a23f"].map((c, i) => box(x + (i - 2) * 0.3, 0.1, 0.4, 0.26, 1.35 + (i % 2) * 0.2, 0.9, c)))],
  // 스토어: 선반의 상자들과 당근
  store: () => [...[0.9, 2, 3.1].flatMap((y, j): Put[] => [box(0, y, -2, 5.6, 0.12, 0.9, "#a8693c"), ...[-2.2, -1.1, 0, 1.1, 2.2].filter((_, i) => (i + j) % 4 !== 3).map((x, i) => box(x, y + 0.12, -2, 0.72, 0.52 + ((i + j) % 3) * 0.12, 0.6, ["#5b9fe3", "#f2b632", "#e8506e", "#6fcb84", "#a99be3"][(i + j * 2) % 5]))]), ...[-2.8, 2.8].map((x) => box(x, 0.1, -2, 0.14, 3.7, 0.9, "#a8693c")), { p: "crate_carrots", at: [-2.2, 0.1, 1], s: 1 }, { p: "pumpkin_orange", at: [2.3, 0.1, 1.1], s: 1.2 }],
  // 지갑 가게: 카드가 꽂힌 커다란 지갑
  wallet: () => [box(0, 0.1, -1.1, 3.6, 0.5, 1.7, "#3fae93"), ...["#5b9fe3", "#f2c230", "#e8506e"].map((c, i) => box(-0.3 + i * 0.3, 2 + i * 0.16, -1.3 + i * 0.12, 2.3, 0.85, 0.08, c)), box(0, 0.6, -1.1, 3.1, 1.9, 0.66, "#a8622f"), box(0, 1.35, -0.74, 3.2, 1.15, 0.12, "#8a4c22"), box(1.15, 1.35, -0.64, 0.9, 0.5, 0.12, "#c98d52"), ball(1.3, 1.6, -0.56, 0.16, "#ffd84d"), { p: "chest", at: [-2.5, 0.1, 1.2], s: 0.9 }],
  // 체인 전망대: 고리로 이어진 블록 셋
  chains: () => ["#5b8fe8", "#f2b632", "#6fcb84"].flatMap((c, i): Put[] => { const x = (i - 1) * 3.3, y = 0.9 + (i % 2) * 0.35; return [box(x, y, -0.8, 1.7, 1.7, 1.7, c), box(x, y + 0.45, 0.07, 1.1, 0.8, 0.1, "#ffffff"), box(x, 0.1, -0.8, 0.5, y, 0.5, "#8a5a36"), ...(i < 2 ? [ringAt([x + 1.3, y + 0.95, -0.8], 0.42, "#7d8ba6"), ringAt([x + 2, y + 1.05, -0.8], 0.42, "#7d8ba6", [Math.PI / 2, 0, 0])] : [])]; }),
  // 디파이 온실: 자라는 나무와 꽃
  defi: () => [{ p: "tree3", at: [2.6, 0.1, -1.6], s: 0.86, tint: { leaf: "#7fd06a" } }, { p: "maple1", at: [-2.4, 0.1, -1.6], s: 0.36, tint: { blossom: "#f7a8c4" } }, { p: "bushflower", at: [-3.6, 0.1, 2.6], s: 1.2, tint: { leaf: "#6fcb84" } }, { p: "bushflower", at: [3.7, 0.1, 2.5], s: 1.2, tint: { leaf: "#8fdc6b" } }, { p: "flowers", at: [2, 0.1, 3.6] }, { p: "flower1", at: [-2, 0.1, 3.7] }],
  // 트레이딩 에이전트와 공방: 로봇은 Buildings.tsx 가 세운다
  trader: () => [...candles([[0.4, 1.4, false], [0.2, 1, true], [0.7, 1.9, true], [1.4, 2.1, false], [1.5, 3, true]], -2.5, 1.25, 0.5, -2), { p: "table_medium_long", at: [-1.7, 0.1, 0.9], s: [0.75, 1.05, 0.65] }, { p: "coin_stack_medium", at: [-1.9, 1.2, 0.9], s: 0.85 }],
  agent: () => [{ p: "table_medium_long", at: [-1.6, 0.1, -1.4], s: [0.95, 1.1, 0.75] }, { p: "resource_lumber", at: [-2.3, 0.1, 1.6], s: 3 }, { p: "crates_stacked", at: [2.6, 0.1, -2.2], s: 0.85 }, ringAt([-2.1, 1.72, -1.4], 0.42, "#7d8ba6"), ringAt([-1.1, 1.62, -1.4], 0.32, "#f08a3a"), ...panel(0, 1.7, -2.9, 4.4, 1.5, [[0.7, "#8fd98a"], [0.45, "#f8d648"]])],
};
