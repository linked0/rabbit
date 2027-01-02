"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { isTown, LANDING, pageAt, WONDERLAND_PLUS } from "@/lib/landing";
import { UnityView, type PlayerStatus } from "../town-plus/UnityView";
import { useTownWallet } from "@/lib/town-wallet";
import { TradingDesk } from "./desk";
import { useMarkets } from "./live";
import type { ChatModelChoice } from "@/lib/ai-provider";
import { ALICE } from "@/lib/office/spec";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { AskBoard, NO_ROOM, boxRoom, introOf, useAsk, type AskFollow, type BoxRoom, type Folk, type Her } from "./ask";
import { Building } from "./Buildings";
import { Fountain } from "./fountain";
import { TradeArc, TradeStory } from "./journey";
import { CROWNS, Land } from "./land";
import { setNightGlass, useKit } from "./pieces";
import { Sky, horizon } from "./sky";
import { AGORA, CAFE, JAY, PLACES, START, ZONES, beyond, doorOf, frontOf, frame, inAgora, nearest, placeOf, seatAt, seatsOf, sill, type Place, type Zone } from "./places";
import { LIFT, PATROL, VIEWS, around, boards, ease, heightAt, hidden, hike, liftAt, metres, onTop, route, stepIn, toGround, toSantiago, viewAt, walkable, type Outlook } from "./ground";
import { lift } from "./lift";
import { Agora, BETWEEN, agoraEye, headOf, toneOf } from "./agora";
import { Cafe, CafeBubble, CafeMenu, CafeSeats, ROBOT_HOME, cafeHello, settling, type BubbleFollow, type CafeAt, type Order } from "./cafe";
import { came } from "./came";
import { Coins, GIFT, flight, type CoinRun } from "./coins";
import { GUESTS } from "./guests";
import { CAFE_NAME, mealOf } from "./menu";
import { Visitor } from "./alice";
import { GUIDES, guideKey, npcOf } from "./npcs";
import { Jay, Stroller } from "./people";
import { GeniePanel, GenieRabbit, GuideBubble, whyNot } from "./genie";
import { ModelPick, useModels } from "./model";
import { OUTLOOKS, nearby, readDone, within, writeDone, type Nearby, type Todo } from "./nearby";
import type { Play } from "./trade";
import { Pilgrims } from "./walkers";
import { RUN } from "./run";
import { AgoraCard, DoorSigns, MiniMap, WalkHints, PlayBar, Say, TickCard, agentLine, pinOn, sheetOf, type Sheet } from "./hud";
import { before, useTalk } from "./talk";
import { AliceBubble, Bubble, type Follow } from "./bubble";
import Inside from "./Inside";
import { ROOMS, type Facts } from "./rooms";
import { ASK_NEAR, MOVES, SPEED, bag, entry, pose, pushed, stride, turnAround, wrap, type Goal, type Seat, type Walker } from "./walk";
import { FAR, FAR_OUT, aim, onWheel } from "./zoom";

// 원더랜드의 3D 화면 (jay, 2026-12-21 에 J-Town 으로 시작했고, 2026-12-26 에 거리들이 광장 하나로 바뀌었고, 2026-12-30 에 이름이 J-Square 에서 Wonderland 가 되었다. 자리는 places.ts). 방문자는 앨리스, 안내는 토끼가 한다. 그림체는 art.tsx, 건물은 Buildings.tsx, 사람은 people.tsx, 건물 안은 Inside.tsx 와
// rooms.tsx, 가격판과 결제 에이전트는 trade.tsx(베렉스 홀 안), 화면 위의 대화 상자와 막대는 hud.tsx.
//
// 광장에 서서 노는 게임으로 보인다 (jay, 2026-12-21: "shown like game which is our previous version", "not map"):
// - 카메라는 앨리스 뒤에서 걷는 쪽을 따라 돈다. 끌면 둘러본다. 오른쪽 위에는 작은 지도가 있다
//   (jay, 같은 날 나중에: "add mini map on the top right corner").
// - 걷기: 방향키 · WASD(walk.ts). 앞은 언제나 카메라가 보는 쪽이다. 땅이나 건물을 눌러도 걸어간다. 가게의 트인 앞을 누르거나 그리로 걸어 들어가면
//   안이 나타난다 (jay: "when click the gate of a store, the rabbit can go to there and open the gate").
// - 광장 밖의 풀밭과 언덕도 걷는다. 땅의 높이는 ground.ts 에 있다. 높은 언덕 위로는 걸어서도 리프트로도 오르고(lift.tsx), 타고 있는 동안 카메라는 비탈 쪽에서 원더랜드를 내려다본다. 전망 자리(VIEWS)에 멈추면 카메라가
//   볼 것을 향해 돈다 (jay, 2027-01-01: "앨리스가 저 랜드 가장자리로 가면 원드랜드를 둘러써 바다를 볼수 있으면 좋겠어", "리프트를 타고 올라갈 수 있도록 하고, 올라갈때는 원더랜드 전망이 보이도록 해줘").
//   높은 데서 광장이 다 보이므로 "위에서 보기"는 없앴다 (jay, 같은 날: "위에서 보기 메뉴는 필요 없어").
// - 가게 앞에 서면 카메라가 그 건물을 마주 보고, 둘 중 하나를 고른다 (jay: "two options: enter the store or enter the real site"): Enter 는
//   건물 안으로, O 는 진짜 화면으로. 이름과 설명은 문 위에, 두 단추는 문 양옆에 놓인다. 안에서는 Esc 나 문 앞 깔개로 나온다. 안에서는 어깨의 토끼가 그곳 이야기를 하고, 스페이스로 다음 말을 듣는다. Jay 는
//   물어볼 때만 말한다: 아래에 뜨던 그의 대화 상자는 뺐다 (jay, 2026-12-26: "이건 필요없어").
// - 누구에게든 다가가면 그 머리 곁에 네 가지 물음이 뜨고, 고르면 우리가 돌리는 모델이 그 사람이 되어 답한다 (jay, 2026-12-26: "각 npc에 다가가면 저 그림처럼
//   네가지 질문이 보이고 앨리스가 하나를 선택함. 그러면 npc가 대답함"). 판은 ask.tsx, 누가 무엇을 아는지는 npcs.ts, 답은 lib/npc-scene.ts 와 /api/jay-chat.
// - 카페의 네 탁자에는 카페 주인과 니체, 공자, 장자가 앉아 있다. 누르면 맞은편에 앉고, 로봇이 와서 주문을 받고, 값을 내면 이야기한다 (jay, 2026-12-31: "그들과 대화하기 위해서 앉으면 꼭 주문은
//   해야해"). 누구인지는 guests.ts, 자리는 places.ts 의 seatAt.
// - 분수 오른쪽의 아고라에는 여러 회사의 AI 모델이 둥근 탁자에 앉아 있다. 그 바닥에 멈춰 서거나 누군가를 누르면 앨리스가 빈 의자에 앉고 카메라가 앞에 서고, 누른 이가 말한다
//   (jay, 2026-12-30: "The way advisor converse is for them to say with a user's click", "탁자 같은데서 앉아서 하면 좋은데"). 그림은 agora.tsx, 대화는 talk.ts.
// - 주소에 자리를 적어 둔다(?at=<건물> 은 문 앞, ?in=<건물> 은 안, ?at=agora 는 아고라). 진짜 화면을 보고 뒤로 가기를 하면 있던 자리로 돌아온다.
// - 밝은 테마는 낮, 어두운 테마는 밤이다.

/** Where the camera looks. `yaw` is now, `to` is where it is turning; 0 looks north. `front` means it stands in front of a building, and `out` that it shows what there is to see from a
 *  lookout (ground.ts). `wide` is the first look at the square. `agora` is the view of the Agora's table, from the fountain's side. */
type View = { yaw: number; to: number; lift: number; front: boolean; zoom: number; out?: Outlook; wide?: boolean; agora?: boolean };

/* ── the frame loop: walking, the camera, what's nearby ───────────────────── */

// 높이 · 거리 · 내려다보는 각도(도). 걸을 때는 눈높이보다 조금 위에서 앞을 보고, 건물 앞에서는 조금 물러나 건물을 본다. 리프트에서는 비탈과 앨리스 사이에서 어깨 너머로 원더랜드를 내려다본다
const EYE = { walk: { y: 5.6, back: 12.5, tilt: 7.5 }, front: { y: 8, back: 16.5, tilt: 14 }, talk: { y: 3.4, back: 8.5, tilt: 9 }, seat: { y: 4.4, back: 7.2, tilt: 15 }, ride: { y: 4.1, back: 5.7, tilt: 15 } };
/** How far round from Alice's back the camera stands when she meets somebody: nearly side-on, so both faces show. Always the same way round, so she is
 *  on the left with her questions beside her, and they are on the right with their answer (jay, 2026-12-27). */
const SIDE = 1.4;
const probe = new THREE.PerspectiveCamera(); // 두 상자의 자리를 재 볼 때만 쓰는 카메라 (ask.tsx 의 boxRoom)
const NEAR = new WeakMap<THREE.Fog, number>(); // 안개가 처음 시작하던 거리
// 처음 보는 광장 (jay, 2026-12-23: "At the start, pull the camera farther back so that Alice gets a wider view and can see the front, the left, and the right
// all at once"): 높이 물러나 렌즈도 넓혀, 앞의 분수와 가게들, 왼쪽 카페, 오른쪽 아고라가 한 화면에 든다. 앨리스가 걷기 시작하면 보통 눈높이로 돌아온다.
// 세로로 긴 폰 화면은 옆이 좁아서 더 높이 올라가 내려다본다
const WIDE = { y: 12.6, back: 18.8, tilt: 14.5 }, WIDE_TALL = { y: 18, back: 23, tilt: 21 };
/** The camera beside two people talking. On a tall phone their questions lie across the top, so it looks down less and they stand lower on the screen. */
function talkEye(x: number, z: number, yaw: number, low: number | false) {
  const back = clearBack(x, z, yaw), { y, tilt } = EYE.talk;
  return { y: y - (EYE.talk.back - back) * 0.16, back, tilt: low === false ? tilt : low };
}
/** How far back the camera can stand on the `yaw` side of two people at x, z without a tree in the way. */
function clearBack(x: number, z: number, yaw: number) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  return [EYE.talk.back, 7.4, 6.4, 5.5].find((back) => !CROWNS.some(([cx, cz, r]) => { const k = Math.max(1.5, Math.min(back + 0.5, (cx - x) * dx + (cz - z) * dz)); return Math.hypot(cx - x - dx * k, cz - z - dz * k) < r; })) ?? 5.5;
}

/** Where a building's open front is on screen, for the words over it and the buttons beside it. */
const spare = new THREE.Vector3();
function onDoorSigns(el: HTMLElement, p: Place, camera: THREE.Camera, size: { width: number; height: number }) {
  const d = frontOf(p), a = p.turn, cos = Math.cos(a), sin = Math.sin(a);
  const spot = (x: number, y: number, z: number) => { spare.set(p.at[0] + x * cos + z * sin, y, p.at[1] - x * sin + z * cos).project(camera); return [((spare.x + 1) / 2) * size.width, ((1 - spare.y) / 2) * size.height]; };
  camera.updateMatrixWorld();
  const [x, y] = spot(0, d.up, d.out), one = spot(1, d.up, d.out)[0] - x, left = spot(-d.w / 2 - 0.2, 0, d.z)[0], [right] = spot(d.w / 2 + 0.2, 0, d.z), [, by] = spot(0, Math.min(d.y, 1.6), d.z);
  const room = Math.min(size.width / 2 - 24, 128); // 좁은 화면에서 넓은 앞이면 단추가 조금 안으로 들어온다
  const at = { "--x": x, "--y": y, "--w": Math.min(size.width - 20, Math.max(300, (Math.min(frame(p).W, 10) - 0.6) * one)), "--x0": Math.max(left, room), "--x1": Math.min(right, size.width - room), "--by": by };
  for (const [k, v] of Object.entries(at)) el.style.setProperty(k, `${v.toFixed(1)}px`);
  el.style.setProperty("--k", Math.min(1.6, Math.max(0.95, one / 47)).toFixed(3));
}

