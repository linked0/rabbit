"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { PLANE, canvasTexture, type V3 } from "./art";
import { CAMINO, TALL, TOWN, WOODS, cliffZ, heightAt, offPath } from "./ground";
import { Kit, Many, type Spot } from "./kit";
import type { Put, Tint } from "./pieces";
import { earth, highNet, ribbon } from "./terrain";

// 토끼 절벽 위의 들 (jay, 2027-01-01: "토끼 절벽위에 오르면 산티아고 가는 저 아름다운 들길을 보여주고"). 밀밭과 풀밭 사이로 흙길이 굽이굽이 나고, 길가에 양귀비가 피고, 노란 조개껍데기를 새긴 돌기둥이 길을 일러 준다.
// 배낭을 멘 순례자 몇이 걷고, 길 끝에는 두 탑이 솟은 대성당의 마을이, 그 너머로는 푸른 산이 겹겹이 선다. 탑과 마을은 산티아고 데 콤포스텔라에서 온 모양이지만 똑같이 지은 것은 아니다.

const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: Put["r"]): Put => ({ p: "@box", at: [x, y + h / 2, z], r, s: [w, h, d], tint: { flat: c } });
const shape = (p: string, at: V3, s: V3 | number, c: string, r?: Put["r"]): Put => ({ p, at, s, r, tint: { flat: c } });
const seeded = (seed: number) => { let q = seed; return () => (q = (q * 16807) % 2147483647) / 2147483647; };

/** The places where something grows along the path: `n` spots from `a` to `b` metres beside it. */
const beside = (n: number, seed: number, a: number, b: number, s: [number, number]): Spot[] => {
  const rnd = seeded(seed), out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const [x0, z0] = CAMINO[Math.floor(rnd() * (CAMINO.length - 8))], t = rnd() * 7, m = a + rnd() ** 1.5 * (b - a), x = x0 + Math.sin(t) * m, z = z0 + Math.cos(t) * m, off = offPath(x, z);
    if (off > a && off < b && cliffZ(x) - z > 3) out.push({ at: [x, heightAt(x, z), z], s: s[0] + rnd() * (s[1] - s[0]), r: t });
  }
  return out;
};
const GROWS = { poppy: beside(240, 5, 1.7, 9, [0.6, 1.05]), yellow: beside(90, 9, 1.8, 12, [0.5, 0.8]), violet: beside(60, 13, 1.7, 7, [1, 1.7]), tuft: beside(170, 21, 1.6, 14, [0.6, 1.1]), wheat: beside(620, 33, 5, 34, [1, 1.7]) };
const WHEAT: Tint = { grass: "#e6c766" }, BLADES: Tint = { grass: "#8ecb62" };
const woods = [0, 1, 2].map((k) => WOODS.filter(([, , , kind]) => kind === k).map(([x, z, s], i): Spot => ({ at: [x, heightAt(x, z) - 0.2, z], s, r: i * 1.9 })));

/** Poplars: tall and narrow, in twos and threes by the path. */
const poplars = (): Put[] => TALL.flatMap(([x, z, s, side], i): Put[] => [0, 1, 2].slice(0, 2 + (i % 2)).flatMap((k): Put[] => { const px = x + k * 3.1 * side, pz = z + k * 1.7, y = heightAt(px, pz), h = (9 + ((i + k) % 3) * 1.6) * s; return [box(px, y - 0.2, pz, 0.34, h * 0.4, 0.34, "#8a6a48"), shape("@ball", [px, y + h * 0.56, pz], [1.15 * s, h * 0.48, 1.15 * s], ["#6fae5a", "#82bd62", "#5f9f55"][(i + k) % 3])]; }));

