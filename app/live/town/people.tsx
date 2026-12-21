"use client";

import { useRef, type ReactNode, type Ref } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, Part, Pill, TUBE, lit, type V3 } from "./art";

// J-Town 에 사는 이들. 방문자는 토끼, 에이전트는 로봇, Jay 와 춤추는 이는 사람이다. Jay 와 춤추는 이는 예전 3D 거리
// (jayverse-game 의 Jay.tsx · Dancer.tsx)에서 옮겨 와 만화풍으로 다시 그렸다 (jay, 2026-12-21: "shown like game which is our previous version").

const L = 0.045; // 사람의 먹선은 건물보다 가늘게

export function Rabbit() {
  return (
    <group scale={1.05}>
      <Part g={BALL} c="#ffffff" at={[0, 0.72, 0]} s={[0.52, 0.66, 0.48]} line={L} />
      <Part g={BALL} c="#ffffff" at={[0, 1.55, 0.05]} s={[0.48, 0.45, 0.45]} line={L} />
      <Part g={BALL} c="#ffd1e3" at={[0, 0.62, -0.5]} s={[0.22, 0.22, 0.2]} line={L} />
      <Part g={TUBE} c="#ef5148" at={[0, 1.16, 0.02]} s={[0.4, 0.16, 0.38]} line={L} />
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.2, 2.15, -0.02]} rotation={[-0.12, 0, k * -0.14]}>
          <Part g={BALL} c="#ffffff" at={[0, 0.12, 0]} s={[0.14, 0.52, 0.1]} line={L} />
          <Part g={BALL} c="#f9a8c9" at={[0, 0.12, 0.09]} s={[0.07, 0.36, 0.05]} line={0} />
        </group>
      ))}
      {[-1, 1].map((k) => <Part key={k} g={BALL} c="#2b2430" at={[k * 0.18, 1.62, 0.46]} s={[0.065, 0.09, 0.04]} line={0} />)}
      {[-1, 1].map((k) => <Part key={k} g={BALL} c="#f9a8c9" at={[k * 0.31, 1.47, 0.38]} s={[0.09, 0.055, 0.04]} line={0} />)}
      <Part g={BALL} c="#ee5a72" at={[0, 1.49, 0.5]} s={[0.055, 0.045, 0.04]} line={0} />
      {[-1, 1].map((k) => <Part key={k} g={BALL} c="#ffffff" at={[k * 0.25, 0.14, 0.12]} s={[0.17, 0.13, 0.28]} line={L} />)}
    </group>
  );
}

/** A robot in one colour. Agents are robots here. */
export function Bot({ color, seated }: { color: string; seated?: boolean }) {
  const y = seated ? 0.25 : 0;
  return (
    <group>
      <Part g={BALL} c={color} at={[0, 0.75 + y, 0]} s={[0.5, 0.62, 0.44]} line={L} />
      <Part c="#ffffff" at={[0, 1.62 + y, 0]} s={[0.86, 0.66, 0.66]} line={L} />
      <Part c="#4b4458" at={[0, 1.62 + y, 0.32]} s={[0.64, 0.4, 0.08]} line={0} />
      {[-1, 1].map((k) => <mesh key={k} geometry={BALL} material={lit("#7df3e6")} position={[k * 0.16, 1.64 + y, 0.38]} scale={[0.07, 0.1, 0.03]} />)}
      <Part g={TUBE} c="#4b4458" at={[0, 2.08 + y, 0]} s={[0.04, 0.26, 0.04]} line={0} />
      <Part g={BALL} c={color} at={[0, 2.28 + y, 0]} s={[0.14, 0.14, 0.14]} line={L} />
      {seated && <Part g={TUBE} c="#f0a35e" at={[0, 0.32, 0]} s={[0.46, 0.5, 0.46]} line={L} />}
    </group>
  );
}

