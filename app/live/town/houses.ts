import { ROUND_GAP, eaves, frame, frontOf, type Place } from "./places";
import { pavilion } from "./pavilions";
import type { V3 } from "./art";
import type { Put, Tint } from "./pieces";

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
function roof(out: Put[], { W, D, y, rise, ridge, x = 0, z = 0 }: { W: number; D: number; y: number; rise: number; ridge: "x" | "z"; x?: number; z?: number }, tint: Tint) {
  const span = ridge === "z" ? W : D, long = ridge === "z" ? D : W, turn = ridge === "z" ? 0 : Math.PI / 2, kind = span < 5 ? 4 : span < 7.6 ? 6 : 8, { len, rise: high } = ROOFS[kind], k = span / kind, sy = rise / high;
  const best = len.reduce((a, b) => (Math.abs(b * k - long) < Math.abs(a * k - long) ? b : a));
  out.push({ p: `Roof_RoundTiles_${kind}x${best}`, at: [x, y, z], r: turn, s: [k, sy, long / best], tint });
  for (const e of [-1, 1]) out.push({ p: `Roof_Front_Brick${kind}`, at: [x + (ridge === "x" ? (e * long) / 2 : 0), y, z + (ridge === "z" ? (e * long) / 2 : 0)], r: turn + (e < 0 ? Math.PI : 0), s: [k, sy, 1], tint });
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
/** A rolled edge, a recessed band with mint marks and a raised enamel face. */
const coin = (x: number, y: number, z: number, r: number, c = "#e3982c", face = "#ffe28a"): Put[] => [
  disc(x, y, z, r, 0.24, c), disc(x, y, z + 0.11, r * 0.94, 0.05, mix(c, "#552b22", 0.24)),
  disc(x, y, z + 0.15, r * 0.73, 0.07, face),
  ...Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    return box(x + Math.sin(a) * r * 0.84, y + (Math.cos(a) * 0.84 - 0.05) * r, z + 0.15, r * 0.065, r * 0.1, 0.04, face, [0, 0, -a]);
  }),
];
const ringAt = (at: V3, r: number, c: string, turn: number | V3 = 0): Put => ({ p: "@ring", at, r: turn, s: r, tint: { flat: c } });
const ball = (x: number, y: number, z: number, r: number, c: string): Put => ({ p: "@ball", at: [x, y, z], s: r, tint: { flat: c } });
/** A price chart of candles, each `[low, high]` in metres above `y`. Green ones went up. */
const candles = (list: [lo: number, hi: number, up: boolean][], x: number, step: number, y: number, z: number, w = step * 0.56): Put[] => list.flatMap(([lo, hi, up], i): Put[] => { const c = up ? "#34b27b" : "#e8506e"; return [box(x + i * step, y + lo, z, w, hi - lo, w, c), box(x + i * step, y + lo - 0.28, z, 0.1, hi - lo + 0.56, 0.1, c)]; });
/** Brass-fitted order board. Opposing orders meet at the centre of the market board. */
const panel = (x: number, y: number, z: number, w: number, h: number, rows: [k: number, c: string][], r = 0): Put[] => {
  const put = (dx: number, dy: number, dz: number, bw: number, bh: number, bd: number, c: string) =>
    box(x + Math.cos(r) * dx + Math.sin(r) * dz, y + dy, z - Math.sin(r) * dx + Math.cos(r) * dz, bw, bh, bd, c, r);
  const row = (h - 0.4) / rows.length, split = rows.length === 6;
  const board = [
    put(0, 0, 0, w + 0.4, h + 0.26, 0.26, "#4b3052"), put(0, 0.07, 0.12, w + 0.24, h + 0.12, 0.1, BRASS),
    put(0, 0.16, 0.17, w, h - 0.06, 0.08, "#18233e"),
  ];
  for (const k of SIDES) {
    board.push(put(k * w * 0.36, 0.1 - y, -0.05, 0.21, y, 0.24, TIMBER),
      put(k * w * 0.36, 0.1 - y, 0, 0.57, 0.2, 0.62, BRASS),
      put(k * (w / 2 + 0.09), -0.08, 0, 0.14, h + 0.42, 0.36, BRASS));
    for (const a of [0.07, h + 0.19]) board.push(put(k * (w / 2 + 0.09), a, 0, 0.32, 0.12, 0.42, IVORY));
  }
  for (let i = 1; i < 8; i++) board.push(put((i - 4) * w * 0.115, 0.25, 0.22, 0.025, h - 0.24, 0.03, i === 4 && split ? BRASS : "#415274"));
  rows.forEach(([k, c], i) => {
    const side = split && i < rows.length / 2 ? -1 : 1, length = k * w * (split ? 0.54 : 0.88);
    const start = split ? side * 0.09 : -w * 0.44, base = 0.32 + (rows.length - 0.8 - i) * row;
    board.push(put(start + side * length / 2, base, 0.25, length, row * 0.6, 0.06, c),
      put(start + side * length, base, 0.29, 0.08, row * 0.6, 0.04, mix(c, "#ffffff", 0.65)));
  });
  return board;
};

