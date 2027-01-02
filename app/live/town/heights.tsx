"use client";

import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { PLANE, canvasTexture, type V3 } from "./art";
import { CAMINO, CLIMB, TALL, TOWN, WIDE, WOODS, browZ, heightAt, offEdge, walkable } from "./ground";
import { Kit, Many, type Spot } from "./kit";
import type { Put, Tint } from "./pieces";
import { beyond } from "./places";
import { earth, highNet, ribbon } from "./terrain";

// 높은 언덕 위의 들 (jay, 2027-01-01: "토끼 절벽위에 오르면 산티아고 가는 저 아름다운 들길을 보여주고"). 밀밭과 풀밭 사이로 흙길이 굽이굽이 나고, 길가에 양귀비가 피고, 노란 조개껍데기를 새긴 돌기둥이 길을 일러 준다.
// 배낭을 멘 순례자 다섯이 걷고(walkers.tsx), 길 끝에는 두 탑이 솟은 대성당의 마을이, 그 너머로는 푸른 산이 겹겹이 선다. 탑과 마을은 산티아고 데 콤포스텔라에서 온 모양이지만 똑같이 지은 것은 아니다.

const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]): Put => ({ p: "@box", at: [x, y + h / 2, z], r, s: [w, h, d], tint: { flat: c } });
const shape = (p: string, at: V3, s: V3 | number, c: string, r?: Put["r"]): Put => ({ p, at, s, r, tint: { flat: c } });
const seeded = (seed: number) => { let q = seed; return () => (q = (q * 16807) % 2147483647) / 2147483647; };

/** The places where something grows along a path: `n` spots from `a` to `b` metres beside its edge. */
const beside = (n: number, seed: number, a: number, b: number, s: [number, number], way = CAMINO): Spot[] => {
  const rnd = seeded(seed), out: Spot[] = [], wide = way === CAMINO ? WIDE.camino : WIDE.climb;
  // Seed a patch, then put smaller siblings beside it. Wheat grows in longer drifts.
  const group = a > 3 ? 9 : 4;
  let left = 0, cx = 0, cz = 0;
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const i = Math.floor(rnd() * (way.length - 8)), t = rnd() * Math.PI * 2;
    const m = left ? 0.46 + rnd() * group * 0.34 : wide[i] / 2 + a + rnd() ** 1.5 * (b - a);
    const x = (left ? cx : way[i][0]) + Math.sin(t) * m, z = (left ? cz : way[i][1]) + Math.cos(t) * m;
    const off = offEdge(x, z);
    if (off <= a || off >= b || (way === CAMINO ? browZ(x) - z <= 3 : !walkable(x, z) || beyond(x, z) <= 13)) continue;
    out.push({ at: [x, heightAt(x, z), z], s: left ? s[0] + rnd() * (s[1] - s[0]) : s[1], r: t });
    if (left) left--;
    else { left = Math.floor(rnd() * group); cx = x; cz = z; }
  }
  return out;
};
export const GROWS = { poppy: beside(240, 5, 0.6, 8, [0.6, 1.05]), yellow: beside(90, 9, 0.7, 10.5, [0.5, 0.8]), violet: beside(60, 13, 0.9, 6, [1, 1.7]), tuft: beside(170, 21, 0.6, 12.5, [0.6, 1.1]), wheat: beside(620, 33, 3.5, 32, [1, 1.7]) };
// 서쪽으로 오르는 길과 언덕 위의 길가에도 드문드문 핀다
const CLIMBS: typeof GROWS = { poppy: beside(90, 7, 0.6, 4.7, [0.5, 0.9], CLIMB), yellow: beside(36, 11, 0.7, 5.7, [0.45, 0.7], CLIMB), violet: beside(30, 15, 0.8, 3.7, [0.9, 1.5], CLIMB), tuft: beside(110, 23, 0.6, 7.7, [0.5, 1], CLIMB), wheat: [] };
for (const k of Object.keys(CLIMBS) as (keyof typeof GROWS)[]) GROWS[k].push(...CLIMBS[k]);
const WHEAT: Tint = { grass: "#f7c34e" }, BLADES: Tint = { grass: "#73bf62" };
const woods = [0, 1, 2].map((k) => WOODS.filter(([, , , kind]) => kind === k).map(([x, z, s], i): Spot => ({ at: [x, heightAt(x, z) - 0.2, z], s, r: i * 1.9 })));

