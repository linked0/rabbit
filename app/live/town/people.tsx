"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { BOX, Pill, UNSEEN, type V3 } from "./art";
import type { Folk } from "./ask";
import { sit, walk, wave, type Turn } from "./body";
import { Seat } from "./chair";
import { Kip, kipFile, type Doing } from "./kip";
import { wrap } from "./walk";

// 원더랜드에 있는 이들. 방문자는 앨리스(alice.tsx), 안내하는 이는 어깨의 작은 토끼(genie.tsx), 에이전트는 로봇이다. 제이버스를 이상한 나라처럼 둘러본다는 이야기다
// (jay, 2026-12-21: "a user is alice who explore the Jverse like wonderland. and the Rabbit is a guide"). Jay 와 예전 로봇은 자유 이용(CC0) 모델이다
// (jay, 2026-12-21: "can you find a good assets for other characters Jay, Rabbit, Agents"):
//   Jay     VRoid 견본 HairSample_Male, 주황 후드로 물들였다            scripts/town-people.py
//   로봇    Formonaut Studio 의 KIP-07 (kip.tsx). 그 파일이 없으면 100Avatars 의 Polybot (scripts/town-cast.mjs)
// 12/23 에 에이전트를 산 모델(둥근 고양이)로 바꿨다가, 예전 것이 낫다고 해서 되돌렸다
// (jay, 2026-12-23: "For rabbit and agents in the Town, the previous version looks better so revert them"). 방마다 서 있던 큰 흰 토끼는 12/27 에 없앴다.
// Jay 나 에이전트를 누르면 앨리스가 그 앞으로 걸어가 마주 선다(TownScene 의 meet). 누르기 쉽게 몸을 덮는 보이지 않는 상자를 둔다.
// 물음판(ask.tsx)이 떠 있는 동안에는 하던 일을 멈추고 앨리스를 본다 (jay, 2026-12-26: "각 캐릭터 npc로 만들기").

/* ── the files ── */

/** Loads once, right away or (`later`) when somebody first asks. A failed load is tried again the next time somebody asks. */
export const once = <T,>(make: () => Promise<T>, later = false) => { let p: Promise<T> | null = null; const get = () => (p ??= make().catch((e) => { p = null; throw e; })); if (!later && typeof window !== "undefined") get().catch(() => {}); return get; };
/** What a file holds, or null until it is here. Somebody whose file never comes is simply not drawn. */
export function useFile<T>(get: () => Promise<T>) { const [x, set] = useState<T | null>(null); useEffect(() => { let on = true; get().then((v) => { if (on) set(() => v); }, () => {}); return () => { on = false; }; }, [get]); return x; }
export const shadows = (o: THREE.Object3D) => o.traverse((x) => { if (x instanceof THREE.Mesh) { x.castShadow = true; x.frustumCulled = false; } });
export const heightOf = (o: THREE.Object3D) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return b.max.y - Math.min(0, b.min.y); };
const calmly = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const packed = () => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l; };

const jayFile = once(async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync("/live/town/jay.vrm")).userData.vrm as VRM;
  VRMUtils.rotateVRM0(vrm); shadows(vrm.scene); vrm.scene.scale.setScalar(2.95 / heightOf(vrm.scene));
  return vrm;
});
const robotFile = once(async () => {
  try { return { kip: await kipFile() }; } catch (e) { console.warn("Wonderland: the new robot is not here, so the agents are the older one.", e); }
  const old = await packed().loadAsync("/live/town/robot.glb");
  old.scene.traverse((o) => { if (o instanceof THREE.Mesh) skin ??= (o.material as THREE.MeshStandardMaterial).map; });
  return { old };
});
let skin: THREE.Texture | null = null; // 예전 로봇의 그림. 그림이 없는 조각도 이것으로 칠한다

/** A box over somebody you can click: the mouse turns into a hand over it, and a click (not a drag) calls `onPick`. */
export function Handle({ onPick, w, h }: { onPick?: () => void; w: number; h: number }) {
  if (!onPick) return null;
  const click = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onPick(); };
  return <mesh geometry={BOX} material={UNSEEN} position={[0, h / 2, 0]} scale={[w, h, w]} onClick={click}
    onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }} />;
}

type Alice = MutableRefObject<{ x: number; z: number; path: unknown[]; ask?: string }>;
/** Turn somebody a little further towards Alice while `asked`, and back to the way they stand (`turn`) afterwards. */
export function lookAt(o: THREE.Object3D, alice: { x: number; z: number } | false | undefined, turn: number, dt: number) {
  const to = alice ? Math.atan2(alice.x - o.position.x, alice.z - o.position.z) : turn;
  o.rotation.y += wrap(to - o.rotation.y) * Math.min(1, dt * 5);
}

