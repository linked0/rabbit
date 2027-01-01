"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BALL, type V3 } from "./art";
import { cliffZ } from "./ground";
import { wallNet } from "./terrain";

// 마을 뒤의 사암 절벽: 북쪽에 서서 양옆으로 휘어 내려온다. 켜켜이 다른 빛깔의 돌결이 있고, 그 위는 들이다(heights.tsx). 두 끝에서 모퉁이를 돌아 바다를 따라 뒤로 이어지고, 발은 땅 속에 묻혀 있어서 땅과의
// 사이가 벌어지지 않는다 (jay, 2027-01-01: "이 단차 공간을 잘 이어줘"). 모양은 terrain.ts 에 있다.
// 광장 북쪽 너머로 보이는 가운데에 원더랜드의 토끼 얼굴을 새겼다.

const FOOT = cliffZ(0), K = 0.84; // 토끼는 원래 높이 50 절벽(-96)에 맞춰 그렸고, 절벽을 낮추고 물리면서 같이 줄였다

/** The rabbit carved in the rock: its face, its long ears, and eyes and a nose cut a little deeper. */
const RABBIT: { at: V3; s: V3; r?: number; c: string }[] = [
  { at: [0, 25, -96.2], s: [10.5, 9.2, 3.4], c: "#e8c793" },
  { at: [-4.4, 42, -96.6], s: [2.9, 11.5, 2.3], r: 0.13, c: "#e8c793" }, { at: [4.4, 42, -96.6], s: [2.9, 11.5, 2.3], r: -0.13, c: "#e8c793" },
  { at: [-4.45, 42.6, -95.4], s: [1.5, 8.2, 1.3], r: 0.13, c: "#d9a37f" }, { at: [4.45, 42.6, -95.4], s: [1.5, 8.2, 1.3], r: -0.13, c: "#d9a37f" },
  { at: [-3.5, 27.4, -93.5], s: [1.05, 1.5, 0.7], c: "#5e4029" }, { at: [3.5, 27.4, -93.5], s: [1.05, 1.5, 0.7], c: "#5e4029" },
  { at: [0, 23.4, -93.1], s: [1.3, 0.95, 0.7], c: "#c78a68" },
  { at: [-3.4, 21.2, -93.9], s: [3, 2.3, 1.1], c: "#ecd0a2" }, { at: [3.4, 21.2, -93.9], s: [3, 2.3, 1.1], c: "#ecd0a2" },
];

export function Cliff() {
  const { geo, mat, carve } = useMemo(() => ({ geo: wallNet(), mat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), carve: new Map<string, THREE.MeshLambertMaterial>() }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); for (const m of carve.values()) m.dispose(); }, [geo, mat, carve]);
  const stone = (c: string) => { let m = carve.get(c); if (!m) carve.set(c, (m = new THREE.MeshLambertMaterial({ color: c, flatShading: true }))); return m; };
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow />
      <group position={[0, 0, FOOT]} scale={K}>
        {RABBIT.map(({ at: [x, y, z], s, r = 0, c }, i) => <mesh key={i} geometry={BALL} material={stone(c)} position={[x, y, z + 96]} scale={s} rotation={[0, 0, r]} />)}
      </group>
    </group>
  );
}
