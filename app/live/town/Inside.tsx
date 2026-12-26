"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick } from "@/lib/i18n";
import { NO_ROOM, boxRoom, type AskFollow, type BoxRoom } from "./ask";
import type { Follow } from "./bubble";
import { PLANE, Part, Pill, canvasTexture } from "./art";
import { FURNITURE, walls } from "./furnish";
import { Kit, Words } from "./kit";
import { Visitor } from "./alice";
import { guideKey } from "./npcs";
import { Handle, Rabbit, lookAt } from "./people";
import type { Place } from "./places";
import type { Ctx, Room } from "./rooms";
import { ASK_NEAR, onMat, pose, pushed, roomFree, stride, turnAround, type Walker } from "./walk";
import { aim } from "./zoom";

// 건물 안의 방 하나. 벽과 가구는 furnish.ts, 화면과 글은 rooms.tsx 에 있다. 인형의 집처럼 남쪽이 트여 있고, 카메라는 그 밖에서 방문자를 따라 조금씩만 움직인다. 앞은 언제나 안쪽 벽이다. 토끼가 안내원이다.
// 걷는 법은 거리와 같다. 문 앞의 깔개를 밟거나 Esc 를 누르면 나간다. 안내원이나 결제 에이전트 곁에 멈추면 물음판이 뜬다(ask.tsx).

const LOOK = 0.55; // 끌어서 둘러볼 수 있는 각도(라디안) — 더 돌면 옆벽이 방을 가린다

// 바닥 (jay, 2026-12-23: "You can also change the floor in each store". 예전 바닥이 거칠어 보였다). 거친 돌바닥과 짙은 널판 대신, 길바닥처럼 캔버스에
// 반듯하게 그린다. 타일 방은 0.9m 네모 타일을 옅은 줄눈으로, 나무 방은 엇갈려 깐 밝은 참나무 널로. 방의 빛깔(tint)은 아주 옅게만 물들인다.
const FLOOR = { tile: 3.6, wood: 4 }; // 그림 한 장이 덮는 m
const floors = new Map<string, THREE.CanvasTexture>();
const floorPicture = (kind: "tile" | "wood") => {
  let t = floors.get(kind); if (t) return t;
  let q = kind === "tile" ? 17 : 29; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 1024;
  t = canvasTexture(S / 2, S / 2, (g) => {
    g.setTransform(1, 0, 0, 1, 0, 0); // canvasTexture 는 두 배로 그린다. 여기서는 한 픽셀씩 그린다
    if (kind === "tile") {
      const n = 4, c = S / n, gap = 6;
      g.fillStyle = "#d8d0c3"; g.fillRect(0, 0, S, S); // 줄눈
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = i * c + gap / 2, y = j * c + gap / 2, w = c - gap;
        g.fillStyle = (i + j) % 2 ? "#f3eee5" : "#fbf8f2"; g.beginPath(); g.roundRect(x, y, w, w, 8); g.fill();
        g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(x + 8, y + 5, w - 16, 3); // 윗날의 빛
        g.fillStyle = "rgba(120,100,80,.08)"; g.fillRect(x + 8, y + w - 7, w - 16, 3);
      }
    } else {
      const rows = 12, rh = S / rows, seam = 3, tones = ["#ecd3a8", "#e6c99b", "#f0dab3", "#e3c597"];
      g.fillStyle = "#b99a70"; g.fillRect(0, 0, S, S); // 널 사이의 틈
      for (let r = 0; r < rows; r++) {
        let x = rnd() * S * 0.4; const end = x + S, y = r * rh;
        while (x < end) {
          const w = Math.min(Math.round((1.1 + rnd() * 1.3) * S / 4), end - x), tone = tones[Math.floor(rnd() * tones.length)];
          for (const dx of [-S, 0, S]) {
            const x0 = x + dx + seam / 2, w0 = w - seam;
            if (x0 > S || x0 + w0 < 0) continue;
            g.fillStyle = tone; g.fillRect(x0, y + seam / 2, w0, rh - seam);
            g.strokeStyle = "rgba(150,110,60,.13)"; g.lineWidth = 2; // 결
            for (let k = 0; k < 3; k++) { const yy = y + rh * (0.25 + k * 0.25) + (rnd() - 0.5) * 6; g.beginPath(); g.moveTo(x0 + 6, yy); g.bezierCurveTo(x0 + w0 * 0.33, yy + 4, x0 + w0 * 0.66, yy - 4, x0 + w0 - 6, yy); g.stroke(); }
          }
          x += w;
        }
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; floors.set(kind, t);
  return t;
};
/** The room's floor: its picture, laid from the room's corner, a little of the room's colour in it. */
const floorOf = (kind: "tile" | "wood", W: number, D: number, tint: string) => {
  const map = floorPicture(kind).clone(), k = FLOOR[kind];
  map.repeat.set(W / k, D / k); map.offset.set(-W / 2 / k, -D / 2 / k); map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color: new THREE.Color("#ffffff").lerp(new THREE.Color(tint), kind === "tile" ? 0.32 : 0.12) });
};

/** The rabbit that waits in the room, and turns to Alice while she asks it something. */
function Guide({ at, asked, alice, onPick }: { at: [number, number]; asked: boolean; alice: MutableRefObject<{ x: number; z: number }>; onPick: () => void }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, raw) => { if (g.current) lookAt(g.current, asked && alice.current, 0.5, Math.min(raw, 0.1)); });
  return <group ref={g} position={[at[0], 0, at[1]]} rotation={[0, 0.5, 0]}><Rabbit /><Handle onPick={onPick} w={1.4} h={2.7} /></group>;
}

