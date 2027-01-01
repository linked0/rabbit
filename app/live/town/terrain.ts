import * as THREE from "three";
import { canvasTexture } from "./art";
import { CLIFF_W, SEA, TOP_DEEP, cliffZ, heightAt, highland, inland, lowland, offPath, ridgeAt, slopeAt, topHalf, type Way } from "./ground";

// 땅의 그물 (ground.ts 의 높이를 그대로 따른다). 낮은 땅은 절벽 밑까지 이어지고, 절벽의 벽은 낮은 땅 속에서 시작해 위의 들을 덮으며 끝난다. 그래서 어느 쪽에서 보아도 사이가 벌어지지 않는다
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
const BANDS = ["#d6a76d", "#c8915c", "#e1b983", "#bb8550", "#d1a067", "#e6c38f"].map(c), TURF = c("#8dbd66"), BROWN = c("#a9854f");
/** The low land: flat round the square, then hills, and sand where it goes under the sea. The ridge up to the cliff is grass along its back, as green as the heights where the two meet, and bare rock down its steep sides. */
export function lowNet() {
  const step = 2.5, x0 = -155, z0 = -140, cols = 121, rows = 113, X = (i: number) => x0 + i * step, Z = (j: number) => z0 + j * step, y = (i: number, j: number) => lowland(X(i), Z(j));
  return net(cols, rows, (i, j) => [X(i), y(i, j), Z(j)], (x, h, z, out) => {
    const ridge = ridgeAt(x, z), shore = Math.max(inland(x, z), ridge * 1.6); out.copy(GRASS).lerp(DEEP, k01(h, 1, 12) * (0.8 - 0.55 * k01(ridge, 18, 36)) + hash(Math.round(x / 9), Math.round(z / 9)) * 0.14 * (1 - k01(ridge, 18, 36)));
    if (ridge > 1) out.lerp(BANDS[Math.floor(Math.max(0, h) / 4.5 + hash(x, z) * 0.9) % BANDS.length], k01(slopeAt(x, z), 0.95, 1.3));
    out.lerp(SAND, 1 - k01(Math.min(shore, h * 3 + shore * 0.4), 5, 10)).lerp(WET, 1 - k01(h, SEA - 0.1, SEA + 0.9));
  }, (i, j) => Z(j) > cliffZ(X(i)) - 12 && [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => y(i + a, j + b) > -4.1));
}
/** The heights behind the cliff's edge: grass by the edge, then fields of wheat and meadow on both sides of the path. */
export function highNet() {
  const ds = [0, 3, 6, 9, 13, 17, 22]; while (ds[ds.length - 1] < TOP_DEEP) ds.push(ds[ds.length - 1] + 5);
  const cols = 141; // 이보다 성기면 벼랑을 따라 난 길의 오목한 데를 풀이 덮는다
  return net(cols, ds.length, (i, j) => { const d = ds[ds.length - 1 - j], x = (i / (cols - 1) * 2 - 1) * topHalf(d), z = cliffZ(x) - d; return [x, heightAt(x, z - 1e-4), z]; }, (x, _, z, out) => {
    const d = cliffZ(x) - z, u = x * 0.94 + z * 0.34, v = z * 0.94 - x * 0.34; out.copy(GRASS).lerp(DEEP, 0.25);
    out.lerp(FIELDS[Math.floor(hash(Math.floor(u / 27), Math.floor(v / 21)) * FIELDS.length)], k01(d, 20, 34) * (1 - k01(d, 205, 220)) * k01(offPath(x, z), 3, 6.5));
  }, () => true);
}

