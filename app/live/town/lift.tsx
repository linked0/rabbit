"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BOX, UNSEEN } from "./art";
import { FRAMES, LIFT, heightAt, liftAt } from "./ground";
import { Kit } from "./kit";
import type { Put } from "./pieces";

// 언덕을 오르내리는 리프트 (jay, 2027-01-01: "리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘"). 지붕도 벽도 없는 둥근 마루가 두 줄에 매달려 잔디 비탈 위를 비스듬히 오르므로, 가는 동안 광장과
// 바다가 한눈에 내려다보인다. 앨리스가 타고 내리는 것과 카메라는 TownScene 이 하고, 여기서는 마루를 lift.k 에 맞춰 둔다.
// 리프트는 어디를 눌러도 탄다 (jay, 2027-01-01: "일단 리프트 영역의 어떤 일부라도 누르면 탑승 상태가 되도록 해줘. 예를들어 손잡이 부분이라든지, 가운데 흰색 바닥이라던지 모두"). 난간과 줄은 가늘어서, 보이지 않는
// 큰 덩이들이 대신 눌린다: 마루와 난간, 위아래의 디딤돌, 기둥과 줄.
// 언덕이 초록이라 리프트는 그 보색인 빨강이고 (jay, 2027-01-01: "리프트 색깔이 눈에 띄도록 보색으로 해주고"), 난간은 앨리스의 가슴까지 온다 ("리프트 가드 높이도 좀 높게 해줘 잘보이게").

/** Where the platform is now (0 below, 1 above), and whether Alice is on it. TownScene moves it. */
export const lift = { k: 0, riding: false };

const X = LIFT.at[0], R = LIFT.r, FRAME = "#d3202f", RAIL = "#f03a3f", GOLD = "#ffd257", CREAM = "#fff6e2", STONE = "#d9ceb8", GUARD = 1.75;
const SIDE = R + 0.34, HANG = 3.3; // 줄은 마루의 양옆에, 마루에서 이만큼 위에 있다. 그 사이로는 아무것도 지나지 않아서, 타고 있는 동안 앞이 트여 있다
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]): Put => ({ p: "@box", at: [x, y, z], r, s: [w, h, d], tint: { flat: c } });
const drum = (x: number, y: number, z: number, r: number, h: number, c: string, turn?: Put["r"]): Put => ({ p: "@drum", at: [x, y, z], r: turn, s: [r, h, r], tint: { flat: c } });
/** The two lines the platform hangs from, as points in space, and how far along them the posts stand. */
const LINE = Array.from({ length: 33 }, (_, i) => { const { y, z } = liftAt(i / 32); return [y + HANG, z] as const; }), POSTS = [0, 0.24, 0.5, 0.76, 1];
/** The pieces of a line, each as long as the way from one point to the next. */
const PIECES = LINE.slice(1).map(([y, z], i) => { const [y0, z0] = LINE[i]; return { y: (y + y0) / 2, z: (z + z0) / 2, long: Math.hypot(y - y0, z - z0), lean: Math.atan2(y - y0, z0 - z) }; });
/** The posts stand a little outside the lines. At both ends a beam joins them over the way on and off, and a wheel turns there. */
const posts = POSTS.map((k) => { const { y, z } = liftAt(k), at = k === 0 ? FRAMES[0] : k === 1 ? FRAMES[1] : z; return { k, z: at, top: y + HANG + 0.35, foot: Math.min(heightAt(X - SIDE - 0.4, at), heightAt(X + SIDE + 0.4, at)) - 0.5 }; });
const frame = (): Put[] => {
  const o: Put[] = [];
  for (const side of [-1, 1]) {
    for (const { z, top, foot } of posts) { const x = side * (SIDE + 0.42), tall = top - foot; o.push(b(x, foot + tall / 2, z, 0.4, tall, 0.4, FRAME), b(x, top - 1.5, z, 0.46, 0.5, 0.46, CREAM), b(x, top + 0.1, z, 0.56, 0.2, 0.56, GOLD), b(side * (SIDE + 0.12), top - 0.3, z, 0.5, 0.16, 0.2, GOLD), drum(side * SIDE, top - 0.5, z, 0.26, 0.14, GOLD, [0, 0, Math.PI / 2])); }
    for (const { y, z, long, lean } of PIECES) o.push(b(side * SIDE, y, z, 0.09, 0.09, long + 0.05, "#4b4458", [lean, 0, 0]));
  }
  for (const { k, z, top } of posts) if (k === 0 || k === 1) { const up = 1.5; o.push(...[-1, 1].map((side) => b(side * (SIDE + 0.42), top + up / 2, z, 0.34, up, 0.34, FRAME)), b(0, top + up, z, SIDE * 2 + 1.5, 0.46, 0.5, FRAME), drum(0, top + up, z, 0.78, 0.6, GOLD, [Math.PI / 2, 0, 0]), drum(0, top + up, z, 0.52, 0.68, CREAM, [Math.PI / 2, 0, 0])); }
  for (const [[, z], [, step]] of [[LIFT.at, LIFT.low], [LIFT.end, LIFT.top]] as const) { const y = heightAt(X, z), to = Math.sign(step - z); o.push(drum(0, y - 0.06, z, R + 0.5, 0.24, STONE), b(0, heightAt(X, step) - 0.06, z + to * (R + 1.1), 3, 0.24, 2.2, STONE)); }
  return o;
};
/** The platform: a round floor with a high guard on both sides, open to the front and the back, and the two arms it hangs by. */
const deck = (): Put[] => [
  drum(0, -0.02, 0, R, 0.18, FRAME), drum(0, 0.075, 0, R * 0.72, 0.03, GOLD), drum(0, 0.085, 0, R * 0.6, 0.03, CREAM), { p: "@hoop", at: [0, -0.02, 0], s: [R + 0.04, 0.26, R + 0.04], tint: { flat: RAIL } }, { p: "@cone", at: [0, -0.5, 0], r: [Math.PI, 0, 0], s: [1.3, 0.8, 1.3], tint: { flat: FRAME } },
  ...[-1, 1].flatMap((k): Put[] => [
    ...Array.from({ length: 9 }, (_, i): Put[] => { const at = (j: number) => { const a = k * (0.62 + (j / 8) * 1.9); return [Math.sin(a) * (R - 0.1), Math.cos(a) * (R - 0.1)] as const; }, [x, z] = at(i), [x2, z2] = at(i + 1); return [b(x, GUARD / 2 + 0.05, z, 0.1, GUARD, 0.1, RAIL), ...(i < 8 ? [1, 0.66, 0.34].map((m) => b((x + x2) / 2, GUARD * m + 0.05, (z + z2) / 2, m === 1 ? 0.15 : 0.08, m === 1 ? 0.15 : 0.08, Math.hypot(x2 - x, z2 - z) + 0.06, m === 1 ? GOLD : RAIL, Math.atan2(x2 - x, z2 - z))) : [])]; }).flat(),
    b(k * (R + 0.02), HANG / 2, 0, 0.16, HANG, 0.3, FRAME), b(k * SIDE, HANG, 0, 0.5, 0.22, 1.1, GOLD), ...[-1, 1].map((e) => b(k * (R + 0.02), 0.75, e * 0.42, 0.1, 1.7, 0.1, FRAME, [e * -0.5, 0, 0])),
  ]),
];

