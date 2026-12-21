"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import type { Bi } from "@/lib/demo-scenarios";
import { BALL, BOX, CONE, DISC, Decal, Many, PLANE, Part, Pill, TUBE, lit, m, pavement, setNightInk, type V3 } from "./art";
import { Building, House, TURN } from "./Buildings";
import { ARCH, JAY, PLACES, RABBIT, START, STREETS, around, doorOf, frontOf, frame, nearest, placeOf, route, sill, streetAt, toStreet, walkable, type Place, type StreetKey } from "./places";
import { Visitor } from "./alice";
import { DancingRabbit, Jay, Stroller } from "./people";
import type { Play } from "./trade";
import { RUN } from "./run";
import { DoorSigns, JAY_LINES, MiniMap, PlayBar, Say, TickCard, agentLine, pinOn } from "./hud";
import { useTalk, type Talk } from "./talk";
import Inside from "./Inside";
import { ROOMS, seatOf, type Facts } from "./rooms";
import { MOVES, SPEED, entry, pose, pushed, stride, turnAround, wrap, type Walker } from "./walk";
import { aim, onWheel } from "./zoom";

// J-Town 의 3D 화면 (jay, 2026-12-21). 방문자는 앨리스, 안내는 토끼가 한다. 그림체는 art.tsx, 건물은 Buildings.tsx, 사람은 people.tsx, 건물 안은 Inside.tsx 와
// rooms.tsx, 가격판과 결제 에이전트는 trade.tsx(베렉스 홀 안), 화면 위의 대화 상자와 막대는 hud.tsx.
//
// 예전 3D 거리처럼 거리에 서서 노는 게임으로 보인다 (jay, 2026-12-21: "shown like game which is our previous version", "not map"):
// - 카메라는 앨리스 뒤 길 높이에 있고, 다른 거리로 꺾으면 따라 돈다. 끌면 둘러본다. 갈림길에는 표지판이, 오른쪽 위에는 작은 지도가 있다
//   (jay, 같은 날 나중에: "add mini map on the top right corner").
// - 걷기: 방향키 · WASD(walk.ts). 앞은 언제나 카메라가 보는 쪽이다. 땅이나 건물을 눌러도 걸어간다. 문을 누르면 걸어가서 문을 열고
//   안으로 들어간다 (jay: "when click the gate of a store, the rabbit can go to there and open the gate").
// - 문 앞에 서면 카메라가 그 건물을 마주 보고, 둘 중 하나를 고른다 (jay: "two options: enter the store or enter the real site"): Enter 는
//   건물 안으로, O 는 진짜 화면으로. 이름과 설명은 문 위에, 두 단추는 문 양옆에 놓인다. 안에서는 Esc 나 문 앞 깔개로 나온다. Jay 나 안내원 앞에서는 스페이스로 다음 말을 듣는다.
// - 주소에 자리를 적어 둔다(?at=<건물> 은 문 앞, ?in=<건물> 은 안). 진짜 화면을 보고 뒤로 가기를 하면 있던 자리로 돌아온다.
// - 밝은 테마는 낮, 어두운 테마는 밤이다.

/** Where the camera looks. `yaw` is now, `to` is where it is turning; 0 looks north. `front` means it stands in front of a building. */
type View = { yaw: number; to: number; lift: number; front: boolean; zoom: number };
const Q = Math.PI / 2;
const quarter = (a: number) => Math.round(a / Q) * Q;

/* ── ground, crossroads, trees and the view beyond the town ──────────────── */