/** The stone posts that show the way: where they stand, beside the path, and how they turn. */
const POSTS = [6, 22, 40, 58, 76].map((i) => { const [x, z] = CAMINO[i], [a, b] = CAMINO[i + 1], l = Math.hypot(a - x, b - z), px = x - ((b - z) / l) * 2.1, pz = z + ((a - x) / l) * 2.1; return { at: [px, heightAt(px, pz), pz] as V3, turn: Math.atan2(x - a, z - b) }; });
const posts = (): Put[] => POSTS.flatMap(({ at: [x, y, z], turn }): Put[] => [{ ...box(x, y - 0.2, z, 0.62, 1.75, 0.36, "#d5cfc2"), r: turn }, { ...shape("@prism", [x, y + 1.55, z], [0.7, 0.24, 0.42], "#c4bcac"), r: turn }]);
const shell = () => canvasTexture(64, 128, (g) => {
  g.fillStyle = "#2f6fb0"; g.fillRect(0, 0, 64, 128); g.strokeStyle = "#ffd84d"; g.lineCap = "round"; g.lineWidth = 4; for (let i = -4; i <= 4; i++) { const a = (i / 4) * 1.15; g.beginPath(); g.moveTo(32, 54); g.lineTo(32 + Math.sin(a) * 26, 54 - Math.cos(a) * 36); g.stroke(); }
  g.lineWidth = 8; g.beginPath(); g.moveTo(14, 92); g.lineTo(48, 92); g.moveTo(36, 78); g.lineTo(50, 92); g.lineTo(36, 106); g.stroke();
});

/** The town at the end of the path, with the two towers of its cathedral. */
const town = (): Put[] => {
  const [x0, z0] = TOWN, y0 = Math.min(...[[-9, 9], [9, 9], [0, -9]].map(([a, b]) => heightAt(x0 + a, z0 + b))) - 0.3, rnd = seeded(41), S = "#dcc19a", D = "#c6a478", o: Put[] = [];
  o.push(box(x0, y0, z0 - 7, 15, 17, 26, S), { ...shape("@prism", [x0, y0 + 17, z0 - 7], [15.6, 5, 26.4], "#b9694a") }, box(x0, y0, z0 + 7, 9, 19.5, 3, S), shape("@prism", [x0, y0 + 19.5, z0 + 7], [9.4, 4.4, 3.2], D), box(x0, y0, z0 + 8.6, 3.4, 6.4, 0.4, "#7a5a3a"), shape("@drum", [x0, y0 + 12.5, z0 + 8.55], [2, 0.3, 2], "#5f86a8", [Math.PI / 2, 0, 0]), shape("@ring", [x0, y0 + 12.5, z0 + 8.7], 2.1, D), shape("@cone", [x0, y0 + 25.4, z0 + 7], [0.5, 3, 0.5], D));
  for (const k of [-1, 1]) {
    const x = x0 + k * 8.2; o.push(box(x, y0, z0 + 5, 5.6, 22, 5.6, S), ...[7, 14, 21.6].map((y) => box(x, y0 + y, z0 + 5, 6.2, 0.6, 6.2, D)), ...[3, 10, 16].map((y) => box(x, y0 + y, z0 + 7.85, 1.3, 2.6, 0.12, "#5c4c40")), box(x, y0 + 22, z0 + 5, 4.4, 5.6, 4.4, S), ...[-1, 1].map((e) => box(x + e * 0.95, y0 + 23, z0 + 7.25, 0.9, 3.2, 0.1, "#5c4c40")), box(x, y0 + 27.6, z0 + 5, 5, 0.5, 5, D),
      shape("@drum", [x, y0 + 29.6, z0 + 5], [1.7, 3.2, 1.7], S), shape("@ball", [x, y0 + 31.4, z0 + 5], [1.9, 1.8, 1.9], D), shape("@cone", [x, y0 + 34.4, z0 + 5], [0.55, 4, 0.55], D), box(x, y0 + 36, z0 + 5, 0.16, 1.8, 0.16, "#8a6a48"), box(x, y0 + 37, z0 + 5, 0.9, 0.16, 0.16, "#8a6a48"), ...[-1, 1].flatMap((a) => [-1, 1].map((e) => shape("@cone", [x + a * 2.2, y0 + 29.2, z0 + 5 + e * 2.2], [0.34, 2.4, 0.34], D))));
  }
  for (let i = 0; i < 4; i++) o.push(box(x0, y0 - 0.5, z0 + 10 + i * 0.9, 11 - i, 1.4 - i * 0.32, 1, "#cfc2aa"));
  for (let i = 0; i < 46; i++) { // 붉은 지붕의 집들이 대성당을 둘러싼다
    const k = i % 2 ? 1 : -1, x = x0 + k * (14 + rnd() ** 1.3 * 62), z = z0 + 16 - rnd() * 46 - Math.abs(x - x0) * 0.1; if (offPath(x, z) < 7) continue;
    const w = 5 + rnd() * 3, h = 3.4 + rnd() * 3.4, d = 5 + rnd() * 2.5, y = Math.min(heightAt(x - 3, z), heightAt(x + 3, z), heightAt(x, z + 3)) - 0.3, r = (rnd() - 0.5) * 0.5 + (rnd() < 0.5 ? 0 : Math.PI / 2), c = ["#f3e7cb", "#f7efe0", "#ead9b6", "#f1dcc4"][i % 4];
    o.push({ ...box(x, y, z, w, h, d, c), r }, { ...shape("@prism", [x, y + h, z], [w + 0.7, 2.2, d + 0.5], ["#c8653e", "#b9553a", "#d27a4a"][i % 3]), r }, ...[-1, 1].map((e): Put => ({ p: "@box", at: [x + Math.cos(r) * e * w * 0.25 + Math.sin(r) * (d / 2 + 0.03), y + h * 0.55, z - Math.sin(r) * e * w * 0.25 + Math.cos(r) * (d / 2 + 0.03)], r, s: [0.9, 1.2, 0.08], tint: { flat: "#6f8fae" } })));
  }
  return o;
};

