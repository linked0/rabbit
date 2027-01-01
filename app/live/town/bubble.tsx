"use client";

import { useEffect, useRef, type FormEvent, type MutableRefObject } from "react";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { ALICE, ALICE_MAX, TITLE_MAX } from "@/lib/office/spec";
import type { V3 } from "./art";
import { before, typingNote, type Line, type Player } from "./talk";

// 아고라의 말풍선 (jay, 2026-12-24: "대화 내용이 좀 더 큰 글씨체로 하고, 풍선 도움말이 모든 텍스트가 다 보이도록 세로 길이를 자동적으로 키워줘").
// 캔버스가 아니라 화면 위의 글상자다: 방이 멀어도 글씨가 작아지지 않고, 글이 길면 상자가 그만큼 길어진다. 꼬리는 말하는 이의 머리를 가리킨다.
// 자리를 잡는 차례: 양쪽 경계(walls) 사이 → 거기 안 들어가면 말하는 이 쪽의 경계 하나만 넘고 → 그래도 모자라면 둘 다 넘어 넓게. 자리마다 큰 글씨부터 해 본다.
// 카메라는 말의 길이를 따라 움직이지 않는다: 에이전트를 같은 자리에서 이어 누를 수 있게. 기사를 통째로 붙여 넣은 말처럼 화면보다 긴 것만 상자 안에서 넘긴다.

const SIZES = [22, 21, 20, 19, 18, 17, 16, 15, 14], BIG = 17; // px. 판을 가리지 않으려고 줄이는 것은 BIG 까지만
const TAIL = 28; // 머리 위로 띄우는 px
const PAD = 40; // 상자 양옆 안쪽 여백과 테두리

/** Called once a frame after the camera has moved. */
export type Follow = (camera: THREE.PerspectiveCamera, size: { width: number; height: number }) => void;
type Fit = { w: number; h: number; left: number; right: number; top: number; x: number; y: number; W: number; H: number };

const spare = new THREE.Vector3();
const onScreen = (p: V3, camera: THREE.Camera, W: number, H: number) => { spare.set(...p).project(camera); return { x: ((spare.x + 1) / 2) * W, y: ((1 - spare.y) / 2) * H, behind: spare.z > 1 }; };

/** What was said just before, in quiet letters over what is being said now, and under its own speaker's name (jay, 2026-12-31: "I want the previous turn shown at the same time … with the previous
 *  text a timid text color which make two turns looks different", "the current style … makes the user confused … which is which"). */
export const Before = ({ line, lang }: { line: Line; lang: Lang }) => <blockquote className="jt-before" aria-live="off"><em>{pick(lang, "앞의 말", "Before")} · {line.who}</em>{line.text}</blockquote>;

/** `at` is the top of the speaker's head and `walls` the edges the bubble keeps between, left and right, all in metres on the ground. */
export function Bubble({ who, text, aim, color, at, walls, follow, note, last, lang }: {
  who: string; text: string; aim?: string; color: string; at: V3; walls: [V3, V3]; follow: MutableRefObject<Follow | null>; note?: string; last?: Line; lang: Lang;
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
    const settle = (e: HTMLDivElement, W: number, H: number, x: number, y: number, l: number, r: number): Fit => {
      const p = said.current!, { mid, one, wide } = places(e, W, l, r), room = (q: { top: number }) => y - TAIL - q.top;
      const tall = (size: number, w: number) => { e.style.fontSize = `${size}px`; e.style.width = `${Math.floor(w)}px`; return e.offsetHeight; };
      e.removeAttribute("data-long"); p.style.maxHeight = ""; p.removeAttribute("data-scroll"); p.removeAttribute("tabindex");
      e.style.width = "max-content"; e.style.fontSize = "20px"; const line = Math.max(e.offsetWidth / 20, last ? 16 : 0); // 한 줄로 쓰면 글자 크기의 몇 배인가. 앞의 말이 위에 있으면 그것을 읽을 만큼은 넓게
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
    follow.current = (camera, { width: W, height: H }) => {
      const e = box.current; if (!e) return;
      camera.updateMatrixWorld();
      const head = onScreen(at, camera, W, H), l = onScreen(walls[0], camera, W, H).x, r = onScreen(walls[1], camera, W, H).x, t = performance.now();
      if (!fit || fit.W !== W || fit.H !== H || (t - since > 300 && (Math.abs(head.x - fit.x) > 24 || Math.abs(head.y - fit.y) > 24))) { fit = settle(e, W, H, head.x, head.y, l + 10, r - 10); since = t; }
      const { w, h, left, right, top } = fit, x = Math.max(left, Math.min(right - w, head.x - w / 2)), y = Math.max(top, Math.min(H - h - 14, head.y - TAIL - h));
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.visibility = "visible";
      const base = Math.max(30, Math.min(w - 30, head.x - x)), tx = head.x - x, ty = head.y - 4 - y;
      tail.current!.setAttribute("d", head.behind || ty < h + 6 ? "" : `M${(base - 13).toFixed(1)} ${(h - 3).toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${(base + 13).toFixed(1)} ${(h - 3).toFixed(1)}`);
    };
    return () => { follow.current = null; };
  }, [who, text, aim, note, last, at, walls, follow]);
  return (
    <div ref={box} className="jt-bubble" style={{ visibility: "hidden" }} aria-live="polite">
      {last && <Before line={last} lang={lang} />}
      <b style={{ color }}>{who}{aim && <span className="jt-aim">{aim}</span>}{note && <small>{note}</small>}<small className="jt-bubble-more">{pick(lang, "↕ 글이 길어요. 스크롤해서 읽어 보세요", "↕ A long one. Scroll to read it all")}</small></b>
      <p ref={said} key={text}>{text}</p>
      <svg aria-hidden><path ref={tail} /></svg>
    </div>
  );
}

