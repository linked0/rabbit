"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";

// 앨리스가 된 Vivi (jay, 2026-12-21: "can you search free library for our character"). VRoid 의 샘플 캐릭터 Vivi 이고, 파일 안에 CC0 라고
// 적혀 있다 (https://github.com/madjin/vrm-samples). 파란 원피스를 무릎까지 늘이고, 금발에 흰 스타킹으로 바꾸고, 쓰지 않는 표정을 빼고
// 그림을 줄여 18.1 MB 를 1.2 MB 로 만들었다. 모델에는 걷는 동작이 없어서 아래에서 뼈를 직접 움직인다. 저절로 흔들리는 것은 머리카락뿐이고,
// 치마는 다리를 따라서만 움직인다.

const FILE = "/live/town/alice.vrm", TALL = 2.75; // 키 (m). 문 높이에 맞춘다
let loading: Promise<VRM> | null = null;
const load = () => (loading ??= (async () => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(FILE)).userData.vrm as VRM, box = new THREE.Box3();
  VRMUtils.rotateVRM0(vrm); // 앞이 +z 가 되게
  vrm.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.frustumCulled = false; } });
  vrm.scene.scale.setScalar(TALL / box.setFromObject(vrm.scene).max.y);
  // 머리카락은 몸의 움직임에만 흔들린다. 동네를 걷는 속도까지 받으면 뒤로 눕는다
  vrm.scene.updateMatrixWorld(true); vrm.springBoneManager?.joints.forEach((x) => { x.center = vrm.scene; }); vrm.springBoneManager?.setInitState();
  return vrm;
})().catch((e) => { loading = null; throw e; }));
if (typeof window !== "undefined") load().catch(() => {});

/** One frame of her body: `go` is 0 standing and 1 running, `t` the step, `now` the clock. In the model's own axes +x swings a limb forward. */
function act(vrm: VRM, go: number, t: number, now: number) {
  const s = Math.sin(t), c = Math.cos(t), rest = Math.sin(now * 1.7);
  const turn = (b: VRMHumanBoneName, x: number, y = 0, z = 0) => vrm.humanoid.getNormalizedBoneNode(b)?.rotation.set(x, y, z);
  for (const [side, k] of [["left", 1], ["right", -1]] as const) {
    const leg = k * s * 0.5 * go + 0.08 * go, S = side === "left" ? "L" : "R", skirt = (b: string, x: number) => { const o = vrm.scene.getObjectByName(`J_Sec_${S}_Skirt${b}1`); if (o) o.rotation.x = x; };
    skirt("Front", Math.max(0, leg) * 0.75); skirt("Back", Math.min(0, leg) * 0.75); skirt("Side", leg * 0.2);
    turn(`${side}UpperLeg`, leg); turn(`${side}LowerLeg`, -(Math.max(0, k * c) * 1.25 + 0.16) * go); turn(`${side}Foot`, Math.min(0, k * s) * 0.4 * go);
    turn(`${side}UpperArm`, -k * s * 0.72 * go + 0.015 * rest, 0, k * (1.17 + 0.02 * rest - 0.05 * go)); turn(`${side}LowerArm`, 0, -k * (0.18 + 0.72 * go)); turn(`${side}Hand`, 0, 0, k * 0.1);
    for (const f of ["Index", "Middle", "Ring", "Little"] as const) { turn(`${side}${f}Proximal`, 0, 0, k * (0.2 + 0.75 * go)); turn(`${side}${f}Intermediate`, 0, 0, k * (0.2 + 0.95 * go)); } // 달릴 때는 손을 쥔다
  }
  turn("hips", -0.05 * go, s * 0.09 * go); turn("spine", -0.06 * go + 0.012 * rest, -s * 0.12 * go); turn("chest", 0.012 * rest, -s * 0.06 * go);
  turn("neck", 0.05 * go, s * 0.06 * go); turn("head", 0.05 * go - 0.01 * rest, s * 0.05 * go, Math.sin(now * 0.8) * 0.025 * (1 - go));
}

/** Alice, moving the way her parent moves over the ground. Nothing is drawn until her file is here; `onFail` says it never will be. */
export function Vivi({ calm, onFail }: { calm: boolean; onFail: () => void }) {
  const [vrm, setVrm] = useState<VRM | null>(null), g = useRef<THREE.Group>(null), last = useRef({ x: 0, z: 0, t: 0, go: 0 });
  useEffect(() => { let on = true; load().then((v) => { if (on) { act(v, 0, 0, 0); v.update(0); v.springBoneManager?.reset(); setVrm(v); } }, () => { if (on) onFail(); }); return () => { on = false; }; }, [onFail]);
  useFrame(({ clock }, raw) => {
    const p = g.current?.parent, l = last.current, dt = Math.min(raw, 0.05), now = clock.elapsedTime;
    if (!vrm || !p) return;
    vrm.expressionManager?.setValue("relaxed", 0.45);
    if (calm) { vrm.update(0); return; }
    const running = Math.hypot(p.position.x - l.x, p.position.z - l.z) > 0.004;
    l.x = p.position.x; l.z = p.position.z; l.go += ((running ? 1 : 0) - l.go) * Math.min(1, dt * 11); l.t += dt * 11;
    act(vrm, l.go, l.t, now);
    vrm.expressionManager?.setValue("blink", Math.max(0, 1 - Math.abs((now % 4.3) - 0.09) / 0.08));
    vrm.update(dt);
  });
  return <group ref={g}>{vrm && <primitive object={vrm.scene} />}</group>;
}
