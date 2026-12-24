"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, FONT, PLANE, Part, TUBE, canvasTexture, cut, fold, glass, lit, shade, type V3 } from "./art";
import { build, paintOf, type Built, type Put } from "./pieces";

// 부품 상자(pieces.ts)로 지은 것을 화면에 놓는 Kit 과, 부품으로 없는 물건들: 벽 화면 · 모니터 · 유리통 · 오락기 · 기차. 방마다 골라 놓는다(rooms.tsx).

const DARK = "#4b4458";
type At = { at: V3; turn?: number };

/* ── pieces on the screen ── */

const made = new Map<string, Built>(); // 한 번 지은 것은 방에 들어갔다 나와도 다시 짓지 않는다
const once = (key: string, puts: () => Put[]) => { let b = made.get(key); if (!b) made.set(key, (b = build(puts()))); return b; };
/** Something built from the kit. `id` names it, so it is built only once. */
export function Kit({ id, puts, cast = true }: { id: string; puts: () => Put[]; cast?: boolean }) {
  return <>{once(id, puts).map(({ slot, geo }) => <mesh key={slot} geometry={geo} material={paintOf(slot)} castShadow={cast && slot !== "pane"} receiveShadow={slot !== "glow"} />)}</>;
}

/* ── screens ── */

/** `on` marks the row that is picked, `dot` puts a green light before `b`. */
export type Row = { a: string; b?: string; sub?: string; c?: string; on?: boolean; dot?: boolean };
/** A framed picture on a wall. With `under`, which says what is at a height on the picture (or -1), those places can be clicked. */
function Framed({ at, turn = 0, w, h, map, under, onPick }: At & { w: number; h: number; map: THREE.Texture; under?: (y: number) => number; onPick?: (i: number) => void }) {
  useEffect(() => () => map.dispose(), [map]);
  /** What is under the mouse, or -1. */
  const hit = (e: ThreeEvent<MouseEvent | PointerEvent>) => under!((1 - (e.uv?.y ?? 1)) * h * 100);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Part c="#8a5a36" at={[0, 0, -0.1]} s={[w + 0.44, h + 0.44, 0.2]} />
      <Part c="#c98d52" at={[0, 0, -0.06]} s={[w + 0.2, h + 0.2, 0.16]} />
      <mesh geometry={PLANE} position={[0, 0, 0.03]} scale={[w, h, 1]} {...(under && onPick && {
        onClick: (e: ThreeEvent<MouseEvent>) => { const i = hit(e); if (e.delta > 8 || i < 0) return; e.stopPropagation(); onPick(i); },
        onPointerMove: (e: ThreeEvent<PointerEvent>) => { document.body.style.cursor = hit(e) < 0 ? "" : "pointer"; },
        onPointerOut: () => { document.body.style.cursor = ""; },
      })}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}
const pencil = (g: CanvasRenderingContext2D) => (s: string, x: number, y: number, size: number, c: string, weight: number, max: number) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = c; g.fillText(cut(g, s, max), x, y); };
/** The dark board, its title and the line under it. */
const slate = (g: CanvasRenderingContext2D, W: number, H: number, title: string) => {
  g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H); g.textBaseline = "middle"; pencil(g)(title, 30, 46, 38, "#ffd84d", 800, W - 60); g.fillStyle = "#33405e"; g.fillRect(30, 80, W - 60, 3);
};
/** The box behind something that can be picked. The picked one has a bright edge. */
const cell = (g: CanvasRenderingContext2D, y: number, w: number, h: number, on?: boolean) => {
  g.beginPath(); g.roundRect(16, y, w, h, 12); g.fillStyle = on ? "#33456f" : "#263150"; g.fill(); g.strokeStyle = on ? "#ffd84d" : "#3d4b70"; g.lineWidth = on ? 4 : 2; g.stroke();
};

