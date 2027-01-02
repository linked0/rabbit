"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { HIP, OUT, STRAP, strap } from "./bag";
import { FORK_GRIP, enjoy, gripAt, lap, reach, walk } from "./body";
import { SEAT, afoot, bag, held, wrap } from "./walk";
import { hairRibbon } from "./ribbon";

// 앨리스가 된 Vivi (jay, 2026-12-21: "can you search free library for our character"). VRoid 의 샘플 캐릭터 Vivi 이고, 파일 안에 CC0 라고
// 적혀 있다 (https://github.com/madjin/vrm-samples). 파란 원피스를 무릎까지 늘이고, 금발에 흰 스타킹으로 바꾸고, 쓰지 않는 표정을 빼고
// 그림을 줄여 18.1 MB 를 1.2 MB 로 만들었다. 만드는 법은 scripts/town-people.py 에 있다. 모델에는 걷는 동작이 없어서 뼈를 직접 움직인다(body.ts). 저절로 흔들리는 것은 머리카락뿐이고,
// 치마는 다리를 따라서만 움직인다. 카페에서는 주문한 것이 나온 뒤에 왼손으로 마시고 오른손으로 먹는다 (jay, 2026-12-23: "컵을 들고 마셔야하는데 이상하고 옷도 깨졌어",
// "주문된 음료가 나오고 마시기 시작해야는데, 그냥 나오기도 전에 마시는 시늉을 하네").

const FILE = "/live/town/alice.vrm", TALL = 2.75; // 키 (m). 문 높이에 맞춘다
let loading: Promise<VRM> | null = null, drop = 0.55; // 앉을 때 몸을 내리는 만큼 (m): 엉덩이 관절 높이에서 의자의 앉는 판까지
/** The point in her left hand where what she holds at a café table sits: in the palm, by the fingers, pointing up along the thumb. For a
 *  drink it moves out by the cup's radius, so the cup's wall sits on her palm (body.ts gripAt). */