/** A pilgrim with a hat, a pack and a staff, 1.7 m tall, walking towards +z. */
const pilgrim = (coat: string): Put[] => [
  ...[-0.14, 0.14].map((x) => box(x, 0, 0, 0.16, 0.6, 0.18, "#5c4c40")), shape("@cone", [0, 0.95, 0], [0.4, 1.1, 0.34], coat), shape("@ball", [0, 1.44, 0], 0.2, "#f2c9a5"), shape("@drum", [0, 1.57, 0], [0.36, 0.04, 0.36], "#a8814e"), shape("@drum", [0, 1.65, 0], [0.19, 0.16, 0.19], "#a8814e"),
  box(0, 0.8, -0.3, 0.42, 0.56, 0.26, "#c8653e"), shape("@drum", [0, 1.42, -0.3], [0.1, 0.44, 0.1], "#5b7fd6", [0, 0, Math.PI / 2]), shape("@ball", [0, 1.05, -0.45], [0.1, 0.12, 0.04], "#ffffff"), box(0.42, 0, 0.16, 0.05, 1.5, 0.05, "#7a5a3a"),
];
const COATS = ["#5f8f6a", "#4d7fb5", "#b0506a", "#8d6aa6", "#d8a23f"];
const METRES = CAMINO.reduce<number[]>((m, [x, z], i) => [...m, i ? m[i - 1] + Math.hypot(x - CAMINO[i - 1][0], z - CAMINO[i - 1][1]) : 0], []), LONG = METRES[METRES.length - 1];
/** The spot `m` metres along the path, and the way it runs there. */
const alongWay = (m: number) => { let i = METRES.findIndex((v) => v >= m); if (i < 1) i = 1; const [a, b] = CAMINO[i - 1], [c, d] = CAMINO[i], k = (m - METRES[i - 1]) / (METRES[i] - METRES[i - 1]); return { x: a + (c - a) * k, z: b + (d - b) * k, turn: Math.atan2(c - a, d - b) }; };

