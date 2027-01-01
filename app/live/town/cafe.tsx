"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { DEVNET_PAGES } from "@/lib/devnet-public";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { BALL, BOX, DOME, PLANE, Part, Pill, TUBE, solid, type V3 } from "./art";
import { Sign } from "./Buildings";
import type { Folk } from "./ask";
import { Kit } from "./kit";
import { paved } from "./land";
import { Coins, type CoinRun } from "./coins";
import { biteOf } from "./body";
import { CAFE_NAME, CAKES, DRINKS, mealKey, mealOf, priced, type OrderStage, type Treat } from "./menu";
import type { Put } from "./pieces";
import { GUESTS, cardOf, tableOf, type GuestKey } from "./guests";
import { errand } from "./ground";
import { CAFE, ORDER_NEAR, inCafe, seatAt, waitAt } from "./places";
import { TRAY } from "./kip";
import { Bot, Handle, whole } from "./people";
import { Person } from "./sitters";
import { VILLAGE } from "./village";
import { TABLE as TOP, bag, held, type Walker } from "./walk";

// 광장 서쪽(분수를 보는 방문자의 왼쪽)의 노천카페 (jay, 2026-12-23: "Can you create a cafe in front of the Gate on the grass that is open-air cafe. One agent can receive
// an order from Alice from all kind of Starbucks menu like beverage and cake. Than Agent brings the ordered menu and Alice can enjoy it,all of which
// is jut for fun"). 이름과 메뉴는 우리 것이다: 다른 회사의 가게 이름, 로고, 상표가 붙은 메뉴 이름은 쓰지 않고, 어느 카페에나 있는 음료와 케이크만 둔다.
// 주문을 받는 이는 에이전트 로봇이다. 같이 앉을 사람을 고르면 앨리스는 바로 그 자리에 앉고, 로봇이 탁자로 와서 주문을 받는다 (jay, 2026-12-31: "철학자를 선택했을때, 그냥 앉은
// 자리에서 주문 받도록 배치해봐"). 고르면 돌아가 잠깐 만든 뒤 쟁반을 머리에 이고 가져온다. 로봇을 누르면 앨리스가 카운터 앞으로 가고, 로봇은 누구와 앉을지 묻는다. 자리와 걷는 땅은 places.ts 의 CAFE.
// 값은 JYVE 로 적혀 있고, 고르는 순간 그만큼이 앨리스의 지갑에서 로봇의 지갑으로 나간다 (jay, 2026-12-27: "처음으로 카페에서 돈이 지불되는 구조로 해줘",
// "메뉴를 선택하는 순간 돈이 자동적으로 에이전트 배로 들어가는 식"). 그 사이 같은 수의 동전이 앨리스의 크로스백(bag.tsx)에서 로봇의 배로 줄줄이 빨려 들어간다 (coins.tsx).
// 동전이 다 들어가고 지불도 끝나면 로봇은 만들러 가고, 앞에 앉은 사람의 물음판이 뜬다. 지불의 순서는 TownScene 의 onOrder, 길은 lib/town-wallet.ts 와 /api/town/pay.
// 탁자 넷에는 카페 주인과 니체, 공자, 장자가 앉아 있다 (jay, 2026-12-31, guests.ts). 누구와 앉을지는 그 사람이나 로봇 상자의 네 단추를 눌러 고르고, 주문해야 말을 걸 수 있다 (jay: "그들과
// 대화하기 위해서 앉으면 꼭 주문은 해야해"). 일어나도 상은 KEEP 초 동안 그대로라서, 그 안에 다시 누르면 또 시키지 않고 이어서 이야기한다.
// 앨리스는 의자에 앉아서 기다리고, 받은 것을 조금씩 즐기며 사용자가 다른 곳을 누르거나 방향키를 누를 때까지 앉아 있는다 (jay, 2026-12-23: "If click
// the beverage, alice sit down on the chair and enjoy it before a user click something"). 일어서면 로봇이 상을 치운다.
// 마시는 것은 나온 뒤에야 손에 들고 시작한다 (jay, 2026-12-23: "컵을 들고 마셔야하는데", "나오기도 전에 마시는 시늉을 하네"). 음료와 먹을 것은 늘 같이 시킨다
// (jay, 2026-12-27: "케익은 포크로 먹어야할 것 같구.음료랑 케익은 같이 시키는 걸로"). 음료는 왼손에 컵째 들고, 오른손으로는 케이크를 포크로 떠먹거나 크루아상 · 머핀 · 쿠키를
// 집어 먹으며, 한 모금과 한 입을 번갈아 한다. 접시는 탁자에 남는다. 손에 든 것의 끝(빨대 끝, 잔의 테두리, 포크 끝, 한 입)이 입에 닿는다.

/* ── the menu ── */

/** One order, a drink and a cake (`item`: menu.ts mealKey), from the menu to an empty plate. `landed`: all her coins are in the robot. `hash`: her payment, once it is in a block. `free`: nobody could take
 *  her money (the devnet isn't answering), so she gets it for nothing. */
export type Order = { id: number; item: string; table: number; stage: OrderStage; landed?: boolean; hash?: string; free?: boolean };
/** Is it still about the money? Until then the robot stands at her table and looks at her. */
export const settling = (o: Order | null) => !!o && (o.stage === "checking" || o.stage === "gift" || o.stage === "paying");
/** Where Alice is: away, in the café, or at the counter where the robot asks whom she would like to sit with. */
export type CafeAt = "" | "cafe" | "counter";

const MAKE = 2.6, EAT = 11, SIP = 48, LAST = 0.15, PACE = 3.2, BRISK = 5, KEEP = 45; // 만드는 데 걸리는 초, 서서 먹을 때와 앉아서 즐길 때 걸리는 초, 끝까지 남는 몫, 로봇이 쟁반을 이고 걸을 때와 그냥 걸을 때의 빠르기, 일어난 뒤 상을 그대로 두는 초
/** Served, an order is drawn at 0.6 of its size on the tray: about a real cup in her hand. She picks it up `GRAB` s after it is in front of her. */
const K = 0.6, GRAB = 0.7;
/** How far above her grip the bite of a croissant, muffin or cookie is (m), so it meets her mouth: matched to the "lip" arm angles in body.ts. */
const BITE = 0.09;
/** How she holds each drink (jay, 2026-12-23: "컵과 손이 따로놀아. 각각의 잔에 맞게 맞춰줘"): through a straw or at the rim, the height her hand
 *  wraps the cup at (`grip`, in the cup's own units, from its bottom), the cup's radius there (`r`), and the height of what meets her mouth (`top`:
 *  the straw's tip, or the rim). The cup's axis goes through her grip and its wall sits on her palm; body.ts CUPS has her arm angles for each
 *  one, solved for these numbers, so the tip or the rim reaches her mouth. Change a cup's shape here and those angles need solving again. */
const CUP: Record<string, { how: "straw" | "lip"; grip: number; r: number; top: number }> = {
  americano: { how: "lip", grip: 0.15, r: 0.13, top: 0.3 },
  latte: { how: "lip", grip: 0.11, r: 0.135, top: 0.19 },
  caramel: { how: "straw", grip: 0.2, r: 0.131, top: 0.8 },
  coldbrew: { how: "straw", grip: 0.16, r: 0.135, top: 0.7 },
  matcha: { how: "straw", grip: 0.17, r: 0.125, top: 0.74 },
  cocoa: { how: "lip", grip: 0.13, r: 0.15, top: 0.29 },
  berry: { how: "straw", grip: 0.2, r: 0.14, top: 0.8 },
  frappe: { how: "straw", grip: 0.2, r: 0.13, top: 0.82 },
};
/** Where the order is put down, from her chair (forward, to her left): the drink under her left hand as it rests, the plate in front of her right.
 *  Her fork's poses (body.ts FORK) were solved for this plate: moving it means solving them again. */
const SPOT = { drink: [0.682, 0.136], plate: [0.83, -0.2] };

const box = new THREE.Box3(), piece = new THREE.Box3(), inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** The box around every mesh under `root`, in root's own frame (the bought models' sizes are only known once they are drawn). */
function localBox(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert(); box.makeEmpty();
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(piece.copy(m.geometry.boundingBox!).applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld))); });
  return box;
}

/* ── what is on the plate ── */

