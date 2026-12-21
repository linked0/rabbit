"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { DOOR, doorLeaf, shopOf } from "./houses";
import { Kit } from "./kit";
import { spread } from "./pieces";
import { frame, frontOf, type Place } from "./places";
import { BOX, Clock, DOME, FONT, PLANE, Part, UNSEEN, canvasTexture, type V3 } from "./art";

// 건물은 모두 문이 +z 를 보게 짓고, 거리를 보도록 돌려 놓는다. 무엇으로 짓는지는 houses.ts 에 있고, 여기서는 그것을 세우고 문과 간판을 단다.

/** The way each front faces. It is also where the camera stands to look at that front. */
export const TURN = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 } as const;

/* ── doors that open ── */

/** Buildings between the camera and the visitor are hidden, and a click must pass through them. */
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
type Way = { open: boolean; calm: boolean; onGo: () => void; onOver: (on: boolean) => void };

// 열린 문 안쪽: 불 켜진 작은 현관
const NOOK = (["#eec07f", "#eec07f", "#d6a262", "#b97f4a", "#ffe2a8", "#ffe2a8"]).map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }));

/** A shop's door. It swings open for the visitor, stands ajar under the pointer, and a click on it means "go in"
 *  (jay, 2026-12-21: "when click the gate of a store, the rabbit can go to there and open the gate"). */
function Gate({ p, way }: { p: Place; way: Way }) {
  const left = useRef<THREE.Group>(null), right = useRef<THREE.Group>(null), [over, setOver] = useState(false);
  const { w, h, z } = frontOf(p), bars = p.shape === "gate";
  useFrame((_, dt) => {
    const to = way.open ? 1.95 : over ? 0.32 : 0, l = left.current!;
    l.rotation.y += (-to - l.rotation.y) * (way.calm ? 1 : Math.min(1, dt * 10));
    if (right.current) right.current.rotation.y = -l.rotation.y;
  });
  const point = (on: boolean) => { setOver(on); way.onOver(on); };
  return (
    <group position={[0, 0, z]}>
      {bars ? (<>
        <group ref={left} position={[-w / 2, 0, 0]}><Kit id="bars left" puts={() => [{ p: "Prop_MetalFence_Ornament", at: [w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
        <group ref={right} position={[w / 2, 0, 0]}><Kit id="bars right" puts={() => [{ p: "Prop_MetalFence_Ornament", at: [-w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
      </>) : (<>
        <mesh geometry={BOX} material={NOOK} position={[0, 1.72, -1.72]} scale={[3.2, 3.4, 3]} />
        <group ref={left} position={[-w / 2, 0, -0.06]}><Kit id={`door ${p.trim}`} puts={() => [doorLeaf(p.trim)]} /></group>
      </>)}
      <mesh geometry={PLANE} material={UNSEEN} position={[0, h / 2, 0.3]} scale={[w + 0.3, h + 0.2, 1]}
        onClick={(e) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); way.onGo(); }}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </group>
  );
}

/* ── what the kit doesn't have ── */

/** The Observatory's round roof, covered with the kit's roof tiles, and its telescope, a barrel pulled long. */
function Dome({ p }: { p: Place }) {
  const { W } = frame(p), y = DOOR.floor + 3.06, r = W * 0.34, mat = useMemo(() => spread("tiles", 12, 3.4, 1, p.roof), [p]);
  return (<>
    <mesh geometry={DOME} material={mat} position={[0, y, -0.3]} scale={[r, r * 0.92, r]} castShadow />
    <Kit id="telescope" puts={() => [{ p: "barrel_large", at: [-0.2, y + r * 0.72, 0.7], r: [0.55, 0, -0.95], s: [0.36, 1.7, 0.36], tint: { flat: "#ffe9b0" } }]} />
  </>);
}
const CLOCKS: Record<string, V3[]> = { map: [[0, 9, 0.12]], jyse: [[0, 11.4, 0.12]], chains: [[0, 6.7, 1.0]] };

/** The sign over the door, with the building's short name. It is the only sign a building has: boards standing in the street cluttered it
 *  (jay, 2026-12-21). While you stand at the door the page writes the name and what the place is there instead (DoorSigns in hud.tsx). */
export function Sign({ text, near = false, at, wide, tall = 1.05 }: { text: string; near?: boolean; at: V3; wide: number; tall?: number }) {
  const { map, w, h } = useMemo(() => {
    const g0 = document.createElement("canvas").getContext("2d")!, font = `800 64px ${FONT}`;
    g0.font = font;
    const W = Math.ceil(g0.measureText(text).width) + 56, h = Math.min(tall, (wide * 110) / W);
    return { h, w: (W / 110) * h, map: canvasTexture(W, 110, (g) => { g.fillStyle = near ? "#ffd84d" : "#fff6e2"; g.fillRect(0, 0, W, 110); g.font = font; g.textBaseline = "middle"; g.fillStyle = "#3a2a1c"; g.fillText(text, 28, 58); }) };
  }, [text, near, wide, tall]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[at[0], at[1] + h / 2 + 0.15, at[2]]}>
      <Part c="#a8693c" at={[0, 0, 0]} s={[w + 0.26, h + 0.26, 0.16]} />
      <mesh geometry={PLANE} position={[0, 0, 0.1]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}

export function Building({ p, lang, night, near, read, open, calm, onPick, onGate, onOver }: {
  p: Place; lang: Lang; night: boolean; near: boolean; read: boolean; open: boolean; calm: boolean; onPick: (p: Place) => void; onGate: (p: Place) => void; onOver: (gate: string) => void;
}) {
  const { up, out, wide } = frontOf(p), f = frame(p).D / 2;
  const go = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onPick(p); };
  const way = useMemo<Way>(() => ({ open, calm, onGo: () => onGate(p), onOver: (on) => { document.body.style.cursor = on ? "pointer" : ""; onOver(on ? p.key : ""); } }), [open, calm, p, onGate, onOver]);
  return (
    <group position={[p.at[0], 0, p.at[1]]} userData={{ solid: p.shape !== "gate", w: p.size[0], d: p.size[2] }}>
      <group rotation={[0, TURN[p.face], 0]} onClick={go}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Kit id={p.key} puts={() => shopOf(p)} />
        <Gate p={p} way={way} />
        {p.key === "universe" && <Dome p={p} />}
        {CLOCKS[p.key]?.map(([x, y, z]) => <Clock key={y} c={p.trim} night={night} at={[x, y, f + z]} />)}
        {!read && <Sign text={`${p.icon} ${pick(lang, p.sign.ko, p.sign.en)}`} near={near} at={[0, up, out]} wide={wide} />}
      </group>
    </group>
  );
}
