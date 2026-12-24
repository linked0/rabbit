"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import type { V3 } from "./art";

// 에이전트 오피스의 말풍선 (jay, 2026-12-24: "대화 내용이 좀 더 큰 글씨체로 하고, 풍선 도움말이 모든 텍스트가 다 보이도록 세로 길이를 자동적으로 키워줘").
// 캔버스가 아니라 화면 위의 글상자다: 방이 멀어도 글씨가 작아지지 않고, 글이 길면 상자가 그만큼 길어진다. 꼬리는 말하는 이의 머리를 가리킨다.
// 자리를 잡는 차례: 두 벽의 판 사이 → 거기 안 들어가면 말하는 이 쪽의 판 하나만 가리고 → 그래도 모자라면 두 판을 다 가리고 넓게. 자리마다 큰 글씨부터 해 본다.
// 키가 모자라면 카메라가 고개를 조금 들어(Inside.tsx) 머리 위에 자리를 만든다. 기사를 통째로 붙여 넣은 말처럼 화면보다 긴 것만 상자 안에서 넘긴다.

const SIZES = [22, 21, 20, 19, 18, 17, 16, 15, 14], BIG = 17; // px. 판을 가리지 않으려고 줄이는 것은 BIG 까지만
const TAIL = 28, LOOK_UP = 11; // 머리 위로 띄우는 px, 고개를 드는 최대 각도
const PAD = 40; // 상자 양옆 안쪽 여백과 테두리

/** Called once a frame after the camera has moved. Gets how many degrees the camera looks up now, and answers how many it should. */
export type Follow = (camera: THREE.PerspectiveCamera, size: { width: number; height: number }, up: number) => number;
type Fit = { w: number; h: number; left: number; right: number; top: number; x: number; y: number; W: number; H: number };

const spare = new THREE.Vector3();
const onScreen = (p: V3, camera: THREE.Camera, W: number, H: number) => { spare.set(...p).project(camera); return { x: ((spare.x + 1) / 2) * W, y: ((1 - spare.y) / 2) * H, behind: spare.z > 1 }; };

