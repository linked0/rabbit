"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BUSHES, PINES, TREES, heightAt } from "./ground";
import { bedScale } from "./foliage";
import { BEDS, BENCHES } from "./places";
import type { V3 } from "./art";
import type { Put } from "./pieces";

// The boxes sit against the backs of the two benches, within the existing walking clearance.
type Bench = (typeof BENCHES)[number];
function behind({ at: [x, z], turn }: Bench, along: number, y: number): V3 {
  const s = Math.sin(turn), c = Math.cos(turn);
  return [x + c * along - s * 0.58, y, z - s * along - c * 0.58];
}
export function benchBox(bench: Bench): Put[] {
  const board = (y: number, s: V3, flat: string): Put => ({ p: "@box", at: behind(bench, 0, y), r: bench.turn, s, tint: { flat } });
  return [
    board(0.12, [1.38, 0.18, 0.35], "#356d9c"),
    board(0.39, [1.46, 0.45, 0.4], "#5cadd7"),
    board(0.56, [1.5, 0.04, 0.43], "#e6af5d"),
    board(0.65, [1.54, 0.1, 0.46], "#f1deba"),
    board(0.7, [1.41, 0.02, 0.34], "#594337"),
  ];
}

// One opaque mesh for all the flowering ground cover, with the shading at the roots baked into the leaves.
function plantings() {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const color = new THREE.Color();
  const point = (x: number, y: number, z: number, tint: string, light = 1) => {
    pos.push(x, y, z);
    color.set(tint).multiplyScalar(light).toArray(col, col.length);
    return pos.length / 3 - 1;
  };
  const greens = ["#60ac63", "#80c667", "#8ccf73", "#529c60"], petals = ["#ff6556", "#ffb92b", "#fff3cc", "#ff8293"];
  function plant([x, y, z]: V3, size: number, seed: number, flower?: string) {
    const angle = seed * 2.4;
    // Fold each blade along its midrib. The inner leaves grow upright, the outer ones droop.
    for (let i = 0; i < 9; i++) {
      const a = angle + i * 2.4, s = Math.sin(a), c = Math.cos(a), leaf = greens[(seed + i) % greens.length];
      const r = size * (0.54 - 0.035 * i), h = size * (0.3 + 0.042 * i);
      const v = (d: number, w: number, up: number, light: number) => point(x + s * d * r + c * w * size, y + up * h, z + c * d * r - s * w * size, leaf, light);
      const base = v(0, 0, 0, 0.32), left = v(0.57, -0.12, 0.8, 0.84), right = v(0.57, 0.12, 0.8, 0.68);
      const fold = v(0.55, 0, 1, 1.1), tip = v(1, 0, 0.5 + i * 0.08, 1.3);
      idx.push(base, left, fold, left, tip, fold, base, fold, right, right, fold, tip);
    }
    if (!flower) return;
    const h = y + size * (0.79 + (seed % 4) * 0.075), r = size * 0.23;
    const center = point(x, h, z, "#ffb631");
    const stalk = (dx: number, dz: number) => point(x + r * dx, y + size * 0.24, z + r * dz, "#438546");
    idx.push(stalk(-0.15, 0), stalk(0.15, 0), center, stalk(0, -0.15), stalk(0, 0.15), center);
    // Tilt the cups outward and lift the tips of the five petals around a golden eye.
    const eye = point(x, h + r * 0.38, z, "#fff792");
    for (let i = 0; i < 5; i++) {
      const a = angle + (i * 2 * Math.PI) / 5;
      const v = (t: number, d: number, up: number, tint: string) => point(
        x + Math.sin(a + t) * r * d, h + r * (up - d * Math.cos(a + t - angle) * 0.53), z + Math.cos(a + t) * r * d, tint,
      );
      const l = v(-0.55, 0.75, 0.3, flower), tip = v(0, 1, 0.45, flower), b = v(0.55, 0.75, 0.3, flower);
      idx.push(center, l, tip, center, tip, b, eye, v(-Math.PI / 5, 0.33, 0.1, "#f99527"), v(Math.PI / 5, 0.33, 0.1, "#f99527"));
    }
  }
  BEDS.forEach(([x, z, r], bed) => {
    for (let i = 0; i < 26; i++) {
      const a = (i * 2 * Math.PI) / 26, d = r * (i % 2 ? 0.82 : 0.75);
      plant([x + d * Math.sin(a), 0.23, z + d * Math.cos(a)], i % 2 ? 0.79 : 0.98, i + bed, petals[(bed + Math.floor(i / 3)) % 4]);
    }
  });
  for (const bench of BENCHES) for (let i = 0; i < 5; i++) {
    plant(behind(bench, (i - 2) * 0.29, 0.68), i % 2 ? 0.72 : 0.55, i, petals[i % 4]);
  }
  // Small clumps where the canopy meets the ground. Follow the slope at each root.
  for (const [i, [x, z, s]] of [...TREES, ...PINES].entries()) {
    for (let k = 0; k < 4; k++) {
      const a = i * 2.4 + k * 1.6, dx = x + Math.sin(a) * 0.65 * s, dz = z + Math.cos(a) * 0.65 * s;
      plant([dx, heightAt(dx, dz) - 0.05, dz], s * (0.6 + k * 0.075), i + k, i % 3 || k === 0 ? undefined : petals[i % 4]);
    }
  }
  for (const { x, z, k } of BUSHES) {
    const a = Math.atan2(-x, -z);
    for (let i = -1; i <= 1; i++) plant([x + Math.sin(a + i * 0.58) * k, 0, z + Math.cos(a + i * 0.58) * k], k * 0.85, i + 1, petals[i + 2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const PER_TREE = 10;
function FallingPetals() {
  const petals = useRef<THREE.InstancedMesh>(null);
  const pose = useMemo(() => new THREE.Object3D(), []);
  const petal = useMemo(() => {
    const p = new THREE.Shape();
    p.moveTo(0, -1);
    p.bezierCurveTo(-1.2, 0, -0.6, 1.4, 0, 0.72);
    p.bezierCurveTo(0.6, 1.4, 1.2, 0, 0, -1);
    return p;
  }, []);
  useFrame(({ camera, clock }) => {
    const mesh = petals.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < mesh.count; i++) {
      const [x, z] = BEDS[Math.floor(i / PER_TREE)], a = i * 2.4, fall = (t * (0.15 + (i % 5) * 0.012) + i * 0.618) % 1;
      const scale = bedScale(camera, x, z);
      pose.position.set(x + scale * (Math.sin(a) + fall * 1.65 + 0.38 * Math.sin(t * 1.6 + a)), 0.4 + scale * (4.25 - 4.1 * fall), z + scale * (1.15 * Math.cos(a) + 0.48 * Math.cos(t + a)));
      pose.rotation.set(t * 1.65 + a, a + t, 1.2 * Math.sin(t + i));
      pose.scale.setScalar(0.105 * scale * Math.min(1, fall * 8, (1 - fall) * 8));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={petals} args={[undefined, undefined, PER_TREE * BEDS.length]} frustumCulled={false}>
      <shapeGeometry args={[petal, 4]} />
      <meshLambertMaterial color="#ffbdd3" side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

export function Garden({ still }: { still: boolean }) {
  const plants = useMemo(plantings, []);
  useEffect(() => () => plants.dispose(), [plants]);
  return (
    <>
      <mesh geometry={plants} receiveShadow><meshLambertMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      {!still && <FallingPetals />}
    </>
  );
}
