"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { Pill, type V3 } from "./art";
import { sit, walk, wave, type Turn } from "./body";
import { Kit } from "./kit";
import { boughtModel } from "./pieces";

// J-Town 에 있는 이들. 방문자는 앨리스(alice.tsx), 안내하는 이는 흰 토끼, 에이전트는 로봇이다. 제이버스를 이상한 나라처럼 둘러본다는 이야기다
// (jay, 2026-12-21: "a user is alice who explore the Jverse like wonderland. and the Rabbit is a guide"). 셋 다 자유 이용(CC0) 모델이다
// (jay, 2026-12-21: "can you find a good assets for other characters Jay, Rabbit, Agents"):
//   Jay     VRoid 견본 HairSample_Male, 주황 후드로 물들였다            scripts/town-people.py
//   토끼    Quaternius 의 Rabbit, 가발을 벗기고 조끼를 빨갛게            scripts/town-cast.mjs
//   로봇    100Avatars 의 Polybot, 에이전트마다 색을 달리 칠한다        scripts/town-cast.mjs
// 토끼와 에이전트는 산 모델로 바꿨다 (jay, 2026-12-23: "Can you change the rabbit asset to more cute. and also the agent", "Rabbit is kind of big
// currently which is not harmonic with other chracters in size"). 둘 다 Midnight Misfit Studio 의 것이라 jp.bin 에 담겨 온다(scripts/town-jp.mjs):
//   토끼    Cozy Farm Animals 의 토끼. 갈색 털을 하얗게 칠해 흰 토끼로. 네 발로 서서 귀 끝이 Jay 의 허리께에 온다
//   에이전트 Cozy Cats 의 둥근 고양이. 에이전트마다 털을 제 색으로 옅게 칠한다. 이상한 나라의 체셔 고양이처럼
// jp.bin 이 없으면 위의 자유 이용 모델을 그대로 쓴다.

/* ── the files ── */

/** Loads once. A failed load is tried again the next time somebody asks. */
const once = <T,>(make: () => Promise<T>) => { let p: Promise<T> | null = null; const get = () => (p ??= make().catch((e) => { p = null; throw e; })); if (typeof window !== "undefined") get().catch(() => {}); return get; };
/** What a file holds, or null until it is here. Somebody whose file never comes is simply not drawn. */
function useFile<T>(get: () => Promise<T>) { const [x, set] = useState<T | null>(null); useEffect(() => { let on = true; get().then((v) => { if (on) set(() => v); }, () => {}); return () => { on = false; }; }, [get]); return x; }
const shadows = (o: THREE.Object3D) => o.traverse((x) => { if (x instanceof THREE.Mesh) { x.castShadow = true; x.frustumCulled = false; } });
const heightOf = (o: THREE.Object3D) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return b.max.y - Math.min(0, b.min.y); };
const calmly = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const packed = () => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l; };

const jayFile = once(async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync("/live/town/jay.vrm")).userData.vrm as VRM;
  VRMUtils.rotateVRM0(vrm); shadows(vrm.scene); vrm.scene.scale.setScalar(2.95 / heightOf(vrm.scene));
  return vrm;
});
// 산 토끼의 갈색 털과 크림색 배를 흰 토끼의 색으로
const WHITE: Record<string, string> = { "Farm Rabbit Fur": "#f6f2eb", "Farm Rabbit Cream": "#fff9f0" };
const rabbitFile = once(async () => {
  const bought = await boughtModel("rabbit");
  if (!bought) return { cute: false, gltf: await packed().loadAsync("/live/town/rabbit.glb") };
  const gltf = await packed().parseAsync(bought, "");
  gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial, c = WHITE[m.name]; if (c) m.color.set(c); } });
  return { cute: true, gltf };
});
const robotFile = once(() => packed().loadAsync("/live/town/robot.glb"));
/** The agents' model: the bought cat, or the free robot when jp.bin isn't here. */
const agentFile = once(async () => {
  const bought = await boughtModel("cat");
  if (bought) return { cat: true as const, gltf: await packed().parseAsync(bought, "") };
  const gltf = await robotFile();
  gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) skin ??= (o.material as THREE.MeshStandardMaterial).map; });
  return { cat: false as const, gltf };
});
let skin: THREE.Texture | null = null; // 로봇 그림. 그림이 없는 조각도 이것으로 칠한다