/** The way Jay stands: towards the spot where a visit starts. */
const JAY_TURN = 0.55;

const SAT = 1.85; // 카페 의자에 앉은 앨리스의 머리 높이 (m)
/** Does she sit at this table of the café? */
const satAt = (w: Walker, i: number) => { const { chair } = seatAt(i); return !!w.seat && Math.hypot(w.seat.x - chair.x, w.seat.z - chair.z) < 0.05; };
/** Alice's own chair at the Agora, and the way she looks while she stands beside it: over the table. */
const [HERS] = seatsOf(3), LISTENS = Math.atan2(AGORA.table.at[0] - AGORA.stand[0], AGORA.table.at[1] - AGORA.stand[1]);

/* ── the lift ── */

const RIDE = 7; // 리프트가 오르거나 내리는 데 걸리는 시간 (초)
/** The spot where you step on the lift, on this level. */
const pad = (top: boolean) => (top ? LIFT.top : LIFT.low);
/** What the lift costs her, in metres of walking: the way to it, the ride, and the way on from it. */
const byLift = (from: [number, number], to: [number, number], top: boolean) => { const [a, b] = [pad(top), pad(!top)]; return Math.hypot(from[0] - a[0], from[1] - a[1]) * 1.15 + RIDE * SPEED * 1.45 + Math.hypot(to[0] - b[0], to[1] - b[1]) * 1.15; };
/** Where she walks on to when she is off it: up there to where the field path opens before her, down here towards the square. */
const BEYOND: Record<"up" | "down", [number, number]> = { up: [15.4, -119.5], down: [7, -52.6] };
/** One frame of a ride. She walks on to the platform, it carries her, and she walks off and on to where she was going. The camera turns to Wonderland while she rides, and to the fields when she steps off at the top. */
function ride(w: Walker, v: View, calm: boolean, dt: number) {
  const r = w.ride!, off = pad(r.up), done = () => {
    w.ride = undefined; w.busy = false; lift.riding = false;
    const t = w.then; w.then = undefined;
    if (t) { w.path = route([w.x, w.z], t.to); Object.assign(w, { face: t.face, turn: t.turn, into: t.into, meet: t.meet }); } else w.path = [BEYOND[r.up ? "up" : "down"]];
    if (r.up) v.to = 0;
  };
  if (calm) { [w.x, w.z] = off; lift.k = r.up ? 1 : 0; done(); return; } // 움직임을 줄인 화면에서는 곧바로 그 위에 선다
  if (w.path.length) return; // 걸어서 타거나 내리는 중
  if (r.stage === "on") { r.stage = "ride"; r.t = 0; v.to = Math.PI; v.lift = 0; v.zoom = 0; v.front = false; w.heading = 0; return; }
  if (r.stage === "ride") {
    r.t += dt; const k = ease(r.t / RIDE, 0, 1); lift.k = r.up ? k : 1 - k; const at = liftAt(lift.k); w.x = at.x; w.z = at.z;
    if (r.t >= RIDE) { r.stage = "off"; w.path = [[...off]]; if (r.up) v.to = 0; }
    return;
  }
  done();
}

/** The sun and its shadows go along with Alice out on the grass. On the square, on the lift and where she looks down on the square, they stay over it. */
function Sun({ walker, view, night, inside }: { walker: MutableRefObject<Walker>; view: MutableRefObject<View>; night: boolean; inside: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null), at = useRef([0, 0, 0]);
  useFrame(() => {
    const l = light.current, w = walker.current, c = at.current; if (!l) return;
    const home = inside || lift.riding || view.current.out?.key === "town" || beyond(w.x, w.z) < 8, [x, y, z] = home ? [0, 0, 0] : Math.hypot(w.x - c[0], w.z - c[2]) > 18 || (!c[0] && !c[2]) || Math.abs(w.y - c[1]) > 9 ? [Math.round(w.x / 6) * 6, Math.round(w.y / 3) * 3, Math.round(w.z / 6) * 6] : c;
    if (x === c[0] && y === c[1] && z === c[2]) return;
    at.current = [x, y, z];
    if (inside) l.position.set(-38, 62, 34); else l.position.set(x - 45, y + 54, z + 26);
    l.target.position.set(x, y, z); l.target.updateMatrixWorld();
  });
  return <directionalLight ref={light} position={inside ? [-38, 62, 34] : [-45, 54, 26]} intensity={inside ? (night ? 0.9 : 1.6) : night ? 0.87 : 2.17} color={!night ? "#fff1d5" : inside ? "#ffd59a" : "#c7d9ff"} castShadow
    shadow-mapSize={[2048, 2048]} shadow-bias={-0.00032} shadow-normalBias={0.036} shadow-radius={1.65} shadow-camera-left={-62} shadow-camera-right={62} shadow-camera-top={62} shadow-camera-bottom={-62} shadow-camera-near={5} shadow-camera-far={190} />;
}

