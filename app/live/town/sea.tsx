"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { V3 } from "./art";
import { SEA, VIEWS } from "./ground";
import { Kit } from "./kit";
import { ocean } from "./ocean";
import { paintedModel, usePaintedModel } from "./painted";
import type { Put } from "./pieces";

// 원더랜드를 둘러싼 바다 (jay, 2027-01-01: "원드랜드를 둘러써 바다를 볼수 있으면 좋겠어", "제이렉스 뒤쪽의 잔디 언덕에 올라가면 돌고래와 유람선이 지니가는 멋진 바다로 만들어줘").
// 그 언덕은 없어지고 (jay, 같은 날: "여기 언덕을 없애고 바로 바다가 보이도록 해주고") 이제는 광장에서도 바다가 바로 보인다. 남쪽 바닷가 앞에서 돌고래 떼가 뛰고, 그 너머로 유람선이 지나간다. 모두 여기서 지은 모양이다.

const BEACH = VIEWS.find((v) => v.key === "sea")!, LOOK = [-Math.sin(BEACH.yaw), -Math.cos(BEACH.yaw)], SIDE = [LOOK[1], -LOOK[0]];
/** A spot m metres out from the lookout on the beach along the way it looks, and k metres to the side. */
const off = (m: number, k: number): [number, number] => [BEACH.at[0] + LOOK[0] * m + SIDE[0] * k, BEACH.at[1] + LOOK[1] * m + SIDE[1] * k];

/* ── the dolphins ── */

