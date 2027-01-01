"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { Pill } from "./art";
import type { Folk } from "./ask";
import { march, strideOf, type Turn } from "./body";
import { CLIMB, WAY_LONG, alongWay, heightAt } from "./ground";
import { lift } from "./lift";
import { Handle, heightOf, once, shadows, useFile, whole } from "./people";
import { PILGRIMS, type Pilgrim } from "./pilgrims";
import { wrap, type Walker } from "./walk";

// 들길을 걷는 순례자들 (jay, 2027-01-01: "이 사람들과도 대화할 수 있도록 이들은 산티아고 여행자들이야"). 누구인지는 pilgrims.ts 에 있다. 처음에는 원뿔과 공으로 만든 작은 인형이었는데, 마주 서서
// 이야기하려고 사람으로 바꿨다. 토끼 언덕의 서쪽 끝에서 들어서서 언덕 위를 걷고, 들을 지나 대성당의 마을까지 간다. 말을 걸거나 누르면 멈춰서 앨리스를 보고, 앨리스가 가면 다시 걷는다.
// 다섯 사람의 파일은 모두 5 MB 쯤이라, 앨리스가 리프트를 타거나 언덕을 오르기 시작할 때에야 받는다.

const FILES = Object.fromEntries(PILGRIMS.map(({ key, walks }) => [key, once(async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(walks.file)).userData.vrm as VRM;
  VRMUtils.rotateVRM0(vrm); shadows(vrm.scene); vrm.scene.scale.setScalar(walks.tall / heightOf(vrm.scene));
  return vrm;
}, true)])) as Record<string, () => Promise<VRM>>;

/** Where the way ends for them, a little before the town, and how far from Alice somebody has to be to leave it there and set out again at its beginning. */
const END = WAY_LONG - 14, UNSEEN_AT = 48;
const STAFF = new THREE.CylinderGeometry(0.03, 0.036, 1, 8), WOOD = new THREE.MeshStandardMaterial({ color: "#8a5f3a", roughness: 0.9 }), LONG = 0.78; // 지팡이의 길이: 키의 몇 배
const hand = new THREE.Vector3(), foot = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Where somebody on the way is: `m` metres along it, `side` metres to the right of its middle, `far` metres from Alice. */
type Step = { m: number; side: number; held: boolean; far?: number };
/** Where somebody walks who would otherwise walk through another: `side`, or a step aside from whoever is right in front of them. Metres to the right of the path's middle. */
export function aside(me: Step, side: number, others: Step[]) {
  const block = others.find((o) => o !== me && o.m - me.m > -0.8 && o.m - me.m < 3.4 && Math.abs(o.side - side) < 0.9 && (o.held || o.m > me.m));
  return block ? block.side + (block.side > 0 ? -1.25 : 1.25) : side;
}