/** The line Alice is about to say, typed by whoever plays her (jay, 2026-12-31: "앨리스는 입력하도록 해줘 … 앨리스는 유저를 대변하는 것이므로"). In her speech bubble on a wide screen, and on
 *  the card of a phone. While a question is being added to the list of topics (`typing` is "topic") it goes there instead. With `open` the cursor goes there at once. Escape gives the keys back to the game (`onClose`). */
export function AliceForm({ player: { draft, setDraft, tell, ask, typing, thinking }, owner, lang, open, onClose, onCursor }: { player: Player; owner: boolean; lang: Lang; open?: boolean; onClose: () => void; onCursor?: (here: boolean) => void }) {
  const field = useRef<HTMLInputElement>(null), topic = typing === "topic";
  // 앨리스를 눌러 열었으면 그 클릭이 끝난 다음에 커서를 옮긴다. 바로 옮기면 게임이 같은 클릭으로 도로 가져간다 (TownScene 의 backToGame)
  useEffect(() => { if (!open) return; const id = requestAnimationFrame(() => field.current?.focus({ preventScroll: true })); return () => cancelAnimationFrame(id); }, [open]);
  const send = async (e: FormEvent) => { e.preventDefault(); if (await (topic ? ask : tell)(draft)) onClose(); };
  return (
    <form className="jt-ask-free" onSubmit={send}>
      <input ref={field} type="text" value={draft} maxLength={topic ? TITLE_MAX : ALICE_MAX} placeholder={topic ? pick(lang, "아고라에 물어보고 싶은 질문", "A question for the Agora") : pick(lang, "앨리스로 한마디 하기", "Say something as Alice")} aria-label={topic ? pick(lang, "목록에 더할 질문", "The question to add") : pick(lang, "앨리스의 말", "What Alice says")} title={typingNote(owner, lang, topic)} enterKeyHint="send" autoComplete="off"
        onFocus={() => onCursor?.(true)} onBlur={() => onCursor?.(false)} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); onClose(); } }} />
      <button type="submit" disabled={(!topic && !!thinking) || !draft.trim()}>{topic ? pick(lang, "추가하기", "Add it") : pick(lang, "말하기", "Say it")}</button>
    </form>
  );
}

/** Alice's own bubble, with the line to type in it. `at` is the top of her head. What she answers stays in sight above her name, so it doesn't look like hers. */
export function AliceBubble({ player, owner, lang, color, at, follow, onClose }: { player: Player; owner: boolean; lang: Lang; color: string; at: V3; follow: MutableRefObject<Follow | null>; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), tail = useRef<SVGPathElement>(null), topic = player.typing === "topic", heard = topic ? undefined : before(player);
  useEffect(() => {
    follow.current = (camera, { width: W, height: H }) => {
      const e = box.current; if (!e) return;
      camera.updateMatrixWorld();
      const head = onScreen(at, camera, W, H), w = e.offsetWidth, h = e.offsetHeight, x = Math.max(14, Math.min(W - w - 14, head.x - w * 0.3)), y = Math.max(58, Math.min(H - h - 14, head.y - TAIL - h));
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.visibility = "visible";
      const tx = head.x - x, ty = head.y - 4 - y, base = Math.max(30, Math.min(w - 30, tx));
      tail.current!.setAttribute("d", head.behind || ty < h + 6 ? "" : `M${(base - 13).toFixed(1)} ${(h - 3).toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${(base + 13).toFixed(1)} ${(h - 3).toFixed(1)}`);
    };
    return () => { follow.current = null; };
  }, [at, follow]);
  return (
    <div ref={box} className="jt-bubble" data-typing style={{ visibility: "hidden" }} role="group" aria-label={topic ? pick(lang, "질문 추가하기", "Add a question") : pick(lang, "앨리스로 말하기", "Speak as Alice")}>
      {heard && <Before line={heard} lang={lang} />}
      <b style={{ color }}>{pick(lang, ALICE.nameKo, ALICE.name)}<small>{typingNote(owner, lang, topic)}</small><button type="button" className="jt-ask-x" aria-label={pick(lang, "닫기", "Close")} onClick={onClose}>✕</button></b>
      <AliceForm player={player} owner={owner} lang={lang} open onClose={onClose} />
      <svg aria-hidden><path ref={tail} /></svg>
    </div>
  );
}
