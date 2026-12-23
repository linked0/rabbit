"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { BALL, DOME, PLANE, Part, Pill, TUBE, solid, type V3 } from "./art";
import { Sign } from "./Buildings";
import { Say } from "./hud";
import { Kit } from "./kit";
import { paved } from "./land";
import type { Put } from "./pieces";
import { CAFE, ORDER_NEAR, inCafe, seatAt } from "./places";
import { Bot, Handle } from "./people";
import { VILLAGE } from "./village";
import { held, type Hold, type Walker } from "./walk";

// 광장 서쪽(입구를 보는 방문자의 왼쪽) 잔디의 노천카페 (jay, 2026-12-23: "Can you create a cafe in front of the Gate on the grass that is open-air cafe. One agent can receive
// an order from Alice from all kind of Starbucks menu like beverage and cake. Than Agent brings the ordered menu and Alice can enjoy it,all of which
// is jut for fun"). 이름과 메뉴는 우리 것이다: 다른 회사의 가게 이름, 로고, 상표가 붙은 메뉴 이름은 쓰지 않고, 어느 카페에나 있는 음료와 케이크만 둔다.
// 주문을 받는 이는 에이전트 로봇이다. 앨리스가 카운터 앞에 서면 메뉴가 뜨고, 고르면 앨리스는 빈 탁자로 가고, 로봇은 잠깐 만든 뒤 쟁반을
// 머리에 이고 탁자까지 가져온다. 로봇을 누르면 앨리스가 카운터 앞으로 간다. 돈은 받지 않는다. 자리와 걷는 땅은 places.ts 의 CAFE.
// 앨리스는 의자에 앉아서 기다리고, 받은 것을 조금씩 즐기며 사용자가 다른 곳을 누르거나 방향키를 누를 때까지 앉아 있는다 (jay, 2026-12-23: "If click
// the beverage, alice sit down on the chair and enjoy it before a user click something"). 일어서면 로봇이 상을 치운다.
// 마시는 것은 나온 뒤에야 손에 들고 시작한다 (jay, 2026-12-23: "컵을 들고 마셔야하는데", "나오기도 전에 마시는 시늉을 하네"). 음료는 컵째 들고,
// 크루아상 · 머핀 · 쿠키는 하나를 집고, 케이크는 포크로 먹는다. 접시는 탁자에 남는다. 손에 든 것의 꼭대기(빨대 끝, 잔의 테두리, 한 입)가 입에 닿는다.

/* ── the menu ── */

type Kind = "mug" | "cup" | "cream" | "iced" | "cake" | "croissant" | "cookies" | "muffin";
export type Treat = { key: string; icon: string; name: Bi; kind: Kind; color?: string; top?: string };
const DRINKS: Treat[] = [
  { key: "americano", icon: "☕", name: bi("Americano", "아메리카노"), kind: "mug" },
  { key: "latte", icon: "☕", name: bi("Caffè Latte", "카페라테"), kind: "cup" },
  { key: "caramel", icon: "🧋", name: bi("Iced Caramel Macchiato", "아이스 카라멜 마키아토"), kind: "iced", color: "#d29a5e", top: "#f6e7cf" },
  { key: "coldbrew", icon: "🧊", name: bi("Cold Brew", "콜드브루"), kind: "iced", color: "#5a3520" },
  { key: "matcha", icon: "🍵", name: bi("Green Tea Latte", "그린티 라테"), kind: "iced", color: "#93c463", top: "#eef6dc" },
  { key: "cocoa", icon: "🍫", name: bi("Hot Chocolate", "핫초콜릿"), kind: "mug" },
  { key: "berry", icon: "🍓", name: bi("Strawberry Smoothie", "딸기 스무디"), kind: "iced", color: "#f27d8f", top: "#ffd9df" },
  { key: "frappe", icon: "🥤", name: bi("Mocha Cream Frappé", "모카 크림 프라페"), kind: "cream" },
];
const CAKES: Treat[] = [
  { key: "shortcake", icon: "🍰", name: bi("Strawberry Shortcake", "딸기 쇼트케이크"), kind: "cake", color: "#fff1d6", top: "#e8394a" },
  { key: "cheesecake", icon: "🍰", name: bi("New York Cheesecake", "뉴욕 치즈케이크"), kind: "cake", color: "#f6df9c", top: "#c98a4a" },
  { key: "chocolate", icon: "🍫", name: bi("Chocolate Cake", "초콜릿 케이크"), kind: "cake", color: "#6b3c22", top: "#3b2012" },
  { key: "croissant", icon: "🥐", name: bi("Butter Croissant", "버터 크루아상"), kind: "croissant" },
  { key: "cookies", icon: "🍪", name: bi("Chocolate Chip Cookies", "초코칩 쿠키"), kind: "cookies" },
  { key: "muffin", icon: "🧁", name: bi("Blueberry Muffin", "블루베리 머핀"), kind: "muffin" },
];
const MENU = [...DRINKS, ...CAKES];
const treatOf = (key: string) => MENU.find((t) => t.key === key) ?? MENU[0];
export const CAFE_NAME = bi("Rabbit Hole Café", "토끼굴 카페");