type Item = { at: V3; s: V3 };
// 뭉게뭉게 나무 · 뾰족 나무 · 꽃 덤불
const ROUND: [number, number, number][] = [
  [-8.6, 24.8, 1], [8.7, 25, 0.95], [-9, 0.2, 0.85], [-15.5, -44, 1.1], [7.2, -51.5, 1.1], [-7.4, -52, 1.15],
  [-22, 0.6, 0.8], [33, -0.5, 1], [20.8, -37, 0.9], [-30.8, -37, 1], [-15.6, -36.5, 0.9], [47, -2, 1], [-35, -1, 1], [-46, -37, 1],
  [-17, 30, 1.2], [17, 30, 1.2], [-18, 41, 1.1], [18, 40, 1.2], [-24, 25, 1.1], [26, 26, 1.1], [35, 25, 1.1], [27.6, -11.5, 1], [38, -11.5, 1.1], [-29.6, -11, 1], [-40, -11.5, 1.1],
  [-9, 51, 1.2], [7, 53, 1.1], [-27, 50, 1.2], [26, 51, 1.2],
];
const PINES: [number, number, number][] = [
  [-14, 26, 1], [14.5, 25.5, 1.1], [-16, 55, 1.3], [0, 57, 1.3], [15, 57, 1.2], [36, 46, 1.3], [-36, 45, 1.3], [-19, 27, 1.1], [21, 27, 1.1], [41, 27, 1.2], [-38, 25, 1.2],
  [-14, -52, 1.3], [-10.5, -56.5, 1.1], [10.5, -56, 1.2], [14.5, -52, 1.3], [-14, -61, 1.4], [14, -61, 1.4], [-20, -57, 1.3], [20, -56, 1.3], [-9, -66, 1.3], [9, -66, 1.3], [28, -52, 1.2], [-29, -53, 1.2], [42, -51, 1.3], [-42, -50, 1.3], [-22, 34, 1.2], [23, 35, 1.2],
];
const BUSHES: [number, number][] = [[-7.6, 23], [7.8, 26.6], [-7.4, 26.8], [7.4, -1.4], [-7.4, -22.2], [-6.1, -38.6], [6.2, -38.6], [-6.3, -49.6], [6.1, -49.4], [32, 2], [-22.4, 2.2], [20.8, -33.4], [-31, -33.6], [-13.4, 32], [13.4, 32], [-13.4, 40], [13.4, 40]];
const crown: Item[] = ROUND.flatMap(([x, z, k]) => ([[0, 3.1, 0, 1.45], [-0.95, 2.4, 0.25, 1.1], [0.95, 2.5, 0.2, 1.15], [0.1, 4.2, -0.1, 1]] as const).map(([a, y, b, r]) => ({ at: [x + a * k, y * k, z + b * k] as V3, s: [r * k, r * k, r * k] as V3 })));
const pine: Item[] = PINES.flatMap(([x, z, k]) => ([[1.9, 1.75, 2.2], [3.2, 1.4, 2], [4.4, 1, 1.8]] as const).map(([y, r, h]) => ({ at: [x, y * k, z] as V3, s: [r * k, h * k, r * k] as V3 })));
const trunks: Item[] = [...ROUND, ...PINES].map(([x, z, k]) => ({ at: [x, 0.75 * k, z], s: [0.28 * k, 1.5 * k, 0.28 * k] }));
const bush: Item[] = BUSHES.flatMap(([x, z]) => [{ at: [x, 0.55, z], s: [0.85, 0.75, 0.8] }, { at: [x + 0.75, 0.4, z + 0.15], s: [0.6, 0.5, 0.55] }] as Item[]);
const berries: Item[] = BUSHES.flatMap(([x, z]) => ([[-0.35, 0.8, 0.68], [0.25, 0.55, 0.78], [0.05, 1.12, 0.52], [0.9, 0.5, 0.62]] as const).map(([a, y, b]) => ({ at: [x + a, y, z + b] as V3, s: [0.12, 0.12, 0.12] as V3 })));
const HILLS: Item[] = [[-92, -118, 52, 20], [-40, -122, 46, 15], [44, -124, 50, 16], [98, -116, 54, 21], [-118, -50, 34, 17], [120, -48, 34, 17], [-116, 20, 32, 14], [118, 22, 32, 14], [-70, 104, 52, 18], [6, 112, 62, 21], [84, 102, 50, 17]].map(([x, z, r, h]) => ({ at: [x, -1, z], s: [r, h, r * 0.45] }));
const SNOW: Item[] = [[-66, -150, 34, 27], [-22, -158, 24, 18], [74, -150, 38, 28], [128, -140, 34, 25], [-128, -138, 36, 25]].map(([x, z, r, h]) => ({ at: [x, -1, z], s: [r, h, 12] }));
// 울타리: 집과 집 사이 — [x0, z0, x1, z1]
const FENCES: [number, number, number, number][] = [[-5.3, -39.6, -5.3, -33.4], [5.3, -39.6, 5.3, -33.4], [-5.3, -58, -5.3, -48.4], [5.3, -58, 5.3, -48.4], [-23.6, 3.2, -19.8, 3.2], [31.6, 3.2, 34.6, 3.2], [-33.6, -33.2, -28, -33.2], [20.4, -33.2, 25.4, -33.2], [23.8, 14.4, 27.2, 14.4], [34.8, 14.4, 38.2, 14.4], [-26, 14.4, -22, 14.4], [-33.4, 14.4, -36, 14.4], [25.8, -21.8, 29.2, -21.8], [36.8, -21.8, 39.4, -21.8], [-31.6, -21.8, -27.8, -21.8], [-41.4, -21.8, -38.8, -21.8]];
const LAMPS: [number, number][] = [[-4.7, 13], [4.7, 13], [-4.7, 3], [4.7, 3], [-4.7, -23], [4.7, -23], [-4.7, -33], [4.7, -33], [-4.7, -50], [4.7, -50], [22, 12.7], [34, 12.7], [46, 12.7], [-24, 12.7], [-32, 12.7], [18, -23.4], [32, -23.4], [46, -23.4], [-18, -23.4], [-32, -23.4], [-46, -23.4]];
const lampPosts: Item[] = LAMPS.map(([x, z]) => ({ at: [x, 1.7, z], s: [0.09, 3.4, 0.09] }));
const CROSSINGS = [8, -28]; // 사거리 두 곳의 z
const zebra: Item[] = CROSSINGS.flatMap((z) => [-1, 1].flatMap((k) => Array.from({ length: 6 }, (_, i) => i).flatMap((i) => [
  { at: [-3.35 + i * 1.34, 0.05, z + k * 5.1], s: [0.72, 0.02, 1.7] }, { at: [k * 5.1, 0.05, z - 3.35 + i * 1.34], s: [1.7, 0.02, 0.72] },
] as Item[])));
// 서비스가 없는 집들: 거리의 끝과, 갈라지는 거리의 남쪽
const COTTAGES: { at: V3; turn: number; look: [string, string, string, string] }[] = [
  { at: [52, 0, 8], turn: -Math.PI / 2, look: ["#fff29a", "#f08a3a", "#5b9fe3", "#8fc6f5"] }, { at: [-38, 0, 8], turn: Math.PI / 2, look: ["#fdf0da", "#ee5a72", "#3fae93", "#8fd98a"] },
  { at: [52, 0, -28], turn: -Math.PI / 2, look: ["#fdf0da", "#ef5148", "#a99be3", "#f3a6cc"] }, { at: [-52, 0, -28], turn: Math.PI / 2, look: ["#ffdfae", "#f07059", "#5b9fe3", "#f8d648"] },
  { at: [20, 0, 17.4], turn: Math.PI, look: ["#d3e6ff", "#5b8fe8", "#ef6a5a", "#8fc6f5"] }, { at: [31, 0, 17.4], turn: Math.PI, look: ["#f9d5d8", "#ee5a72", "#5b9fe3", "#f3a6cc"] }, { at: [42, 0, 17.4], turn: Math.PI, look: ["#d2f3e0", "#6fcb84", "#a99be3", "#f8d648"] },
  { at: [-18.4, 0, 17.4], turn: Math.PI, look: ["#fff29a", "#f0633f", "#3fae93", "#8fd98a"] }, { at: [-29.6, 0, 17.4], turn: Math.PI, look: ["#e4e0ec", "#a99be3", "#e8506e", "#f3a6cc"] },
  { at: [22, 0, -18.8], turn: Math.PI, look: ["#fdf0da", "#f08a3a", "#5b9fe3", "#f8d648"] }, { at: [33, 0, -18.8], turn: Math.PI, look: ["#f9d5d8", "#e8506e", "#8f7fdc", "#a99be3"] }, { at: [43.4, 0, -18.8], turn: Math.PI, look: ["#fff29a", "#ef5148", "#3fae93", "#8fc6f5"] },
  { at: [-24, 0, -18.8], turn: Math.PI, look: ["#ffdfae", "#ee5a72", "#5b9fe3", "#f07059"] }, { at: [-35, 0, -18.8], turn: Math.PI, look: ["#d3e6ff", "#f07059", "#a99be3", "#8fd98a"] }, { at: [-45, 0, -18.8], turn: Math.PI, look: ["#d2f3e0", "#f08a3a", "#e8506e", "#f8d648"] },
];