/** How tall each row of a wall screen is, on its canvas. The rows start 92 below the top. */
const rowOf = (H: number, n: number, note?: string, two?: boolean) => Math.min(two ? 122 : 96, (H - 92 - (note ? 46 : 14)) / n);
/** A wall screen. `rows` is null while they load and "off" when the source doesn't answer. With `onPick` the rows can be clicked, and with `two` a long one takes two lines. */
export function Screen({ title, rows, note, off, at, w, h, turn = 0, onPick, two }: At & { title: string; rows: Row[] | "off" | null; note?: string; off: string; w: number; h: number; onPick?: (i: number) => void; two?: boolean }) {
  const list = JSON.stringify(rows), count = Array.isArray(rows) ? rows.length : 0;
  const under = (y: number) => { const i = Math.floor((y - 92) / rowOf(h * 100, count, note, two)); return i < count ? Math.max(i, -1) : -1; };
  const map = useMemo(() => canvasTexture(w * 100, h * 100, (g) => {
    const W = w * 100, H = h * 100, pad = 30, rs = JSON.parse(list) as Row[] | "off" | null;
    const write = pencil(g), say = (s: string, x: number, y: number, size: number, c: string, weight = 700, max = W - pad * 2) => write(s, x, y, size, c, weight, max);
    slate(g, W, H, title);
    if (!rs || rs === "off") { say(rs ? off : "…", pad, 80 + (H - 80) / 2, 32, "#9fb0cf"); return; }
    const step = rowOf(H, rs.length, note, two), size = two ? Math.min(38, step * 0.34) : Math.min(36, step * (rs.some((r) => r.sub) ? 0.42 : 0.58));
    rs.forEach((r, i) => {
      const y = 92 + step * (i + 0.5), up = r.sub ? size * 0.42 : 0;
      let right = 0;
      if (onPick) cell(g, y - step / 2 + 4, W - 32, step - 8, r.on);
      if (r.b) { g.font = `800 ${size * 1.08}px ${FONT}`; right = g.measureText(r.b).width; g.fillStyle = r.c ?? "#4ade80"; g.fillText(r.b, W - pad - right, y - up); }
      if (r.dot) { g.beginPath(); g.arc(W - pad - right - 22, y - up, 8, 0, 7); g.fillStyle = "#4ade80"; g.fill(); right += 34; }
      g.font = `700 ${size}px ${FONT}`;
      const max = W - pad * 2 - right - 24, ls = two ? fold(g, r.a, max, 2) : [r.a];
      ls.forEach((l, k) => say(l, pad, y - up + (k - (ls.length - 1) / 2) * size * 1.2, size, "#ffffff", 700, max));
      if (r.sub) say(r.sub, pad, y + size * 0.72, size * 0.72, "#9fb0cf", 600);
    });
    if (note) say(note, pad, H - 28, 21, "#9fb0cf", 600);
  }), [title, list, note, off, w, h, !!onPick, two]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Framed at={at} turn={turn} w={w} h={h} map={map} under={onPick && under} onPick={onPick} />;
}

/** What was just said, oldest first, on a wall. Short ones leave their room to the long ones, and what still doesn't fit ends in "…": a click on it goes back to it. */
export function Heard({ title, lines, at, w, h, turn = 0, onPick }: At & { title: string; lines: { who: string; text: string; c: string; on: boolean }[]; w: number; h: number; onPick: (i: number) => void }) {
  const list = JSON.stringify(lines);
  const { map, ends } = useMemo(() => {
    const ls = JSON.parse(list) as typeof lines, ends: number[] = [];
    return { ends, map: canvasTexture(w * 100, h * 100, (g) => {
      const W = w * 100, H = h * 100, size = 33, row = 42, name = 50, gap = 12;
      slate(g, W, H, title);
      g.font = `600 ${size}px ${FONT}`;
      const all = ls.map((l) => fold(g, l.text.replace(/\s+/g, " ").slice(0, 900), W - 60, 12)), get = ls.map(() => 0);
      for (let left = Math.floor((H - 92 - ls.length * (name + gap + 12)) / row), more = true; left > 0 && more;) { more = false; for (let i = ls.length - 1; i >= 0 && left > 0; i--) if (get[i] < all[i].length) { get[i]++; left--; more = true; } } // 한 줄씩 돌아가며, 새 말부터
      let y = 94;
      ls.forEach((l, i) => {
        const tall = name + get[i] * row + 12;
        cell(g, y, W - 32, tall, l.on); pencil(g)(l.who, 30, y + 27, 31, l.c, 800, W - 60);
        g.font = `600 ${size}px ${FONT}`; g.fillStyle = l.on ? "#ffffff" : "#d5def0";
        (get[i] < all[i].length ? fold(g, l.text.replace(/\s+/g, " ").slice(0, 900), W - 60, get[i]) : all[i]).forEach((t, k) => g.fillText(t, 30, y + name + 18 + k * row));
        y += tall + gap; ends.push(y - gap / 2);
      });
    }) };
  }, [title, list, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Framed at={at} turn={turn} w={w} h={h} map={map} under={(y) => (y < 92 ? -1 : ends.findIndex((e) => y < e))} onPick={onPick} />;
}

/** Painted words, as on a doormat or a plate. */
export function Words({ text, at, w, h, r, bg, fg = "#ffffff" }: { text: string; at: V3; w: number; h: number; r?: V3; bg: string; fg?: string }) {
  const map = useMemo(() => canvasTexture(w * 100, h * 100, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w * 100, h * 100);
    let size = h * 62; do g.font = `800 ${size--}px ${FONT}`; while (g.measureText(text).width > w * 88 && size > 10);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, w * 50, h * 52);
  }), [text, w, h, bg, fg]);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh geometry={PLANE} position={at} rotation={r} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>;
}

