import * as THREE from "three";
import { PINES, heightAt } from "./ground";
import { BEDS } from "./places";

// Keep a few pointed silhouettes among the broad crowns. Both use the same
// trunk positions, walking clearances and camera bounds as the original grove.
const evergreen = (i: number) => i % 3 === 0;
export const SPRUCES = PINES.filter((_, i) => evergreen(i));
const LEAVES = [
  ["#207366", "#48ae72", "#b6e77c"],
  ["#357659", "#83bf53", "#e3ee82"],
  ["#226560", "#3e9d78", "#89da99"],
  ["#387953", "#65b35b", "#cee965"],
];
const BLOSSOM = ["#ac4664", "#f987a4", "#ffe2c9"];

/** A single indexed mesh for all the forked trunks, flowering branches and leaf clusters. */
export function grove() {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const tint = new THREE.Color(), high = new THREE.Color();
  let seed = 239;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const point = (x: number, y: number, z: number, a: string, b: string, t: number) => {
    pos.push(x, y, z);
    tint.set(a).lerp(high.set(b), t).toArray(col, col.length);
    return pos.length / 3 - 1;
  };
  // Join horizontal rings from the ground up. Offset successive rings for a bend in the wood.
  const join = (start: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = start + i, b = start + (i + 1) % n;
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  };
  function limb(x: number, y: number, z: number, height: number, dx: number, dz: number, radius: number) {
    const start = pos.length / 3;
    for (const [t, r, bend] of [[0, 1.25, 0], [0.42, 0.8, 0.64], [1, 0.38, 1]]) {
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3;
        point(x + dx * bend + Math.sin(a) * radius * r, y + height * t, z + dz * bend + Math.cos(a) * radius * r,
          "#704538", "#bd7751", t * 0.35 + rnd() * 0.3);
      }
    }
    join(start, 6);
    join(start + 6, 6);
  }
  function cluster(x: number, y: number, z: number, r: number, h: number, [shade, mid, light]: string[]) {
    // Scalloped skirts open to the sun. Stagger the rings and tip each lobe off centre.
    const n = 8, turn = rnd() * 6.28, start = pos.length / 3;
    for (const [row, reach] of [0.72, 1, 0.7].entries()) {
      for (let i = 0; i < n; i++) {
        const a = turn + (i + row * 0.33) * Math.PI * 2 / n, w = r * reach * (0.88 + rnd() * 0.12);
        const up = (row - 1) * 0.62 + rnd() * 0.22 - 0.09;
        point(x + Math.sin(a) * w, y + up * h, z + Math.cos(a) * w, row ? mid : shade, row ? light : mid,
          (row === 2 ? 0.39 : 0.01) + rnd() * 0.26);
      }
    }
    join(start, n);
    join(start + n, n);
    const top = point(x + r * 0.14, y + h, z, mid, light, 0.86);
    const base = point(x, y - h * 0.84, z, shade, mid, 0);
    for (let j = 0; j < n; j++) {
      const a = start + j, b = start + (j + 1) % n;
      idx.push(base, b, a, top, a + 2 * n, b + 2 * n);
      // Paired bright tips break up the silhouette and catch little patches of light.
      const k = (a + (j % 2 + 1) * n) * 3;
      const px = pos[k], py = pos[k + 1], pz = pos[k + 2];
      const dx = px - x, dz = pz - z;
      for (const side of [-1, 1]) {
        const tip = point(px + dx * 0.14 + dz * side * 0.19, py + h * 0.24, pz + dz * 0.14 - dx * side * 0.19, mid, light, 0.95);
        const edge = point(px + dx * 0.12 + dz * side * 0.18, py + h * 0.04, pz + dz * 0.12 - dx * side * 0.18, mid, light, 0.47);
        if (side > 0) idx.push(k / 3, edge, tip);
        else idx.push(k / 3, tip, edge);
      }
    }
  }
  function tree(x: number, y: number, z: number, s: number, blossom: boolean) {
    const colors = blossom ? BLOSSOM : LEAVES[Math.floor(rnd() * LEAVES.length)];
    // Leave room for the camera above the downhill half of each crown.
    const h = s * (blossom ? 0.91 : 0.86 + rnd() * 0.16), a = rnd() * 6.28;
    const dx = Math.sin(a) * 0.34 * s, dz = Math.cos(a) * 0.34 * s;
    limb(x, y - 0.32 * s, z, 4.84 * h, dx, dz, 0.27 * s);
    for (let j = 0; j < 5; j++) {
      const angle = a + j * 2.4, reach = (1.04 + rnd() * 0.16) * s;
      const bx = Math.sin(angle) * reach, bz = Math.cos(angle) * reach;
      const level = (3.22 + j * 0.28 + rnd() * 0.31) * h;
      limb(x + dx * 0.48, y + level - 1.58 * h, z + dz * 0.48, 1.64 * h, bx - dx * 0.48, bz - dz * 0.48, 0.13 * s);
      cluster(x + bx, y + level, z + bz, s * (1.04 + rnd() * 0.16), h * (blossom ? 0.98 : 1.26), colors);
    }
    cluster(x + dx, y + 4.8 * h, z + dz, 1.48 * s, h * (blossom ? 1.14 : 1.72), colors);
  }
  PINES.forEach(([x, z, s], i) => {
    if (!evergreen(i)) tree(x, heightAt(x, z), z, s, i % 7 === 1);
  });
  for (const [x, z] of BEDS) tree(x, 0.26, z, 0.66, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
