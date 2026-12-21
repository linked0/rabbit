"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { signAt, signSide, type Place } from "./places";
import { BALL, Decal, DOME, FONT, GABLE, PLANE, Part, SPIRE, TUBE, canvasTexture, drawing, glass, lit, m, shade, type Pic, type V3 } from "./art";

// 건물은 모두 문이 +z 를 보게 짓고, 거리를 보도록 돌려 놓는다.

/** The way each front faces. It is also where the camera stands to look at that front. */
export const TURN = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 } as const;
type Look = { wall: string; roof: string; trim: string; awning?: string; night: boolean };

/* ── doors that open ── */

// 문짝은 그림 한 장을 반으로 나눈 것이다. 경첩이 x = 0 에 오게 옮겨 둔다.
const leaf = (from: number, to: number, side: 1 | -1) => {
  const g = new THREE.PlaneGeometry(1, 1).translate(side / 2, 0, 0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, from + uv.getX(i) * (to - from));
  return g;
};
const LEAF = { one: leaf(0, 1, 1), left: leaf(0, 0.5, 1), right: leaf(0.5, 1, -1) };
const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Buildings between the camera and the rabbit are hidden, and a click must pass through them. */
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

type Way = { open: boolean; calm: boolean; onGo: () => void; onOver: (on: boolean) => void };
const Doorway = createContext<Way | null>(null);

/** A door. On a service's building it swings open for the rabbit, stands ajar under the pointer, and a click on it means "go in"
 *  (jay, 2026-12-21: "when click the gate of a store, the rabbit can go to there and open the gate"). On a cottage it is a picture. */
type GateProps = { k: "door" | "doors" | "bars"; c: string; night: boolean; w: number; h: number; at: V3 };
function Gate(d: GateProps) {
  const way = useContext(Doorway);
  return way ? <Leaves way={way} {...d} /> : <Decal {...d} />;
}
function Leaves({ k, c, night, w, h, at, way }: GateProps & { way: Way }) {
  const left = useRef<THREE.Mesh>(null), right = useRef<THREE.Mesh>(null), [over, setOver] = useState(false);
  const mat = drawing(k, c, night), two = k !== "door";
  useFrame((_, dt) => {
    const to = way.open ? 1.95 : over ? 0.32 : 0, l = left.current!;
    l.rotation.y += (-to - l.rotation.y) * (way.calm ? 1 : Math.min(1, dt * 10));
    if (right.current) right.current.rotation.y = -l.rotation.y;
  });
  const point = (on: boolean) => { setOver(on); way.onOver(on); };
  return (
    <group position={at}>
      {k !== "bars" && <Decal k={two ? "holes" : "hole"} c={c} night={night} at={[0, 0, -0.02]} w={w} h={h} />}
      <mesh ref={left} geometry={two ? LEAF.left : LEAF.one} material={mat} position={[-w / 2, 0, 0.01]} scale={[two ? w / 2 : w, h, 1]} />
      {two && <mesh ref={right} geometry={LEAF.right} material={mat} position={[w / 2, 0, 0.01]} scale={[w / 2, h, 1]} />}
      <mesh geometry={PLANE} material={UNSEEN} position={[0, 0, 0.3]} scale={[w + 0.3, h + 0.2, 1]}
        onClick={(e) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); way.onGo(); }}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </group>
  );
}

/** Two sloping slabs with board lines, and the wall under them. The gable faces the door. */
function Roof({ W, D, y, rise, look }: { W: number; D: number; y: number; rise: number; look: Look }) {
  const half = W / 2 + 0.7, a = Math.atan2(rise, W / 2), len = half / Math.cos(a) + 0.15, n = Math.max(3, Math.round(D / 1.7));
  return (<>
    <Part g={GABLE} c={look.wall} at={[0, y, 0]} s={[W, rise, D]} line={0.05} />
    {[-1, 1].map((k) => (
      <group key={k} position={[(k * half) / 2, y + rise - (half / 2) * Math.tan(a) + 0.2, 0]} rotation={[0, 0, -k * a]}>
        <Part c={look.roof} at={[0, 0, 0]} s={[len, 0.42, D + 1.3]} />
        {Array.from({ length: n }, (_, i) => <mesh key={i} material={m(shade(look.roof, 0.7))} position={[(i % 3 - 1) * 0.25, 0.22, -D / 2 + ((i + 0.5) * D) / n]} scale={[len * (i % 2 ? 0.66 : 0.86), 0.03, 0.09]}><boxGeometry /></mesh>)}
      </group>
    ))}
  </>);
}