function World({ walker, view, stage, signs, me, calm, folk, asking, answering, follow, robotSays, cardAt, bubble, onAsk, onAgora, onFaced, onNear, onReady, onMove, onDoor, onHer, onSheet, onView }: {
  walker: MutableRefObject<Walker>; view: MutableRefObject<View>; stage: MutableRefObject<HTMLDivElement | null>; signs: RefObject<HTMLDivElement>; me: RefObject<HTMLDivElement>; calm: boolean;
  folk: MutableRefObject<Folk>; asking: string; answering: boolean; follow: MutableRefObject<AskFollow | null>; robotSays: MutableRefObject<BubbleFollow | null>; cardAt: MutableRefObject<BubbleFollow | null>; onAsk: (k: string) => void;
  bubble: MutableRefObject<Follow | null>; onAgora: () => void; onSheet: (s: Sheet) => void; onView: (k: Outlook["key"] | "") => void;
  onFaced: (on: boolean) => void; onNear: (k: string) => void; onReady: () => void; onMove: () => void; onDoor: (k: string) => void; onHer: () => boolean;
}) {
  const { camera, size, scene } = useThree();
  const cam = useRef({ x: walker.current.x, z: walker.current.z, h: walker.current.y, y: 4.7, back: 11.5, tilt: 5, zoom: 0, arm: 1, slope: 0, frame: 0, turning: 0, sx: walker.current.x, sz: walker.current.z, idle: 0, met: false, way: undefined as number | undefined, pair: undefined as [number, number] | undefined, fresh: false, off: true }); // fresh: 걷고 나서 아직 누구에게도 말을 걸지 않았다. off: 리프트에서 내린 뒤 그 앞을 떠났다
  const solids = useRef<THREE.Object3D[]>([]);
  const body = useRef<THREE.Group>(null);
  const seen = useRef({ near: "?", way: "", faced: false, frames: 0, sheet: "" as Sheet | "", out: "" }), boxes = useRef<{ key: string; room: BoxRoom }>({ key: "", room: NO_ROOM });
  useFrame((_, raw) => {
    const w = walker.current, v = view.current, c = cam.current, dt = Math.min(raw, 0.1), agora = !!v.agora;
    let moved = false, met: [number, number] | undefined;
    // 앞은 카메라가 보는 쪽. 누르고 있는 동안에는 카메라가 돌아도 걷던 방향을 지킨다
    // 걷다가 문 앞에 멈춰 카메라가 스스로 돌았으면, ▲ 는 가던 길을 계속 간다
    if (w.fresh && w.keys.size) { c.frame = c.way !== undefined && (w.keys.has("ArrowUp") || w.keys.has("KeyW")) ? c.way : v.to; c.turning = 0; w.fresh = false; }
    const go = w.busy ? null : pushed(w, c.frame), up = onTop(w.x, w.z), pace = w.busy ? 0.62 : up ? 1.5 : 1 + 0.45 * ease(beyond(w.x, w.z), 7, 22); // 광장 밖은 넓어서 조금 더 빨리 달린다
    if (go) {
      w.path = []; w.face = w.turn = w.into = w.meet = w.ask = w.chair = w.seat = w.then = undefined; // 앉아 있었으면 일어나 걷는다
      moved = stride(w, go, dt * pace, walkable);
      // 다른 쪽으로 걸으면 카메라가 등 뒤로 돌아온다. 광장은 어느 쪽으로든 걸을 수 있어서 걷는 방향을 그대로 따른다. 잠깐 옆걸음은 그대로 두고,
      // 되돌아 걸을 때는 조금 더 기다린다
      const behind = w.heading + Math.PI, turn = Math.abs(wrap(behind - v.to));
      if (moved && turn > 0.05) { c.turning += dt; if (c.turning > (turn > 2.5 ? 1 : 0.3)) { v.to = behind; v.front = false; } } else c.turning = 0;
      if (moved && v.front && turn < 0.05) v.front = false;
      const shop = moved ? stepIn(w.x, w.z) : undefined; if (shop) onDoor(shop.key); // 트인 앞으로 걸어 들어갔다
    } else if (w.path.length) {
      const [px, pz] = w.path[0];
      if (!w.busy && Math.hypot(px - w.x, pz - w.z) > 5) { const behind = Math.atan2(px - w.x, pz - w.z) + Math.PI; if (v.front || Math.abs(wrap(behind - v.to)) > 0.6) v.to = behind; v.front = false; } // 조금 비껴 걷는 길에서는 카메라를 돌리지 않는다
      let left = SPEED * dt * pace;
      while (left > 0 && w.path.length) {
        const [tx, tz] = w.path[0], d = Math.hypot(tx - w.x, tz - w.z);
        if (d > 0.01) w.heading = Math.atan2(tx - w.x, tz - w.z);
        if (d <= left) { w.x = tx; w.z = tz; left -= d; w.path.shift(); }
        else { w.x += ((tx - w.x) / d) * left; w.z += ((tz - w.z) / d) * left; left = 0; }
      }
      moved = true;
      if (!w.path.length && !w.ride && w.face !== undefined) { v.to = w.face; v.front = !w.meet; w.heading = w.turn ?? w.face + Math.PI; met = w.meet; w.face = w.turn = w.meet = undefined; }
      if (!w.path.length && !w.ride && w.into && w.into !== "lift") { const k = w.into; w.into = undefined; onDoor(k); }
    }
    // 리프트: 그 앞에 다다르거나 글쇠로 어느 쪽에서든 리프트를 보고 걸으면 탄다. 옆이나 뒤에서는 앞으로 돌아서 오른다. 내린 자리에서 곧바로 다시 타지 않게, 한 번 그 앞을 떠나야 한다
    const [lx, lz] = pad(up), by = Math.hypot(w.x - lx, w.z - lz);
    if (by > 2.5) c.off = true;
    if (!w.busy && ((w.into === "lift" && !w.path.length) || (go && c.off && boards(w.x, w.z, w.heading, up)))) { w.into = undefined; c.off = false; w.busy = true; lift.riding = true; lift.k = up ? 1 : 0; w.ride = { up: !up, stage: "on", t: 0 }; w.path = [...(by < 1.3 ? [] : route([w.x, w.z], [lx, lz])), [...(up ? LIFT.end : LIFT.at)]]; onAsk(""); }
    if (w.ride) ride(w, v, calm, dt); else lift.k += ((onTop(w.x, w.z) ? 1 : 0) - lift.k) * (1 - Math.exp(-dt * 1.2)); // 마루는 늘 앨리스가 있는 층에서 기다린다
    const away = !!w.ride || !!w.then;
    if (!go && !w.path.length && w.chair && !away) { w.seat = w.chair; w.chair = undefined; } // 카페나 아고라의 의자 곁에 다 오면 앉는다
    if (agora) { v.to = AGORA.turn; v.front = false; if (!w.path.length && !go) w.heading = LISTENS; } // 아고라에서는 탁자를 정면에서 본다
    if (moved) { v.wide = false; if (!w.busy) { v.out = undefined; [w.x, w.z] = around(w.x, w.z); } w.step += dt * (0.4 + 0.6 * pace); onMove(); c.fresh = true; if (asking) onAsk(""); }
    if (w.ride) { const at = liftAt(lift.k), off = ease(Math.hypot(w.x - at.x, w.z - at.z), LIFT.r, LIFT.r + 1), y = heightAt(w.x, w.z); w.y = at.y + 0.1 + (y - at.y - 0.1) * off; } else w.y = heightAt(w.x, w.z); // 마루 위에서는 마루의 높이
    if (agora) c.fresh = false; // 나온 뒤에는 다시 걷기 전까지 저절로 들어가지 않는다

    // 가게 앞에 멈춰 서면 그 건물을 마주 본다. 위의 설명과 양옆의 단추는 마주 볼 때만 읽힌다
    const at = seen.current, near = w.busy ? at.near : nearest(w.x, w.z)?.key ?? "", door = placeOf(near);
    c.idle = moved || w.busy || w.keys.size ? 0 : c.idle + dt;
    if (moved || agora) { c.met = false; c.pair = undefined; }
    if (met) { c.met = true; c.pair = met; } // 누군가에게 다가가 섰으면, 곁의 문으로 돌아보지 않고 둘을 옆에서 본다
    if (w.ask && !w.path.length && !go && !away) { const k = w.ask, here = !!folk.current[k]; c.fresh = false; if (here || k !== "barista") w.ask = undefined; if (here) onAsk(k); } // 카페 로봇은 나르러 갔다가도 돌아오니, 앞에서 기다린다
    // 걷다가 누군가의 곁에 멈춰도 물음판이 뜬다. 가게 앞에서는 가게가 먼저다. 너무 붙어 섰으면 한 걸음 물러나 마주 선다
    if (c.fresh && c.idle > 0.35 && !w.busy && !w.seat && !agora) {
      c.fresh = false;
      const here = inAgora(w.x, w.z); if (here) onAgora(); // 아고라의 둥근 바닥에 멈춰 섰다
      const who = door || here ? undefined : Object.entries(folk.current).flatMap(([k, p]) => (p ? [{ k, p, d: Math.hypot(w.x - p.x, w.z - p.z) }] : [])).filter((o) => o.d < ASK_NEAR).sort((a, b) => a.d - b.d)[0];
      if (who) {
        const { k, p, d } = who, line = d > 0.05 ? Math.atan2(w.x - p.x, w.z - p.z) : v.to, spot = toGround(p.x + Math.sin(line) * 1.7, p.z + Math.cos(line) * 1.7);
        c.way = v.to; c.met = true; c.pair = [p.x, p.z]; v.to = line + SIDE; v.front = false; w.heading = line + Math.PI;
        if (d < 1.3) { w.path = [spot]; w.face = line + SIDE; w.turn = line + Math.PI; w.meet = [p.x, p.z]; w.ask = k; } else onAsk(k);
      }
    }
    if (door && !agora && !v.front && !c.met && !w.seat && c.idle > 0.45) { c.met = true; c.way = v.to; v.to = door.turn; v.front = true; w.heading = v.to + Math.PI; }
    // 전망 자리에 멈추면 카메라가 볼 것을 향해 돌고, 앨리스도 그쪽을 본다
    const sight = viewAt(w.x, w.z);
    if (sight && !v.out && !agora && !c.met && !w.seat && c.idle > 0.45) { c.met = true; c.way = v.to; v.out = sight; v.to = sight.yaw; v.lift = 0; w.heading = sight.yaw + Math.PI; }
    if (at.out !== (v.out?.key ?? "")) { at.out = v.out?.key ?? ""; onView(v.out?.key ?? ""); }
    if (!v.front && !v.out && !c.pair) c.way = undefined;

    if (body.current) pose(body.current, w, moved, calm, dt);

    const first = seen.current.frames === 0, snap = calm || first, tall = size.width / size.height < 0.9;
    const lensTo = (tall ? 64 : 52) + (agora ? 0 : w.ride ? (tall ? 8 : 16) : v.out ? (tall ? 8 : 12) : v.wide ? (tall ? 6 : 18) : 0);
    const other = asking && !agora ? folk.current[asking] : undefined, talk = c.pair && !agora && !v.wide ? c.pair : undefined;
    // 두 상자가 들어갈 자리가 모자라면 카메라가 옆으로 비켜 선다. 카메라가 다 온 자리에서 한 번만 재서, 움직이는 동안 상자가 흔들리지 않는다
    const her: Her = w.seat ? { x: w.seat.x, z: w.seat.z, h: SAT } : w; // 앉아 있으면 의자에서 말한다
    const low = tall && (w.seat ? 3 : -1); // 폰에서는 상자가 위쪽에 놓이니, 얼굴이 그 아래로 오게 카메라를 든다
    const mid = talk ? [(her.x + talk[0]) / 2, (her.z + talk[1]) / 2] : undefined;
    if (mid && other) {
      const key = [asking, answering, size.width, size.height, v.zoom.toFixed(2), v.to.toFixed(2), her.x.toFixed(1), her.z.toFixed(1), other.x.toFixed(1), other.z.toFixed(1)].join();
      if (boxes.current.key !== key) {
        let aside = 0, room = NO_ROOM;
        for (let i = 0; i < 2; i++) { // 비켜 선 자리의 나무 때문에 더 다가설 수 있으니 한 번 더 잰다
          probe.fov = lensTo; probe.aspect = size.width / size.height; probe.updateProjectionMatrix();
          aim(probe, { x: mid[0], z: mid[1], ...talkEye(mid[0] + Math.cos(v.to) * aside, mid[1] - Math.sin(v.to) * aside, v.to, low) }, v.to, v.zoom, { x: mid[0], z: mid[1] }); probe.position.y += her.y ?? 0;
          room = boxRoom(probe, size, other, her, answering); aside = room.aside;
        }
        boxes.current = { key, room };
      }
    } else boxes.current.key = "";
    const aside = mid && other ? boxes.current.room.aside : 0;
    const ahead = agora ? agoraEye(size.width / size.height, lensTo) : undefined;
    const eye = ahead ?? (w.ride && w.ride.stage !== "on" ? EYE.ride : mid ? talkEye(mid[0] + Math.cos(v.to) * aside, mid[1] - Math.sin(v.to) * aside, v.to, !!other && low) : w.seat && !v.wide ? EYE.seat : v.wide ? (tall ? WIDE_TALL : WIDE) : v.front ? EYE.front : v.out ?? EYE.walk);
    const slow = snap ? 1 : 1 - Math.exp(-dt * 3), k = snap ? 1 : 1 - Math.exp(-dt * 8), look = agora ? 0 : v.lift;
    v.yaw += wrap(v.to - v.yaw) * (snap ? 1 : 1 - Math.exp(-dt * (w.ride ? 2.2 : 4)));
    // 비탈에서는 카메라도 비탈을 따라 기운다: 오를 때는 낮춰서 위를 보고, 내려갈 때는 높여서 아래와 바다를 본다. 그러지 않으면 오를 때는 풀만 보이고, 내려갈 때는 카메라가 등 뒤의 땅에 묻힌다
    const fx = Math.sin(v.to) * 8, fz = Math.cos(v.to) * 8, slope = eye === EYE.walk ? Math.max(-0.7, Math.min(0.7, (heightAt(w.x - fx, w.z - fz) - heightAt(w.x + fx, w.z + fz)) / 16)) : 0;
    c.slope += (slope - c.slope) * (snap ? 1 : 1 - Math.exp(-dt * 2)); const lean = (Math.atan(c.slope) * 180) / Math.PI, rise = -c.slope * EYE.walk.back * (c.slope > 0 ? 0.55 : 0.8);
    c.y += (eye.y + rise + look * 13 - c.y) * slow; c.back += (eye.back - c.back) * slow; c.tilt += (eye.tilt - lean * 0.65 + look * 38 - c.tilt) * slow;
    const [ax, az] = ahead ? [ahead.x, ahead.z] : mid ? [mid[0] + Math.cos(v.to) * aside, mid[1] - Math.sin(v.to) * aside] : v.front && door && !w.busy ? toGround(...doorOf(door)) : w.seat ? [w.seat.x + Math.sin(w.seat.heading) * 0.5, w.seat.z + Math.cos(w.seat.heading) * 0.5] : [w.x, w.z]; // 건물 앞에서는 그 앞자리가 화면 가운데에 온다. 앉아 있으면 의자와 탁자 사이
    const kk = agora ? slow : k; // 아고라로 갈 때는 천천히 옮긴다
    c.x += (ax - c.x) * kk; c.z += (az - c.z) * kk; c.h += ((agora ? 0 : w.y) - c.h) * (snap || w.ride ? 1 : 1 - Math.exp(-dt * 7)); // 오르막에서는 카메라도 부드럽게 따라 오른다
    c.zoom += ((agora ? 0 : v.zoom) - c.zoom) * k;
    aim(camera, c, v.yaw, c.zoom, mid && other ? { x: c.x, z: c.z } : w); // 묻고 답하는 동안에는 휠을 굴려도 둘의 가운데로 다가간다
    camera.position.y += c.h; if (mid) camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.6); // 비탈에서 마주 서도 카메라는 땅 위에 있다
    // 광장 밖에서는 언덕이나 집, 나무가 카메라와 앨리스 사이에 낄 수 있다. 그러면 카메라가 그 앞까지 다가온다. 다가올 때는 곧바로, 물러날 때는 천천히
    if (!agora && !mid && (c.h > 0.02 || beyond(camera.position.x, camera.position.z) > 9)) {
      const p = camera.position, hx = c.x, hy = c.h + 2.1, hz = c.z, dx = p.x - hx, dy = p.y - hy, dz = p.z - hz; let arm = 1;
      for (let i = 3; i <= 20; i++) { const t = i / 20; if (hidden(hx + dx * t, hy + dy * t, hz + dz * t)) { arm = Math.max(0.24, t - 0.06); break; } }
      c.arm = snap || arm < c.arm ? arm : c.arm + (arm - c.arm) * (1 - Math.exp(-dt * 2.5));
      if (c.arm < 0.995) p.set(hx + dx * c.arm, hy + dy * c.arm, hz + dz * c.arm);
    } else c.arm = 1;
    // 아고라의 말풍선은 카메라가 거의 다 온 뒤에 뜬다 (bubble.tsx)
    if (ahead && Math.hypot(c.x - ahead.x, c.z - ahead.z) < 0.7 && Math.abs(c.back - ahead.back) < 0.7) bubble.current?.(camera as THREE.PerspectiveCamera, size);
    if (other) follow.current?.(camera as THREE.PerspectiveCamera, size, other, her, boxes.current.room);
    for (const put of [robotSays.current, cardAt.current]) if (put) { camera.updateMatrixWorld(); put(camera as THREE.PerspectiveCamera, size); }
    const { x: cx, y: cy, z: cz } = camera.position;
    // 높이 오를수록 안개를 멀리 밀어, 광장 끝과 바다까지 또렷하게 보인다
    const fog = scene.fog as THREE.Fog | null;
    if (fog) { if (!NEAR.has(fog)) NEAR.set(fog, fog.near); fog.near = NEAR.get(fog)! + Math.max(0, Math.min(1, (cy - 8) / 52)) * 170; }
    const lens = camera as THREE.PerspectiveCamera;
    // 마주 서서 말할 때는 둘보다 4 m 앞까지는 그리지 않는다. 카메라가 옆으로 도는 길에 토끼나 나무가 화면을 덮지 않게
    // 화면 맨 아래의 땅과 분수의 돌 테두리(0.7 m)는 잘리지 않을 만큼만. 비탈에서는 카메라 밑의 땅이 둘이 선 땅보다 높을 수 있다
    const half = (lens.fov * Math.PI) / 360, floor = Math.max(c.h, heightAt(cx, cz), heightAt((cx + ax) / 2, (cz + az) / 2)), ground = ((cy - floor - 0.7) / Math.sin(Math.min(Math.PI / 2, Math.max(0.05, half + (c.tilt * Math.PI) / 180)))) * Math.cos(half) * 0.92;
    const near0 = talk ? Math.max(0.5, Math.min(ground, Math.hypot(cx - ax, c.y - 1.2, cz - az) - 4.2)) : 0.5;
    if (Math.abs(lens.fov - lensTo) > 0.01 || lens.near !== near0) { lens.fov += (lensTo - lens.fov) * slow; lens.near = near0; lens.updateProjectionMatrix(); }
    // 카메라와 방문자 사이에 끼는 집은 잠시 숨긴다
    if (first) scene.traverse((o) => { if (o.userData.solid) solids.current.push(o); });
    const room = v.front ? 7 : 1.3; // 건물 앞에서는 화면 가장자리로 들어오는 집까지
    if (!w.busy || w.ride) { c.sx = ax; c.sz = az; } // 가게로 들어서는 동안에는 그 앞에 서 있는 것으로 친다 — 들어가는 건물까지 숨지 않게
    // 멀리 물러나 높이 오르면, 시선이 지붕보다 낮은 앨리스 쪽 구간만 본다. 그 너머의 집은 시선 아래에 있어 가리지 않는다
    const reach = Math.min(1, 8 / Math.max(0.01, cy - 1)), ex = c.sx + (cx - c.sx) * reach, ez = c.sz + (cz - c.sz) * reach;
    for (const o of solids.current) {
      const beside = room > 2 && Math.hypot(o.position.x - c.sx, o.position.z - c.sz) < Math.hypot(o.position.x - cx, o.position.z - cz); // 방문자 쪽에 있는 집은 남긴다
      o.visible = c.h > 12 || (o.userData.front && !v.front) || !crosses(c.sx, c.sz, ex, ez, o.position.x, o.position.z, o.userData.turn ?? 0, o.userData.w / 2 + (beside ? 1.3 : room), o.userData.d / 2 + 1.3);
    }

    const faced = !!door && !agora && v.front && !w.busy && c.zoom < 0.2 && c.zoom > FAR - 0.1 && Math.abs(wrap(door.turn - v.yaw)) < 0.3;
    if (faced && signs.current) onDoorSigns(signs.current, door, camera, size);
    if (faced !== at.faced) { at.faced = faced; onFaced(faced); }
    const sheet = sheetOf(w.x, w.z); if (sheet !== at.sheet) { at.sheet = sheet; onSheet(sheet); }
    if (me.current) pinOn(me.current, sheet, w.x, w.z, w.heading);
    if (near !== at.near) { at.near = near; onNear(near); }
    const way = wrap(v.to).toFixed(2);
    if (stage.current && way !== at.way) { at.way = way; stage.current.dataset.yaw = way; }
    if ((moved || first || w.ride) && stage.current) { stage.current.dataset.at = `${w.x.toFixed(2)},${w.z.toFixed(2)}`; stage.current.dataset.up = w.y.toFixed(1); }
    if (stage.current && (stage.current.dataset.ride ?? "") !== (w.ride?.stage ?? "")) stage.current.dataset.ride = w.ride?.stage ?? "";
    if (stage.current && (stage.current.dataset.seated === "1") !== !!w.seat) stage.current.dataset.seated = w.seat ? "1" : "";
    if (++at.frames === 3) onReady();
  });
  return <Visitor body={body} calm={calm} onTurn={() => { if (!onHer()) turnAround(walker.current, view.current.yaw); }} />;
}

