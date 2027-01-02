"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// 원더랜드의 기본 도구 (jay, 2026-12-21: "make the town colorful like this"): 간단한 도형과 물감, 캔버스에 그리는 글씨.
// 집 · 가구 · 나무는 받아 온 모델이다(pieces.ts). 여기 있는 도형은 부품 상자에 없는 것, 곧 화면 · 기차 · 오락기 · 유리통 같은 것에만 쓴다.

export type V3 = [number, number, number];

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const BALL = new THREE.SphereGeometry(1, 22, 16);
export const TUBE = new THREE.CylinderGeometry(1, 1, 1, 20);
export const DISC = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
export const DOME = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2);
export const PLANE = new THREE.PlaneGeometry(1, 1);

/* ── materials ── */

/** Mix a little white into the scenery's linear RGB once, before either renderer
 * uploads it. A smaller mix in deep shade keeps the edges and wood grain clear. */
export function softenPaint(colors: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i), g = colors.getY(i), b = colors.getZ(i);
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const white = 0.012 + 0.15 * Math.min(1, luminance);
    colors.setXYZ(i, r + white * (1 - r), g + white * (1 - g), b + white * (1 - b));
  }
}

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

// 글꼴은 Pretendard(SIL OFL 1.1, public/live/town/pretendard-OFL.txt)다 (jay, 2026-12-31: "폰트가 너무 구린데, 뭐 좀 괜찮은 폰트 없을까" · "난 5번"). 12월 23일부터는
// 둥근 Jua 였다. globals.css 가 굵기마다 파일 하나씩 싣고, pieces.ts 가 간판에 쓰는 굵기가 올 때까지 마을 짓기를 기다린다
/** Wonderland's own font family (globals.css). */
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

/* ── words ── */

const pen = () => document.createElement("canvas").getContext("2d")!;
const spot = new THREE.Vector3();

const LETTERS = 44, TALL = Math.ceil(LETTERS * 1.7); // 표지 그림의 글자 크기와 높이 (px)
/** How much smaller a sign `h` metres high has to be drawn, `far` metres off, so that its letters are at most `most` px on a screen `H` px high. */
export const shrink = (h: number, most: number, far: number, fov: number, H: number) => Math.min(1, most / (((h * LETTERS) / TALL) * (H / 2 / Math.tan((fov * Math.PI) / 360) / Math.max(0.1, far))));
/** A sign that always faces the camera. It steps out of the way when the camera is nearer than `near` metres (9 unless set), so it never fills the screen. With `most` its letters never get bigger than that on the screen (px),
 *  however near the camera comes. */
export function Pill({ text, at, h, bg = "#ffffff", fg = "#2b2430", near = 9, most }: { text: string; at: V3; h: number; bg?: string; fg?: string; near?: number; most?: number }) {
  const { t, ratio } = useMemo(() => {
    const size = LETTERS, font = `800 ${size}px ${FONT}`, g0 = pen();
    g0.font = font;
    const w = Math.ceil(g0.measureText(text).width + size + 8), H = TALL;
    return { ratio: w / H, t: canvasTexture(w, H, (g) => { box(g, 4, 4, w - 8, H - 8, H / 2.4); fill(g, bg, 5); g.font = font; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, size / 2 + 4, H / 2 + 2); }) };
  }, [text, bg, fg]);
  useEffect(() => () => t.dispose(), [t]);
  const ref = useRef<THREE.Sprite>(null);
  useFrame(({ camera, size }) => {
    if (!ref.current) return;
    const far = ref.current.getWorldPosition(spot).distanceTo(camera.position); ref.current.visible = far > near;
    if (most) { const k = shrink(h, most, far, (camera as THREE.PerspectiveCamera).fov, size.height); ref.current.scale.set(h * ratio * k, h * k, 1); }
  });
  return <sprite ref={ref} position={at} scale={[h * ratio, h, 1]} renderOrder={2}><spriteMaterial map={t} transparent depthWrite={false} toneMapped={false} fog={false} /></sprite>;
}

/** One line, cut with "…" where it stops fitting. */
export function cut(g: CanvasRenderingContext2D, text: string, width: number) {
  if (g.measureText(text).width <= width) return text;
  let s = text;
  while (s && g.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** Break at a space or after a hyphen when there is one, otherwise anywhere (Korean); at most `max` lines, the last one cut with "…". */
export function fold(g: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const out: string[] = [];
  let rest = text;
  while (rest && out.length < max) {
    let n = 0, cut = 0;
    while (n < rest.length && g.measureText(rest.slice(0, n + 1)).width <= width) { n++; if (rest[n] === " " || rest[n - 1] === "-") cut = n; }
    if (n >= rest.length) { out.push(rest); rest = ""; break; }
    const at = cut > n * 0.5 ? cut : Math.max(1, n); // 빈칸이 너무 앞이면 그냥 자른다 — 첫 줄이 짧게 남지 않게
    out.push(rest.slice(0, at)); rest = rest.slice(at).trimStart();
  }
  if (rest && out.length) out[out.length - 1] = cut(g, `${out[out.length - 1]} ${rest}`, width);
  return out;
}
