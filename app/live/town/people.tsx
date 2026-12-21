"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, Part, Pill, TUBE, lit, type V3 } from "./art";

// J-Town 에 있는 이들. 방문자는 앨리스(alice.tsx), 안내하는 이는 토끼, 에이전트는 로봇이다. 제이버스를 이상한 나라처럼 둘러본다는 이야기다
// (jay, 2026-12-21: "a user is alice who explore the Jverse like wonderland. and the Rabbit is a guide"). Jay 는 예전 3D 거리에서 옮겨 와
// 만화풍으로 다시 그렸다.

const L = 0.045; // 사람의 먹선은 건물보다 가늘게

/** The guide: it dances in the square and waits inside every building. */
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

/** A limb that hangs from its joint. */
const Limb = ({ c, len, r, end, endAt = 0 }: { c: string; len: number; r: number; end?: string; endAt?: number }) => (<>
  <Part g={TUBE} c={c} at={[0, -len / 2, 0]} s={[r, len, r]} line={L} />
  {end && <Part g={BALL} c={end} at={[0, -len - endAt, 0]} s={[r * 1.15, r * 1.15, r * 1.15]} line={L} />}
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

/** The rabbit in the square, dancing where the street dancer used to be: it bounces, sways, and squashes a little as it lands. */
export function DancingRabbit({ at, turn = 0, still }: { at: V3; turn?: number; still: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current || still) return;
    const t = clock.elapsedTime * 3.4, up = Math.abs(Math.sin(t)), low = Math.max(0, 0.25 - up);
    g.current.position.y = at[1] + up * 0.42;
    g.current.rotation.set(0, turn + Math.sin(t / 2) * 0.45, Math.sin(t) * 0.13);
    g.current.scale.set(1.3 + low * 0.35, 1.3 - low * 0.5, 1.3 + low * 0.35);
  });
  return (<>
    <group ref={g} position={at} rotation={[0, turn, 0]} scale={1.3}><Rabbit /></group>
    <Pill text="♪ ♫" at={[at[0], 4.75, at[2]]} h={0.72} bg="#fff29a" />
  </>);
}
