"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { DOOR, doorLeaf, shopOf } from "./houses";
import { Kit } from "./kit";
import { spread } from "./pieces";
import { SQUARE, frame, frontOf, type Place } from "./places";
import { BOX, Clock, DOME, FONT, PLANE, Part, TUBE, UNSEEN, canvasTexture, lit, shade, solid, type V3 } from "./art";
import { VILLAGE, WALL, drumOf, shellOf, type Shell } from "./village";

// 건물은 모두 문이 +z 를 보게 짓고, 광장을 보도록 돌려 놓는다(places.ts 의 turn). 무엇으로 짓는지는 houses.ts 에 있고, 여기서는 그것을 세우고 문과 간판을 단다.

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
        {/* 마을에서는 대나무 문짝 두 짝 (village.ts) */}
        <group ref={left} position={[-w / 2, 0, 0]}><Kit id={VILLAGE.on ? "bamboo left" : "bars left"} puts={() => [VILLAGE.on ? { p: "jp:bamboogate", at: [w / 4, 0, 0], s: [w / 2 / 1.38, 1.7, 1.6] } : { p: "Prop_MetalFence_Ornament", at: [w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
        <group ref={right} position={[w / 2, 0, 0]}><Kit id={VILLAGE.on ? "bamboo right" : "bars right"} puts={() => [VILLAGE.on ? { p: "jp:bamboogate", at: [-w / 4, 0, 0], s: [w / 2 / 1.38, 1.7, 1.6] } : { p: "Prop_MetalFence_Ornament", at: [-w / 4, 0, 0], s: [w / 4, 1.28, 1.2], tint: { metal: "#d9b25a" } }]} /></group>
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

/** The village's door: a paper-and-lattice leaf that slides aside on a lit doorway (village.ts). It is ajar under the pointer, and a click means "go in". */
function Slide({ p, way }: { p: Place; way: Way }) {
  const leaf = useRef<THREE.Group>(null), [over, setOver] = useState(false), { w, h, z } = frontOf(p);
  useFrame((_, dt) => { const to = way.open ? -w * 0.96 : over ? -w * 0.22 : 0, l = leaf.current!; l.position.x += (to - l.position.x) * (way.calm ? 1 : Math.min(1, dt * 9)); });
  const point = (on: boolean) => { setOver(on); way.onOver(on); }, dark = "#4a3222";
  return (
    <group position={[0, 0, z]}>
      <Part c={dark} at={[0, h + 0.13, 0.02]} s={[w + 0.62, 0.26, 0.34]} />
      {[-1, 1].map((k) => <Part key={k} c={dark} at={[k * (w / 2 + 0.15), h / 2, 0.02]} s={[0.3, h, 0.34]} />)}
      <mesh geometry={PLANE} material={lit("#ffd796")} position={[0, h / 2, 0.01]} scale={[w, h, 1]} />
      <group ref={leaf} position={[0, 0, 0.24]}>
        <Part c="#8a5d38" at={[0, h / 2, 0]} s={[w, h, 0.08]} />
        <Part mat={solid("#f3e8cf")} at={[0, h * 0.6, 0.045]} s={[w * 0.8, h * 0.62, 0.02]} />
        {[-0.2, 0.2].map((k) => <Part key={k} c="#5c3c22" at={[k * w, h * 0.6, 0.06]} s={[0.05, h * 0.62, 0.03]} />)}
        {[0.42, 0.6, 0.78].map((k) => <Part key={k} c="#5c3c22" at={[0, h * k, 0.06]} s={[w * 0.8, 0.05, 0.03]} />)}
      </group>
      <mesh geometry={PLANE} material={UNSEEN} position={[0, h / 2, 0.4]} scale={[w + 0.3, h + 0.2, 1]}
        onClick={(e) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); way.onGo(); }}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </group>
  );
}

/* ── what the kit doesn't have ── */

const CONE = new THREE.ConeGeometry(1, 1, 24);
/** A round tower of cream plaster, tier on tier, each under a wide round roof: the village's landmark (village.ts). The Observatory's top tier wears the dome. */
function Drum({ p, sh }: { p: Place; sh: Extract<Shell, { drum: true }> }) {
  const { D } = frame(p), f = D / 2, tiers = drumOf(D, sh.tiers), dome = p.key === "universe", rim = shade(sh.roof, 0.72);
  return (<>
    {tiers.map(({ r, y, h }, i) => {
      const top = i === tiers.length - 1, n = Math.max(6, Math.round((Math.PI * 2 * r) / 2.4)), rise = top ? 2.1 : 1.15, eave = r + (i ? 0.8 : 1.15);
      return (
        <group key={i}>
          <Part g={TUBE} c={WALL} at={[0, y + h / 2, 0]} s={[r, h, r]} />
          <Part g={TUBE} c="#bcae95" at={[0, y + 0.32, 0]} s={[r + 0.08, 0.64, r + 0.08]} />
          <Part g={TUBE} c="#6b4a30" at={[0, y + h - 0.32, 0]} s={[r + 0.07, 0.46, r + 0.07]} />
          {Array.from({ length: n }, (_, k) => (k + 0.5) / n * Math.PI * 2).filter((a) => i > 0 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.62).map((a) => (
            <group key={a} rotation={[0, a, 0]}>
              <Part c="#5c3c22" at={[0, y + h * 0.56, r - 0.02]} s={[1.02, 1.22, 0.14]} />
              <Part mat={solid("#f6ebcf")} at={[0, y + h * 0.56, r + 0.04]} s={[0.8, 1, 0.06]} />
            </group>))}
          {!(top && dome) && <>
            <mesh geometry={CONE} material={solid(sh.roof)} position={[0, y + h + rise / 2 - 0.02, 0]} scale={[eave, rise, eave]} castShadow receiveShadow />
            <Part g={TUBE} c={rim} at={[0, y + h + 0.02, 0]} s={[eave + 0.04, 0.2, eave + 0.04]} />
          </>}
          {top && !dome && <><Part g={TUBE} c="#6b4a30" at={[0, y + h + rise + 0.25, 0]} s={[0.12, 0.7, 0.12]} /><Part g={TUBE} c="#d9b25a" at={[0, y + h + rise + 0.6, 0]} s={[0.3, 0.2, 0.3]} /></>}
        </group>
      );
    })}
    <Part c="#4a3222" at={[0, 1.7, f - 0.3]} s={[2.5, 3.6, 0.5]} />
  </>);
}

/** Where a drum tower's clock hangs: on the front of its second tier. */
const drumClock = (p: Place, sh: Shell): V3[] | undefined => {
  if (!("drum" in sh) || sh.tiers < 2) return undefined;
  const t = drumOf(frame(p).D, sh.tiers)[1];
  return [[0, t.y + t.h * 0.5, t.r + 0.12 - frame(p).D / 2]];
};

/** The Observatory's round roof, covered with the kit's roof tiles, and its telescope, a barrel pulled long. */
function Dome({ p, drum }: { p: Place; drum?: boolean }) {
  const { W, D } = frame(p), t = drum ? drumOf(D, 1)[0] : null, y = t ? t.h : DOOR.floor + 3.06, r = t ? t.r * 0.86 : W * 0.34, mat = useMemo(() => spread("tiles", 12, 3.4, 1, p.roof), [p]);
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

const Q = Math.PI / 2;
/** Which end wall of a shop in a lane looks at the square: 1 is its own right-hand end, -1 the left, and 0 is a shop on the square itself. */
const asideOf = ({ at: [x, z], turn, shape }: Place) => (Math.abs(x) > 12 || Math.abs(z) < SQUARE.half || shape === "gate" ? 0 : Math.sign(z * Math.sin(turn) - x * Math.cos(turn)));
/** How far out a sign on that end wall hangs. */
const sideOf = (p: Place) => { const sh = shellOf(p.key); return sh && "drum" in sh ? drumOf(p.size[2], sh.tiers)[0].r + 0.15 : p.size[0] / 2 + 0.05; };

export function Building({ p, lang, night, near, read, open, calm, onPick, onGate, onOver }: {
  p: Place; lang: Lang; night: boolean; near: boolean; read: boolean; open: boolean; calm: boolean; onPick: (p: Place) => void; onGate: (p: Place) => void; onOver: (gate: string) => void;
}) {
  const { up, out, wide } = frontOf(p), f = frame(p).D / 2, sh = shellOf(p.key), drum = sh && "drum" in sh ? sh : null, aside = asideOf(p); // 골목 안 가게는 광장을 보는 옆벽에도 간판을 단다. 광장 한가운데에서 이름이 다 읽히게
  const go = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onPick(p); };
  const way = useMemo<Way>(() => ({ open, calm, onGo: () => onGate(p), onOver: (on) => { document.body.style.cursor = on ? "pointer" : ""; onOver(on ? p.key : ""); } }), [open, calm, p, onGate, onOver]);
  return (
    <group position={[p.at[0], 0, p.at[1]]} userData={{ solid: p.shape !== "gate", w: p.size[0], d: p.size[2], turn: p.turn }}>
      <group rotation={[0, p.turn, 0]} onClick={go}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Kit id={p.key} puts={() => shopOf(p)} />
        {sh ? <Slide p={p} way={way} /> : <Gate p={p} way={way} />}
        {drum && <Drum p={p} sh={drum} />}
        {p.key === "universe" && <Dome p={p} drum={!!drum} />}
        {(sh ? drumClock(p, sh) : CLOCKS[p.key])?.map(([x, y, z]) => <Clock key={y} c={p.trim} night={night} at={[x, y, f + z]} />)}
        {!read && <Sign text={`${p.icon} ${pick(lang, p.sign.ko, p.sign.en)}`} near={near} at={[0, up, out]} wide={wide} />}
        {!!aside && <group rotation={[0, aside * Q, 0]}><Sign text={`${p.icon} ${pick(lang, p.sign.ko, p.sign.en)}`} near={near} at={[0, up, sideOf(p)]} wide={wide} /></group>}
      </group>
    </group>
  );
}