/* ── Jay ── */

/** Jay, who meets visitors at the arch: waving, hopping when he starts a new line, and moving his mouth while he says it. */
export function Jay({ at, turn = 0, line = 0, still, seated, chatter }: { at: V3; turn?: number; line?: number; still: boolean; seated?: boolean; chatter?: string }) {
  const g = useRef<THREE.Group>(null), hop = useRef({ line, t: 0 }), vrm = useFile(jayFile);
  useFrame(({ clock, camera }, raw) => {
    if (!vrm || !g.current) return;
    const h = hop.current, dt = Math.min(raw, 0.05), now = still ? 0 : clock.elapsedTime, bone: Turn = (b, x, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); };
    if (h.line !== line) { h.line = line; h.t = 0; }
    h.t += dt;
    if (g.current.position.distanceTo(camera.position) > 70) return; // 멀리서는 움직임이 보이지 않는다
    if (seated) sit(bone, now); else wave(bone, now);
    g.current.position.y = at[1] + (h.t < 0.5 && !still && !seated ? Math.sin(h.t * 2 * Math.PI) ** 2 * 0.35 : 0);
    const face = vrm.expressionManager;
    face?.setValue("relaxed", 0.7); face?.setValue("aa", h.t < 2.6 && !still ? Math.abs(Math.sin(now * 9)) * 0.55 : 0); face?.setValue("blink", still ? 0 : Math.max(0, 1 - Math.abs(((now + 1.7) % 3.9) - 0.09) / 0.08));
    vrm.update(still ? 0 : dt);
  });
  return (
    <group ref={g} position={at} rotation={[0, turn, 0]}>
      {vrm && <group position={seated ? [0, 0.06, 0] : [0, 0, 0]}><group position={seated ? [0, -0.72, 0] : [0, 0, 0]}><primitive object={vrm.scene} /></group></group>}
      {seated && <Seat />}
      {chatter && <Pill text={chatter} at={[0, 3.55, 0]} h={0.72} />}
    </group>
  );
}
const Seat = () => <Kit id="seat" puts={() => [{ p: "chair_A_wood", at: [0, 0, -0.1], s: 1.5 }]} />;

/* ── the rabbit ── */

/** The White Rabbit, who waits inside every building and dances in the square. It looks around, and waves now and then. */
export function Rabbit({ tall, dance = false }: { tall?: number; dance?: boolean }) {
  const file = useFile(rabbitFile), [calm] = useState(calmly);
  const own = useMemo(() => {
    if (!file) return null;
    const { gltf, cute } = file, body = clone(gltf.scene), mixer = new THREE.AnimationMixer(body), play = (n: string) => mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, n)!).play();
    shadows(body); const idle = play("Idle"), hello = play(cute ? "NibbleHop" : "Wave"), step = play("Walk"); // 산 토끼는 손 대신 깡충 뛴다
    hello.setEffectiveWeight(0); step.setEffectiveWeight(0); mixer.update(0); body.scale.setScalar(1); body.scale.setScalar(1 / heightOf(body));
    return { body, mixer, idle, hello, step, tall: tall ?? (cute ? RABBIT_TALL : 2.55) };
  }, [file, tall]);
  useEffect(() => () => { own?.mixer.stopAllAction(); }, [own]);
  const t = useRef(0);
  useFrame((_, raw) => {
    if (!own || calm) return;
    const dt = Math.min(raw, 0.05), was = t.current % 8; t.current += dt;
    const w = t.current % 8, k = dance ? 0.75 : Math.max(0, Math.min(1, w / 0.25, (3.3 - w) / 0.3)); // 8초마다 두 번 손을 흔든다
    if (!dance && w < was) own.hello.time = 0;
    own.hello.setEffectiveWeight(k); own.step.setEffectiveWeight(dance ? 0.6 : 0); own.idle.setEffectiveWeight(dance ? 0 : 1 - k);
    own.mixer.update(dt * (dance ? 1.25 : 1));
  });
  return own && <group scale={own.tall}><primitive object={own.body} /></group>;
}
/** The bought rabbit's height, ears included: about Jay's waist. */
export const RABBIT_TALL = 1.55;
/** True once the rabbit is the bought one, so signs over it can come down to its height. */
export const useCuteRabbit = () => useFile(rabbitFile)?.cute ?? false;

