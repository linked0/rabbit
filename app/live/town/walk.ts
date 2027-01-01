import type { Object3D } from "three";
import type { Rect } from "./places";

// 광장(TownScene)과 건물 안(Inside)이 같이 쓰는 걸음. 방향키 · WASD 는 한글 자판에서도 되게 e.code 로 읽는다.

export const SPEED = 9;
/** How near Alice has to stop for somebody's questions to open by themselves (m). */
export const ASK_NEAR = 2.8;
/** How high the café chairs' seats are (m). Sitting Alice comes down to it. */
export const SEAT = 0.8;
/** How high the café tables' tops are (m). */
export const TABLE = 1.2;
export const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
/** `face` is the way the camera looks at the end of the path, and `turn` the way the visitor looks there when it isn't the same (at a café table).
 *  `into` is the building to enter at the end of the path, or "lift" to ride it. `busy` is set while the visitor walks in, or is on the lift: keys wait. */
/** `meet` is where the one Alice was sent to stands, set while she walks up to them: when she gets there the camera frames the two of them face to face instead of turning to a door. */
/** `ask` is the one she walks up to in order to ask them something (a key of npcs.ts): their questions open when she gets there. */
/** `chair` is where she sits down when she reaches the end of her path, and `seat` where she sits now: she is drawn there, while x and z stay
 *  beside it on open ground, so walking off from the chair never starts inside the table. A walk, a key or a click on her gets her up. */
/** `y` is how high the ground under her is (ground.ts). `ride` is set while she is on the lift up or down the hill: she walks on, rides, and walks off. `then` is where she was sent on the
 *  other level, and what she does there: she goes on to it when she is off the lift. */
export type Goal = { face?: number; turn?: number; into?: string; meet?: [number, number] };
export type Ride = { up: boolean; stage: "on" | "ride" | "off"; t: number };
export type Walker = Goal & { x: number; y: number; z: number; path: [number, number][]; ride?: Ride; then?: Goal & { to: [number, number] }; ask?: string; chair?: Seat; seat?: Seat; busy?: boolean; keys: Set<string>; fresh: boolean; heading: number; step: number };
/** A chair: where she sits and the way she looks from it. */
export type Seat = { x: number; z: number; heading: number };
/** How she takes her drink at a café table: through a straw, or with the cup's rim to her lips. Empty while her hands are free. */
export type Hold = "" | "straw" | "lip";
/** What Alice holds at a café table. The café sets `how` and `since` (the clock when she took it) and draws the thing at `grip`, a point in
 *  her left hand that whichever Alice is drawn puts there. That Alice lifts it to her mouth now and then. For a drink the café also sets `cup`
 *  (its menu key, for the arm angles fitted to that cup in body.ts) and `r` (the cup's radius where her hand wraps it, m), so the grip sits that
 *  far from her palm and her fingers close round that width. In her other hand is what she eats: a fork for cake, or the thing itself (`food`),
 *  drawn at `right`. An Alice without that hand leaves `right` empty, and the plate stays as it is. */
export const held: { how: Hold; since: number; grip: Object3D | null; cup: string; r: number; food: "" | "fork" | "hand"; right: Object3D | null } = { how: "", since: 0, grip: null, cup: "", r: 0, food: "", right: null };
/** Alice's cross-body bag, which is also her purse (bag.tsx). `hang` is the point at her hip where it hangs from its strap, set by whichever Alice is drawn, its z the way
 *  the bag's front looks. It is `open` while money comes or goes: her right hand opens it (`lift`, 0 to 1), and the coins leave and enter at `mouth`, a point in the world. */
export const bag = { hang: null as Object3D | null, open: false, lift: 0, mouth: { x: 0, y: 1.2, z: 0 } };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The way the held keys point, turned to the way the camera looks. Null when nothing is held. */
export function pushed(w: Walker, frame: number): [number, number] | null {
  let kx = 0, kz = 0;
  for (const k of w.keys) { const d = MOVES[k]; if (d) { kx += d[0]; kz += d[1]; } }
  if (!kx && !kz) return null;
  const cos = Math.cos(frame), sin = Math.sin(frame);
  return [kx * cos + kz * sin, kz * cos - kx * sin];
}