const IVORY = "#fff0ce", BRASS = "#e6ae57", INK = "#224e59";
const SIDES = [-1, 1];

/** A greenhouse roof. A single sheet per slope leaves the glass clear, even looking through several shops.
 *  The ribs, ridges and trim all share the building's flat colour batch. */
function canopy(o: Put[], p: Place) {
  const { W, D } = frame(p), { h, out } = frontOf(p);
  const market = p.key === "verex", centre = W > 12 ? (market ? 9.2 : 7.6) : W;
  const rise = market ? 5 : p.shape === "hall" ? 4.4 : 4;
  const glass = mix(p.roof, "#c4ffff", 0.28), edge = mix(p.roof, INK, 0.62);
  const bay = (x: number, w: number, high: number, front: number) => {
    const back = -D / 2 - 0.35, long = front - back, mid = (front + back) / 2;
    const slope = Math.atan2(high, w / 2), span = Math.hypot(high, w / 2);
    const ribs = Math.ceil(long / 2.25);
    o.push({ p: "@prism", at: [x, h, mid], s: [w, high, long], as: { flat: "pane" }, tint: { flat: glass } },
      box(x, h + high - 0.13, mid, 0.35, 0.24, long + 0.32, edge),
      box(x, h + high + 0.1, mid, 0.24, 0.08, long + 0.36, BRASS));
    for (const k of SIDES) {
      const rot: V3 = [0, 0, -k * slope], cx = x + k * w / 4, cy = h + high / 2;
      for (let i = 0; i <= ribs; i++) {
        const thick = i === 0 || i === ribs ? 0.23 : 0.095;
        o.push(box(cx, cy - thick / 2, back + i * long / ribs, span + 0.13, thick, thick, edge, rot));
      }
      // Longitudinal glazing bars, a projecting ivory verge and its brass cap.
      if (high > 3) o.push(box(cx, cy - 0.04, mid, 0.09, 0.09, long, edge));
      o.push(box(cx, cy - 0.07, front + 0.15, span + 0.24, 0.14, 0.12, IVORY, rot),
        box(cx, cy + 0.13, front, span + 0.13, 0.07, 0.24, BRASS, rot));
    }
    o.push(box(x, h, front, w + 0.28, 0.26, 0.34, edge),
      box(x, h + 0.1, front + 0.14, w + 0.32, 0.1, 0.16, BRASS));
    if (x === 0) {
      // A jewel in a brass rose window, braced with a fan of mullions.
      const y = h + high * 0.66, z = front + 0.08, r = high * 0.13;
      o.push(box(0, h, front, 0.15, high, 0.15, edge), disc(0, y, z, r, 0.18, edge),
        ringAt([0, y, z + 0.09], r, BRASS), box(0, y - r * 0.38, z + 0.11, r * 0.76, r * 0.76, 0.08, IVORY, [0, 0, Math.PI / 4]),
        box(0, y - r * 0.22, z + 0.17, r * 0.44, r * 0.44, 0.08, p.trim, [0, 0, Math.PI / 4]));
      const brace = Math.hypot(w * 0.3, high * 0.66);
      for (const k of SIDES) {
        o.push(box(k * w * 0.15, h + high * 0.33 - brace / 2, front, 0.09, brace, 0.08, edge,
          [0, 0, k * Math.atan2(w * 0.3, high * 0.66)]));
      }
    }
  };
  if (pavilion(o, p, glass)) return;
  const wing = (W - centre) / 2;
  bay(0, centre, rise, out - 0.4);
  if (!market && wing) for (const k of SIDES) bay(k * (centre + wing) / 2, wing, wing * 0.56, D / 2 + 0.45);
}

/** Three glazed walls with a coloured plinth and a rail under the transom. */
function glazed(o: Put[], { W, D, h }: { W: number; D: number; h: number }, glass: string, sill: string) {
  const low = 0.48, wood: Tint = { flat: TIMBER };
  for (const [width, r, cx, cz] of [[W, 0, 0, D / 2], [W, Math.PI, 0, -D / 2], [D, Math.PI / 2, W / 2, 0], [D, -Math.PI / 2, -W / 2, 0]] as const) {
    const at = (a: number, up: number): V3 => [cx + Math.cos(r) * a, up, cz - Math.sin(r) * a], n = Math.max(1, Math.round(width / 2.1)), w = width / n;
    o.push({ p: "@box", at: at(0, h), r, s: [width + 0.3, 0.26, 0.34], tint: wood });
    if (!r) continue;
    o.push({ p: "@pane", at: at(0, low + (h - low) / 2), r, s: [width, h - low, 1], tint: { pane: glass } },
      { p: "@box", at: at(0, low / 2), r, s: [width, low, 0.3], tint: { flat: sill } },
      { p: "@box", at: at(0, low), r, s: [width, 0.14, 0.42], tint: { flat: IVORY } },
      { p: "@box", at: at(0, h * 0.74), r, s: [width, 0.11, 0.14], tint: wood },
      { p: "@box", at: at(0, h - 0.24), r, s: [width + 0.38, 0.22, 0.44], tint: { flat: IVORY } });
    for (let i = 1; i < n; i++) o.push({ p: "@box", at: at(i * w - width / 2, h / 2), r, s: [0.14, h, 0.2], tint: wood });
  }
  for (const kx of SIDES) for (const kz of SIDES) o.push(box((kx * W) / 2, 0, (kz * D) / 2, 0.34, h, 0.34, TIMBER));
}