/** `onPick`: some part of the lift was clicked. */
export function Lift({ onPick }: { onPick: () => void }) {
  const floor = useRef<THREE.Group>(null), round = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 24), []), hit = { material: UNSEEN };
  useFrame(() => { const { y, z } = liftAt(lift.k); floor.current!.position.set(0, y, z); });
  return (
    <group position={[X, 0, 0]} onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onPick(); }}
      onPointerOver={(e) => { e.stopPropagation(); if (!lift.riding) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      {([[LIFT.at, LIFT.low], [LIFT.end, LIFT.top]] as const).map(([[, z], [, step]]) => <group key={z}><mesh {...hit} geometry={round} position={[0, heightAt(X, z), z]} scale={[R + 0.6, 0.7, R + 0.6]} /><mesh {...hit} geometry={BOX} position={[0, heightAt(X, step), z + Math.sign(step - z) * (R + 1.1)]} scale={[3.2, 0.5, 2.4]} /></group>)}
      {[-1, 1].flatMap((side) => posts.map(({ k, z, top, foot }) => <mesh key={`${side} ${k}`} {...hit} geometry={BOX} position={[side * (SIDE + 0.3), (top + foot) / 2, z]} scale={[1, top - foot, 1]} />))}
      {posts.filter(({ k }) => k === 0 || k === 1).map(({ k, z, top }) => <mesh key={k} {...hit} geometry={BOX} position={[0, top + 1.4, z]} scale={[SIDE * 2 + 1.6, 2, 1.2]} />)}
      {[-1, 1].flatMap((side) => PIECES.map(({ y, z, long, lean }, i) => <mesh key={`${side} ${i}`} {...hit} geometry={BOX} position={[side * SIDE, y, z]} rotation={[lean, 0, 0]} scale={[0.7, 0.8, long]} />))}
      <Kit id="lift frame" puts={frame} />
      <group ref={floor}><Kit id="lift deck" puts={deck} /><mesh {...hit} geometry={round} position={[0, GUARD / 2 - 0.3, 0]} scale={[R + 0.45, GUARD + 1, R + 0.45]} />{[-1, 1].map((k) => <mesh key={k} {...hit} geometry={BOX} position={[k * (R + 0.1), HANG / 2, 0]} scale={[0.7, HANG + 0.4, 1.3]} />)}</group>
    </group>
  );
}