/** Tall poplars in twos and threes, with upright sprays that catch the sunlight at their tips. */
function poplars() {
  const rnd = seeded(54), pos: number[] = [], col: number[] = [], idx: number[] = [];
  const shade = new THREE.Color("#287157"), sun = new THREE.Color("#d4e86a"), color = new THREE.Color();
  const garden: typeof TALL = [-1, 1].flatMap((k): typeof TALL => [
    [TOWN[0] + k * 10, TOWN[1] + 17, 0.82, k],
    [TOWN[0] + k * 24, TOWN[1] + 19, 0.62, k],
  ]);
  [...TALL, ...garden].forEach(([x, z, s, side], i) => {
    for (let k = 0; k < 2 + i % 2; k++) {
      const px = x + k * 3.1 * side, pz = z + k * 1.7, y = heightAt(px, pz);
      const h = (9 + ((i + k) % 3) * 1.6) * s, green = ["#78bc54", "#4aa659", "#97c945"][(i + k) % 3];
      // A tapered trunk, a long central crown, then eight shorter shoots spiralling up it.
      for (let j = -1; j <= 8; j++) {
        const a = 2.4 * j + i, start = pos.length / 3;
        const bottom = j < 0 ? -0.03 : j === 0 ? 0.16 : 0.075 + j * 0.048;
        const length = j < 0 ? 0.4 : j === 0 ? 0.84 : 0.31 + rnd() * 0.19;
        const radius = s * (j < 0 ? 0.2 : j === 0 ? 0.8 : 0.56);
        for (let layer = 0; layer < 5; layer++) {
          const t = layer / 4, level = bottom + length * t;
          const reach = j > 0 ? s * (0.17 + Math.sin(t * 2.2) * 0.53) : 0;
          const r = radius * (j < 0 ? 1.2 - t * 0.65 : [0.07, 0.9, 1, 0.76, 0.04][layer]);
          for (let l = 0; l < 6; l++) {
            const b = l * Math.PI / 3 + layer * 0.3;
            pos.push(px + Math.sin(a) * reach + Math.sin(b) * r, y + h * level, pz + Math.cos(a) * reach + Math.cos(b) * r);
            if (j < 0) color.set("#895537");
            else color.set(green).lerp(shade, 0.74 * (1 - t)).lerp(sun, level * t * 0.58 + rnd() * 0.14);
            color.toArray(col, col.length);
            const u = start + layer * 6 + l, v = start + layer * 6 + (l + 1) % 6;
            if (layer) idx.push(u - 6, v - 6, u, v - 6, v, u);
            if (layer === 4 && l > 0 && l < 5) idx.push(u - l, u, v);
          }
        }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The stone posts that show the way: where they stand, beside the path, and how they turn. */
export const POSTS = [...[10, 26, 47, 66, 84].map((i) => [CLIMB, i] as const), ...[6, 22, 40, 58, 76].map((i) => [CAMINO, i] as const)].map(([way, i]) => { const [x, z] = way[i], [a, b] = way[i + 1], l = Math.hypot(a - x, b - z), out = (way === CAMINO ? WIDE.camino : WIDE.climb)[i] / 2 + 0.7, px = x - ((b - z) / l) * out, pz = z + ((a - x) / l) * out; return { at: [px, heightAt(px, pz), pz] as V3, turn: Math.atan2(x - a, z - b) }; });
const posts = (): Put[] => POSTS.flatMap(({ at: [x, y, z], turn }): Put[] => {
  const stone = (base: number, w: number, h: number, d: number, color: string) => box(x, y + base, z, w, h, d, color, turn);
  return [
    stone(-0.25, 0.76, 0.5, 0.53, "#887766"), stone(0.25, 0.72, 0.1, 0.48, "#d3b990"),
    stone(0.35, 0.62, 1.15, 0.36, "#f1dcba"), stone(1.5, 0.66, 0.08, 0.4, "#916947"),
    stone(1.58, 0.74, 0.1, 0.48, "#ffe8bd"), shape("@prism", [x, y + 1.68, z], [0.74, 0.22, 0.48], "#b16240", turn),
    box(x + Math.sin(turn) * 0.18, y + 0.44, z + Math.cos(turn) * 0.18, 0.52, 0.98, 0.08, "#b68a4a", turn),
  ];
});
/** Cobalt enamel, a fluted scallop and the yellow Camino arrow. */
const shell = () => canvasTexture(96, 192, (g) => {
  const enamel = g.createLinearGradient(0, 0, 96, 192);
  enamel.addColorStop(0, "#387fc2"); enamel.addColorStop(1, "#134371");
  g.fillStyle = enamel; g.fillRect(0, 0, 96, 192);
  g.strokeStyle = "#f5c971"; g.lineWidth = 2; g.strokeRect(5, 5, 86, 182);
  g.translate(48, 89);
  for (let j = -4; j <= 4; j++) {
    g.save(); g.rotate(j * 0.257);
    const h = 62 - j * j * 1.45;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-h * 0.115, -h);
    g.quadraticCurveTo(0, -h * 1.15, h * 0.115, -h); g.closePath();
    g.fillStyle = j % 2 ? "#ffd054" : "#fff096"; g.fill(); g.restore();
  }
  g.fillStyle = "#ffd054"; g.beginPath(); g.roundRect(-11, -3, 22, 8, 3); g.fill();
  g.strokeStyle = "#ffdd60"; g.lineWidth = 10; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(-25, 52); g.lineTo(24, 52); g.moveTo(4, 31); g.lineTo(25, 52); g.lineTo(4, 73); g.stroke();
});

/** The town at the end of the path, with the two towers of its cathedral. */
const town = (): Put[] => {
  const [x0, z0] = TOWN, y0 = heightAt(x0, z0 + 8) - 0.3, rnd = seeded(41), o: Put[] = [];
  const stone = "#e9cfa6", shade = "#ad805e", trim = "#fff0cd", gold = "#ffbd48", slate = "#345269", copper = "#328884";
  const sides = [-1, 1];
  // Cathedral dimensions are local to the nave. All masonry, metal and stained glass share a single batch.
  const block = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]) =>
    o.push(box(x0 + x, y0 + y, z0 + z, w, h, d, c, r));
  const piece = (p: string, x: number, y: number, z: number, size: V3 | number, c: string, r?: Put["r"]) =>
    o.push(shape(p, [x0 + x, y0 + y, z0 + z], size, c, r));
  const disc = (x: number, y: number, z: number, r: number, c: string) => piece("@drum", x, y, z, [r, 0.14, r], c, [Math.PI / 2, 0, 0]);
  // Individual wedge stones and a raised keystone around each opening.
  function arch(x: number, base: number, spring: number, z: number, radius: number, width: number, c: string) {
    for (const k of sides) block(x + k * radius, base, z, width, spring - base, 0.39, c);
    const n = 13, w = (radius + width / 2) * Math.PI / n;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * ((i + 0.5) / n - 0.5), h = width * (i === 6 ? 1.48 : 1);
      block(x + radius * Math.sin(a), spring + radius * Math.cos(a) - h / 2, z,
        w, h, i === 6 ? 0.59 : 0.4, i === 6 ? trim : c, [0, 0, -a]);
    }
  }

  // Flanking buttresses, terracotta ridge and projecting gable.
  block(0, 0, -7, 15, 17, 26, stone);
  piece("@prism", 0, 17, -7, [16, 5, 27], "#b85b42");
  block(0, 21.85, -7, 0.52, 0.35, 27.3, shade);
  for (const k of sides) for (const z of [-18, -13, -8, -3, 2]) {
    block(k * 7.5, 0, z, 1.35, 15.8, 0.94, shade);
    block(k * 7.63, 15.8, z, 1.6, 0.36, 1.15, trim);
    block(k * 7.5, 6, z + 2.5, 0.28, 7.6, 1.85, slate);
    block(k * 7.66, 6, z + 2.5, 0.15, 7.6, 0.14, trim);
  }
  block(0, 0, 7, 11, 19.5, 3, stone);
  piece("@prism", 0, 19.5, 7, [11.45, 4.4, 3.34], shade);
  piece("@prism", 0, 19.5, 8.69, [9, 3.5, 0.16], stone);
  for (const y of [8.7, 18.9]) {
    block(0, y, 8.56, 11.24, 0.48, 0.86, shade);
    block(0, y + 0.44, 8.6, 11.5, 0.2, 1.15, trim);
  }
  piece("@cone", 0, 25.2, 7, [0.59, 3.25, 0.59], copper);
  piece("@ball", 0, 26.86, 7, 0.37, gold);
  for (const k of sides) {
    block(k * 4.55, 0, 8.62, 0.96, 18.9, 0.86, shade);
    block(k * 4.55, 0, 9.03, 0.57, 18.9, 0.42, trim);
    block(k * 4.55, 18.7, 8.82, 1.26, 0.72, 1.28, stone);
    piece("@pyramid", k * 4.55, 20.67, 8.82, [1.12, 2.56, 1.12], copper);
  }

  // Deep, recessed oak doors and a fanlight with brass tracery.
  disc(0, 5.75, 8.62, 2.25, slate);
  block(0, 1.58, 8.59, 4.65, 4.2, 0.27, "#653c33");
  arch(0, 1.5, 5.75, 8.7, 2.36, 0.39, shade);
  arch(0, 1.5, 5.75, 8.98, 2.88, 0.59, trim);
  for (const k of sides) {
    for (const y of [1.94, 3.92]) block(k * 1.1, y, 8.78, 1.75, 1.56, 0.19, "#935137");
    for (const y of [2.42, 4.86]) block(k * 1.66, y, 8.9, 1, 0.14, 0.12, gold);
    disc(k * 0.35, 3.7, 8.93, 0.13, gold);
    for (const y of [1.4, 5.44]) block(k * 2.94, y, 8.91, 1.14, 0.44, 1, stone);
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * Math.PI / 6;
    block(Math.sin(a) * 1.11, 4.64 + Math.cos(a) * 1.11, 8.77, 0.12, 2.22, 0.13, gold, [0, 0, -a]);
  }
  block(0, 5.6, 8.85, 4.48, 0.22, 0.28, trim);

  // A twelve-petal rose. Each jewel sits proud of a dark lead backing.
  disc(0, 14.1, 8.62, 3.43, slate);
  piece("@ring", 0, 14.1, 8.82, [3.21, 3.21, 1.6], trim);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, dx = Math.sin(a), dy = Math.cos(a);
    piece("@roundBox", 1.68 * dx, 14.1 + 1.68 * dy, 8.76, [0.65, 1.73, 0.17],
      ["#60d9d8", "#548fe6", "#f19071"][i % 3], [0, 0, -a]);
    block(2.72 * dx, 13.86 + 2.72 * dy, 8.88, 0.48, 0.48, 0.15, gold, [0, 0, Math.PI / 4 - a]);
  }
  disc(0, 14.1, 8.86, 0.81, gold);
  disc(0, 14.1, 8.98, 0.58, copper);
  block(0, 13.83, 9.1, 0.54, 0.54, 0.12, trim, [0, 0, Math.PI / 4]);

  // Clocks, open-sided belfries and copper cupolas keep the twin towers legible from the brow.
  for (const k of sides) {
    const x = k * 8.2;
    block(x, 0, 5, 5.6, 22, 5.6, stone);
    for (const y of [0.5, 7, 14.4, 21.6, 27.6]) {
      const width = y > 25 ? 5.2 : 6.24;
      block(x, y, 5, width, 0.53, width, shade);
      block(x, y + 0.49, 5, width + 0.16, 0.22, width + 0.16, trim);
    }
    for (const e of sides) {
      block(x + e * 2.21, 0, 7.83, 0.55, 21.6, 0.42, trim);
      for (const s of sides) {
        block(x + e * 1.87, 22.27, 5 + s * 1.87, 0.95, 5.4, 0.95, stone);
        piece("@pyramid", x + e * 2.1, 29.42, 5 + s * 2.1, [0.91, 2.35, 0.91], shade);
      }
    }
    for (const base of [1.84, 9.03]) {
      block(x, base, 7.87, 1.82, 3.7, 0.22, slate);
      disc(x, base + 3.7, 7.93, 0.91, slate);
      arch(x, base, base + 3.7, 8.09, 1.05, 0.34, shade);
      block(x, base, 8.01, 0.17, 4.6, 0.14, trim);
      block(x, base - 0.18, 8, 2.74, 0.25, 0.66, trim);
    }
    disc(x, 18.3, 7.97, 1.71, slate);
    piece("@ring", x, 18.3, 8.06, 1.66, shade);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      block(x + Math.sin(a) * 1.22, 18.16 + Math.cos(a) * 1.22, 8.12, 0.11, 0.28, 0.08, trim, [0, 0, -a]);
    }
    block(x - 0.37, 18.08, 8.24, 0.15, 0.84, 0.09, gold, [0, 0, Math.PI / 3]);
    block(x + 0.45, 18.04, 8.26, 0.13, 1.04, 0.09, gold, [0, 0, -Math.PI / 3]);
    arch(x, 22.35, 25.71, 7.33, 1.64, 0.47, trim);
    block(x, 26.97, 5, 4.68, 0.69, 4.68, stone);
    block(x, 24.9, 5, 0.31, 2.12, 0.31, shade);
    piece("@cone", x, 24.83, 5, [1.17, 2.72, 1.17], gold);
    piece("@drum", x, 23.5, 5, [1.25, 0.27, 1.25], gold);
    piece("@ball", x, 23.18, 5, 0.27, shade);
    piece("@drum", x, 29.63, 5, [1.73, 2.87, 1.73], stone);
    piece("@drum", x, 30.83, 5, [2, 0.38, 2], shade);
    piece("@ball", x, 31.21, 5, [1.91, 1.94, 1.91], copper);
    piece("@cone", x, 34.4, 5, [0.61, 4, 0.61], slate);
    piece("@drum", x, 33.06, 5, [0.73, 0.4, 0.73], gold);
    block(x, 36, 5, 0.21, 1.8, 0.21, gold);
    block(x, 37, 5, 1.22, 0.21, 0.21, gold);
  }

  // Broad steps reach the path where it ends beyond the walkable field.
  for (let i = 0; i < 6; i++) block(0, 0, 9.24 + i * 0.8, 9 + i, 1.63 - i * 0.21, 0.86, i % 2 ? stone : trim);
  for (let i = 0; i < 10; i++) {
    const z = 14.08 + i, h = heightAt(x0, z0 + z) - y0 + 0.14;
    block(0, h - 0.37, z, 8.8, 0.37, 1.02, "#dfc69e");
    for (const k of sides) block(k * 4.28, h, z, 0.26, 0.15, 1.03, trim);
  }

  // Staggered terraces let each house keep its roof and a patch of sunlight.
  for (const k of sides) for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const x = x0 + k * (17.6 + i * 10.5 + (row % 2) * 3.3 + rnd()), z = z0 + 13 - row * 13.4 - i * 0.8 + 2 * rnd();
    if (offEdge(x, z) < 6) continue;
    const w = 5.6 + rnd() * 1.8, d = 5 + rnd() * 2, h = 4.2 + 2.5 * rnd() + row * 1.05;
    const angle = (rnd() - 0.5) * 0.3 - k * 0.14, cosine = Math.cos(angle), sine = Math.sin(angle);
    const wall = ["#fbe9c8", "#f9d2a0", "#f8eddf"][Math.floor(rnd() * 3)];
    const tile = ["#b54f34", "#e18253", "#cd583b"][Math.floor(rnd() * 3)];
    const paint = ["#367f79", "#91513d", "#54779e"][(i + row) % 3];
    const y = heightAt(x, z), at = (a: number, b: number, c: number): V3 => [x + a * cosine + c * sine, y + b, z - a * sine + c * cosine];
    const part = (a: number, b: number, c: number, width: number, height: number, depth: number, color: string) =>
      o.push(shape("@box", at(a, b, c), [width, height, depth], color, angle));
    part(0, h / 2 - 1.4, 0, w, h + 2.8, d, wall);
    part(0, h - 0.1, 0, w + 0.56, 0.27, d + 0.54, "#905338");
    o.push(shape("@prism", at(0, h, 0), [w + 0.8, 2.14, d + 0.75], tile, angle));
    part(0, h + 2.12, 0, 0.38, 0.28, d + 0.88, "#f19b63");
    if ((i + row) % 3) {
      part(w * 0.27, h + 1.31, -1, 0.75, 2.62, 0.72, wall);
      part(w * 0.27, h + 2.61, -1, 0.94, 0.26, 0.95, tile);
    }
    const front = d / 2;
    part(0, 1.05, front, 1.45, 3, 0.24, paint);
    part(0, 2.63, front + 0.12, 1.86, 0.24, 0.45, shade);
    if (row === 0) {
      part(0, 1.35, front + 0.16, 1.06, 1.68, 0.09, "#634236");
      part(0.32, 1.38, front + 0.25, 0.13, 0.13, 0.12, gold);
      part(0, h + 0.55, front + 0.39, 0.74, 0.56, 0.08, shade);
      for (const e of sides) part(e * 0.84, 1.04, front + 0.12, 0.16, 3.05, 0.4, trim);
    }
    for (const side of sides) {
      const a = w * 0.31 * side;
      part(a, 1.95, front, 1.54, 1.5, 0.18, paint);
      part(a, 1.95, front + 0.12, 0.89, 1.27, 0.12, "#9adee8");
      part(a, 1.21, front + 0.16, 1.8, 0.2, 0.42, trim);
      if (h > 5.35) part(a, h - 1.48, front, 1.2, 1.48, 0.22, slate);
      part(side * w / 2, h * 0.55, 0, 0.18, 1.6, 1.35, slate);
      if (row === 0) {
        for (const [level, depth] of [[1.95, front + 0.2], ...(h > 5.35 ? [[h - 1.48, front + 0.14]] : [])]) {
          part(a, level, depth, 0.08, 1.36, 0.07, trim);
          part(a, level + 0.16, depth, 1.12, 0.09, 0.07, trim);
          part(a, level + 0.75, depth, 1.65, 0.15, 0.32, shade);
        }
      }
    }
  }
  // Flowering hedges line the steps, beyond the part of the trail Alice can walk on.
  for (const k of sides) for (let i = 0; i < 7; i++) {
    const x = x0 + k * (6.4 + Math.cos(i) * 0.4), z = z0 + 14 + i * 1.39;
    o.push({ p: "bushflower", at: [x, heightAt(x, z) - 0.16, z], s: 1.8 - i * 0.08, r: i * 2.4,
      tint: { leaf: i % 2 ? "#52ac6c" : "#86c65c", petals: i % 2 ? "#ff8292" : "#fff6c3" } });
  }
  return o;
};