/** The rabbit in the square, dancing where the street dancer used to be: it hops, sways, and squashes a little as it lands. */
export function DancingRabbit({ at, turn = 0, still }: { at: V3; turn?: number; still: boolean }) {
  const g = useRef<THREE.Group>(null), cute = useCuteRabbit();
  useFrame(({ clock }) => {
    if (!g.current || still) return;
    const t = clock.elapsedTime * 3.4, up = Math.abs(Math.sin(t)), low = Math.max(0, 0.25 - up);
    g.current.position.y = at[1] + up * (cute ? 0.22 : 0.34);
    g.current.rotation.set(0, turn + Math.sin(t / 2) * 0.4, Math.sin(t) * 0.09);
    g.current.scale.set(1 + low * 0.22, 1 - low * 0.35, 1 + low * 0.22);
  });
  return (<>
    <group ref={g} position={at} rotation={[0, turn, 0]}><Rabbit tall={cute ? RABBIT_TALL * 1.1 : 3.1} dance /></group>
    <Pill text="♪ ♫" at={[at[0], cute ? 2.55 : 4.1, at[2]]} h={0.72} bg="#fff29a" />
  </>);
}

/* ── the agents ── */

const BONES: Record<string, string> = { hips: "Hips", spine: "Spine", chest: "Spine1", neck: "Neck", head: "Head", ...Object.fromEntries(["Left", "Right"].flatMap((S) => [["UpperLeg", "UpLeg"], ["LowerLeg", "Leg"], ["Foot", "Foot"], ["UpperArm", "Arm"], ["LowerArm", "ForeArm"], ["Hand", "Hand"]].map(([a, b]) => [S.toLowerCase() + a, S + b]))) };
const coats = new Map<string, THREE.Material>();
/** The robot in one colour. The picture's alpha says where it is painted; the rest stays black and white. */
function coat(map: THREE.Texture, color: string) {
  let c = coats.get(color); if (c) return c;
  c = new THREE.MeshLambertMaterial({ map, color });
  c.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "vec4 own = texture2D(map, vMapUv); diffuseColor.rgb = own.rgb * mix(vec3(1.0), diffuse, clamp(own.a * 2.0 - 1.0, 0.0, 1.0));"); };
  coats.set(color, c);
  return c;
}
const TALL = 2.3, DROP = 0.5; // 로봇의 키와, 벌리고 선 팔을 내리는 각도

type Agent = { color: string; seated?: boolean; moving?: () => boolean };
/** An agent in one colour: a cat (or, without jp.bin, a robot). It walks while `moving` says so, and otherwise stands or sits. */
export function Bot(props: Agent) {
  const file = useFile(agentFile);
  return file && (file.cat ? <Cat {...props} gltf={file.gltf} /> : <Robot {...props} file={file.gltf} />);
}