/** Agents out for a walk, back and forth along one line. */
export function Stroller({ from, to, color, pace = 2.4, still }: { from: [number, number]; to: [number, number]; color: string; pace?: number; still: boolean }) {
  const g = useRef<THREE.Group>(null);
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  useFrame(({ clock }) => {
    if (!g.current || still) return;
    const d = (clock.elapsedTime * pace) % (len * 2), back = d > len, k = (back ? len * 2 - d : d) / len;
    g.current.position.set(from[0] + (to[0] - from[0]) * k, Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.1, from[1] + (to[1] - from[1]) * k);
    g.current.rotation.y = Math.atan2((to[0] - from[0]) * (back ? -1 : 1), (to[1] - from[1]) * (back ? -1 : 1));
  });
  return <group ref={g} position={[from[0], 0, from[1]]}><Bot color={color} /></group>;
}

/* ── people with arms and legs ── */

const SKIN = "#ffdcc0", DARK = "#2b2430";
type Pivot = Ref<THREE.Group>;

/** A limb that hangs from its joint. */
const Limb = ({ c, len, r, end, endAt = 0, children }: { c: string; len: number; r: number; end?: string; endAt?: number; children?: ReactNode }) => (<>
  <Part g={TUBE} c={c} at={[0, -len / 2, 0]} s={[r, len, r]} line={L} />
  {end && <Part g={BALL} c={end} at={[0, -len - endAt, 0]} s={[r * 1.15, r * 1.15, r * 1.15]} line={L} />}
  {children}
</>);
const Eyes = ({ y, z, gap }: { y: number; z: number; gap: number }) => <>{[-1, 1].map((k) => <Part key={k} g={BALL} c={DARK} at={[k * gap, y, z]} s={[0.05, 0.075, 0.03]} line={0} />)}</>;

/** Jay, who meets visitors at the arch: waving, and hopping when he starts a new line. */
export function Jay({ at, turn = 0, line = 0, still, seated, chatter }: { at: V3; turn?: number; line?: number; still: boolean; seated?: boolean; chatter?: string }) {
  const g = useRef<THREE.Group>(null), arm = useRef<THREE.Group>(null), hop = useRef({ line, t: 9 });
  useFrame(({ clock }, dt) => {
    if (!g.current || still) return;
    const h = hop.current, t = clock.elapsedTime;
    if (h.line !== line) { h.line = line; h.t = 0; }
    h.t += dt;
    g.current.position.y = at[1] + (h.t < 0.5 ? Math.sin(h.t * 2 * Math.PI) ** 2 * 0.45 : 0);
    g.current.rotation.y = turn + Math.sin(t * 1.3) * 0.1;
    if (arm.current && !seated) arm.current.rotation.z = 2.35 + Math.sin(t * 7) * 0.35;
  });
  return (
    <group ref={g} position={at} rotation={[0, turn, 0]}>
      <group scale={1.2}>
        {[-1, 1].map((k) => <group key={k} position={[k * 0.17, 0.92, 0]}><Limb c="#4a63a8" len={0.8} r={0.15} /><Part g={BALL} c="#ffffff" at={[0, -0.84, 0.08]} s={[0.17, 0.12, 0.26]} line={L} /></group>)}
        <Part g={TUBE} c="#f8a81c" at={[0, 1.28, 0]} s={[0.36, 0.8, 0.27]} line={L} />
        <group position={[-0.42, 1.58, 0]} rotation={[0, 0, -0.2]}><Limb c="#f8a81c" len={0.62} r={0.11} end={SKIN} endAt={0.04} /></group>
        <group ref={arm} position={[0.42, 1.58, 0]} rotation={[0, 0, seated ? 0.2 : 2.35]}><Limb c="#f8a81c" len={0.62} r={0.11} end={SKIN} endAt={0.04} /></group>
        <Part g={BALL} c={SKIN} at={[0, 2.08, 0]} s={[0.4, 0.4, 0.38]} line={L} />
        <Part g={BALL} c="#4a3530" at={[0, 2.25, -0.06]} s={[0.42, 0.31, 0.4]} line={L} />
        <Eyes y={2.07} z={0.37} gap={0.14} />
        <Part g={BALL} c="#e8707a" at={[0, 1.91, 0.355]} s={[0.09, 0.04, 0.03]} line={0} />
      </group>
      {chatter && <Pill text={chatter} at={[0, 3.75, 0]} h={0.72} />}
    </group>
  );
}

