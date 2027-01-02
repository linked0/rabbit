import * as THREE from "three";
import { canvasTexture, softenPaint } from "./art";
import { PINES, SEA, TALL, TOP_DEEP, TREES, WOODS, browZ, heightAt, hillAt, inland, lowland, offEdge, slopeAt, topHalf, type Way } from "./ground";

// 땅의 그물 (ground.ts 의 높이를 그대로 따른다). 낮은 땅의 그물은 언덕의 등마루를 조금 지나 위의 들 밑으로 들어가며 끝나고, 들의 그물은 등마루에서 시작한다. 그래서 어느 쪽에서 보아도 사이가 벌어지지 않는다
// (jay, 2027-01-01: "이 단차 공간을 잘 이어줘").

/** Clusters of brush marks at two scales. Wrap the strokes, including the ones crossing a corner of the tile. */
export const mottled = () => {
  let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, S = 512, map = canvasTexture(S, S, (g) => {
    g.fillStyle = "#eff4ec"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 520; i++) {
      const x = rnd() * S, y = rnd() * S, angle = Math.sin(x * 0.036 + y * 0.012) * 0.6;
      const r = i < 120 ? 12 + rnd() * 19 : 1 + rnd() * 4;
      g.fillStyle = i % 2 ? "rgba(145,188,157,.15)" : "rgba(255,254,221,.36)";
      g.beginPath();
      for (let j = 0; j < 4; j++) {
        const w = r * (0.45 + rnd() * 0.55), h = w * (r > 5 ? 0.46 : 0.25);
        const px = (x + (rnd() - 0.5) * r * 2 + S) % S, py = (y + (rnd() - 0.5) * r * 2 + S) % S;
        const a = angle + 0.4 * rnd();
        for (let u = px - S; u < S + w; u += S) for (let v = py - S; v < S + w; v += S) {
          if (u < -w || v < -w) continue;
          g.moveTo(u + w * Math.cos(a), v + w * Math.sin(a));
          g.ellipse(u, v, w, h, a, 0, Math.PI * 2);
        }
      }
      g.fill();
    }
    // Fine scumbled highlights and little fans of grass over the broad
    // strokes. Keeping them on the tile avoids thousands of tiny meshes.
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * S, y = rnd() * S, size = 1.4 + rnd() * 4.2;
      const lean = Math.sin(x * 0.07 + y * 0.02) * 0.56;
      g.fillStyle = i % 3 ? "rgba(72,115,102,.24)" : "rgba(255,255,224,.79)";
      g.beginPath();
      for (let j = -1; j <= 1; j++) {
        const dx = (lean + j * 0.72) * size, dy = (rnd() * 0.78 + 0.32) * size;
        g.moveTo(x - 0.9, y);
        g.quadraticCurveTo(x + dx * 0.13, y - dy * 0.63, x + dx, y - dy);
        g.lineTo(x + 0.9, y);
      }
      g.fill();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
const c = (s: string) => new THREE.Color(s), GRASS = c("#9bd56e"), DEEP = c("#55ae7a"), SAND = c("#ffe4b3"), WET = c("#d2b887");
const FIELDS = ["#f2cb6e", "#c7db75", "#99ce6d", "#e5b353", "#b2cf66", "#f1dd91", "#74b96d"].map(c);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const k01 = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** A net of `cols` by `rows` corners; `at` gives each corner, `paint` its colour, and `keep` says which squares to fill. */
function net(cols: number, rows: number, at: (i: number, j: number) => [number, number, number], paint: (x: number, y: number, z: number, out: THREE.Color) => void, keep: (i: number, j: number) => boolean) {
  const pos = new Float32Array(cols * rows * 3), col = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2), idx: number[] = [], t = new THREE.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const n = j * cols + i, [x, y, z] = at(i, j); pos.set([x, y, z], n * 3); uv.set([x / 19, -z / 19], n * 2); paint(x, y, z, t); col.set([t.r, t.g, t.b], n * 3); }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) if (keep(i, j)) { const a = j * cols + i, b = a + cols; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  softenPaint(g.attributes.color);
  return g;
}
const SHADE = c("#347b68"), SUN = c("#cbdf70");
/** Sand where the ground comes down to the sea, wet at the water's edge. */
const beach = (out: THREE.Color, h: number, shore: number) => out.lerp(SAND, 1 - k01(Math.min(shore, h * 3 + shore * 0.4), 5, 10)).lerp(WET, 1 - k01(h, SEA - 0.1, SEA + 0.9));
/** The low land: flat round the square, sand where it goes under the sea, and the high hill behind the square, grass all the way up. */
export function lowNet() {
  const step = 2.5, x0 = -190, z0 = -140, cols = 153, rows = 101, X = (i: number) => x0 + i * step, Z = (j: number) => z0 + j * step, y = (i: number, j: number) => lowland(X(i), Z(j));
  // Only shade the few vertices within each crown, even beyond the moving shadow map.
  const shade = new Float32Array(cols * rows);
  for (const [a, b, size] of [...TREES, ...PINES]) {
    const i0 = Math.round((a - x0) / step), j0 = Math.round((b - z0) / step);
    for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) {
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      const d2 = ((X(i) - a) ** 2 + (Z(j) - b) ** 2) / (size * size);
      shade[j * cols + i] = Math.max(shade[j * cols + i], 0.89 * (1 - k01(d2, 0, 9)));
    }
  }
  return net(cols, rows, (i, j) => [X(i), y(i, j), Z(j)], (x, h, z, out) => {
    const k = hillAt(x, z), top = k01(k, 0.6, 1); // 등마루에 가까울수록 위의 들과 같은 빛이 된다
    // Streaks of warm grass follow the hillside and fade into the meadow at its brow.
    const patch = Math.sin(x * 0.12 + z * 0.09) * Math.cos(z * 0.21 + 1.2 * Math.sin(x * 0.15));
    out.copy(GRASS).lerp(DEEP, 0.25 + (1 - top) * (k01(h, 1, 12) * 0.32 - patch * 0.24))
      .lerp(SUN, Math.max(0, patch) * (1 - top) * 0.45)
      .lerp(SHADE, 0.6 * k01(slopeAt(x, z), 0.8, 1.3));
    out.lerp(SHADE, shade[(z - z0) / step * cols + (x - x0) / step]);
    beach(out, h, Math.max(inland(x, z), k > 0.02 ? h * 3 : 0));
  }, (i, j) => Z(j) > browZ(X(i)) - 12 && [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => y(i + a, j + b) > -4.1));
}
/** The heights behind the hill's brow: grass by the brow, then fields of wheat and meadow on both sides of the path, and grass down to the sea at the sides. */
export function highNet() {
  const ds = [0, 3, 6, 9, 13, 17, 22]; while (ds[ds.length - 1] < TOP_DEEP) ds.push(ds[ds.length - 1] + 5);
  const roots = [
    ...WOODS.map(([x, z, s]) => ({ x, z, radius: s * 3.9 })),
    ...TALL.map(([x, z, s, side]) => ({ x: x + side * 1.5, z, radius: s * 3.4 })),
  ];
  const cols = 201; // 이보다 성기면 등마루를 따라 난 길의 오목한 데를 풀이 덮는다
  return net(cols, ds.length, (i, j) => { const d = ds[ds.length - 1 - j], x = (i / (cols - 1) * 2 - 1) * topHalf(d), z = browZ(x) - d; return [x, heightAt(x, z - 1e-4), z]; }, (x, h, z, out) => {
    const d = browZ(x) - z, u = x * 0.94 + z * 0.34, v = z * 0.94 - x * 0.34, side = topHalf(d) - Math.abs(x); out.copy(GRASS).lerp(DEEP, 0.25);
    out.lerp(FIELDS[Math.floor(hash(Math.floor(u / 27), Math.floor(v / 21)) * FIELDS.length)], k01(d, 20, 34) * (1 - k01(d, 205, 220)) * k01(side, 58, 74) * k01(offEdge(x, z), 1.5, 5));
    // The near shadow map follows Alice. Keep tree roots anchored from
    // the lookout as well, especially on distant sunlit fields.
    let cover = 0;
    if (d < 85 || Math.abs(x) < 40) for (const root of roots) {
      if (Math.abs(x - root.x) > root.radius || Math.abs(z - root.z) > root.radius) continue;
      const d2 = (x - root.x) ** 2 + (z - root.z) ** 2;
      cover = Math.max(cover, 1 - d2 / root.radius ** 2);
    }
    out.lerp(SHADE, cover * 0.78);
    beach(out, h, h * 3);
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
