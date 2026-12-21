"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// J-Town 의 그림체 (jay, 2026-12-21: "make the town colorful like this", 만화풍 거리 그림): 먹선, 파스텔 벽, 빨간 지붕,
// 줄무늬 차양, 분홍 타일 길. 창 · 문 · 차양 · 울타리 · 타일은 캔버스에 직접 그린다 — 받아 온 그림 파일은 없다.
// 먹선은 같은 모양을 조금 크게, 뒷면만 검게 한 번 더 그린 것이다.

export type V3 = [number, number, number];

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const BALL = new THREE.SphereGeometry(1, 22, 16);
export const TUBE = new THREE.CylinderGeometry(1, 1, 1, 20);
export const CONE = new THREE.ConeGeometry(1, 1, 18);
export const SPIRE = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4); // 네모 뿔 지붕, 밑변 1×1
export const DISC = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
export const DOME = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2);
export const PLANE = new THREE.PlaneGeometry(1, 1);
export const GABLE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
})();

/* ── materials ── */

// 두 단계로만 밝아지는 만화 음영
export const STEPS = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const mats = new Map<string, THREE.Material>();
const keep = <T extends THREE.Material>(k: string, make: () => T) => { let x = mats.get(k); if (!x) mats.set(k, (x = make())); return x as T; };
export const m = (c: string) => keep(c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: STEPS }));
export const lit = (c: string) => keep(`!${c}`, () => new THREE.MeshBasicMaterial({ color: c }));
export const glass = () => keep("glass", () => new THREE.MeshToonMaterial({ color: "#c9f5e4", gradientMap: STEPS, transparent: true, opacity: 0.6 }));
export const ink = new THREE.MeshBasicMaterial({ color: "#3b3340", side: THREE.BackSide });
/** Takes clicks and draws nothing. */
export const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export const setNightInk = (night: boolean) => ink.color.set(night ? "#070a14" : "#3b3340");
export const shade = (c: string, k = 0.8) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

/** A shape's scale with a line of width t around it. */
const grow = (g: THREE.BufferGeometry, [x, y, z]: V3, t: number): V3 =>
  g === BALL || g === DOME ? [x + t, y + t, z + t] : g === TUBE || g === CONE ? [x + t, y + t * 2.4, z + t] : [x + t * 2, y + t * 2, z + t * 2];

export function Part({ g = BOX, c, mat, at, s, r, line = 0.08, cast = true }: { g?: THREE.BufferGeometry; c?: string; mat?: THREE.Material; at: V3; s: V3; r?: V3; line?: number; cast?: boolean }) {
  return (<>
    <mesh geometry={g} material={mat ?? m(c!)} position={at} scale={s} rotation={r} castShadow={cast} />
    {line > 0 && <mesh geometry={g} material={ink} position={g === GABLE ? [at[0], at[1] - line, at[2]] : at} scale={grow(g, s, line)} rotation={r} />}
  </>);
}

/** Many copies of one shape in one draw, with their ink lines in a second. */
export function Many({ g, c, items, line = 0.08 }: { g: THREE.BufferGeometry; c: string; items: { at: V3; s: V3 }[]; line?: number }) {
  const a = useRef<THREE.InstancedMesh>(null), b = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    items.forEach(({ at, s }, i) => {
      o.position.set(...at); o.scale.set(...s); o.updateMatrix(); a.current!.setMatrixAt(i, o.matrix);
      o.scale.set(...grow(g, s, line)); o.updateMatrix(); b.current?.setMatrixAt(i, o.matrix);
    });
    for (const x of [a.current, b.current]) if (x) { x.instanceMatrix.needsUpdate = true; x.computeBoundingSphere(); }
  }, [g, items, line]);
  return (<>
    <instancedMesh ref={a} args={[g, m(c), items.length]} material={m(c)} castShadow />
    {line > 0 && <instancedMesh ref={b} args={[g, ink, items.length]} />}
  </>);
}

/* ── drawings on canvas ── */

