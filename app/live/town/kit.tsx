"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, CONE, FONT, PLANE, Part, TUBE, canvasTexture, cut, glass, lit, shade, type V3 } from "./art";

// 건물 안을 채우는 가구와 화면. 방마다 이것들을 골라 놓는다(rooms.tsx).

const DARK = "#4b4458";
type At = { at: V3; turn?: number };

/* ── screens ── */

export type Row = { a: string; b?: string; sub?: string; c?: string };
/** A wall screen. `rows` is null while they load and "off" when the source doesn't answer. */
export function Screen({ title, rows, note, off, at, w, h, turn = 0, legs }: At & { title: string; rows: Row[] | "off" | null; note?: string; off: string; w: number; h: number; legs?: boolean }) {
  const list = JSON.stringify(rows);
  const map = useMemo(() => canvasTexture(w * 100, h * 100, (g) => {
    const W = w * 100, H = h * 100, pad = 30, rs = JSON.parse(list) as Row[] | "off" | null;
    const say = (s: string, x: number, y: number, size: number, c: string, weight = 700, max = W - pad * 2) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = c; g.fillText(cut(g, s, max), x, y); };
    g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H);
    g.textBaseline = "middle";
    say(title, pad, 46, 38, "#ffd84d", 800);
    g.fillStyle = "#33405e"; g.fillRect(pad, 80, W - pad * 2, 3);
    if (!rs || rs === "off") { say(rs ? off : "…", pad, 80 + (H - 80) / 2, 32, "#9fb0cf"); return; }
    const foot = note ? 46 : 14, step = Math.min(96, (H - 92 - foot) / rs.length), size = Math.min(36, step * (rs.some((r) => r.sub) ? 0.42 : 0.58));
    rs.forEach((r, i) => {
      const y = 92 + step * (i + 0.5), up = r.sub ? size * 0.42 : 0;
      let right = 0;
      if (r.b) { g.font = `800 ${size * 1.08}px ${FONT}`; right = g.measureText(r.b).width; g.fillStyle = r.c ?? "#4ade80"; g.fillText(r.b, W - pad - right, y - up); }
      say(r.a, pad, y - up, size, "#ffffff", 700, W - pad * 2 - right - 24);
      if (r.sub) say(r.sub, pad, y + size * 0.72, size * 0.72, "#9fb0cf", 600);
    });
    if (note) say(note, pad, H - 28, 21, "#9fb0cf", 600);
  }), [title, list, note, off, w, h]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Part c="#8f7fdc" at={[0, 0, -0.1]} s={[w + 0.4, h + 0.4, 0.2]} />
      <mesh geometry={PLANE} position={[0, 0, 0.03]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
      {legs && [-1, 1].map((k) => <Part key={k} g={TUBE} c="#e58a62" at={[k * w * 0.36, -at[1] / 2 - h / 4, -0.1]} s={[0.11, at[1] - h / 2, 0.11]} line={0.05} />)}
    </group>
  );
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

/* ── furniture ── */

export function Desk({ at, turn = 0, c = "#f0a35e", w = 3, d = 1.4, h = 1.1, children }: At & { c?: string; w?: number; d?: number; h?: number; children?: ReactNode }) {
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Part c={c} at={[0, h, 0]} s={[w, 0.18, d]} line={0.05} />
      {[-1, 1].map((k) => <Part key={k} c={shade(c, 0.82)} at={[k * (w / 2 - 0.25), h / 2, 0]} s={[0.18, h, d - 0.2]} line={0.04} />)}
      {children && <group position={[0, h + 0.09, 0]}>{children}</group>}
    </group>
  );
}

/** A monitor that shows a few lines going up. It stands on a desk and faces +z. */
export const Monitor = ({ at, turn = 0, c = "#4ade80" }: At & { c?: string }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Part c={DARK} at={[0, 0.16, 0]} s={[0.16, 0.32, 0.12]} line={0.03} />
    <Part c={DARK} at={[0, 0.72, 0]} s={[1.25, 0.84, 0.12]} line={0.04} />
    <mesh geometry={PLANE} material={lit("#1d2436")} position={[0, 0.72, 0.07]} scale={[1.1, 0.7, 1]} />
    {[0.2, 0.42, 0.32, 0.55].map((k, i) => <mesh key={i} geometry={PLANE} material={lit(c)} position={[-0.36 + i * 0.24, 0.43 + k / 2, 0.08]} scale={[0.14, k, 1]} />)}
  </group>
);

