"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { BOX, UNSEEN, softenPaint } from "./art";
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

const X = LIFT.at[0], R = LIFT.r, FRAME = "#d3202f", RAIL = "#f03a3f", GOLD = "#ffd257", CREAM = "#fff6e2", STONE = "#d9ceb8", GUARD = 1.84;
const SIDE = R + 0.34, HANG = 3.3; // 줄은 마루의 양옆에, 마루에서 이만큼 위에 있다. 그 사이로는 아무것도 지나지 않아서, 타고 있는 동안 앞이 트여 있다
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]): Put => ({ p: "@box", at: [x, y, z], r, s: [w, h, d], tint: { flat: c } });
const drum = (x: number, y: number, z: number, r: number, h: number, c: string, turn?: Put["r"]): Put => ({ p: "@drum", at: [x, y, z], r: turn, s: [r, h, r], tint: { flat: c } });
/** The two lines the platform hangs from, as points in space, and how far along them the posts stand. */
const LINE = Array.from({ length: 33 }, (_, i) => { const { y, z } = liftAt(i / 32); return [y + HANG, z] as const; }), POSTS = [0, 0.24, 0.5, 0.76, 1];
/** The pieces of a line, each as long as the way from one point to the next. */
const PIECES = LINE.slice(1).map(([y, z], i) => { const [y0, z0] = LINE[i]; return { y: (y + y0) / 2, z: (z + z0) / 2, long: Math.hypot(y - y0, z - z0), lean: Math.atan2(y - y0, z0 - z) }; });
/** The posts stand a little outside the lines. At both ends a beam joins them over the way on and off, and a wheel turns there. */
const posts = POSTS.map((k) => { const { y, z } = liftAt(k), at = k === 0 ? FRAMES[0] : k === 1 ? FRAMES[1] : z; return { k, z: at, top: y + HANG + 0.35, foot: Math.min(heightAt(X - SIDE - 0.4, at), heightAt(X + SIDE + 0.4, at)) - 0.5 }; });
const STEEL = "#21405a", WINE = "#90223a", BRASS = "#cc8535", SIDES = [-1, 1];
const rounded = (...args: Parameters<typeof b>): Put => ({ ...b(...args), p: "@roundBox" });

const stations = posts.filter(({ k }) => k === 0 || k === 1);
const enamel = new THREE.MeshPhongMaterial({ vertexColors: true, specular: "#52423c", shininess: 46 });
type Assembly = Record<"Car" | "Station" | "Yoke" | "Roller", THREE.BufferGeometry>;
let railway: Promise<Assembly> | undefined;

async function loadRailway(): Promise<Assembly> {
  const { scene } = await new GLTFLoader().loadAsync("/live/town/rabbit-hill.glb");
  const part = (name: keyof Assembly) => {
    const mesh = scene.getObjectByName(name);
    if (!(mesh instanceof THREE.Mesh) || !mesh.geometry.attributes.color) throw new Error(`Missing painted lift part: ${name}`);
    softenPaint(mesh.geometry.attributes.color);
    return mesh.geometry;
  };
  return { Car: part("Car"), Station: part("Station"), Yoke: part("Yoke"), Roller: part("Roller") };
}

// Anchor the pivot on the cable. Its angle follows the slope while the car stays
// level. Roll using distance along the cable so that the wheels reverse downhill.
const distance = [0];
for (const { long } of PIECES) distance.push(distance[distance.length - 1] + long);
function Car({ parts }: { parts: Assembly }) {
  const yoke = useRef<THREE.Group>(null);
  const previous = useRef<number>();
  useFrame(() => {
    if (previous.current === lift.k) return;
    previous.current = lift.k;
    const u = lift.k * PIECES.length, i = Math.min(Math.floor(u), PIECES.length - 1);
    const d = distance[i] + PIECES[i].long * (u - i);
    const a = liftAt(Math.max(0, lift.k - 0.009)), b = liftAt(Math.min(1, lift.k + 0.009));
    yoke.current!.rotation.x = Math.atan2(b.y - a.y, a.z - b.z);
    for (const wheel of yoke.current!.children) if (wheel.name === "roller") wheel.rotation.x = -d / 0.24;
  });
  const paint = { material: enamel, castShadow: true, receiveShadow: true };
  return <group dispose={null}>
    <mesh {...paint} geometry={parts.Car} />
    <group position-y={HANG} ref={yoke}>
      <mesh {...paint} geometry={parts.Yoke} />
      {SIDES.flatMap(side => SIDES.map(end => <mesh {...paint} key={side + "/" + end} name="roller"
        geometry={parts.Roller} position={[side * SIDE, 0.28, end * 0.43]} />))}
    </group>
  </group>;
}