export const FONT = `system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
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
const arch = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 5) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const fill = (g: CanvasRenderingContext2D, c: string, line = 4) => { g.fillStyle = c; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
const stroke = (g: CanvasRenderingContext2D, c: string, w: number, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };

export type Pic = "arch" | "square" | "round" | "door" | "doors" | "hole" | "holes" | "bars" | "awning" | "fence" | "clock";
const SIZE: Record<Pic, [number, number]> = { arch: [96, 128], square: [112, 112], round: [96, 96], door: [100, 150], doors: [150, 150], hole: [100, 150], holes: [150, 150], bars: [220, 150], awning: [360, 120], fence: [128, 64], clock: [96, 96] };

function paint(g: CanvasRenderingContext2D, k: Pic, c: string, night: boolean) {
  const [w, h] = SIZE[k], pane = night ? "#ffdf85" : "#cdf0fb";
  const shine = (x: number, y: number) => { if (!night) { stroke(g, "#ffffff", 5, x, y + 18, x + 16, y); stroke(g, "#ffffff", 3, x + 9, y + 21, x + 21, y + 6); } };
  switch (k) {
    case "arch":
      arch(g, 8, 6, w - 16, h - 22); fill(g, c);
      arch(g, 19, 17, w - 38, h - 44); fill(g, pane, 3); shine(26, 62);
      stroke(g, c, 7, w / 2, 18, w / 2, h - 28); stroke(g, c, 7, 20, 50, w - 20, 50);
      box(g, 3, h - 20, w - 6, 14); fill(g, c);
      break;
    case "square":
      box(g, 8, 8, w - 16, h - 24); fill(g, c);
      box(g, 19, 19, w - 38, h - 46, 3); fill(g, pane, 3); shine(27, 40);
      stroke(g, c, 7, w / 2, 20, w / 2, h - 28);
      box(g, 3, h - 22, w - 6, 14); fill(g, c);
      break;
    case "round":
      g.beginPath(); g.arc(w / 2, h / 2, 40, 0, 7); fill(g, c);
      g.beginPath(); g.arc(w / 2, h / 2, 29, 0, 7); fill(g, pane, 3);
      stroke(g, c, 6, w / 2, 20, w / 2, h - 20); stroke(g, c, 6, 20, h / 2, w - 20, h / 2);
      break;
    case "door":
      arch(g, 6, 5, w - 12, h - 7); fill(g, c, 5);
      arch(g, 24, 22, w - 48, 36); fill(g, pane, 4); stroke(g, c, 5, w / 2, 24, w / 2, 56);
      g.beginPath(); g.arc(w - 24, 92, 6, 0, 7); fill(g, "#ffd84d", 3);
      break;
    case "doors":
      box(g, 5, 5, w - 10, h - 7); fill(g, c, 5);
      for (const x of [16, 80]) { box(g, x, 18, 54, h - 34, 4); fill(g, pane, 4); shine(x + 12, 40); }
      for (const x of [62, 88]) stroke(g, INK, 11, x, 66, x, 98);
      for (const x of [62, 88]) stroke(g, "#ffd84d", 6, x, 66, x, 98);
      break;
    case "hole": case "holes": { // 열린 문 안쪽: 문틀, 불 켜진 방, 바닥
      const way = (d: number) => (k === "hole" ? arch(g, 6 + d, 5 + d, w - 12 - d * 2, h - 7 - d) : box(g, 5 + d, 5 + d, w - 10 - d * 2, h - 7 - d, 4));
      way(0); fill(g, c, 5); way(9); fill(g, "#ffe6a3", 4);
      g.save(); way(11); g.clip(); g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.3, h * 0.72); g.lineTo(w * 0.7, h * 0.72); g.lineTo(w, h); g.closePath(); fill(g, "#e9a86c", 3); g.restore();
      break;
    }
    case "bars": // 정산 문의 쇠창살 두 짝
      for (const x of [5, 112]) {
        box(g, x, 6, 103, h - 10, 4); g.strokeStyle = INK; g.lineWidth = 13; g.stroke(); g.strokeStyle = c; g.lineWidth = 7; g.stroke();
        for (let i = 1; i < 5; i++) { stroke(g, INK, 10, x + i * 20.6, 8, x + i * 20.6, h - 6); stroke(g, c, 5, x + i * 20.6, 8, x + i * 20.6, h - 6); }
      }
      for (const x of [101, 119]) { g.beginPath(); g.arc(x, h * 0.55, 7, 0, 7); fill(g, "#ffd84d", 3); }
      break;
    case "awning": { // c 와 흰색 줄무늬, 아래는 물결
      const n = 9, s = (w - 8) / n;
      for (let i = 0; i < n; i++) {
        const x = 4 + i * s;
        g.beginPath(); g.moveTo(x, 5); g.lineTo(x + s, 5); g.lineTo(x + s, 84); g.arc(x + s / 2, 84, s / 2, 0, Math.PI); g.closePath();
        fill(g, i % 2 ? "#ffffff" : c, 4);
      }
      stroke(g, INK, 5, 4, 5, w - 4, 5);
      break;
    }
    case "fence":
      for (const y of [24, 44]) { box(g, -6, y, w + 12, 8, 1); fill(g, "#ffffff", 3); }
      for (let x = 4; x < w; x += 16) { g.beginPath(); g.moveTo(x, 62); g.lineTo(x, 12); g.lineTo(x + 5, 4); g.lineTo(x + 10, 12); g.lineTo(x + 10, 62); g.closePath(); fill(g, "#ffffff", 3); }
      break;
    case "clock":
      g.beginPath(); g.arc(w / 2, h / 2, 42, 0, 7); fill(g, c, 5);
      g.beginPath(); g.arc(w / 2, h / 2, 31, 0, 7); fill(g, night ? "#fff1bf" : "#ffffff", 3);
      stroke(g, INK, 5, w / 2, h / 2, w / 2, 26); stroke(g, INK, 5, w / 2, h / 2, w / 2 + 14, h / 2 + 6);
      break;
  }
}
const GLOWS = new Set<Pic>(["arch", "square", "round", "clock", "hole", "holes"]);

export const drawing = (k: Pic, c: string, night: boolean, repeat?: number) =>
  keep(`pic ${k} ${c} ${night && k !== "fence" && k !== "awning"} ${repeat ?? 1}`, () => {
    const map = canvasTexture(...SIZE[k], (g) => paint(g, k, c, night));
    if (repeat) { map.wrapS = THREE.RepeatWrapping; map.repeat.x = repeat; }
    // 창은 밤에 빛난다. 문과 차양은 빛을 받는다
    return GLOWS.has(k) ? new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }) : new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
  });

/** One of the drawings above, on a wall. Its colour is the frame, the door or the stripes. */
export function Decal({ k, c, night, at, w, h, r, repeat }: { k: Pic; c: string; night: boolean; at: V3; w: number; h: number; r?: V3; repeat?: number }) {
  return <mesh geometry={PLANE} material={drawing(k, c, night, repeat)} position={at} rotation={r} scale={[w, h, 1]} />;
}

/** Pink paving with hand-drawn joints. `size` is one tile in metres. */
export function pavement(x0: number, z0: number, w: number, d: number, size = 2.6) {
  const N = 4, S = 512, u = S / N;
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const map = canvasTexture(S, S, (g) => {
    g.fillStyle = "#f9d2c6"; g.fillRect(0, 0, S, S);
    g.strokeStyle = "#f3ab95"; g.lineWidth = 6;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const across of [true, false]) {
      const cut = rnd() < 0.3 ? 14 + rnd() * 22 : 0; // 군데군데 끊긴 줄
      g.beginPath();
      for (let q = 0; q <= 6; q++) {
        const p = cut + ((u - cut) * q) / 6, wob = q === 0 || q === 6 ? 0 : (rnd() - 0.5) * 3, a = i * u + u / 2 + wob, b = j * u + p;
        if (across) g.lineTo(b, a); else g.lineTo(a, b);
      }
      g.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const t = N * size;
  map.repeat.set(w / t, d / t); map.offset.set(x0 / t, -(z0 + d) / t);
  return new THREE.MeshLambertMaterial({ map });
}

/* ── words ── */

const pen = () => document.createElement("canvas").getContext("2d")!;
const spot = new THREE.Vector3();

/** A sign that always faces the camera. It steps out of the way when the camera is almost touching it. */
export function Pill({ text, at, h, bg = "#ffffff", fg = "#2b2430" }: { text: string; at: V3; h: number; bg?: string; fg?: string }) {
  const { t, ratio } = useMemo(() => {
    const size = 44, font = `800 ${size}px ${FONT}`, g0 = pen();
    g0.font = font;
    const w = Math.ceil(g0.measureText(text).width + size + 8), H = Math.ceil(size * 1.7);
    return { ratio: w / H, t: canvasTexture(w, H, (g) => { box(g, 4, 4, w - 8, H - 8, H / 2.4); fill(g, bg, 5); g.font = font; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, size / 2 + 4, H / 2 + 2); }) };
  }, [text, bg, fg]);
  useEffect(() => () => t.dispose(), [t]);
  const ref = useRef<THREE.Sprite>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = ref.current.getWorldPosition(spot).distanceTo(camera.position) > 9; });
  return <sprite ref={ref} position={at} scale={[h * ratio, h, 1]}><spriteMaterial map={t} transparent depthWrite={false} toneMapped={false} fog={false} /></sprite>;
}

/** One line, cut with "…" where it stops fitting. */
export function cut(g: CanvasRenderingContext2D, text: string, width: number) {
  if (g.measureText(text).width <= width) return text;
  let s = text;
  while (s && g.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** Break at a space when there is one, otherwise anywhere (Korean); at most `max` lines, the last one cut with "…". */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const out: string[] = [];
  let rest = text;
  while (rest && out.length < max) {
    let n = 0, cut = 0;
    while (n < rest.length && g.measureText(rest.slice(0, n + 1)).width <= width) { n++; if (rest[n] === " ") cut = n; }
    if (n >= rest.length) { out.push(rest); rest = ""; break; }
    const at = cut > n * 0.5 ? cut : Math.max(1, n); // 빈칸이 너무 앞이면 그냥 자른다 — 첫 줄이 짧게 남지 않게
    out.push(rest.slice(0, at)); rest = rest.slice(at).trimStart();
  }
  if (rest && out.length) out[out.length - 1] = cut(g, `${out[out.length - 1]} ${rest}`, width);
  return out;
}

export function Bubble({ who, text, color, at, width = 6.4 }: { who: string; text: string; color: string; at: V3; width?: number }) {
  const { t, w, h } = useMemo(() => {
    const W = 460, pad = 24, g0 = pen();
    g0.font = `600 27px ${FONT}`;
    const lines = wrap(g0, text, W - pad * 2, 3), H = pad * 2 + 30 + lines.length * 36;
    return {
      w: W, h: H + 22,
      t: canvasTexture(W, H + 22, (g) => {
        box(g, 4, 4, W - 8, H - 8, 26); fill(g, "#ffffff", 5);
        g.beginPath(); g.moveTo(W / 2 - 15, H - 6); g.lineTo(W / 2, H + 16); g.lineTo(W / 2 + 15, H - 6); g.fillStyle = "#ffffff"; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
        g.textBaseline = "top";
        g.font = `800 24px ${FONT}`; g.fillStyle = color; g.fillText(who, pad, pad);
        g.font = `600 27px ${FONT}`; g.fillStyle = "#2b2430"; lines.forEach((l, i) => g.fillText(l, pad, pad + 32 + i * 36));
      }),
    };
  }, [who, text, color]);
  useEffect(() => () => t.dispose(), [t]);
  const k = width / w, ref = useRef<THREE.Sprite>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = ref.current.getWorldPosition(spot).distanceTo(camera.position) < 34; }); // 멀리서는 읽을 수 없으니 감춘다
  // 꼬리 끝이 말하는 이의 머리 위에 오도록 가운데를 올린다
  return <sprite ref={ref} position={[at[0], at[1] + (h * k) / 2, at[2]]} scale={[w * k, h * k, 1]} renderOrder={5}><spriteMaterial map={t} transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} /></sprite>;
}