function Ground({ night, onPick }: { night: boolean; onPick: (x: number, z: number) => void }) {
  // 길은 건물 벽까지 1m 넓게 깐다. 타일 줄은 거리끼리 이어진다.
  const roads = useMemo(() => STREETS.map(({ key, rect: [x0, z0, x1, z1] }, i) => {
    const side = key !== "plaza" && key !== "verex", a = side ? x0 : x0 - 1, b = side ? x1 : x1 + 1, c = z0 - 1, d = z1 + 1;
    return { key, mat: pavement(a, c, b - a, d - c), at: [(a + b) / 2, 0.02 + i * 0.002, (c + d) / 2] as V3, s: [b - a, d - c, 1] as V3 };
  }), []);
  useEffect(() => () => roads.forEach((r) => { r.mat.map?.dispose(); r.mat.dispose(); }), [roads]);
  const land = useMemo(() => new THREE.MeshLambertMaterial({ color: "#a5dd78" }), []);
  return (
    <group>
      <mesh geometry={BOX} material={land} position={[0, -0.5, 0]} scale={[300, 1, 250]} receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) onPick(e.point.x, e.point.z); }} />
      {roads.map((r) => <mesh key={r.key} geometry={PLANE} material={r.mat} position={r.at} rotation={[-Math.PI / 2, 0, 0]} scale={r.s} receiveShadow />)}
      <Many g={BOX} c="#ffffff" items={zebra} line={0} />
      <Many g={TUBE} c="#c77a52" items={trunks} />
      <Many g={BALL} c="#6fcb84" items={crown} />
      <Many g={CONE} c="#8ed66f" items={pine} />
      <Many g={BALL} c="#58b877" items={bush} line={0.06} />
      <Many g={BALL} c="#f0544f" items={berries} line={0.025} />
      <Many g={TUBE} c="#8b7fc9" items={lampPosts} line={0.04} />
      {LAMPS.map(([x, z]) => (
        <group key={`${x} ${z}`} position={[x, 0, z]}>
          <Part g={BALL} mat={lit(night ? "#ffe9a0" : "#fffbe6")} at={[0, 3.6, 0]} s={[0.34, 0.34, 0.34]} line={0.05} cast={false} />
          {night && <mesh geometry={DISC} position={[0, 0.07, 0]} scale={[2.8, 1, 2.8]}><meshBasicMaterial color="#ffd97a" transparent opacity={0.22} depthWrite={false} /></mesh>}
        </group>
      ))}
      {FENCES.map(([x0, z0, x1, z1]) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        return <Decal key={`${x0} ${z0}`} k="fence" c="#fff" night={night} at={[(x0 + x1) / 2, 0.55, (z0 + z1) / 2]} r={[0, x0 === x1 ? Math.PI / 2 : 0, 0]} w={len} h={1.1} repeat={Math.max(1, Math.round(len / 2.2))} />;
      })}
      {COTTAGES.map(({ at, turn, look: [wall, roof, trim, awning] }) => {
        const side = Math.abs(Math.sin(turn)) > 0.5; // 옆으로 돌린 집은 너비와 깊이가 바뀐다
        return <group key={at.join()} position={at} userData={{ solid: true, w: side ? 6 : 7.4, d: side ? 7.4 : 6 }}><group rotation={[0, turn, 0]}><House W={7.4} D={6} H={6.5} look={{ wall, roof, trim, awning, night }} /></group></group>;
      })}
      {/* 동네 너머: 바다, 모래 언덕, 언덕, 눈 덮인 산 */}
      <mesh geometry={BOX} material={m("#a6d3fa")} position={[0, -1.2, -300]} scale={[1200, 1, 360]} />
      <Part g={BALL} c="#f7cd92" at={[4, -1, -122]} s={[30, 6, 12]} line={0.3} cast={false} />
      <Many g={BALL} c="#ffffff" items={SNOW} line={0.35} />
      <Many g={BALL} c="#a5dd78" items={HILLS} line={0.3} />
    </group>
  );
}

/** The arch between the square and Verex Street, and a sign for each street at its crossroads. The arrows are right for the way you face. */
function Signs({ lang, facing, street }: { lang: Lang; facing: number; street: StreetKey }) {
  const name = (k: StreetKey) => { const s = STREETS.find((x) => x.key === k)!; return pick(lang, s.name.ko, s.name.en); };
  // facing: 0 북 · 1 서 · 2 남 · 3 동
  const sign = (k: StreetKey, x: number, z: number) => {
    const arrow = "→↓←↑"[(facing + (x > 0 ? 0 : 2)) % 4], left = arrow === "←";
    return <Pill key={k} text={left ? `← ${name(k)}` : `${name(k)} ${arrow}`} at={[x, 4.7, z]} h={0.78} bg="#c9f0d2" />;
  };
  const cross = CROSSINGS.find((z) => STREETS.some((s) => s.key === street && s.axisZ === z));
  return (
    <group>
      {[-4.9, 4.9].map((x) => (
        <group key={x} position={[x, 0, ARCH[1]]}>
          {Array.from({ length: 8 }, (_, i) => <Part key={i} g={TUBE} c={i % 2 ? "#ffffff" : "#ee5a72"} at={[0, 0.55 + i * 1.1, 0]} s={[0.45, 1.1, 0.45]} line={0.05} />)}
          <Part g={BALL} c="#ffd84d" at={[0, 9, 0]} s={[0.6, 0.6, 0.6]} />
        </group>
      ))}
      <Part c="#a99be3" at={[0, 8.6, ARCH[1]]} s={[9.2, 0.7, 0.5]} />
      <Pill text={`🐇 ${pick(lang, "제이타운에 어서 오세요", "Welcome to J-Town")}`} at={[0, 10.35, ARCH[1]]} h={1.5} bg="#fff29a" />
      {sign("exchange", 4.7, 3)}{sign("agents", -4.7, 3)}{sign("wallet", 4.7, -33)}{sign("defi", -4.7, -33)}
      {/* 표지판은 사거리 북쪽 모퉁이에 — 남쪽 모퉁이는 상점과 도서관 지붕에 가린다. 갈라진 거리에서 돌아올 때 보이는 큰길 이름 */}
      {cross !== undefined && <Pill text={name("verex")} at={[0, 5.6, cross]} h={0.9} bg="#c9f0d2" />}
    </group>
  );
}

