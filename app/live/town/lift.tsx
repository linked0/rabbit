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
const STEEL = "#21405a", TEAL = "#127176", WINE = "#90223a", BRASS = "#cc8535", SIDES = [-1, 1];
const knob = (x: number, y: number, z: number, r: number): Put => ({ p: "@ball", at: [x, y, z], s: r, tint: { flat: GOLD } });
const rounded = (...args: Parameters<typeof b>): Put => ({ ...b(...args), p: "@roundBox" });

/** Station roofs stand over the gate only. The two faces carry the golden scallop of the trail. */
function gate(o: Put[], z: number, top: number) {
  const y = top + 1.34, axle: Put["r"] = [Math.PI / 2, 0, 0];
  o.push(b(0, y, z, 7.4, 0.54, 0.59, WINE), b(0, y + 0.1, z, 7.8, 0.22, 0.66, RAIL),
    b(0, y - 0.21, z, 7.6, 0.1, 0.68, GOLD), b(0, y + 0.33, z, 7.94, 0.18, 1.43, STEEL));
  for (const k of SIDES) {
    const x = k * (SIDE + 0.42);
    o.push(b(x, top + 0.52, z, 0.4, 1.5, 0.4, FRAME),
      b(x - k * 0.49, y - 0.77, z, 0.24, 1.65, 0.3, WINE, [0, 0, k * 0.78]),
      b(x, y - 0.35, z, 0.63, 0.24, 0.6, CREAM),
      b(x, y - 0.53, z, 0.6, 0.13, 0.68, BRASS),
      { p: "lantern_hanging", at: [k * 3.7, y - 0.18, z], s: 1.4 });
    // A hip roof with a flared lip, standing seams and a ridge cap.
    for (let i = 0; i < 2; i++) {
      const cx = k * (i ? 3.09 : 1.05), cy = y + (i ? 0.51 : 0.76), rot: Put["r"] = [0, 0, k * (i ? 0.07 : -0.32)];
      o.push(b(cx, cy, z, 2.21, 0.21, 1.64, TEAL, rot), b(cx, cy - 0.13, z, 2.22, 0.07, 1.7, GOLD, rot));
      for (let j = -2; j <= 2; j++) o.push(b(cx, cy + 0.11, z + j * 0.38, 2.21, 0.07, 0.07, "#55ac97", rot));
    }
    const front = z + k * 0.88;
    o.push(drum(0, y + 0.23, front, 0.8, 0.16, BRASS, axle),
      drum(0, y + 0.23, front + k * 0.09, 0.74, 0.09, GOLD, axle),
      drum(0, y + 0.23, front + k * 0.15, 0.64, 0.06, STEEL, axle));
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.25;
      o.push(b(0.37 * Math.sin(a), y - 0.09 + 0.37 * Math.cos(a), front + k * 0.2, 0.067, 0.74, 0.045, GOLD, [0, 0, -a]));
    }
    o.push(knob(0, y - 0.09, front + k * 0.22, 0.12));
  }
  o.push(drum(0, y + 1.13, z, 0.13, 2, STEEL, axle), knob(0, y + 1.32, z, 0.22));
}

const frame = (): Put[] => {
  const o: Put[] = [];
  for (const side of SIDES) {
    const x = side * (SIDE + 0.42);
    for (const { z, top, foot } of posts) {
      const base = heightAt(X + x, z);
      o.push(b(x, (foot + top) / 2, z, 0.42, top - foot, 0.42, FRAME),
        b(x, base, z, 0.87, 1.24, 0.89, STONE), rounded(x, base + 0.65, z, 0.94, 0.2, 0.94, CREAM),
        b(x, base + 0.91, z, 0.62, 0.4, 0.62, STEEL), b(x, base + 1.14, z, 0.66, 0.09, 0.66, BRASS),
        b(x, top - 1.5, z, 0.46, 0.44, 0.46, CREAM), b(x, top, z, 0.62, 0.22, 0.62, STEEL),
        b(x, top + 0.15, z, 0.54, 0.09, 0.54, GOLD),
        b(side * (SIDE + 0.18), top - 0.62, z, 0.75, 0.19, 0.34, WINE),
        drum(side * SIDE, top - 0.64, z, 0.31, 0.21, STEEL, [0, 0, Math.PI / 2]),
        drum(side * SIDE, top - 0.64, z, 0.23, 0.27, GOLD, [0, 0, Math.PI / 2]));
    }
    for (const { y, z, long, lean } of PIECES) o.push(b(side * SIDE, y, z, 0.1, 0.1, long + 0.05, STEEL, [lean, 0, 0]));
    // Continue the cable from the platform's resting point all the way to the end pulleys.
    for (const { k, z, top } of posts) if (k === 0 || k === 1) {
      const end = liftAt(k).z;
      o.push(b(side * SIDE, top - 0.35, (z + end) / 2, 0.1, 0.1, Math.abs(z - end), STEEL));
    }
  }
  for (const { k, z, top } of posts) if (k === 0 || k === 1) gate(o, z, top);
  for (const [[, z], [, step]] of [[LIFT.at, LIFT.low], [LIFT.end, LIFT.top]] as const) {
    const y = heightAt(X, z), to = Math.sign(step - z), landing = z + to * (R + 1.1);
    o.push(drum(0, y - 0.06, z, R + 0.5, 0.24, STONE), drum(0, y + 0.06, z, R + 0.4, 0.045, CREAM),
      b(0, heightAt(X, step) - 0.06, landing, 3.1, 0.24, 2.2, STONE));
    for (let i = -3; i <= 3; i++) o.push(b(0, heightAt(X, step) + 0.07, landing + i * 0.31, 3, 0.06, 0.295, i % 2 ? "#c47a41" : "#dfa460"));
  }
  return o;
};