/* ── what the kit has no model for ── */

/** A monitor that shows a few lines going up. It stands on a desk and faces +z. */
export const Monitor = ({ at, turn = 0, c = "#4ade80" }: At & { c?: string }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Part c={DARK} at={[0, 0.16, 0]} s={[0.16, 0.32, 0.12]} />
    <Part c={DARK} at={[0, 0.72, 0]} s={[1.25, 0.84, 0.12]} />
    <mesh geometry={PLANE} material={lit("#1d2436")} position={[0, 0.72, 0.07]} scale={[1.1, 0.7, 1]} />
    {[0.2, 0.42, 0.32, 0.55].map((k, i) => <mesh key={i} geometry={PLANE} material={lit(c)} position={[-0.36 + i * 0.24, 0.43 + k / 2, 0.08]} scale={[0.14, k, 1]} />)}
  </group>
);

/** Turns slowly and bobs a little. */
export function Turning({ still, speed = 0.7, bob = 0.12, children }: { still: boolean; speed?: number; bob?: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (g.current && !still) { g.current.rotation.y = clock.elapsedTime * speed; g.current.position.y = bob + Math.sin(clock.elapsedTime * 2) * bob; } });
  return <group ref={g}>{children}</group>;
}

/** A glass tank filled to `level` (0 to 1). */
export const Tank = ({ at, c, level, r = 1.4, h = 3.2 }: At & { c: string; level: number; r?: number; h?: number }) => (
  <group position={at}>
    <Part g={TUBE} c="#8a5a36" at={[0, 0.3, 0]} s={[r + 0.12, 0.3, r + 0.12]} />
    <mesh geometry={TUBE} material={lit(c)} position={[0, 0.42 + (h * level) / 2, 0]} scale={[r - 0.1, h * level, r - 0.1]} />
    <mesh geometry={TUBE} material={glass()} position={[0, 0.4 + h / 2, 0]} scale={[r, h, r]} />
    <Part g={TUBE} c="#8a5a36" at={[0, h + 0.5, 0]} s={[r + 0.12, 0.24, r + 0.12]} />
  </group>
);