export default function Inside({ place, room, ctx, walker, view, stage, near, answering, follow, onAsk, onHost, onSpot, onLeave, onReady, onMove }: {
  place: Place; room: Room; ctx: Ctx; walker: MutableRefObject<Walker>; view: MutableRefObject<{ yaw: number; lift: number; zoom: number }>; stage: MutableRefObject<HTMLDivElement | null>;
  near: string; answering: boolean; follow: MutableRefObject<AskFollow | null>; onAsk: (k: string) => void; onHost: () => void; onSpot: (k: string) => void; onLeave: () => void; onReady: () => void; onMove: () => void;
}) {
  const { lang } = ctx, [W, D] = room.size;
  const floor = useMemo(() => floorOf(room.floor, W, D, room.tint), [room, W, D]);
  useEffect(() => () => { floor.map?.dispose(); floor.dispose(); }, [floor]);
  const walkTo = (x: number, z: number) => { walker.current.path = [[x, z]]; walker.current.turn = walker.current.ask = undefined; };
  const { Stuff } = room, spots = [{ key: "host", at: [room.host.at[0] + 0.5, room.host.at[1] + 0.4] as [number, number] }, ...room.spots];
  return (
    <group>
      <Part c="#7d5638" at={[0, -0.32, 0]} s={[W + 0.6, 0.6, D + 0.6]} cast={false} />
      <mesh geometry={PLANE} material={floor} rotation={[-Math.PI / 2, 0, 0]} scale={[W, D, 1]} receiveShadow
        onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta <= 8) walkTo(e.point.x, e.point.z); }} />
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
      <Guide at={room.host.at} asked={ctx.asking === guideKey(place.key)} alice={walker} onPick={onHost} />
      {!ctx.asking && <Pill text={`👋 ${pick(lang, "어서 오세요!", "Welcome!")}`} at={[room.host.at[0], 3.05, room.host.at[1]]} h={0.5} bg={near === "host" ? "#ffd84d" : "#ffffff"} />}
      <Stuff {...ctx} />
      <Walk room={room} spots={spots} trader={place.key === "verex" ? ctx.trader : null} bubble={place.key === "office" ? ctx.bubble : null} calm={ctx.calm} host={guideKey(place.key)} asking={ctx.asking} answering={answering} {...{ walker, view, stage, follow, onAsk, onSpot, onLeave, onReady, onMove }} key={place.key} />
    </group>
  );
}

