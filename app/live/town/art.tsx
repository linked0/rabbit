"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// J-Town 의 기본 도구 (jay, 2026-12-21: "make the town colorful like this"): 간단한 도형과 물감, 캔버스에 그리는 글씨와 말풍선.
// 집 · 가구 · 나무는 받아 온 모델이다(pieces.ts). 여기 있는 도형은 부품 상자에 없는 것, 곧 화면 · 기차 · 오락기 · 유리통 같은 것에만 쓴다.

export type V3 = [number, number, number];

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const BALL = new THREE.SphereGeometry(1, 22, 16);
export const TUBE = new THREE.CylinderGeometry(1, 1, 1, 20);
export const DISC = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
export const DOME = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2);
export const PLANE = new THREE.PlaneGeometry(1, 1);

/* ── materials ── */

// 두 단계로만 밝아지는 만화 음영 — 앨리스의 모델을 못 받았을 때 대신 그리는 인형만 쓴다(alice.tsx)
export const STEPS = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const mats = new Map<string, THREE.Material>();
const keep = <T extends THREE.Material>(k: string, make: () => T) => { let x = mats.get(k); if (!x) mats.set(k, (x = make())); return x as T; };
export const m = (c: string) => keep(c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: STEPS }));
/** An even paint, for the few things in the town that no kit has. */
export const solid = (c: string) => keep(`=${c}`, () => new THREE.MeshLambertMaterial({ color: c }));
export const lit = (c: string) => keep(`!${c}`, () => new THREE.MeshBasicMaterial({ color: c }));
export const glass = () => keep("glass", () => new THREE.MeshLambertMaterial({ color: "#d9f7ec", transparent: true, opacity: 0.45, depthWrite: false }));
/** Takes clicks and draws nothing. */
export const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export const shade = (c: string, k = 0.8) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

export function Part({ g = BOX, c, mat, at, s, r, cast = true }: { g?: THREE.BufferGeometry; c?: string; mat?: THREE.Material; at: V3; s: V3; r?: V3; cast?: boolean }) {
  return <mesh geometry={g} material={mat ?? solid(c!)} position={at} scale={s} rotation={r} castShadow={cast} receiveShadow />;
}

/* ── drawings on canvas ── */