/** `at` is the top of the speaker's head and `walls` the edges the bubble keeps between, left and right, all in the room's metres. */
export function Bubble({ who, text, color, at, walls, follow, small, note, lang }: {
  who: string; text: string; color: string; at: V3; walls: [V3, V3]; follow: MutableRefObject<Follow | null>; small: boolean; note?: string; lang: Lang;
}) {
  const box = useRef<HTMLDivElement>(null), said = useRef<HTMLParagraphElement>(null), tail = useRef<SVGPathElement>(null);
  useEffect(() => {
    let fit: Fit | null = null, since = 0;
    /** Where the bubble may go: between the walls, over one of them, wide below the button on the right, or wide below the buttons on the left. */
    const places = (e: HTMLElement, W: number, l: number, r: number) => {
      const o = e.parentElement!.getBoundingClientRect(), near = (q: string) => [...e.parentElement!.querySelectorAll(q)].map((x) => x.getBoundingClientRect()).filter((b) => b.width);
      const a = near(".jt-where, .jt-doors > *"), b = near(".jt-side > .jt-tick-btn");
      const ax = Math.max(0, ...a.map((x) => x.right - o.left)), ay = Math.max(0, ...a.map((x) => x.bottom - o.top)), bx = Math.min(W, ...b.map((x) => x.left - o.left)), by = Math.max(0, ...b.map((x) => x.bottom - o.top));
      const mid = { left: Math.max(16, l), right: Math.min(W - 16, r), top: 0 };
      mid.top = mid.left < ax + 4 ? ay + 10 : mid.right > bx - 4 ? by + 10 : 14;
      const one = [{ left: 16, right: mid.right, top: Math.max(ay + 10, mid.top) }, { left: mid.left, right: W - 16, top: Math.max(by + 10, mid.top) }];
      return { mid, one, wide: [{ left: ax + 14, right: W - 16, top: by + 10 }, { left: 16, right: W - 16, top: Math.max(ay, by) + 10 }] };
    };
    const settle = (e: HTMLDivElement, W: number, H: number, x: number, y: number, l: number, r: number, reach: number): Fit => {
      const p = said.current!, { mid, one, wide } = places(e, W, l, r), room = (q: { top: number }) => y + reach - TAIL - q.top;
      const tall = (size: number, w: number) => { e.style.fontSize = `${size}px`; e.style.width = `${Math.floor(w)}px`; return e.offsetHeight; };
      e.removeAttribute("data-long"); p.style.maxHeight = ""; p.removeAttribute("data-scroll"); p.removeAttribute("tabindex");
      e.style.width = "max-content"; e.style.fontSize = "20px"; const line = e.offsetWidth / 20; // 한 줄로 쓰면 글자 크기의 몇 배인가
      const at = (q: { left: number; right: number; top: number }, size: number): Fit | null => {
        const most = q.right - q.left; if (most < 200) return null;
        for (const w of [Math.min(most, line * size + 2, Math.max(300, Math.sqrt(line * size * size * 1.42 * 2.6) + PAD)), most]) { const h = tall(size, w); if (h <= room(q)) return { ...q, w, h, x, y, W, H }; }
        return null;
      };
      if (x > W / 2) one.reverse();
      for (const q of [mid, ...one]) for (const s of SIZES) { const f = s >= BIG && at(q, s); if (f) return f; }
      for (const s of SIZES) for (const q of wide) { const f = at(q, s); if (f) return f; }
      // 화면보다 긴 글: 가장 넓은 자리를 채우고 그 안에서 넘긴다
      const q = wide.reduce((a, b) => ((a.right - a.left) * room(a) >= (b.right - b.left) * room(b) ? a : b)), w = q.right - q.left, h = Math.max(160, room(q));
      e.setAttribute("data-long", ""); tall(17, w); p.style.maxHeight = `${h - (e.offsetHeight - p.offsetHeight)}px`; p.setAttribute("data-scroll", ""); p.tabIndex = 0; p.scrollTop = 0;
      return { ...q, w, h: e.offsetHeight, x, y, W, H };
    };
    follow.current = (camera, { width: W, height: H }, up) => {
      const e = box.current; if (!e) return 0;
      camera.updateMatrixWorld();
      const f = H / 2 / Math.tan((camera.fov * Math.PI) / 360), head = onScreen(at, camera, W, H), l = onScreen(walls[0], camera, W, H).x, r = onScreen(walls[1], camera, W, H).x;
      const y0 = head.y - f * Math.tan((up * Math.PI) / 180), t = performance.now(); // 고개를 들지 않았을 때 머리의 높이
      if (!fit || fit.W !== W || fit.H !== H || (t - since > 300 && (Math.abs(head.x - fit.x) > 24 || Math.abs(y0 - fit.y) > 24))) { fit = settle(e, W, H, head.x, y0, l + 10, r - 10, small ? 0 : f * Math.tan((LOOK_UP * Math.PI) / 180)); since = t; }
      const { w, h, left, right, top } = fit, x = Math.max(left, Math.min(right - w, head.x - w / 2)), y = Math.max(top, Math.min(H - h - 14, head.y - TAIL - h));
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.visibility = "visible";
      const base = Math.max(30, Math.min(w - 30, head.x - x)), tx = head.x - x, ty = head.y - 4 - y;
      tail.current!.setAttribute("d", head.behind || ty < h + 6 ? "" : `M${(base - 13).toFixed(1)} ${(h - 3).toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${(base + 13).toFixed(1)} ${(h - 3).toFixed(1)}`);
      return small ? 0 : Math.max(0, Math.min(LOOK_UP, (Math.atan((h + TAIL + top - y0) / f) * 180) / Math.PI));
    };
    return () => { follow.current = null; };
  }, [who, text, note, small, at, walls, follow]);
  return (
    <div ref={box} className="jt-bubble" data-small={small || undefined} style={{ visibility: "hidden" }} aria-live="polite">
      <b style={{ color }}>{who}{note && <small>{note}</small>}<small className="jt-bubble-more">{pick(lang, "↕ 글이 길어요. 스크롤해서 읽어 보세요", "↕ A long one. Scroll to read it all")}</small></b>
      <p ref={said} key={text}>{text}</p>
      <svg aria-hidden><path ref={tail} /></svg>
    </div>
  );
}