// Sweep the body from the narrow tail stock to the beak. The flank fades to
// a pale belly. Each fin tapers to a swept tip and folds along its spine.
function dolphin() {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], color = new THREE.Color();
  const point = ([x, y, z]: V3, tint: string) => {
    pos.push(x, y, z);
    color.set(tint).toArray(col, col.length);
    return pos.length / 3 - 1;
  };
  const rings = [
    // z, centre height, half width, half height
    [-2.38, .13, .05, .04], [-2.06, .13, .13, .14], [-1.52, .07, .15, .22], [-.9, 0, .32, .4],
    [-.22, 0, .48, .54], [.54, .01, .49, .57], [1.08, .02, .41, .47], [1.42, .04, .32, .36],
    [1.64, -.01, .24, .22], [1.71, -.09, .18, .14], [2.09, -.08, .125, .092], [2.2, -.07, .04, .047], [2.23, -.07, 0, 0],
  ];
  const n = 16;
  rings.forEach(([z, y, w, h], row) => {
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, v = Math.cos(a);
      const j = point([w * Math.sin(a), y + h * v, z], v > .3 ? "#346286" : v > -.06 ? "#679db2" : v > -.45 ? "#9ad0da" : "#f6fbef");
      const next = row * n + (i + 1) % n;
      if (row) idx.push(j - n, j, next - n, next - n, j, next);
    }
  });
  const fin = (fold: V3, outline: V3[]) => {
    const c = point(fold, "#467694");
    outline.forEach((p, i) => {
      point(p, "#26486d");
      idx.push(c, c + 1 + i, c + 1 + (i + 1) % outline.length);
    });
  };
  fin([.085, .7, -.3], [[0, .42, .19], [0, .85, -.18], [0, 1.04, -.68], [0, .72, -.54], [0, .32, -.7]]);
  for (const s of [-1, 1]) {
    fin([s * .65, -.33, .3], [[s * .26, -.1, .86], [s * .76, -.36, .52], [s * 1.12, -.54, -.28], [s * .68, -.49, .02], [s * .24, -.27, .09]]);
    fin([s * .38, .19, -2.18], [[0, .09, -1.82], [s * .52, .11, -2.05], [s * .89, .06, -2.61], [s * .36, .09, -2.39], [0, .11, -2.42]]);
    const eye = point([s * .415, .042, 1.18], "#14243c");
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      point([s * (.395 - .021 * Math.cos(a)), .045 + .065 * Math.sin(a), 1.18 + .08 * Math.cos(a)], "#14243c");
      idx.push(eye, eye + i + 1, eye + (i + 1) % 8 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Broken rings and a crown of spray. Expand horizontally while the spray falls back. */
function splash() {
  const pos: number[] = [];
  const polar = (a: number, r: number, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
  for (let i = 0; i < 33; i++) {
    const a = i * Math.PI * 2 / 33, r = .82 + .13 * Math.cos(i * 2.8);
    pos.push(...polar(a, r), ...polar(a + .19, r + .06), ...polar(a + .18, r - .07));
    const h = .45 + .4 * Math.sin(i * 1.7);
    pos.push(...polar(a, r * .68, h), ...polar(a + .09, r * .68, h), ...polar(a + .04, r * .75, h + .16));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const POD = [[38, -20, 0, 1], [42, -12, .9, 1.1], [35, -4, 1.7, .95], [46, 4, 2.5, 1.15], [39, 13, 3.3, 1]] as const;
const LEAP = 5.2, STRIDE = 24, FLIGHT = .6, HEADING = Math.atan2(SIDE[0], SIDE[1]);
const DIVE = 2.65, ARC = 28;
const BREACH = FLIGHT * (1 - Math.sqrt(1 - 4 * DIVE / ARC)) / 2;

/* ── the cruise ship ── */

const linerModel = paintedModel("wonderland-liner", "Liner");
const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: "#4c607b", shininess: 28 });

// Keep the lightweight kit version as a fallback if the model cannot load.
const flat = (c: string) => ({ flat: c });
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string): Put => ({ p: "@box", at: [x, y + h / 2, z], s: [w, h, d], tint: flat(c) });
function spareLiner(): Put[] {
  const bow = (y: number, h: number, w: number, tint: string): Put => ({
    p: "@prism", at: [29, y + h / 2, 0], r: [Math.PI / 2, 0, -Math.PI / 2], s: [w, 10, h], tint: flat(tint),
  });
  const windowBand = (x: number, y: number, w: number, d: number) => b(x, y, 0, w, 1.12, d, "#276882");
  const parts = [
    b(-2, -2, 0, 62, 7, 11, "#fbfbf8"), bow(-2, 7, 11, "#fbfbf8"),
    b(-2, -2.2, 0, 62.3, 3.4, 11.3, "#164571"), bow(-2.2, 3.4, 11.3, "#164571"),
    b(-2, 4.2, 0, 62, .35, 11.4, "#e0a63c"), bow(4.2, .35, 11.4, "#e0a63c"),
    b(10, 16.6, 0, 7, 2.4, 9, "#ffffff"), windowBand(11.1, 17.3, 4.2, 9.2),
    b(8, 16.6, 0, .34, 8, .34, "#244662"), b(8, 22, 0, 4.2, .24, .26, "#244662"), b(6.35, 23, 0, 3.3, 1.5, .14, "#db5149"),
  ];
  for (let x = -29; x < 28; x += 3) {
    parts.push({ p: "@drum", at: [x, 2.9, 0], r: [Math.PI / 2, 0, 0], s: [.42, 11.16, .42], tint: flat("#254969") });
  }
  for (let i = 0; i < 4; i++) {
    const w = 50 - i * 6, x = -6 + i * .6, y = 5 + i * 2.9, d = 9.6 - i * .5;
    parts.push(b(x, y, 0, w, 2.7, d, "#fffbee"), windowBand(x, y + 1, w - 1.4, d + .14), b(x, y + 2.7, 0, w + 1.2, .2, d + .7, "#dae7ed"));
    for (let k = 2; k < w - 1; k += 3) parts.push(b(x - w / 2 + k, y + .9, 0, .35, 1.3, d + .26, "#fffbee"));
  }
  for (const x of [-12, -2]) {
    parts.push({ p: "@drum", at: [x, 19, 0], s: [1.9, 5.4, 1.5], tint: flat("#e0503f") }, { p: "@drum", at: [x, 21.3, 0], s: [1.96, 1, 1.56], tint: flat("#23314a") });
  }
  for (const x of [-20, -10, 0, 10]) for (const k of [-1, 1]) parts.push(b(x, 5.6, k * 5.3, 4.4, 1.3, 1, "#f2a23c"));
  return parts;
}

export function Sea({ still }: { still: boolean }) {
  const parts = usePaintedModel(linerModel);
  const water = useMemo(() => ocean(SIDE), []);
  const body = useMemo(dolphin, []), spray = useMemo(splash, []);
  useEffect(() => () => { water.dispose(); body.dispose(); spray.dispose(); }, [water, body, spray]);

  const pod = useRef<THREE.Group>(null), rings = useRef<THREE.Group>(null), liner = useRef<THREE.Group>(null);
  const frozen = useRef(false);
  useFrame(({ clock }) => {
    if (still && frozen.current) return;
    frozen.current = still;
    const t = still ? .64 : clock.elapsedTime;
    water.uniforms.time.value = t;
    POD.forEach(([m, side, at, size], i) => {
      // Wrap only underwater. Pitch follows the tangent to the leap, and
      // both rings stay at the point of contact as the dolphin swims on.
      const cycle = (t + at) / LEAP, phase = cycle % 1, jump = phase / FLIGHT;
      const start = (side + 48 + STRIDE * Math.floor(cycle)) % 96 - 48;
      const g = pod.current!.children[i];
      g.visible = jump < 1;
      if (g.visible) {
        const [x, z] = off(m, start + STRIDE * phase);
        g.position.set(x, SEA + size * (ARC * jump * (1 - jump) - DIVE), z);
        g.rotation.set(-Math.atan(ARC * (1 - 2 * jump) * size / (STRIDE * FLIGHT)), HEADING, 0, "YXZ");
        g.scale.setScalar(size);
      }
      const contact = phase < FLIGHT - BREACH ? BREACH : FLIGHT - BREACH, age = (phase - contact) / .28;
      const ring = rings.current!.children[i] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      ring.visible = age >= 0 && age < 1;
      if (ring.visible) {
        const [x, z] = off(m, start + STRIDE * contact), r = size * (.43 + 1.9 * age);
        ring.position.set(x, SEA + .055, z);
        ring.scale.set(r, Math.max(.01, 1.35 * Math.sin(Math.PI * Math.sqrt(age))), r);
        ring.material.opacity = Math.min(1, 3 * (1 - age));
      }
    });
    const [x, z] = off(118, still ? 0 : ((t * 3.1 + 346) % 780) - 390);
    liner.current!.position.set(x, SEA + Math.sin(t * .5) * .25, z);
    liner.current!.rotation.set(Math.sin(t * .4) * .008, Math.atan2(-SIDE[1], SIDE[0]), 0);
    water.uniforms.ship.value.set(x, z);
  });
  return (
    <group>
      <mesh material={water.material} position={[0, SEA, -40]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[2000, 2000]} />
      </mesh>
      <group ref={pod}>{POD.map((_, i) => (
        <mesh key={i} geometry={body}><meshLambertMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      ))}</group>
      <group ref={rings}>{POD.map((_, i) => (
        <mesh key={i} geometry={spray}><meshBasicMaterial color="#fffef5" transparent depthWrite={false} side={THREE.DoubleSide} forceSinglePass /></mesh>
      ))}</group>
      <group ref={liner}>
        {parts ? <mesh geometry={parts.Liner} material={paint} dispose={null} />
          : parts === null && <Kit id="liner" puts={spareLiner} cast={false} />}
      </group>
    </group>
  );
}