// 글꼴은 Jua(SIL OFL 1.1, public/live/town/jua-OFL.txt)다 (jay, 2026-12-23: "the Font is so dull . can you change it to stylish"). 둥글고 굵어서
// 간판과 말풍선이 장난감 마을처럼 보인다. globals.css 가 파일 하나로 싣고, pieces.ts 가 다 올 때까지 마을 짓기를 기다린다
/** J-Town's own font family (globals.css). */
export const TOWN_FONT = `"JTown"`;
export const FONT = `${TOWN_FONT}, system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
const INK = "#3b3340";
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2;
  const g = c.getContext("2d")!;
  g.scale(2, 2); g.lineJoin = "round"; g.lineCap = "round";
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 5) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const fill = (g: CanvasRenderingContext2D, c: string, line = 4) => { g.fillStyle = c; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
const stroke = (g: CanvasRenderingContext2D, c: string, w: number, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };

/** A round clock on a wall. It shines at night. */
export function Clock({ c, night, at, d = 2 }: { c: string; night: boolean; at: V3; d?: number }) {
  const mat = keep(`clock ${c} ${night}`, () => new THREE.MeshBasicMaterial({ alphaTest: 0.5, map: canvasTexture(96, 96, (g) => {
    g.beginPath(); g.arc(48, 48, 42, 0, 7); fill(g, c, 5);
    g.beginPath(); g.arc(48, 48, 31, 0, 7); fill(g, night ? "#fff1bf" : "#ffffff", 3);
    stroke(g, INK, 5, 48, 48, 48, 26); stroke(g, INK, 5, 48, 48, 62, 54);
  }) }));
  return <mesh geometry={PLANE} material={mat} position={at} scale={[d, d, 1]} />;
}

/* ── words ── */

const pen = () => document.createElement("canvas").getContext("2d")!;
const spot = new THREE.Vector3();

/** A sign that always faces the camera. It steps out of the way when the camera is nearer than `near` metres (9 unless set), so it never fills the screen. */
export function Pill({ text, at, h, bg = "#ffffff", fg = "#2b2430", near = 9 }: { text: string; at: V3; h: number; bg?: string; fg?: string; near?: number }) {
  const { t, ratio } = useMemo(() => {
    const size = 44, font = `800 ${size}px ${FONT}`, g0 = pen();
    g0.font = font;
    const w = Math.ceil(g0.measureText(text).width + size + 8), H = Math.ceil(size * 1.7);
    return { ratio: w / H, t: canvasTexture(w, H, (g) => { box(g, 4, 4, w - 8, H - 8, H / 2.4); fill(g, bg, 5); g.font = font; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, size / 2 + 4, H / 2 + 2); }) };
  }, [text, bg, fg]);
  useEffect(() => () => t.dispose(), [t]);
  const ref = useRef<THREE.Sprite>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = ref.current.getWorldPosition(spot).distanceTo(camera.position) > near; });
  return <sprite ref={ref} position={at} scale={[h * ratio, h, 1]}><spriteMaterial map={t} transparent depthWrite={false} toneMapped={false} fog={false} /></sprite>;
}

/** One line, cut with "…" where it stops fitting. */
export function cut(g: CanvasRenderingContext2D, text: string, width: number) {
  if (g.measureText(text).width <= width) return text;
  let s = text;
  while (s && g.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** Break at a space or after a hyphen when there is one, otherwise anywhere (Korean); at most `max` lines, the last one cut with "…". `left` says whether anything was cut. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const out: string[] = [];
  let rest = text;
  while (rest && out.length < max) {
    let n = 0, cut = 0;
    while (n < rest.length && g.measureText(rest.slice(0, n + 1)).width <= width) { n++; if (rest[n] === " " || rest[n - 1] === "-") cut = n; }
    if (n >= rest.length) { out.push(rest); rest = ""; break; }
    const at = cut > n * 0.5 ? cut : Math.max(1, n); // 빈칸이 너무 앞이면 그냥 자른다 — 첫 줄이 짧게 남지 않게
    out.push(rest.slice(0, at)); rest = rest.slice(at).trimStart();
  }
  const left = !!rest;
  if (left && out.length) out[out.length - 1] = cut(g, `${out[out.length - 1]} ${rest}`, width);
  return { lines: out, left };
}

// 말풍선 (jay, 2026-12-24: "the screen shows too big text that the content doesn't show fully. make it smaller"). 한 마디가 다 보이도록 말풍선을
// 넓히고, 길수록 글자를 조금씩 줄인다. 가장 작은 글자로도 넘치는 긴 글(붙여 넣은 기사 같은 것)은 "…"로 자르고, 전문은 아래 상자가 보여 준다.
// 단위는 센티미터다: 캔버스의 100 이 방의 1 m.
const SAY = { sizes: [34, 32, 30, 28, 26, 24], width: 1140, tall: 306, pad: 22, name: 34, tail: 24 };
/** How a line is set in a bubble: the size of its letters, its rows, the bubble's width, and whether some of it had to be left out. */
export function typeset(text: string) {
  const g = pen(), inner = SAY.width - SAY.pad * 2;
  for (const size of SAY.sizes) {
    const row = Math.round(size * 1.34), max = Math.floor((SAY.tall - SAY.pad * 2 - SAY.name) / row);
    g.font = `600 ${size}px ${FONT}`;
    const all = g.measureText(text.slice(0, 2000)).width;
    let { lines, left } = wrap(g, text, Math.min(inner, Math.max(260, Math.sqrt(all * row * 6))), max); // 짧은 말은 작고 도톰한 말풍선에
    if (left) ({ lines, left } = wrap(g, text, inner, max)); // 글자를 줄이기 전에 먼저 넓혀 본다
    if (!left || size === SAY.sizes[SAY.sizes.length - 1]) return { size, row, lines, left, w: Math.max(...lines.map((l) => g.measureText(l).width)) + SAY.pad * 2 };
  }
  throw new Error("unreachable");
}

/** A speech bubble whose tail points at `at`. It stays between `edge` metres left and right of the room's middle, so near a wall it leans the other way. */
export function Bubble({ who, text, color, at, edge }: { who: string; text: string; color: string; at: V3; edge: number }) {
  const { t, w, h, tip } = useMemo(() => {
    const s = typeset(text), g0 = pen(), { pad, name, tail } = SAY;
    g0.font = `800 26px ${FONT}`;
    const W = Math.ceil(Math.max(s.w, g0.measureText(who).width + pad * 2, 150)), H = pad * 2 + name + s.lines.length * s.row - (s.row - s.size);
    const from = Math.max(-edge * 100, Math.min(edge * 100 - W, at[0] * 100 - W / 2)), tip = Math.max(44, Math.min(W - 44, at[0] * 100 - from));
    return {
      w: W, h: H + tail, tip,
      t: canvasTexture(W, H + tail, (g) => {
        box(g, 4, 4, W - 8, H - 8, 24); fill(g, "#ffffff", 5);
        g.beginPath(); g.moveTo(tip - 15, H - 6); g.lineTo(tip, H + tail - 6); g.lineTo(tip + 15, H - 6); g.fillStyle = "#ffffff"; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
        g.textBaseline = "top";
        g.font = `800 26px ${FONT}`; g.fillStyle = color; g.fillText(who, pad, pad - 2);
        g.font = `600 ${s.size}px ${FONT}`; g.fillStyle = "#2b2430"; s.lines.forEach((l, i) => g.fillText(l, pad, pad + name + i * s.row));
      }),
    };
  }, [who, text, color, edge, at[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => t.dispose(), [t]);
  const ref = useRef<THREE.Sprite>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = ref.current.getWorldPosition(spot).distanceTo(camera.position) < 34; }); // 멀리서는 읽을 수 없으니 감춘다
  // 그림의 꼬리 끝이 at 에 온다. 돌아보아도 꼬리는 말하는 이의 머리 위에 있다
  return <sprite ref={ref} position={at} center={[tip / w, 0] as unknown as THREE.Vector2} scale={[w / 100, h / 100, 1]} renderOrder={5}><spriteMaterial map={t} transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} /></sprite>;
}