/** Blue mountains beyond the town, one row behind the other. */
function ridge(z: number, base: number, high: number, seed: number, color: string) {
  const rnd = seeded(seed), pos: number[] = [], idx: number[] = [], n = 46, w = 900; let h = 0.4;
  for (let i = 0; i <= n; i++) { h = Math.min(1, Math.max(0.12, h + (rnd() - 0.5) * 0.42)); const x = -w / 2 + (w * i) / n; pos.push(x, base, z, x, base + high * h * (0.75 + 0.25 * Math.cos((x / w) * Math.PI * 2)), z); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  return { geo, mat: new THREE.MeshBasicMaterial({ color }) };
}

export function Heights({ still, jp, grass, onPick }: { still: boolean; jp: boolean; grass: THREE.Material; onPick: (e: ThreeEvent<MouseEvent>) => void }) {
  const made = useMemo(() => ({ net: highNet(), way: ribbon(CAMINO, 2.9), earth: earth("#ecd3a0"), plate: new THREE.MeshBasicMaterial({ map: shell(), toneMapped: false }), ridges: [ridge(-398, 30, 62, 7, "#7f9fae"), ridge(-452, 30, 104, 19, "#93b3c6")] }), []);
  useEffect(() => () => { made.net.dispose(); made.way.dispose(); made.earth.map?.dispose(); made.earth.dispose(); made.plate.map?.dispose(); made.plate.dispose(); for (const { geo, mat } of made.ridges) { geo.dispose(); mat.dispose(); } }, [made]);
  const walkers = useRef<THREE.Group>(null), set = useRef(false);
  useFrame(({ clock }) => {
    if (still && set.current) return; set.current = true;
    const t = still ? 0 : clock.elapsedTime;
    walkers.current!.children.forEach((g, i) => { const m = (16 + i * 31 + (i % 2) * 2.2 + t * (0.85 + (i % 3) * 0.08)) % (LONG - 4), { x, z, turn } = alongWay(m), s = (i % 2 ? 0.55 : -0.55), px = x + Math.cos(turn) * s, pz = z - Math.sin(turn) * s; g.position.set(px, heightAt(px, pz) + Math.abs(Math.sin(t * 5 + i)) * 0.05, pz); g.rotation.set(0, turn, Math.sin(t * 5 + i) * 0.03); });
  });
  return (
    <group>
      <mesh geometry={made.net} material={grass} receiveShadow onClick={onPick} />
      <mesh geometry={made.way} material={made.earth} renderOrder={1} />
      <Many p="flowers" items={GROWS.poppy} cast={false} /><Many p="flower1" items={GROWS.yellow} cast={false} /><Many p="violets" items={GROWS.violet} cast={false} /><Many p="grass1" items={GROWS.tuft} tint={BLADES} cast={false} vary={0.15} /><Many p="wispy" items={GROWS.wheat} tint={WHEAT} cast={false} vary={0.2} />
      {jp ? (<><Many p="jp:spruce" items={woods[0]} tint={{ jleaf: "#4f9a62" }} cast={false} vary={0.15} /><Many p="jp:pine" items={woods[1]} tint={{ jleaf: "#4f9a62" }} cast={false} vary={0.15} /><Many p="jp:oak" items={woods[2]} tint={{ jleaf: "#69b86a" }} cast={false} vary={0.12} /></>)
        : woods.map((items, i) => <Many key={i} p={["pine1", "pine2", "tree2"][i]} items={items} tint={i < 2 ? { needles: "#5fb784" } : { leaf: "#6cc573" }} cast={false} vary={0.15} />)}
      <Kit id="poplars" puts={poplars} cast={false} /><Kit id="camino posts" puts={posts} cast={false} /><Kit id="camino town" puts={town} cast={false} />
      {POSTS.map(({ at: [x, y, z], turn }, i) => <mesh key={i} geometry={PLANE} material={made.plate} position={[x + Math.sin(turn) * 0.19, y + 1, z + Math.cos(turn) * 0.19]} rotation={[0, turn, 0]} scale={[0.42, 0.84, 1]} />)}
      <group ref={walkers}>{COATS.map((c) => <group key={c}><Kit id={`pilgrim ${c}`} puts={() => pilgrim(c)} cast={false} /></group>)}</group>
      {made.ridges.map(({ geo, mat }, i) => <mesh key={i} geometry={geo} material={mat} />)}
    </group>
  );
}
