"use client";

import { useLayoutEffect, type MutableRefObject, type RefObject } from "react";
import * as THREE from "three";
import type { BubbleFollow } from "./cafe";
import type { Walker } from "./walk";

// 토끼의 카드는 작은 토끼 바로 옆에 뜬다 (jay, 2026-12-27: "이게 작은 래빗 옆에 보이는게 나을 듯"). 앨리스의 반대쪽에 두고 꼬리로 토끼를 가리키니 둘 다 가리지 않는다.
// 건물에 들어설 때 하는 안내도 같은 자리에 작은 말풍선으로 뜬다. 그쪽이 좁으면 앨리스 건너편에, 폰처럼 양쪽이 다 좁으면 토끼 위에 뜬다. 카드에 덮이는 지도 · 문의 안내 · 단추는 카드가 떠 있는 동안 물러난다 (data-under).

/** `wide`: 너비, `slim`: 이보다 좁아지면 다른 자리를 찾는 너비, `low`: 토끼 위에 이만큼도 자리가 없으면 화면 왼쪽에 길게 편다 (px). */
export type Fit = { wide: number; slim: number; low: number };
export const CARD: Fit = { wide: 340, slim: 300, low: 250 }, LINE: Fit = { wide: 270, slim: 210, low: 130 }; // 토끼의 카드, 토끼가 하는 한마디
const EDGE = 14, PHONE = 700, SHEET = 124; // 화면 끝에서 띄울 만큼, 폰의 너비, 길게 펼 때의 위쪽 (px)
const SLACK = 8, TURN = 250; // 토끼는 늘 까딱인다. 이만큼(px) 안에서는 카드가 가만히 있다. 토끼가 반대편 어깨로 간 지 이만큼(ms) 지나야 카드도 건너간다
const COVERED = ".jt-map, .jt-door > *, .jt-robot, .jt-top > *, .jt-side > *";

const mid = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Keeps the card (`box`) next to the rabbit (`spot`), once a frame after the camera has moved. */
export function useBeside(box: RefObject<HTMLDivElement>, follow: MutableRefObject<BubbleFollow | null>, spot: THREE.Vector3, walker: MutableRefObject<Walker>, calm: boolean, fit: Fit = CARD) {
  useLayoutEffect(() => {
    const p = new THREE.Vector3(), all = box.current!.parentElement!;
    let at: { x: number; y: number } | null = null, now: { x: number; y: number } | null = null, side = 0, since = 0, last = 0;
    follow.current = (camera, { width: W, height: H }) => {
      const e = box.current; if (!e || !spot.lengthSq()) return;
      const px = H / 2 / Math.tan((camera.fov * Math.PI) / 360) / camera.position.distanceTo(spot), t = performance.now(); // 토끼가 있는 자리에서 1 m 는 몇 px 인가
      p.copy(spot).project(camera); if (p.z > 1) return;
      const rx = ((p.x + 1) / 2) * W, ry = ((1 - p.y) / 2) * H, was = at ?? { x: rx, y: ry };
      at = { x: mid(was.x, rx - SLACK, rx + SLACK), y: mid(was.y, ry - SLACK, ry + SLACK) };
      const w = walker.current, her = w.seat ?? w; p.set(her.x, spot.y, her.z).project(camera); const ax = ((p.x + 1) / 2) * W;
      const o = all.getBoundingClientRect(), rects = (q: string) => [...all.querySelectorAll<HTMLElement>(q)].map((el) => { const r = el.getBoundingClientRect(); return { el, l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }; }).filter((r) => r.b > r.t);

      // 어느 쪽에 둘까: 앨리스에게서 먼 쪽. 크게 펼친 지도와 거래 창구는 덮지 않는다
      const want = rx >= ax ? 1 : -1;
      if (!side || want === side) { side = want; since = 0; } else if (!since) since = t; else if (t - since > TURN) { side = want; since = 0; }
      const gap = Math.max(24, 0.2 * px + 14), wall = W > PHONE ? Math.min(W, ...rects(".jt-map[data-big], .jt-desk").map((r) => r.l)) : W;
      const near = at.x + side * gap, over = ax - side * (0.45 * px + 14), room = (s: number, from: number) => (s > 0 ? wall - EDGE - from : from - EDGE);
      const how = W > PHONE && room(side, near) >= fit.slim ? "near" : W > PHONE && room(-side, over) >= fit.slim ? "over" : at.y - gap - EDGE >= fit.low ? "above" : "sheet";
      const dir = how === "over" ? -side : side, from = how === "over" ? over : near, beside = how === "near" || how === "over";
      const width = Math.min(fit.wide, beside ? room(dir, from) : W - 2 * EDGE), x = beside ? (dir > 0 ? from : from - width) : how === "above" ? mid(at.x - width / 2, EDGE, W - EDGE - width) : EDGE;
      const up = how === "sheet" ? SHEET : how === "above" ? EDGE : rects(".jt-top > *").reduce((y, r) => (r.l < x + width && r.r > x ? Math.max(y, r.b + 8) : y), EDGE);
      const down = how === "above" ? at.y - gap : Math.min(H, ...rects(".jt-bottom > *").map((r) => r.t)) - EDGE;
      e.style.width = `${width.toFixed(1)}px`; e.style.setProperty("--room", `${(down - up).toFixed(1)}px`);
      const h = e.offsetHeight, y = how === "above" ? down - h : how === "sheet" ? up : mid(at.y - h * 0.36, up, Math.max(up, down - h));

      const k = calm || !now ? 1 : 1 - Math.exp(-Math.min(0.1, (t - last) / 1000) * 14); last = t;
      now = now ? { x: now.x + (x - now.x) * k, y: now.y + (y - now.y) * k } : { x, y };
      e.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px)`; e.style.visibility = "visible";
      e.style.setProperty("--tail", `${(how === "above" ? mid(at.x - now.x, 26, width - 26) : mid(at.y - now.y, 26, h - 26)).toFixed(1)}px`);
      e.dataset.how = how; e.dataset.tail = how === "above" ? "b" : how === "near" && Math.abs(now.x - x) < 40 ? (dir > 0 ? "l" : "r") : "";
      for (const r of rects(COVERED)) {
        const far = Math.max(x - r.r, r.l - (x + width), y - r.b, r.t - (y + h)); // 0 보다 작으면 겹친다
        if (far < 0) r.el.dataset.under = "1"; else if (far > 6) delete r.el.dataset.under;
      }
    };
    return () => { follow.current = null; for (const el of all.querySelectorAll<HTMLElement>("[data-under]")) delete el.dataset.under; };
  }, [box, follow, spot, walker, calm, fit]);
}
