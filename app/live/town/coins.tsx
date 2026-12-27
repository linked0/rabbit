"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BALL, FONT, canvasTexture, lit } from "./art";

// 돈이 오가는 모습 (jay, 2026-12-27: "레디 플레이어원에서 돈을 먹을때 돈이 여러개가 줄줄이 이동하는 액션"). JYVE 동전이 한 닢씩 줄지어, 모두 같은 길을 따라
// 날아가 받는 이에게 빨려 들어간다. 카페에서 값을 낼 때(앨리스의 미니백 → 로봇)와 토끼에게 JYVE 를 받을 때(토끼 → 미니백) 쓴다. 미니백은 bag.tsx.

/** One stream of coins. `from` and `to` are read every frame, so it follows people who move. A new `id` starts a new stream. */
export type CoinRun = { id: number; n: number; from: () => THREE.Vector3; to: () => THREE.Vector3 };
export const MOST = 30, GIFT = 20; // 한 줄에 날아가는 동전은 많아야 이만큼(가장 비싼 음료와 케이크를 같이 시킨 값), 토끼가 줄 때는 이만큼
const LIFT = 0.35, GAP = 0.085, FLY = 0.8, REST = 0.55; // 미니백을 들어 여는 동안, 동전과 동전 사이, 한 닢이 나는 시간, 다 닿은 뒤 잠깐 (초)
const GLINTS = 3; // 동전 하나가 끌고 가는 반짝이
/** How long a stream of `n` coins takes, to the moment the last one lands (s). */
export const flight = (n: number) => LIFT + (n - 1) * GAP + FLY;

const coin = new THREE.CylinderGeometry(0.17, 0.17, 0.045, 26);
let gold: THREE.Material[] | null = null;
/** The rim, and a face with a J on both sides. */
function golds() {
  if (gold) return gold;
  const face = canvasTexture(128, 128, (g) => {
    g.fillStyle = "#f5b301"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#ffd84d"; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#a86400"; g.font = `800 74px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("J", 64, 68);
  });
  const both = new THREE.MeshBasicMaterial({ map: face });
  return (gold = [new THREE.MeshBasicMaterial({ color: "#e09a00" }), both, both]);
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), top = new THREE.Vector3(), side = new THREE.Vector3(), o = new THREE.Object3D();
/** A point on the one path all the coins take: up out of the giver in an arch, a small swing to the side, and down into the receiver. */
export function along(from: THREE.Vector3, to: THREE.Vector3, k: number, out: THREE.Vector3) {
  const far = from.distanceTo(to), u = 1 - k;
  top.copy(from).lerp(to, 0.42); top.y = Math.max(from.y, to.y) + 0.9 + far * 0.35;
  side.set(to.z - from.z, 0, from.x - to.x).normalize().multiplyScalar(Math.sin(k * Math.PI * 2) * 0.22 * Math.min(1, far));
  return out.set(0, 0, 0).addScaledVector(from, u * u).addScaledVector(top, 2 * u * k).addScaledVector(to, k * k).add(side);
}

/** The coins of `run`. `onLand` hears how many have landed so far, and `onDone` when it is over. With `calm` nothing flies: they are all there at once. */
export function Coins({ run, calm, onLand, onDone }: { run: CoinRun | null; calm: boolean; onLand?: (landed: number) => void; onDone?: () => void }) {
  const coins = useRef<THREE.InstancedMesh>(null), glints = useRef<THREE.InstancedMesh>(null), s = useRef({ id: 0, t: 0, landed: 0, over: true });
  const mats = useMemo(golds, []), at = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { for (const m of [coins.current, glints.current]) if (m) { m.count = 0; m.frustumCulled = false; } }, []);
  useFrame((_, raw) => {
    const c = coins.current, g = glints.current, x = s.current;
    if (!c || !g) return;
    if (!run) { c.count = g.count = 0; x.over = true; return; }
    if (x.id !== run.id) Object.assign(x, { id: run.id, t: 0, landed: 0, over: false });
    if (x.over) return;
    x.t += Math.min(raw, 0.1);
    const n = Math.min(MOST, run.n), end = calm ? 0 : flight(n), landed = calm ? n : Math.max(0, Math.min(n, Math.floor((x.t - LIFT - FLY) / GAP) + 1));
    if (landed !== x.landed) { x.landed = landed; onLand?.(landed); }
    c.count = calm ? 0 : n; g.count = calm ? 0 : n * GLINTS;
    if (!calm) {
      a.copy(run.from()); b.copy(run.to());
      for (let i = 0; i < n; i++) {
        const t = (x.t - LIFT - i * GAP) / FLY, k = t * t * (1.6 - 0.6 * t); // 천천히 떠올라 빨라지면서 빨려 들어간다
        const show = t > 0 && t < 1, size = show ? Math.min(1, t * 7, 0.35 + (1 - t) * 4) : 0;
        along(a, b, Math.max(0, Math.min(1, k)), at);
        o.position.copy(at); o.rotation.set(Math.PI / 2, x.t * 9 + i * 0.7, 0, "YXZ"); o.scale.setScalar(size); o.updateMatrix(); c.setMatrixAt(i, o.matrix);
        for (let j = 0; j < GLINTS; j++) {
          const lag = t - 0.05 * (j + 1), q = Math.max(0, lag * lag * (1.6 - 0.6 * lag));
          along(a, b, Math.min(1, q), at);
          o.position.copy(at); o.position.y += Math.sin(i * 5 + j * 2) * 0.05; o.rotation.set(0, 0, 0); o.scale.setScalar(show && lag > 0 ? 0.045 - j * 0.011 : 0); o.updateMatrix(); g.setMatrixAt(i * GLINTS + j, o.matrix);
        }
      }
      c.instanceMatrix.needsUpdate = g.instanceMatrix.needsUpdate = true;
    }
    if (x.t > end + REST) { x.over = true; c.count = g.count = 0; onDone?.(); }
  });
  return (<>
    <instancedMesh ref={coins} args={[coin, mats, MOST]} />
    <instancedMesh ref={glints} args={[BALL, lit("#fff1a8"), MOST * GLINTS]} />
  </>);
}