const geo = {
  wedge: new THREE.CylinderGeometry(0.3, 0.3, 1, 18, 1, false, 0, Math.PI / 3), plate: new THREE.CylinderGeometry(0.32, 0.27, 0.035, 26),
  horn: new THREE.TorusGeometry(0.15, 0.072, 10, 20, Math.PI * 1.3), paper: new THREE.CylinderGeometry(0.13, 0.1, 0.16, 18),
};
let plastic: THREE.Material | null = null;
const clear = () => (plastic ??= new THREE.MeshLambertMaterial({ color: "#eef8ff", transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
const Plate = () => <mesh geometry={geo.plate} material={solid("#fbf7ef")} position={[0, 0.018, 0]} castShadow receiveShadow />;
/** A slice of cake: two layers with cream between and on top, pointing at whoever eats it (toward -z). Its point is at the origin, so while it gets smaller it stays under her fork. */
const POINT: V3 = [0, 0.035, -0.183];
function Slice({ t }: { t: Treat }) {
  const sponge = solid(t.color!), cream = solid("#fffaf2"), H = 0.24;
  return (
    <group rotation={[0, -Math.PI / 6, 0]}>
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
/** A cake fork, cut from one flat piece and bent: her grip at the origin, the end of its handle at y = -0.17 and the tips of its four tines at 0.4 (body.ts
 *  FORK_GRIP.reach at the size it is drawn), curving up toward +z. */
const fork = (() => {
  const side: [number, number][] = [[0.004, -0.17], [0.02, -0.163], [0.026, -0.145], [0.026, -0.11], [0.021, -0.04], [0.015, 0.05], [0.012, 0.13], [0.013, 0.17], [0.022, 0.2], [0.04, 0.225], [0.049, 0.25], [0.051, 0.28], [0.05, 0.32], [0.048, 0.36], [0.046, 0.4]];
  const s = new THREE.Shape(), tine = 0.0145, gap = (0.092 - 4 * tine) / 3;
  side.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  for (let i = 0; i < 3; i++) { const a = 0.046 - tine - i * (tine + gap), b = a - gap; for (const [x, y] of [[a, 0.4], [a, 0.36], [a, 0.32], [a, 0.285], [b, 0.285], [b, 0.32], [b, 0.36], [b, 0.4]]) s.lineTo(x, y); }
  for (const [x, y] of [...side].reverse()) s.lineTo(-x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.min(1, Math.max(0, (y - 0.1) / 0.3)); p.setZ(i, p.getZ(i) - 0.045 * Math.sin(Math.PI * k ** 1.3)); } // 목에서 내려갔다가 갈래 끝에서 다시 올라온다
  g.computeVertexNormals(); return g;
})();
const Fork = () => <mesh geometry={fork} material={solid("#9aa6b4")} castShadow />;
/** What she eats cake with, and the piece on its tines while there is one. */
function Forkful({ t, full }: { t: Treat; full?: MutableRefObject<boolean> }) {
  const piece = useRef<THREE.Group>(null);
  useFrame(() => { if (piece.current) piece.current.visible = !!full?.current; });
  return (
    <group>
      <Fork />
      <group ref={piece} visible={false} position={[0, 0.372, 0.012]} rotation={[0.12, 0.2, 0]}>
        <mesh geometry={BOX} material={solid(t.color!)} scale={[0.085, 0.075, 0.05]} castShadow />
        <mesh geometry={BOX} material={solid(t.key === "chocolate" ? t.top! : t.key === "cheesecake" ? "#fbeec7" : "#fffaf2")} position={[0, 0, 0.034]} scale={[0.088, 0.078, 0.02]} />
      </group>
    </group>
  );
}
/* ── the drinks, each in its own cup ── */
// 음료마다 모양이 다르다 (jay, 2026-12-23: "각 음료가 특색에 맞는 모양을 가지고 있어야하는데, 함 찾아서 적용해줘 볼래"). 어느 카페에서나 그렇게 내는 모양을 따랐다.
// 아메리카노는 곧은 흰 머그에 검은 커피와 크레마, 카페라테는 받침 위 넓은 잔에 하트 라테아트, 아이스 카라멜 마키아토는 우유 위에 에스프레소가 얹혀
// 층이 지고 그 위에 카라멜을 격자로 뿌린 투명 컵(납작 뚜껑, 빨대), 콜드브루는 손잡이 달린 메이슨 자에 큰 얼음과 검은 빨대, 그린티 라테는 캔 모양
// 유리잔에 우유 위 말차, 핫초콜릿은 둥근 빨간 머그에 휘핑크림과 마시멜로, 딸기 스무디는 허리가 잘록한 허리케인 잔에 딸기 한 알과 굵은 빨대,
// 모카 크림 프라페는 돔 뚜껑 안에 휘핑크림과 초콜릿 시럽, 굵은 빨대. 높이는 컵의 바닥에서 잰다. 빨대로 마시면 음료가 내려가고 얼음은 그 위에 떠 있다.

/** A cup's wall turned round its axis, from [radius, height] pairs. Open at the top unless the pairs come back to the axis. */
const lathe = (rh: number[], n = 30) => { const v: THREE.Vector2[] = []; for (let i = 0; i < rh.length; i += 2) v.push(new THREE.Vector2(rh[i], rh[i + 1])); return new THREE.LatheGeometry(v, n); };
const flat = (r: number, y: number) => new THREE.CircleGeometry(r, 30).rotateX(-Math.PI / 2).translate(0, y, 0);
const heart = (() => { // 라테아트 하트, 너비 0.12
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push(new THREE.Vector2(16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5).multiplyScalar(0.0037)); }
  return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
})();
const cup = {
  mug: lathe([0, 0, 0.118, 0, 0.127, 0.012, 0.132, 0.29, 0.134, 0.3, 0.121, 0.3, 0.118, 0.275, 0, 0.275]),
  saucer: lathe([0, 0, 0.2, 0, 0.245, 0.018, 0.25, 0.03, 0.236, 0.03, 0.19, 0.02, 0, 0.02]),
  bowl: lathe([0, 0.03, 0.065, 0.03, 0.078, 0.04, 0.13, 0.1, 0.166, 0.168, 0.176, 0.19, 0.164, 0.19, 0.156, 0.172, 0, 0.172]),
  plastic: lathe([0, 0, 0.112, 0, 0.115, 0.01, 0.15, 0.44, 0.156, 0.446]),
  jar: lathe([0, 0, 0.125, 0, 0.135, 0.015, 0.136, 0.3, 0.123, 0.33, 0.119, 0.342, 0.119, 0.38, 0.122, 0.384]),
  can: lathe([0, 0, 0.11, 0, 0.122, 0.012, 0.125, 0.03, 0.125, 0.36, 0.115, 0.405, 0.113, 0.42]),
  round: lathe([0, 0, 0.09, 0, 0.12, 0.02, 0.145, 0.08, 0.152, 0.14, 0.146, 0.2, 0.132, 0.25, 0.13, 0.262, 0.118, 0.262, 0.121, 0.24, 0, 0.24]),
  hurricane: lathe([0, 0, 0.1, 0, 0.1, 0.012, 0.03, 0.025, 0.024, 0.05, 0.024, 0.085, 0.05, 0.1, 0.11, 0.14, 0.138, 0.19, 0.14, 0.23, 0.118, 0.31, 0.112, 0.36, 0.122, 0.43, 0.136, 0.47], 32),
  frappe: lathe([0, 0, 0.112, 0, 0.115, 0.01, 0.148, 0.42, 0.152, 0.425]),
  handle: new THREE.TorusGeometry(0.075, 0.022, 8, 18, Math.PI), small: new THREE.TorusGeometry(0.05, 0.016, 8, 16, Math.PI), lug: new THREE.TorusGeometry(0.07, 0.016, 8, 16, Math.PI),
  lid: new THREE.CylinderGeometry(0.158, 0.158, 0.01, 30), rim: new THREE.TorusGeometry(0.152, 0.007, 6, 30), thread: new THREE.TorusGeometry(0.121, 0.006, 6, 30),
  straw: new THREE.CylinderGeometry(0.017, 0.017, 1, 10), wide: new THREE.CylinderGeometry(0.029, 0.029, 1, 12), drizzle: new THREE.TorusGeometry(0.075, 0.005, 5, 24), ring: new THREE.TorusGeometry(0.112, 0.005, 5, 30),
};
const fill = {
  coffee: flat(0.118, 0.276), crema: new THREE.RingGeometry(0.088, 0.118, 30).rotateX(-Math.PI / 2).translate(0, 0.277, 0), foam: flat(0.157, 0.173), cocoa: flat(0.12, 0.241), foot: flat(0.045, 0.104), tea: flat(0.119, 0),
};
/** The inside wall of each cup a cold drink is poured in, [radius, height] pairs from the bottom up: a hair inside the glass. */
const WALL = {
  caramel: [0.109, 0.01, 0.138, 0.37], coldbrew: [0.129, 0.015, 0.129, 0.285], matcha: [0.119, 0.012, 0.119, 0.335],
  berry: [0.045, 0.104, 0.104, 0.142, 0.132, 0.19, 0.134, 0.23, 0.112, 0.31, 0.106, 0.36, 0.115, 0.42], frappe: [0.109, 0.01, 0.14, 0.41],
};
/** The wall's radius at height `y`. */
const wallAt = (w: number[], y: number) => {
  for (let i = 2; i < w.length; i += 2) if (y <= w[i + 1] || i === w.length - 2) { const f = Math.min(1, Math.max(0, (y - w[i - 1]) / (w[i + 1] - w[i - 1] || 1))); return w[i - 2] + (w[i] - w[i - 2]) * f; }
  return w[0];
};
/** The side of a drink between heights `a` and `b`, against the wall. */
const side = (w: number[], a: number, b: number) => {
  const v = [new THREE.Vector2(wallAt(w, a), a)];
  for (let i = 0; i < w.length; i += 2) if (w[i + 1] > a && w[i + 1] < b) v.push(new THREE.Vector2(w[i], w[i + 1]));
  v.push(new THREE.Vector2(wallAt(w, b), b));
  return new THREE.LatheGeometry(v, 28);
};
/** A cold drink in its cup: layers from the bottom of the wall up (each [top, colour]) and a flat top. As `left` goes down the layers sink
 *  together, still against the cup's wall (squashing them instead would push a tapered or curved drink out through the glass), and `float`
 *  (ice, a drizzle, a dollop) rides on top. */
function Pour({ wall, layers, left, float }: { wall: number[]; layers: [number, string][]; left?: MutableRefObject<number>; float?: ReactNode }) {
  const sides = useRef<(THREE.Mesh | null)[]>([]), lid = useRef<THREE.Mesh>(null), ride = useRef<THREE.Group>(null), was = useRef(-1);
  const y0 = wall[1], full = layers[layers.length - 1][0];
  useEffect(() => () => { sides.current.forEach((m) => m?.geometry.dispose()); lid.current?.geometry.dispose(); }, []);
  useFrame(() => {
    const k = Math.round(Math.max(0.08, left?.current ?? 1) * 50) / 50; // 2% 씩만 다시 만든다
    if (k === was.current) return;
    was.current = k; let a = y0;
    layers.forEach(([b], i) => { const m = sides.current[i], top = y0 + (b - y0) * k; if (m) { m.geometry.dispose(); m.geometry = side(wall, a, top); } a = top; });
    if (lid.current) { lid.current.geometry.dispose(); lid.current.geometry = flat(wallAt(wall, a), a); }
    if (ride.current) ride.current.position.y = a - full;
  });
  return <>{layers.map(([, c], i) => <mesh key={i} ref={(m) => { sides.current[i] = m; }} material={solid(c)} />)}<mesh ref={lid} material={solid(layers[layers.length - 1][1])} /><group ref={ride}>{float}</group></>;
}
let ice: THREE.Material | null = null, edge: THREE.Material | null = null;
const icy = () => (ice ??= new THREE.MeshLambertMaterial({ color: "#f4fbff", transparent: true, opacity: 0.6, depthWrite: false }));
const glassEdge = () => (edge ??= new THREE.MeshLambertMaterial({ color: "#e4f4ff", transparent: true, opacity: 0.55, depthWrite: false }));
/** Ice cubes, [x, y, z, turn] each, floating at the top of the drink. */
const Ice = ({ at, s = 0.07 }: { at: number[][]; s?: number }) => <>{at.map(([x, y, z, r], i) => <mesh key={i} geometry={BOX} material={icy()} position={[x, y, z]} rotation={[r, r * 1.7, r * 0.6]} scale={s} />)}</>;
/** Whipped cream piped in rings, from `y` up, `w` wide at its foot. */
const PIPED = ([[0.085, 0.04, 0.02], [0.058, 0.034, 0.058], [0.032, 0.026, 0.09]] as const).map(([R, r, h]) => ({ g: new THREE.TorusGeometry(R, r, 8, 22), h }));
const Cream = ({ y, w = 1 }: { y: number; w?: number }) => {
  const m = solid("#fffaf3");
  return <group position={[0, y, 0]} scale={[w, 1, w]}>{PIPED.map(({ g, h }, i) => <mesh key={i} geometry={g} material={m} position={[0, h, 0]} rotation={[Math.PI / 2, 0, i]} />)}<mesh geometry={BALL} material={m} position={[0, 0.115, 0]} scale={0.022} /></group>;
};
/** A cup's handle on its side, half a ring `out` from the axis at height `y`, turned away from where her fingers close round the cup. */
const CupHandle = ({ g, m, out, y }: { g: THREE.BufferGeometry; m: THREE.Material; out: number; y: number }) => <group rotation={[0, Math.PI / 4, 0]}><mesh geometry={g} material={m} position={[out, y, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow /></group>;
/** A straw from `y0` to `y1`. On the table it leans a little; in her hand it stands straight, so its tip meets her mouth. */
const Straw = ({ y0, y1, c, wide, hand }: { y0: number; y1: number; c: string; wide?: boolean; hand: boolean }) =>
  <mesh geometry={wide ? cup.wide : cup.straw} material={solid(c)} position={[hand ? 0 : 0.03, (y0 + y1) / 2, 0]} rotation={[0, 0, hand ? 0 : -0.12]} scale={[1, y1 - y0, 1]} castShadow />;

/** One drink. `left` (1 → 0) is how much is still there: a drink through a straw goes down, the ice riding on top. */
function Drink({ t, left, part }: { t: Treat; left?: MutableRefObject<number>; part: Piece }) {
  const hand = part === "hand";
  if (part === "table") return t.key === "latte" ? <mesh geometry={cup.saucer} material={solid("#fbf7ef")} castShadow receiveShadow /> : null; // 라테 잔을 들면 받침만 남는다
  const white = solid("#f6f2ea"), glass = clear();
  switch (t.key) {
    case "americano": return (
      <group>
        <mesh geometry={cup.mug} material={white} castShadow /><mesh geometry={fill.coffee} material={solid("#2a150a")} /><mesh geometry={fill.crema} material={solid("#7b4a27")} />
        <CupHandle g={cup.handle} m={white} out={0.135} y={0.16} />
      </group>
    );
    case "latte": return (
      <group>
        {!hand && <mesh geometry={cup.saucer} material={solid("#fbf7ef")} castShadow receiveShadow />}
        <mesh geometry={cup.bowl} material={solid("#a9d0e3")} castShadow /><mesh geometry={fill.foam} material={solid("#c99560")} />
        <mesh geometry={heart} material={solid("#fbf4e8")} position={[0, 0.1745, 0.008]} />
        <CupHandle g={cup.small} m={solid("#a9d0e3")} out={0.15} y={0.12} />
      </group>
    );
    case "caramel": return (
      <group>
        <Pour wall={WALL.caramel} layers={[[0.25, "#f3ece0"], [0.29, "#d8b088"], [0.37, "#74401f"]]} left={left} float={<>
          {[-0.075, -0.025, 0.025, 0.075].flatMap((o) => { const L = 2 * Math.sqrt(0.118 ** 2 - o * o), c = solid("#d4892c"); return [<mesh key={`x${o}`} geometry={BOX} material={c} position={[0, 0.373, o]} scale={[L, 0.006, 0.009]} />, <mesh key={`z${o}`} geometry={BOX} material={c} position={[o, 0.374, 0]} scale={[0.009, 0.006, L]} />]; })}
          <mesh geometry={cup.ring} material={solid("#d4892c")} position={[0, 0.374, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Ice at={[[0.06, 0.35, 0.05, 0.4], [-0.07, 0.34, -0.02, 1.1], [0.0, 0.33, -0.08, 2.2]]} />
        </>} />
        <mesh geometry={cup.plastic} material={glass} /><mesh geometry={cup.lid} material={glass} position={[0, 0.451, 0]} /><mesh geometry={cup.rim} material={glass} position={[0, 0.447, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Straw y0={0.06} y1={0.8} c="#3fae93" hand={hand} />
      </group>
    );
    case "coldbrew": return (
      <group>
        <Pour wall={WALL.coldbrew} layers={[[0.285, "#3a1c0c"]]} left={left} float={<Ice at={[[0.05, 0.27, 0.04, 0.3], [-0.05, 0.29, 0.03, 1.3], [0.01, 0.31, -0.06, 2.4], [-0.02, 0.25, -0.01, 0.9]]} s={0.085} />} />
        <mesh geometry={cup.jar} material={glass} />
        {[0.352, 0.366].map((y) => <mesh key={y} geometry={cup.thread} material={glassEdge()} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}
        <CupHandle g={cup.lug} m={glassEdge()} out={0.14} y={0.18} />
        <Straw y0={0.05} y1={0.7} c="#2e2a28" hand={hand} />
      </group>
    );
    case "matcha": return (
      <group>
        <Pour wall={WALL.matcha} layers={[[0.2, "#f4f0e6"], [0.245, "#cfe0ad"], [0.335, "#7cae4c"]]} left={left} float={<Ice at={[[0.05, 0.31, 0.04, 0.6], [-0.05, 0.32, -0.03, 1.5], [0.02, 0.35, -0.05, 2.6]]} />} />
        <mesh geometry={cup.can} material={glass} />
        <Straw y0={0.05} y1={0.74} c="#9ccc65" hand={hand} />
      </group>
    );
    case "cocoa": return (
      <group>
        <mesh geometry={cup.round} material={solid("#c94a3f")} castShadow /><mesh geometry={fill.cocoa} material={solid("#5e3220")} />
        <Cream y={0.248} />
        {[[0.07, 0.29, 0.03, "#ffffff"], [-0.05, 0.3, 0.06, "#ffd6e0"], [0.02, 0.33, -0.06, "#ffffff"], [-0.07, 0.28, -0.04, "#ffd6e0"], [0.045, 0.345, 0.03, "#ffffff"]].map(([x, y, z, c], i) =>
          <mesh key={i} geometry={TUBE} material={solid(c as string)} position={[x as number, y as number, z as number]} rotation={[i, i * 0.7, 0]} scale={[0.022, 0.03, 0.022]} />)}
        <CupHandle g={cup.handle} m={solid("#c94a3f")} out={0.15} y={0.14} />
      </group>
    );
    case "berry": return (
      <group>
        <mesh geometry={fill.foot} material={solid("#f07a8c")} />
        <Pour wall={WALL.berry} layers={[[0.42, "#f07a8c"]]} left={left} float={<mesh geometry={BALL} material={solid("#ffd3db")} position={[0, 0.42, 0]} scale={[0.07, 0.028, 0.07]} />} />
        <mesh geometry={cup.hurricane} material={glass} />
        <group position={[0.128, 0.468, 0]} rotation={[0, 0, -0.5]}>
          <mesh geometry={BALL} material={solid("#e23b4c")} scale={[0.042, 0.055, 0.042]} castShadow /><mesh geometry={DOME} material={solid("#4caf50")} position={[0, 0.045, 0]} scale={[0.032, 0.014, 0.032]} />
        </group>
        <Straw y0={0.12} y1={0.8} c="#ffffff" wide hand={hand} />
      </group>
    );
    case "frappe": return (
      <group>
        <Pour wall={WALL.frappe} layers={[[0.07, "#4a2614"], [0.41, "#a77656"]]} left={left} />
        <Cream y={0.42} w={1.2} />
        {[[0.5, 0, 0.3], [-0.4, 0, 0.5], [0.2, 0, -0.6]].map((r, i) => <mesh key={i} geometry={cup.drizzle} material={solid("#4a2614")} position={[0, 0.49 + i * 0.012, 0]} rotation={[Math.PI / 2 + r[0], r[1], r[2]]} scale={0.95 - i * 0.18} />)}
        <mesh geometry={cup.frappe} material={glass} /><mesh geometry={DOME} material={glass} position={[0, 0.425, 0]} scale={[0.152, 0.16, 0.152]} /><mesh geometry={cup.rim} material={glass} position={[0, 0.425, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <Straw y0={0.1} y1={0.82} c="#2f6e4a" wide hand={hand} />
      </group>
    );
  }
  return null;
}
/** Which part of an order to draw: all of it, what stays on the table while she holds the rest, or what she holds. */
type Piece = "all" | "table" | "hand";
/** The treat itself, about knee-high to Alice on the tray so it can be seen from the walking camera. `left` (1 → 0) is how much of it is still there. */
function TreatModel({ t, left, part = "all", full }: { t: Treat; left?: MutableRefObject<number>; part?: Piece; full?: MutableRefObject<boolean> }) {
  const jp = VILLAGE.on, food = useRef<THREE.Group>(null), hand = part === "hand", table = part === "table", cake = t.kind === "cake";
  useFrame(() => { if (!food.current) return; const k = Math.max(cake ? 0.35 : 0.12, left?.current ?? 1); food.current.scale.set(k, cake ? 0.62 + 0.38 * k : k, k); }); // 한 입씩 줄어든다. 케이크는 낮아지지 않고 작아진다
  switch (t.kind) {
    case "drink": return <Drink t={t} left={left} part={part} />;
    case "cake": return hand ? <Forkful t={t} full={full} /> : (
      <group><Plate /><group ref={food} position={POINT}><Slice t={t} /></group>{!table && <group position={[-0.225, 0.062, -0.1]} rotation={[Math.PI / 2, Math.PI, 0]}><Fork /></group>}</group> // 집어 들기 전의 포크는 접시 오른쪽에 놓여 있다
    );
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

/* ── the café on its lawn ── */

/** Tables on the grass with a chair on either side (seatAt), and the stall the robot works at, its counter facing the square. */
const furniture = (jp: boolean): Put[] => [
  ...CAFE.tables.flatMap(([x, z], i): Put[] => [
    jp ? { p: "jp:cafetable", at: [x, 0, z], s: 2.4 } : { p: "table_small", at: [x, 0, z], s: [1.3, 1.25, 1.3] },
    ...[seatAt(i).chair, seatAt(i).guest].map((c): Put => ({ ...(jp ? { p: "jp:cafechair", s: 1.9 } : { p: "chair_A_wood", s: 1.5 }), at: [c.x + Math.sin(c.heading) * 0.05, 0, c.z + Math.cos(c.heading) * 0.05], r: c.heading })),
  ]),
];
/** A parasol between each two tables side by side, over both. Drawn on its own and marked solid like a house, so it is
 *  hidden while it stands between the camera and Alice (TownScene). */
const PARASOL = { solid: true, w: 2.4, d: 2.4 };
/** The stall with the café's sign, hidden in the same way: the path up the ridge starts behind it. Narrower than it is, so it stays while she stands right in front of it. */
const STALL = { solid: true, w: 1, d: 3.6 };
const MID = (CAFE.path[1] + CAFE.path[3]) / 2; // 돌길 한가운데의 z. 로봇은 돌길을 따라 오간다

/** The café's lawn on the paving: a rectangle with round corners, and the narrow border round it. */
function lawnOf() {
  const [x0, z0, x1, z1] = CAFE.rect, shape = (m: number, r: number) => { const a = x0 - m, b = x1 + m, c = -z1 - m, d = -z0 + m, s = new THREE.Shape(); s.moveTo(a + r, c); s.lineTo(b - r, c); s.absarc(b - r, c + r, r, -Math.PI / 2, 0, false); s.lineTo(b, d - r); s.absarc(b - r, d - r, r, 0, Math.PI / 2, false); s.lineTo(a + r, d); s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI, false); s.lineTo(a, c + r); s.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5, false); return s; };
  const edge = shape(0.25, 2.25); edge.holes.push(shape(0, 2));
  return { grass: new THREE.ShapeGeometry(shape(0, 2)).rotateX(-Math.PI / 2), edge: new THREE.ShapeGeometry(edge).rotateX(-Math.PI / 2) };
}

/** The barista robot, with a tray in both hands while it carries an order. */
type Barista = { x: number; z: number; heading: number; path: [number, number][]; moving: boolean };
const HERE = { x: CAFE.home[0], z: CAFE.home[1], h: 2, w: 0.45 };
/** Where it stands at each table while it takes an order. */
const BESIDE = GUESTS.map((_, i) => { const [x, z] = waitAt(i); return { x, z, h: 2, w: 0.45 }; });
/** Where each of the four sits, for their answer beside them (ask.tsx). */
const PLACE = GUESTS.map((_, i) => { const { guest: { x, z } } = seatAt(i); return { x, z, h: 2, w: 0.5 }; });

/** Where the robot stands, and the short word at the top of its bubble. */
export type RobotAt = { x: number; z: number; tag: string };
export const ROBOT_HOME: RobotAt = { x: CAFE.home[0], z: CAFE.home[1], tag: "" };
/** Called once a frame, after the camera has moved. */
export type BubbleFollow = (camera: THREE.PerspectiveCamera, size: { width: number; height: number }) => void;

/** What each of them has on the table, in the order of the tables: a latte, hot chocolate (Nietzsche warned against coffee and praised cocoa, in Ecce Homo), tea and green tea. */
const THEIRS = ["latte", "cocoa", "americano", "latte"], TEA: Record<number, string> = { 2: "#b9793a", 3: "#9db55a" };
const NAME = 15; // 이름표 글자의 가장 큰 크기 (px). 로봇의 말풍선과 같은 크기로 보인다 (jay, 2026-12-31: "make the size of the name the same as other text box. We don't need a bigger size for them")
/** One of the four at their table, with a cup and a card with their name, which goes while Alice is asking anybody (`quiet`): it would hang in front of the camera. They look at Alice while she sits with them, and otherwise over their cup. */
function Guest({ i, lang, here, saying, waiting, still, quiet, onPick }: { i: number; lang: Lang; here: boolean; saying: boolean; waiting: boolean; still: boolean; quiet: boolean; onPick: (i: number) => void }) {
  const g = GUESTS[i], { guest: at, chair } = seatAt(i), drink = DRINKS.find((d) => d.key === THEIRS[i])!, front = useMemo(() => ({ x: at.x + Math.sin(at.heading) * 2, z: at.z + Math.cos(at.heading) * 2 + 0.5 }), [at.x, at.z, at.heading]);
  const root = useRef<THREE.Group>(null);
  useFrame(({ camera }) => { if (root.current) root.current.visible = here || whole(camera, at); }); // 앞쪽 탁자의 사람이 카메라에 잘려 소매만 떠 있지 않게
  return (
    <group ref={root} position={[at.x, 0, at.z]} rotation={[0, at.heading, 0]}>
      <Person who={g.key as GuestKey} chair={at} toward={here ? chair : front} speaking={saying} thinking={waiting} still={still} />
      <group position={[0.42, TOP, 0.66]} rotation={[0, 0.6, 0]} scale={K}><TreatModel t={drink} />{TEA[i] && <mesh geometry={fill.tea} material={solid(TEA[i])} position={[0, drink.key === "latte" ? 0.176 : 0.279, 0]} scale={drink.key === "latte" ? 1.31 : 1} />}</group>
      {!quiet && <Pill text={`${g.icon} ${cardOf(i).map((b) => b && pick(lang, b.ko, b.en)).join("")}`} at={[0, 2.65, 0]} h={0.5} bg="#fffdf6" near={3} most={NAME} />}
      <Handle onPick={() => onPick(i)} w={1.25} h={2.4} />
    </group>
  );
}

/** The robot's belly: how high it is, and how far in front of its middle (m). The coins go in there. */
const BELLY = { y: 0.78, out: 0.32 };
export function Cafe({ lang, walker, order, call, still, asking, answer, sitting: withWhom, folk, robot, onStage, onLanded, onWhere, onBarista, onGuest, onSit, onLeft }: {
  /** `asking`: whom Alice is asking now, anywhere. `answer`: how far their answer has come. `sitting`: the table she sits at, or -1, as `onSit` last told. `onGuest`: one of the four was clicked. */
  asking: string; answer?: string; sitting: number; onGuest: (i: number) => void; onSit: (i: number) => void;
  /** The table she chose and hasn't ordered at yet, or -1. The robot goes there when she does, and takes the order. `onLeft`: she walked away from it without ordering. */
  call: number; onLeft: (i: number) => void;
  lang: Lang; walker: MutableRefObject<Walker>; order: Order | null; still: boolean; folk: MutableRefObject<Folk>; robot: MutableRefObject<RobotAt>;
  onStage: (stage: Order["stage"]) => void; onLanded: () => void; onWhere: (at: CafeAt) => void; onBarista: () => void;
}) {
  const jp = VILLAGE.on, asked = asking === "barista", talkingTo = tableOf(asking);
  const [come, setCome] = useState(false); // 손님들의 그림(모두 5 MB 남짓)은 광장이 다 보인 뒤에 받는다
  useEffect(() => { const id = setTimeout(() => setCome(true), 1200); return () => clearTimeout(id); }, []);
  useEffect(() => { const all = folk.current; return () => { for (const g of GUESTS) all[g.key] = undefined; }; }, [folk]);
  const home = CAFE.home;
  const bot = useRef<Barista>({ x: home[0], z: home[1], heading: CAFE.look, path: [], moving: false });
  const body = useRef<THREE.Group>(null), tray = useRef<THREE.Group>(null), plate = useRef<THREE.Group>(null), yum = useRef<THREE.Group>(null);
  const seen = useRef({ stage: "", t: 0, at: "?" as CafeAt | "?", ate: 0, sat: false, hold: false, pop: 0, full: 0, fat: 0, table: -1, away: 0, with: -1, call: -1 }); // full: 배에 들어간 동전의 몫(0~1), fat: 그만큼 불룩해진 배
  const [run, setRun] = useState<CoinRun | null>(null), purse = useMemo(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3() }), []); // 날아가는 동전과 그 두 끝
  const left = useRef(1), belly = useRef<THREE.Mesh>(null), glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffd84d", transparent: true, opacity: 0, depthWrite: false }), []);
  const hand = useRef<THREE.Group>(null), inner = useRef<THREE.Group>(null); // 앨리스의 왼손에 든 음료
  const right = useRef<THREE.Group>(null), bite = useRef<THREE.Group>(null), fit = useRef(""), full = useRef(false); // 오른손의 포크나 빵, 그 꼭대기를 손에서 얼마나 띄울지 잰 메뉴, 포크에 한 입이 올라 있는지
  const [holding, setHolding] = useState(false), [eating, setEating] = useState(false); // 음료를 들고 있는지, 먹을 것도 들고 있는지
  useEffect(() => () => { held.how = held.food = ""; }, []);
  const says = (short: string) => { robot.current.tag = short; }; // 말풍선 위쪽의 짧은 말
  const [mood, setMood] = useState(""); // 먹는 앨리스 머리 위
  const t = (order && mealOf(order.item)) || null, seat = order ? seatAt(order.table) : null;
  const [tx, tz] = order ? CAFE.tables[order.table] : [0, 0];
  const serve = order ? waitAt(order.table) : home; // 주문을 받은 그 자리에서 내려놓는다
  const h0 = seat?.chair.heading ?? 0, spot = ([fwd, side]: number[]): V3 => (seat ? [seat.chair.x + Math.sin(h0) * fwd + Math.cos(h0) * side, TOP, seat.chair.z + Math.cos(h0) * fwd - Math.sin(h0) * side] : [tx, TOP, tz]);
  /** Sends the robot off. It walks round the tables. */
  const send = (c: Barista, to: [number, number]) => { c.path = errand([c.x, c.z], to); };

  /** Where the coins leave her cross-body bag, and where on the robot they go in. */
  const ends = () => { const c = bot.current, w = walker.current.seat ?? walker.current, line = Math.atan2(w.x - c.x, w.z - c.z); purse.from.copy(bag.mouth as THREE.Vector3); purse.to.set(c.x + Math.sin(line) * BELLY.out, BELLY.y, c.z + Math.cos(line) * BELLY.out); };
  useFrame(({ clock, camera }, raw) => {
    const dt = Math.min(raw, 0.1), c = bot.current, w = walker.current, s = seen.current;
    // 앨리스가 어디에 있는지: 카운터 앞이면 로봇이 누구와 앉을지 묻는다. 북서쪽 의자 곁은 카운터에서도 가깝지만, 앉아 있으면 자리에 있는 것이다
    const at: CafeAt = !w.seat && Math.hypot(w.x - CAFE.order[0], w.z - CAFE.order[1]) < ORDER_NEAR ? "counter" : inCafe(w.x, w.z, -1.5) ? "cafe" : "";
    if (at !== s.at) { s.at = at; onWhere(at); }

    // 앨리스가 누구의 탁자에 앉아 있는지. 앉으러 가는 동안부터 그 사람은 말을 걸 수 있는 이가 된다 (다 오면 물음판이 뜬다). 다른 셋은 지나가다 멈춰도 말을 걸 수 없다: 먼저 주문해야 한다
    const on = w.seat ?? w.chair, sits = on ? CAFE.tables.findIndex((_, i) => { const { chair } = seatAt(i); return Math.hypot(on.x - chair.x, on.z - chair.z) < 0.05; }) : -1, now = w.seat ? sits : -1;
    for (const [i, g] of GUESTS.entries()) folk.current[g.key] = i === sits ? PLACE[i] : undefined;
    if (now !== s.with) { s.with = now; onSit(now); }

    const stage = order?.stage ?? "", table = order?.table ?? -1, her = w.seat ?? w, idle = !stage || stage === "done";
    const calls = idle && call >= 0 && sits === call ? call : -1; // 주문을 받으러 갈 탁자
    if (idle && call >= 0 && sits !== call) onLeft(call); // 주문하지 않고 일어났다
    if (stage === "bringing" && s.stage === stage && s.table !== table) send(c, serve); // 가져오는 사이에 다른 탁자로 옮겨 앉았다
    s.table = table;
    if (stage !== s.stage) {
      s.stage = stage; s.t = 0; s.away = 0;
      if (stage === "paying" && t && !order!.landed) { ends(); says(priced(t.price)); setMood(""); setRun({ id: order!.id, n: t.price, from: () => purse.from, to: () => purse.to }); }
      if (stage !== "paying") { setRun(null); s.full = 0; }
      if (stage === "checking" || stage === "gift") { says("…"); setMood(""); }
      if (stage === "making") { send(c, home); left.current = 1; s.ate = 0; s.sat = false; says("🎶"); setMood(""); } // 제자리로 가서 만든다
      if (stage === "bringing") { send(c, serve); says(""); }
      if (stage === "served") { c.heading = Math.atan2(tx - c.x, tz - c.z); says("♡"); }
      if (idle) { says(""); setMood(""); if (calls < 0) send(c, home); }
    }
    if (calls !== s.call) { s.call = calls; if (idle) send(c, calls >= 0 ? waitAt(calls) : home); }
    s.t += dt;
    if (settling(order)) ends();
    if ((settling(order) || calls >= 0) && !c.path.length) c.heading = Math.atan2(her.x - c.x, her.z - c.z); // 주문과 값을 받는 동안은 앨리스를 본다
    s.pop = Math.max(0, s.pop - dt * 7); s.fat += (s.full - s.fat) * Math.min(1, dt * 9);
    const sitting = !!(w.seat && seat && Math.hypot(w.seat.x - seat.chair.x, w.seat.z - seat.chair.z) < 0.05);
    if (stage === "making" && c.path.length) s.t = 0; // 돌아오는 동안은 아직 만들지 않는다
    if (stage === "making" && !c.path.length) c.heading = CAFE.look + Math.PI; // 카운터 쪽으로 돌아서서 만든다
    if (stage === "making" && s.t > (still ? 0.8 : MAKE)) onStage("bringing");
    if (stage === "served") {
      if (s.t > 1.2 && !c.path.length && Math.hypot(c.x - home[0], c.z - home[1]) > 0.1) { send(c, home); says(""); }
      // 그 탁자의 의자에 앉아 있는 동안은 끝나지 않는다. 조금씩 줄다가 한 모금쯤 남는다. 일어서면 치운다
      if (sitting) {
        s.sat = true; s.away = 0; s.ate += dt;
        left.current = Math.max(LAST, 1 - s.ate / SIP);
        setMood(["😋", "♡ ♡", "✨"][Math.floor(s.ate / 3.2) % 3]);
      } else if (s.sat ? (s.away += dt) > KEEP || !at : s.t > EAT) onStage("done");
      else if (s.sat) setMood("");
      else { left.current = Math.max(0, 1 - s.t / EAT); setMood(""); } // 앉지 않고 다른 데로 갔으면, 전처럼 잠시 뒤에 치운다
    }

    // 나온 것은 앉은 앨리스가 잠깐 뒤에 집어 든다. 일어서면 내려놓는다
    const hold = !!(t && stage === "served" && sitting && s.ate > GRAB);
    if (hold !== s.hold) {
      const c = CUP[t?.drink.key ?? ""];
      s.hold = hold; held.how = hold ? c.how : ""; held.cup = hold ? t!.drink.key : ""; held.r = hold ? c.r * K : 0; held.food = hold ? (t!.cake.kind === "cake" ? "fork" : "hand") : ""; held.since = clock.elapsedTime; setHolding(hold);
    }
    if (hand.current) hand.current.visible = false;
    if (right.current) right.current.visible = false;
    /** Draws `g` where `grip` is in her hand. */
    const put = (g: THREE.Group, grip: THREE.Object3D) => { grip.getWorldPosition(v); grip.getWorldQuaternion(q); g.parent!.updateWorldMatrix(true, false); g.position.copy(g.parent!.worldToLocal(v)); g.quaternion.copy(g.parent!.getWorldQuaternion(q2).invert().multiply(q)); g.visible = true; };
    if (hold && t && hand.current && inner.current && held.grip) { inner.current.position.set(0, -CUP[t.drink.key].grip * K, 0); put(hand.current, held.grip); } // 컵의 축이 손 안의 grip 을, 감싸 쥐는 높이가 손바닥을 지난다
    const eats = !!(hold && held.right); if (eats !== eating) setEating(eats);
    full.current = eats && !still && biteOf(clock.elapsedTime - held.since).full;
    if (eats && t && right.current && bite.current) {
      if (t.cake.kind === "cake") { bite.current.position.set(0, 0, 0); fit.current = ""; } // 포크는 쥐는 데가 원점이다
      else if (fit.current !== t.cake.key) { const b = localBox(bite.current); if (!b.isEmpty()) { b.getCenter(v); bite.current.position.set(-v.x * K, BITE - b.max.y * K, -v.z * K); fit.current = t.cake.key; } }
      put(right.current, held.right!);
    }

    // 로봇의 걸음
    c.moving = false;
    if (c.path.length) {
      const [px, pz] = c.path[0], d = Math.hypot(px - c.x, pz - c.z), step = (stage === "bringing" ? PACE : BRISK) * dt; // 쟁반을 들고는 조심조심 움직인다
      if (d > 0.01) c.heading = Math.atan2(px - c.x, pz - c.z);
      if (d <= step) {
        c.x = px; c.z = pz; c.path.shift();
        if (!c.path.length && stage === "bringing") onStage("served");
        if (!c.path.length && px === home[0] && pz === home[1] && stage !== "making") c.heading = CAFE.look; // 제자리에 오면 광장을 본다
      } else { c.x += ((px - c.x) / d) * step; c.z += ((pz - c.z) / d) * step; c.moving = true; }
    }
    robot.current.x = c.x; robot.current.z = c.z;
    // 제자리에서 쉬고 있을 때와, 앉은 앨리스 곁에 주문을 받으러 와 있을 때만 말을 걸 수 있다 (상자는 TownScene 이 띄운다)
    const free = !c.path.length && calls < 0 && (idle || (stage === "served" && s.sat && !sitting)) && Math.hypot(c.x - home[0], c.z - home[1]) < 0.1;
    folk.current.barista = free ? HERE : !c.path.length && calls >= 0 && now === calls ? BESIDE[calls] : undefined;
    if (free) c.heading = asked ? Math.atan2(w.x - c.x, w.z - c.z) : CAFE.look;
    if (body.current) { body.current.visible = whole(camera, c); body.current.position.set(c.x, 0, c.z); const wide = 1 + s.fat * 0.16 + s.pop * 0.04; body.current.scale.set(wide, 1 + s.pop * 0.03, wide); // 동전이 들어갈수록 배가 부르고, 한 닢마다 통통 튄다
      if (belly.current) { belly.current.visible = s.pop > 0.02; glow.opacity = s.pop * 0.55; belly.current.scale.setScalar(0.34 + s.pop * 0.16); }
      body.current.rotation.y += Math.atan2(Math.sin(c.heading - body.current.rotation.y), Math.cos(c.heading - body.current.rotation.y)) * Math.min(1, dt * 10); }
    if (tray.current) tray.current.visible = stage === "bringing";
    if (plate.current) plate.current.visible = stage === "served";
    if (yum.current && seat) yum.current.position.y = 2.95 + Math.sin(s.t * 3) * 0.08; // 앉은 앨리스의 머리 위
  });

  const landed = (n: number) => { seen.current.pop = 1; seen.current.full = t ? n / t.price : 0; says(`+${priced(n)}`); };
  const name = pick(lang, CAFE_NAME.ko, CAFE_NAME.en);
  const [cx, cz] = CAFE.counter, [px0, pz0, px1, pz1] = CAFE.path;
  const stones = useMemo(() => paved(px1 - px0, pz1 - pz0, "#ffffff", px0, pz0), [px0, pz0, px1, pz1]);
  useEffect(() => () => { stones.map?.dispose(); stones.dispose(); }, [stones]);
  const lawn = useMemo(() => lawnOf(), []);
  useEffect(() => () => { for (const g of Object.values(lawn)) g.dispose(); }, [lawn]);
  return (
    <group>
      <Kit id={jp ? "cafe jp" : "cafe"} puts={() => furniture(jp)} />
      {CAFE.parasols.map(([x, z], i) => <group key={i} position={[x, 0, z]} userData={PARASOL}><Kit id="cafe parasol" puts={() => [{ p: "jp:parasol", s: 1.8 }]} /></group>)}
      {!jp && <Part c="#c98a55" at={[cx, 0.7, cz]} s={[1.6, 1.4, 4.6]} />}
      {come && GUESTS.map((g, i) => <Guest key={g.key} i={i} lang={lang} here={withWhom === i} quiet={!!asking} saying={talkingTo === i && answer === "say"} waiting={talkingTo === i && answer === "wait"} still={still} onPick={onGuest} />)}
      {/* 광장 돌바닥 위의 잔디와 낮은 테두리, 그 가운데로 난 광장에서 카운터까지의 돌길 */}
      <mesh geometry={lawn.grass} material={solid("#93c86c")} position={[0, 0.06, 0]} receiveShadow /><mesh geometry={lawn.edge} material={solid("#d3bd9d")} position={[0, 0.065, 0]} receiveShadow />
      <mesh geometry={PLANE} material={stones} position={[(px0 + px1) / 2, 0.075, (pz0 + pz1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[px1 - px0, pz1 - pz0, 1]} receiveShadow />
      <group position={[cx, 0, cz]} userData={STALL}><Kit id="cafe stall" puts={() => [{ p: "jp:stall", r: Math.PI / 2, s: 1.7 }]} /><group rotation={[0, Math.PI / 2, 0]}><Sign text={`☕ ${name}`} at={[0, jp ? 4.75 : 1.6, 0.2]} wide={4.6} tall={0.95} /></group></group>

      <group ref={body} position={[home[0], 0, home[1]]} rotation={[0, CAFE.look, 0]}>
        <Bot color="#b98af0" doing={() => { const c = bot.current, now = order?.stage; return now === "bringing" ? "carry" : c.moving ? "go" : now === "making" ? "work" : ""; }} />
        <Handle onPick={onBarista} w={1.3} h={2.5} />
        <mesh ref={belly} geometry={BALL} material={glow} position={[0, BELLY.y, BELLY.out]} visible={false} raycast={() => null} />
        <group ref={tray} visible={false} position={TRAY}>
          <mesh geometry={TUBE} material={solid("#c98a55")} scale={[0.44, 0.035, 0.44]} castShadow />
          {t && <><group position={[-0.24, 0.02, 0.02]} scale={0.6}><TreatModel t={t.drink} /></group><group position={[0.16, 0.02, 0]} scale={0.6}><TreatModel t={t.cake} /></group></>}
        </group>
      </group>
      <Coins run={run} calm={still} onLand={landed} onDone={onLanded} />

      {t && seat && <>
        <group ref={plate} visible={false}>
          <group position={spot(SPOT.drink)} rotation={[0, h0, 0]} scale={K}><TreatModel t={t.drink} left={left} part={holding ? "table" : "all"} /></group>
          <group position={spot(SPOT.plate)} rotation={[0, h0 + (t.cake.kind === "cake" ? 0 : Math.PI / 2), 0]} scale={K}><TreatModel t={t.cake} left={left} part={eating ? "table" : "all"} /></group>
        </group>
        <group ref={hand} visible={false}><group ref={inner} scale={K}><TreatModel t={t.drink} left={left} part="hand" /></group></group>
        <group ref={right} visible={false}><group ref={bite} scale={K}><TreatModel key={t.cake.key} t={t.cake} left={left} part="hand" full={full} /></group></group>
        <group ref={yum} position={[seat.chair.x, 3.45, seat.chair.z]}>{mood && talkingTo < 0 && <Pill text={mood} at={[0, 0, 0]} h={0.55} bg="#fff29a" near={4} />}</group>
      </>}
    </group>
  );
}

/* ── what the robot says, in a bubble over its head, and the menu ── */

// 로봇의 말은 아래의 큰 상자가 아니라 로봇 머리 위의 말풍선에 뜬다. "+1 JYVE", "🎶" 같은 짧은 말도 그 안에 같이 있다 (jay, 2026-12-27: "이게 너무 많이
// 차지 하니까, 에이전트 말풍선에 같이 나타나도록 해줘"). 메뉴는 앨리스가 앉은 자리로 로봇이 와서 여는 상자 안에 있다. 동전 한 닢마다 다시 그리지 않도록 자리와 짧은 말은 화면에 바로 적는다.
const head = new THREE.Vector3(), TIP = 13, SIDE = 10, HER = 0.72; // 꼬리의 길이, 화면 끝에서 띄울 만큼 (px), 비켜 줄 앨리스와 어깨 옆 토끼의 옆 너비 (m)
const LINGER = 7000; // 내어 준 뒤 말풍선이 떠 있는 시간 (ms)

/** The robot's words, following its head around the screen. They keep off Alice, the map and the buttons. `quiet`: its own box is open and does the talking, so no bubble.
 *  `onMenu` opens its box, when it isn't open. `trouble` is why the last order wasn't paid. `call`: the table where it takes her order, or -1. */
export function CafeBubble({ at, call, order, trouble, robot, follow, walker, quiet, onMenu, lang }: {
  at: CafeAt; call: number; order: Order | null; trouble: Bi | null; robot: MutableRefObject<RobotAt>; follow: MutableRefObject<BubbleFollow | null>; walker: MutableRefObject<Walker>; quiet: boolean; onMenu?: () => void; lang: Lang;
}) {
  const box = useRef<HTMLDivElement>(null), tag = useRef<HTMLSpanElement>(null), tx = (b: Bi) => pick(lang, b.ko, b.en), live = order && order.stage !== "done" ? order : null;
  const [over, setOver] = useState(0), served = live?.stage === "served" ? live.id : 0; // over: 할 말을 다 한 주문
  useEffect(() => { if (!served) return; const id = setTimeout(() => setOver(served), LINGER); return () => clearTimeout(id); }, [served]);
  const shown = !!at && !quiet && (!served || over !== served);
  useLayoutEffect(() => {
    if (!shown) return;
    follow.current = (camera, { width: W, height: H }) => {
      const e = box.current; if (!e) return;
      const { x: rx, z: rz, tag: short } = robot.current, w = walker.current, her = w.seat ?? w, all = e.parentElement!, top = all.getBoundingClientRect().top, side0 = all.getBoundingClientRect().left;
      if (tag.current && tag.current.textContent !== short) { tag.current.textContent = short; tag.current.hidden = !short; }
      head.set(her.x, 2, her.z).project(camera); const ax = ((head.x + 1) / 2) * W, seen = head.z < 1, m = H / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.hypot(camera.position.x - her.x, camera.position.y - 2, camera.position.z - her.z);
      head.set(rx, 2.5, rz).project(camera); const hx = ((head.x + 1) / 2) * W, hy = ((1 - head.y) / 2) * H, on = head.z < 1 && hx > -20 && hx < W + 20 && hy > 0 && hy < H + 40;
      e.dataset.on = on ? "1" : ""; if (!on) return;
      const bw = e.offsetWidth, bh = e.offsetHeight, y0 = hy - TIP - bh;
      let lo = SIDE, hi = W - bw - SIDE;
      if (seen && Math.abs(ax - hx) > 24) { if (ax < hx) lo = Math.max(lo, ax + HER * m); else hi = Math.min(hi, ax - HER * m - bw); } // 앨리스의 얼굴을 덮지 않는다
      const down = H - bh - SIDE; let up = SIDE;
      for (const o of all.querySelectorAll<HTMLElement>(".jt-map, .jt-top > *")) { // 지도와 단추도 덮지 않는다
        const r = o.getBoundingClientRect(), l = r.left - side0, t = r.top - top, b = r.bottom - top; if (!r.height) continue;
        if (o.className.includes("jt-map")) { if (y0 < b + 8 && l > W / 2) hi = Math.min(hi, l - bw - 8); }
        else if (l < hx + bw / 2 && r.right - side0 > hx - bw / 2) up = Math.max(up, b + 8);
      }
      const x = Math.max(SIDE, Math.min(W - bw - SIDE, hi < lo ? (ax < hx ? lo : hi) : Math.max(lo, Math.min(hi, hx - bw / 2)))), y = Math.max(up, Math.min(down, y0)), tail = hx - x;
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.setProperty("--tail", `${Math.max(20, Math.min(bw - 20, tail)).toFixed(1)}px`);
      e.dataset.tail = Math.abs(y - y0) < 2 && tail > -30 && tail < bw + 30 ? "1" : "";
    };
    return () => { follow.current = null; };
  }, [shown, follow, robot, walker]);
  if (!shown) return null;
  const t = live && mealOf(live.item), name = t ? tx(t.name) : "", cost = t ? priced(t.price).replace(" ", "\u00a0") : "";
  const text = !live ? trouble || at === "counter" ? cafeHello(lang, trouble)
      : call >= 0 ? pick(lang, "앉으신 자리에서 주문 받을게요. 천천히 고르세요!", "I'll take your order at your table. No hurry!")
      : order ? pick(lang, "맛있으셨어요? 더 드시고 싶으면 같이 앉을 분을 고르세요.", "Did you like it? For more, just pick somebody to sit with.") : pick(lang, "어서 오세요! 같이 앉을 분을 고르시면, 자리로 주문 받으러 갈게요.", "Welcome! Pick somebody to sit with, and I'll come to the table to take your order.")
    : live.stage === "checking" ? pick(lang, `${name}, 합쳐서 ${cost}예요. 지갑을 볼게요…`, `${name}, that's ${cost}. Let me look at your wallet…`)
    : live.stage === "gift" ? pick(lang, "JYVE가 조금 모자라네요. 어깨의 토끼가 챙겨 준대요!", "You're a little short of JYVE. The rabbit on your shoulder is giving you some!")
    : live.stage === "paying" ? live.landed ? pick(lang, "동전은 다 들어왔어요. 지불을 확인하고 있어요…", "I've got all the coins. Just checking the payment…") : pick(lang, `${name}, 합쳐서 ${cost}예요. 고맙습니다!`, `${name}, that's ${cost}. Thank you!`)
    : live.stage === "making" ? live.free ? pick(lang, "데브넷이 지금 답하지 않아서 값을 받을 수가 없네요. 오늘은 그냥 드릴게요!", "The devnet isn't answering, so I can't take your money. This one's on the house!") : pick(lang, `${cost} 잘 받았어요! 얼른 만들어서 갖다 드릴게요.`, `Got your ${cost}! I'll make it now and bring it over.`)
    : live.stage === "bringing" ? pick(lang, `${name} 가지고 가요. 조심조심…`, `Here comes your ${name}. Careful, careful…`)
    : pick(lang, `${name} 나왔습니다. 천천히 즐기세요! 다 드시면 아무 데나 누르세요.`, `Here's your ${name}. Enjoy! Click anywhere when you're done.`);
  return (
    <div ref={box} className="jt-robot" role="group" aria-label={pick(lang, "로봇 바리스타의 말", "The robot barista says")}>
      <span ref={tag} className="jt-robot-tag" aria-hidden hidden />
      <p aria-live="polite">{text}</p>
      {onMenu && !live && (call >= 0 || at === "counter") && <button type="button" className="jt-robot-go" onClick={onMenu}>☕ {call >= 0 ? pick(lang, "메뉴 보기", "See the menu") : pick(lang, "자리 고르기", "Pick a table")}</button>}
      {live?.hash && <a className="jt-paid" href={`${DEVNET_PAGES}/tx/${live.hash}`} target="_blank" rel="noreferrer">🧾 {pick(lang, `영수증: ${cost}`, `Receipt: ${cost}`)} ↗</a>}
    </div>
  );
}

/** What the robot says before anything is ordered: why the last order wasn't paid (`trouble`), what it can get her at the table where she sits (`table`), or, at the counter, whom she would like to sit with. */
export const cafeHello = (lang: Lang, trouble: Bi | null, table = -1) => trouble ? pick(lang, trouble.ko, trouble.en)
  : GUESTS[table] ? pick(lang, `무엇을 드릴까요? 주문하시면 ${withKo(GUESTS[table].name.ko)} 이야기하실 수 있어요.`, `What would you like? Once you've ordered, you can talk with ${GUESTS[table].name.en.replace(/^The /, "the ")}.`)
  : pick(lang, `${CAFE_NAME.ko}에 어서 오세요! 저는 로봇 바리스타예요. 누구와 앉으시겠어요? 자리로 주문 받으러 갈게요.`, `Welcome to the ${CAFE_NAME.en}! I'm the robot barista. Whom would you like to sit with? I'll come to the table to take your order.`);

/** 니체와, 카페 주인과: 받침이 있으면 "과". */
const withKo = (name: string) => `${name}${(name.charCodeAt(name.length - 1) - 0xac00) % 28 ? "과" : "와"}`;

/** Whom to sit with, in the robot's box at the counter. She goes there at once, and the robot takes the order at the table. */
export const CafeSeats = ({ lang, onGuest }: { lang: Lang; onGuest: (i: number) => void }) => (
  <div className="jt-menu-with" role="group" aria-label={pick(lang, "누구와 앉을까요?", "Whom to sit with")}>
    {GUESTS.map((g, i) => <button key={g.key} type="button" onClick={() => onGuest(i)}><span aria-hidden>{g.icon}</span> {cardOf(i).map((b) => b && pick(lang, b.ko, b.en)).join("")}</button>)}
  </div>
);

/** The menu, in the robot's own box, under its greeting (jay, 2026-12-27: "하단의 대화 박스는 필요없고. 그 내용을 원래 npc의 대화상자에 넣으면 될 듯"). `has` is how much JYVE her wallet holds. */
export function CafeMenu({ has, lang, onOrder }: { has?: string; lang: Lang; onOrder: (key: string) => void }) {
  const [tab, setTab] = useState<"drinks" | "cakes">("drinks"), [got, setGot] = useState<{ drinks?: Treat; cakes?: Treat }>({}); // got: 고른 음료와 고른 케이크
  const list = useRef<HTMLDivElement>(null), at = useRef(0), first = got.drinks ?? got.cakes, tx = (b: Bi) => pick(lang, b.ko, b.en);
  // 하나를 고르면 남은 쪽의 목록이 나오고, 둘째를 고르는 순간 둘 값을 같이 낸다. 두 번 빠르게 누른 것이 새로 나온 목록까지 고르지 않게 잠깐 받지 않는다
  const choose = (m: Treat, now: number) => {
    if (now - at.current < 400) return;
    const all = { ...got, [tab]: m }; at.current = now;
    if (all.drinks && all.cakes) onOrder(mealKey(all.drinks.key, all.cakes.key)); else { setGot(all); setTab(tab === "drinks" ? "cakes" : "drinks"); }
  };
  useEffect(() => { if (first) list.current?.querySelector("button")?.focus({ preventScroll: true }); }, [first]); // 누른 단추가 사라지므로 새 목록으로 옮긴다
  return (
    <div className="jt-menu" data-scroll role="group" aria-label={pick(lang, "카페 메뉴", "Café menu")}>
      <div className="jt-menu-tabs" role="tablist" aria-label={pick(lang, "메뉴", "Menu")}>
        {(["drinks", "cakes"] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{k === "drinks" ? `🥤 ${pick(lang, "음료", "Drinks")}` : `🍰 ${pick(lang, "케이크와 빵", "Cakes & bakes")}`}{got[k] && " ✓"}</button>)}
        {has !== undefined && <b>👛 {Number(has).toLocaleString(undefined, { maximumFractionDigits: 2 })} JYVE</b>}
      </div>
      <p className="jt-menu-step" aria-live="polite">{!first ? pick(lang, "음료 하나와 케이크나 빵 하나를 같이 드려요. 먼저 하나 골라 보세요.", "You get a drink and a cake or bake together. Pick the first one.")
        : got.drinks ? pick(lang, `✓ ${tx(first.name)}, ${priced(first.price)}. 같이 드실 케이크나 빵도 골라 주세요.`, `✓ ${tx(first.name)}, ${priced(first.price)}. Now pick a cake or bake to go with it.`)
        : pick(lang, `✓ ${tx(first.name)}, ${priced(first.price)}. 같이 드실 음료도 골라 주세요.`, `✓ ${tx(first.name)}, ${priced(first.price)}. Now pick a drink to go with it.`)}</p>
      <div className="jt-menu-list" role="tabpanel" ref={list}>
        {(tab === "drinks" ? DRINKS : CAKES).map((m) => <button key={m.key} type="button" className="jt-menu-item" aria-pressed={got[tab]?.key === m.key} onClick={(e) => choose(m, e.timeStamp)}><span aria-hidden>{m.icon}</span><b>{tx(m.name)}</b><i>{priced(m.price)}</i></button>)}
      </div>
      <small className="jt-menu-n">{pick(lang, "둘 다 고르면 두 값이 지갑에서 바로 나가요. 시험용 토큰이라 진짜 돈은 아니에요.", "Both prices leave your wallet as soon as you've picked the two. These are test tokens, not real money.")} {pick(lang, "카페 이름은 알랭 드 보통의 책을 좋아하는 마음으로 붙였고, 인생학교(The School of Life)와는 관계가 없어요.", "The café is named out of love for Alain de Botton's books. It has no connection with The School of Life.")}</small>
    </div>
  );
}
