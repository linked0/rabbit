"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FONT, PLANE, Part, TUBE, canvasTexture, cut, glass, lit, type V3 } from "./art";
import { build, paintOf, type Built, type Put, type Tint } from "./pieces";

// 부품 상자(pieces.ts)로 지은 것을 화면에 놓는 Kit 과, 부품으로 없는 물건들: 벽 화면 · 모니터 · 유리통. 방마다 골라 놓는다(rooms.tsx).

const DARK = "#4b4458";
type At = { at: V3; turn?: number };

/* ── pieces on the screen ── */

const made = new Map<string, Built>(); // 한 번 지은 것은 방에 들어갔다 나와도 다시 짓지 않는다
const once = (key: string, puts: () => Put[]) => { let b = made.get(key); if (!b) made.set(key, (b = build(puts()))); return b; };
const far = new Map<string, THREE.Material>();
/** The same paint with no fog on it. */
const clearOf = (slot: Built[number]["slot"]) => { let m = far.get(slot); if (!m) { m = paintOf(slot).clone(); (m as THREE.MeshLambertMaterial).fog = false; far.set(slot, m); } return m; };
/** Something built from the kit. `id` names it, so it is built only once. `clear` keeps it out of the fog, for what is meant to be seen from far away. */
export function Kit({ id, puts, cast = true, clear }: { id: string; puts: () => Put[]; cast?: boolean; clear?: boolean }) {
  return <>{once(id, puts).map(({ slot, geo }) => <mesh key={slot} geometry={geo} material={clear ? clearOf(slot) : paintOf(slot)} castShadow={cast && slot !== "pane"} receiveShadow={slot !== "glow"} />)}</>;
}

export type Spot = { at: V3; s?: number | V3; r?: number };
const planted = new Map<string, Built>();
/** Many copies of one piece in one draw per paint. */
export function Many({ p, items, tint, as, lift, cast = true, vary = 0 }: { p: string; items: Spot[]; tint?: Tint; as?: Put["as"]; lift?: number; cast?: boolean; vary?: number }) {
  const parts = useMemo(() => { const k = `${p} ${JSON.stringify(tint)}`; let b = planted.get(k); if (!b) planted.set(k, (b = build([{ p, tint, as, lift }]))); return b; }, [p, tint, as, lift]);
  const g = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const x of g.current!.children as THREE.InstancedMesh[]) {
      items.forEach(({ at, s = 1, r = 0 }, i) => {
        o.position.set(...at); o.rotation.set(0, r, 0); if (typeof s === "number") o.scale.setScalar(s); else o.scale.set(...s);
        o.updateMatrix(); x.setMatrixAt(i, o.matrix);
        if (vary) x.setColorAt(i, c.setScalar(1 - vary * ((i * 0.618) % 1))); // 나무마다 밝기가 조금씩 다르다
      });
      x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; x.computeBoundingSphere();
    }
  }, [items, vary, parts]);
  return <group ref={g}>{parts.map(({ slot, geo }) => <instancedMesh key={slot} args={[geo, paintOf(slot), items.length]} castShadow={cast} receiveShadow />)}</group>;
}

/* ── screens ── */

export type Row = { a: string; b?: string; sub?: string; c?: string };
const pencil = (g: CanvasRenderingContext2D) => (s: string, x: number, y: number, size: number, c: string, weight: number, max: number) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = c; g.fillText(cut(g, s, max), x, y); };
/** The letters on a wall screen, in hundredths of a metre (jay, 2027-01-01: "스토어 안의 글자가 너무 크니까 좀 줄여주고"). `head` is where the rows begin and `row` the most one of them takes. */
const TYPE = { title: 27, row: 58, text: 25, note: 17, head: 78 };
/** The dark board, its title and the line under it. */
const slate = (g: CanvasRenderingContext2D, W: number, H: number, title: string) => {
  g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H); g.textBaseline = "middle"; pencil(g)(title, 30, 38, TYPE.title, "#ffd84d", 800, W - 60); g.fillStyle = "#33405e"; g.fillRect(30, TYPE.head - 14, W - 60, 2);
};
/** A framed wall screen. `rows` is null while they load and "off" when the source doesn't answer. */
export function Screen({ title, rows, note, off, at, w, h, turn = 0 }: At & { title: string; rows: Row[] | "off" | null; note?: string; off: string; w: number; h: number }) {
  const list = JSON.stringify(rows);
  const map = useMemo(() => canvasTexture(w * 100, h * 100, (g) => {
    const W = w * 100, H = h * 100, pad = 30, rs = JSON.parse(list) as Row[] | "off" | null;
    const write = pencil(g), say = (s: string, x: number, y: number, size: number, c: string, weight = 700, max = W - pad * 2) => write(s, x, y, size, c, weight, max);
    slate(g, W, H, title);
    if (!rs || rs === "off") { say(rs ? off : "…", pad, TYPE.head + (H - TYPE.head) / 2, TYPE.text, "#9fb0cf"); return; }
    const step = Math.min(TYPE.row, (H - TYPE.head - (note ? 42 : 12)) / rs.length), size = Math.min(TYPE.text, step * (rs.some((r) => r.sub) ? 0.42 : 0.58));
    rs.forEach((r, i) => {
      const y = TYPE.head + step * (i + 0.5), up = r.sub ? size * 0.42 : 0;
      let right = 0;
      if (r.b) { g.font = `800 ${size * 1.08}px ${FONT}`; right = g.measureText(r.b).width; g.fillStyle = r.c ?? "#4ade80"; g.fillText(r.b, W - pad - right, y - up); }
      say(r.a, pad, y - up, size, "#ffffff", 700, W - pad * 2 - right - 24);
      if (r.sub) say(r.sub, pad, y + size * 0.72, size * 0.72, "#9fb0cf", 600);
    });
    if (note) say(note, pad, H - 24, TYPE.note, "#9fb0cf", 600);
  }), [title, list, note, off, w, h]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Part c="#8a5a36" at={[0, 0, -0.1]} s={[w + 0.44, h + 0.44, 0.2]} />
      <Part c="#c98d52" at={[0, 0, -0.06]} s={[w + 0.2, h + 0.2, 0.16]} />
      <mesh geometry={PLANE} position={[0, 0, 0.03]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}

/** Painted words, as on a doormat or a plate. */
export function Words({ text, at, w, h, r, bg, fg = "#ffffff", letter = 0.62 }: { text: string; at: V3; w: number; h: number; r?: V3; bg: string; fg?: string; letter?: number }) {
  const map = useMemo(() => canvasTexture(w * 100, h * 100, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w * 100, h * 100);
    let size = h * 100 * letter; do g.font = `800 ${size--}px ${FONT}`; while (g.measureText(text).width > w * 88 && size > 10);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, w * 50, h * 52);
  }), [text, w, h, bg, fg, letter]);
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