export const Counter = ({ at, turn = 0, w = 5, c, top = "#ffffff" }: At & { w?: number; c: string; top?: string }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Part c={c} at={[0, 0.6, 0]} s={[w, 1.2, 1.1]} line={0.06} />
    <Part c={top} at={[0, 1.28, 0]} s={[w + 0.3, 0.16, 1.4]} line={0.05} />
  </group>
);

export const RoundTable = ({ at, r = 1.2, c = "#ffffff" }: At & { r?: number; c?: string }) => (
  <group position={at}>
    <Part g={TUBE} c={c} at={[0, 1.05, 0]} s={[r, 0.14, r]} line={0.05} />
    <Part g={TUBE} c="#f0a35e" at={[0, 0.5, 0]} s={[0.16, 1, 0.16]} line={0.05} />
  </group>
);

export const Plant = ({ at, k = 1 }: At & { k?: number }) => (
  <group position={at} scale={k}>
    <Part g={TUBE} c="#ef6a5a" at={[0, 0.4, 0]} s={[0.42, 0.8, 0.42]} line={0.05} />
    {[[0, 1.7, 0, 0.62], [-0.4, 1.25, 0.15, 0.46], [0.42, 1.3, 0.1, 0.48]].map(([x, y, z, r]) => <Part key={x} g={BALL} c="#6fcb84" at={[x, y, z]} s={[r, r, r]} line={0.06} />)}
  </group>
);

const SPINES = ["#ef5148", "#5b9fe3", "#f8d648", "#6fcb84", "#a99be3", "#f3a6cc", "#f08a3a"];
export function Bookshelf({ at, turn = 0, w = 3.4, h = 4.4 }: At & { w?: number; h?: number }) {
  const shelves = Math.floor(h / 1.05), n = Math.floor((w - 0.5) / 0.27);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Part c="#c77a52" at={[0, h / 2, -0.35]} s={[w, h, 0.14]} line={0.06} />
      {[-1, 1].map((k) => <Part key={k} c="#e58a62" at={[k * (w / 2 - 0.08), h / 2, 0]} s={[0.16, h, 0.8]} line={0.04} />)}
      {Array.from({ length: shelves + 1 }, (_, i) => <Part key={i} c="#e58a62" at={[0, 0.1 + (i * (h - 0.2)) / shelves, 0]} s={[w, 0.14, 0.8]} line={0.03} />)}
      {Array.from({ length: shelves }, (_, i) => Array.from({ length: n }, (_, j) => {
        const pick = (i * 7 + j * 5 + ((i * j) % 3)) % 11, tall = 0.55 + (pick % 4) * 0.08;
        return pick !== 4 && <mesh key={`${i} ${j}`} position={[-w / 2 + 0.38 + j * 0.27, 0.17 + (i * (h - 0.2)) / shelves + tall / 2, 0.05]} scale={[0.2, tall, 0.5]}><boxGeometry /><meshLambertMaterial color={SPINES[pick % SPINES.length]} /></mesh>;
      }))}
    </group>
  );
}

/** Something on show, on a round stand. */
export const Pedestal = ({ at, c = "#ffffff", h = 1, r = 0.8, children }: At & { c?: string; h?: number; r?: number; children?: ReactNode }) => (
  <group position={at}>
    <Part g={TUBE} c={c} at={[0, h / 2, 0]} s={[r, h, r]} line={0.06} />
    <Part g={TUBE} c={shade(c, 0.88)} at={[0, h + 0.05, 0]} s={[r + 0.12, 0.14, r + 0.12]} line={0.05} />
    <group position={[0, h + 0.12, 0]}>{children}</group>
  </group>
);

/** Turns slowly and bobs a little. */
export function Turning({ still, speed = 0.7, bob = 0.12, children }: { still: boolean; speed?: number; bob?: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (g.current && !still) { g.current.rotation.y = clock.elapsedTime * speed; g.current.position.y = bob + Math.sin(clock.elapsedTime * 2) * bob; } });
  return <group ref={g}>{children}</group>;
}