/** Sloped striped awning, lanterns and pierced brackets over the open entrance. */
function porch(o: Put[], p: Place) {
  const { w, h, z } = frontOf(p), market = p.key === "verex";
  const n = Math.round(w / 0.76) | 1, stripe = w / n, reach = market ? 0.66 : 1;
  const pitch: V3 = [Math.atan2(0.32, reach), 0, 0];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * stripe;
    o.push({ p: "@canvas", at: [x, h, z], s: [stripe, 0.72, reach], tint: { flat: i % 2 ? IVORY : p.trim } });
  }
  if (market) return; // The market has its own portico.
  for (const k of SIDES) {
    const x = k * (w / 2 + (p.shape === "dome" ? 0 : 0.23));
    const lacquer = mix(p.trim, "#252638", 0.49);
    // Stepped plinths, turned brass collars and a carved knee supporting the awning.
    o.push(box(x, 0, z, 0.84, 0.22, 0.84, lacquer), box(x, 0.22, z, 0.69, 0.59, 0.65, IVORY),
      box(x, 0.81, z, 0.77, 0.16, 0.77, BRASS), box(x, 0.97, z, 0.61, h - 1.78, 0.59, lacquer),
      box(x, 1.05, z + 0.3, 0.32, h - 1.98, 0.08, p.trim),
      box(x, h - 0.61, z, 0.78, 0.46, 0.78, IVORY), box(x, h - 0.81, z, 0.72, 0.2, 0.72, BRASS),
      box(x, h - 1.19, z + 0.47, 0.18, 1.05, 0.17, lacquer, [0.71, 0, 0]),
      diamond(x, h - 1.33, z + 0.36, 0.29, BRASS),
      box(x, h - 0.39, z + 0.52, 0.17, 0.15, 1.33, INK, pitch),
      { p: "lantern_hanging", at: [x, h - 0.51, z + 1.08], s: 1.12 });
    if (p.shape !== "dome") {
      const depth = p.size[2], back = z - depth;
      o.push(box(x, h - 0.09, 0, 0.57, 0.32, depth + 0.76, lacquer),
        box(x, h + 0.18, 0, 0.68, 0.13, depth + 0.8, BRASS),
        box(x, 0, back, 0.52, h, 0.56, lacquer), box(x, h - 0.5, back, 0.68, 0.38, 0.68, IVORY));
    }
  }
}

/** A round (or oval) hall of glass under a glass dome, `rx` by `rz`, with a telescope looking out of the top: the two observatories. */
function rotunda(o: Put[], rx: number, rz: number, h: number, high: number, glass: string, sill: string) {
  const wood: Tint = { flat: TIMBER }, edge = Math.sin(ROUND_GAP) * rx, front = Math.cos(ROUND_GAP) * rz;
  o.push({ p: "@arc", at: [0, h / 2 + 0.2, 0], s: [rx, h - 0.4, rz], tint: { pane: glass } }, { p: "@arcband", at: [0, 0.22, 0], s: [rx + 0.06, 0.44, rz + 0.06], tint: { flat: sill } }, { p: "@hoop", at: [0, h, 0], s: [rx + 0.1, 0.3, rz + 0.1], tint: wood }, { p: "@dome", at: [0, h, 0], s: [rx, high, rz], tint: { pane: glass } });
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2, x = Math.sin(a) * rx, z = Math.cos(a) * rz; if (Math.min(a, Math.PI * 2 - a) > ROUND_GAP + 0.15) o.push(box(x, 0, z, 0.18, h, 0.18, TIMBER, a)); }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, r = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / rz); o.push({ p: "@arch", at: [0, h, 0], r: a, s: [r, high, (rx + rz) / 2], tint: wood }); }
  for (const k of [-1, 1]) o.push(box(k * edge, 0, front, 0.34, h, 0.34, TIMBER)); // 트인 앞의 두 기둥과 그 위의 들보
  o.push(box(0, h - 0.13, front, edge * 2 + 0.34, 0.26, 0.34, TIMBER));
  const tilt: V3 = [0.6, 0, -0.62], tube = (m: number, r: number, long: number, c: string): Put => { const e = Math.sin(0.62), k = Math.cos(0.62); return { p: "@drum", at: [m * e, h + high * 0.62 + m * k * Math.cos(0.6), m * k * Math.sin(0.6)], r: tilt, s: [r, long, r], tint: { flat: c } }; };
  o.push(tube(0.6, 0.34, 3.4, "#ffe9b0"), tube(2.2, 0.46, 0.5, sill), tube(-1, 0.42, 0.4, "#7a5a3a"));
}