/** Windows in a row, on the front or on one side. */
function Row({ k, w, y, size, look, at, skip = 0, side = 0, gap = 2.7 }: { k: Pic; w: number; y: number; size: [number, number]; look: Look; at: number; skip?: number; side?: number; gap?: number }) {
  const n = Math.max(1, Math.floor((w - 1.2) / gap)), xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap).filter((x) => Math.abs(x) >= skip);
  return <>{xs.map((x) => <Decal key={x} k={k} c={look.trim} night={look.night} w={size[0]} h={size[1]} at={side ? [side * at, y, x] : [x, y, at]} r={side ? [0, (side * Math.PI) / 2, 0] : undefined} />)}</>;
}

const Awning = ({ c, w, y, z, night }: { c: string; w: number; y: number; z: number; night: boolean }) => <Decal k="awning" c={c} night={night} w={w} h={2} at={[0, y, z + 0.72]} r={[-0.72, 0, 0]} />;

const BOTH = [-1, 1]; // 카메라가 돌아다니므로 양쪽 옆면에 모두 창을 낸다

export function House({ W, D, H, look, }: { W: number; D: number; H: number; look: Look }) {
  const wall = H * 0.7, f = D / 2;
  return (<>
    <Part c={look.wall} at={[0, wall / 2, 0]} s={[W, wall, D]} />
    <Part c={shade(look.wall, 0.82)} at={[0, 0.3, 0]} s={[W + 0.16, 0.6, D + 0.16]} line={0.04} />
    <Roof W={W} D={D} y={wall} rise={H * 0.42} look={look} />
    <Decal k="round" c={look.trim} night={look.night} w={1.5} h={1.5} at={[0, wall + H * 0.11, f + 0.07]} />
    <Gate k="door" c={look.trim} night={look.night} w={1.8} h={2.6} at={[0, 1.36, f + 0.13]} />
    <Row k="square" w={W} y={2} size={[1.7, 1.7]} look={look} at={f + 0.11} skip={1.9} gap={W < 9 ? 2.6 : 2.9} />
    {look.awning && <Awning c={look.awning} w={Math.min(W * 0.62, 5)} y={3.35} z={f} night={look.night} />}
    {BOTH.map((k) => <Row key={k} k="arch" w={D} y={wall * 0.55} size={[1.6, 2.1]} look={look} at={W / 2 + 0.11} side={k} />)}
  </>);
}