/* ── the frame loop: walking, the camera, what's nearby ───────────────────── */

// 높이 · 거리 · 내려다보는 각도(도). 길에서는 눈높이 가까이에서 길 끝을 보고, 건물 앞에서는 조금 물러나 건물을 본다
const EYE = { street: { y: 4.7, back: 11.5, tilt: 5 }, front: { y: 8, back: 16.5, tilt: 14 } };

/** Where a building's door is on screen, for the words over it and the buttons beside it. */
const spare = new THREE.Vector3();
function onDoorSigns(el: HTMLElement, p: Place, camera: THREE.Camera, size: { width: number; height: number }) {
  const d = frontOf(p), a = TURN[p.face], cos = Math.cos(a), sin = Math.sin(a);
  const spot = (x: number, y: number, z: number) => { spare.set(p.at[0] + x * cos + z * sin, y, p.at[1] - x * sin + z * cos).project(camera); return [((spare.x + 1) / 2) * size.width, ((1 - spare.y) / 2) * size.height]; };
  camera.updateMatrixWorld();
  const [x, y] = spot(0, d.up, d.out), one = spot(1, d.up, d.out)[0] - x, left = spot(-d.w / 2 - 0.2, 0, d.z)[0], [right] = spot(d.w / 2 + 0.2, 0, d.z), [, by] = spot(0, Math.min(d.y, 1.6), d.z);
  const room = Math.min(size.width / 2 - 24, 128); // 좁은 화면에서 넓은 문이면 단추가 문 위로 조금 들어온다
  const at = { "--x": x, "--y": y, "--w": Math.min(size.width - 20, Math.max(300, (Math.min(frame(p).W, 10) - 0.6) * one)), "--x0": Math.max(left, room), "--x1": Math.min(right, size.width - room), "--by": by };
  for (const [k, v] of Object.entries(at)) el.style.setProperty(k, `${v.toFixed(1)}px`);
  el.style.setProperty("--k", Math.min(1.6, Math.max(0.95, one / 47)).toFixed(3));
}