/** Open fore and aft, with lacquered railings, cable bogies and an inset compass floor. */
const deck = (): Put[] => {
  const o: Put[] = [
    drum(0, -0.16, 0, R - 0.06, 0.26, WINE), drum(0, -0.13, 0, R + 0.04, 0.1, GOLD),
    drum(0, -0.02, 0, R, 0.18, RAIL), drum(0, 0.072, 0, R * 0.88, 0.012, GOLD),
    drum(0, 0.078, 0, R * 0.83, 0.012, STEEL), drum(0, 0.084, 0, R * 0.74, 0.012, CREAM),
    drum(0, 0.096, 0, 0.45, 0.012, BRASS), drum(0, 0.102, 0, 0.36, 0.012, TEAL),
    { p: "@cone", at: [0, -0.5, 0], r: [Math.PI, 0, 0], s: [1.3, 0.8, 1.3], tint: { flat: FRAME } },
  ];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    o.push({ p: "@prism", at: [0.28 * Math.sin(a), 0.094, 0.28 * Math.cos(a)], s: [0.44, i % 2 ? 0.67 : 1.16, 0.007],
      r: [Math.PI / 2, 0, -a], tint: { flat: i % 2 ? BRASS : TEAL } });
  }
  for (const k of SIDES) {
    const x = k * (R + 0.02);
    o.push(rounded(x, HANG / 2, 0, 0.21, HANG, 0.35, FRAME), b(x, HANG - 0.31, 0, 0.24, 0.16, 0.38, GOLD),
      rounded(k * SIDE, HANG, 0, 0.54, 0.24, 1.16, STEEL));
    for (const e of SIDES) {
      o.push(b(x, 0.89, e * 0.48, 0.12, 1.96, 0.12, WINE, [-e * 0.54, 0, 0]),
        drum(k * SIDE, HANG + 0.24, e * 0.32, 0.22, 0.19, STEEL, [0, 0, Math.PI / 2]),
        drum(k * SIDE, HANG + 0.24, e * 0.32, 0.14, 0.24, GOLD, [0, 0, Math.PI / 2]));
    }
    const at = (j: number) => {
      const a = k * (0.62 + j / 10 * (Math.PI - 1.24));
      return [Math.sin(a) * (R - 0.1), Math.cos(a) * (R - 0.1)];
    };
    for (let i = 0; i <= 10; i++) {
      const [a, z] = at(i), end = i === 0 || i === 10;
      o.push(b(a, GUARD / 2 + 0.05, z, end ? 0.16 : 0.08, GUARD, end ? 0.16 : 0.08, FRAME));
      if (end) o.push(knob(a, GUARD + 0.17, z, 0.15), drum(a, 0.28, z, 0.17, 0.4, GOLD));
      if (i === 10) break;
      const [a2, z2] = at(i + 1), yaw = Math.atan2(a2 - a, z2 - z);
      for (const [y, w, h, c] of [[GUARD + 0.05, 0.16, 0.14, GOLD], [GUARD - 0.11, 0.1, 0.16, RAIL], [0.86, 0.065, 0.08, BRASS], [0.36, 0.12, 0.52, FRAME], [0.62, 0.14, 0.05, GOLD]] as const) {
        o.push(b((a + a2) / 2, y, (z + z2) / 2, w, h, Math.hypot(a2 - a, z2 - z) + 0.023, c, yaw));
      }
    }
  }
  return o;
};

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
