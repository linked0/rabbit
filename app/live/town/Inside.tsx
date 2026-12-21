"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick } from "@/lib/i18n";
import { PLANE, Part, Pill, UNSEEN } from "./art";
import { FURNITURE, boards, walls } from "./furnish";
import { Kit, Words } from "./kit";
import { spread } from "./pieces";
import { Visitor } from "./alice";
import { Rabbit } from "./people";
import type { Place } from "./places";
import type { Ctx, Room } from "./rooms";
import { onMat, pose, pushed, roomFree, stride, turnAround, type Walker } from "./walk";
import { aim } from "./zoom";

// 건물 안의 방 하나. 벽과 가구는 furnish.ts, 화면과 글은 rooms.tsx 에 있다. 인형의 집처럼 남쪽이 트여 있고, 카메라는 그 밖에서 방문자를 따라 조금씩만 움직인다. 앞은 언제나 안쪽 벽이다. 토끼가 안내원이다.
// 걷는 법은 거리와 같다. 문 앞의 깔개를 밟거나 Esc 를 누르면 나간다.

const LOOK = 0.55; // 끌어서 둘러볼 수 있는 각도(라디안) — 더 돌면 옆벽이 방을 가린다

const pale = (c: string) => `#${new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.35).getHexString()}`;

export default function Inside({ place, room, ctx, walker, view, stage, near, onSpot, onLeave, onReady, onMove }: {
  place: Place; room: Room; ctx: Ctx; walker: MutableRefObject<Walker>; view: MutableRefObject<{ yaw: number; lift: number; zoom: number }>; stage: MutableRefObject<HTMLDivElement | null>;
  near: string; onSpot: (k: string) => void; onLeave: () => void; onReady: () => void; onMove: () => void;
}) {
  const { lang } = ctx, [W, D] = room.size;
  const stone = useMemo(() => (room.floor === "tile" ? spread("stones", W, D, 7, pale(room.tint), -W / 2, -D / 2) : null), [room, W, D]);
  useEffect(() => () => { stone?.map?.dispose(); stone?.dispose(); }, [stone]);
  const walkTo = (x: number, z: number) => { walker.current.path = [[x, z]]; };
  const { Stuff } = room, spots = [{ key: "host", at: [room.host.at[0] + 0.5, room.host.at[1] + 0.4] as [number, number] }, ...room.spots];
  return (
    <group>
      <Part c="#7d5638" at={[0, -0.32, 0]} s={[W + 0.6, 0.6, D + 0.6]} cast={false} />
      <mesh geometry={PLANE} material={stone ?? UNSEEN} rotation={[-Math.PI / 2, 0, 0]} scale={[W, D, 1]} receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) walkTo(e.point.x, e.point.z); }} />
      {!stone && <Kit id={`floor ${place.key}`} puts={() => boards(room.size, pale(room.tint))} cast={false} />}
      <Kit id={`walls ${place.key}`} puts={() => walls(place, room.size, room.glass)} cast={false} />
      <Kit id={`inside ${place.key}`} puts={FURNITURE[place.key]} />
      <Part c="#ef5148" at={[0, 0.04, D / 2 - 0.75]} s={[3, 0.08, 1.3]} cast={false} />
      <Words text={pick(lang, "나가는 곳 ↓", "WAY OUT ↓")} at={[0, 0.1, D / 2 - 0.75]} r={[-Math.PI / 2, 0, 0]} w={2.7} h={0.95} bg="#ef5148" />
      {/* 서서 읽는 자리 */}
      {room.spots.map((s) => (
        <mesh key={s.key} rotation={[-Math.PI / 2, 0, 0]} position={[s.at[0], 0.07, s.at[1]]}>
          <ringGeometry args={[0.72, 0.92, 32]} /><meshBasicMaterial color={near === s.key ? "#ffb800" : "#ffffff"} transparent opacity={near === s.key ? 1 : 0.8} />
        </mesh>
      ))}
      <group position={[room.host.at[0], 0, room.host.at[1]]} rotation={[0, 0.5, 0]}><Rabbit /></group>
      <Pill text={`👋 ${pick(lang, "어서 오세요!", "Welcome!")}`} at={[room.host.at[0], 3.05, room.host.at[1]]} h={0.5} bg={near === "host" ? "#ffd84d" : "#ffffff"} />
      <Stuff {...ctx} />
      <Walk room={room} spots={spots} trader={place.key === "verex" ? ctx.trader : null} calm={ctx.calm} {...{ walker, view, stage, onSpot, onLeave, onReady, onMove }} key={place.key} />
    </group>
  );
}