export function shopOf(p: Place): Put[] {
  const { W, D } = frame(p), f = D / 2, h = eaves(p), o: Put[] = [];
  const floor = mix(p.color, IVORY, 0.42), clear = mix(p.roof, "#bdfffc", 0.65);
  if (p.shape === "dome") {
    o.push({ p: "@drum", at: [0, 0.05, 0], s: [W / 2 - 0.05, 0.1, f - 0.05], tint: { flat: floor } });
    rotunda(o, W / 2, f, h, W > 10 ? 4.4 : 4, clear, p.roof);
  } else {
    o.push({ ...box(0, 0, 0, W - 0.1, 0.1, D - 0.1, floor), as: { flat: "terrazzo" } },
      box(0, 0.018, f, W, 0.1, 0.44, IVORY), box(0, 0.11, f + 0.07, W - 0.6, 0.03, 0.1, BRASS));
    glazed(o, { W, D, h }, clear, p.trim);
    canopy(o, p);
    if (p.shape === "greenhouse") {
      // The original lattice walls and ivy of the DeFi conservatory have glass behind them.
      storey(o, { W, D, y: 0, h, walls: "plaster", front: [], side: Array(4).fill("grid"), back: Array(5).fill("grid") }, { plaster: IVORY });
      for (const k of SIDES) o.push({ p: "Prop_Vine1", at: [k * (W / 2 - 0.5), h, f + 0.14], s: 0.94 });
    }
  }
  porch(o, p);
  for (const k of SIDES) {
    const x = k * (p.shape === "dome" ? W * 0.42 : W / 2 - 0.3);
    o.push({ p: "potted", at: [x, 0, f + 0.75], s: 4 },
      { p: "flowers", at: [x, 0.43, f + 0.96], r: k * 0.7, s: 0.62 });
  }
  if (p.key === "verex") o.push(...crown(W, h, f));
  if (p.key === "townhall") o.push(...belfry(h + 4.6));
  o.push(...(SHOW[p.key]?.({ W, D, f }) ?? []));
  return o;
}
export const ANSWERS = [
  { side: -1, text: "YES", color: "#13795e" },
  { side: 1, text: "NO", color: "#c03559" },
];

/** Verex: gilded columns, two pennants and a velvet runner. */
function crown(W: number, h: number, f: number): Put[] {
  const o: Put[] = [], z = f + 0.55, enamel = "#52409c", gold = "#ffcc64";
  for (const k of [-0.5, -0.27, 0.27, 0.5]) {
    const x = k * W;
    o.push(box(x, 0, z, 1.12, 0.32, 1.12, IVORY),
      { p: "@drum", at: [x, h / 2, z], s: [0.36, h - 0.5, 0.36], tint: { flat: BRASS } },
      box(x, h - 0.32, z, 1, 0.34, 1, IVORY));
    for (const y of [0.48, h - 0.48]) {
      o.push({ p: "@drum", at: [x, y, z], s: [0.46, 0.24, 0.46], tint: { flat: enamel } },
        { p: "@drum", at: [x, y, z], s: [0.5, 0.1, 0.5], tint: { flat: gold } });
    }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      o.push(box(x + 0.36 * Math.sin(a), 0.61, z + 0.36 * Math.cos(a), 0.09, h - 1.22, 0.06, gold, a));
    }
  }
  o.push(box(0, h, z, W + 1.2, 0.3, 1.2, enamel), box(0, h + 0.22, z, W + 1.35, 0.11, 1.35, gold));
  for (const { side, color } of ANSWERS) {
    const x = side * W * 0.385;
    o.push(box(x, 1.8, z + 0.07, 2.06, h - 2.6, 0.08, color),
      { p: "@prism", at: [x, 1.8, z + 0.07], r: [0, 0, Math.PI], s: [2.06, 0.64, 0.08], tint: { flat: color } },
      box(x, h - 0.86, z + 0.07, 2.5, 0.13, 0.15, gold),
      box(x, 1.8, z + 0.13, 0.34, 0.34, 0.05, gold, [0, 0, Math.PI / 4]));
    for (const k of SIDES) o.push(box(x + k * 0.96, 1.8, z + 0.12, 0.07, h - 2.73, 0.04, gold));
    const pole = side * W * 0.47;
    o.push(box(pole, h + 0.3, f + 0.2, 0.12, 3.4, 0.12, INK), ball(pole, h + 3.75, f + 0.2, 0.18, gold),
      { p: "@prism", at: [pole, h + 2.89, f + 0.2], r: [0, 0, -side * Math.PI / 2], s: [1.36, 1.89, 0.08], tint: { flat: "#7b61e0" } },
      box(pole + side * 0.54, h + 2.7, f + 0.2, 0.38, 0.38, 0.12, gold, [0, 0, Math.PI / 4]));
  }
  // Keep the rug above the inlaid district stripe at the threshold.
  o.push(box(0, 0.049, f + 5.2, 5, 0.03, 9.2, enamel), box(0, 0.079, f + 5.2, 4.2, 0.012, 9.2, "#8065d7"),
    box(0, 0.092, f + 9.57, 4.8, 0.014, 0.14, gold));
  for (const k of SIDES) {
    o.push(box(k * 2.32, 0.079, f + 5.2, 0.14, 0.02, 9.2, gold));
    for (let i = 0; i < 8; i++) {
      o.push(box(k * 1.88, 0.092, f + 1.14 + i * 1.12, 0.24, 0.012, 0.24, gold, Math.PI / 4));
    }
  }
  return o;
}

