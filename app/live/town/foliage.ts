import * as THREE from "three";
import { softenPaint, type V3 } from "./art";

export const SPECIES = ["oak", "linden", "maple", "cherry", "spruce", "fir", "poplar"] as const;
export type Species = typeof SPECIES[number];

// Shade in the forks, local colour, sunlit tips. Different silhouettes help
// distinguish the woods on the lift ride even after the colours fade at dusk.
const PALETTE: Record<Species, string[]> = {
  oak: ["#164e4a", "#3d9e5a", "#bbed63"],
  linden: ["#366445", "#8ace54", "#f4fb85"],
  maple: ["#125858", "#34ac75", "#a3eb98"],
  cherry: ["#9f305a", "#ff82ac", "#fff3eb"],
  poplar: ["#285343", "#70b548", "#e8f77e"],
  spruce: ["#134352", "#217664", "#81d997"],
  fir: ["#174749", "#42944f", "#c9f278"],
};

// One atlas and one material for the entire forest, including bark and
// the cut-out edges of individual sprays. See treePaint in canopy.ts.
export const TILE = { leaves: 0, flowers: 1, needles: 2, wood: 3, crown: 4, blossom: 5 };
const tau = Math.PI * 2, up = new THREE.Vector3(0, 1, 0);
const offset = (a: number, r: number, y: number) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);

// The cameras at the DeFi and exchange doors look directly across two
// flower beds. Tuck only a foreground cherry under the frame as it crosses
// the camera arm. This is reversible and works with reduced motion too.
export function bedScale(camera: THREE.Camera, x: number, z: number) {
  const dx = x - camera.position.x, dz = z - camera.position.z;
  const yaw = camera.rotation.y;
  const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  const depth = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const smooth = THREE.MathUtils.smoothstep;
  return 0.12 + 0.88 * Math.max(smooth(side, 2, 5.8), smooth(-depth, 0, 3), smooth(depth, 7, 12.2), smooth(camera.position.y, 10, 17));
}