function Body({ p, W, D, H, night }: { p: Place; W: number; D: number; H: number; night: boolean }) {
  const look: Look = { wall: p.color, roof: p.roof, trim: p.trim, awning: p.awning, night }, f = D / 2;
  switch (p.shape) {
    case "hall": // 평평한 지붕의 큰 가게
      return (<>
        <Part c={look.wall} at={[0, H / 2, 0]} s={[W, H, D]} />
        <Part c={shade(look.wall, 0.86)} at={[0, H + 0.25, 0]} s={[W + 1, 0.9, D + 1]} />
        <Part c={look.roof} at={[0, H + 1.2, 0]} s={[W - 0.4, 1.1, D - 0.4]} />
        <Part c={look.roof} at={[0, 0.3, 0]} s={[W + 0.2, 0.6, D + 0.2]} line={0.04} />
        <Gate k="doors" c={look.trim} night={night} w={3.4} h={3.2} at={[0, 1.7, f + 0.15]} />
        <Row k="arch" w={W} y={H * 0.72} size={[1.8, 2.4]} look={look} at={f + 0.11} />
        <Row k="square" w={W} y={2.1} size={[1.8, 1.8]} look={look} at={f + 0.12} skip={2.5} />
        {look.awning && <Awning c={look.awning} w={Math.min(W * 0.55, 6.4)} y={4.05} z={f} night={night} />}
        {BOTH.map((k) => <group key={k}><Row k="arch" w={D} y={H * 0.7} size={[1.8, 2.4]} look={look} at={W / 2 + 0.11} side={k} /><Row k="square" w={D} y={2.3} size={[1.8, 1.8]} look={look} at={W / 2 + 0.12} side={k} /></group>)}
        <Planter at={[-signSide(p) * Math.min(W * 0.36, 4.6), 0, f + 0.75]} />
      </>);
    case "bank":
      return (<>
        <Part c={shade(look.wall, 0.85)} at={[0, 0.25, 0.5]} s={[W + 0.8, 0.5, D + 1.6]} />
        <Part c={look.wall} at={[0, H * 0.36, 0]} s={[W, H * 0.72, D]} />
        <Gate k="doors" c={look.trim} night={night} w={2.6} h={2.8} at={[0, 1.95, f + 0.13]} />
        <Row k="arch" w={W} y={2.3} size={[1.4, 2.1]} look={look} at={f + 0.11} skip={2} gap={3.2} />
        {[-0.4, -0.18, 0.18, 0.4].map((k) => <Part key={k} g={TUBE} c="#ffffff" at={[k * W, H * 0.36 + 0.4, f + 0.75]} s={[0.32, H * 0.7, 0.32]} />)}
        <group position={[0, 0, 0.5]}><Roof W={W} D={D + 1.2} y={H * 0.74} rise={H * 0.42} look={look} /></group>
        <Part g={TUBE} c="#ffd84d" at={[0, H * 0.9, f + 1.15]} s={[0.62, 0.16, 0.62]} r={[Math.PI / 2, 0, 0]} />
      </>);
    case "tower": {
      const low = H * 0.55, w = W * 0.56, d = D * 0.56;
      return (<>
        <Part c={look.wall} at={[0, low / 2, 0]} s={[W, low, D]} />
        <Part c={look.roof} at={[0, low + 0.2, 0]} s={[W + 0.8, 0.6, D + 0.8]} />
        <Part c={look.wall} at={[0, low + H * 0.2, 0]} s={[w, H * 0.4, d]} />
        <Part g={SPIRE} c={look.roof} at={[0, H * 0.95 + H * 0.17, 0]} s={[w + 1.2, H * 0.34, d + 1.2]} />
        <Part g={BALL} mat={lit("#ffd84d")} at={[0, H * 1.3 + 0.2, 0]} s={[0.28, 0.28, 0.28]} />
        <Decal k="clock" c={look.trim} night={night} w={2.4} h={2.4} at={[0, low + H * 0.22, d / 2 + 0.11]} />
        {BOTH.map((k) => <Decal key={k} k="clock" c={look.trim} night={night} w={2.4} h={2.4} at={[k * (w / 2 + 0.11), low + H * 0.22, 0]} r={[0, (k * Math.PI) / 2, 0]} />)}
        <Gate k="doors" c={look.trim} night={night} w={2.6} h={2.8} at={[0, 1.45, f + 0.12]} />
        <Row k="arch" w={W} y={low * 0.5} size={[1.6, 2.2]} look={look} at={f + 0.11} skip={2} gap={W < 11 ? 3.1 : 2.8} />
        {look.awning && <Awning c={look.awning} w={4.4} y={3.6} z={f} night={night} />}
        {BOTH.map((k) => <Row key={k} k="arch" w={D} y={low * 0.5} size={[1.7, 2.3]} look={look} at={W / 2 + 0.11} side={k} />)}
      </>);
    }
    case "dome": {
      const wall = H * 0.6, R = Math.min(W, D) * 0.45, green = p.key === "defi";
      return (<>
        <Part c={look.wall} at={[0, wall / 2, 0]} s={[W, wall, D]} />
        <Part c={look.roof} at={[0, wall + 0.15, 0]} s={[W + 0.7, 0.55, D + 0.7]} />
        {green ? <mesh geometry={DOME} material={glass()} position={[0, wall + 0.4, 0]} scale={[R, R * 0.85, R]} /> : <Part g={DOME} c={look.trim} at={[0, wall + 0.4, 0]} s={[R, R * 0.85, R]} />}
        {green
          ? [-1.8, 0, 1.8].map((x) => <Part key={x} g={BALL} c={x ? "#6fcb84" : "#8fdc6b"} at={[x, wall + 1.2, 0]} s={[0.95, x ? 1 : 1.5, 0.95]} />)
          : <Part g={TUBE} c="#ffd84d" at={[0, wall + R * 0.95, 1.1]} s={[0.5, 3.6, 0.5]} r={[Math.PI / 3, 0, 0]} />}
        <Gate k="door" c={look.trim} night={night} w={1.8} h={2.6} at={[0, 1.36, f + 0.12]} />
        <Row k="round" w={W} y={2.1} size={[1.6, 1.6]} look={look} at={f + 0.11} skip={1.8} />
        {look.awning && <Awning c={look.awning} w={4.2} y={3.35} z={f} night={night} />}
        {BOTH.map((k) => <Row key={k} k="round" w={D} y={2.1} size={[1.7, 1.7]} look={look} at={W / 2 + 0.11} side={k} />)}
      </>);
    }
    case "station":
      return (<>
        <Part c={look.wall} at={[0, H * 0.4, -D / 5]} s={[W, H * 0.8, D * 0.6]} />
        <Row k="arch" w={W} y={H * 0.36} size={[1.7, 2.3]} look={look} at={D * 0.1 + 0.11} skip={1.6} />
        <Gate k="doors" c={look.trim} night={night} w={2.8} h={2.8} at={[0, 1.45, D * 0.1 + 0.13]} />
        {[-0.45, -0.2, 0.2, 0.45].map((k) => <Part key={k} g={TUBE} c="#ffffff" at={[k * W, H * 0.42, f - 0.5]} s={[0.2, H * 0.84, 0.2]} />)}
        <Decal k="awning" c={look.roof} night={night} w={W + 1} h={1.9} at={[0, H * 0.8, f + 0.45]} r={[-0.35, 0, 0]} />
        <Part c={look.roof} at={[0, H * 0.94, 0]} s={[W + 1.2, 0.6, D + 0.6]} />
        <Part c={look.wall} at={[0, H + 1.1, 1]} s={[3.4, 2.2, 1.2]} />
        <Part g={GABLE} c={look.roof} at={[0, H + 2.2, 1]} s={[4.4, 1.3, 1.8]} />
        <Decal k="clock" c={look.trim} night={night} w={1.9} h={1.9} at={[0, H + 1.15, 1.72]} />
      </>);
    case "office": { // 층마다 창이 늘어선 사무실
      const floor = (H - 0.6) / 3;
      return (<>
        <Part c={look.wall} at={[0, H / 2, 0]} s={[W, H, D]} />
        <Part c={shade(look.wall, 0.82)} at={[0, 0.3, 0]} s={[W + 0.16, 0.6, D + 0.16]} line={0.04} />
        {[1, 2].map((i) => <Part key={i} c={look.roof} at={[0, 0.3 + floor * i, 0]} s={[W + 0.24, 0.26, D + 0.24]} line={0.05} />)}
        <Part c={look.roof} at={[0, H + 0.2, 0]} s={[W + 0.6, 0.6, D + 0.6]} />
        <Part c="#ffffff" at={[-W * 0.28, H + 1, -0.6]} s={[1.6, 1, 1.4]} line={0.06} />
        <Part g={TUBE} c="#8b7fc9" at={[W * 0.3, H + 1.5, -0.4]} s={[0.07, 2, 0.07]} line={0.04} />
        <Part g={BALL} mat={lit("#7df3e6")} at={[W * 0.3, H + 2.6, -0.4]} s={[0.22, 0.22, 0.22]} />
        <Gate k="doors" c={look.trim} night={night} w={2.8} h={2.7} at={[0, 1.4, f + 0.13]} />
        <Row k="square" w={W} y={1.75} size={[1.7, 1.7]} look={look} at={f + 0.12} skip={2} gap={2.8} />
        {[1, 2].map((i) => <Row key={i} k="square" w={W} y={0.42 + floor * (i + 0.5)} size={[1.9, 1.9]} look={look} at={f + 0.12} gap={2.2} />)}
        {look.awning && <Awning c={look.awning} w={3.6} y={3.3} z={f} night={night} />}
        {BOTH.map((k) => [0, 1, 2].map((i) => <Row key={`${k} ${i}`} k="square" w={D} y={0.42 + floor * (i + 0.5)} size={[1.8, 1.8]} look={look} at={W / 2 + 0.12} side={k} gap={2.2} />))}
      </>);
    }
    case "gate":
      return (<>
        {[-1, 1].map((k) => <Part key={k} c={look.wall} at={[k * (W / 2 - 0.8), H / 2, 0]} s={[1.6, H, D]} />)}
        {[-1, 1].map((k) => <Decal key={k} k="arch" c={look.trim} night={night} w={1.1} h={1.6} at={[k * (W / 2 - 0.8), H * 0.6, D / 2 + 0.11]} />)}
        <Part c={look.wall} at={[0, H - 0.5, 0]} s={[W, 1.5, D]} />
        <group position={[0, H + 0.2, 0]}><Roof W={W + 0.4} D={D + 0.6} y={0} rise={2.4} look={look} /></group>
        <Decal k="clock" c={look.trim} night={night} w={1.5} h={1.5} at={[0, H - 0.4, D / 2 + 0.12]} />
        <Gate k="bars" c={look.trim} night={night} w={W - 3.2} h={4.4} at={[0, 2.25, 0]} />
      </>);
    default:
      return <House W={W} D={D} H={H} look={look} />;
  }
}