/** One order, from the menu to an empty plate: the robot makes it, brings it to the table, Alice eats it, and then it's done. */
export type Order = { item: string; table: number; stage: "making" | "bringing" | "served" | "done" };
/** Where Alice is: away, in the café, or at the counter where she can order. */
export type CafeAt = "" | "cafe" | "counter";

const MAKE = 2.6, EAT = 11, SIP = 48, LAST = 0.15, PACE = 3.2, TOP = 1.2; // 만드는 데 걸리는 초, 서서 먹을 때와 앉아서 즐길 때 걸리는 초, 끝까지 남는 몫, 로봇의 걸음, 탁자 윗면의 높이
/** Served, an order is drawn at 0.6 of its size on the tray: about a real cup in her hand. She picks it up `GRAB` s after it is in front of her. */
const K = 0.6, GRAB = 0.7;
/** How far above her grip the top of what she holds is (m), so the straw's tip, or the rim or the bite, meets her mouth: matched to the arm angles in body.ts. */
const H: Record<Exclude<Hold, "">, number> = { straw: 0.364, lip: 0.09 };
/** Where the order is put down, from her chair (forward, to her left): drinks under her left hand as it rests, plates further in. */
const SPOT = { drink: [0.682, 0.136], plate: [0.8, 0.05] };
const DRINK = new Set<Kind>(["mug", "cup", "cream", "iced"]);
const howOf = (t: Treat): Exclude<Hold, ""> => (t.kind === "iced" ? "straw" : "lip");

const box = new THREE.Box3(), piece = new THREE.Box3(), inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** The box around every mesh under `root`, in root's own frame (the bought models' sizes are only known once they are drawn). */
function localBox(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert(); box.makeEmpty();
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(piece.copy(m.geometry.boundingBox!).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld))); });
  return box;
}

/* ── what is on the plate ── */