export function treeGeometry(species: Species, distant = false) {
  let seed = 83721 + 569 * SPECIES.indexOf(species);
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pos: number[] = [], col: number[] = [], uv: number[] = [], normal: number[] = [], index: number[] = [];
  const blossom = species === "cherry", conifer = species === "spruce" || species === "fir";
  const [shade, mid, light] = PALETTE[species].map(c => new THREE.Color(c));
  const bark = new THREE.Color(blossom ? "#602f47" : "#5b3432"), grain = new THREE.Color("#d7945c");
  const tone = (t: number) => t < 0.5 ? shade.clone().lerp(mid, Math.max(0, 2 * t)) : mid.clone().lerp(light, Math.min(1, 2 * t - 1));

  function vertex(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, tile: number, u: number, v: number) {
    p.toArray(pos, pos.length);
    n.normalize().toArray(normal, normal.length);
    c.toArray(col, col.length);
    // Inset the samples to keep the mip levels of adjacent paintings separate.
    uv.push((tile % 3 + 0.035 + 0.93 * u) / 3, (1 - Math.floor(tile / 3) + 0.035 + 0.93 * v) / 2);
    return pos.length / 3 - 1;
  }
  function strip(start: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = start + i, b = a + n + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  // Parallel transport a section around each bend. The fluted root collar
  // continues up into the trunk and short secondary limbs grow from the forks.
  function wood(path: THREE.Vector3[], radius: number[], sides = 6) {
    let axis = new THREE.Vector3(1, 0, 0);
    const flutes = Array.from({ length: sides }, () => 0.86 + random() * 0.26);
    path.forEach((p, i) => {
      const dir = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      if (i === 0 && Math.abs(dir.x) > 0.9) axis.set(0, 0, 1);
      const outward = axis.clone().cross(dir).normalize();
      axis = dir.clone().cross(outward).normalize();
      const start = pos.length / 3;
      for (let j = 0; j <= sides; j++) {
        const a = tau * j / sides + 0.08 * i;
        const n = axis.clone().multiplyScalar(Math.sin(a)).addScaledVector(outward, Math.cos(a));
        const r = flutes[j % sides], t = 0.15 + 0.32 * (i / path.length) + (r - 1) * 1.5;
        vertex(p.clone().addScaledVector(n, radius[i] * r), n, bark.clone().lerp(grain, t), TILE.wood, j / sides, i / (path.length - 1));
      }
      if (i) strip(start - sides - 1, sides);
    });
  }

  // A folded spray grows out of a branch. Its normals follow the larger
  // crown so a mass of overlapping leaves lights as a single rounded form.
  function spray(base: THREE.Vector3, angle: number, reach: number, rise: number, width: number, t: number) {
    const tile = conifer ? TILE.needles : blossom ? TILE.flowers : TILE.leaves;
    const start = pos.length / 3;
    const roll = (random() - 0.5) * 0.68;
    for (let j = -1; j <= 1; j++) {
      const p = base.clone().add(offset(angle + Math.PI / 2, j * width, j * roll * width));
      const n = offset(angle + j * 0.55, 0.75, conifer ? 0.8 : 0.52);
      vertex(p.clone().add(offset(angle, -0.1 * reach, -0.1 * rise)), n, tone(t - 0.26), tile, 0.5 + j * 0.5, 0);
      p.add(offset(angle, reach, rise - Math.abs(j) * width * 0.24));
      vertex(p, n.clone().lerp(up, 0.2), tone(t + 0.18), tile, 0.5 + j * 0.5, 1);
    }
    for (const k of [start, start + 2]) index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }

  // A shaded volume under each bough prevents see-through gaps at distance.
  // The outer layer has real depth and the sprays overhang its silhouette.
  function bouquet(center: THREE.Vector3, radius: number, h: number, t: number) {
    const turn = random() * tau, n = distant ? 5 : 9;
    const tile = blossom ? TILE.blossom : TILE.crown;
    const start = pos.length / 3;
    for (const [row, reach] of [0.55, 0.93, 0.69].entries()) {
      for (let j = 0; j <= n; j++) {
        const a = turn + tau * j / n + 0.18 * row;
        const d = reach * radius * (1 + Math.sin(a * 3 + turn) * 0.09);
        const y = (row - 1) * 0.59 + Math.cos(a * 4) * 0.13;
        const p = center.clone().add(offset(a, d, y * h));
        vertex(p, offset(a, 0.8, y + 0.22), tone(t + y * 0.42 - 0.12), tile, j / n, 0.19 + row * 0.31);
      }
      if (row) strip(start + (row - 1) * (n + 1), n);
    }
    const top = vertex(center.clone().add(offset(turn, 0.1 * radius, h * 0.95)), up, tone(t + 0.17), tile, 0.5, 1);
    const low = vertex(center.clone().sub(offset(turn, 0, h * 0.82)), new THREE.Vector3(0, -1, 0), shade, tile, 0.5, 0);
    for (let j = 0; j < n; j++) {
      const bottom = start + j, crown = bottom + 2 * (n + 1);
      index.push(bottom, low, bottom + 1, crown, crown + 1, top);
    }
    for (let i = 0; i < (distant ? 4 : 17); i++) {
      const a = turn + i * 2.4, band = distant ? 0.08 : i < 9 ? -0.35 : i < 15 ? 0.14 : 0.48;
      const base = center.clone().add(offset(a, radius * (0.68 - Math.abs(band) * 0.55), h * (band - 0.18)));
      spray(base, a, radius * (0.65 - band * 0.4), (0.74 + random() * 0.31) * h,
        radius * (0.45 + random() * 0.28), t + band * 0.35 + random() * 0.11);
    }
  }

  function crown() {
    const compact = species === "linden", height = compact ? 6.35 : blossom ? 4.86 : 5.62;
    const trunk = [[0, -0.48, 0], [0, 0.15, 0], [0.12, 0.92, 0.06], [-0.14, 1.74, 0.1], [-0.24, 2.41, 0], [0.08, 3.24, -0.13], [0.24, height, 0]] as V3[];
    const path = trunk.map(p => new THREE.Vector3(...p));
    wood(path, [0.42, 0.34, 0.24, 0.215, 0.18, 0.14, 0.045], distant ? 5 : 10);
    for (let i = 0; i < 7; i++) {
      const a = 2.4 * i, fork = path[3 + Math.floor(i / 3)];
      const length = (compact ? 0.89 : species === "maple" ? 1.43 : 1.24) + 0.17 * Math.cos(i * 4);
      const knot = fork.clone().add(offset(a + 0.35, 0.63 * length, 0.52));
      const end = offset(a, length, height * (0.55 + i * 0.064) + random() * 0.24);
      const elbow = knot.clone().lerp(end, 0.61).add(offset(a - 1.25, 0.22, -0.05));
      if (distant) wood([fork, end], [0.15, 0.08], 3);
      else wood([fork, knot, elbow, end], [0.16, 0.118, 0.074, 0.025]);
      bouquet(end, 0.84 + random() * 0.13, compact ? 1.21 : blossom ? 0.72 : 0.92, 0.43 + 0.04 * i);
      if (distant || i >= 5) continue;
      const twig = offset(a + 0.64, length + 0.3, end.y - 0.36);
      wood([knot, twig.clone().lerp(knot, 0.35).add(offset(a, 0, -0.19)), twig], [0.09, 0.052, 0.013], 4);
      bouquet(twig, 0.57, 0.5, 0.43 + i * 0.036);
    }
    bouquet(path[path.length - 1], compact ? 1.04 : 1.32, blossom ? 0.83 : 1.08, 0.74);
  }

  // Whorls of flat, outward curving boughs and separate forks of sunlit
  // needles. Fir branches sweep upwards. Spruce boughs trail at the ends.
  function spire() {
    const fir = species === "fir", h = fir ? 6.65 : 7.32;
    wood([new THREE.Vector3(0, -0.45, 0), new THREE.Vector3(0, 0.28, 0),
      new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, h, 0)], [0.38, 0.24, 0.2, 0.05], 9);
    for (let level = 0; level < 8; level++) {
      const fraction = level / 8, n = (distant ? 7 : 9) - Math.floor(level / 2);
      const y = 1.78 + fraction * (h - 2.04);
      for (let i = 0; i < n; i++) {
        const a = level * 2.4 + tau * i / n, t = 0.42 + fraction * 0.36 + random() * 0.11;
        const r = (fir ? 2.11 : 1.69) * (1 - fraction * 0.8) * (0.85 + 0.18 * random());
        const fork = offset(a, 0, y + random() * 0.23), tip = fork.clone().add(offset(a, r, -r * (fir ? 0.24 : 0.42)));
        const base = vertex(fork.clone().addScaledVector(up, 0.77), offset(a, 1, 0.37), tone(t - 0.1), TILE.crown, 0.5, 0.95);
        for (let j = -1; j <= 1; j++) {
          const direction = a + j * 0.44;
          const p = tip.clone().add(offset(a + Math.PI / 2, j * r * 0.46, -Math.abs(j) * 0.18));
          vertex(p, offset(direction, 0.6, 0.72), tone(t), TILE.crown, 0.5 + 0.5 * j, 0.09);
        }
        index.push(base, base + 1, base + 2, base, base + 2, base + 3);
        spray(fork.clone().addScaledVector(up, 0.12), a, r * 1.29, (fir ? 0.15 : -0.26) * r, 0.66 * r, t);
        if (distant) continue;
        for (const k of [-1, 1]) {
          spray(fork.clone().lerp(tip, 0.41), a + 0.54 * k, 0.78 * r, 0.47 - 0.16 * r, r * 0.45, t + 0.08);
        }
      }
    }
    for (let i = 0; i < 5; i++) spray(offset(0, 0, h - 0.9), i * 2.4, 0.28, 1.09, 0.43, 0.79);
  }

  // Distinct, narrow Lombardy poplars line the route into Santiago. The
  // ascending boughs overlap the central stem and taper towards a single tip.
  function poplar() {
    wood([offset(0, 0, -0.38), offset(0, 0, 0.21), offset(2.4, 0.13, 2.26),
      offset(1.2, 0.1, 5.3), offset(0, 0, 8.59)], [0.34, 0.26, 0.18, 0.13, 0.09], 8);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 2.8 + i * 0.69, w = 0.53 + 0.19 * Math.sin(i * 0.57);
      const end = offset(a, w * 0.88, y);
      wood([offset(0, 0, y - 1.64), offset(a + 0.18, w * 0.7, y - 0.8), end], [0.085, 0.064, 0.016], 4);
      bouquet(end, w, 1.44, 0.42 + 0.038 * i);
    }
    bouquet(offset(0, 0, 8.94), 0.52, 1.07, 0.82);
  }

  if (!distant) for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    wood([offset(a, 0.1, 0.48), offset(a + 0.22, 0.38, 0.07), offset(a, 0.73, -0.17)], [0.13, 0.14, 0.03], 5);
  }
  if (species === "poplar") poplar();
  else if (conifer) spire();
  else crown();
  const g = new THREE.BufferGeometry();
  for (const [name, values, size] of [["position", pos, 3], ["normal", normal, 3], ["color", col, 3], ["uv", uv, 2]] as const) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  softenPaint(g.attributes.color);
  g.setIndex(index);
  return g;
}