function Walking({ who, vrm, all, still, asked, saying, greeting, alice, folk, onPick }: {
  who: Pilgrim; vrm: VRM; all: Record<string, Step>; still: boolean; asked: boolean; saying: boolean; greeting?: string;
  alice: MutableRefObject<Walker>; folk: MutableRefObject<Folk>; onPick: (id: string, x: number, z: number, turn: number) => void;
}) {
  const { key, walks: { tall, pace, side } } = who, g = useRef<THREE.Group>(null), staff = useRef<THREE.Mesh>(null), s = useRef({ go: 0, t: side * 3 + pace, say: 0, look: 0, near: false }).current, [hi, setHi] = useState(false), me = all[key];
  const right = useMemo(() => vrm.humanoid.getRawBoneNode("rightMiddleProximal" as VRMHumanBoneName) ?? vrm.humanoid.getRawBoneNode("rightHand" as VRMHumanBoneName)!, [vrm]);
  useEffect(() => { const here = folk.current; return () => { here[key] = undefined; }; }, [folk, key]);
  useFrame(({ clock, camera }, raw) => {
    const o = g.current; if (!o) return;
    const dt = Math.min(raw, 0.1), now = still ? 0 : clock.elapsedTime + tall * 7, a = alice.current, first = !o.userData.set, k = (n: number) => (still || first ? 1 : Math.min(1, dt * n));
    const dx = a.x - o.position.x, dz = a.z - o.position.z, d = first ? 99 : Math.hypot(dx, dz);
    if (asked || a.ask === key) me.held = true;
    if (me.held && !a.path.length && d > 7) me.held = false; // 앨리스가 다른 데로 가 버렸다
    if (!me.held && !still) {
      if (me.m < END) me.m = Math.min(END, me.m + dt * pace * s.go);
      else { const from = alongWay(0); if (Math.hypot(a.x - from.x, a.z - from.z) > UNSEEN_AT && d > UNSEEN_AT) { me.m = 0; me.side = side; } } // 마을에 닿으면 기다렸다가, 보는 이가 없을 때 언덕 서쪽 끝에서 다시 들어선다
    }
    me.side += (aside(me, side, Object.values(all)) - me.side) * Math.min(1, dt * 1.6);
    const spot = alongWay(me.m), x = spot.x - Math.cos(spot.turn) * me.side, z = spot.z + Math.sin(spot.turn) * me.side, y = heightAt(x, z);
    s.go += ((me.held || still || me.m >= END ? 0 : 1) - s.go) * k(6); s.t += (dt * pace * s.go * Math.PI * 2) / strideOf(tall); s.say += ((saying ? 1 : 0) - s.say) * k(5);
    if (!me.held || first) { o.position.x = x; o.position.z = z; }
    const drop = tall * 0.49 * (1 - Math.cos(0.4 * Math.sin(s.t) * s.go)); o.position.y = heightAt(o.position.x, o.position.z) - drop; // 다리를 벌린 만큼 몸이 내려가, 발이 땅에 닿아 있다
    o.rotation.y = first ? spot.turn : o.rotation.y + wrap((me.held ? Math.atan2(dx, dz) : spot.turn) - o.rotation.y) * k(4);
    o.userData.set = true; o.visible = whole(camera, o.position, y);
    const here = (folk.current[key] ??= { x: 0, y: 0, z: 0, h: tall * 0.86, w: 0.5 }); here.x = o.position.x; here.z = o.position.z; here.y = heightAt(here.x, here.z);
    me.far = d; const near = d < 9 && !me.held && Math.abs(a.y - here.y) < 6 && !Object.values(all).some((p) => p !== me && (p.far ?? 99) < d); // 가장 가까운 한 사람만 인사한다
    if (near !== s.near) { s.near = near; setHi(near); }
    if (o.position.distanceTo(camera.position) > 90 && !first) return; // 멀리서는 걸음이 보이지 않는다
    s.look += ((me.held ? 0 : near ? Math.max(-0.9, Math.min(0.9, wrap(Math.atan2(dx, dz) - o.rotation.y))) : 0) - s.look) * k(3); // 곁을 지나는 앨리스를 돌아본다
    march(((b, x, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); }) as Turn, s.go, s.t, now, s.say, s.look);
    const face = vrm.expressionManager; face?.setValue("aa", still ? 0 : s.say * Math.abs(Math.sin(now * 8.3)) * 0.6); face?.setValue("blink", still ? 0 : Math.max(0, 1 - Math.abs((now % 4.1) - 0.09) / 0.08));
    vrm.update(still ? 0 : dt);
    // 지팡이: 쥔 손을 지나고 끝은 땅을 짚는다. 걸을 때는 왼발과 함께 앞에 짚었다가, 몸이 지나가면 들어서 다시 앞으로 옮긴다
    o.updateMatrixWorld(); o.worldToLocal(right.getWorldPosition(hand));
    const p = (((s.t / (Math.PI * 2) + 0.15) % 1) + 1) % 1, far = strideOf(tall), down = p < 0.62, q = down ? p / 0.62 : (p - 0.62) / 0.38, reach = down ? 0.5 - far * p : 0.5 - far * 0.62 * (1 - q * q * (3 - 2 * q));
    foot.set(hand.x - 0.06, 0, (hand.z + 0.06) * (1 - s.go) + (hand.z + reach - 0.05) * s.go); const turned = o.rotation.y, wx = o.position.x + foot.x * Math.cos(turned) + foot.z * Math.sin(turned), wz = o.position.z - foot.x * Math.sin(turned) + foot.z * Math.cos(turned);
    foot.y = heightAt(wx, wz) - o.position.y + (down ? 0 : Math.sin(q * Math.PI) * 0.2 * s.go);
    const long = tall * LONG, m = staff.current!; hand.sub(foot).normalize(); m.quaternion.setFromUnitVectors(UP, hand); m.scale.set(1, long, 1); m.position.copy(foot).addScaledVector(hand, long / 2);
  });
  const pick = () => { const o = g.current; if (!o) return; me.held = true; onPick(key, o.position.x, o.position.z, o.rotation.y); };
  return (
    <group ref={g}>
      <primitive object={vrm.scene} />
      <mesh ref={staff} geometry={STAFF} material={WOOD} castShadow />
      {hi && greeting && <Pill text={greeting} at={[0, tall + 0.55, 0]} h={0.6} />}
      <Handle onPick={pick} w={1.4} h={tall + 0.1} />
    </group>
  );
}
function One(p: Omit<Parameters<typeof Walking>[0], "vrm">) { const vrm = useFile(FILES[p.who.key]); return vrm && <Walking {...p} vrm={vrm} />; }

/** The five of them. They are fetched once Alice is on her way up (or already there). `asking` is whom she talks to, and `saying` is set while the answer comes. */
export function Pilgrims({ still, asking, saying, alice, folk, onPick }: {
  still: boolean; asking: string; saying: boolean; alice: MutableRefObject<Walker>; folk: MutableRefObject<Folk>; onPick: (id: string, x: number, z: number, turn: number) => void;
}) {
  const [come, setCome] = useState(false), all = useRef<Record<string, Step>>(Object.fromEntries(PILGRIMS.map(({ key, walks }) => [key, { m: walks.from, side: walks.side, held: false }]))).current;
  useFrame(() => { const a = alice.current; if (!come && (lift.riding || a.y > 5 || a.into === "lift" || (a.x < CLIMB[14][0] && a.path.length > 8))) setCome(true); });
  return come ? <>{PILGRIMS.map((who) => <One key={who.key} who={who} all={all} still={still} asked={asking === who.key} saying={saying && asking === who.key} greeting={asking ? undefined : "👋 Buen Camino!"} alice={alice} folk={folk} onPick={onPick} />)}</> : null;
}