const COAT = new Set(["CatBase", "CatBand", "CatPatch", "CatMask", "CatTip"]), CREAM = new Set(["CatBib", "CatSocks", "CatBelly"]);
const catPaints = new Map<string, THREE.Material>();
/** The cat's coat in the agent's colour, made pale; its bib, socks and belly cream; eyes, nose and ears as they are. */
function catPaint(src: THREE.MeshStandardMaterial, color: string) {
  const key = `${src.name} ${color}`; let m = catPaints.get(key); if (m) return m;
  const c = COAT.has(src.name) ? new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.4) : CREAM.has(src.name) ? new THREE.Color("#fff6e6") : src.color;
  m = new THREE.MeshLambertMaterial({ color: c, name: src.name }); catPaints.set(key, m);
  return m;
}
/** How tall a standing cat is (ears included), and how high a chair's seat is. The model is 0.59 m tall. */
export const CAT_TALL = 1.3, SEAT_Y = 0.7;
function Cat({ gltf, color, seated, moving }: Agent & { gltf: GLTF }) {
  const [calm] = useState(calmly), me = useRef({ go: 0 });
  const own = useMemo(() => {
    const body = clone(gltf.scene), mixer = new THREE.AnimationMixer(body), act = (n: string) => mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, n)!).play();
    body.traverse((o) => { if (o instanceof THREE.Mesh) o.material = catPaint(o.material as THREE.MeshStandardMaterial, color); });
    shadows(body);
    const idle = act("Idle"), step = act("Walk"), sit = act("Sit");
    step.timeScale = 1.5; mixer.update(Math.random() * 3); // 고양이마다 다른 때에서 시작한다
    return { body, mixer, idle, step, sit };
  }, [gltf, color]);
  useEffect(() => () => { own.mixer.stopAllAction(); }, [own]);
  useFrame((_, raw) => {
    const s = me.current, dt = Math.min(raw, 0.05);
    s.go += ((moving?.() && !calm ? 1 : 0) - s.go) * Math.min(1, dt * 9);
    own.sit.setEffectiveWeight(seated ? 1 : 0); own.step.setEffectiveWeight(seated ? 0 : s.go); own.idle.setEffectiveWeight(seated ? 0 : 1 - s.go);
    own.mixer.update(calm ? 0 : dt);
  });
  return (<>
    <group position={[0, seated ? SEAT_Y : 0, 0]} scale={CAT_TALL / 0.59}><primitive object={own.body} /></group>
    {seated && <Seat />}
  </>);
}

function Robot({ file, color, seated, moving }: Agent & { file: GLTF }) {
  const [calm] = useState(calmly), me = useRef({ go: 0, t: 0, off: Math.random() * 9 });
  const own = useMemo(() => {
    const body = clone(file.scene), bones = new Map<string, THREE.Object3D>();
    body.traverse((o) => { bones.set(o.name.replace(/^mixamorig:?/, ""), o); if (o instanceof THREE.Mesh) o.material = coat((o.material as THREE.MeshStandardMaterial).map ?? skin!, color); });
    shadows(body);
    const turn: Turn = (b, x, y = 0, z = 0) => { bones.get(BONES[b])?.rotation.set(x, y, z); };
    const k = TALL / heightOf(body); walk(turn, 0, 0, 0, DROP);
    return { body, turn, k };
  }, [file, color]);
  useFrame(({ clock }, raw) => {
    if (!own) return;
    const s = me.current, dt = Math.min(raw, 0.05), now = calm ? 0 : clock.elapsedTime + s.off;
    if (seated) { sit(own.turn, now, DROP); return; }
    s.go += ((moving?.() && !calm ? 0.8 : 0) - s.go) * Math.min(1, dt * 9); s.t += dt * 8;
    walk(own.turn, s.go, s.t, now, DROP);
  });
  return (<>
    {own && <group position={[0, seated ? 0.02 : 0, 0]} rotation={[0, Math.PI, 0]} scale={own.k}><primitive object={own.body} /></group>}
    {seated && <Seat />}
  </>);
}


/** Agents out for a walk, back and forth along one line. */
export function Stroller({ from, to, color, pace = 2.4, still }: { from: [number, number]; to: [number, number]; color: string; pace?: number; still: boolean }) {
  const g = useRef<THREE.Group>(null);
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  useFrame(({ clock }) => {
    if (!g.current || still) return;
    const d = (clock.elapsedTime * pace) % (len * 2), back = d > len, k = (back ? len * 2 - d : d) / len;
    g.current.position.set(from[0] + (to[0] - from[0]) * k, 0, from[1] + (to[1] - from[1]) * k);
    g.current.rotation.y = Math.atan2((to[0] - from[0]) * (back ? -1 : 1), (to[1] - from[1]) * (back ? -1 : 1));
  });
  return <group ref={g} position={[from[0], 0, from[1]]}><Bot color={color} moving={() => !still} /></group>;
}