export function Planter({ at }: { at: V3 }) {
  return (
    <group position={at}>
      <Part c="#ffffff" at={[0, 0.5, 0]} s={[1.5, 0.6, 0.7]} line={0.05} />
      {[-0.45, 0, 0.45].map((x) => <Part key={x} g={BALL} c="#3f9d6e" at={[x, 0.95, 0]} s={[0.38, 0.34, 0.34]} line={0.05} />)}
    </group>
  );
}

/** The signboard by the door (jay, 2026-12-21: "each building or store has the sign in front of the gate like Verex, Exchange, bank").
 *  It is turned towards the side visitors come from, and has the name on both faces. */
function Signboard({ text, near, at, turn }: { text: string; near: boolean; at: V3; turn: number }) {
  const h = 1.3, { map, w } = useMemo(() => {
    const g0 = document.createElement("canvas").getContext("2d")!, font = `800 64px ${FONT}`;
    g0.font = font;
    const W = Math.ceil(g0.measureText(text).width) + 56;
    return { w: (W / 110) * h, map: canvasTexture(W, 110, (g) => { g.fillStyle = near ? "#ffd84d" : "#fffaf0"; g.fillRect(0, 0, W, 110); g.font = font; g.textBaseline = "middle"; g.fillStyle = "#2b2430"; g.fillText(text, 28, 58); }) };
  }, [text, near]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      {[-1, 1].map((k) => <Part key={k} g={TUBE} c="#e58a62" at={[k * (w / 2 - 0.25), 1.4, 0]} s={[0.1, 2.8, 0.1]} line={0.05} />)}
      <Part c="#f0a35e" at={[0, 3, 0]} s={[w + 0.3, h + 0.3, 0.2]} />
      {[0, Math.PI].map((r) => <mesh key={r} geometry={PLANE} position={[0, 3, r ? -0.12 : 0.12]} rotation={[0, r, 0]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>)}
      <Part c="#ee5a72" at={[0, 3.85, 0]} s={[w + 0.7, 0.22, 0.6]} line={0.06} />
    </group>
  );
}

export function Building({ p, lang, night, near, open, calm, onPick, onGate, onOver }: {
  p: Place; lang: Lang; night: boolean; near: boolean; open: boolean; calm: boolean; onPick: (p: Place) => void; onGate: (p: Place) => void; onOver: (gate: string) => void;
}) {
  const turned = p.face === "e" || p.face === "w";
  const W = turned ? p.size[2] : p.size[0], D = turned ? p.size[0] : p.size[2], H = p.size[1];
  const go = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onPick(p); };
  const way = useMemo<Way>(() => ({ open, calm, onGo: () => onGate(p), onOver: (on) => { document.body.style.cursor = on ? "pointer" : ""; onOver(on ? p.key : ""); } }), [open, calm, p, onGate, onOver]);
  const side = signSide(p); // 간판은 문 옆, 방문자가 걸어오는 쪽에 선다
  return (
    <group position={[p.at[0], 0, p.at[1]]} userData={{ solid: p.shape !== "gate", w: p.size[0], d: p.size[2] }}>
      <group rotation={[0, TURN[p.face], 0]} onClick={go}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Doorway.Provider value={way}><Body p={p} W={W} D={D} H={H} night={night} /></Doorway.Provider>
        <Signboard text={`${p.icon} ${pick(lang, p.sign.ko, p.sign.en)}`} near={near} at={[signAt(p), 0, D / 2 + 0.6]} turn={p.shape === "gate" ? 0 : side * 0.6} />
      </group>
    </group>
  );
}