function World({ walker, view, stage, signs, me, calm, onFaced, onNear, onWho, onStreet, onTurn, onReady, onMove, onDoor }: {
  walker: MutableRefObject<Walker>; view: MutableRefObject<View>; stage: MutableRefObject<HTMLDivElement | null>; signs: RefObject<HTMLDivElement>; me: RefObject<HTMLDivElement>; calm: boolean;
  onFaced: (on: boolean) => void; onNear: (k: string) => void; onWho: (k: "" | "jay") => void; onStreet: (k: StreetKey) => void; onTurn: (q: number) => void; onReady: () => void; onMove: () => void; onDoor: (k: string) => void;
}) {
  const { camera, size, scene } = useThree();
  const cam = useRef({ x: walker.current.x, z: walker.current.z, y: 4.7, back: 11.5, tilt: 5, zoom: 0, frame: 0, turning: 0, sx: walker.current.x, sz: walker.current.z, idle: 0, met: false, way: undefined as number | undefined });
  const solids = useRef<THREE.Object3D[]>([]);
  const body = useRef<THREE.Group>(null);
  const seen = useRef({ near: "?", who: "?", street: "", turn: -1, faced: false, frames: 0 });
  useFrame((_, raw) => {
    const w = walker.current, v = view.current, c = cam.current, dt = Math.min(raw, 0.1);
    let moved = false;
    // 앞은 카메라가 보는 쪽. 누르고 있는 동안에는 카메라가 돌아도 걷던 방향을 지킨다
    // 걷다가 문 앞에 멈춰 카메라가 스스로 돌았으면, ▲ 는 가던 길을 계속 간다
    if (w.fresh && w.keys.size) { c.frame = c.way !== undefined && (w.keys.has("ArrowUp") || w.keys.has("KeyW")) ? c.way : v.to; c.turning = 0; w.fresh = false; }
    const go = w.busy ? null : pushed(w, c.frame);
    if (go) {
      w.path = []; w.face = w.into = undefined;
      moved = stride(w, go, dt, walkable);
      // 옆길로 접어들면 카메라가 등 뒤로 돌아온다. 잠깐 옆걸음은 그대로 두고, 되돌아 걸을 때는 조금 더 기다린다
      const behind = w.heading + Math.PI, along = quarter(behind), off = Math.abs(wrap(behind - along)), turn = Math.abs(wrap(along - v.to));
      if (moved && off < 0.5 && turn > 0.05) { c.turning += dt; if (c.turning > (turn > 2.5 ? 1 : 0.3)) { v.to = along; v.front = false; } } else c.turning = 0;
      if (moved && v.front && off < 0.5 && turn < 0.05) v.front = false;
    } else if (w.path.length) {
      const [px, pz] = w.path[0];
      if (!w.busy && Math.hypot(px - w.x, pz - w.z) > 5) { v.to = quarter(Math.atan2(px - w.x, pz - w.z) + Math.PI); v.front = false; }
      let left = SPEED * dt;
      while (left > 0 && w.path.length) {
        const [tx, tz] = w.path[0], d = Math.hypot(tx - w.x, tz - w.z);
        if (d > 0.01) w.heading = Math.atan2(tx - w.x, tz - w.z);
        if (d <= left) { w.x = tx; w.z = tz; left -= d; w.path.shift(); }
        else { w.x += ((tx - w.x) / d) * left; w.z += ((tz - w.z) / d) * left; left = 0; }
      }
      moved = true;
      if (!w.path.length && w.face !== undefined) { v.to = w.face; v.front = true; w.heading = w.face + Math.PI; w.face = undefined; }
      if (!w.path.length && w.into) { const k = w.into; w.into = undefined; onDoor(k); }
    }
    if (moved) { [w.x, w.z] = around(w.x, w.z); w.step += dt; onMove(); }

    // 문 앞에 멈춰 서면 그 건물을 마주 본다. 문 위의 설명과 양옆의 단추는 마주 볼 때만 읽힌다
    const at = seen.current, near = w.busy ? at.near : nearest(w.x, w.z)?.key ?? "", door = placeOf(near);
    c.idle = moved || w.busy || w.keys.size ? 0 : c.idle + dt;
    if (moved) c.met = false;
    if (door && !v.front && !c.met && c.idle > 0.45) { c.met = true; c.way = quarter(v.to); v.to = TURN[door.face]; v.front = true; w.heading = v.to + Math.PI; }
    if (!v.front) c.way = undefined;

    if (body.current) pose(body.current, w, moved, calm, dt);

    const st = streetAt(w.x, w.z), first = seen.current.frames === 0, snap = calm || first, eye = v.front ? EYE.front : EYE.street;
    const ease = snap ? 1 : 1 - Math.exp(-dt * 3), k = snap ? 1 : 1 - Math.exp(-dt * 8);
    v.yaw += wrap(v.to - v.yaw) * (snap ? 1 : 1 - Math.exp(-dt * 4));
    c.y += (eye.y + v.lift * 13 - c.y) * ease; c.back += (eye.back - c.back) * ease; c.tilt += (eye.tilt + v.lift * 38 - c.tilt) * ease;
    const [ax, az] = v.front && door && !w.busy ? toStreet(...doorOf(door)) : [w.x, w.z]; // 건물 앞에서는 문이 화면 가운데에 온다
    c.x += (ax - c.x) * k; c.z += (az - c.z) * k;
    c.zoom += (v.zoom - c.zoom) * k;
    aim(camera, c, v.yaw, c.zoom, w);
    const { x: cx, z: cz } = camera.position;
    const lens = camera as THREE.PerspectiveCamera, fov = size.width / size.height < 0.9 ? 64 : 52;
    if (lens.fov !== fov) { lens.fov = fov; lens.updateProjectionMatrix(); }
    // 카메라와 방문자 사이에 끼는 집은 잠시 숨긴다
    if (first) scene.traverse((o) => { if (o.userData.solid) solids.current.push(o); });
    const room = v.front ? 7 : 1.3; // 건물 앞에서는 화면 가장자리로 들어오는 집까지
    if (!w.busy) { c.sx = ax; c.sz = az; } // 문 안으로 들어서는 동안에는 문 앞에 서 있는 것으로 친다 — 들어가는 건물까지 숨지 않게
    for (const o of solids.current) {
      const beside = room > 2 && Math.hypot(o.position.x - c.sx, o.position.z - c.sz) < Math.hypot(o.position.x - cx, o.position.z - cz); // 방문자 쪽에 있는 집은 남긴다
      o.visible = !crosses(c.sx, c.sz, cx, cz, o.position.x, o.position.z, o.userData.w / 2 + (beside ? 1.3 : room), o.userData.d / 2 + 1.3);
    }

    const faced = !!door && v.front && !w.busy && c.zoom < 0.2 && Math.abs(wrap(TURN[door.face] - v.yaw)) < 0.3;
    if (faced && signs.current) onDoorSigns(signs.current, door, camera, size);
    if (faced !== at.faced) { at.faced = faced; onFaced(faced); }
    if (me.current) pinOn(me.current, w.x, w.z, w.heading);
    const q = ((Math.round(v.to / Q) % 4) + 4) % 4;
    const who = Math.hypot(w.x - JAY[0], w.z - JAY[1]) < 9 ? "jay" : "";
    if (near !== at.near) { at.near = near; onNear(near); }
    if (who !== at.who) { at.who = who; onWho(who); }
    if (!w.busy && st !== at.street) { at.street = st; onStreet(st); }
    if (q !== at.turn) { at.turn = q; onTurn(q); }
    if ((moved || first) && stage.current) stage.current.dataset.at = `${w.x.toFixed(2)},${w.z.toFixed(2)}`;
    if (++at.frames === 3) onReady();
  });
  return <Visitor body={body} calm={calm} onTurn={() => turnAround(walker.current, view.current.yaw)} />;
}

/** Does the line from the visitor to the camera pass over this footprint? */
function crosses(x0: number, z0: number, x1: number, z1: number, x: number, z: number, hw: number, hd: number) {
  let a = 0, b = 1;
  for (const [p, d, lo, hi] of [[x0, x1 - x0, x - hw, x + hw], [z0, z1 - z0, z - hd, z + hd]]) {
    if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
    const t0 = (lo - p) / d, t1 = (hi - p) / d;
    a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
  }
  return a <= b;
}

/* ── the page's window onto the town ──────────────────────────────────────── */

function useNight() {
  const [night, set] = useState(() => document.documentElement.dataset.theme === "dark");
  useEffect(() => {
    const see = () => set(document.documentElement.dataset.theme === "dark");
    const o = new MutationObserver(see);
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => o.disconnect();
  }, []);
  return night;
}

/** Where a visit starts: the square, a building's door (`into` false) or just inside it. The Settlement Gate and the rest all have a room. */
function spotOf(key: string | null, into: boolean): { inside: Place | null; walker: { x: number; z: number; heading: number }; view: View } {
  const p = placeOf(key);
  if (p && into && ROOMS[p.key]) { const [x, z] = entry(ROOMS[p.key].size); return { inside: p, walker: { x, z, heading: Math.PI }, view: { yaw: 0, to: 0, lift: 0, front: false, zoom: 0 } }; }
  const [x, z] = p ? toStreet(...doorOf(p)) : START, yaw = p ? TURN[p.face] : 0;
  return { inside: null, walker: { x, z, heading: into ? yaw : yaw + Math.PI }, view: { yaw, to: yaw, lift: 0, front: !!p, zoom: 0 } };
}

