import { frame, type Place } from "./places";
import { MODELS, VILLAGE, WALL as CREAM, shellOf } from "./village";
import type { V3 } from "./art";
import type { Put, Slot, Tint } from "./pieces";

// J-Town 의 집 짓기. 벽 한 칸, 창문, 덧문, 지붕을 부품 상자(pieces.ts)에서 꺼내 층층이 쌓는다. 모든 집은 문이 +z 를 보고, 가운데가 (0, 0) 이다.
// 집마다 벽(plaster) · 기와(tiles) · 덧문과 문(paint)의 색이 다르다. 색은 places.ts 에 있다.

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
const spire = (out: Put[], w: number, y: number, tint: Tint, x = 0, z = 0, tall = 1) => out.push({ p: "Roof_Tower_RoundTiles", at: [x, y, z], s: [(w / 4.7), (w / 4.7) * tall, w / 4.7], tint });
const vines = (out: Put[], ...at: [p: string, x: number, y: number, z: number, r?: number, s?: number][]) => { for (const [p, x, y, z, r = 0, s = 1.2] of at) out.push({ p: `Prop_${p}`, at: [x, y, z], r, s, tint: { vine: "#7fc25a" } }); };

const mix = (a: string, b: string, k: number) => { const n = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), [p, q] = [n(a), n(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
export const tintOf = (l: Look): Tint => ({ plaster: mix(l.wall, "#ffffff", 0.12), tiles: l.roof, paint: l.trim, stones: mix(l.wall, "#f3ebe0", 0.55), brick: mix(l.wall, "#efe6da", 0.5) });

/** A house with a shop on the ground floor and a room above it that leans out over the street. `flip` sets the ridge along the street. */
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

/** The gate between the square and Verex Street: two towers with a covered bridge between them. Its middle is at (0, 0). */
export function gatehouse(look: Look): Put[] {
  const o: Put[] = [], t = tintOf(look);
  for (const x of [-6.15, 6.15]) {
    storey(o, { W: 2.5, D: 2.5, y: 0, h: 3.5, walls: "stones", front: ["plain"], side: ["plain"], x }, t);
    storey(o, { W: 2.5, D: 2.5, y: 3.5, h: 3, walls: "plaster", front: ["thin"], side: ["plain"], x }, t);
    spire(o, 2.9, 6.5, t, x);
    vines(o, ["Vine1", x - 0.3, 5, 1.35], ["Vine2", x + 0.2, 4.4, -1.35, Math.PI]);
  }
  o.push({ p: "Floor_WoodDark", at: [0, 6.02, 0], s: [5, 1, 0.95], r: [Math.PI, 0, 0] });
  for (const x of [-4.7, 4.7]) o.push({ p: "Roof_Support2", at: [x, 6, 0], r: x < 0 ? Math.PI / 2 : -Math.PI / 2, s: [2, 1.7, 1.7] });
  storey(o, { W: 9.8, D: 1.8, y: 6, h: 2, walls: "plaster", front: ["left", "plain", "plain", "right"], side: [], x: 0 }, t);
  roof(o, { W: 10, D: 2, y: 8, rise: 1.7, ridge: "x" }, t);
  return o;
}

/* ── the shops ── */

const flags = (o: Put[], p: string, xs: number[], y: number, z: number, s = 1) => { for (const x of xs) o.push({ p, at: [x, y - 3.73 * s, z - 0.36 * s], s }); };

export function shopOf(p: Place): Put[] {
  const sh = shellOf(p.key);
  if (p.shape === "gate" && VILLAGE.on) return [{ p: "jp:torii2", s: [2.15, 2.1, 2.1], tint: { wall: CREAM } }]; // 정산 문: 붉은 기둥의 큰 문, 쇠창살 문짝은 Buildings.tsx
  if (sh) { // 산 모델로 지은 마을 집 (village.ts). 둥근 탑은 Buildings.tsx 가 그리고, 서양 깃발과 덩굴은 걸지 않는다
    const { W, D } = frame(p), f = D / 2, o: Put[] = [];
    if (!("drum" in sh)) { const m = MODELS[sh.m], [sx, sy, sz] = sh.s; o.push({ p: `jp:${sh.m}`, at: [-(m.mid ?? 0) * sx, 0, f - m.front * sz], s: [sx, sy, sz], tint: { roof: sh.roof, wall: CREAM } }); }
    return [...o, ...(DRESS[p.key]?.({ W, D, f, F: DOOR.floor }) ?? []).filter(({ p: q }) => !q.startsWith("banner") && !q.startsWith("Prop_Vine"))];
  }
  const { W, D } = frame(p), look: Look = { wall: p.color, roof: p.roof, trim: p.trim, accent: p.awning }, t = tintOf(look), f = D / 2, F = DOOR.floor, o: Put[] = [];
  const frameOn = (z: number) => o.push({ p: "DoorFrame_Round_Brick", at: [0, 0, z - 0.05], s: [1.5, 1.3, 1], tint: { rock: "#fff4e4" } });
  switch (p.shape) {
    case "hall": { // 큰 홀: 길을 따라 놓인 지붕 한가운데에 박공 하나가 문 위로 솟는다
      const side: Cell[] = D > 9 ? ["thin", "wide", "wide", "thin"] : ["wide", "wide"], n = Math.max(1, Math.round((W - DOOR.cell) / 2 / 2.2)), wing = (c: Cell) => Array<Cell>(n).fill(c), up = 3.3, big = W > 13;
      storey(o, { W, D, y: 0, h: F, walls: "stones", front: [...wing("wide"), "door", ...wing("wide")], side }, t);
      storey(o, { W, D, y: F, h: up, walls: "plaster", front: [...wing("flat"), "plain", ...wing("flat")], side: D > 9 ? ["left", "flat", "flat", "right"] : ["left", "right"] }, t);
      roof(o, { W: W + 0.2, D: D + 0.2, y: F + up, rise: big ? 5.4 : 4.2, ridge: "x" }, t);
      const gw = big ? 7 : 5.2, gd = D / 2 + 1; // 문 위의 박공
      storey(o, { W: gw, D: gd, y: F, h: up, walls: "plaster", front: big ? ["left", "plain", "right"] : ["left", "right"], side: ["plain", "plain"], z: f + 0.8 - gd / 2 }, t);
      jetty(o, gw, F, f, f + 0.8, [-gw / 2 + 0.2, -1.6, 1.6, gw / 2 - 0.2]);
      roof(o, { W: gw + 0.2, D: gd + 1, y: F + up, rise: big ? 4.6 : 3.7, ridge: "z", z: f + 0.8 - gd / 2 - 0.5 }, t);
      frameOn(f);
      o.push({ p: "Prop_Chimney", at: [-W * 0.33, F + up + 1.6, -D * 0.2], r: Math.PI / 2, s: 1.15, tint: t }, { p: "Prop_Chimney", at: [W * 0.33, F + up + 1.6, -D * 0.2], r: Math.PI / 2, s: 1.15, tint: t });
      break;
    }
    case "bank": { // 돌로 지은 은행: 기둥 네 개가 박공을 받친다
      storey(o, { W, D, y: 0, h: F, walls: "stones", front: ["thin", "thin", "door", "thin", "thin"], side: ["wide", "wide"] }, t);
      storey(o, { W, D: D + 1, y: F, h: 2.7, walls: "stones", front: ["thin", "plain", "plain", "plain", "thin"], side: ["thin", "thin"], z: 0.5 }, t);
      jetty(o, W, F, f, f + 1, []);
      roof(o, { W: W + 0.2, D: D + 1.4, y: F + 2.7, rise: 4.3, ridge: "z", z: 0.6 }, t);
      for (const x of [-W / 2 + 0.4, -1.9, 1.9, W / 2 - 0.4]) o.push({ p: "pillar", at: [x, 0, f + 0.75], s: [0.75, 0.9, 0.75], tint: { flat: "#fff3e0" }, lift: 2.1 });
      frameOn(f);
      break;
    }
    case "tower": { // 낮은 집 앞에 높은 탑. 문은 탑 아래에 있다
      const w = 5.2, set = 1.2, stone = p.key === "jyse", bd = D - set;
      storey(o, { W, D: bd, y: 0, h: F, walls: "stones", front: ["wide", "plain", "plain", "wide"], side: ["wide", "thin", "wide"], z: -set / 2 }, t);
      storey(o, { W, D: bd, y: F, h: 2.9, walls: "plaster", front: ["flat", "left", "right", "flat"], side: ["left", "flat", "right"], z: -set / 2 }, t);
      roof(o, { W: W + 0.2, D: bd + 0.2, y: F + 2.9, rise: 4, ridge: "x", z: -set / 2 }, t);
      const tz = f - w / 2, tall = stone ? [F, 3.1, 3.1, 2.8] : [F, 3.1, 3.4];
      let y = 0;
      tall.forEach((h, i) => { storey(o, { W: w, D: w, y, h, walls: stone || i === 0 ? "stones" : "plaster", front: i === 0 ? ["thin", "door", "thin"].slice(1, 2) as Cell[] : i === 1 ? ["left", "right"] : i === tall.length - 1 ? ["plain"] : ["thin", "thin"], side: i === 0 ? ["plain", "plain"] : ["thin", "thin"], z: tz }, t); y += h; });
      spire(o, w + 0.3, y, t, 0, tz, stone ? 1.15 : 1);
      frameOn(f);
      break;
    }
    case "dome": {
      if (p.key === "defi") { // 온실: 나무 격자 벽과 유리 지붕
        const g: Cell[] = ["grid", "grid"], glassy: Tint = { ...t, plaster: "#ffffff" };
        storey(o, { W, D, y: 0, h: F, walls: "plaster", front: [...g, "door", ...g], side: ["grid", "grid", "grid", "grid"] }, glassy);
        roof(o, { W: W + 0.2, D: D + 0.2, y: F, rise: 5.2, ridge: "z", glass: true }, t);
        o.push({ p: "tree3", at: [2.6, 0.1, -1.6], s: 0.86, tint: { leaf: "#7fd06a" } }, { p: "maple1", at: [-2.4, 0.1, -1.6], s: 0.36, tint: { blossom: "#f7a8c4" } }, { p: "bushflower", at: [-3.6, 0.1, 2.6], s: 1.2, tint: { leaf: "#6fcb84" } }, { p: "bushflower", at: [3.7, 0.1, 2.5], s: 1.2, tint: { leaf: "#8fdc6b" } }, { p: "flowers", at: [2, 0.1, 3.6] }, { p: "flower1", at: [-2, 0.1, 3.7] });
        frameOn(f);
      } else { // 전망대: 돌탑 위의 둥근 지붕. 둥근 지붕과 망원경은 Buildings.tsx 가 얹는다
        storey(o, { W, D, y: 0, h: F, walls: "stones", front: ["wide", "door", "wide"], side: ["thin", "wide", "thin"] }, t);
        storey(o, { W: W - 0.6, D: D - 0.6, y: F, h: 3, walls: "plaster", front: ["thin", "plain", "thin"], side: ["thin", "flat", "thin"] }, t);
        for (const [r, x, z] of [[0, 0, 1], [Math.PI, 0, -1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0]] as const) for (const u of [-1, 0, 1]) o.push({ p: "Balcony_Cross_Straight", at: [x * (W / 2 - 1.2) + Math.cos(r) * u * 2.5, F + 3.1, z * (D / 2 - 1.2) - Math.sin(r) * u * 2.5], r, s: [1.25, 0.95, 1.1], tint: t });
        o.push({ p: "Floor_WoodDark", at: [0, F + 3.05, 0], s: [W / 2, 1, D / 2] });
        frameOn(f);
      }
      break;
    }
    case "station": { // 역: 뒤쪽 역사 앞으로 승강장 지붕이 나온다
      const bd = D * 0.6, bz = -D / 5, front = D * 0.1, g: Cell[] = ["wide", "thin", "wide"];
      storey(o, { W, D: bd, y: 0, h: F, walls: "stones", front: [...g, "door", ...g], side: ["wide", "wide"], z: bz }, t);
      storey(o, { W, D: bd, y: F, h: 2.2, walls: "plaster", front: ["left", "plain", "left", "right", "plain", "right"], side: ["left", "right"], z: bz }, t);
      roof(o, { W: W + 0.2, D: bd + 0.2, y: F + 2.2, rise: 3.4, ridge: "x", z: bz }, t);
      const n = 7, w = (W + 0.8) / n, deep = f - front; // 승강장 지붕
      for (let i = 0; i < n; i++) o.push({ p: "Roof_Wooden_2x1", at: [-W / 2 - 0.4 + (i + 0.5) * w, F - 0.35, front + 0.05], s: [w / 2.04, 1, (deep + 0.3) / 1.45], tint: { paint: p.roof } });
      for (let i = 0; i <= 4; i++) if (i !== 2) o.push({ p: "Corner_ExteriorWide_Wood", at: [-W / 2 + 0.2 + (i * (W - 0.4)) / 4, 0, f - 0.15], s: [1.1, 1.14, 1.1] });
      storey(o, { W: 4.4, D: 2.4, y: F, h: 3.3, walls: "plaster", front: ["left", "right"], side: ["plain"], z: front - 0.4 }, t); // 시계가 걸리는 가운데 박공
      roof(o, { W: 4.6, D: 4, y: F + 3.3, rise: 2.8, ridge: "z", z: front - 1 }, t);
      frameOn(front);
      break;
    }
    case "office": { // 층마다 창이 늘어선 삼층집
      const row: Cell[] = ["flat", "flat", "flat", "flat"];
      storey(o, { W, D, y: 0, h: F, walls: "stones", front: ["thin", "thin", "door", "thin", "thin"], side: ["wide", "wide"] }, t);
      storey(o, { W, D: D + 0.5, y: F, h: 2.8, walls: "plaster", front: ["flat", "plain", "plain", "flat"], side: ["flat", "flat"], z: 0.25 }, t);
      storey(o, { W, D: D + 1, y: F + 2.8, h: 2.7, walls: "plaster", front: row, side: ["flat", "flat"], z: 0.5 }, t);
      jetty(o, W, F, f, f + 0.5, [-W / 2 + 0.2, -1.5, 1.5, W / 2 - 0.2]); jetty(o, W, F + 2.8, f + 0.5, f + 1, [-W / 2 + 0.2, -W / 4, W / 4, W / 2 - 0.2]);
      roof(o, { W: W + 0.2, D: D + 1.2, y: F + 5.5, rise: 3.7, ridge: "x", z: 0.5 }, t);
      for (const x of [-W / 4, W / 4]) o.push({ p: "Roof_Dormer_RoundTile", at: [x, F + 6, f - 0.7], r: -Math.PI / 2, s: 1.05, tint: t });
      o.push({ p: "Prop_Chimney", at: [W * 0.36, F + 6.8, -1.2], r: Math.PI / 2, s: 1.05, tint: t });
      frameOn(f);
      break;
    }
    case "gate": { // 정산 문: 돌탑 두 개 사이의 돌 아치
      for (const k of [-1, 1]) {
        const x = k * (W / 2 - 0.4);
        storey(o, { W: 2.8, D: 2.8, y: 0, h: 4, walls: "stones", front: ["plain"], side: ["plain"], x }, t); storey(o, { W: 2.8, D: 2.8, y: 4, h: 3.4, walls: "plaster", front: ["thin"], side: ["thin"], x, shutters: true }, t);
        spire(o, 3.1, 7.4, t, x);
      }
      o.push({ p: "arch", at: [0, 0, 0], s: [1.72, 1.5, 1.6], tint: { flat: "#fff4e4" } });
      break;
    }
    default:
      o.push(...house(W, D, look, { flip: p.key === "arcade" || p.key === "wallet", chimney: p.key === "store" ? -1 : p.key === "wallet" ? 0 : 1, walls: p.key === "wallet" || p.key === "arcade" ? "plaster" : "stones" }));
  }
  o.push(...(DRESS[p.key]?.({ W, D, f, F }) ?? []));
  return o;
}

/** What each shop puts outside its door, so you can tell from the street what it does. */
type At = { W: number; D: number; f: number; F: number };
const DRESS: Record<string, (a: At) => Put[]> = {
  verex: ({ W, f, F }) => { const o: Put[] = []; flags(o, "banner_patternA_blue", [-W * 0.3, W * 0.3], F + 3.1, f + 0.15, 0.9); o.push({ p: "bench", at: [-5.4, 0, f + 0.75], s: 1.2 }, { p: "bench", at: [5.4, 0, f + 0.75], s: 1.2 }, { p: "potted", at: [-2, 0, f + 0.6], s: 4 }, { p: "potted", at: [2, 0, f + 0.6], s: 4 }); vines(o, ["Vine1", -W / 2 + 1, 6.6, f + 0.2], ["Vine4", W / 2 - 1, 5.6, f + 0.2]); return o; },
  map: ({ W, f }) => { const o: Put[] = []; flags(o, "banner_red", [-W / 2 + 1.7, W / 2 - 1.7], 6.7, f - 1.05, 0.9); o.push({ p: "potted", at: [-2, 0, f + 0.6], s: 4 }, { p: "potted", at: [2, 0, f + 0.6], s: 4 }, { p: "bench", at: [W / 2 - 1.8, 0, f - 0.4], s: 1.1 }); return o; },
  docs: ({ W, f }) => { const o: Put[] = [{ p: "table_medium_long", at: [-W / 2 + 1.5, 0, f + 0.75], s: [0.75, 0.9, 0.55] }, ...[-0.55, 0.45].map((x) => ({ p: "book_set", at: [-W / 2 + 1.5 + x, 1.15, f + 0.75] as V3 })), { p: "bench", at: [W / 2 - 1.6, 0, f + 0.75], s: 1.05 }, { p: "book_single", at: [W / 2 - 1.3, 0.64, f + 0.75], r: [Math.PI / 2, 0, 0.4] }]; vines(o, ["Vine1", W / 2 - 1.2, 6.2, f + 0.65], ["Vine2", -W / 2 + 1, 6.7, f + 0.65]); return o; },
  jlex: ({ W, f }) => [{ p: "lantern_standing", at: [-1.9, 0, f + 0.6], s: 1 }, { p: "lantern_standing", at: [1.9, 0, f + 0.6], s: 1 }, { p: "potted", at: [-W / 2 + 1.1, 0, f + 0.6], s: 3.8 }, { p: "potted", at: [W / 2 - 1.1, 0, f + 0.6], s: 3.8 }], // 규제연구소: 문 양옆의 석등과 화분
  store: ({ W, f }) => [{ p: "crate_carrots", at: [-W / 2 + 1.2, 0, f + 0.85], s: 0.75 }, { p: "crate_carrots", at: [-W / 2 + 1.2, 0.71, f + 0.7], r: 0.3, s: 0.6 }, { p: "Prop_Crate", at: [W / 2 - 1, 0, f + 0.8], r: 0.2, s: 0.95 }, { p: "pumpkin_orange", at: [W / 2 - 1, 1, f + 0.8], s: 0.85 }, { p: "barrel_large", at: [W / 2 - 2.35, 0, f + 0.7], s: 0.55 }, { p: "Window_Roof_Wide", at: [-(W + DOOR.cell) / 4, 1.6, f + 0.1], s: [2, 1, 1.2], tint: { paint: "#f3a6cc" } }, { p: "Window_Roof_Wide", at: [(W + DOOR.cell) / 4, 1.6, f + 0.1], s: [2, 1, 1.2], tint: { paint: "#f3a6cc" } }],
  universe: ({ W, f }) => [{ p: "potted", at: [-2, 0, f + 0.6], s: 4 }, { p: "potted", at: [2, 0, f + 0.6], s: 4 }, { p: "bench", at: [W / 2 - 1.3, 0, f + 0.75], s: 0.9 }],
  arcade: ({ W, f }) => { const o: Put[] = []; flags(o, "banner_patternA_red", [-W / 2 + 0.5, W / 2 - 0.5], 6.4, f + 0.55, 0.75); o.push({ p: "target", at: [-W / 2 + 1.2, 0, f + 0.9], s: 5 }, { p: "barrel_small_stack", at: [W / 2 - 1.3, 0, f + 0.8], s: 0.75 }); return o; },
  exchange: ({ W, f }) => [{ p: "coin_stack_large", at: [-W / 2 + 1.2, 0, f + 0.8], s: 0.8 }, { p: "chest", at: [W / 2 - 1.3, 0, f + 0.75], s: 0.85 }, { p: "coin_stack_small", at: [W / 2 - 2.4, 0, f + 0.9], s: 0.9 }],
  jyse: ({ W, f }) => { const o: Put[] = []; flags(o, "banner_green", [-W / 2 + 1.1], 6.7, f - 1.05, 0.9); flags(o, "banner_red", [W / 2 - 1.1], 6.7, f - 1.05, 0.9); o.push({ p: "lantern_standing", at: [-1.9, 0, f + 0.6], s: 1.1 }, { p: "lantern_standing", at: [1.9, 0, f + 0.6], s: 1.1 }); return o; },
  jkrw: ({ W, f }) => [{ p: "goldchest", at: [-W / 2 + 1.7, 0, f + 0.9], s: 0.95 }, { p: "coin_stack_large", at: [W / 2 - 1.6, 0, f + 0.9], s: 0.85 }, { p: "coin_stack_medium", at: [-W / 2 + 3, 0, f + 1.1], s: 0.7 }],
  office: ({ W, f }) => [{ p: "potted", at: [-1.8, 0, f + 0.6], s: 3.8 }, { p: "potted", at: [1.8, 0, f + 0.6], s: 3.8 }, { p: "bench", at: [-W / 2 + 1.5, 0, f + 0.7], s: 1 }],
  agent: ({ W, f }) => [{ p: "resource_lumber", at: [-W / 2 + 1.3, 0, f + 0.75], s: 2.6 }, { p: "wheelbarrow", at: [W / 2 - 1.1, 0, f + 0.9], r: 0.5, s: 4 }, { p: "crates_stacked", at: [W / 2 - 2.6, 0, f + 0.7], s: 0.55 }],
  wallet: ({ W, f }) => [{ p: "trunk_medium_A", at: [-W / 2 + 1.1, 0, f + 0.75], s: 1.1 }, { p: "chest", at: [W / 2 - 1.2, 0, f + 0.75], s: 0.8, tint: { flat: "#ffd9b8" } }, { p: "keyring_hanging", at: [-1.35, 3.1, f + 0.35], s: 0.9 }],
  chains: ({ W, f }) => [{ p: "bench", at: [-W / 2 + 2.6, 0, f - 1.4], s: 1.3 }, { p: "bench", at: [W / 2 - 2.6, 0, f - 1.4], s: 1.3 }, { p: "trunk_medium_A", at: [-W / 2 + 5, 0, f - 1.3], s: 0.9 }, { p: "box_stacked", at: [W / 2 - 5, 0, f - 1.8], s: 0.5 }],
  defi: ({ W, f }) => [{ p: "potted", at: [-2, 0, f + 0.6], s: 4 }, { p: "potted", at: [2, 0, f + 0.6], s: 4 }, { p: "crate_carrots", at: [-W / 2 + 1.4, 0, f + 0.9], s: 0.75 }, { p: "flower1", at: [W / 2 - 1.2, 0, f + 0.7], s: 0.8 }, { p: "flowers", at: [W / 2 - 2.2, 0, f + 0.7], s: 0.8 }],
  // 거래소 거리 남쪽의 세 회사: 증권사는 주문을 받는 탁자, 수탁기관은 문 양옆의 쇠울타리, 발행사는 동전 더미
  jbroker: ({ W, f }) => [{ p: "table_medium_long", at: [-W / 2 + 1.5, 0, f + 0.75], s: [0.75, 0.9, 0.55] }, { p: "coin_stack_small", at: [-W / 2 + 1.2, 1.15, f + 0.75], s: 0.75 }, { p: "book_single", at: [-W / 2 + 1.9, 1.2, f + 0.75], s: 1 }, { p: "bench", at: [W / 2 - 1.5, 0, f + 0.75], s: 1 }],
  jcustody: ({ f }) => [-1.95, 1.95].map((x): Put => ({ p: "Prop_MetalFence_Ornament", at: [x, 0, f + 0.55], s: [0.42, 0.55, 1], tint: { metal: "#8b9cc9" } })),
  jbacked: ({ W, f }) => [{ p: "coin_stack_medium", at: [-W / 2 + 1.2, 0, f + 0.85], s: 0.85 }, { p: "coin_stack_small", at: [-W / 2 + 2.2, 0, f + 1], s: 0.8 }, { p: "potted", at: [W / 2 - 1.3, 0, f + 0.6], s: 3.8 }],
  trader: ({ W, f }) => { const o: Put[] = []; flags(o, "banner_green", [-W / 2 + 0.5], 6.4, f + 0.55, 0.75); flags(o, "banner_red", [W / 2 - 0.5], 6.4, f + 0.55, 0.75); o.push({ p: "coin_stack_medium", at: [-W / 2 + 1.2, 0, f + 0.8], s: 0.9 }, { p: "barrel_large", at: [W / 2 - 1.1, 0, f + 0.75], s: 0.55 }); return o; },
};
