"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { BALL, BOX, DOME, PLANE, Part, Pill, TUBE, solid, type V3 } from "./art";
import { Sign } from "./Buildings";
import type { Folk } from "./ask";
import { Say } from "./hud";
import { Kit } from "./kit";
import { paved } from "./land";
import { CAFE_NAME, CAKES, DRINKS, type Treat } from "./menu";
import type { Put } from "./pieces";
import { CAFE, ORDER_NEAR, inCafe, seatAt } from "./places";
import { Bot, Handle } from "./people";
import { VILLAGE } from "./village";
import { held, type Walker } from "./walk";

// 광장 서쪽(분수를 보는 방문자의 왼쪽)의 노천카페 (jay, 2026-12-23: "Can you create a cafe in front of the Gate on the grass that is open-air cafe. One agent can receive
// an order from Alice from all kind of Starbucks menu like beverage and cake. Than Agent brings the ordered menu and Alice can enjoy it,all of which
// is jut for fun"). 이름과 메뉴는 우리 것이다: 다른 회사의 가게 이름, 로고, 상표가 붙은 메뉴 이름은 쓰지 않고, 어느 카페에나 있는 음료와 케이크만 둔다.
// 주문을 받는 이는 에이전트 로봇이다. 앨리스가 카운터 앞에 서면 메뉴가 뜨고, 고르면 앨리스는 빈 탁자로 가고, 로봇은 잠깐 만든 뒤 쟁반을
// 머리에 이고 탁자까지 가져온다. 로봇을 누르면 앨리스가 카운터 앞으로 간다. 돈은 받지 않는다. 자리와 걷는 땅은 places.ts 의 CAFE.
// 앨리스는 의자에 앉아서 기다리고, 받은 것을 조금씩 즐기며 사용자가 다른 곳을 누르거나 방향키를 누를 때까지 앉아 있는다 (jay, 2026-12-23: "If click
// the beverage, alice sit down on the chair and enjoy it before a user click something"). 일어서면 로봇이 상을 치운다.
// 마시는 것은 나온 뒤에야 손에 들고 시작한다 (jay, 2026-12-23: "컵을 들고 마셔야하는데", "나오기도 전에 마시는 시늉을 하네"). 음료는 컵째 들고,
// 크루아상 · 머핀 · 쿠키는 하나를 집고, 케이크는 포크로 먹는다. 접시는 탁자에 남는다. 손에 든 것의 꼭대기(빨대 끝, 잔의 테두리, 한 입)가 입에 닿는다.

/* ── the menu ── */

const MENU = [...DRINKS, ...CAKES];
const treatOf = (key: string) => MENU.find((t) => t.key === key) ?? MENU[0];

/** One order, from the menu to an empty plate: the robot makes it, brings it to the table, Alice eats it, and then it's done. */
export type Order = { item: string; table: number; stage: "making" | "bringing" | "served" | "done" };
/** Where Alice is: away, in the café, or at the counter where she can order. */
export type CafeAt = "" | "cafe" | "counter";

const MAKE = 2.6, EAT = 11, SIP = 48, LAST = 0.15, PACE = 3.2, TOP = 1.2; // 만드는 데 걸리는 초, 서서 먹을 때와 앉아서 즐길 때 걸리는 초, 끝까지 남는 몫, 로봇의 걸음, 탁자 윗면의 높이
/** Served, an order is drawn at 0.6 of its size on the tray: about a real cup in her hand. She picks it up `GRAB` s after it is in front of her. */
const K = 0.6, GRAB = 0.7;
/** How far above her grip the bite of a croissant, muffin, cookie or forkful is (m), so it meets her mouth: matched to the "lip" arm angles in body.ts. */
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
/** Where the order is put down, from her chair (forward, to her left): drinks under her left hand as it rests, plates further in. */
const SPOT = { drink: [0.682, 0.136], plate: [0.8, 0.05] };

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
  coffee: flat(0.118, 0.276), crema: new THREE.RingGeometry(0.088, 0.118, 30).rotateX(-Math.PI / 2).translate(0, 0.277, 0), foam: flat(0.157, 0.173), cocoa: flat(0.12, 0.241), foot: flat(0.045, 0.104),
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
function TreatModel({ t, left, part = "all" }: { t: Treat; left?: MutableRefObject<number>; part?: Piece }) {
  const jp = VILLAGE.on, food = useRef<THREE.Group>(null), hand = part === "hand", table = part === "table";
  useFrame(() => { if (food.current) food.current.scale.setScalar(Math.max(0.12, left?.current ?? 1)); }); // 한 입씩 줄어든다
  switch (t.kind) {
    case "drink": return <Drink t={t} left={left} part={part} />;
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

/* ── the café on its lawn ── */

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

/** The café's lawn on the paving: a rectangle with round corners, and the narrow border round it. */
function lawnOf() {
  const [x0, z0, x1, z1] = CAFE.rect, shape = (m: number, r: number) => { const a = x0 - m, b = x1 + m, c = -z1 - m, d = -z0 + m, s = new THREE.Shape(); s.moveTo(a + r, c); s.lineTo(b - r, c); s.absarc(b - r, c + r, r, -Math.PI / 2, 0, false); s.lineTo(b, d - r); s.absarc(b - r, d - r, r, 0, Math.PI / 2, false); s.lineTo(a + r, d); s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI, false); s.lineTo(a, c + r); s.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5, false); return s; };
  const edge = shape(0.25, 2.25); edge.holes.push(shape(0, 2));
  return { grass: new THREE.ShapeGeometry(shape(0, 2)).rotateX(-Math.PI / 2), edge: new THREE.ShapeGeometry(edge).rotateX(-Math.PI / 2) };
}