function Walk({ room, spots, trader, calm, walker, view, stage, onSpot, onLeave, onReady, onMove }: {
  room: Room; spots: { key: string; at: [number, number]; r?: number }[]; trader: MutableRefObject<{ x: number; z: number }> | null; calm: boolean;
  walker: MutableRefObject<Walker>; view: MutableRefObject<{ yaw: number; lift: number; zoom: number }>; stage: MutableRefObject<HTMLDivElement | null>;
  onSpot: (k: string) => void; onLeave: () => void; onReady: () => void; onMove: () => void;
}) {
  const { camera, size } = useThree(), [W, D, H] = room.size;
  const body = useRef<THREE.Group>(null), at = useRef({ x: 0, z: 0, zoom: 0, frame: 0, spot: "?", frames: 0, gone: false });
  useFrame((_, raw) => {
    const w = walker.current, v = view.current, c = at.current, dt = Math.min(raw, 0.1);
    const free = (x: number, z: number) => roomFree(room, x, z) && Math.hypot(x - room.host.at[0], z - room.host.at[1]) > 1.2;
    v.yaw = Math.max(-LOOK, Math.min(LOOK, v.yaw));
    if (w.fresh) { c.frame = v.yaw; w.fresh = false; }
    let moved = false;
    const go = pushed(w, c.frame);
    if (go) { w.path = []; moved = stride(w, go, dt, free); }
    else if (w.path.length) {
      const [tx, tz] = w.path[0], d = Math.hypot(tx - w.x, tz - w.z);
      if (d > 0.15) moved = stride(w, [tx - w.x, tz - w.z], Math.min(dt, d / 9), free);
      if (!moved) w.path = []; // 가구에 막히면 거기서 멈춘다
    }
    if (moved) { w.step += dt; onMove(); }
    if (body.current) pose(body.current, w, moved, calm, dt);

    const first = c.frames === 0, narrow = size.width / size.height < 0.9, k = calm || first ? 1 : 1 - Math.exp(-dt * 6);
    const side = Math.max(0, W / 2 - (narrow ? 4.5 : 9)), tx = Math.max(-side, Math.min(side, w.x * (narrow ? 1 : 0.75))), tz = w.z * 0.5;
    c.x += (tx - c.x) * k; c.z += (tz - c.z) * k;
    const back = D / 2 + 6.2 + (H - 7) * 1.1;
    c.zoom += (v.zoom - c.zoom) * k;
    aim(camera, { x: c.x, z: c.z, y: 7 + (H - 7) * 0.8 + Math.max(-0.1, v.lift) * 8, back, tilt: 19 + Math.max(-0.1, v.lift) * 20 }, v.yaw, c.zoom, w);
    const lens = camera as THREE.PerspectiveCamera, fov = narrow ? 64 : 52;
    if (lens.fov !== fov) { lens.fov = fov; lens.updateProjectionMatrix(); }

    let spot = "", best = Infinity;
    for (const s of spots) { const d = Math.hypot(w.x - s.at[0], w.z - s.at[1]); if (d < (s.r ?? 2.4) + (s.key === "host" ? 1.4 : 0) && d < best) { best = d; spot = s.key; } }
    if ((!spot || spot === "host") && trader && Math.hypot(w.x - trader.current.x, w.z - trader.current.z) < 4.2) spot = "agent";
    if (spot !== c.spot) { c.spot = spot; onSpot(spot); }
    if ((moved || first) && stage.current) stage.current.dataset.at = `${w.x.toFixed(2)},${w.z.toFixed(2)}`;
    if (!c.gone && onMat(room.size, w.x, w.z)) { c.gone = true; onLeave(); }
    if (++c.frames === 3) onReady();
  });
  return <Visitor body={body} calm={calm} onTurn={() => turnAround(walker.current, view.current.yaw)} />;
}