const geo = {
  iced: new THREE.CylinderGeometry(0.15, 0.115, 0.42, 22, 1, true), drink: new THREE.CylinderGeometry(0.138, 0.108, 1, 22), straw: new THREE.CylinderGeometry(0.017, 0.017, 0.56, 8),
  wedge: new THREE.CylinderGeometry(0.3, 0.3, 1, 18, 1, false, 0, Math.PI / 3), plate: new THREE.CylinderGeometry(0.32, 0.27, 0.035, 26),
  horn: new THREE.TorusGeometry(0.15, 0.072, 10, 20, Math.PI * 1.3), paper: new THREE.CylinderGeometry(0.13, 0.1, 0.16, 18), handle: new THREE.TorusGeometry(0.075, 0.022, 8, 16, Math.PI),
};
let plastic: THREE.Material | null = null;
const clear = () => (plastic ??= new THREE.MeshLambertMaterial({ color: "#eef8ff", transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
const Plate = () => <mesh geometry={geo.plate} material={solid("#fbf7ef")} position={[0, 0.018, 0]} castShadow receiveShadow />;
/** A slice of cake: two layers with cream between and on top, pointing at whoever eats it. */
function Slice({ t }: { t: Treat }) {
  const sponge = solid(t.color!), cream = solid("#fffaf2"), H = 0.24;
  return (
    <group position={[-0.13, 0.035, 0.075]} rotation={[0, -Math.PI / 6, 0]}>
      <mesh geometry={geo.wedge} material={sponge} position={[0, H * 0.22, 0]} scale={[1, H * 0.44, 1]} castShadow />
      <mesh geometry={geo.wedge} material={cream} position={[0, H * 0.5, 0]} scale={[0.99, H * 0.12, 0.99]} />
      <mesh geometry={geo.wedge} material={sponge} position={[0, H * 0.78, 0]} scale={[1, H * 0.44, 1]} castShadow />
      <mesh geometry={geo.wedge} material={t.key === "cheesecake" ? solid("#fbeec7") : cream} position={[0, H + 0.012, 0]} scale={[1, 0.03, 1]} />
      {/* 딸기 · 구운 크러스트 · 초콜릿 조각 */}
      {t.key === "shortcake" ? <mesh geometry={BALL} material={solid(t.top!)} position={[0.12, H + 0.07, 0.2]} scale={[0.06, 0.075, 0.06]} castShadow />
        : <mesh geometry={geo.wedge} material={solid(t.top!)} position={[0, t.key === "cheesecake" ? 0.02 : H + 0.04, 0]} scale={[1.01, 0.04, 1.01]} />}
    </group>
  );
}
/** The fork she eats cake with, a bite on its tines, the tip at the top. */
function Fork({ t }: { t: Treat }) {
  const steel = solid("#d9dee4");
  return (
    <group>
      <mesh geometry={TUBE} material={steel} position={[0, 0.15, 0]} scale={[0.016, 0.3, 0.016]} />
      {[-0.02, 0, 0.02].map((x) => <mesh key={x} geometry={TUBE} material={steel} position={[x, 0.35, 0]} scale={[0.006, 0.1, 0.006]} />)}
      <mesh geometry={BALL} material={solid(t.color!)} position={[0, 0.37, 0.012]} scale={[0.045, 0.035, 0.03]} />
    </group>
  );
}
/** Which part of an order to draw: all of it, what stays on the table while she holds the rest, or what she holds. */
type Piece = "all" | "table" | "hand";
/** The treat itself, about knee-high to Alice on the tray so it can be seen from the street camera. `left` (1 → 0) is how much of it is still there. */
function TreatModel({ t, left, part = "all" }: { t: Treat; left?: MutableRefObject<number>; part?: Piece }) {
  const jp = VILLAGE.on, food = useRef<THREE.Group>(null), sip = useRef<THREE.Mesh>(null), hand = part === "hand", table = part === "table";
  useFrame(() => {
    const k = left?.current ?? 1;
    if (food.current) food.current.scale.setScalar(Math.max(0.12, k)); // 한 입씩 줄어든다
    if (sip.current) { const h = 0.33 * Math.max(0.06, k); sip.current.scale.y = h; sip.current.position.y = 0.04 + h / 2; } // 빨대로 마신 만큼 내려간다
  });
  switch (t.kind) {
    case "mug": return table ? null : jp ? <Kit id={`treat ${t.key}`} puts={() => [{ p: "jp:mug", s: 3.2, r: -0.6 }]} /> : (
      <group><mesh geometry={TUBE} material={solid("#fbf7ef")} position={[0, 0.15, 0]} scale={[0.14, 0.3, 0.14]} castShadow /><mesh geometry={TUBE} material={solid(t.key === "cocoa" ? "#6b3c22" : "#3b2416")} position={[0, 0.296, 0]} scale={[0.125, 0.01, 0.125]} /><mesh geometry={geo.handle} material={solid("#fbf7ef")} position={[0.14, 0.16, 0]} rotation={[0, 0, -Math.PI / 2]} /></group>
    );
    case "cup": return jp ? (table ? null : <Kit id="treat cup" puts={() => [{ p: "jp:teacup", s: 3.8 }]} />) : <group>{!hand && <Plate />}{!table && <mesh geometry={TUBE} material={solid("#fbf7ef")} position={[0, 0.12, 0]} scale={[0.15, 0.18, 0.15]} castShadow />}</group>;
    case "cream": return table ? null : jp ? <Kit id="treat cream" puts={() => [{ p: "jp:creamcup", s: 3.2, r: -0.6 }]} /> : <group><mesh geometry={TUBE} material={solid("#8a5a3c")} position={[0, 0.16, 0]} scale={[0.14, 0.32, 0.14]} castShadow /><mesh geometry={DOME} material={solid("#fffaf2")} position={[0, 0.32, 0]} scale={[0.14, 0.12, 0.14]} /></group>;
    case "iced": return table ? null : (
      <group>
        <mesh ref={sip} geometry={geo.drink} material={solid(t.color!)} position={[0, 0.205, 0]} scale={[1, 0.33, 1]} />
        {t.top && <mesh geometry={geo.drink} material={solid(t.top)} position={[0, 0.39, 0]} scale={[1.02, 0.04, 1.02]} />}
        <mesh geometry={geo.iced} material={clear()} position={[0, 0.21, 0]} />
        <mesh geometry={DOME} material={clear()} position={[0, 0.42, 0]} scale={[0.155, 0.075, 0.155]} />
        <mesh geometry={geo.straw} material={solid("#3fae93")} position={[hand ? 0 : 0.03, 0.5, 0]} rotation={[0, 0, hand ? 0 : -0.18]} castShadow />{/* 손에 들면 빨대가 곧게 서서 입에 닿는다 */}
      </group>
    );
    case "cake": return hand ? <Fork t={t} /> : <group><Plate /><group ref={food}><Slice t={t} /></group></group>;
    case "croissant": return <group>{!hand && <Plate />}{!table && <group ref={food}><mesh geometry={geo.horn} material={solid("#d9963f")} position={[0.03, 0.08, -0.06]} rotation={[-Math.PI / 2, 0, -0.5]} scale={[1, 1, 0.75]} castShadow /></group>}</group>;
    case "cookies": if (hand) return <mesh geometry={TUBE} material={solid("#d6a35c")} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.1, 0.03, 0.1]} castShadow />; return jp ? <group ref={food}><Kit id="treat cookies" puts={() => [{ p: "jp:cookies", s: 2.2 }]} /></group> : (
      <group><Plate /><group ref={food}>{[[-0.08, 0], [0.09, 0.04], [0, -0.1]].map(([x, z], i) => <mesh key={i} geometry={TUBE} material={solid("#d6a35c")} position={[x, 0.05 + i * 0.02, z]} scale={[0.1, 0.03, 0.1]} castShadow />)}</group></group>
    );
    case "muffin": return (
      <group>{!hand && <Plate />}{!table && <group ref={food}>
        <mesh geometry={geo.paper} material={solid("#f3d7a6")} position={[0, 0.115, 0]} castShadow />
        <mesh geometry={BALL} material={solid("#c98d4a")} position={[0, 0.2, 0]} scale={[0.155, 0.12, 0.155]} castShadow />
        {[[0.06, 0.29, 0.07], [-0.07, 0.28, 0.04], [0.01, 0.31, -0.06], [0.08, 0.26, -0.07]].map((p, i) => <mesh key={i} geometry={BALL} material={solid("#3d4aa8")} position={p as V3} scale={0.026} />)}
      </group>}</group>
    );
  }
}

/* ── the café on the lawn ── */

/** Tables with a chair north and south on the grass, and the stall the robot works at, its counter facing the square. */
const furniture = (jp: boolean): Put[] => [
  ...CAFE.tables.flatMap(([x, z]): Put[] => [
    jp ? { p: "jp:cafetable", at: [x, 0, z], s: 2.4 } : { p: "table_small", at: [x, 0, z], s: [1.3, 1.25, 1.3] },
    ...[-1, 1].map((k): Put => (jp ? { p: "jp:cafechair", at: [x, 0, z + k * 1.05], r: k > 0 ? Math.PI : 0, s: 1.9 } : { p: "chair_A_wood", at: [x, 0, z + k * 1.05], r: k > 0 ? Math.PI : 0, s: 1.5 })),
  ]),
  { p: "jp:stall", at: [CAFE.counter[0], 0, CAFE.counter[1]], r: Math.PI / 2, s: 1.7 },
];
/** A parasol beside each table, west of it: shade on the table, open sky over Alice. Drawn on its own and marked solid like a house, so it is
 *  hidden while it stands between the camera and Alice (TownScene): the two-shot with the robot at the counter looks past the front ones. */
const PARASOL = { solid: true, w: 2.4, d: 2.4 };
const MID = (CAFE.path[1] + CAFE.path[3]) / 2; // 돌길 한가운데의 z. 로봇은 돌길을 따라 오간다

/** The barista robot, with a tray on its head while it carries an order. */
type Barista = { x: number; z: number; heading: number; path: [number, number][]; moving: boolean };

export function Cafe({ lang, walker, order, still, onStage, onWhere, onBarista }: {
  lang: Lang; walker: MutableRefObject<Walker>; order: Order | null; still: boolean;
  onStage: (stage: Order["stage"]) => void; onWhere: (at: CafeAt) => void; onBarista: () => void;
}) {
  const jp = VILLAGE.on;
  const home = CAFE.home;
  const bot = useRef<Barista>({ x: home[0], z: home[1], heading: CAFE.look, path: [], moving: false });
  const body = useRef<THREE.Group>(null), tray = useRef<THREE.Group>(null), plate = useRef<THREE.Group>(null), yum = useRef<THREE.Group>(null);
  const seen = useRef({ stage: "", t: 0, at: "?" as CafeAt | "?", ate: 0, sat: false, hold: false });
  const left = useRef(1);
  const hand = useRef<THREE.Group>(null), inner = useRef<THREE.Group>(null), fit = useRef(""); // 앨리스 손에 든 것, 그 꼭대기를 손에서 얼마나 띄울지 잰 메뉴
  const [holding, setHolding] = useState(false);
  useEffect(() => () => { held.how = ""; }, []);
  const [say, setSay] = useState(""); // 로봇 머리 위의 짧은 말
  const [mood, setMood] = useState(""); // 먹는 앨리스 머리 위
  const t = order ? treatOf(order.item) : null, seat = order ? seatAt(order.table) : null;
  const [tx, tz] = order ? CAFE.tables[order.table] : [0, 0];
  const serve: [number, number] = [tx + 1.15, tz + (tz < MID ? 1.15 : -1.15)]; // 앨리스 곁, 돌길 쪽에서 내려놓는다
  const [fwd, side] = t && DRINK.has(t.kind) ? SPOT.drink : SPOT.plate, h0 = seat?.chair.heading ?? 0;
  const spot: [number, number] = seat ? [seat.chair.x + Math.sin(h0) * fwd + Math.cos(h0) * side, seat.chair.z + Math.cos(h0) * fwd - Math.sin(h0) * side] : [tx, tz];
  const back = (c: Barista): [number, number][] => [[c.x, MID], home];

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.1), c = bot.current, w = walker.current, s = seen.current;
    // 앨리스가 어디에 있는지: 카운터 앞이면 메뉴가 뜬다
    const at: CafeAt = Math.hypot(w.x - CAFE.order[0], w.z - CAFE.order[1]) < ORDER_NEAR ? "counter" : inCafe(w.x, w.z, -1.5) ? "cafe" : "";
    if (at !== s.at) { s.at = at; onWhere(at); }

    const stage = order?.stage ?? "";
    if (stage !== s.stage) {
      s.stage = stage; s.t = 0;
      if (stage === "making") { c.path = Math.hypot(c.x - home[0], c.z - home[1]) > 0.1 ? back(c) : []; left.current = 1; s.ate = 0; s.sat = false; setSay("🎶"); setMood(""); } // 제자리로 가서 만든다
      if (stage === "bringing") { c.path = [[serve[0], MID], serve]; setSay(""); }
      if (stage === "served") { c.heading = Math.atan2(tx - c.x, tz - c.z); setSay("♡"); }
      if (stage === "done" || !stage) { if (Math.hypot(c.x - home[0], c.z - home[1]) > 0.1 && !c.path.length) c.path = back(c); setSay(""); setMood(""); }
    }
    s.t += dt;
    const sitting = !!(w.seat && seat && Math.hypot(w.seat.x - seat.chair.x, w.seat.z - seat.chair.z) < 0.05);
    if (stage === "making" && c.path.length) s.t = 0; // 돌아오는 동안은 아직 만들지 않는다
    if (stage === "making" && !c.path.length) c.heading = CAFE.look + Math.PI; // 카운터 쪽으로 돌아서서 만든다
    if (stage === "making" && s.t > (still ? 0.8 : MAKE)) onStage("bringing");
    if (stage === "served") {
      if (s.t > 1.2 && !c.path.length && Math.hypot(c.x - home[0], c.z - home[1]) > 0.1) { c.path = back(c); setSay(""); }
      // 그 탁자의 의자에 앉아 있는 동안은 끝나지 않는다. 조금씩 줄다가 한 모금쯤 남는다. 일어서면 치운다
      if (sitting) {
        s.sat = true; s.ate += dt;
        left.current = Math.max(LAST, 1 - s.ate / SIP);
        setMood(["😋", "♡ ♡", "✨"][Math.floor(s.ate / 3.2) % 3]);
      } else if (s.sat || s.t > EAT) onStage("done");
      else { left.current = Math.max(0, 1 - s.t / EAT); setMood(""); } // 앉지 않고 다른 데로 갔으면, 전처럼 잠시 뒤에 치운다
    }

    // 나온 것은 앉은 앨리스가 잠깐 뒤에 집어 든다. 일어서면 내려놓는다
    const hold = !!(t && stage === "served" && sitting && s.ate > GRAB);
    if (hold !== s.hold) { s.hold = hold; held.how = hold && t ? howOf(t) : ""; held.since = clock.elapsedTime; setHolding(hold); }
    const hh = hand.current, inn = inner.current, grip = held.grip;
    if (hh) hh.visible = false;
    if (hold && t && hh && inn && grip) {
      if (fit.current !== t.key) { const b = localBox(inn); if (!b.isEmpty()) { b.getCenter(v); inn.position.set(-v.x * K, H[howOf(t)] - b.max.y * K, -v.z * K); fit.current = t.key; } }
      if (fit.current === t.key) {
        grip.getWorldPosition(v); grip.getWorldQuaternion(q); hh.parent!.updateWorldMatrix(true, false);
        hh.position.copy(hh.parent!.worldToLocal(v)); hh.quaternion.copy(hh.parent!.getWorldQuaternion(q2).invert().multiply(q)); hh.visible = true;
      }
    }

    // 로봇의 걸음
    c.moving = false;
    if (c.path.length) {
      const [px, pz] = c.path[0], d = Math.hypot(px - c.x, pz - c.z), step = PACE * dt;
      if (d > 0.01) c.heading = Math.atan2(px - c.x, pz - c.z);
      if (d <= step) {
        c.x = px; c.z = pz; c.path.shift();
        if (!c.path.length && stage === "bringing") onStage("served");
        if (!c.path.length && px === home[0] && pz === home[1] && stage !== "making") c.heading = CAFE.look; // 제자리에 오면 광장을 본다
      } else { c.x += ((px - c.x) / d) * step; c.z += ((pz - c.z) / d) * step; c.moving = true; }
    }
    if (body.current) { body.current.position.set(c.x, 0, c.z); body.current.rotation.y += Math.atan2(Math.sin(c.heading - body.current.rotation.y), Math.cos(c.heading - body.current.rotation.y)) * Math.min(1, dt * 10); }
    if (tray.current) tray.current.visible = stage === "bringing";
    if (plate.current) plate.current.visible = stage === "served";
    if (yum.current && seat) yum.current.position.y = 2.95 + Math.sin(s.t * 3) * 0.08; // 앉은 앨리스의 머리 위
  });

  const name = pick(lang, CAFE_NAME.ko, CAFE_NAME.en);
  const [cx, cz] = CAFE.counter, [px0, pz0, px1, pz1] = CAFE.path;
  const stones = useMemo(() => paved(px1 - px0, pz1 - pz0, "#ffffff", px0, pz0), [px0, pz0, px1, pz1]);
  useEffect(() => () => { stones.map?.dispose(); stones.dispose(); }, [stones]);
  return (
    <group>
      <Kit id={jp ? "cafe jp" : "cafe"} puts={() => furniture(jp)} />
      {CAFE.tables.map(([x, z], i) => <group key={i} position={[x - 1.6, 0, z]} userData={PARASOL}><Kit id="cafe parasol" puts={() => [{ p: "jp:parasol", s: 1.8 }]} /></group>)}
      {!jp && <Part c="#c98a55" at={[cx, 0.7, cz]} s={[1.6, 1.4, 4.6]} />}
      {/* 광장에서 카운터까지의 돌길 */}
      <mesh geometry={PLANE} material={stones} position={[(px0 + px1) / 2, 0.03, (pz0 + pz1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[px1 - px0, pz1 - pz0, 1]} receiveShadow />
      <group position={[cx, 0, cz]} rotation={[0, Math.PI / 2, 0]}><Sign text={`☕ ${name}`} at={[0, jp ? 4.75 : 1.6, 0.2]} wide={4.6} tall={0.95} /></group>

      <group ref={body} position={[home[0], 0, home[1]]} rotation={[0, CAFE.look, 0]}>
        <Bot color="#c58bf0" moving={() => bot.current.moving} />
        <Handle onPick={onBarista} w={1.3} h={2.5} />
        <group ref={tray} visible={false} position={[0, 2.42, 0]}>
          <mesh geometry={TUBE} material={solid("#c98a55")} scale={[0.34, 0.035, 0.34]} castShadow />
          {t && <group position={[0, 0.02, 0]} scale={0.7}><TreatModel t={t} /></group>}
        </group>
        {say && <Pill text={say} at={[0, 3.05, 0]} h={0.6} bg="#fde7f3" />}
      </group>

      {t && seat && <>
        <group ref={plate} visible={false} position={[spot[0], TOP, spot[1]]} rotation={[0, Math.PI / 2, 0]} scale={K}><TreatModel t={t} left={left} part={holding ? "table" : "all"} /></group>
        <group ref={hand} visible={false}><group ref={inner} scale={K}><TreatModel t={t} left={left} part="hand" /></group></group>
        <group ref={yum} position={[seat.chair.x, 3.45, seat.chair.z]}>{mood && <Pill text={mood} at={[0, 0, 0]} h={0.55} bg="#fff29a" near={4} />}</group>
      </>}
    </group>
  );
}

/* ── the talk box at the bottom ── */

const WHO = bi("🤖 The robot barista", "🤖 로봇 바리스타");

/** What the barista says: the menu at the counter, then how the order is coming along. */
export function CafeSay({ at, order, lang, calm, onOrder }: { at: CafeAt; order: Order | null; lang: Lang; calm: boolean; onOrder: (key: string) => void }) {
  const [tab, setTab] = useState<"drinks" | "cakes">("drinks");
  const tx = (b: Bi) => pick(lang, b.ko, b.en), who = tx(WHO), color = "#c58bf0";
  const list = useMemo(() => (tab === "drinks" ? DRINKS : CAKES), [tab]);
  if (!at) return null;
  if (order && order.stage !== "done") {
    const name = tx(treatOf(order.item).name);
    const text = order.stage === "making" ? pick(lang, `${name} 하나, 바로 만들어 드릴게요! 자리에 가 계시면 갖다 드려요.`, `One ${name}, coming right up! Have a seat, and I'll bring it over.`)
      : order.stage === "bringing" ? pick(lang, `${name} 가지고 가요. 조심조심…`, `Here comes your ${name}. Careful, careful…`)
      : pick(lang, `${name} 나왔습니다. 천천히 즐기세요! 다 드시면 가고 싶은 곳을 누르거나 방향키를 누르세요.`, `Here's your ${name}. Take your time! When you're done, click where you want to go, or use the arrow keys.`);
    return <Say who={who} mood={order.stage === "served" ? "😋" : undefined} color={color} text={text} calm={calm} live lang={lang} />;
  }
  if (at === "cafe") return <Say who={who} color={color} calm={calm} lang={lang} live
    text={order ? pick(lang, "맛있으셨어요? 더 드시고 싶으면 언제든 카운터로 오세요.", "Did you like it? Come back to the counter any time for more.") : pick(lang, `${tx(CAFE_NAME)}에 어서 오세요! 카운터로 오시면 주문을 받을게요.`, `Welcome to the ${tx(CAFE_NAME)}! Come up to the counter, and I'll take your order.`)} />;
  return (
    <Say who={who} mood="👋" color={color} calm={calm} lang={lang} live
      text={order ? pick(lang, "하나 더 드릴까요? 오늘은 전부 무료예요.", "Something else? Everything's on the house today.") : pick(lang, `${tx(CAFE_NAME)}에 어서 오세요! 오늘은 전부 무료예요. 무엇을 드릴까요?`, `Welcome to the ${tx(CAFE_NAME)}! Everything's on the house today. What would you like?`)}>
      <div className="jt-menu">
        <div className="jt-menu-tabs" role="tablist" aria-label={pick(lang, "메뉴", "Menu")}>
          {(["drinks", "cakes"] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{k === "drinks" ? `🥤 ${pick(lang, "음료", "Drinks")}` : `🍰 ${pick(lang, "케이크와 빵", "Cakes & bakes")}`}</button>)}
        </div>
        <div className="jt-menu-list" role="tabpanel">
          {list.map((m) => <button key={m.key} type="button" className="jt-menu-item" onClick={() => onOrder(m.key)}><span aria-hidden>{m.icon}</span>{tx(m.name)}</button>)}
        </div>
      </div>
    </Say>
  );
}
