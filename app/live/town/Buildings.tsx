"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { doorLeaf, shopOf } from "./houses";
import { Kit } from "./kit";
import { Bot } from "./people";
import { frontOf, type Place } from "./places";
import { FONT, PLANE, Part, UNSEEN, canvasTexture, type V3 } from "./art";
import { VILLAGE } from "./village";

// 건물은 모두 문이 +z 를 보게 짓고, 광장을 보도록 돌려 놓는다(places.ts 의 turn). 무엇으로 짓는지는 houses.ts 에 있고, 여기서는 그것을 세우고 문과 간판을 단다.

/* ── doors that open ── */

/** Buildings between the camera and the visitor are hidden, and a click must pass through them. */
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
type Way = { open: boolean; calm: boolean; onGo: () => void; onOver: (on: boolean) => void };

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
        {/* 마을에서는 대나무 문짝 두 짝 (village.ts) */}
        <group ref={left} position={[-w / 2, 0, 0]}><Kit id={VILLAGE.on ? "bamboo left" : "bars left"} puts={() => [VILLAGE.on ? { p: "jp:bamboogate", at: [w / 4, 0, 0], s: [w / 2 / 1.38, 1.7, 1.6] } : { p: "Prop_MetalFence_Ornament", at: [w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
        <group ref={right} position={[w / 2, 0, 0]}><Kit id={VILLAGE.on ? "bamboo right" : "bars right"} puts={() => [VILLAGE.on ? { p: "jp:bamboogate", at: [-w / 4, 0, 0], s: [w / 2 / 1.38, 1.7, 1.6] } : { p: "Prop_MetalFence_Ornament", at: [-w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
      </>) : (<>
        <group ref={left} position={[-w / 2, 0, -0.06]}><Kit id={`door ${p.trim}`} puts={() => [doorLeaf(p.trim)]} /></group>
      </>)}
      <mesh geometry={PLANE} material={UNSEEN} position={[0, h / 2, 0.3]} scale={[w + 0.3, h + 0.2, 1]}
        onClick={(e) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); way.onGo(); }}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </group>
  );
}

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

/** The robots that work in two of the shops: seen through the glass, looking out over the door. */
const STAFF: Record<string, { at: V3; c: string }> = { trader: { at: [1.9, 0.1, 0.4], c: "#ee5a72" }, agent: { at: [1.2, 0.1, 0.2], c: "#f08a3a" } };

export function Building({ p, lang, near, read, open, calm, onPick, onGate, onOver }: {
  p: Place; lang: Lang; near: boolean; read: boolean; open: boolean; calm: boolean; onPick: (p: Place) => void; onGate: (p: Place) => void; onOver: (gate: string) => void;
}) {
  const { up, out, wide } = frontOf(p), staff = STAFF[p.key];
  const go = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onPick(p); };
  const way = useMemo<Way>(() => ({ open, calm, onGo: () => onGate(p), onOver: (on) => { document.body.style.cursor = on ? "pointer" : ""; onOver(on ? p.key : ""); } }), [open, calm, p, onGate, onOver]);
  return (
    <group position={[p.at[0], 0, p.at[1]]} userData={{ solid: p.shape !== "gate", w: p.size[0], d: p.size[2], turn: p.turn }}>
      <group rotation={[0, p.turn, 0]} onClick={go}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Kit id={p.key} puts={() => shopOf(p)} />
        <Gate p={p} way={way} />
        {staff && <group position={staff.at}><Bot color={staff.c} /></group>}
        {!read && <Sign text={`${p.icon} ${pick(lang, p.sign.ko, p.sign.en)}`} near={near} at={[0, up, out]} wide={wide} />}
      </group>
    </group>
  );
}