/** One step in a direction. Walking into a wall at an angle slides along it, and round things are walked around. */
export function stride(w: Walker, [dx, dz]: [number, number], dt: number, free: (x: number, z: number) => boolean) {
  const n = SPEED * dt / Math.hypot(dx, dz), nx = w.x + dx * n, nz = w.z + dz * n;
  w.heading = Math.atan2(dx, dz);
  if (free(nx, nz)) { w.x = nx; w.z = nz; return true; }
  if (Math.abs(dx) > 0.05 && free(nx, w.z)) { w.x = nx; return true; }
  if (Math.abs(dz) > 0.05 && free(w.x, nz)) { w.z = nz; return true; }
  // 벤치나 꽃밭처럼 작은 것에 막히면 비켜 돌아간다. 옆으로 3 m 안에 앞이 트인 쪽이 있으면 그쪽으로, 되도록 조금만 비켜서. 벽 앞에서는 그대로 선다
  const l = Math.hypot(dx, dz), fx = dx / l, fz = dz / l, side = (k: number) => { for (let s = 0.2; s <= 3; s += 0.2) { const x = w.x + fz * s * k, z = w.z - fx * s * k; if (!free(x, z)) return Infinity; if (free(x + fx * 0.35, z + fz * 0.35)) return s; } return Infinity; };
  const right = side(1), left = side(-1), k = right <= left ? 1 : -1, m = SPEED * dt;
  if (Math.min(right, left) < Infinity) for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2) * k, on = Math.max(0.5, Math.cos(a)) * m, x = w.x + (fx * Math.cos(a) + fz * Math.sin(a)) * on, z = w.z + (fz * Math.cos(a) - fx * Math.sin(a)) * on;
    if (free(x, z)) { w.x = x; w.z = z; return true; }
  }
  return false;
}

/** The visitor on the ground: a spring in the step, and turning the way they walk. */
/** Sitting down and getting up, she slides the short way between the chair and the open ground beside it. The body reads `userData.seated`. */
export function pose(g: Object3D, w: Walker, moved: boolean, calm: boolean, dt: number) {
  const u = g.userData, s = w.seat, x = s ? s.x : w.x, z = s ? s.z : w.z, y = w.y + (moved && !calm && !s ? Math.abs(Math.sin(w.step * 11)) * 0.1 : 0);
  if (!!s !== !!u.seated) { u.seated = !!s; u.glide = 0.4; }
  u.carried = w.ride?.stage === "ride";
  u.glide = Math.max(0, (u.glide ?? 0) - dt);
  if (u.glide > 0 && !calm) { const k = Math.min(1, dt * 12); g.position.set(g.position.x + (x - g.position.x) * k, y, g.position.z + (z - g.position.z) * k); }
  else g.position.set(x, y, z);
  g.rotation.y += wrap((s ? s.heading : w.heading) - g.rotation.y) * Math.min(1, dt * 12);
}

/** Does she go on her own feet? Her body, her hair and her bag move as in walking only then. On a chair and on the lift, which carries her along, she keeps still (jay, 2027-01-01: "리프트 타면 가만히 좀 서 있도록 해줘. 계속 걷고 있는데"). `was` is where she was the last time. */
export function afoot(her: Object3D, was: { x: number; z: number }) {
  const { x, z } = her.position, went = Math.hypot(x - was.x, z - was.z) > 0.004; was.x = x; was.z = z;
  return went && !her.userData.seated && !her.userData.carried;
}

/** Turn the visitor to look at the camera, or away again if they already do. The camera stands on the `yaw` side of them. */
export function turnAround(w: Walker, yaw: number) {
  if (w.busy || w.keys.size) return;
  if (w.seat) { w.seat = undefined; return; } // 앉아 있으면 일어나기만 한다
  w.path = []; w.face = w.turn = w.into = w.chair = w.then = undefined;
  w.heading = Math.abs(wrap(w.heading - yaw)) < Math.PI / 2 ? yaw + Math.PI : yaw;
}

/* ── indoors ── */

const BODY = 0.6; // 방문자의 반지름
export type Floor = { size: [w: number, d: number, h: number]; blocks: Rect[] };
/** Where you come in, and the mat you leave by. The door is always in the middle of the open side. */
export const entry = ([, d]: Floor["size"]): [number, number] => [0, d / 2 - 2.5];
export const onMat = ([, d]: Floor["size"], x: number, z: number) => Math.abs(x) < 1.5 && z > d / 2 - 1.3;
export const roomFree = ({ size: [w, d], blocks }: Floor, x: number, z: number) =>
  Math.abs(x) <= w / 2 - 0.9 && z >= -d / 2 + 0.9 && z <= d / 2 - 0.6 && !blocks.some(([x0, z0, x1, z1]) => x > x0 - BODY && x < x1 + BODY && z > z0 - BODY && z < z1 + BODY);