const frame = (): Put[] => {
  const o: Put[] = [];
  for (const side of SIDES) {
    const x = side * (SIDE + 0.58);
    for (const { k, z, top, foot } of posts) {
      if (k === 0 || k === 1) continue;
      const base = heightAt(X + x, z);
      o.push(b(x, (foot + top) / 2, z, 0.42, top - foot, 0.42, FRAME),
        b(x, base, z, 0.87, 1.24, 0.89, STONE), rounded(x, base + 0.65, z, 0.94, 0.2, 0.94, CREAM),
        b(x, base + 0.91, z, 0.62, 0.4, 0.62, STEEL), b(x, base + 1.14, z, 0.66, 0.09, 0.66, BRASS),
        b(x, top - 1.5, z, 0.46, 0.44, 0.46, CREAM), b(x, top, z, 0.62, 0.22, 0.62, STEEL),
        b(x, top + 0.15, z, 0.54, 0.09, 0.54, GOLD),
        b(side * (SIDE + 0.26), top - 0.62, z, 0.89, 0.19, 0.34, WINE),
        drum(side * SIDE, top - 0.64, z, 0.31, 0.21, STEEL, [0, 0, Math.PI / 2]),
        drum(side * SIDE, top - 0.64, z, 0.23, 0.27, GOLD, [0, 0, Math.PI / 2]));
    }
    for (const { y, z, long, lean } of PIECES) o.push(b(side * SIDE, y, z, 0.1, 0.1, long + 0.05, STEEL, [lean, 0, 0]));
    // Continue the cable from the platform's resting point all the way to the end pulleys.
    for (const { k, z, top } of stations) {
      const end = liftAt(k).z;
      o.push(b(side * SIDE, top - 0.35, (z + end) / 2, 0.1, 0.1, Math.abs(z - end), STEEL),
        drum(side * SIDE, top - 0.69, z, 0.34, 0.22, STEEL, [0, 0, Math.PI / 2]),
        drum(side * SIDE, top - 0.69, z, 0.25, 0.33, GOLD, [0, 0, Math.PI / 2]),
        drum(side * (SIDE + 0.1), top - 0.69, z, 0.11, 0.63, WINE, [0, 0, Math.PI / 2]));
    }
  }

  for (const [[, z], [, step]] of [[LIFT.at, LIFT.low], [LIFT.end, LIFT.top]] as const) {
    const y = heightAt(X, z), to = Math.sign(step - z), landing = z + to * (R + 1.1);
    o.push(drum(0, y - 0.06, z, R + 0.5, 0.24, STONE), drum(0, y + 0.06, z, R + 0.4, 0.045, CREAM),
      b(0, heightAt(X, step) - 0.06, landing, 3.1, 0.24, 2.2, STONE));
    for (let i = -3; i <= 3; i++) o.push(b(0, heightAt(X, step) + 0.07, landing + i * 0.31, 3, 0.06, 0.295, i % 2 ? "#c47a41" : "#dfa460"));
  }
  return o;
};

// Keep a simple, rideable red car even when the optional model is unavailable.
const spare = (): Put[] => {
  const o = [drum(0, -0.12, 0, R, 0.34, RAIL), drum(0, 0.07, 0, R * 0.94, 0.05, CREAM)];
  for (const k of SIDES) {
    o.push(rounded(k * (R - 0.25), HANG / 2, 0, 0.19, HANG, 0.28, FRAME),
      rounded(k * (R - 0.25), GUARD, 0, 0.18, 0.16, R, GOLD),
      b(k * (R - 0.25), 0.45, 0, 0.12, 0.8, R, RAIL),
      b(k * (R - 0.08), HANG, 0, 1, 0.24, 0.24, STEEL));
    for (const e of SIDES) o.push(b(k * (R - 0.25), GUARD / 2, e, 0.1, GUARD, 0.1, RAIL));
  }
  return o;
};

/** `onPick`: some part of the lift was clicked. */
export function Lift({ onPick }: { onPick: () => void }) {
  const [parts, setParts] = useState<Assembly>();
  useEffect(() => {
    let active = true;
    (railway ??= loadRailway()).then(model => { if (active) setParts(model); }, error => {
      railway = undefined;
      console.warn("Rabbit Hill lift using spare car", error);
    });
    return () => { active = false; };
  }, []);
  const floor = useRef<THREE.Group>(null), round = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 24), []), hit = { material: UNSEEN };
  useFrame(() => { const { y, z } = liftAt(lift.k); floor.current!.position.set(0, y, z); });
  return (
    <group position={[X, 0, 0]} onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onPick(); }}
      onPointerOver={(e) => { e.stopPropagation(); if (!lift.riding) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      {([[LIFT.at, LIFT.low], [LIFT.end, LIFT.top]] as const).map(([[, z], [, step]]) => <group key={z}><mesh {...hit} geometry={round} position={[0, heightAt(X, z), z]} scale={[R + 0.6, 0.7, R + 0.6]} /><mesh {...hit} geometry={BOX} position={[0, heightAt(X, step), z + Math.sign(step - z) * (R + 1.1)]} scale={[3.2, 0.5, 2.4]} /></group>)}
      {[-1, 1].flatMap((side) => posts.map(({ k, z, top, foot }) => <mesh key={`${side} ${k}`} {...hit} geometry={BOX} position={[side * (SIDE + 0.5), (top + foot) / 2, z]} scale={[1, top - foot, 1]} />))}
      {stations.map(({ k, z, top }) => <mesh key={k} {...hit} geometry={BOX} position={[0, top + 1.9, z]} scale={[SIDE * 2 + 2.2, 2.3, 1.7]} />)}
      {[-1, 1].flatMap((side) => PIECES.map(({ y, z, long, lean }, i) => <mesh key={`${side} ${i}`} {...hit} geometry={BOX} position={[side * SIDE, y, z]} rotation={[lean, 0, 0]} scale={[0.7, 0.8, long]} />))}
      <Kit id="lift frame" puts={frame} />
      {parts && stations.map(({ k, z }) => <mesh key={k} geometry={parts.Station} material={enamel}
        position={[0, liftAt(k).y, z]} castShadow receiveShadow dispose={null} />)}
      <group ref={floor}>
        {parts ? <Car parts={parts} /> : <Kit id="lift spare" puts={spare} />}
        <mesh {...hit} geometry={round} position={[0, GUARD / 2 - 0.3, 0]} scale={[R + 0.45, GUARD + 1, R + 0.45]} />{[-1, 1].map((k) => <mesh key={k} {...hit} geometry={BOX} position={[k * (R + 0.1), HANG / 2, 0]} scale={[0.7, HANG + 0.4, 1.3]} />)}
      </group>
    </group>
  );
}