const PAD: [string, string, string, string][] = [["ArrowUp", "▲", "앞으로", "Forward"], ["ArrowLeft", "◀", "왼쪽", "Left"], ["ArrowDown", "▼", "뒤로", "Back"], ["ArrowRight", "▶", "오른쪽", "Right"]];

export default function TownScene({ lang, facts }: { lang: Lang; facts: Facts }) {
  const router = useRouter(), query = useSearchParams();
  const night = useNight();
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);
  const [begin] = useState(() => spotOf(query.get("in") ?? query.get("at"), !!query.get("in")));
  const walker = useRef<Walker>({ ...begin.walker, path: [], keys: new Set(), fresh: true, step: 0 });
  const view = useRef<View>({ ...begin.view });
  const trader = useRef({ x: 0, z: 0 });
  const [inside, setInside] = useState<Place | null>(begin.inside);
  const [fade, setFade] = useState(false);
  const [open, setOpen] = useState(""); // 문이 열려 있는 건물
  const [spot, setSpot] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const signs = useRef<HTMLDivElement>(null), me = useRef<HTMLDivElement>(null); // 문 위와 양옆의 글, 지도 위의 나
  const [near, setNear] = useState("");
  const [faced, setFaced] = useState(false); // 카메라가 그 문을 마주 보고 있는지
  const [who, setWho] = useState<"" | "jay">("");
  const [street, setStreet] = useState<StreetKey>("plaza");
  const [facing, setFacing] = useState(0);
  const [ready, setReady] = useState(false);
  const [moved, setMoved] = useState(false);
  const [line, setLine] = useState(0);
  const [play, setPlay] = useState<Play>({ tick: 0, there: false, playing: !calm, speed: 1 });
  const [card, setCard] = useState(() => matchMedia("(min-width: 1000px)").matches);
  const { talk, now, next: nextTurn } = useTalk(lang);

  const room = inside ? ROOMS[inside.key] : null;
  const place = inside ? null : placeOf(near) ?? null; // 지금 서 있는 문
  const exhibit = room?.spots.find((s) => s.key === spot);
  const lines = inside ? (spot === "host" ? room!.host.lines.length : 0) : who === "jay" && !place ? JAY_LINES.length : 0;
  const siteOf = useCallback((href: string) => (href.startsWith("docs:") ? facts.docs[Number(href.slice(5))].href : href), [facts]);

  /** Through a door: into a building, or back out to the street in front of it. */
  const pass = useRef(false), soon = useRef(false), timers = useRef<number[]>([]);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);
  const calls = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []); // 예약해 둔 일을 모두 거둔다
  useEffect(() => calls, [calls]);
  const swap = useCallback((p: Place, into: boolean) => {
    const s = spotOf(p.key, into);
    if (into) soon.current = false;
    Object.assign(walker.current, s.walker, { path: [], face: undefined, into: undefined, busy: false, fresh: true }); view.current = { ...s.view };
    setInside(into ? p : null); setNear(""); setFaced(false); setSpot(""); setWho(""); setLine(0); setReady(false); setOpen(into ? "" : p.key);
    window.history.replaceState(null, "", `/live/town?${into ? "in" : "at"}=${p.key}`);
  }, []);
  const leave = useCallback((p: Place) => {
    if (pass.current) { soon.current = true; return; } // 방이 나타나는 동안 누른 것은 다 나타난 뒤에 듣는다
    pass.current = true;
    if (calm) swap(p, false); else { setFade(true); later(() => swap(p, false), 230); }
  }, [calm, later, swap]);
  /** At the door: it opens, Alice walks in, and the room fades in. */
  const onDoor = useCallback((key: string) => {
    const p = placeOf(key)!, w = walker.current;
    if (pass.current) return;
    pass.current = true; calls();
    if (calm) { swap(p, true); return; }
    w.busy = true; setOpen(key);
    later(() => { w.path = [sill(p)]; }, 330); later(() => setFade(true), 520); later(() => swap(p, true), 760);
  }, [calm, calls, later, swap]);
  const onReady = useCallback(() => { // 나온 뒤에 문이 닫힌다
    pass.current = false; setFade(false); setReady(true); later(() => setOpen(""), 500);
    if (soon.current) { soon.current = false; if (inside) leave(inside); }
  }, [later, inside, leave]);
  /** Open a real page. The address remembers this spot first, so Back returns to it. */
  const remember = useCallback((p: Place, into: boolean) => {
    calls(); pass.current = false; walker.current.busy = false; setFade(false); setOpen("");
    window.history.replaceState(null, "", `/live/town?${into ? "in" : "at"}=${p.key}`);
  }, [calls]);

  const walkTo = useCallback((x: number, z: number, face?: number, into?: string) => {
    if (pass.current) return;
    const w = walker.current, to = toStreet(x, z);
    w.path = route([w.x, w.z], to); w.face = face; w.into = into;
  }, []);
  const enter = useCallback((p: Place) => walkTo(...doorOf(p), TURN[p.face], p.key), [walkTo]);
  const onOver = useCallback((gate: string) => { if (stage.current) stage.current.dataset.gate = gate; }, []);
  const onGround = useCallback((x: number, z: number) => walkTo(x, z), [walkTo]);
  const onBuilding = useCallback((p: Place) => walkTo(...doorOf(p), TURN[p.face]), [walkTo]);
  const onSquare = useCallback(() => walkTo(...START), [walkTo]);
  const onMove = useCallback(() => setMoved(true), []);
  const onSpot = useCallback((k: string) => { setSpot(k); setLine(0); }, []);
  const onThere = useCallback(() => setPlay((p) => ({ ...p, there: true })), []);
  const onNext = useCallback(() => setPlay((p) => ({ ...p, tick: (p.tick + 1) % RUN.length, there: false })), []);

  useEffect(() => { stage.current?.focus({ preventScroll: true }); return () => { document.body.style.cursor = ""; }; }, []);
  useEffect(() => { setNightInk(night); }, [night]);
  useEffect(() => onWheel(stage.current!, view), []);

  // Jay 와 안내원은 가까이 있는 동안 한 마디씩 이어서 말한다. 직접 넘기면 거기서부터 다시 센다. 안내원은 다 말하면 멈춘다
  const nextLine = useCallback(() => setLine((l) => (l + 1) % Math.max(lines, 1)), [lines]);
  useEffect(() => {
    if (!lines || (inside && line === lines - 1)) return;
    const id = setTimeout(nextLine, 6500);
    return () => clearTimeout(id);
  }, [lines, line, inside, nextLine]);
  const skip = lines ? nextLine : spot === "table" ? nextTurn : null; // 스페이스가 하는 일

  const press = (code: string, on: boolean) => { const w = walker.current; if (on) w.keys.add(code); else w.keys.delete(code); w.fresh = true; };
  const down = (e: KeyboardEvent) => {
    if (MOVES[e.code] && !(e.target instanceof HTMLInputElement) && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.repeat) press(e.code, true); return; }
    if (e.target !== stage.current) return; // 단추에 초점이 있을 때는 단추가 받는다
    if (e.key === " ") { e.preventDefault(); if (!e.repeat) skip?.(); return; }
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const p = inside ?? place;
    if (e.key === "Enter" && place) { e.preventDefault(); enter(place); }
    else if (e.key === "Enter" && inside && exhibit?.href) { e.preventDefault(); remember(inside, true); router.push(siteOf(exhibit.href)); }
    else if (e.code === "KeyO" && p) { e.preventDefault(); remember(p, !!inside); router.push(p.href); }
    else if (e.key === "Escape" && inside) { e.preventDefault(); leave(inside); }
  };
  const up = (e: KeyboardEvent) => { if (MOVES[e.code]) press(e.code, false); };

  // 끌면 둘러본다. 손가락으로는 좌우만 — 위아래는 페이지를 넘긴다
  const look = (e: ReactPointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof HTMLCanvasElement)) return;
    let x = e.clientX, y = e.clientY;
    const id = e.pointerId, mouse = e.pointerType === "mouse", v = view.current;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      v.to = v.yaw = v.yaw - (m.clientX - x) * 0.005;
      if (mouse) v.lift = Math.min(1, Math.max(-0.12, v.lift + (m.clientY - y) * 0.003));
      x = m.clientX; y = m.clientY;
    };
    const end = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      for (const t of ["pointerup", "pointercancel"] as const) window.removeEventListener(t, end);
      window.removeEventListener("pointermove", move);
    };
    window.addEventListener("pointermove", move);
    for (const t of ["pointerup", "pointercancel"] as const) window.addEventListener(t, end);
  };
  // 마우스로 단추를 누른 뒤에도 방향키와 Enter 가 게임으로 돌아오게 한다 (e.detail 이 0 이면 키보드로 누른 것)
  const backToGame = (e: ReactMouseEvent) => { if (e.detail > 0) stage.current?.focus({ preventScroll: true }); };

  const streetName = STREETS.find((s) => s.key === street)!.name;
  const sky = inside ? (night ? "#171a2e" : "#efe6da") : night ? "#141b3c" : "#d3edfc";
  const trading = inside?.key === "verex"; // 거래 기록과 재생 막대는 가격판이 있는 베렉스 홀에서만
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const speaker = talk?.lines[now];
  /** The way to the real page, on every door and in every room. */
  const site = (p: Place, into: boolean) => <Link href={p.href} className="jt-go" data-kind="site" onClick={() => remember(p, into)}><span>{pick(lang, "실제 사이트 열기", "Open the real site")}{"\u00a0"}↗</span> <kbd>O</kbd></Link>;

  return (
    <div ref={stage} className="jt-stage" tabIndex={0} role="application" data-near={near} data-in={inside?.key ?? ""} data-spot={spot} data-open={open} data-ready={ready ? "1" : undefined} data-time={night ? "night" : "day"} data-facing={"nwse"[facing]}
      aria-label={pick(lang, "J-Town. 방향키로 걷습니다. 건물 앞에서 Enter 를 누르면 안으로 들어가고, O 를 누르면 실제 사이트가 열립니다. 안에서는 Esc 로 나옵니다. 아래에 건물 목록이 있습니다.", "J-Town. Walk with the arrow keys. At a building, press Enter to go inside or O to open the real site. Inside, Escape takes you back out. A list of the buildings follows.")}
      onKeyDown={down} onKeyUp={up} onPointerDown={look} onClick={backToGame} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) walker.current.keys.clear(); }}>
      <Canvas shadows flat dpr={[1, 2]} camera={{ fov: 52, near: 0.5, far: 520, position: [begin.walker.x, 4.7, begin.walker.z + 11.5] }}
        fallback={<p className="jt-nogl">{pick(lang, "이 브라우저에서는 3D를 그릴 수 없습니다. 아래 건물 목록으로 들어가 주세요.", "This browser can't draw 3D. Use the list of buildings below.")}</p>}>
        <color attach="background" args={[sky]} />
        <fog attach="fog" args={[sky, 150, 520]} />
        <ambientLight color={night ? "#8d9ff0" : "#ffffff"} intensity={night ? 1.05 : 2.35} />
        <directionalLight position={[-38, 62, 34]} intensity={night ? 0.4 : 0.9} color={night ? "#b6c8ff" : "#fffaf0"} castShadow
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-camera-left={-75} shadow-camera-right={75} shadow-camera-top={75} shadow-camera-bottom={-75} shadow-camera-near={5} shadow-camera-far={190} />
        {inside && room ? (
          <Inside place={inside} room={room} walker={walker} view={view} stage={stage} near={spot} onSpot={onSpot} onLeave={() => leave(inside)} onReady={onReady} onMove={onMove}
            ctx={{ lang, night, calm, facts, talk, now, play, trader, onThere, onNext }} />
        ) : (<>
          <Ground night={night} onPick={onGround} />
          <Signs lang={lang} facing={facing} street={street} />
          {PLACES.map((p) => <Building key={p.key} p={p} lang={lang} night={night} near={p.key === near} read={faced && p.key === near} open={p.key === open} calm={calm} onPick={onBuilding} onGate={enter} onOver={onOver} />)}
          <Jay at={[JAY[0], 0, JAY[1]]} turn={0.45} line={line} still={calm} chatter={`👋 ${pick(lang, "어서 오세요!", "Welcome to J-Town!")}`} />
          <DancingRabbit at={[RABBIT[0], 0, RABBIT[1]]} turn={-0.4} still={calm} />
          <Stroller from={[1.2, 22]} to={[1.2, -50]} color="#4da3ff" pace={2.6} still={calm} />
          <Stroller from={[-1.2, -46]} to={[-1.2, 20]} color="#f8b62d" pace={2.2} still={calm} />
          <Stroller from={[8, 9.8]} to={[45, 9.8]} color="#ef4444" pace={3} still={calm} />
          <Stroller from={[-10, -26]} to={[-45, -26]} color="#22c55e" pace={2} still={calm} />
          <Stroller from={[44, -28.6]} to={[8, -28.6]} color="#a855f7" pace={2.7} still={calm} />
          <World walker={walker} view={view} stage={stage} signs={signs} me={me} calm={calm} onFaced={setFaced} onNear={setNear} onWho={setWho} onStreet={setStreet} onTurn={setFacing} onReady={onReady} onMove={onMove} onDoor={onDoor} />
        </>)}
      </Canvas>

      <div className="jt-fade" data-on={fade || undefined} aria-hidden />

      {place && <DoorSigns at={signs} on={faced} place={place} lang={lang} enter={() => enter(place)} site={site(place, false)}>
        {place.key === "office" && talk && <Topic talk={talk} lang={lang} />}
      </DoorSigns>}

      <div className="jt-top">
        <span className="jt-where">{inside ? `${inside.icon} ${tx(inside.name)}` : `📍 ${tx(streetName)}`}</span>
        {inside && <div className="jt-doors">
          <button type="button" className="jt-go" data-kind="leave" onClick={() => leave(inside)}>🚪 {pick(lang, "나가기", "Leave")} <kbd>Esc</kbd></button>
          {site(inside, true)}
        </div>}
        {!moved && !inside && <span className="jt-hint">{touch
          ? pick(lang, "아래 단추로 걷고, 문을 누르면 들어가요", "Walk with the pad, or tap a door to go in")
          : pick(lang, "방향키나 WASD로 걷고, 문을 누르면 들어가요. 끌면 둘러보고, 휠을 굴리면 가까이 봐요", "Walk with the arrow keys or WASD, click a door to go in, drag to look around, scroll to zoom")}</span>}
      </div>

      {!inside && <MiniMap me={me} near={near} lang={lang} onPick={onBuilding} onSquare={onSquare} />}

      {trading && <div className="jt-side">
        <button type="button" className="jt-tick-btn" aria-expanded={card} onClick={() => setCard((c) => !c)}>ⓘ {pick(lang, "거래 기록", "Trades")}</button>
        {card && <TickCard play={play} lang={lang} />}
      </div>}

      <div className="jt-bottom">
        {place ? null : inside && spot === "host" ? (
          <Say who={`🐇 ${tx(inside.sign)} ${pick(lang, "안내원", "guide")}`} mood={line === 0 ? "👋" : undefined} text={tx(room!.host.lines[line] ?? room!.host.lines[0])} calm={calm} live onNext={nextLine} lang={lang} />
        ) : inside && spot === "table" && speaker ? (
          <Say who={`🗣️ ${speaker.who}`} color={seatOf(speaker.key).color} text={speaker.text} calm={calm} onNext={nextTurn} lang={lang}><Topic talk={talk!} lang={lang} /></Say>
        ) : exhibit ? (
          <Say who={tx(exhibit.who)} text={tx(exhibit.text)} calm={calm} live lang={lang}>
            {exhibit.href && <div className="jt-choice"><Link href={siteOf(exhibit.href)} className="jt-go" data-kind="in" onClick={() => remember(inside!, true)}>{tx(exhibit.go!)} <kbd>Enter ↵</kbd></Link></div>}
          </Say>
        ) : who === "jay" && !inside ? (
          <Say who="🧑 Jay" mood={JAY_LINES[line % JAY_LINES.length].mood} color="#f8a81c" text={tx(JAY_LINES[line % JAY_LINES.length].text)} calm={calm} onNext={nextLine} lang={lang} />
        ) : spot === "agent" ? (
          <Say who={`🤖 ${pick(lang, "결제 에이전트", "Payment agent")}`} color="#4da3ff" text={agentLine(play, lang)} calm={calm} lang={lang} />
        ) : null}
        {trading && <PlayBar play={play} set={setPlay} lang={lang} />}
      </div>

      {touch && <div className="jt-pad">{PAD.map(([code, face, ko, en]) => (
        <button key={code} type="button" data-code={code} aria-label={pick(lang, ko, en)} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(code, true); }}
          onPointerUp={() => press(code, false)} onPointerCancel={() => press(code, false)} onContextMenu={(e) => e.preventDefault()}>{face}</button>
      ))}</div>}
    </div>
  );
}

/** What the agents in the office are talking about. */
function Topic({ talk, lang }: { talk: Talk; lang: Lang }) {
  return (
    <div className="jt-talk">
      <b>{talk.no ? pick(lang, `주제 ${talk.no}번. `, `Topic ${talk.no}. `) : ""}{talk.title}</b>
      <span>{talk.live ? pick(lang, "에이전트 오피스의 최근 대화입니다.", "From Agent Office's latest topic.") : talk.quiet ? pick(lang, "최근 주제에서 아직 아무도 말하지 않아 예시 대화를 보여 줍니다.", "Nobody has spoken on the latest topic yet, so these are sample lines.") : pick(lang, "에이전트 오피스가 답하지 않아 예시 대화를 보여 줍니다.", "Agent Office isn't answering, so these are sample lines.")}</span>
    </div>
  );
}