/** The barista robot, with a tray on its head while it carries an order. */
type Barista = { x: number; z: number; heading: number; path: [number, number][]; moving: boolean };
const HERE = { x: CAFE.home[0], z: CAFE.home[1], h: 2, w: 0.45 };

export function Cafe({ lang, walker, order, still, asked, folk, onStage, onWhere, onBarista }: {
  lang: Lang; walker: MutableRefObject<Walker>; order: Order | null; still: boolean; asked: boolean; folk: MutableRefObject<Folk>;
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
  const [fwd, side] = t?.kind === "drink" ? SPOT.drink : SPOT.plate, h0 = seat?.chair.heading ?? 0;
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
    if (hold !== s.hold) {
      const c = hold && t ? CUP[t.key] : undefined;
      s.hold = hold; held.how = hold ? c?.how ?? "lip" : ""; held.cup = c ? t!.key : ""; held.r = c ? c.r * K : 0; held.since = clock.elapsedTime; setHolding(hold);
    }
    const hh = hand.current, inn = inner.current, grip = held.grip;
    if (hh) hh.visible = false;
    if (hold && t && hh && inn && grip) {
      const c = CUP[t.key];
      if (fit.current !== t.key && c) { inn.position.set(0, -c.grip * K, 0); fit.current = t.key; } // 컵의 축이 손 안의 grip 을, 감싸 쥐는 높이가 손바닥을 지난다
      else if (fit.current !== t.key) { const b = localBox(inn); if (!b.isEmpty()) { b.getCenter(v); inn.position.set(-v.x * K, BITE - b.max.y * K, -v.z * K); fit.current = t.key; } }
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
    // 제자리에서 쉬고 있을 때만 말을 걸 수 있다 (물음판은 TownScene 이 띄운다)
    const free = !c.path.length && (!stage || stage === "done") && Math.hypot(c.x - home[0], c.z - home[1]) < 0.1;
    folk.current.barista = free ? HERE : undefined;
    if (free) c.heading = asked ? Math.atan2(w.x - c.x, w.z - c.z) : CAFE.look;
    if (body.current) { body.current.position.set(c.x, 0, c.z); body.current.rotation.y += Math.atan2(Math.sin(c.heading - body.current.rotation.y), Math.cos(c.heading - body.current.rotation.y)) * Math.min(1, dt * 10); }
    if (tray.current) tray.current.visible = stage === "bringing";
    if (plate.current) plate.current.visible = stage === "served";
    if (yum.current && seat) yum.current.position.y = 2.95 + Math.sin(s.t * 3) * 0.08; // 앉은 앨리스의 머리 위
  });

  const name = pick(lang, CAFE_NAME.ko, CAFE_NAME.en);
  const [cx, cz] = CAFE.counter, [px0, pz0, px1, pz1] = CAFE.path;
  const stones = useMemo(() => paved(px1 - px0, pz1 - pz0, "#ffffff", px0, pz0), [px0, pz0, px1, pz1]);
  useEffect(() => () => { stones.map?.dispose(); stones.dispose(); }, [stones]);
  const lawn = useMemo(() => lawnOf(), []);
  useEffect(() => () => { for (const g of Object.values(lawn)) g.dispose(); }, [lawn]);
  return (
    <group>
      <Kit id={jp ? "cafe jp" : "cafe"} puts={() => furniture(jp)} />
      {CAFE.tables.map(([x, z], i) => <group key={i} position={[x - 1.6, 0, z]} userData={PARASOL}><Kit id="cafe parasol" puts={() => [{ p: "jp:parasol", s: 1.8 }]} /></group>)}
      {!jp && <Part c="#c98a55" at={[cx, 0.7, cz]} s={[1.6, 1.4, 4.6]} />}
      {/* 광장 돌바닥 위의 잔디와 낮은 테두리, 그 가운데로 난 광장에서 카운터까지의 돌길 */}
      <mesh geometry={lawn.grass} material={solid("#93c86c")} position={[0, 0.06, 0]} receiveShadow /><mesh geometry={lawn.edge} material={solid("#d3bd9d")} position={[0, 0.065, 0]} receiveShadow />
      <mesh geometry={PLANE} material={stones} position={[(px0 + px1) / 2, 0.075, (pz0 + pz1) / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[px1 - px0, pz1 - pz0, 1]} receiveShadow />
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

/** What the barista says: the menu at the counter, then how the order is coming along. `onAsk` opens the questions, when they aren't open already. */
export function CafeSay({ at, order, lang, calm, onOrder, onAsk }: { at: CafeAt; order: Order | null; lang: Lang; calm: boolean; onOrder: (key: string) => void; onAsk?: () => void }) {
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
          {onAsk && <button type="button" className="jt-menu-ask" onClick={onAsk}>💬 {pick(lang, "물어보기", "Ask")}</button>}
        </div>
        <div className="jt-menu-list" role="tabpanel">
          {list.map((m) => <button key={m.key} type="button" className="jt-menu-item" onClick={() => onOrder(m.key)}><span aria-hidden>{m.icon}</span>{tx(m.name)}</button>)}
        </div>
      </div>
    </Say>
  );
}
