"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SEAT } from "./walk";

// 원더랜드의 에이전트: 떠다니는 로봇 KIP-07 (Formonaut Studio). 분수 둘레를 거닐고, 가게 안과 카페에서 일한다
// (jay, 2026-12-31: "에이전트도 너무 구려" · "좀 괜찬은 에셋 없을까?" · "The upper assets" · "I mean the agents moving around the fountain").
// 받은 파일에 라이선스가 적혀 있지 않아 산 모델과 똑같이 다룬다: kip.bin 은 git 에 없고 배포 때만 올라간다(scripts/town-kip.mjs). 파일이 없으면 예전 로봇이 나온다(people.tsx 의 Bot).
// 다리가 없어 걷지 않고 몸을 기울여 날아다닌다. 움직임 여섯 가지는 파일에 들어 있고, 색은 여기서 에이전트마다 칠한다.

/** What a robot is doing. "carry" holds a tray out in front of it, "work" looks down at what it makes, and "hi" waves for a moment. */
export type Doing = "" | "go" | "carry" | "work" | "hi";
const CLIP: Record<Exclude<Doing, "">, string> = { go: "Travel", carry: "Delivery", work: "Inspect", hi: "Wave" }, HELD = 1.1, HELLO = 2.5; // 두 손을 다 내민 순간(초), 손을 흔드는 시간(초)
const MASK = [0x4a, 0x54, 0x77, 0x6e];
export async function kipFile(): Promise<GLTF> {
  const res = await fetch("/live/town/kip.bin"); if (!res.ok) throw new Error(`kip.bin: ${res.status}`);
  const all = new Uint8Array(await res.arrayBuffer()); for (let i = 0; i < all.length; i++) all[i] ^= MASK[i % 4];
  if (String.fromCharCode(...all.subarray(0, 4)) !== "glTF") throw new Error("kip.bin: not a model");
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.parseAsync(all.buffer, "");
}

/* ── the paint ── */

// 파일의 그림은 네 칸씩 네 줄, 열여섯 가지 색이다. 주황 셋(몸, 띠, 등에 멘 상자)만 에이전트의 색으로 바꾼다
const CELLS = ["bag", "#7d8f9d", "#1a2532", "#ff8a78", "own", "belt", "#8b9dab", "#f4ffff", "#0c1c30", "#35dcc2", "#6bf6ff", "lamp", "#fff6e6", "#e6dccc", "#2b3f50", "#18222f"];
const GLOW = [9, 10, 11], SHINY = [7, 8]; // 스스로 빛나는 칸(단추, 눈, 등)과 유리
const paints = new Map<string, THREE.MeshStandardMaterial>();
const grid = (at: (i: number) => [number, number, number], srgb: boolean) => {
  const px = new Uint8Array(64); for (let i = 0; i < 16; i++) px.set([...at(i), 255], i * 4);
  const t = new THREE.DataTexture(px, 4, 4); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; // 칸 사이가 번지지 않도록 가까운 색 하나만 읽는다 (DataTexture 의 처음 값)
};
/** The colours of one robot, from its own colour. */
export function coatOf(color: string): THREE.Color[] {
  const c = new THREE.Color(color), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl, THREE.SRGBColorSpace);
  const shade = (dh: number, s: number, l: number) => new THREE.Color().setHSL((hsl.h + dh + 1) % 1, Math.min(1, hsl.s * s), Math.min(0.92, hsl.l * l), THREE.SRGBColorSpace), own: Record<string, THREE.Color> = { own: c, belt: shade(-0.04, 1, 0.8), bag: shade(-0.02, 0.8, 0.5), lamp: shade(0.02, 1.1, 1.2) };
  return CELLS.map((x) => own[x] ?? new THREE.Color(x));
}
function paint(color: string) {
  let m = paints.get(color); if (m) return m;
  const all = coatOf(color).map((c) => { const { r, g, b } = c.clone().convertLinearToSRGB(); return [r, g, b].map((v) => Math.round(v * 255)) as [number, number, number]; });
  m = new THREE.MeshStandardMaterial({ map: grid((i) => all[i], true), emissive: "#ffffff", emissiveMap: grid((i) => (GLOW.includes(i) ? all[i] : [0, 0, 0]), true), emissiveIntensity: 0.9, roughness: 1, roughnessMap: grid((i) => [0, SHINY.includes(i) ? 70 : 150, 0], false), metalness: 0 });
  paints.set(color, m);
  return m;
}

/* ── the robot ── */

/** Its height in metres (the file is 0.97 m with the air under it), and how high it floats when it sits on a chair. */
export const KIP = { tall: 2.2, k: 2.2 / 0.97, sit: SEAT - 0.24 };
/** Where the tray is, out in front in both its hands. */
export const TRAY: [number, number, number] = [0, 0.3 * KIP.k, 0.235 * KIP.k];

/** One robot. `doing` is asked every frame. */
export function Kip({ file, color, seated, doing, calm }: { file: GLTF; color: string; seated?: boolean; doing?: () => Doing; calm: boolean }) {
  const [off] = useState(() => Math.random() * 3), me = useRef({ was: "" as Doing, since: 0 });
  const own = useMemo(() => {
    const body = clone(file.scene); body.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = paint(color); o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(body), acts = Object.fromEntries(["Hover", ...Object.values(CLIP)].map((n) => [n, mixer.clipAction(THREE.AnimationClip.findByName(file.animations, n)!)])) as Record<string, THREE.AnimationAction>;
    for (const a of Object.values(acts)) { a.play(); a.setEffectiveWeight(0); }
    acts.Hover.setEffectiveWeight(1); acts.Hover.time = off; acts.Delivery.timeScale = 0; acts.Delivery.time = HELD; mixer.update(0);
    return { body, mixer, acts };
  }, [file, color, off]);
  useEffect(() => () => { own.mixer.stopAllAction(); own.mixer.uncacheRoot(own.body); }, [own]);
  useFrame((_, raw) => {
    const s = me.current, dt = Math.min(raw, 0.05), now = doing?.() ?? "";
    if (now !== s.was) { s.was = now; s.since = 0; if (now === "hi") own.acts.Wave.reset().play(); }
    s.since += dt;
    const on = now === "hi" && s.since > HELLO - 0.3 ? "" : now, name = on && !(calm && on !== "carry") ? CLIP[on] : "Hover", k = calm ? 1 : Math.min(1, dt * 7);
    for (const [n, a] of Object.entries(own.acts)) { const w = a.getEffectiveWeight(); a.setEffectiveWeight(w + ((n === name ? 1 : 0) - w) * k); }
    own.mixer.update(calm ? 0 : dt);
  });
  return <group position={[0, seated ? KIP.sit : 0, 0]} scale={KIP.k}><primitive object={own.body} /></group>;
}