/** The street dancer: long black hair, white tee, baggy blue sweatpants. One looping dance, no words. */
export function Dancer({ at, turn = 0, still }: { at: V3; turn?: number; still: boolean }) {
  const root = useRef<THREE.Group>(null), hips = useRef<THREE.Group>(null), chest = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), hair = useRef<THREE.Group>(null);
  const arms = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], legs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], shins = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)], fore = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(({ clock }) => {
    if (!root.current || still) return;
    const t = clock.elapsedTime * 3.4, s = Math.sin(t), off = Math.sin(t * 2), c = Math.cos(t);
    root.current.position.y = at[1] + Math.abs(off) * 0.09; root.current.rotation.y = turn + s * 0.22;
    // 엉덩이가 먼저 가고 가슴이 반대로 돈다 — 춤으로 보이는 것은 이 어긋남 때문이다
    hips.current!.position.x = s * 0.11; hips.current!.rotation.z = s * 0.09;
    chest.current!.rotation.set(0.03 + off * 0.05, off * 0.2, -s * 0.11);
    head.current!.rotation.set(0, -s * 0.24, s * 0.12);
    hair.current!.rotation.set(0.1 + Math.abs(off) * 0.12, 0, -Math.sin(t - 0.5) * 0.1);
    [-1, 1].forEach((k, i) => {
      const up = Math.max(0, -k * s);
      arms[i].current!.rotation.set(-k * c * 0.3, 0, k * (0.45 + up * 1.5));
      fore[i].current!.rotation.x = -0.3 - Math.abs(i ? c : off) * 0.5;
      legs[i].current!.rotation.set(-up * 0.5, 0, -k * 0.06 + s * 0.08);
      shins[i].current!.rotation.x = up * 0.85;
    });
  });
  const blue = "#3f7fe0", limb = (refs: Pivot[], i: number, at: V3, inner: ReactNode) => <group ref={refs[i]} position={at}>{inner}</group>;
  return (
    <group ref={root} position={at} rotation={[0, turn, 0]}>
      <group scale={1.2}>
        <group ref={hips} position={[0, 1.08, 0]}>
          <Part g={TUBE} c={blue} at={[0, 0, 0]} s={[0.3, 0.28, 0.26]} line={L} />
          {[0, 1].map((i) => <group key={i}>{limb(legs, i, [(i ? 1 : -1) * 0.18, -0.08, 0], <Limb c={blue} len={0.46} r={0.18}>
            {limb(shins, i, [0, -0.46, 0], <><Limb c={blue} len={0.38} r={0.17} /><Part g={BALL} c="#ffffff" at={[0, -0.47, 0.07]} s={[0.17, 0.12, 0.27]} line={L} /></>)}
          </Limb>)}</group>)}
        </group>
        <group ref={chest} position={[0, 1.16, 0]}>
          <Part g={TUBE} c="#ffffff" at={[0, 0.38, 0]} s={[0.36, 0.74, 0.28]} line={L} />
          {[0, 1].map((i) => <group key={i}>{limb(arms, i, [(i ? 1 : -1) * 0.34, 0.66, 0], <Limb c="#ffffff" len={0.3} r={0.14}>
            {limb(fore, i, [0, -0.3, 0], <Limb c={SKIN} len={0.42} r={0.08} end={SKIN} />)}
          </Limb>)}</group>)}
          <group ref={head} position={[0, 0.86, 0]}>
            <group ref={hair} position={[0, 0.3, -0.16]}><Part g={BALL} c={DARK} at={[0, -0.42, -0.06]} s={[0.3, 0.68, 0.16]} line={0.03} /></group>
            <Part g={BALL} c={SKIN} at={[0, 0.24, 0]} s={[0.36, 0.37, 0.34]} line={L} />
            <Part g={BALL} c={DARK} at={[0, 0.38, -0.05]} s={[0.4, 0.31, 0.38]} line={0.03} />
            {[-1, 1].map((k) => <Part key={k} g={BALL} c={DARK} at={[k * 0.33, 0.12, 0.04]} s={[0.08, 0.32, 0.12]} line={0.03} />)}
            <Eyes y={0.19} z={0.33} gap={0.13} />
          </group>
        </group>
      </group>
      <Pill text="♪ ♫" at={[0, 3.7, 0]} h={0.72} bg="#fff29a" />
    </group>
  );
}
