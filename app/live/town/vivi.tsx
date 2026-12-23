"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import { enjoy, walk } from "./body";
import { SEAT } from "./walk";

// 앨리스가 된 Vivi (jay, 2026-12-21: "can you search free library for our character"). VRoid 의 샘플 캐릭터 Vivi 이고, 파일 안에 CC0 라고
// 적혀 있다 (https://github.com/madjin/vrm-samples). 파란 원피스를 무릎까지 늘이고, 금발에 흰 스타킹으로 바꾸고, 쓰지 않는 표정을 빼고
// 그림을 줄여 18.1 MB 를 1.2 MB 로 만들었다. 만드는 법은 scripts/town-people.py 에 있다. 모델에는 걷는 동작이 없어서 뼈를 직접 움직인다(body.ts). 저절로 흔들리는 것은 머리카락뿐이고,
// 치마는 다리를 따라서만 움직인다.

const FILE = "/live/town/alice.vrm", TALL = 2.75; // 키 (m). 문 높이에 맞춘다
let loading: Promise<VRM> | null = null, drop = 0.55; // 앉을 때 몸을 내리는 만큼 (m): 엉덩이 관절 높이에서 의자의 앉는 판까지
const load = () => (loading ??= (async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(FILE)).userData.vrm as VRM, box = new THREE.Box3();
  VRMUtils.rotateVRM0(vrm); // 앞이 +z 가 되게
  vrm.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.frustumCulled = false; } });
  vrm.scene.scale.setScalar(TALL / box.setFromObject(vrm.scene).max.y);
  // 머리카락은 몸의 움직임에만 흔들린다. 동네를 걷는 속도까지 받으면 뒤로 눕는다
  vrm.scene.updateMatrixWorld(true); vrm.springBoneManager?.joints.forEach((x) => { x.center = vrm.scene; }); vrm.springBoneManager?.setInitState();
  const hips = vrm.humanoid.getNormalizedBoneNode("hips")?.getWorldPosition(new THREE.Vector3()).y;
  if (hips) drop = Math.max(0, hips - SEAT - 0.08);
  return vrm;
})().catch((e) => { loading = null; throw e; }));
if (typeof window !== "undefined") load().catch(() => {});

/** Her skirt follows her legs, a little less far. Sitting, it lies over her lap. */
function skirt(vrm: VRM, go: number, t: number, seated = false) {
  for (const [S, k] of [["L", 1], ["R", -1]] as const) {
    const leg = seated ? 1.5 : k * Math.sin(t) * 0.5 * go + 0.08 * go, fold = (b: string, x: number) => { const o = vrm.scene.getObjectByName(`J_Sec_${S}_Skirt${b}1`); if (o) o.rotation.x = x; };
    fold("Front", Math.max(0, leg) * 0.75); fold("Back", Math.min(0, leg) * 0.75); fold("Side", leg * 0.2);
  }
}
/** One frame of her body: `go` is 0 standing and 1 running, `t` the step, `now` the clock. `seated` is at a café table. */
function act(vrm: VRM, go: number, t: number, now: number, seated = false) {
  const turn = (b: string, x: number, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); };
  if (seated) enjoy(turn, now); else walk(turn, go, t, now);
  skirt(vrm, go, t, seated);
}

/** Alice, moving the way her parent moves over the ground. Nothing is drawn until her file is here; `onFail` says it never will be. */
export function Vivi({ calm, onFail }: { calm: boolean; onFail: () => void }) {
  const [vrm, setVrm] = useState<VRM | null>(null), g = useRef<THREE.Group>(null), last = useRef({ x: 0, z: 0, t: 0, go: 0 });
  useEffect(() => { let on = true; load().then((v) => { if (on) { act(v, 0, 0, 0); v.update(0); v.springBoneManager?.reset(); setVrm(v); } }, () => { if (on) onFail(); }); return () => { on = false; }; }, [onFail]);
  useFrame(({ clock }, raw) => {
    const p = g.current?.parent, l = last.current, dt = Math.min(raw, 0.05), now = clock.elapsedTime;
    if (!vrm || !p) return;
    vrm.expressionManager?.setValue("relaxed", 0.45);
    if (calm) { const seated = !!p.userData.seated; act(vrm, 0, 0, 0, seated); g.current!.position.y = seated ? -drop : 0; vrm.update(0); return; } // 움직임을 줄인 화면에서도 앉는 자세는 잡는다
    const seated = !!p.userData.seated, running = !seated && Math.hypot(p.position.x - l.x, p.position.z - l.z) > 0.004;
    l.x = p.position.x; l.z = p.position.z; l.go += ((running ? 1 : 0) - l.go) * Math.min(1, dt * 11); l.t += dt * 11;
    act(vrm, l.go, l.t, now, seated);
    g.current!.position.y += ((seated ? -drop : 0) - g.current!.position.y) * Math.min(1, dt * 10); // 의자에 앉으면 몸을 내린다
    vrm.expressionManager?.setValue("blink", Math.max(0, 1 - Math.abs((now % 4.3) - 0.09) / 0.08));
    vrm.update(dt);
  });
  return <group ref={g}>{vrm && <primitive object={vrm.scene} />}</group>;
}