/** A wooden bridge that arches from `x0` to `x1`, `high` over its ends at `y`. */
export const archOf = (x0: number, x1: number, y: number, high: number, z: number, deep: number): Put[] => { const n = 9, w = (x1 - x0) / n, up = (k: number) => Math.sin(k * Math.PI) * high, lean = (k: number): V3 => [0, 0, Math.atan2(Math.cos(k * Math.PI) * Math.PI * high, x1 - x0)]; return Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n, x = x0 + k * (x1 - x0); return [box(x, y + up(k), z, w * 1.15, 0.12, deep, i % 2 ? "#c98d52" : "#b97a42", lean(k)), ...[-1, 1].flatMap((s) => [box(x, y + up(k) + 0.1, z + s * deep * 0.48, 0.07, 0.42, 0.07, TIMBER), box(x, y + up(k) + 0.48, z + s * deep * 0.48, w * 1.2, 0.08, 0.08, TIMBER, lean(k))])]; }).flat(); };
/** The Town Hall's little bell tower, astride the ridge of its roof at `y`. */
const belfry = (y: number): Put[] => [
  box(0, y - 1.1, 0, 1.9, 1.3, 1.9, "#fff6e2"), box(0, y + 0.16, 0, 2.2, 0.16, 2.2, TIMBER), ...[-0.75, 0.75].flatMap((x) => [-0.75, 0.75].map((z) => box(x, y + 0.3, z, 0.2, 1.7, 0.2, TIMBER))), box(0, y + 1.95, 0, 2.2, 0.16, 2.2, TIMBER),
  { p: "@cone", at: [0, y + 2.8, 0], r: Math.PI / 4, s: [1.75, 1.45, 1.75], tint: { flat: "#5f8f6a" } }, box(0, y + 1.6, 0, 0.1, 0.4, 0.1, "#8a5a36"), { p: "@cone", at: [0, y + 1.15, 0], s: [0.52, 0.85, 0.52], tint: { flat: "#f2c230" } }, ball(0, y + 0.72, 0, 0.16, "#c9a24a"),
  box(0, y + 3.4, 0, 0.09, 1.5, 0.09, "#8a5a36"), box(0.55, y + 4.2, 0, 1, 0.62, 0.05, "#e0604a"),
];

/** Shop displays share the sign's gilt border and the diamond in the rose window. */
const curved = (...args: Parameters<typeof box>): Put => ({ ...box(...args), p: "@roundBox" });
const diamond = (x: number, y: number, z: number, size: number, c: string) =>
  box(x, y - size / 2, z, size, size, 0.05, c, [0, 0, Math.PI / 4]);
const token = (x: number, y: number, z: number, r: number, c = "#d88b23", face = "#ffe28a"): Put[] => [
  ...coin(x, y, z, r, c, face), diamond(x, y, z + 0.2, r * 0.75, c), diamond(x, y, z + 0.24, r * 0.37, IVORY),
];
const plinth = (x: number, z: number, w: number, h: number, d: number, c: string): Put[] => [
  box(x, 0.1, z, w, 0.12, d, mix(c, INK, 0.5)), box(x, 0.22, z, w - 0.16, h - 0.22, d - 0.12, c),
  box(x, h - 0.04, z, w, 0.06, d, BRASS), box(x, h + 0.02, z, w + 0.04, 0.08, d + 0.04, IVORY),
];
/** Trimmed shop counter, with the original wooden worktop and props seated at 1.2 m. */
function counter(x: number, z: number, w: number, depth: number, c: string): Put[] {
  const front = z + depth / 2;
  return [
    { p: "table_long", at: [x, 0.1, z], r: Math.PI / 2, s: [depth / 2, 1.1, w / 4] },
    box(x, 0.16, front - 0.16, w - 0.22, 0.82, 0.14, mix(c, INK, 0.55)),
    box(x, 0.26, front - 0.08, w - 0.52, 0.57, 0.08, c),
    ...[0.16, 0.88].map((y) => box(x, y, front - 0.09, w - 0.1, 0.08, 0.16, BRASS)),
    ...SIDES.map((k) => box(x + k * w * 0.29, 0.22, front - 0.05, 0.08, 0.68, 0.13, BRASS)),
    diamond(x, 0.55, front - 0.025, 0.32, BRASS), diamond(x, 0.55, front + 0.01, 0.16, IVORY),
  ];
}

