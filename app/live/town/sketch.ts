import { pick, type Lang } from "@/lib/i18n";
import type { Item, Sketch } from "@/lib/office/sketch";
import { FONT, fold } from "./art";

// 지금 하는 말을 그린 작은 그림 (jay, 2026-12-30: "저 보드는 화자의 내용에 대한 다이어그램이 그려지면 좋을 듯"). 재료는 말하는 모델이 말과 함께 준다 (lib/office/sketch.ts).
// 같은 그림을 두 곳에 그린다: 광장의 게시판(agora.tsx, 높은 자리)과 폰의 카드(hud.tsx, 낮고 넓은 자리). 자리의 꼴에 따라 세로로도 가로로도 그린다.

export type Box = { x: number; y: number; w: number; h: number };
type G = CanvasRenderingContext2D;
const INK = "#ffffff", CELL = "#2a3658", LINE = "#8ea2cc", GOLD = "#ffd84d";
const pen = (g: G, size: number) => { g.font = `800 ${size}px ${FONT}`; };

/** Lines of whole words that fit the width, or null when a word alone is wider. */
function whole(g: G, text: string, width: number): string[] | null {
  const out = [""];
  for (const w of text.trim().split(/(?<=[\s-])/)) { if (g.measureText(w.trimEnd()).width > width) return null; if (g.measureText((out.at(-1)! + w).trimEnd()).width > width) out.push(w); else out[out.length - 1] += w; }
  return out;
}
/** Words in the middle of a box, as large as they fit with no word cut in two. When they don't fit even at the `least` size, the end is left out. */
export function words(g: G, text: string, { x, y, w, h }: Box, size: number, { align = "center", color = INK, least = 24 }: { align?: "left" | "center"; color?: string; least?: number } = {}) {
  for (let s = size; ; s -= 2) {
    const most = Math.max(1, Math.floor(h / (s * 1.24))); pen(g, s); let lines = whole(g, text, w);
    if (!lines || lines.length > most) { if (s > least) continue; lines = fold(g, text, w, most); }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = "middle";
    lines.forEach((l, i) => g.fillText(l.trim(), align === "left" ? x : x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * s * 1.24 + s * 0.04));
    return;
  }
}

/** Emoji that are drawn in dark grey. They get a light disc behind them. */
const DARK = /[➕➖✖➗✔〰➰➿♾]/u;
function icon(g: G, e: string, x: number, y: number, s: number) {
  if (DARK.test(e)) { g.beginPath(); g.arc(x, y - s * 0.05, s * 0.62, 0, Math.PI * 2); g.fillStyle = "#e8eefb"; g.fill(); }
  pen(g, DARK.test(e) ? s * 0.8 : s); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(e, x, y);
}

/** An icon and its words: side by side in a low box, one over the other in a tall one. */
function cell(g: G, b: Box, item: Item, lang: Lang, color: string) {
  g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fillStyle = CELL; g.fill(); g.strokeStyle = color; g.lineWidth = 4; g.stroke();
  const text = pick(lang, item.ko, item.en), low = b.w > b.h * 1.9, s = Math.min(62, b.h * (low ? 0.52 : 0.34));
  if (!item.icon) return words(g, text, { x: b.x + 14, y: b.y + 6, w: b.w - 28, h: b.h - 12 }, 38);
  if (low) { icon(g, item.icon, b.x + 16 + s * 0.6, b.y + b.h / 2 + s * 0.05, s); const x = b.x + 30 + s * 1.2; words(g, text, { x, y: b.y + 6, w: b.x + b.w - 16 - x, h: b.h - 12 }, 38, { align: "left" }); }
  else { icon(g, item.icon, b.x + b.w / 2, b.y + b.h * 0.12 + s * 0.6, s); words(g, text, { x: b.x + 10, y: b.y + b.h * 0.14 + s * 1.15, w: b.w - 20, h: b.h * 0.8 - s * 1.15 }, 36); }
}

function line(g: G, pts: [number, number][], color = LINE) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = color; g.lineWidth = 6; g.stroke(); }
/** The head of an arrow at x, y, pointing along `a`. */
function head(g: G, x: number, y: number, a: number, color = GOLD, s = 15) {
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(s * 0.75, 0); g.lineTo(-s * 0.6, -s * 0.8); g.lineTo(-s * 0.6, s * 0.8); g.closePath(); g.fillStyle = color; g.fill(); g.restore();
}