/** Does the line from the visitor to the camera pass over this footprint? It is `hw` by `hd` each way from its middle, turned by `turn`. */
function crosses(ax: number, az: number, bx: number, bz: number, x: number, z: number, turn: number, hw: number, hd: number) {
  const c = Math.cos(turn), s = Math.sin(turn), own = (px: number, pz: number) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c], [x0, z0] = own(ax, az), [x1, z1] = own(bx, bz);
  let a = 0, b = 1;
  for (const [p, d, lo, hi] of [[x0, x1 - x0, -hw, hw], [z0, z1 - z0, -hd, hd]]) {
    if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
    const t0 = (lo - p) / d, t1 = (hi - p) / d;
    a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
  }
  return a <= b;
}

/* ── the page's window onto the square ──────────────────────────────────────── */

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

// 지금은 다른 건물의 한 부분이 된 곳으로 가던 링크: 따로 서 있던 트레이딩 에이전트와 증권거래소, 타운 홀로 들어간 법률 사무소 · 시장 전망대 · 정산소 · 은행
const MOVED: Record<string, string> = { trader: "agent", jyse: "exchange", jlex: "townhall", universe: "townhall", street: "townhall", jkrw: "townhall" };
/** Where a visit starts: the square, a building's front (`into` false) or just inside it. Every one of them has a room. */
function spotOf(key: string | null, into: boolean): { inside: Place | null; walker: { x: number; y: number; z: number; heading: number; seat?: Seat }; view: View } {
  if (key === "agora" || key === "office") { const [x, z] = toGround(...AGORA.stand); return { inside: null, walker: { x, y: 0, z, heading: LISTENS, seat: { ...HERS } }, view: { yaw: AGORA.turn, to: AGORA.turn, lift: 0, front: false, zoom: 0, agora: true } }; } // office: 에이전트 오피스가 건물이던 때의 링크
  const p = placeOf(MOVED[key ?? ""] ?? key);
  if (p && into && ROOMS[p.key]) { const [x, z] = entry(ROOMS[p.key].size); return { inside: p, walker: { x, y: 0, z, heading: Math.PI }, view: { yaw: 0, to: 0, lift: 0, front: false, zoom: 0 } }; }
  const [x, z] = p ? toGround(...doorOf(p)) : START, yaw = p ? p.turn : 0;
  return { inside: null, walker: { x, y: 0, z, heading: into ? yaw : yaw + Math.PI }, view: { yaw, to: yaw, lift: 0, front: !!p, zoom: 0, wide: !p } };
}

let opened = false; // 이 문서에서 광장을 한 번이라도 열었는지
/** The building the address asks for, `?at=` its door or `?in=` its room: a link, or the way Back from a real site. It counts once. A refresh always
 *  starts at the front of the square (jay, 2026-12-21: "Alice's starting point is the Gate not Workshop"). */
function asked(query: { get(k: string): string | null }): [key: string | null, into: boolean] {
  const doc = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (!opened && doc?.type === "reload" && isTown(pageAt(new URL(doc.name).pathname))) return [null, false];
  return [query.get("in") ?? query.get("at"), !!query.get("in")];
}

const PHONE = "(max-width: 700px)"; // globals.css 의 폰 규칙과 같다
const SMALL = "(max-width: 700px), (max-height: 640px)"; // 말풍선이 들어갈 자리가 없는 창 (폭은 globals.css 의 폰 규칙과 같다)
const PAD: [string, string, string, string][] = [["ArrowUp", "▲", "앞으로", "Forward"], ["ArrowLeft", "◀", "왼쪽", "Left"], ["ArrowDown", "▼", "뒤로", "Back"], ["ArrowRight", "▶", "오른쪽", "Right"]];

/** Whether this browser can draw the town at all. */
function canDraw() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

export type Props = { lang: Lang; facts: Facts; owner: boolean; models: ChatModelChoice[]; engine?: PlayerStatus; onPlayer?: (state: PlayerStatus) => void };
/** The town, or the list of its buildings (`children`) in a browser that can't draw it or never got its models. Anywhere else the list isn't shown
 *  (jay, 2026-12-26: "탑메뉴, 게임화면 보이고, 그 밑의 하단 부분은 보일 필요없음"). */
export default function Town({ children, ...props }: Props & { children: ReactNode }) {
  const kit = useKit(), [drawn] = useState(canDraw), { lang } = props;
  if (drawn && kit !== "lost") return <TownScene {...props} />;
  return (<>
    <p className="jt-lost" role="status">{drawn ? pick(lang, "광장의 모델을 불러오지 못했습니다. 새로 고침하거나 아래 건물 목록으로 들어가 주세요.", "The square's models couldn't be loaded. Reload the page, or use the list of buildings below.")
      : pick(lang, "이 브라우저에서는 3D를 그릴 수 없습니다. 아래 건물 목록으로 들어가 주세요.", "This browser can't draw 3D. Use the list of buildings below.")}</p>
    {children}
  </>);
}