const grip = new THREE.Object3D();
grip.position.set(-0.046, -0.05, 0.002); grip.rotation.set(-Math.PI / 2, 0, 0);
/** The same point in her right hand, for what she eats. A fork points out between her thumb and finger instead (body.ts FORK_GRIP). */
const right = new THREE.Object3D(), forkWay = (() => { const y = new THREE.Vector3(...FORK_GRIP.out).normalize(), z = new THREE.Vector3(...FORK_GRIP.up).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); })();
/** Where her bag hangs from its strap, on her hips. */
const hang = new THREE.Object3D();
/** Puts the strap of her bag on: it is made to fit her clothes as she stands in her file, and bends with her back the way they do. */
function wear(vrm: VRM) {
  const bone = (n: VRMHumanBoneName) => vrm.humanoid.getRawBoneNode(n), hips = bone("hips"), back = [hips, bone("spine"), bone("chest"), bone("upperChest")], body: THREE.Vector3[] = [], p = new THREE.Vector3(); let on: THREE.SkinnedMesh | null = null;
  if (!hips) return;
  vrm.scene.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh) || !/^Body/.test(o.name)) return;
    const { position, skinIndex: at, skinWeight: w } = o.geometry.attributes, mine = o.skeleton.bones.map((b) => /_(Hips|Spine|Chest|UpperChest|Neck|Shoulder|Bust\d?|Skirt\w+)$/.test(b.name));
    on ??= o;
    for (const i of new Set<number>(o.geometry.index!.array as unknown as number[])) if ([0, 1, 2, 3].every((k) => w.getComponent(i, k) < 0.2 || mine[at.getComponent(i, k)])) body.push(p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).clone());
  });
  const cloth = on as THREE.SkinnedMesh | null; if (!cloth) return;
  const g = strap(body), pos = g.attributes.position, idx: number[] = [], weight: number[] = [], mid = back.map((b) => (b ? b.getWorldPosition(p).y : Infinity)).map((y, i, l) => (y + (l[i + 1] ?? y + 0.2)) / 2), at = back.map((b) => cloth.skeleton.bones.indexOf(b as THREE.Bone));
  for (let i = 0; i < pos.count; i++) { // 높이에 따라 골반에서 가슴까지의 뼈를 나눠 따라간다
    const y = pos.getY(i), n = mid.findIndex((m) => y < m), hi = n < 0 ? mid.length - 1 : n, lo = Math.max(0, hi - 1), k = n < 0 || hi === lo ? 1 : (y - mid[lo]) / (mid[hi] - mid[lo]);
    idx.push(at[lo], at[hi], 0, 0); weight.push(1 - k, k, 0, 0);
  }
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  g.applyMatrix4(cloth.matrixWorld.clone().invert());
  const band = new THREE.SkinnedMesh(g, STRAP); band.castShadow = true; band.frustumCulled = false; band.raycast = () => {};
  cloth.parent!.add(band); band.position.copy(cloth.position); band.quaternion.copy(cloth.quaternion); band.scale.copy(cloth.scale); band.bind(cloth.skeleton, cloth.bindMatrix);
  hips.add(hang); hang.position.copy(hips.worldToLocal(p.set(...HIP))); hang.quaternion.copy(hips.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), OUT));
}
const load = () => (loading ??= (async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(FILE)).userData.vrm as VRM, box = new THREE.Box3();
  VRMUtils.rotateVRM0(vrm); // 앞이 +z 가 되게
  vrm.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.frustumCulled = false; } });
  vrm.scene.scale.setScalar(TALL / box.setFromObject(vrm.scene).max.y);
  vrm.humanoid.getRawBoneNode("head")?.add(hairRibbon());
  // Retain the fabric's painted seams in full sun.
  for (const mat of vrm.materials ?? []) {
    if (mat.name.includes("Tops_01_CLOTH") && "color" in mat && mat.color instanceof THREE.Color) {
      mat.color.multiply(new THREE.Color("#c2e1fb"));
    }
  }
  // 머리카락은 몸의 움직임에만 흔들린다. 동네를 걷는 속도까지 받으면 뒤로 눕는다
  vrm.scene.updateMatrixWorld(true); vrm.springBoneManager?.joints.forEach((x) => { x.center = vrm.scene; }); vrm.springBoneManager?.setInitState();
  const hips = vrm.humanoid.getNormalizedBoneNode("hips")?.getWorldPosition(new THREE.Vector3()).y;
  if (hips) drop = Math.max(0, hips - SEAT - 0.08);
  vrm.humanoid.getRawBoneNode("leftHand")?.add(grip); vrm.humanoid.getRawBoneNode("rightHand")?.add(right); wear(vrm);
  return vrm;
})().catch((e) => { loading = null; throw e; }));
if (typeof window !== "undefined") load().catch(() => {});

/** Her skirt follows her legs, a little less far. Sitting, it lies on the seat: the front and back hang from her thighs and go with them,
 *  and the sides, which hang from her hips, come forward over the seat and a little out, instead of hanging down through the chair. */
function skirt(vrm: VRM, go: number, t: number, seated = false) {
  for (const [S, k] of [["L", 1], ["R", -1]] as const) {
    const fold = (b: string, x: number, z = 0) => { const o = vrm.scene.getObjectByName(`J_Sec_${S}_Skirt${b}`); if (o) o.rotation.set(x, 0, z); };
    if (seated) { fold("Front1", 0); fold("Back1", 0); fold("Side1", 1.4, -k * 0.15); fold("Side2", -0.45); continue; } // 옆자락 끝은 무릎 곁으로 늘어진다
    const leg = k * Math.sin(t) * 0.5 * go + 0.08 * go;
    // The loose hem follows the upper fold a little later in the stride.
    fold("Side2", k * Math.sin(t - 0.9) * 0.11 * go, -k * 0.05 * go);
    fold("Front1", Math.max(0, leg) * 0.75); fold("Back1", Math.min(0, leg) * 0.75); fold("Side1", leg * 0.2);
  }
}
/** One frame of her body: `go` is 0 standing and 1 running, `t` the step, `now` the clock. `seated` is at a café table, where she waits
 *  with her hands on her lap until her order is in her hand (`held`). `calm` holds it without lifting it. */