const DRAW: Record<Sketch["kind"], (g: G, b: Box, items: Item[], lang: Lang, color: string) => void> = {
  steps(g, { x, y, w, h }, items, lang, color) {
    const n = items.length, gap = 38;
    if (h > w * 0.5) { const bh = Math.min(116, (h - gap * (n - 1)) / n), y0 = y + (h - bh * n - gap * (n - 1)) / 2, bw = w * 0.88; items.forEach((it, i) => { const t = y0 + i * (bh + gap); cell(g, { x: x + (w - bw) / 2, y: t, w: bw, h: bh }, it, lang, color); if (i) head(g, x + w / 2, t - gap / 2, Math.PI / 2); }); }
    else { const bw = (w - gap * (n - 1)) / n; items.forEach((it, i) => { const l = x + i * (bw + gap); cell(g, { x: l, y, w: bw, h }, it, lang, color); if (i) head(g, l - gap / 2, y + h / 2, 0); }); }
  },
  parts(g, { x, y, w, h }, items, lang, color) {
    const n = items.length, mid = x + w / 2;
    if (h > w * 0.5) { // 제목에서 내려온 줄기에 가지가 둘씩 달린다
      const rows = Math.ceil(n / 2), gapX = 76, gapY = 30, bw = (w - gapX) / 2, bh = Math.min(190, (h - 22 - gapY * (rows - 1)) / rows), at = (r: number) => y + 22 + r * (bh + gapY), odd = n % 2 === 1;
      line(g, [[mid, y], [mid, odd ? at(rows - 1) : at(rows - 1) + bh / 2]]);
      items.forEach((it, i) => { const r = Math.floor(i / 2), last = odd && i === n - 1, left = last ? mid - bw / 2 : i % 2 ? mid + gapX / 2 : x; if (!last) line(g, [[mid, at(r) + bh / 2], [i % 2 ? left : left + bw, at(r) + bh / 2]]); cell(g, { x: left, y: at(r), w: bw, h: bh }, it, lang, color); });
    } else {
      const gap = 18, top = 26, bw = (w - gap * (n - 1)) / n, c = (i: number) => x + i * (bw + gap) + bw / 2;
      line(g, [[c(0), y + 4], [c(n - 1), y + 4]]); items.forEach((it, i) => { line(g, [[c(i), y + 4], [c(i), y + top]]); cell(g, { x: c(i) - bw / 2, y: y + top, w: bw, h: h - top }, it, lang, color); });
    }
  },
  versus(g, { x, y, w, h }, items, lang, color) {
    const gap = 34, bw = (w - gap) / 2, bh = Math.min(h, 330), t = y + (h - bh) / 2, r = 36;
    items.slice(0, 2).forEach((it, i) => cell(g, { x: x + i * (bw + gap), y: t, w: bw, h: bh }, it, lang, i ? LINE : color));
    g.beginPath(); g.arc(x + w / 2, t + bh / 2, r, 0, Math.PI * 2); g.fillStyle = GOLD; g.fill(); words(g, "VS", { x: x + w / 2 - r, y: t + bh / 2 - r, w: r * 2, h: r * 2 }, 32, { color: "#2b2430" });
  },
  loop(g, { x, y, w, h }, items, lang, color) {
    const n = items.length, cx = x + w / 2;
    if (h > w * 0.5) {
      const bw = w * (n > 3 ? 0.37 : 0.42), bh = Math.min(128, h * 0.27), rx = (w - bw) / 2, ry = (h - bh) / (n > 3 ? 2 : 1.5), cy = y + bh / 2 + ry, a = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / n;
      g.beginPath(); g.ellipse(cx, cy, rx * 0.86, ry * (n > 3 ? 0.86 : 0.8), 0, 0, Math.PI * 2); g.strokeStyle = LINE; g.lineWidth = 6; g.stroke();
      items.forEach((_, i) => { const m = a(i + 0.5), ex = rx * 0.86, ey = ry * (n > 3 ? 0.86 : 0.8); head(g, cx + ex * Math.cos(m), cy + ey * Math.sin(m), Math.atan2(ey * Math.cos(m), -ex * Math.sin(m)), GOLD, 19); });
      items.forEach((it, i) => cell(g, { x: cx + rx * Math.cos(a(i)) - bw / 2, y: cy + ry * Math.sin(a(i)) - bh / 2, w: bw, h: bh }, it, lang, color));
    } else { // 한 줄로 놓고, 끝에서 처음으로 돌아오는 줄을 아래에 긋는다
      const under = 34; DRAW.steps(g, { x, y, w, h: h - under }, items, lang, color);
      const bw = (w - 38 * (n - 1)) / n, l = x + bw / 2, r = x + w - bw / 2, b = y + h - 10; line(g, [[r, y + h - under + 4], [r, b], [l, b], [l, y + h - under + 16]], GOLD); head(g, l, y + h - under + 14, -Math.PI / 2);
    }
  },
};

/** The diagram of one line, without its title. */
export const drawSketch = (g: G, box: Box, s: Sketch, lang: Lang, color: string) => { g.lineJoin = "round"; g.lineCap = "round"; DRAW[s.kind](g, box, s.items, lang, color); };
/** What a line is when it came without a diagram, such as one somebody typed: its first sentence, in quotes. */
export function drawQuote(g: G, { x, y, w, h }: Box, text: string, color: string) {
  const first = /^[\s\S]{12,}?[.!?。](?=\s|$)/.exec(text)?.[0] ?? text;
  pen(g, 120); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = color; g.fillText("“", x + 4, y + 96);
  words(g, first.replace(/\s+/g, " "), { x: x + 20, y: y + 70, w: w - 40, h: h - 80 }, 40);
}
/** The same in words, for somebody who can't see it. */
export const sketchText = (s: Sketch, lang: Lang) => `${pick(lang, s.title.ko, s.title.en)}: ${s.items.map((i) => pick(lang, i.ko, i.en)).join(s.kind === "versus" ? " / " : s.kind === "parts" ? ", " : " → ")}`;