function TownScene({ lang, facts, owner, models: offered, engine, onPlayer }: Props) {
  const router = useRouter(), query = useSearchParams();
  const night = useNight(), kit = useKit();
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [touch] = useState(() => matchMedia("(pointer: coarse)").matches);
  const [begin] = useState(() => spotOf(...asked(query)));
  const walker = useRef<Walker>({ ...begin.walker, path: [], keys: new Set(), fresh: true, step: 0 });
  const view = useRef<View>({ ...begin.view });
  const trader = useRef({ x: 0, z: 0 });
  const [inside, setInside] = useState<Place | null>(begin.inside);
  const [fade, setFade] = useState(false);
  const [spot, setSpot] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const signs = useRef<HTMLDivElement>(null), me = useRef<HTMLDivElement>(null); // 가게 앞 위와 양옆의 글, 지도 위의 나
  const [near, setNear] = useState("");
  const [faced, setFaced] = useState(false); // 카메라가 그 문을 마주 보고 있는지
  const [sceneReady, setReady] = useState(false);
  const ready = sceneReady && engine !== "loading";
  const [moved, setMoved] = useState(false), [help, setHelp] = useState(false);
  const [trace, setTrace] = useState(-1);
  const [sheet, setSheet] = useState<Sheet>("square"), [out, setOut] = useState<Outlook["key"] | "">(""); // 작은 지도의 어느 장인지와, 지금 서 있는 전망 자리
  const [line, setLine] = useState(0);
  const [play, setPlay] = useState<Play>({ tick: 0, there: false, playing: !calm, speed: 1 });
  const [card, setCard] = useState(() => matchMedia("(min-width: 1000px)").matches);
  const [desk, setDesk] = useState(() => matchMedia("(min-width: 1000px)").matches), [market, setMarket] = useState(""), [replay, setReplay] = useState(false); // Verex 홀의 거래 창구: 열려 있는지, 고른 시장, 그리고 지어낸 다시 보기로 바꿨는지
  const [order, setOrder] = useState<Order | null>(null); // 카페에서 시킨 것
  const [trouble, setTrouble] = useState<Bi | null>(null); // 값을 못 치른 까닭
  const [cafeAt, setCafeAt] = useState<CafeAt>("");
  const [call, setCall] = useState(-1), [sitting, setSitting] = useState(-1); // 카페에서 같이 앉을 사람을 골랐고 아직 주문하지 않은 탁자 (로봇이 그리로 온다)와, 지금 앨리스가 앉아 있는 탁자
  const robot = useRef({ ...ROBOT_HOME }), robotSays = useRef<BubbleFollow | null>(null), cardAt = useRef<BubbleFollow | null>(null); // 카페 로봇의 자리와 말풍선, 토끼의 카드
  const done = useRef<Set<string>>(new Set()); // 이 브라우저에서 해 본 일 (nearby.ts)
  useEffect(() => { done.current = readDone(); }, []);
  const did = useCallback((id: string) => { if (done.current.has(id)) return; done.current = new Set(done.current).add(id); writeDone(done.current); }, []);
  const [agora, setAgora] = useState(!!begin.view.agora); // 아고라의 탁자에 앉아 있는지
  const player = useTalk(lang, owner), { talk, now, open: started, picked, step: onStep, back: toList, again, pick: pickTopic, speak, thinking, typing, setTyping, adding } = player, bubble = useRef<Follow | null>(null);
  const [small, setSmall] = useState(() => matchMedia(SMALL).matches);
  useEffect(() => { const m = matchMedia(SMALL), on = () => setSmall(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const [asking, setAsking] = useState(""); // 물음판이 떠 있는 이 (npcs.ts 의 key)
  const folk = useRef<Folk>({ jay: { x: JAY[0], z: JAY[1], h: 2.6, w: 0.35 } }), askFollow = useRef<AskFollow | null>(null);
  const [models, setModel] = useModels(offered), npc = npcOf(asking), asker = useAsk(asking, lang, models);
  const answering = !!asker.now || !!(npc && introOf(npc, asker.turns, lang)); // 상자가 상대 쪽에 있다: 답하는 동안과, 에이전트가 먼저 말하는 동안
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches);
  useEffect(() => { const m = matchMedia(PHONE), on = () => setPhone(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);

  const room = inside ? ROOMS[inside.key] : null;
  const place = inside ? null : placeOf(near) ?? null; // 지금 서 있는 문
  const exhibit = room?.spots.find((s) => s.key === spot);
  const speaker = talk && now >= 0 ? talk.lines[now] : undefined, voice = thinking || speaker?.key || ""; // 아고라에서 지금 말하는, 또는 말을 고르는 이

  /** Through a door: into a building, or back out to the square in front of it. */
  const indoors = useRef(!!inside); indoors.current = !!inside;
  const next = useRef<Todo | null>(null), todo = useRef<(t: Todo) => void>(() => {}); // 건물 안에서 고른 할 일은 나온 뒤에 한다
  const pass = useRef(false), soon = useRef(false), timers = useRef<number[]>([]);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);
  const calls = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []); // 예약해 둔 일을 모두 거둔다
  useEffect(() => calls, [calls]);
  /** Up from the table. The camera goes back behind Alice, still looking north, so ▲ keeps its meaning. */
  const offAgora = useCallback(() => { const v = view.current, w = walker.current; if (v.agora) { v.agora = false; w.seat = w.chair = undefined; setAgora(false); setTyping(false); } }, [setTyping]);
  const swap = useCallback((p: Place, into: boolean) => {
    const s = spotOf(p.key, into);
    if (into) soon.current = false;
    Object.assign(walker.current, s.walker, { path: [], face: undefined, turn: undefined, into: undefined, meet: undefined, ask: undefined, chair: undefined, seat: undefined, ride: undefined, then: undefined, busy: false, fresh: true }); view.current = { ...s.view }; lift.riding = false;
    if (into) { did(`enter:${p.key}`); setHelp(false); }
    setOrder((o) => (o && settling(o) ? { ...o, stage: "making" } : o)); // 값을 내다가 건물로 들어갔으면, 시킨 것은 그대로 만든다
    setAgora(false); setAsking(""); setSheet("square"); setOut(""); setReplay(false); setMarket(""); folk.current.barista = undefined; setInside(into ? p : null); setNear(""); setFaced(false); setSpot(""); setLine(0); setGenie(false); setReady(false); setSitting(-1);
  }, [did]);
  const leave = useCallback((p: Place) => {
    if (pass.current) { soon.current = true; return; } // 방이 나타나는 동안 누른 것은 다 나타난 뒤에 듣는다
    pass.current = true;
    if (calm) swap(p, false); else { setFade(true); later(() => swap(p, false), 230); }
  }, [calm, later, swap]);
  /** At a shop's open front: Alice walks on in, and the room fades in. */
  const onDoor = useCallback((key: string) => {
    const p = placeOf(key)!, w = walker.current;
    if (pass.current) return;
    pass.current = true; calls();
    if (calm) { swap(p, true); return; }
    w.busy = true; w.path = [sill(p)]; w.face = w.turn = w.into = undefined;
    later(() => setFade(true), 180); later(() => swap(p, true), 430);
  }, [calm, calls, later, swap]);
  const onReady = useCallback(() => {
    pass.current = false; setFade(false); setReady(true);
    if (soon.current) { soon.current = false; if (inside) leave(inside); }
    if (!inside && next.current) { const t = next.current; next.current = null; todo.current(t); }
  }, [inside, leave]);
  /** Open a real page. The address remembers this spot first, so Back returns to it. */
  const remember = useCallback((p: { key: string }, into: boolean) => {
    calls(); pass.current = false; walker.current.busy = false; setFade(false);
    window.history.replaceState(null, "", `${engine ? WONDERLAND_PLUS : LANDING}?${into ? "in" : "at"}=${p.key}`);
  }, [calls, engine]);

  useEffect(() => { if (ready) void came(lang); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- 들어온 것은 한 번만 알린다

  /** Can she be sent somewhere now? Not while she walks into a building, nor on the lift. */
  const canGo = useCallback(() => !pass.current && !walker.current.ride, []);
  /** Alice walks to a spot, the short way round whatever is between. To the other level, up or down the high hill, she takes the lift and then goes on, or walks when that is quicker.
   *  `by`: the lift, or going on foot, was asked for. */
  const walkTo = useCallback((x: number, z: number, face?: number, into?: string, turn?: number, meet?: [number, number], by?: "lift" | "foot" | "camino") => {
    if (!canGo()) return;
    offAgora();
    const w = walker.current, to = toGround(x, z), top = onTop(w.x, w.z), goal: Goal = { face, into, turn, meet }, other = top !== onTop(...to), foot = other && by !== "lift" ? hike([w.x, w.z], to) : undefined, over = other && !(foot && (by === "foot" || metres([w.x, w.z], foot) < byLift([w.x, w.z], to, top)));
    w.ask = w.chair = w.seat = undefined; // 앉아 있었으면 일어나서 간다
    w.path = by === "camino" && top ? toSantiago([w.x, w.z]) : !over && foot ? foot : route([w.x, w.z], over ? pad(top) : to);
    w.then = over ? { to, ...goal } : undefined;
    Object.assign(w, over ? { face: undefined, into: "lift", turn: undefined, meet: undefined } : goal);
  }, [offAgora, canGo]);
  /** To the Agora: the camera goes there at once, and Alice walks to her own chair at the table and sits down. From far off, or from the top of the hill, she is there at once. */
  const toAgora = useCallback(() => {
    const v = view.current, w = walker.current, [x, z] = toGround(...AGORA.stand), far = Math.hypot(w.x - x, w.z - z);
    if (!canGo() || v.agora) return;
    Object.assign(v, { agora: true, to: AGORA.turn, front: false, out: undefined, lift: 0, zoom: 0, wide: false }); setAgora(true); setAsking(""); setGenie(false); did("agora");
    w.face = w.turn = w.into = w.meet = w.ask = w.seat = w.then = undefined; w.chair = { ...HERS }; w.path = [];
    if (far > 75 || onTop(w.x, w.z)) { w.x = x; w.z = z; } else if (far > 0.3) w.path = route([w.x, w.z], [x, z]);
  }, [did, canGo]);
  /** Alice has said her line, or thought better of it: the keys go back to the game. */
  const doneTyping = useCallback(() => { setTyping(false); stage.current?.focus({ preventScroll: true }); }, [setTyping]);
  /** Somebody at the Agora was clicked, from near or far: they speak. For Alice the line opens where the visitor types what she says. */
  const onSpeak = useCallback((who: string) => { toAgora(); void speak(who); }, [toAgora, speak]);
  const onTopic = useCallback((id: number) => { toAgora(); pickTopic(id); }, [toAgora, pickTopic]);
  const enter = useCallback((p: Place) => walkTo(...doorOf(p), p.turn, p.key), [walkTo]);
  /** A click on Alice: at the Agora the visitor can speak as her. Says whether the click is used up. */
  const onHer = useCallback(() => { if (!view.current.agora) return false; void speak(ALICE.key); return true; }, [speak]);
  const onOver = useCallback((gate: string) => { if (stage.current) stage.current.dataset.gate = gate; }, []);
  const onGround = useCallback((x: number, z: number) => { if (!view.current.agora || !inAgora(x, z)) walkTo(x, z); }, [walkTo]); // 아고라 안에서 그 바닥을 누르면 그대로 있는다
  const onBuilding = useCallback((p: Place) => walkTo(...doorOf(p), p.turn), [walkTo]);
  /** To a lookout. The one where the field path opens is the lift's own, so she always rides up to it, and the two at the ends of the ways up she walks to. */
  const toView = useCallback((key: Outlook["key"]) => {
    const by = key === "camino" ? "lift" : key === "santiago" ? "camino" : key === "sea" ? undefined : "foot";
    walkTo(...VIEWS.find((v) => v.key === key)!.at, undefined, undefined, undefined, undefined, by);
  }, [walkTo]);
  /** Up or down with the lift, whichever way it goes from here. */
  const onLift = useCallback(() => { if (onTop(walker.current.x, walker.current.z)) walkTo(...START, undefined, undefined, undefined, undefined, "lift"); else toView("camino"); }, [walkTo, toView]);
  /** A click on any part of the lift, from wherever she is: she walks to it, gets on and rides to the other level. */
  const board = useCallback(() => walkTo(...pad(onTop(walker.current.x, walker.current.z)), undefined, "lift"), [walkTo]);
  const onView = useCallback((key: Outlook["key"] | "") => { setOut(key); if (key) did(`view:${key}`); }, [did]);
  // Jay, 토끼, 에이전트를 누르면 (jay, 2026-12-23: "when click the NPC like Jay, or Rabbit, or Agent, Alice goes in front of them", 다시
  // "Alice goes to the front of the character face to face while being ready to start conversation"): 그가 보는 쪽으로 한 걸음 남짓 앞까지
  // 걸어가 얼굴을 마주 보고 선다. 카메라는 둘을 거의 옆에서, 앨리스가 왼쪽에 오게 본다. 다 오면 그 자리에서 물음판이 뜬다
  /** Alice walks up to `who`, standing at x, z and looking the way `turn` says, and stops `gap` metres in front of them, face to face. Then their questions open. */
  const meet = useCallback((who: string, x: number, z: number, turn: number, gap = 1.7) => {
    if (!canGo()) return;
    const [ax, az] = toGround(x + Math.sin(turn) * gap, z + Math.cos(turn) * gap), line = Math.atan2(ax - x, az - z);
    walkTo(ax, az, line + SIDE, undefined, line + Math.PI, [x, z]);
    walker.current.ask = who;
  }, [walkTo, canGo]);
  const meetJay = useCallback(() => meet("jay", JAY[0], JAY[1], JAY_TURN), [meet]);
  /** In a room, Alice walks up to the payment agent, which stands still and waits for her. */
  const meetIn = useCallback((who: string, x: number, z: number, turn: number) => {
    const w = walker.current;
    w.path = [[x + Math.sin(turn) * 1.7, z + Math.cos(turn) * 1.7]]; w.turn = turn + Math.PI; w.ask = who;
    if (w.x > x) w.path.unshift([x + 0.3, z + 1.75]); // 오른쪽에서 오면 앞으로 돌아서 간다
  }, []);
  /** A board in the hall was pressed: its market opens at the desk. */
  const onMarket = useCallback((slug: string) => { setMarket(slug); setDesk(true); }, []);
  const meetPayer = useCallback(() => meetIn("payer", trader.current.x, trader.current.z, -0.7), [meetIn]);
  // 작은 토끼 가이드는 처음부터 앨리스의 어깨에 타고 함께 다닌다. 분수 앞의 큰 토끼와 "어깨에 태우고 다니기" 버튼은 없앴다 (jay, 2026-12-27: "저 토끼 없애주고, 그냥 처음부터 작은 토끼 가이드를
  // 기본적으로 같이 다니도록 하자. 그럼 \"어깨에 태우고 다니기\"도 지우고"). 어깨의 토끼는 언제 눌러도 그 자리에 있고 카드만 뜬다 (genie.tsx)
  const [genie, setGenie] = useState(false), [hello, setHello] = useState(false);
  // 토끼의 카드. 누구와 말하는 동안에는 물러난다. 폰에서는 저절로 뜬 첫 인사가 문의 안내나 카페 메뉴를 덮지 않게 하고, 눌러서 부른 카드는 어디서든 뜬다
  const popped = genie && !asking && !agora && !(phone && hello && (place || cafeAt)), shown = useRef(popped); shown.current = popped;
  /** What the rabbit has to say about the room she is in, a line at a time (`line`), while nothing else in it has her attention and its card is closed. */
  const told = inside ? GUIDES[inside.key].lines : [], telling = !spot && !asking && !popped && line < told.length;
  const onGenie = useCallback(() => { offAgora(); setHello(false); setAsking(""); setGenie(!shown.current); }, [offAgora]);
  const purse = useTownWallet(popped || !!cafeAt || inside?.key === "verex"); // 카드를 열거나, 카페나 Verex 홀에 들어설 때 지갑을 찾아 잔액을 읽는다
  const fairy = useMemo(() => new THREE.Vector3(), []), her = useMemo(() => new THREE.Vector3(), []), [gift, setGift] = useState<CoinRun | null>(null);
  /** The JYVE the rabbit gives, as coins flying down from it into Alice's cross-body bag. */
  const onGift = useCallback(() => setGift({ id: Date.now(), n: GIFT, from: () => fairy, to: () => her.copy(bag.mouth as THREE.Vector3) }), [fairy, her]);
  const closeGenie = useCallback(() => { setGenie(false); stage.current?.focus({ preventScroll: true }); }, []);
  // 카페 로봇도 Jay 나 토끼처럼 만난다: 제자리(카운터 바로 앞)에서 광장을 보는 로봇 앞 1.7 m(CAFE.order)에 서서 얼굴을 마주 본다. 로봇은 거기서 누구와 앉을지 묻는다
  // (jay, 2026-12-23: "카페 에이전트를 만날때 정면에서 마주하도록 해")
  const onCafe = useCallback(() => meet("barista", CAFE.home[0], CAFE.home[1], CAFE.look), [meet]);
  const onAsk = useCallback((k: string) => setAsking(k), []);
  /** Close the questions and give the keys back to the game. */
  const closeAsk = useCallback(() => { setAsking(""); stage.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (asking && asker.now) did(`ask:${asking}`); }, [asking, asker.now, did]);
  // 카드가 떠 있는 동안, 앨리스가 걸어가면 "지금 여기"와 할 일도 따라 바뀐다
  const ordered = useRef(order); ordered.current = order;
  const [here, setHere] = useState<Nearby | null>(null);
  useEffect(() => {
    if (!popped) return;
    const look = () => { const n = inside ? within(inside, done.current) : nearby(walker.current, folk.current, ordered.current, done.current), same = (x: Nearby) => x.key + x.todo.map((t) => t.id).join(); setHere((o) => (o && same(o) === same(n) ? o : n)); };
    look(); const id = setInterval(look, 300);
    return () => clearInterval(id);
  }, [popped, inside]);
  const onFairy = useCallback((on: boolean) => { if (stage.current) stage.current.dataset.rabbit = on ? "1" : ""; }, []);
  const orders = useRef(0);
  /** News about the money of order `id`. It moves the order on only while it is still about the money: late news never takes back what the robot is already making. */
  const change = useCallback((id: number, to: Partial<Order>) => setOrder((o) => (o?.id === id ? { ...o, ...to, stage: settling(o) ? to.stage ?? o.stage : o.stage } : o)), []);
  /** Alice walks to the chair opposite one of the four at the café and sits down. When she is there the box of `then` opens: theirs, or the robot's, who has come to take the order. */
  const sitWith = useCallback((i: number, then = GUESTS[i].key) => {
    if (!canGo()) return;
    const { at, chair, guest: g } = seatAt(i), w = walker.current;
    walkTo(...at, 0, undefined, chair.heading, [g.x, g.z]); // 카메라는 남쪽에 선다. 여기서는 어느 탁자에서도 로봇과 가판대가 두 사람을 가리지 않는다
    w.chair = { ...chair }; w.ask = then;
  }, [canGo, walkTo]);
  /** One of the four was chosen. She sits down with them, and they talk at once if her order is on its way or on the table there. If not, the robot comes to the table and takes it first: nobody talks with them without ordering. */
  const onGuest = useCallback((i: number) => {
    if (!canGo()) return;
    const o = ordered.current, w = walker.current;
    if (o && (settling(o) || o.stage === "making" || o.stage === "bringing" || (o.stage === "served" && o.table === i))) {
      if (o.table !== i) setOrder((x) => (x?.id === o.id ? { ...x, table: i } : x));
      if (settling(o)) return; // 값을 내는 중이면 다 내고 이 사람에게 간다
      if (satAt(w, i)) setAsking(GUESTS[i].key); else sitWith(i);
      return;
    }
    setOrder((x) => (x?.id === o?.id && x?.stage === "served" ? { ...x, stage: "done" } : x)); setTrouble(null); setCall(i);
    if (satAt(w, i)) w.ask = "barista"; else sitWith(i, "barista");
  }, [canGo, sitWith]);
  const onLeft = useCallback((i: number) => setCall((c) => (c === i ? -1 : c)), []); // 그 사이 다른 자리를 골랐으면 그대로 둔다
  /** An order at the café, a drink and a cake, from the chair where Alice sits. Choosing the second of the two pays for both: the JYVE leaves her wallet while the coins fly into the robot beside her.
   *  Short of JYVE, the rabbit gives her some first. */
  const onOrder = useCallback(async (item: string) => {
    const price = mealOf(item)?.price ?? 0, w = walker.current, id = ++orders.current, table = call;
    if (table < 0) return;
    setAsking(""); setTrouble(null);
    const rich = !!purse.money && Number(purse.money.jyve) >= price && Number(purse.money.eth) > 0; // 가진 것을 알고 넉넉하면 곧바로 동전이 날아간다
    setOrder({ id, item, table, stage: rich ? "paying" : "checking" }); setCall(-1);
    const stop = (why: Bi) => { setOrder((o) => (o?.id === id ? null : o)); setTrouble(why); if (satAt(w, table)) { setCall(table); w.ask = "barista"; } }; // 그 자리에 있으면 메뉴가 다시 뜬다
    let r = await purse.pay(item);
    if (!r.ok && r.why === "short") {
      change(id, { stage: "gift" });
      const g = await purse.fund();
      if (!g.ok) { const why = whyNot(g.why); stop(bi(`You're short of JYVE. ${why.en}`, `JYVE가 모자라요. ${why.ko}`)); return; }
      onGift(); await new Promise((next) => setTimeout(next, calm ? 0 : flight(GIFT) * 1000));
      change(id, { stage: "paying" });
      r = await purse.pay(item);
    }
    if (r.ok) change(id, { stage: "paying", hash: r.hash });
    else if (r.why === "off") change(id, { stage: "making", free: true });
    else stop(r.why === "refused" ? bi("Your wallet didn't sign the payment. Choose again when you're ready.", "지갑이 지불에 서명하지 않았어요. 준비되면 다시 골라 주세요.") : r.why === "unconfirmed" ? bi("I can't tell yet whether your payment arrived. Check your JYVE before choosing again.", "값이 들어왔는지 아직 확인이 안 돼요. JYVE 잔액을 보고 다시 골라 주세요.")
      : bi("The payment didn't go through. Please choose again in a moment.", "값이 치러지지 않았어요. 잠시 뒤에 다시 골라 주세요."));
  }, [purse, calm, change, onGift, call]);
  const paying = settling(order) || !!gift;
  useEffect(() => { bag.open = paying; return () => { bag.open = false; }; }, [paying]); // 돈이 오가는 동안 크로스백의 뚜껑을 연다 (bag.tsx)
  const onStage = useCallback((stage: Order["stage"]) => setOrder((o) => (o && o.stage !== stage ? { ...o, stage } : o)), []);
  const onLanded = useCallback(() => change(orders.current, { landed: true }), [change]);
  // 동전이 다 들어가고 지불도 블록에 들어갔으면 만들기 시작하고, 앞에 앉은 사람의 물음판이 뜬다. 그 사이 다른 사람을 골랐으면 그리로 옮겨 앉고, 일어나서 갔으면 그대로 둔다
  const paid = order?.stage === "paying" && order.landed && order.hash, making = order?.stage === "making", table = order?.table ?? 0;
  useEffect(() => { if (paid) onStage("making"); }, [paid, onStage]);
  useEffect(() => {
    if (!making) return;
    did("order");
    const w = walker.current, v = view.current;
    if (!w.seat || v.agora) return;
    if (satAt(w, table)) setAsking(GUESTS[table].key); else sitWith(table);
  }, [making, table, sitWith, did]);
  /** A line of the rabbit's to-do list. From inside a building she goes out first, and does it once she is on the square (onReady). */
  const onTodo = useCallback((t: Todo) => {
    if (indoors.current && inside) { next.current = t; setGenie(false); leave(inside); return; }
    const w = walker.current, p = t.key ? folk.current[t.key] : undefined;
    if (t.act === "enter") enter(placeOf(t.key!)!); else if (t.act === "view") toView(t.key as Outlook["key"]); else if (t.act === "agora") toAgora();
    else if (t.act === "cafe" || t.key === "barista") onCafe(); else if (t.key === "jay") meetJay(); else if (p) meet(t.key!, p.x, p.z, Math.atan2(w.x - p.x, w.z - p.z));
    if (phone) setGenie(false);
  }, [enter, toView, toAgora, onCafe, meetJay, meet, phone, inside, leave]);
  todo.current = onTodo;
  const onCafeAt = useCallback((at: CafeAt) => { setCafeAt(at); setTrouble(null); if (!at) setOrder((o) => (o?.stage === "done" ? null : o)); }, []); // 다 먹고 카페를 나서면 상을 치운다
  const onMove = useCallback(() => { setMoved(true); if (phone) setGenie(false); }, [phone]); // 폰에서는 카드가 화면을 많이 가리므로, 걷기 시작하면 닫는다
  const onSpot = useCallback((k: string) => setSpot(k), []);
  const onThere = useCallback(() => setPlay((p) => ({ ...p, there: true })), []);
  const onNext = useCallback(() => setPlay((p) => ({ ...p, tick: (p.tick + 1) % RUN.length, there: false })), []);

  useEffect(() => { opened = true; if (window.location.search) window.history.replaceState(null, "", window.location.pathname); }, []); // 부탁받은 자리는 한 번만 쓴다
  useEffect(() => { stage.current?.focus({ preventScroll: true }); return () => { document.body.style.cursor = ""; }; }, []);
  // 누른 단추가 화면에서 사라지면(작은 지도, 물음 단추) 글쇠가 갈 곳을 잃는다. 그때는 게임이 받는다
  useEffect(() => { if (document.activeElement === document.body) stage.current?.focus({ preventScroll: true }); }, [asking, asker.now?.q, asker.now?.state]);
  useEffect(() => { if (kit === "here") setNightGlass(night); }, [night, kit]);
  useEffect(() => onWheel(stage.current!, view, () => (indoors.current ? FAR : FAR_OUT)), []);

  // 방에 들어서면 어깨의 토끼가 그곳 이야기를 한 마디씩 하고, 다 하면 상자를 거둔다. 직접 넘기면 거기서부터 다시 센다. 다른 것 곁에 서 있는 동안에는 기다렸다가 이어서 말한다
  const nextLine = useCallback(() => setLine((l) => l + 1), []);
  useEffect(() => { if (!telling) return; const id = setTimeout(nextLine, 6500); return () => clearTimeout(id); }, [telling, line, nextLine]);
  const skip = asking ? null : agora ? () => onStep(1) : telling ? nextLine : null; // 스페이스가 하는 일

  const press = (code: string, on: boolean) => { const w = walker.current; if (on) { w.keys.add(code); offAgora(); } else w.keys.delete(code); w.fresh = true; };
  const down = (e: KeyboardEvent) => {
    if (MOVES[e.code] && !(e.target instanceof HTMLInputElement) && !(e.target as Element).closest("[data-scroll]") && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.repeat) press(e.code, true); return; }
    if (npc && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.nativeEvent.isComposing) { // 물음판: 숫자로 고르고 Esc 로 닫는다. 판의 단추에 초점이 있어도 된다
      const typing = e.target instanceof HTMLInputElement && e.target.type === "text", four = /^[1-4]$/.test(e.key) && !typing ? stage.current?.querySelectorAll<HTMLButtonElement>(".jt-ask-four button") : undefined;
      if (e.key === "Escape") { e.preventDefault(); closeAsk(); return; }
      if (four?.length) { e.preventDefault(); four[Number(e.key) - 1]?.click(); return; } // 화면에 보이는 그 질문을 누른 것과 같다
    }
    if (e.key === "Escape" && trace >= 0) { e.preventDefault(); setTrace(-1); stage.current?.focus(); return; }
    if (e.key === "Escape" && hint) { e.preventDefault(); setHelp(false); stage.current?.focus(); return; }
    if (e.target !== stage.current) return; // 단추에 초점이 있을 때는 단추가 받는다
    if (e.key === " ") { e.preventDefault(); if (!e.repeat) { if (agora && e.shiftKey) onStep(-1); else skip?.(); } return; }
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const called = agora && talk ? [ALICE, ...talk.agents][Number(e.key) - 1] : undefined; // 아고라에서는 숫자가 말할 이를 고른다. 앉은 차례대로 왼쪽부터다
    if (called) { e.preventDefault(); onSpeak(called.key); return; }
    if (agora && e.code === "KeyO") { if (player.mine && started) return; e.preventDefault(); remember({ key: "agora" }, false); router.push("/agora"); return; }
    if (agora && e.key === "Enter") { e.preventDefault(); if (started) toList(); else if (picked !== undefined) pickTopic(picked); return; } // 고른 주제를 시작하고, 이야기 중이면 목록으로 돌아간다
    if (agora && e.code === "KeyN") { e.preventDefault(); if (started) toList(); adding(); return; } // 목록에 더할 질문을 적는다
    if (agora && e.code === "KeyR" && started) { e.preventDefault(); void again(); return; }
    const p = inside ?? place;
    if (e.key === "Enter" && place && !asking) { e.preventDefault(); enter(place); }
    else if (e.key === "Enter" && inside && exhibit?.href) { e.preventDefault(); remember(inside, true); router.push(exhibit.href); }
    else if (e.code === "KeyO" && p) { e.preventDefault(); remember(p, !!inside); router.push(p.href); }
    else if (e.key === "Escape" && popped) { e.preventDefault(); closeGenie(); }
    else if (e.key === "Escape" && inside) { e.preventDefault(); leave(inside); }
    else if (e.key === "Escape" && agora) { e.preventDefault(); offAgora(); }
  };
  const up = (e: KeyboardEvent) => { if (MOVES[e.code]) press(e.code, false); };

  // 끌면 둘러본다
  const look = (e: ReactPointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof HTMLCanvasElement) || view.current.agora || walker.current.ride?.stage === "ride") return; // 아고라에 앉아서나 리프트를 타고서는 돌아보지 않는다
    let x = e.clientX, y = e.clientY;
    const id = e.pointerId, v = view.current;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      v.to = v.yaw = v.yaw - (m.clientX - x) * 0.005;
      v.lift = Math.min(1, Math.max(-0.12, v.lift + (m.clientY - y) * 0.003));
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
  // 앨리스의 말을 적는 풍선에서는 단추만 그렇게 하고, 글자를 눌러도 커서는 적던 칸에 남는다
  const backToGame = (e: ReactMouseEvent) => {
    const hit = e.target as Element; if (!e.detail || hit.closest("input[type=text]")) return;
    const line = hit.closest("button") ? null : hit.closest(".jt-bubble[data-typing]")?.querySelector("input");
    (line ?? stage.current)?.focus({ preventScroll: true });
  };

  const sky = inside ? (night ? "#171a2e" : "#efe6da") : horizon(night);
  const hall = inside?.key === "verex", trading = hall && replay; // 홀에서는 진짜 시장을 사고판다. 거래 기록과 재생 막대는 지어낸 다시 보기를 눌렀을 때만
  const tx = (b: Bi) => pick(lang, b.ko, b.en), zones = useMemo(() => Object.fromEntries(ZONES.map((q) => [q.key, pick(lang, q.name.ko, q.name.en)])) as Record<Zone, string>, [lang]);
  const hint = !inside && !agora && help;
  const canTrace = !inside && !agora && !asking && !popped && !cafeAt && !place && sheet === "square";
  const story = canTrace ? trace : -1;
  useEffect(() => { if (!canTrace) setTrace(-1); }, [canTrace]);
  /** The way to the real page, on every door and in every room. */
  const site = (p: Place, into: boolean) => <>
    <Link href={p.href} className="jt-go" data-kind="site" onClick={() => remember(p, into)}><span>{p.here ? tx(p.here) : pick(lang, "실제 사이트 열기", "Open the real site")}{"\u00a0"}↗</span> <kbd>O</kbd></Link>
    {p.also?.map((x) => <Link key={x.href} href={x.href} className="jt-go" data-kind="site" onClick={() => remember(p, into)}><span>{tx(x.text)}{"\u00a0"}↗</span></Link>)}
  </>;

  return (
    <div ref={stage} className="jt-stage" data-engine={engine ?? "three"} data-table={sitting >= 0 ? GUESTS[sitting].key : undefined} tabIndex={0} role="application" data-agora={agora || undefined} data-voice={(agora && voice) || undefined} data-near={near} data-in={inside?.key ?? ""} data-spot={spot} data-ready={ready ? "1" : undefined} data-time={night ? "night" : "day"} data-out={out || undefined} data-asking={asking || undefined} data-order={order?.stage}
      aria-label={pick(lang, "원더랜드. 방향키로 걷습니다. 건물 앞에서 Enter 를 누르면 안으로 들어가고, O 를 누르면 실제 사이트가 열립니다. 안에서는 Esc 로 나옵니다. 광장 북쪽의 통로로 나가면 토끼 언덕을 오르는 리프트가 있고, 그 앞에 서면 탑니다. 같은 통로 끝에서 시작하는 비탈길로 걸어서 오를 수도 있습니다. 언덕 위에서는 순례자들에게 말을 걸 수 있습니다. 남쪽으로 가면 바닷가입니다. 누군가의 곁에 멈추면 네 가지 질문이 뜨고, 1에서 4까지의 숫자로 고릅니다. 아고라에서는 Enter로 고른 주제를 시작하거나 목록으로 돌아가고, 스페이스로 다음 말이나 주제를, Shift와 스페이스로 앞의 것을 봅니다. 숫자 1은 앨리스의 말을 적는 칸을 열고, 2부터는 말할 에이전트를 고릅니다. N은 주제 목록에 더할 질문을 적는 칸을 열고, R로 대화를 다시 시작합니다.", "Wonderland. Walk with the arrow keys. At a building, press Enter to go inside or O to open the real site. Inside, Escape takes you back out. The passage at the north of the square leads to a lift up Rabbit Hill: step up to it to ride. You can also walk up, on the winding path that starts at the end of the same passage. Pilgrims walk on top, and you can talk to them. South of the square is the beach. Stop beside somebody and four questions appear: choose one with the keys 1 to 4. At the Agora, Enter starts the chosen topic or goes back to the list, Space moves to the next line or topic and Shift with Space to the one before, 1 opens the line where you type what Alice says, the numbers from 2 choose an agent to speak, N opens the line for a question of your own to add to the topics, and R starts the talk again.")}
      onKeyDown={down} onKeyUp={up} onPointerDown={look} onClick={backToGame} onWheel={() => setMoved(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) walker.current.keys.clear(); }}>
      <Canvas shadows="percentage" flat dpr={[1, small ? 1.5 : 2]} camera={{ fov: 52, near: 0.5, far: 900, position: [begin.walker.x, 4.7, begin.walker.z + 11.5] }}>
        {engine && onPlayer && <UnityView sceneReady={sceneReady} onPlayer={onPlayer} />}
        <color attach="background" args={[sky]} />
        <fog attach="fog" args={[sky, inside ? 150 : 46, inside ? 520 : 420]} />
        {/* 밤이라도 방 안에는 등불이 켜져 있다 */}
        <ambientLight color={inside ? (night ? "#ffdcae" : "#ffffff") : night ? "#adc2ff" : "#f7f6ff"} intensity={inside ? (night ? 1.25 : 1.7) : night ? 0.69 : 0.92} />
        <hemisphereLight args={inside ? (night ? ["#7f90e6", "#3a3f66", 0.3] : ["#dff1ff", "#cdbb95", 0.9]) : night ? ["#92aeff", "#955883", 0.72] : ["#ceeaff", "#ffdbab", 1.24]} />
        <Sun walker={walker} view={view} night={night} inside={!!inside} />
        {kit !== "here" ? null : inside && room ? (
          <Inside place={inside} room={room} walker={walker} view={view} stage={stage} near={spot} onSpot={onSpot} onLeave={() => leave(inside)} onReady={onReady} onMove={onMove}
            follow={askFollow} answering={answering} cardAt={cardAt} onAsk={onAsk}
            ctx={{ lang, night, calm, facts, play, trader, onThere, onNext, asking, alice: walker, onPayer: meetPayer, replay, picked: market, onMarket }} />
        ) : (<>
          <Land night={night} still={calm} names={zones} onPick={onGround} onLift={board} />
          <Fountain night={night} still={calm} />
          {story >= 0 && <TradeArc key={story} step={story} still={calm} />}
          {PLACES.map((p) => <Building key={p.key} p={p} lang={lang} near={p.key === near} read={faced && p.key === near} onPick={onBuilding} onGate={enter} onOver={onOver} />)}
          <Jay at={[JAY[0], 0, JAY[1]]} turn={JAY_TURN} still={calm} chatter={asking ? undefined : `👋 ${pick(lang, "안녕하세요, 저는 제이예요.", "Hello, I'm Jay.")}`} asked={asking === "jay"} saying={asking === "jay" && asker.now?.state === "say"} alice={walker} onPick={meetJay} />
          <Cafe lang={lang} walker={walker} order={order} call={call} still={calm} asking={asking} answer={asker.now?.state} sitting={sitting} folk={folk} robot={robot} onStage={onStage} onLanded={onLanded} onWhere={onCafeAt} onBarista={onCafe} onGuest={onGuest} onSit={setSitting} onLeft={onLeft} />
          <Agora player={player} owner={owner} lang={lang} close={agora} still={calm} onSpeak={onSpeak} onTopic={onTopic} onUse={toAgora} />
          {ZONES.map(({ key, color, bot }) => <Stroller key={bot} id={bot} {...PATROL[key]} color={color} still={calm} asked={asking === bot} alice={walker} folk={folk} onPick={meet} />)}
          <Pilgrims still={calm} asking={asking} saying={asker.now?.state === "say"} alice={walker} folk={folk} onPick={meet} />
          <World walker={walker} view={view} stage={stage} signs={signs} me={me} calm={calm} onFaced={setFaced} onNear={setNear} onReady={onReady} onMove={onMove} onDoor={onDoor} onHer={onHer} onSheet={setSheet} onView={onView} folk={folk} asking={asking} answering={answering} follow={askFollow} robotSays={robotSays} cardAt={cardAt} onAsk={onAsk}
            bubble={bubble} onAgora={toAgora} />
          <Sky night={night} still={calm} />
        </>)}
        {/* 토끼는 광장에서도 건물 안에서도 어깨에 타고 있다 */}
        {kit === "here" && <><GenieRabbit walker={walker} out={popped && hello} talking={!!asking} calm={calm} spot={fairy} onOver={onFairy} onPick={onGenie} /><Coins run={gift} calm={calm} onDone={() => setGift(null)} /></>}
      </Canvas>

      {engine === "loading" ? <div className="jt-wait jt-unity-wait" role="status">
        <span>{pick(lang, "원더랜드+를 열고 있어요…", "Opening Wonderland+…")}</span>
      </div> : kit !== "here" && <p className="jt-wait" role="status">{pick(lang, "광장을 짓고 있어요…", "Building the square…")}</p>}
      <div className="jt-fade" data-on={fade || undefined} aria-hidden />
      {popped && here && <GeniePanel lang={lang} models={models} hello={hello} room={inside ? guideKey(inside.key) : undefined} here={here} purse={purse} spot={fairy} walker={walker} calm={calm} follow={cardAt} onTodo={onTodo} onGift={onGift} onClose={closeGenie} />}

      {telling && <GuideBubble lang={lang} text={told[line]} spot={fairy} walker={walker} calm={calm} follow={cardAt} onNext={nextLine} onAsk={onGenie} />}

      {npc && <AskBoard key={npc.key} npc={npc} asker={asker} models={models} follow={askFollow} phone={phone} calm={calm} lang={lang} onClose={closeAsk} only={npc.key === "barista" && call >= 0}
        offer={npc.key === "barista" ? { text: cafeHello(lang, trouble, call), body: call >= 0 ? <CafeMenu has={purse.off ? undefined : purse.money?.jyve} lang={lang} onOrder={onOrder} /> : <CafeSeats lang={lang} onGuest={onGuest} /> } : npc.guest && npc.hello ? { text: tx(npc.hello), body: null } : undefined} />}

      {agora && !small && talk && typing && <AliceBubble player={player} owner={owner} lang={lang} color={toneOf(ALICE.key, talk.agents)} at={headOf(ALICE.key, talk.agents)} follow={bubble} onClose={doneTyping} />}
      {agora && !small && talk && voice && !typing && <Bubble who={!thinking ? speaker!.who : talk.agents.find((a) => a.key === thinking)?.shown ?? pick(lang, ALICE.nameKo, ALICE.name)} text={thinking ? "…" : speaker!.text} aim={thinking ? "" : speaker!.aim} color={toneOf(voice, talk.agents)} at={headOf(voice, talk.agents)} walls={BETWEEN} follow={bubble} last={before(player)} lang={lang}
        note={thinking || !speaker!.other ? undefined : player.turning ? pick(lang, "옮기는 중…", "Translating…") : pick(lang, "영어 원문", "Written in Korean")} />}

      {!inside && !agora && <CafeBubble at={cafeAt} call={call} order={order} trouble={trouble} robot={robot} follow={robotSays} walker={walker} quiet={!!asking} onMenu={() => (call >= 0 ? onGuest(call) : onCafe())} lang={lang} />}

      {place && <DoorSigns at={signs} on={faced} place={place} lang={lang} enter={() => enter(place)} site={site(place, false)} />}

      <div className="jt-top">
        {!agora && (inside || cafeAt || out) && <span className="jt-where">{inside ? `${inside.icon} ${tx(inside.name)}` : cafeAt ? `☕ ${tx(CAFE_NAME)}` : `${OUTLOOKS[out as Outlook["key"]].icon} ${tx(OUTLOOKS[out as Outlook["key"]].name)}`}</span>}
        {agora && <div className="jt-doors">
          <button type="button" className="jt-go" data-kind="leave" onClick={offAgora}>🚶 {pick(lang, "앨리스에게 돌아가기", "Back to Alice")} <kbd>Esc</kbd></button>
          {!small && !typing && <button type="button" className="jt-go" data-kind="ask" onClick={() => void speak(ALICE.key)}>✏️ {pick(lang, "앨리스로 말하기", "Speak as Alice")} <kbd>1</kbd></button>}
          {!(player.mine && started) && <Link href="/agora" className="jt-go" data-kind="site" onClick={() => remember({ key: "agora" }, false)}><span>{pick(lang, "대화 전체 읽기", "Read the whole talk")}{"\u00a0"}↗</span> <kbd>O</kbd></Link>}{/* 방문자가 스스로 더한 질문은 그 페이지에 없다 */}
        </div>}
        {!inside && !agora && <div className="jt-doors">
          {sitting >= 0 && !asking && <button type="button" className="jt-go" data-kind="ask" onClick={() => onGuest(sitting)}>{order && order.stage !== "done" ? `💬 ${pick(lang, `${GUESTS[sitting].name.ko}에게 말 걸기`, `Talk with ${GUESTS[sitting].name.en.replace(/^The /, "the ")}`)}` : `☕ ${pick(lang, "주문하기", "Order")}`}</button>}
          {/* 처음에 뜨는 조작법은 걷기 시작하면 물러난다. 이 단추로 언제든 다시 본다 (jay, 2027-01-01: "요 기본 설명은 보여줄수 있도록 해줘") */}
          <button type="button" className="jt-go" data-kind="help" aria-expanded={hint} onClick={() => { setTrace(-1); setHelp(!hint); }}><b aria-hidden>?</b> <span>{pick(lang, "조작법", "How to play")}</span></button>
          <ModelPick offered={offered} now={models[0]?.id} onPick={setModel} lang={lang} />
          {canTrace && <button type="button" className="jt-go" data-kind="trace" aria-expanded={story >= 0} onClick={() => { setHelp(false); setTrace(story >= 0 ? -1 : 0); }}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><path d="M5 5h8a2.5 2.5 0 0 1 0 5H7a2.5 2.5 0 0 0 0 5h8" /><circle cx="4" cy="5" r="2"/><path d="m12 12 3 3-3 3" /></svg>
            {pick(lang, "거래 따라가기", "Trace a trade")}
          </button>}
        </div>}
        {inside && <div className="jt-doors">
          <button type="button" className="jt-go" data-kind="leave" onClick={() => leave(inside)}>🚪 {pick(lang, "나가기", "Leave")} <kbd>Esc</kbd></button>
          {site(inside, true)}
        </div>}
        {story >= 0 && <TradeStory lang={lang} step={story} select={setTrace} />}
        {hint && <span className="jt-hint">{touch
          ? pick(lang, "아래 단추로 걷고, 가게 앞을 누르면 들어가요. 누구든 누르면 물어볼 수 있어요. 북쪽 토끼 언덕은 빨간 리프트를 누르면 타고, 걸어서도 올라가요. 남쪽은 바다예요", "Walk with the pad, tap a shop's front to go in, or tap anyone to ask them something. Tap the red lift to ride up Rabbit Hill in the north, or walk up. The sea is to the south")
          : pick(lang, "방향키나 WASD로 걷고, 가게 앞을 누르면 들어가고, 누구든 누르면 물어볼 수 있어요. 끌면 둘러보고, 휠을 굴리면 가까이 봐요. 북쪽 토끼 언덕은 빨간 리프트를 누르면 타고, 걸어서도 올라가요. 남쪽은 바다예요", "Walk with the arrow keys or WASD, click a shop's front to go in, click anyone to ask them something, drag to look around, scroll to zoom. Click the red lift to ride up Rabbit Hill in the north, or walk up. The sea is to the south")}</span>}
      </div>

      {!small && !hint && !moved && canTrace && story < 0 && <WalkHints lang={lang} touch={touch} />}
      {!inside && !asking && !agora && <MiniMap tradeStep={story} me={me} sheet={sheet} near={near} lang={lang} onPick={onBuilding} onCafe={onCafe} onAgora={toAgora} onWalk={onGround} onView={toView} onLift={onLift} cafe={!!cafeAt} />}

      {hall && !replay && <HallDesk lang={lang} purse={purse} picked={market} onPick={setMarket} open={desk} onOpen={setDesk} onReplay={() => { setReplay(true); stage.current?.focus({ preventScroll: true }); }} />}
      {trading && <div className="jt-side">
        <button type="button" className="jt-go" data-kind="ask" onClick={() => setReplay(false)}>↩ {pick(lang, "진짜 시장으로 돌아가기", "Back to the real markets")}</button>
        <button type="button" className="jt-tick-btn" aria-expanded={card} onClick={() => setCard((c) => !c)}>ⓘ {pick(lang, "거래 기록", "Trades")}</button>
        {card && <TickCard play={play} lang={lang} />}
      </div>}

      {agora && small && talk && <AgoraCard player={player} owner={owner} lang={lang} onTopic={onTopic} onDone={doneTyping} />}

      <div className="jt-bottom">
        {asking || place ? null : exhibit ? (
          <Say who={tx(exhibit.who)} text={tx(exhibit.text)} calm={calm} live>
            {exhibit.href && <div className="jt-choice"><Link href={exhibit.href} className="jt-go" data-kind="in" onClick={() => remember(inside!, true)}>{tx(exhibit.go!)} <kbd>Enter ↵</kbd></Link></div>}
          </Say>
        ) : spot === "agent" ? (
          <Say who={`🤖 ${pick(lang, "결제 에이전트", "Payment agent")}`} color="#4da3ff" text={agentLine(play, lang)} calm={calm}><AskButton onClick={meetPayer} lang={lang} /></Say>
        ) : null}
        {trading && <PlayBar play={play} set={setPlay} lang={lang} />}
      </div>

      {touch && !agora && <div className="jt-pad">{PAD.map(([code, face, ko, en]) => (
        <button key={code} type="button" data-code={code} aria-label={pick(lang, ko, en)} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(code, true); }}
          onPointerUp={() => press(code, false)} onPointerCancel={() => press(code, false)} onContextMenu={(e) => e.preventDefault()}>{face}</button>
      ))}</div>}
    </div>
  );
}

/** The trading desk with the live list of markets, which is read only while she is in the hall. */
const HallDesk = (p: Omit<ComponentProps<typeof TradingDesk>, "markets">) => <TradingDesk {...p} markets={useMarkets()} />;

/** In somebody's talk box: ask them something. */
function AskButton({ onClick, lang }: { onClick: () => void; lang: Lang }) {
  return <div className="jt-choice"><button type="button" className="jt-go" data-kind="ask" onClick={onClick}>💬 {pick(lang, "물어보기", "Ask a question")}</button></div>;
}
