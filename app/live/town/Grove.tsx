"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { treePaint } from "./canopy";
import { SPECIES, bedScale, treeGeometry, type Species } from "./foliage";
import { PINES, TALL, TOWN, TREES, WOODS, heightAt } from "./ground";
import { BEDS } from "./places";

// Keep each tree within its existing camera and walking clearances.
// The radius includes the outermost leaves, even the transparent margins.
const RIDGE: Species[] = ["spruce", "cherry", "oak", "fir", "maple", "linden", "spruce", "oak", "maple", "cherry", "linden"];
const PLAZA: Species[] = ["maple", "oak", "linden", "cherry", "spruce", "linden", "cherry"];
const cathedral: typeof TALL = [-1, 1].flatMap((k): typeof TALL => [
  [TOWN[0] + k * 10, TOWN[1] + 17, 0.82, k],
  [TOWN[0] + k * 24, TOWN[1] + 19, 0.62, k],
]);

type Site = { x: number; y: number; z: number; r: number; h: number; species: Species; bed?: boolean };
const sites: Site[] = [
  ...PINES.map(([x, z, s], i) => ({ x, y: heightAt(x, z), z, r: 2.54 * s, h: s, species: RIDGE[i % RIDGE.length] })),
  ...TREES.map(([x, z, s], i) => ({ x, y: heightAt(x, z), z, r: 2.06 * s, h: s, species: PLAZA[i % PLAZA.length] })),
  ...BEDS.map(([x, z]) => ({ x, y: 0.24, z, r: 2.52, h: 0.97, species: "cherry" as const, bed: true })),
  ...[...TALL, ...cathedral].flatMap(([x, z, s, side], i) => Array.from({ length: 2 + i % 2 }, (_, j) => {
    const px = x + j * 3.1 * side, pz = z + j * 1.7;
    return { x: px, y: heightAt(px, pz), z: pz, r: 1.23 * s, h: (0.87 + 0.15 * ((i + j) % 3)) * s, species: "poplar" as const };
  })),
];
const far: Site[] = WOODS.map(([x, z, s, kind]) => ({
  x, y: heightAt(x, z), z, h: s, r: (kind === 2 ? 2.8 : 2.18) * s,
  species: (["spruce", "fir", "oak"] as const)[kind],
}));

function planting() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: treePaint(), alphaTest: 0.44 });
  const pose = new THREE.Object3D();
  function group(species: Species, distant: boolean) {
    const grove = (distant ? far : sites).filter(tree => tree.species === species);
    const geo = treeGeometry(species, distant), vertex = geo.attributes.position;
    let radius = 0;
    for (let i = 0; i < vertex.count; i++) radius = Math.max(radius, Math.hypot(vertex.getX(i), vertex.getZ(i)));
    geo.scale(1 / radius, 1, 1 / radius);
    const trees = new THREE.InstancedMesh(geo, mat, grove.length);
    trees.castShadow = !distant;
    trees.receiveShadow = true;
    if (!distant) trees.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    function sway(time: number, wind: number, camera?: THREE.Camera) {
      grove.forEach(({ x, y, z, r, h, bed }, i) => {
        const phase = x * 0.11 + z * 0.14;
        const bend = wind * (Math.sin(phase + time) + 0.35 * Math.sin(time * 2.1 + z));
        pose.position.set(x, y, z);
        pose.rotation.set(0.45 * bend, phase * 4, bend);
        const scale = camera && bed ? bedScale(camera, x, z) : 1;
        pose.scale.set(r, h, r).multiplyScalar(scale);
        pose.updateMatrix();
        trees.setMatrixAt(i, pose.matrix);
      });
      trees.instanceMatrix.needsUpdate = true;
    }
    sway(0, 0);
    return { trees, sway, species };
  }
  // The trees at the outer edges of the fields use a lighter mesh. Their
  // matrices stay fixed, including when the camera is moving on the lift.
  const moving = SPECIES.map(s => group(s, false));
  const groups = [...moving, ...Array.from(new Set(far.map(t => t.species)), s => group(s, true))];
  return {
    groups, moving,
    dispose() {
      for (const { trees } of groups) { trees.geometry.dispose(); trees.dispose(); }
      mat.map!.dispose();
      mat.dispose();
    },
  };
}

export function Grove({ still }: { still: boolean }) {
  const forest = useMemo(planting, []);
  useEffect(() => () => forest.dispose(), [forest]);
  // Move the instances together in waves. Neither renderer needs to upload
  // a second copy of the geometry for motion, even for the high-detail trees.
  useFrame(({ camera, clock }) => {
    for (const part of forest.moving) {
      if (!still || part.species === "cherry") part.sway(clock.elapsedTime * 1.1, still ? 0 : 0.009, camera);
    }
  });
  return <>{forest.groups.map(({ trees }) => <primitive key={trees.uuid} object={trees} />)}</>;
}