export const Cabinet = ({ at, turn = 0, c, screen }: At & { c: string; screen: string }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Part c={c} at={[0, 1.6, 0]} s={[1.9, 3.2, 1.3]} />
    <Part c="#ffd84d" at={[0, 3.45, 0.2]} s={[2, 0.55, 1.5]} />
    <Part c={DARK} at={[0, 2.3, 0.62]} s={[1.5, 1.2, 0.12]} />
    <mesh geometry={PLANE} material={lit(screen)} position={[0, 2.3, 0.7]} scale={[1.25, 0.95, 1]} />
    <Part c={shade(c, 0.8)} at={[0, 1.35, 0.95]} s={[1.8, 0.2, 0.8]} />
    <Part g={TUBE} c={DARK} at={[-0.45, 1.62, 1]} s={[0.05, 0.4, 0.05]} />
    <Part g={BALL} c="#ef5148" at={[-0.45, 1.86, 1]} s={[0.14, 0.14, 0.14]} />
    {[0.25, 0.58].map((x, i) => <Part key={x} g={TUBE} c={i ? "#4da3ff" : "#4ade80"} at={[x, 1.48, 1]} s={[0.12, 0.08, 0.12]} />)}
  </group>
);

/** A steam engine at the end of its track, facing the room. */
export const Train = ({ at, c }: At & { c: string }) => (
  <group position={at}>
    {[-0.75, 0.75].map((x) => <Part key={x} c="#8d97a5" at={[x, 0.12, 1.4]} s={[0.12, 0.14, 6]} />)}
    {[-1.2, -0.3, 0.6, 1.5, 2.4, 3.3, 4.2].map((z) => <Part key={z} c="#8a5a36" at={[0, 0.04, z]} s={[2.3, 0.1, 0.34]} />)}
    <Part c={shade(c, 0.72)} at={[0, 0.78, -0.1]} s={[1.9, 0.34, 3.2]} />
    <Part c={c} at={[0, 1.95, -1]} s={[2.4, 2.1, 1.5]} /><Part c={shade(c, 0.62)} at={[0, 3.1, -1]} s={[2.8, 0.2, 1.9]} />
    {[-0.86, 0.86].map((x) => <Part key={x} mat={lit("#ffeaa6")} at={[x, 2.4, -0.23]} s={[0.46, 0.62, 0.06]} />)}
    <Part g={TUBE} c={c} at={[0, 1.7, 0.5]} s={[0.84, 1.8, 0.84]} r={[Math.PI / 2, 0, 0]} />
    {[-0.1, 0.6, 1.28].map((z) => <Part key={z} g={TUBE} c="#f2b632" at={[0, 1.7, z]} s={[0.88, 0.09, 0.88]} r={[Math.PI / 2, 0, 0]} />)}
    <Part g={TUBE} c={DARK} at={[0, 1.7, 1.42]} s={[0.76, 0.12, 0.76]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} mat={lit("#fff1bf")} at={[0, 1.8, 1.52]} s={[0.27, 0.12, 0.27]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c="#f2b632" at={[0, 1.8, 1.48]} s={[0.35, 0.12, 0.35]} r={[Math.PI / 2, 0, 0]} />
    <Part g={TUBE} c={DARK} at={[0, 2.8, 0.98]} s={[0.2, 0.7, 0.2]} /><Part g={TUBE} c="#f2b632" at={[0, 3.16, 0.98]} s={[0.32, 0.16, 0.32]} /><Part g={BALL} c="#f2b632" at={[0, 2.54, 0.25]} s={[0.28, 0.3, 0.28]} />
    {[-1, 1].flatMap((k) => [-1.1, 0.1, 1.1].map((z, i) => <group key={`${k} ${z}`} position={[k * 0.98, i ? 0.52 : 0.66, z]} rotation={[0, 0, Math.PI / 2]}><Part g={TUBE} c={DARK} at={[0, 0, 0]} s={[i ? 0.36 : 0.5, 0.16, i ? 0.36 : 0.5]} /><Part g={TUBE} c="#ef5148" at={[0, k * -0.03, 0]} s={[i ? 0.22 : 0.34, 0.18, i ? 0.22 : 0.34]} /></group>))}
    <Part c="#ef5148" at={[0, 0.8, 1.6]} s={[2.1, 0.3, 0.16]} />{[-0.8, -0.4, 0, 0.4, 0.8].map((x) => <Part key={x} c="#ef5148" at={[x * 0.9, 0.42, 1.86]} s={[0.14, 0.72, 0.12]} r={[-0.6, 0, x * -0.25]} />)}
  </group>
);