/** What stands inside each glass shop, big enough to tell from the square what it does. */
const SHOW: Record<string, (a: At) => Put[]> = {
  // 예측 시장: 예(초록)와 아니요(빨강)가 맞서는 큰 호가판, 주문을 받는 탁자
  verex: () => [
    ...panel(0, 1.5, -2.4, 8.4, 3.1, [[0.62, "#41dcac"], [0.48, "#41dcac"], [0.3, "#41dcac"], [0.36, "#ff698b"], [0.55, "#ff698b"], [0.74, "#ff698b"]]),
    ...ANSWERS.flatMap(({ side, color }): Put[] => [
      ...counter(side * 3.9, 1.6, 4.4, 1.6, color),
      { p: "coin_stack_medium", at: [side * 3.9 + 0.3, 1.2, 1.6], s: 0.9 },
      { p: "lamp_table", at: [side * 2.35, 1.2, 1.52], s: 1.08 },
      ...token(side * 6, 1.3, -2.4, 1.05, color, mix(color, "#ffffff", 0.58)),
    ]),
  ],
  // 거래소: 왼쪽은 두 층을 뚫고 오르는 주가(주식 창구), 오른쪽은 두 돈과 서로 오가는 화살표(코인 창구)
  exchange: () => [
    ...candles([[0, 1.2, true], [0.7, 2.1, true], [1.2, 1.9, false], [1.4, 3.2, true], [2.4, 4.3, true], [3.2, 5, true]], -5.5, 0.86, 0.42, -1.4),
    ...plinth(-3.35, -1.4, 5.4, 0.32, 1.2, "#5b9fe3"), box(0, 0.1, -1.4, 0.18, 3.4, 2.2, "#fff6e2"),
    ...token(1.75, 1.7, -1.3, 1.1, "#d9467a", "#ffc0d6"), ...token(5.35, 1.7, -1.3, 1.1, "#317bd1", "#bfe0ff"),
    ...[1.75, 5.35].flatMap((x) => plinth(x, -1.3, 1.6, 0.5, 1.1, "#2fa58a")),
    ...([[1, 2.2, "#e06a92"], [-1, 1.25, "#4da3ff"]] as const).flatMap(([k, y, c]): Put[] => [box(3.55 - k * 0.17, y - 0.12, -1.3, 0.95, 0.24, 0.24, c), { p: "@cone", at: [3.55 + k * 0.52, y, -1.3], r: [0, 0, (-k * Math.PI) / 2], s: [0.34, 0.46, 0.34], tint: { flat: c } }])],
  // 증권사: 주문을 받는 책상과 서류 가방
  jbroker: () => [...panel(0, 1.5, -2, 4.6, 2, [[0.8, "#8fc6f5"], [0.5, "#34b27b"], [0.66, "#e8506e"]]),
    ...counter(0, 0.3, 3, 1.4, "#4576aa"), { p: "trunk_medium_A", at: [-0.7, 1.2, 0.3], s: 0.95 }, { p: "coin_stack_small", at: [0.9, 1.2, 0.3], s: 0.9 }],
  // 수탁기관: 둥근 금고 문과 상자
  jcustody: () => [
    curved(0, 0.1, -1.9, 4.8, 3.5, 0.9, "#40506a"), curved(0, 0.24, -1.45, 4.45, 3.22, 0.18, "#849dbd"),
    disc(0, 1.85, -1.34, 1.5, 0.24, "#253753"), disc(0, 1.85, -1.19, 1.37, 0.2, "#607fa3"),
    ringAt([0, 1.85, -1.08], 1.13, "#dce9f6"), ringAt([0, 1.85, -0.78], 0.65, BRASS),
    ...[0, 1, 2].map((i) => box(0, 1.78, -0.8, 1.64, 0.14, 0.14, "#ffdf7a", [0, 0, i * Math.PI / 3])),
    disc(0, 1.85, -0.85, 0.3, 0.65, "#384666"), disc(0, 1.85, -0.5, 0.21, 0.1, BRASS),
    ...[0.84, 2.53].flatMap((y) => [box(1.51, y, -1.24, 0.79, 0.47, 0.37, "#414d69"), box(1.76, y + 0.12, -1.06, 0.55, 0.22, 0.13, BRASS)]),
    ...SIDES.map((k): Put => ({ p: "chest", at: [k * 2.2, 0.1, 0.5], r: -k * 0.24, s: 1.05 })),
  ],
  // 발행사: 주식 한 주마다 코인 하나
  jbacked: () => [-2, 0, 2].flatMap((x): Put[] => [...plinth(x, -1.1, 1.5, 0.8, 1.1, "#f07059"),
    ...[0, 1, 2].map((i) => box(x, 0.9 + i * 0.13, -1.1, 1.15, 0.13, 0.85, i % 2 ? "#ffe9b0" : "#ffffff", i * 0.11 - 0.1)),
    box(x, 0.9, -0.61, 0.24, 0.39, 0.09, "#b43350"), ...token(x, 2.15, -1.1, 0.62)]),
  // 타운 홀: 왼쪽부터 법전과 저울(법률), 커다란 카드(정산), 금화(은행), 지구본과 시세(시장 지도)
  townhall: () => [
    box(-5.6, 0.1, -1.2, 1.3, 0.3, 1.1, "#7a5a3a"), box(-5.6, 0.3, -1.2, 0.18, 2.5, 0.18, "#c9a24a"), box(-5.6, 2.6, -1.2, 2.3, 0.14, 0.14, "#c9a24a"), ball(-5.6, 2.9, -1.2, 0.18, "#c9a24a"),
    ...[-1.05, 1.05].flatMap((x): Put[] => [box(x - 5.6, 1.5, -1.2, 0.05, 1.1, 0.05, "#c9a24a"), { p: "@drum", at: [x - 5.6, 1.45, -1.2], s: [0.46, 0.12, 0.46], tint: { flat: "#e8c66a" } }]), ...["#5f8f6a", "#b5532f", "#5b7fd6", "#8d6aa6", "#d8a23f"].map((c, i) => box(-6.2 + i * 0.3, 0.1, 0.7, 0.26, 1.2 + (i % 2) * 0.2, 0.9, c)),
    ...plinth(-1.85, -1.4, 2.4, 0.4, 1.3, "#d9774f"), box(-1.85, 0.5, -1.35, 0.3, 0.5, 0.3, "#8a5a36"), curved(-1.85, 0.95, -1.3, 2.3, 1.45, 0.12, "#5b7fd6"), box(-1.85, 1.85, -1.22, 2.3, 0.28, 0.06, "#232a44"), box(-2.4, 1.2, -1.22, 0.5, 0.34, 0.06, "#ffd84d"),
    ...token(1.85, 1.75, -1.4, 1.15), ...plinth(1.85, -1.4, 1.9, 0.5, 1.1, "#d9774f"), { p: "coin_stack_medium", at: [2.9, 0.1, 0.2], s: 0.85 },
    ball(5.3, 1.9, -1.3, 0.85, "#5b9fe3"), ringAt([5.3, 1.9, -1.3], 1.1, "#f2c230", [0.4, 0.5, 0]), { p: "@cone", at: [5.3, 0.55, -1.3], s: [0.75, 1, 0.75], tint: { flat: "#8a5a36" } }, ...candles([[0, 0.7, true], [0.4, 1.2, true], [0.7, 1, false], [0.9, 1.8, true]], 5, 0.42, 0.5, 0.5, 0.24),
    ...[-3.7, 0, 3.7].map((x) => box(x, 0.1, -1.6, 0.16, 2.6, 2, "#fff6e2"))],
  // 스토어: 선반의 상자들과 당근
  store: () => [
    ...[0.9, 2, 3.1].flatMap((y, j): Put[] => [
      box(0, y, -2, 5.6, 0.12, 0.9, "#a8693c"), box(0, y + 0.08, -1.55, 5.6, 0.04, 0.05, BRASS),
      ...[-2.2, -1.1, 0, 1.1, 2.2].filter((_, i) => (i + j) % 4 !== 3).flatMap((x, i) => {
        const c = ["#5b9fe3", "#f2b632", "#e8506e", "#6fcb84", "#a99be3"][(i + j * 2) % 5], h = 0.43 + ((i + j) % 3) * 0.1;
        return [box(x, y + 0.12, -2, 0.72, h, 0.6, c), box(x, y + 0.12 + h, -2, 0.8, 0.12, 0.66, mix(c, "#ffffff", 0.3)),
          box(x, y + 0.12, -2, 0.13, h + 0.14, 0.68, IVORY)];
      }),
    ]),
    ...SIDES.map((k) => box(k * 2.8, 0.1, -2, 0.14, 3.7, 0.9, "#a8693c")),
    { p: "crate_carrots", at: [-2.2, 0.1, 1], s: 1 }, { p: "pumpkin_orange", at: [2.3, 0.1, 1.1], s: 1.2 },
  ],
  // 지갑과 브릿지: 왼쪽은 두 체인을 잇는 다리와 그 위의 동전, 오른쪽은 카드가 꽂힌 커다란 지갑
  wallet: () => [
    ...([[-4.7, "#5b8fe8"], [-1, "#49bd8d"]] as const).flatMap(([x, c]) => [
      ...plinth(x, -1.2, 1.23, 1.24, 1.6, c), diamond(x, 0.7, -0.45, 0.43, IVORY), diamond(x, 0.7, -0.41, 0.21, c),
    ]),
    ...archOf(-4.25, -1.45, 1.2, 0.9, -1.2, 1), ...token(-2.85, 2.85, -1.2, 0.52), box(0.3, 0.1, -1.4, 0.18, 3, 2.4, IVORY),
    ...plinth(3, -1.1, 3.4, 0.5, 1.7, "#3fae93"),
    ...["#309fe0", "#ffbd44", "#f75976"].map((c, i) => curved(2.65 + i * 0.32, 1.82 + i * 0.08, -1.39 + i * 0.14, 1.95, 1.13, 0.09, c, [0, 0, (1 - i) * 0.25])),
    // Leather fold, contrast piping, saddle stitches and a two-part brass snap.
    curved(3, 0.6, -1.15, 3, 1.8, 0.83, "#6b332a"), curved(3, 0.64, -0.82, 2.96, 1.7, 0.32, "#dc8551"),
    curved(3, 0.75, -0.72, 2.75, 1.47, 0.22, "#a74c2c"),
    ...Array.from({ length: 13 }, (_, i) => box(1.8 + 0.2 * i, 2.04, -0.59, 0.11, 0.045, 0.06, "#ffdb99")),
    diamond(2.46, 1.44, -0.6, 0.46, BRASS), diamond(2.46, 1.44, -0.56, 0.23, IVORY),
    curved(4.02, 1.17, -0.63, 1.08, 0.59, 0.35, "#dd8947"), disc(3.85, 1.46, -0.43, 0.22, 0.09, "#804432"),
    disc(3.85, 1.46, -0.35, 0.17, 0.09, "#ffda73"),
  ],
  // 체인 전망대: 고리로 이어진 블록 셋
  chains: () => ["#478bdd", "#e99b2a", "#39b387"].flatMap((c, i): Put[] => {
    const x = (i - 1) * 3.3, y = 0.9 + (i % 2) * 0.35;
    return [
      ...plinth(x, -0.8, 1.19, y - 0.1, 1.19, INK), curved(x, y, -0.8, 1.7, 1.7, 1.7, c),
      box(x, y + 0.29, 0.06, 1.12, 1.12, 0.09, IVORY), diamond(x, y + 0.85, 0.12, 0.62, c),
      diamond(x, y + 0.85, 0.16, 0.3, IVORY),
      ...(i === 2 ? [] : [ringAt([x + 1.3, 1.98, -0.8], 0.44, BRASS), ringAt([x + 2, 1.98, -0.8], 0.44, "#586f91", [Math.PI / 2, 0, 0])]),
    ];
  }),
  // 디파이 온실: 자라는 나무와 꽃
  defi: () => [{ p: "tree3", at: [2.6, 0.1, -1.6], s: 0.86, tint: { leaf: "#7fd06a" } }, { p: "maple1", at: [-2.4, 0.1, -1.6], s: 0.36, tint: { blossom: "#f7a8c4" } }, { p: "bushflower", at: [-3.6, 0.1, 2.6], s: 1.2, tint: { leaf: "#6fcb84" } }, { p: "bushflower", at: [3.7, 0.1, 2.5], s: 1.2, tint: { leaf: "#8fdc6b" } }, { p: "flowers", at: [2, 0.1, 3.6] }, { p: "flower1", at: [-2, 0.1, 3.7] }],
  // 에이전트 공방: 왼쪽은 시세를 보며 베렉스에서 사는 매매 창구, 오른쪽은 스토어의 물건을 사 오는 쇼핑 창구. 로봇은 Buildings.tsx 가 세운다
  agent: () => [
    ...candles([[0.4, 1.4, false], [0.2, 1, true], [0.7, 1.9, true], [1.4, 2.1, false], [1.5, 3, true]], -4.5, 0.86, 0.5, -3.1),
    ...counter(-2.75, 0.6, 2.55, 1.3, "#bf4764"), { p: "coin_stack_medium", at: [-3.5, 1.2, 0.6], s: 0.85 }, box(0, 0.1, -1.6, 0.18, 2.6, 4, IVORY),
    ...panel(2.75, 1.5, -3.2, 3.8, 1.9, [[0.7, "#8fd98a"], [0.45, "#f8d648"], [0.85, "#8fc6f5"]]),
    ...counter(2.75, 0.6, 2.55, 1.3, "#ed7e36"), ...["#5b9fe3", "#f2b632", "#e8506e"].map((c, i) => box(2.75 + i * 0.5, 1.2, 0.6, 0.42, 0.36 + (i % 2) * 0.16, 0.42, c)), { p: "crates_stacked", at: [4.6, 0.1, -1.9], s: 0.7 }],
};