/** A path draped over the ground, `w` wide. Its picture runs along it. */
export function ribbon(way: Way, w: number, up = 0.08, from = 0) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let m = from;
  way.forEach(([x, z], i) => {
    const [ax, az] = way[Math.max(0, i - 1)], [bx, bz] = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    if (i) m += Math.hypot(x - way[i - 1][0], z - way[i - 1][1]);
    for (const k of [-1, -0.33, 0.33, 1]) { const px = x + (nx * k * w) / 2, pz = z + (nz * k * w) / 2; pos.push(px, heightAt(px, pz) + up, pz); uv.push((k + 1) / 2, m / 6); }
    if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 4 + k, b = a + 4; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Trodden earth with a soft edge into the grass. */
export const earth = (tone = "#e6cfa0") => {
  let q = 17; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, map = canvasTexture(128, 256, (g) => {
    const e = g.createLinearGradient(0, 0, 128, 0), c = new THREE.Color(tone), rgb = `${Math.round(c.clone().convertLinearToSRGB().r * 255)},${Math.round(c.clone().convertLinearToSRGB().g * 255)},${Math.round(c.clone().convertLinearToSRGB().b * 255)}`;
    for (const [k, a] of [[0, 0], [0.14, 0.75], [0.26, 1], [0.74, 1], [0.86, 0.75], [1, 0]]) e.addColorStop(k, `rgba(${rgb},${a})`);
    g.fillStyle = e; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) { const x = 24 + rnd() * 80, y = rnd() * 256, r = 1 + rnd() * 2.6; g.fillStyle = i % 3 ? "rgba(150,120,80,.22)" : "rgba(255,250,232,.5)"; for (const dy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x, y + dy, r * 1.3, r, 0, 0, 7); g.fill(); } }
  });
  map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
};

/** The line the cliff's wall follows: from the back of its left side, round the corner, along the front, and back along the right side. `n` points away from the rock. */
export const WALL: { x: number; z: number; nx: number; nz: number; side: boolean }[] = (() => {
  const line: [x: number, z: number, side: boolean][] = [], deep: number[] = []; for (let d = 8; d < TOP_DEEP; d += 9) deep.push(d); deep.push(TOP_DEEP);
  for (const d of [...deep].reverse()) line.push([-topHalf(d), cliffZ(topHalf(d)) - d, true]);
  for (let x = -CLIFF_W; x <= CLIFF_W; x += 4) line.push([x, cliffZ(x), false]);
  for (const d of deep) line.push([topHalf(d), cliffZ(topHalf(d)) - d, true]);
  return line.map(([x, z, side], i) => { const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az); return { x, z, nx: -(bz - az) / l, nz: (bx - ax) / l, side }; });
})();
/** The cliff's rock in bands of colour: from inside the low land (or under the sea) up to the edge, and a lip of turf laid over the heights. Where the ridge comes up to the edge there is no cliff, and the rock stays under the grass. */
export function wallNet() {
  const rows = 10, pos: number[] = [], col: number[] = [];
  const grid = WALL.map(({ x, z, nx, nz, side }, i) => {
    const top = highland(x - nx * 0.05, z - nz * 0.05), bare = k01(top - lowland(x + nx, z + nz), 1.2, 6), foot = Math.min(-7, lowland(x, z) - 3), rough = (side ? 1 : Math.min(1, Math.max(0.12, (Math.abs(x) - 22) / 16))) * (0.08 + 0.92 * k01(top - lowland(x + nx, z + nz), 4, 22)), pts: { p: [number, number, number]; c: THREE.Color }[] = [];
    for (let r = 0; r <= rows; r++) {
      const y = r ? -2 + ((top - 1.1 * (1 - bare) + 2) * r) / rows : foot, out = (hash(i, r) - 0.5) * 5 * rough + (r === rows ? 0.9 * rough + 0.15 : 0) - r * 0.2;
      pts.push({ p: [x + nx * out, y, z + nz * out], c: BANDS[Math.floor(Math.max(0, y) / 4.5 + hash(i * 0.5, r) * 0.6) % BANDS.length] });
    }
    for (const [back, c] of [[1.4, BROWN], [3.6, TURF]] as const) { const px = x - nx * back, pz = z - nz * back; pts.push({ p: [px, highland(px, pz) + (back < 2 ? 0.16 : -0.25) - 0.9 * (1 - bare), pz], c }); } // 모서리에서는 안쪽으로 물러난 자리도 절벽의 선 밖일 수 있어서, 늘 절벽 위의 높이로 잰다
    return pts;
  });
  const put = ({ p, c }: { p: [number, number, number]; c: THREE.Color }) => { pos.push(...p); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < grid.length - 1; i++) for (let r = 0; r < grid[i].length - 1; r++) { const a = grid[i][r], b = grid[i + 1][r], e = grid[i + 1][r + 1], d = grid[i][r + 1]; put(a); put(b); put(e); put(a); put(e); put(d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