const probe = new THREE.PerspectiveCamera(); // 상자의 자리를 재 볼 때만 쓰는 카메라
function Walk({ room, spots, trader, bubble, calm, host, asking, answering, walker, view, stage, follow, onAsk, onSpot, onLeave, onReady, onMove }: {
  room: Room; spots: { key: string; at: [number, number]; r?: number }[]; trader: MutableRefObject<{ x: number; z: number }> | null; bubble: MutableRefObject<Follow | null> | null; calm: boolean; host: string; asking: string; answering: boolean;
  walker: MutableRefObject<Walker>; view: MutableRefObject<{ yaw: number; lift: number; zoom: number }>; stage: MutableRefObject<HTMLDivElement | null>;
  follow: MutableRefObject<AskFollow | null>; onAsk: (k: string) => void; onSpot: (k: string) => void; onLeave: () => void; onReady: () => void; onMove: () => void;
}) {
  const { camera, size } = useThree(), [W, D, H] = room.size;
  const boxes = useRef<{ key: string; room: BoxRoom }>({ key: "", room: NO_ROOM });
  const body = useRef<THREE.Group>(null), at = useRef({ x: 0, z: 0, aside: 0, zoom: 0, up: 0, frame: 0, spot: "?", frames: 0, gone: false, idle: 0, fresh: false }); // fresh: 걷고 나서 아직 누구에게도 말을 걸지 않았다
  useFrame((_, raw) => {
    const w = walker.current, v = view.current, c = at.current, dt = Math.min(raw, 0.1);
    const free = (x: number, z: number) => roomFree(room, x, z) && Math.hypot(x - room.host.at[0], z - room.host.at[1]) > 1.2;
    v.yaw = Math.max(-LOOK, Math.min(LOOK, v.yaw));
    if (w.fresh) { c.frame = v.yaw; w.fresh = false; }
    let moved = false;
    const go = pushed(w, c.frame);
    if (go) { w.path = []; w.turn = w.ask = undefined; moved = stride(w, go, dt, free); }
    else if (w.path.length) {
      const [tx, tz] = w.path[0], d = Math.hypot(tx - w.x, tz - w.z);
      if (d <= 0.15) w.path.shift();
      else if (stride(w, [tx - w.x, tz - w.z], Math.min(dt, d / 9), free)) moved = true;
      else w.path = []; // 가구에 막히면 거기서 멈춘다
    }
    if (!go && !w.path.length && w.turn !== undefined) { w.heading = w.turn; w.turn = undefined; } // 토끼 앞에 다 오면 토끼를 본다
    if (moved) { w.step += dt; onMove(); if (asking) onAsk(""); }
    c.idle = moved || w.keys.size ? 0 : c.idle + dt; if (moved) c.fresh = true;
    if (body.current) pose(body.current, w, moved, calm, dt);

    const first = c.frames === 0, narrow = size.width / size.height < 0.9, k = calm || first ? 1 : 1 - Math.exp(-dt * 6);
    const side = Math.max(0, W / 2 - (narrow ? 4.5 : 9)), tx0 = Math.max(-side, Math.min(side, w.x * (narrow ? 1 : 0.75))), tz0 = w.z * 0.5;
    const back = D / 2 + 6.2 + (H - 7) * 1.1 + (bubble && !narrow ? Math.max(0, 1.3 - size.width / size.height) * 11 : 0); // 오피스는 좁은 창에서 조금 물러나 두 벽의 판을 다 담는다
    const lens = camera as THREE.PerspectiveCamera, fov = narrow ? 64 : 52, eye = { y: 7 + (H - 7) * 0.8 + Math.max(-0.1, v.lift) * 8, back, tilt: 19 + Math.max(-0.1, v.lift) * 20 - c.up };
    // 묻고 답하는 상자가 들어갈 자리가 모자라면 옆으로 비켜 선다 (ask.tsx 의 boxRoom, 광장과 같다)
    const them = !asking ? undefined : asking === "payer" && trader ? { ...trader.current, h: 2.2, w: 0.5 } : { x: room.host.at[0], z: room.host.at[1], h: 2, w: 0.85 };
    if (them) {
      const key = [asking, answering, size.width, size.height, v.zoom.toFixed(2), v.yaw.toFixed(2), v.lift.toFixed(2), w.x.toFixed(1), w.z.toFixed(1), them.x.toFixed(1), them.z.toFixed(1)].join();
      if (boxes.current.key !== key) {
        probe.fov = fov; probe.aspect = size.width / size.height; probe.updateProjectionMatrix(); aim(probe, { x: tx0, z: tz0, ...eye }, v.yaw, v.zoom, w);
        boxes.current = { key, room: boxRoom(probe, size, them, w, answering) };
      }
    } else boxes.current.key = "";
    const aside = them ? boxes.current.room.aside : 0;
    c.aside += (aside - c.aside) * k; c.x += (tx0 - c.x) * k; c.z += (tz0 - c.z) * k;
    c.zoom += (v.zoom - c.zoom) * k;
    aim(camera, { x: c.x, z: c.z, ...eye }, v.yaw, c.zoom, w);
    camera.position.x += Math.cos(v.yaw) * c.aside; camera.position.z -= Math.sin(v.yaw) * c.aside;
    if (lens.fov !== fov) { lens.fov = fov; lens.updateProjectionMatrix(); }
    if (bubble) c.up += ((bubble.current?.(lens, size, c.up) ?? 0) - c.up) * (calm ? 1 : 1 - Math.exp(-dt * 4)); // 긴 말이 들어갈 만큼 고개를 든다 (bubble.tsx)

    let spot = "", best = Infinity;
    for (const s of spots) { const d = Math.hypot(w.x - s.at[0], w.z - s.at[1]); if (d < (s.r ?? 2.4) + (s.key === "host" ? 1.4 : 0) && d < best) { best = d; spot = s.key; } }
    if ((!spot || spot === "host") && trader && Math.hypot(w.x - trader.current.x, w.z - trader.current.z) < 4.2) spot = "agent";
    if (spot !== c.spot) { c.spot = spot; onSpot(spot); }
    // 부른 이 앞에 다 왔거나, 걷다가 누군가의 곁에 멈췄으면 물음판을 띄운다. 막혀서 멀리 멈췄으면 그만둔다
    const [hx, hz] = room.host.at, away = (k: string) => (k === "payer" && trader ? Math.hypot(w.x - trader.current.x, w.z - trader.current.z) : Math.hypot(w.x - hx, w.z - hz));
    if (w.ask && !w.path.length && !go) { const k = w.ask; w.ask = undefined; c.fresh = false; if (away(k) < 4.5) onAsk(k); }
    else if (c.fresh && c.idle > 0.35) { c.fresh = false; const k = spot === "host" ? host : spot === "agent" ? "payer" : ""; if (k && away(k) < ASK_NEAR) { const [x, z] = k === "payer" ? [trader!.current.x, trader!.current.z] : [hx, hz]; w.heading = Math.atan2(x - w.x, z - w.z); onAsk(k); } }
    if (them) follow.current?.(lens, size, them, w, boxes.current.room);
    if ((moved || first) && stage.current) stage.current.dataset.at = `${w.x.toFixed(2)},${w.z.toFixed(2)}`;
    if (!c.gone && onMat(room.size, w.x, w.z)) { c.gone = true; onLeave(); }
    if (++c.frames === 3) onReady();
  });
  return <Visitor body={body} calm={calm} onTurn={() => turnAround(walker.current, view.current.yaw)} />;
}
