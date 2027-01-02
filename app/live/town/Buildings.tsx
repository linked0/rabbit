"use client";

import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { ANSWERS, shopOf } from "./houses";
import { Kit, Words } from "./kit";
import { Bot } from "./people";
import { frontOf, type Place } from "./places";
import { FONT, PLANE, Part, UNSEEN, canvasTexture, type V3 } from "./art";

// 건물은 모두 트인 앞이 +z 를 보게 짓고, 광장을 보도록 돌려 놓는다(places.ts 의 turn). 무엇으로 짓는지는 houses.ts 에 있고, 여기서는 그것을 세우고 간판을 단다.
// 2026-12-31 까지는 앞에 둥근 문이 있어서 앨리스가 다가가면 열렸다. 이제 앞이 트여 있어 그냥 걸어 들어간다.

/** Buildings between the camera and the visitor are hidden, and a click must pass through them. */
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

/** The sign on the front of a building's roof, with its short name. It is the only sign a building has: boards standing in the street cluttered it
 *  (jay, 2026-12-21). While you stand at the front the page writes the name and what the place is there instead (DoorSigns in hud.tsx). */
export function Sign({ text, near = false, at, wide, tall = 1.05 }: { text: string; near?: boolean; at: V3; wide: number; tall?: number }) {
  const { map, w, h } = useMemo(() => {
    const g0 = document.createElement("canvas").getContext("2d")!, font = `800 68px ${FONT}`;
    g0.font = font;
    const W = Math.ceil(g0.measureText(text).width) + 68, h = Math.min(tall, (wide * 110) / W);
    const map = canvasTexture(W, 110, (g) => {
      // Brass and enamel are painted together, so the border adds no geometry or draw calls.
      const brass = g.createLinearGradient(0, 0, 0, 110);
      brass.addColorStop(0, "#ffe6a2"); brass.addColorStop(0.5, "#d9a75a"); brass.addColorStop(1, "#b67a37");
      g.fillStyle = brass; g.fillRect(0, 0, W, 110);
      g.beginPath(); g.roundRect(5, 5, W - 10, 100, 12);
      g.fillStyle = near ? "#ffda60" : "#fff9e9"; g.fill();
      g.font = font; g.textBaseline = "middle"; g.fillStyle = "#193749"; g.fillText(text, 34, 58);
      for (const x of [18, W - 18]) { g.beginPath(); g.arc(x, 55, 5, 0, Math.PI * 2); g.fillStyle = brass; g.fill(); }
    });
    return { h, w: (W / 110) * h, map };
  }, [text, near, wide, tall]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[at[0], at[1] + h / 2, at[2]]}>
      <Part c="#316591" at={[0, 0, 0]} s={[w + 0.16, h + 0.16, 0.16]} />
      {/* 지붕에 붙드는 짧은 막대 둘 */}
      {[-0.3, 0.3].map((k) => <Part key={k} c="#bd8b66" at={[k * w, 0, -0.5]} s={[0.14, 0.14, 1]} />)}
      <mesh geometry={PLANE} position={[0, 0, 0.1]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}

/** The robots that work behind the workshop's two counters: one trades on Verex, one shops at the Store. */
const STAFF: Record<string, { at: V3; c: string }[]> = { agent: [{ at: [-2.75, 0.1, -0.7], c: "#ee5a72" }, { at: [2.75, 0.1, -0.7], c: "#f08a3a" }] };

export function Building({ p, lang, near, read, onPick, onGate, onOver }: {
  p: Place; lang: Lang; near: boolean; read: boolean; onPick: (p: Place) => void; onGate: (p: Place) => void; onOver: (gate: string) => void;
}) {
  const { w, h, y, z, up, out, wide, tall } = frontOf(p), t = (b: { ko: string; en: string }) => pick(lang, b.ko, b.en);
  const go = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onPick(p); };
  const point = (on: boolean) => { document.body.style.cursor = on ? "pointer" : ""; onOver(on ? p.key : ""); };
  return (
    <group position={[p.at[0], 0, p.at[1]]} userData={{ solid: true, w: p.size[0], d: p.size[2], turn: p.turn }}>
      <group rotation={[0, p.turn, 0]} onClick={go}
        onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Kit id={p.key} puts={() => shopOf(p)} />
        {/* 트인 앞을 누르면 걸어 들어간다 (jay, 2026-12-21: "when click the gate of a store, the rabbit can go to there and open the gate") */}
        <mesh geometry={PLANE} material={UNSEEN} position={[0, y, z + 1.06]} scale={[w, h, 1]}
          onClick={(e) => { if (e.delta > 8 || !shown(e.eventObject)) return; e.stopPropagation(); onGate(p); }}
          onPointerOver={(e) => { if (!shown(e.eventObject)) return; e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
        {STAFF[p.key]?.map(({ at, c }) => <group key={c} position={at}><Bot color={c} /></group>)}
        {/* 창구가 여럿인 가게는 창구마다 이름을 건다: 왼쪽부터 다른 화면들(also), 맨 오른쪽이 첫 화면(here) */}
        {!read && p.also && p.here && [...p.also.map((x) => x.text), p.here].map((b, i, all) => <Words key={i} text={t(b)} at={[((i + 0.5) / all.length - 0.5) * w, h - 0.98, z + 1.1]} w={2.6} h={0.7} bg="#316591" fg="#fff9e9" />)}
        {/* 예측 시장의 두 답. 천은 houses.ts 의 crown 에 있다 */}
        {p.key === "verex" && ANSWERS.map(({ side, text, color }) => <Words key={text} text={text} at={[side * p.size[0] * 0.385, 3.9, z + 0.71]} w={1.8} h={1} bg={color} />)}
        {!read && <Sign text={`${p.icon} ${t(p.sign)}`} near={near} at={[0, up, out]} wide={wide} tall={tall} />}
      </group>
    </group>
  );
}