/* ── Jay ── */

/** Jay, who meets visitors in front of the fountain: waving, with one small hop as he says hello. `asked` is set while Alice is asking him something,
 *  and `saying` while his answer comes: then he moves his mouth. */
export function Jay({ at, turn = 0, still, seated, chatter, asked, saying, alice, onPick }: {
  at: V3; turn?: number; still: boolean; seated?: boolean; chatter?: string; asked?: boolean; saying?: boolean; alice?: Alice; onPick?: () => void;
}) {
  const g = useRef<THREE.Group>(null), hop = useRef(0), vrm = useFile(jayFile);
  useFrame(({ clock, camera }, raw) => {
    if (!vrm || !g.current) return;
    const dt = Math.min(raw, 0.05), t = (hop.current += dt), now = still ? 0 : clock.elapsedTime, bone: Turn = (b, x, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); };
    if (g.current.position.distanceTo(camera.position) > 70) return; // 멀리서는 움직임이 보이지 않는다
    if (seated) sit(bone, now); else if (asked) walk(bone, 0, 0, now); else wave(bone, now);
    lookAt(g.current, asked && alice?.current, turn, dt);
    g.current.position.y = at[1] + (t < 0.5 && !still && !seated ? Math.sin(t * 2 * Math.PI) ** 2 * 0.35 : 0);
    const face = vrm.expressionManager;
    face?.setValue("relaxed", 0.7); face?.setValue("aa", (t < 2.6 || saying) && !still ? Math.abs(Math.sin(now * 9)) * 0.55 : 0); face?.setValue("blink", still ? 0 : Math.max(0, 1 - Math.abs(((now + 1.7) % 3.9) - 0.09) / 0.08));
    vrm.update(still ? 0 : dt);
  });
  return (
    <group ref={g} position={at} rotation={[0, turn, 0]}>
      {vrm && <group position={seated ? [0, 0.06, 0] : [0, 0, 0]}><group position={seated ? [0, -0.72, 0] : [0, 0, 0]}><primitive object={vrm.scene} /></group></group>}
      {seated && <Seat />}
      {chatter && <Pill text={chatter} at={[0, 3.55, 0]} h={0.72} />}
      <Handle onPick={onPick} w={1.4} h={3.1} />
    </group>
  );
}

/* ── the agents ── */

const BONES: Record<string, string> = { hips: "Hips", spine: "Spine", chest: "Spine1", neck: "Neck", head: "Head", ...Object.fromEntries(["Left", "Right"].flatMap((S) => [["UpperLeg", "UpLeg"], ["LowerLeg", "Leg"], ["Foot", "Foot"], ["UpperArm", "Arm"], ["LowerArm", "ForeArm"], ["Hand", "Hand"]].map(([a, b]) => [S.toLowerCase() + a, S + b]))) };
const coats = new Map<string, THREE.Material>();
/** The older robot in one colour. The picture's alpha says where it is painted; the rest stays black and white. */
function coat(map: THREE.Texture, color: string) {
  let c = coats.get(color); if (c) return c;
  c = new THREE.MeshLambertMaterial({ map, color });
  c.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "vec4 own = texture2D(map, vMapUv); diffuseColor.rgb = own.rgb * mix(vec3(1.0), diffuse, clamp(own.a * 2.0 - 1.0, 0.0, 1.0));"); };
  coats.set(color, c);
  return c;
}
const TALL = 2.3, DROP = 0.5; // 로봇의 키와, 벌리고 선 팔을 내리는 각도

