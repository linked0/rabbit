import * as THREE from "three";
import { canvasTexture } from "./art";
import { SEA, TOP_DEEP, browZ, heightAt, hillAt, inland, lowland, offEdge, slopeAt, topHalf, type Way } from "./ground";

// 땅의 그물 (ground.ts 의 높이를 그대로 따른다). 낮은 땅의 그물은 언덕의 등마루를 조금 지나 위의 들 밑으로 들어가며 끝나고, 들의 그물은 등마루에서 시작한다. 그래서 어느 쪽에서 보아도 사이가 벌어지지 않는다
// (jay, 2027-01-01: "이 단차 공간을 잘 이어줘").

/** Soft light and dark patches, nearly white: the ground's own colour comes from its corners. */
export const mottled = () => {
  let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 512, map = canvasTexture(S, S, (g) => {
    g.fillStyle = "#f4f6ee"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, r = 14 + rnd() * 46; g.fillStyle = i % 2 ? "rgba(178,206,160,.22)" : "rgba(255,255,236,.3)"; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
const c = (s: string) => new THREE.Color(s), GRASS = c("#9fce78"), DEEP = c("#86bb66"), SAND = c("#f4e2b4"), WET = c("#d9c08c");
const FIELDS = ["#e8cd78", "#b9d676", "#9fce78", "#dfc06a", "#a9c96a", "#efdc94", "#8fbf66"].map(c);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const k01 = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** A net of `cols` by `rows` corners; `at` gives each corner, `paint` its colour, and `keep` says which squares to fill. */
function net(cols: number, rows: number, at: (i: number, j: number) => [number, number, number], paint: (x: number, y: number, z: number, out: THREE.Color) => void, keep: (i: number, j: number) => boolean) {
  const pos = new Float32Array(cols * rows * 3), col = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2), idx: number[] = [], t = new THREE.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const n = j * cols + i, [x, y, z] = at(i, j); pos.set([x, y, z], n * 3); uv.set([x / 19, -z / 19], n * 2); paint(x, y, z, t); col.set([t.r, t.g, t.b], n * 3); }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) if (keep(i, j)) { const a = j * cols + i, b = a + cols; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const SHADE = c("#76ab5c");
/** Sand where the ground comes down to the sea, wet at the water's edge. */
const beach = (out: THREE.Color, h: number, shore: number) => out.lerp(SAND, 1 - k01(Math.min(shore, h * 3 + shore * 0.4), 5, 10)).lerp(WET, 1 - k01(h, SEA - 0.1, SEA + 0.9));
/** The low land: flat round the square, sand where it goes under the sea, and the high hill behind the square, grass all the way up. */
export function lowNet() {
  const step = 2.5, x0 = -190, z0 = -140, cols = 153, rows = 101, X = (i: number) => x0 + i * step, Z = (j: number) => z0 + j * step, y = (i: number, j: number) => lowland(X(i), Z(j));
  return net(cols, rows, (i, j) => [X(i), y(i, j), Z(j)], (x, h, z, out) => {
    const k = hillAt(x, z), top = k01(k, 0.6, 1); // 등마루에 가까울수록 위의 들과 같은 빛이 된다
    out.copy(GRASS).lerp(DEEP, k01(h, 1, 12) * (0.8 - 0.55 * top) + hash(Math.round(x / 9), Math.round(z / 9)) * 0.14 * (1 - top)).lerp(SHADE, 0.6 * k01(slopeAt(x, z), 0.8, 1.3));
    beach(out, h, Math.max(inland(x, z), k > 0.02 ? h * 3 : 0));
  }, (i, j) => Z(j) > browZ(X(i)) - 12 && [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => y(i + a, j + b) > -4.1));
}
/** The heights behind the hill's brow: grass by the brow, then fields of wheat and meadow on both sides of the path, and grass down to the sea at the sides. */
export function highNet() {
  const ds = [0, 3, 6, 9, 13, 17, 22]; while (ds[ds.length - 1] < TOP_DEEP) ds.push(ds[ds.length - 1] + 5);
  const cols = 201; // 이보다 성기면 등마루를 따라 난 길의 오목한 데를 풀이 덮는다
  return net(cols, ds.length, (i, j) => { const d = ds[ds.length - 1 - j], x = (i / (cols - 1) * 2 - 1) * topHalf(d), z = browZ(x) - d; return [x, heightAt(x, z - 1e-4), z]; }, (x, h, z, out) => {
    const d = browZ(x) - z, u = x * 0.94 + z * 0.34, v = z * 0.94 - x * 0.34, side = topHalf(d) - Math.abs(x); out.copy(GRASS).lerp(DEEP, 0.25);
    out.lerp(FIELDS[Math.floor(hash(Math.floor(u / 27), Math.floor(v / 21)) * FIELDS.length)], k01(d, 20, 34) * (1 - k01(d, 205, 220)) * k01(side, 58, 74) * k01(offEdge(x, z), 1.5, 5)); beach(out, h, h * 3);
  }, () => true);
}

/** A path draped over the ground, as wide at each point as `wide` says. Its picture runs along it. */
export function ribbon(line: Way, widths: number[], up = 0.1, from = 0) {
  const mid = (a: number, b: number) => (a + b) / 2, way = line.flatMap((p, i): Way => (i ? [[mid(line[i - 1][0], p[0]), mid(line[i - 1][1], p[1])], p] : [p])), wide = widths.flatMap((w, i) => (i ? [mid(widths[i - 1], w), w] : [w])); // 점 사이에도 한 줄을 더 둔다: 볼록한 데에서 풀이 길을 덮지 않게
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = Math.max(3, Math.round(Math.max(...wide) / 0.9)); let m = from; // 넓은 길은 가로로도 여러 칸이라야 땅의 굽이를 따라간다
  way.forEach(([x, z], i) => {
    const [ax, az] = way[Math.max(0, i - 1)], [bx, bz] = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    if (i) m += Math.hypot(x - way[i - 1][0], z - way[i - 1][1]);
    for (let j = 0; j <= n; j++) { const k = (j / n) * 2 - 1, px = x + (nx * k * wide[i]) / 2, pz = z + (nz * k * wide[i]) / 2; pos.push(px, heightAt(px, pz) + up, pz); uv.push((k + 1) / 2, m / 6); }
    if (i) for (let k = 0; k < n; k++) { const a = (i - 1) * (n + 1) + k, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Trodden earth with a soft edge into the grass, for a path about `wide` metres across: on a wide one the edge is no softer, and the pebbles are no bigger. */
export const earth = (tone = "#e6cfa0", wide = 2.9) => {
  const S = Math.round((128 * wide) / 2.9), part = 2.9 / wide;
  let q = 17; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(S, 256, (g) => {
    const e = g.createLinearGradient(0, 0, S, 0), c = new THREE.Color(tone), rgb = `${Math.round(c.clone().convertLinearToSRGB().r * 255)},${Math.round(c.clone().convertLinearToSRGB().g * 255)},${Math.round(c.clone().convertLinearToSRGB().b * 255)}`;
    for (const [k, a] of [[0, 0], [0.14 * part, 0.75], [0.26 * part, 1], [1 - 0.26 * part, 1], [1 - 0.14 * part, 0.75], [1, 0]]) e.addColorStop(k, `rgba(${rgb},${a})`);
    g.fillStyle = e; g.fillRect(0, 0, S, 256);
    for (let i = 0; i < 90 / part; i++) { const x = 24 + rnd() * (S - 48), y = rnd() * 256, r = 1 + rnd() * 2.6; g.fillStyle = i % 3 ? "rgba(150,120,80,.22)" : "rgba(255,250,232,.5)"; for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + dy, r * 1.3, r, 0, 0, 7); g.fill(); } }
  });
  map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
};