function act(vrm: VRM, go: number, t: number, now: number, seated = false, calm = false, bend = 0) {
  const turn = (b: string, x: number, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); };
  if (!seated) {
    walk(turn, go, t, now);
    reach(turn, go, t, bag.lift);
    // Lead a change of direction with her gaze and bank gently into it. Keep her
    // hips and feet in the walk cycle and her hand aligned when opening the bag.
    const glance = (1 - go) * Math.sin(now * 0.77) * Math.sin(now * 0.43);
    const head = vrm.humanoid.getNormalizedBoneNode("head"), spine = vrm.humanoid.getNormalizedBoneNode("spine");
    if (head) head.rotation.y += 0.17 * glance + 0.28 * bend;
    if (spine) spine.rotation.z += (0.028 * glance + 0.09 * bend * go) * (1 - bag.lift);
  }
  else if (held.how) { grip.position.set(...gripAt(held.r, vrm.scene.scale.x)); enjoy(turn, now, calm ? -1 : now - held.since, held.how, held.cup, held.r, held.food);
    if (held.food === "fork") { right.position.set(...FORK_GRIP.at); right.quaternion.copy(forkWay); } else { right.position.set(0.046, -0.05, 0.002); right.rotation.set(-Math.PI / 2, 0, 0); } }
  else lap(turn, now);
  skirt(vrm, go, t, seated);
}

/** Alice, moving the way her parent moves over the ground. Nothing is drawn until her file is here; `onFail` says it never will be. */
export function Vivi({ calm, onFail }: { calm: boolean; onFail: () => void }) {
  const [vrm, setVrm] = useState<VRM | null>(null), g = useRef<THREE.Group>(null), last = useRef({ x: 0, z: 0, t: 0, go: 0, yaw: 0, bend: 0 });
  useEffect(() => { let on = true; load().then((v) => { if (on) { act(v, 0, 0, 0); v.update(0); v.springBoneManager?.reset(); setVrm(v); } }, () => { if (on) onFail(); }); return () => { on = false; }; }, [onFail]);
  useEffect(() => { if (!vrm) return; held.grip = grip; held.right = right; bag.hang = hang; return () => { if (held.grip === grip) held.grip = held.right = null; if (bag.hang === hang) bag.hang = null; }; }, [vrm]);
  useFrame(({ clock }, raw) => {
    const p = g.current?.parent, l = last.current, dt = Math.min(raw, 0.05), now = clock.elapsedTime;
    if (!vrm || !p) return;
    vrm.expressionManager?.setValue("relaxed", 0.45);
    if (calm) { const seated = !!p.userData.seated; act(vrm, 0, 0, 0, seated, true); g.current!.position.y = seated ? -drop : 0; vrm.expressionManager?.setValue("blink", 0); vrm.update(0); return; } // 움직임을 줄인 화면에서도 앉는 자세는 잡는다
    const seated = !!p.userData.seated, running = afoot(p, l);
    const rate = wrap(p.rotation.y - l.yaw) / Math.max(0.001, dt);
    l.bend = THREE.MathUtils.damp(l.bend, running ? THREE.MathUtils.clamp(rate / 6, -1, 1) : 0, 10, dt);
    l.yaw = p.rotation.y;
    l.go += ((running ? 1 : 0) - l.go) * Math.min(1, dt * 11); l.t += dt * 11;
    act(vrm, l.go, l.t, now, seated, false, l.bend);
    g.current!.position.y += ((seated ? -drop : 0) - g.current!.position.y) * Math.min(1, dt * 10); // 의자에 앉으면 몸을 내린다
    vrm.expressionManager?.setValue("blink", Math.max(0, 1 - Math.abs((now % 4.3) - 0.09) / 0.08));
    vrm.update(dt);
  });
  return <group ref={g}>{vrm && <primitive object={vrm.scene} />}</group>;
}