export const Coins = ({ at, n = 5, c = "#ffd84d" }: At & { n?: number; c?: string }) => <group position={at}>{Array.from({ length: n }, (_, i) => <Part key={i} g={TUBE} c={i % 2 ? c : shade(c, 0.9)} at={[(i % 3 - 1) * 0.03, 0.08 + i * 0.16, 0]} s={[0.36, 0.15, 0.36]} line={0.035} />)}</group>;

export const Carrot = ({ at = [0, 0, 0], k = 1 }: { at?: V3; k?: number }) => (
  <group position={at} scale={k}>
    <Part g={CONE} c="#f5c542" at={[0, 0.8, 0]} s={[0.42, 1.6, 0.42]} r={[Math.PI, 0, 0]} line={0.06} />
    {[[-0.18, 0.3], [0, 0], [0.18, -0.3]].map(([x, z]) => <Part key={x} g={BALL} c="#4caf50" at={[x, 1.9, 0]} s={[0.12, 0.42, 0.12]} r={[0, 0, z]} line={0.045} />)}
  </group>
);

/** A glass tank filled to `level` (0 to 1). */
export const Tank = ({ at, c, level, r = 1.4, h = 3.2 }: At & { c: string; level: number; r?: number; h?: number }) => (
  <group position={at}>
    <Part g={TUBE} c="#ffffff" at={[0, 0.2, 0]} s={[r + 0.2, 0.4, r + 0.2]} line={0.06} />
    <mesh geometry={TUBE} material={lit(c)} position={[0, 0.42 + (h * level) / 2, 0]} scale={[r - 0.1, h * level, r - 0.1]} />
    <mesh geometry={TUBE} material={glass()} position={[0, 0.4 + h / 2, 0]} scale={[r, h, r]} />
    <Part g={TUBE} c="#ffffff" at={[0, h + 0.5, 0]} s={[r + 0.15, 0.22, r + 0.15]} line={0.06} />
  </group>
);

export const Cabinet = ({ at, turn = 0, c, screen }: At & { c: string; screen: string }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Part c={c} at={[0, 1.6, 0]} s={[1.9, 3.2, 1.3]} />
    <Part c="#ffd84d" at={[0, 3.45, 0.2]} s={[2, 0.55, 1.5]} line={0.06} />
    <Part c={DARK} at={[0, 2.3, 0.62]} s={[1.5, 1.2, 0.12]} line={0.04} />
    <mesh geometry={PLANE} material={lit(screen)} position={[0, 2.3, 0.7]} scale={[1.25, 0.95, 1]} />
    <Part c={shade(c, 0.8)} at={[0, 1.35, 0.95]} s={[1.8, 0.2, 0.8]} line={0.05} />
    <Part g={TUBE} c={DARK} at={[-0.45, 1.62, 1]} s={[0.05, 0.4, 0.05]} line={0} />
    <Part g={BALL} c="#ef5148" at={[-0.45, 1.86, 1]} s={[0.14, 0.14, 0.14]} line={0.04} />
    {[0.25, 0.58].map((x, i) => <Part key={x} g={TUBE} c={i ? "#4da3ff" : "#4ade80"} at={[x, 1.48, 1]} s={[0.12, 0.08, 0.12]} line={0.03} />)}
  </group>
);

/** The front of a train, standing at the end of its track. */
export const Train = ({ at, c }: At & { c: string }) => (
  <group position={at}>
    {[-0.75, 0.75].map((x) => <Part key={x} c="#8b7fc9" at={[x, 0.08, 1.9]} s={[0.14, 0.14, 5]} line={0.03} />)}
    {[-0.4, 0.9, 2.2, 3.5].map((z) => <Part key={z} c="#c77a52" at={[0, 0.04, z]} s={[2.4, 0.08, 0.34]} line={0.03} />)}
    <Part c={c} at={[0, 1.6, 0]} s={[2.7, 2.5, 2.4]} />
    <Part c="#ffffff" at={[0, 1.05, 1.22]} s={[2.72, 0.3, 0.08]} line={0} />
    <Part c="#cdf0fb" at={[0, 2.05, 1.22]} s={[2, 0.85, 0.08]} line={0.06} />
    {[-0.85, 0.85].map((x) => <Part key={x} g={BALL} mat={lit("#fff1bf")} at={[x, 0.72, 1.22]} s={[0.2, 0.2, 0.1]} line={0.05} />)}
    <Part c={shade(c, 0.8)} at={[0, 2.98, 0]} s={[2.4, 0.26, 2.2]} line={0.05} />
  </group>
);