/** A robot in one colour. Agents are robots here. `doing` is asked every frame; seated, it is on a chair. */
export function Bot({ color, seated, doing }: { color: string; seated?: boolean; doing?: () => Doing }) {
  const file = useFile(robotFile), [calm] = useState(calmly);
  return <>
    {file?.kip && <Kip file={file.kip} color={color} seated={seated} doing={doing} calm={calm} />}
    {file?.old && <OldBot file={file.old} color={color} seated={seated} moving={() => /^(go|carry)$/.test(doing?.() ?? "")} calm={calm} />}
    {seated && <Seat />}
  </>;
}
function OldBot({ file, color, seated, moving, calm }: { file: GLTF; color: string; seated?: boolean; moving: () => boolean; calm: boolean }) {
  const me = useRef({ go: 0, t: 0, off: Math.random() * 9 });
  const own = useMemo(() => {
    const body = clone(file.scene), bones = new Map<string, THREE.Object3D>();
    body.traverse((o) => { bones.set(o.name.replace(/^mixamorig:?/, ""), o); if (o instanceof THREE.Mesh) o.material = coat((o.material as THREE.MeshStandardMaterial).map ?? skin!, color); });
    shadows(body);
    const turn: Turn = (b, x, y = 0, z = 0) => { bones.get(BONES[b])?.rotation.set(x, y, z); };
    const k = TALL / heightOf(body); walk(turn, 0, 0, 0, DROP);
    return { body, turn, k };
  }, [file, color]);
  useFrame(({ clock }, raw) => {
    const s = me.current, dt = Math.min(raw, 0.05), now = calm ? 0 : clock.elapsedTime + s.off;
    if (seated) { sit(own.turn, now, DROP); return; }
    s.go += ((moving() && !calm ? 0.8 : 0) - s.go) * Math.min(1, dt * 9); s.t += dt * 8;
    walk(own.turn, s.go, s.t, now, DROP);
  });
  return <group position={[0, seated ? 0.02 : 0, 0]} rotation={[0, Math.PI, 0]} scale={own.k}><primitive object={own.body} /></group>;
}

const spare = new THREE.Vector3();
/** Whether somebody standing at `at` is far enough behind the near plane to be drawn whole. In a talk that plane is metres in front of the camera (TownScene), so whoever walks through it would be
 *  cut open. What counts is how deep they stand in the picture, not how far from the camera. */
export const whole = (camera: THREE.Camera, at: { x: number; z: number }, ground = 0) => -spare.set(at.x, ground + 1.1, at.z).applyMatrix4(camera.matrixWorldInverse).z > (camera as THREE.PerspectiveCamera).near + 1.1;
/** Where an agent walks: a part of a circle round the fountain, `r` metres from its middle, between two directions (0 is south, π/2 east). */
export type Arc = [r: number, a0: number, a1: number];
/** Agents out for a walk, back and forth in front of their own shops. A click stops one, and so does Alice asking it something (`asked`): it turns to her, and
 *  walks on once she has gone. `id` is its key in npcs.ts, and it keeps where it is now in `folk`. */
export function Stroller({ id, arc: [r, a0, a1], color, pace = 2.4, still, asked, alice, folk, onPick }: {
  id: string; arc: Arc; color: string; pace?: number; still: boolean; asked: boolean;
  alice: Alice; folk: MutableRefObject<Folk>; onPick: (id: string, x: number, z: number, turn: number) => void;
}) {
  const g = useRef<THREE.Group>(null), me = useRef({ d: -1, held: false });
  const len = r * Math.abs(a1 - a0);
  useFrame(({ clock, camera }, raw) => {
    const o = g.current, s = me.current, dt = Math.min(raw, 0.1), here = (folk.current[id] ??= { x: 0, z: 0, h: 2, w: 0.45 });
    if (!o) return;
    o.visible = whole(camera, o.position);
    here.x = o.position.x; here.z = o.position.z;
    if (asked || alice.current.ask === id) s.held = true; // 물으러 오는 앨리스를 기다린다
    if (s.d < 0) s.d = (clock.elapsedTime * pace) % (len * 2); // 처음에는 저마다 다른 자리에서 걷기 시작한다
    if (s.held) {
      const a = alice.current, dx = a.x - o.position.x, dz = a.z - o.position.z;
      if (!a.path.length && Math.hypot(dx, dz) > 7) s.held = false; // 앨리스가 다른 데로 가 버렸다
      else { o.rotation.y += wrap(Math.atan2(dx, dz) - o.rotation.y) * Math.min(1, dt * 5); return; }
    }
    if (still) return;
    s.d = (s.d + dt * pace) % (len * 2);
    const back = s.d > len, k = (back ? len * 2 - s.d : s.d) / len;
    const a = a0 + (a1 - a0) * k, way = (back ? -1 : 1) * Math.sign(a1 - a0);
    o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    o.rotation.y = Math.atan2(Math.cos(a) * way, -Math.sin(a) * way);
  });
  const pick = () => { const o = g.current; if (!o) return; me.current.held = true; onPick(id, o.position.x, o.position.z, o.rotation.y); };
  return <group ref={g} position={[Math.sin(a0) * r, 0, Math.cos(a0) * r]}><Bot color={color} doing={() => (me.current.held ? "hi" : still ? "" : "go")} /><Handle onPick={pick} w={1.3} h={2.5} /></group>;
}