/** Blue mountains beyond the town, one row behind the other. */
function ridge(z: number, base: number, high: number, seed: number, color: string) {
  const rnd = seeded(seed), pos: number[] = [], idx: number[] = [], n = 46, w = 900; let h = 0.4;
  for (let i = 0; i <= n; i++) { h = Math.min(1, Math.max(0.12, h + (rnd() - 0.5) * 0.42)); const x = -w / 2 + (w * i) / n; pos.push(x, -8, z, x, base + high * h * (0.75 + 0.25 * Math.cos((x / w) * Math.PI * 2)), z); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  return { geo, mat: new THREE.MeshBasicMaterial({ color }) };
}

export function Heights({ jp, grass, onPick }: { jp: boolean; grass: THREE.Material; onPick: (e: ThreeEvent<MouseEvent>) => void }) {
  const trees = useMemo(poplars, []);
  useEffect(() => () => trees.dispose(), [trees]);
  const made = useMemo(() => ({ net: highNet(), way: ribbon(CAMINO, WIDE.camino), earth: earth("#ecd3a0", 8.7), plate: new THREE.MeshBasicMaterial({ map: shell(), toneMapped: false }), ridges: [ridge(-398, 20, 62, 7, "#7f9fae"), ridge(-452, 20, 104, 19, "#93b3c6")] }), []);
  useEffect(() => () => { made.net.dispose(); made.way.dispose(); made.earth.map?.dispose(); made.earth.dispose(); made.plate.map?.dispose(); made.plate.dispose(); for (const { geo, mat } of made.ridges) { geo.dispose(); mat.dispose(); } }, [made]);
  return (
    <group>
      <mesh geometry={made.net} material={grass} receiveShadow onClick={onPick} />
      <mesh geometry={made.way} material={made.earth} renderOrder={1} />
      <Many p="flowers" items={GROWS.poppy} cast={false} /><Many p="flower1" items={GROWS.yellow} cast={false} /><Many p="violets" items={GROWS.violet} cast={false} /><Many p="grass1" items={GROWS.tuft} tint={BLADES} cast={false} vary={0.15} /><Many p="wispy" items={GROWS.wheat} tint={WHEAT} cast={false} vary={0.2} />
      {jp ? (<><Many p="jp:spruce" items={woods[0]} tint={{ jleaf: "#3f9471" }} cast={false} vary={0.15} /><Many p="jp:pine" items={woods[1]} tint={{ jleaf: "#539f62" }} cast={false} vary={0.15} /><Many p="jp:oak" items={woods[2]} tint={{ jleaf: "#88c354" }} cast={false} vary={0.12} /></>)
        : woods.map((items, i) => <Many key={i} p={["pine1", "pine2", "tree2"][i]} items={items} tint={i < 2 ? { needles: "#5fb784" } : { leaf: "#6cc573" }} cast={false} vary={0.15} />)}
      <mesh geometry={trees} castShadow receiveShadow><meshLambertMaterial vertexColors /></mesh>
      <Kit id="camino posts" puts={posts} /><Kit id="camino town" puts={town} />
      {POSTS.map(({ at: [x, y, z], turn }, i) => <mesh key={i} geometry={PLANE} material={made.plate} position={[x + Math.sin(turn) * 0.226, y + 0.93, z + Math.cos(turn) * 0.226]} rotation={[0, turn, 0]} scale={[0.47, 0.93, 1]} />)}
      {made.ridges.map(({ geo, mat }, i) => <mesh key={i} geometry={geo} material={mat} />)}
    </group>
  );
}
