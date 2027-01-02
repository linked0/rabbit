import type { V3 } from "./art";
import type { Put } from "./pieces";
import { frame, frontOf, type Place } from "./places";

// The roofs of the glass shops. Everything here shares the same two batches
// (paint and glass) as the walls, including all the brasswork and clock hands.
const CREAM = "#fff1ce", HONEY = "#ffd58c", BRONZE = "#d79963", INK = "#526489";
const AZURE = "#74bfe4", MINT = "#9ddf87", PERIWINKLE = "#829fd8", LILAC = "#a38adc";
const SIDES = [-1, 1];
const part = (p: string, at: V3, s: V3, flat: string, r?: number | V3): Put => ({ p, at, s, tint: { flat }, r });
const block = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, r?: number | V3) =>
  part("@box", [x, y, z], [w, h, d], c, r);
const bead = (x: number, y: number, z: number, r: number, c = HONEY) => part("@finial", [x, y, z], [r, r, r], c);
const band = (x: number, y: number, z: number, r: number, h: number, c: string) => part("@band", [x, y, z], [r, h, r], c);
const disc = (x: number, y: number, z: number, r: number, d: number, c: string) => part("@drum", [x, y, z], [r, d, r], c, [Math.PI / 2, 0, 0]);
const brace = (x: number, y: number, x1: number, y1: number, z: number, w: number, c: string) =>
  block((x + x1) / 2, (y + y1) / 2, z, Math.hypot(x1 - x, y1 - y) + w * 0.5, w, w, c, [0, 0, Math.atan2(y1 - y, x1 - x)]);

/** A clear barrel vault, with individual rafters, standing seams and a radial fanlight. */
function vault(o: Put[], p: Place, x: number, w: number, rise: number, edge: string, glass: string) {
  const { D } = frame(p), { h, out } = frontOf(p);
  const back = -D / 2 - 0.28, front = x ? D / 2 + 0.58 : out - 0.43;
  const mid = (front + back) / 2, span = front - back, radius = w / 2;
  o.push({ ...part("@vault", [x, h, mid], [w, rise, span], glass), as: { flat: "pane" } });
  const bays = Math.ceil(span / 2.6);
  for (let i = 0; i <= bays; i++) {
    const thickness = i === 0 || i === bays ? 1 : 0.55;
    o.push(part("@arch", [x, h, back + i * span / bays], [radius, rise, radius * thickness], edge));
  }
  const bars = Math.max(4, Math.round(w * 0.42) * 2);
  for (let i = 0; i <= bars; i++) {
    const a = i * Math.PI / bars, px = x + radius * Math.cos(a), y = h + rise * Math.sin(a);
    o.push(block(px, y, mid, 0.105, 0.105, span + 0.1, edge));
    if (i && i !== bars) o.push(brace(x, h, px, y, front, 0.088, edge));
  }
  o.push(part("@rib", [x, h, front + 0.02], [radius, rise, 3.6], edge),
    part("@arch", [x, h, front + 0.16], [radius, rise, 1.8], HONEY),
    block(x, h + 0.16, front, w + 0.25, 0.26, 0.4, edge),
    block(x, h + 0.28, front + 0.1, w + 0.25, 0.07, 0.45, HONEY));
}

/** Tall narrow windows between the ribs of a lantern. */
function windows(o: Put[], x: number, y: number, z: number, r: number, h: number, edging: string, n = 8) {
  o.push(band(x, y + h / 2, z, r * 0.96, h, INK));
  for (let j = 0; j < n; j++) {
    const a = j * Math.PI * 2 / n, dx = Math.sin(a), dz = Math.cos(a);
    const pane = r * Math.tan(Math.PI / n);
    o.push(block(x + dx * r, y + h / 2, z + dz * r, pane * 1.98, h, 0.12, edging, a),
      block(x + dx * (r + 0.069), y + h * 0.46, z + dz * (r + 0.069), pane * 1.18, h * 0.66, 0.068, INK, a),
      part("@finial", [x + dx * (r + 0.072), y + 0.77 * h, z + dz * (r + 0.072)], [pane * 0.59, h * 0.16, 0.052], INK, a),
      block(x + dx * (r + 0.11), y + h * 0.46, z + dz * (r + 0.11), pane * 0.14, h * 0.66, 0.04, HONEY, a));
  }
}

/** The market clock is set into a square tower rising behind the glass pediment. */
function market(o: Put[], p: Place, glass: string) {
  const { W, D } = frame(p), { h, out } = frontOf(p);
  for (const k of SIDES) vault(o, p, k * (W + 9.2) / 4, (W - 9.2) / 2, 2.45, LILAC, glass);
  const z = D / 2 - 2.68, cy = h + 6.93;
  o.push(block(0, h + 4.9, z, 5.28, 8.68, 5.2, CREAM));
  for (const k of SIDES) for (const side of SIDES) {
    const x = k * 2.52, corner = z + side * 2.46;
    o.push(block(x, h + 5.15, corner, 0.49, 8.48, 0.56, LILAC),
      block(x, h + 5.2, corner + side * 0.31, 0.13, 8.54, 0.09, HONEY));
  }
  for (const [dy, width, thickness, color] of [
    [4.32, 5.8, 0.4, LILAC], [4.52, 5.96, 0.16, HONEY], [9.27, 5.65, 0.28, BRONZE],
    [9.55, 6.05, 0.34, CREAM], [9.82, 6.32, 0.23, HONEY], [10.02, 6.5, 0.18, INK],
  ] as const) o.push(block(0, h + dy, z, width, thickness, width, color));
  // Four enamel faces, including the one looking back up the hill at the lift.
  for (let j = 0; j < 4; j++) {
    const angle = j * Math.PI / 2, sin = Math.sin(angle), cos = Math.cos(angle);
    const dial: Put[] = [block(0, cy, 0, 4.62, 4.75, 0.18, LILAC),
      disc(0, cy, 0.15, 2.29, 0.25, BRONZE), disc(0, cy, 0.32, 2.21, 0.13, HONEY),
      disc(0, cy, 0.41, 2.02, 0.09, INK), disc(0, cy, 0.48, 1.54, 0.06, HONEY), disc(0, cy, 0.53, 1.41, 0.05, CREAM)];
    for (let hour = 0; hour < 12; hour++) {
      const a = hour * Math.PI / 6;
      dial.push(block(1.79 * Math.sin(a), cy + 1.79 * Math.cos(a), 0.49, hour % 3 ? 0.1 : 0.22, 0.33, 0.07, CREAM, [0, 0, -a]));
    }
    dial.push(brace(0, cy, -0.85, cy + 0.56, 0.61, 0.18, INK), brace(0, cy, 1.06, cy + 0.74, 0.66, 0.14, INK),
      disc(0, cy, 0.75, 0.24, 0.13, BRONZE), disc(0, cy, 0.84, 0.13, 0.1, HONEY));
    for (const piece of dial) {
      const [x, y, depth] = piece.at!, d = 2.66 + depth;
      piece.at = [x * cos + d * sin, y, z - x * sin + d * cos];
      // A drum's local axis is y, so rotate it directly into ±x on the flanks.
      if (piece.p === "@drum") piece.r = j % 2 ? [0, 0, -angle] : [Math.PI / 2, 0, 0];
      else piece.r = [0, angle, Array.isArray(piece.r) ? piece.r[2] : 0];
      o.push(piece);
    }
  }
  o.push(part("@steeple", [0, h + 10.1, z], [3.22, 3.88, 3.22], PERIWINKLE),
    band(0, h + 13.36, z, 0.93, 0.26, HONEY));
  windows(o, 0, h + 13.46, z, 0.71, 1.25, CREAM);
  o.push(band(0, h + 14.78, z, 0.98, 0.21, HONEY), part("@copper", [0, h + 14.86, z], [0.96, 0.83, 0.96], LILAC),
    band(0, h + 16.06, z, 0.072, 1.3, HONEY), bead(0, h + 15.74, z, 0.23),
    part("@prism", [0, h + 16.38, z], [1.18, 2.15, 0.09], "#ec86a0", [0, 0, -Math.PI / 2]));
  // Cast stone cornice above the market awning.
  for (const k of SIDES) {
    const x = 4.6 * k;
    o.push(brace(x, h, 0, h + 5, out - 0.16, 0.46, LILAC),
      brace(x, h + 0.19, 0, h + 5.19, out - 0.072, 0.16, HONEY));
  }
}

/** The bridge shop wears a pair of tiled turrets linked by a hanging brass span. */
function bridge(o: Put[], p: Place, glass: string) {
  const { W, D } = frame(p), { h } = frontOf(p);
  const dx = W / 2 - 1.09, z = D / 2 - 0.5, rose = "#ff9293", blush = "#cd7881";
  vault(o, p, 0, W, 3.65, blush, glass);
  for (const k of SIDES) {
    const x = dx * k;
    o.push(band(x, h + 1.36, z, 1.17, 2.76, CREAM),
      band(x, h + 0.28, z, 1.35, 0.35, blush), band(x, h + 0.55, z, 1.31, 0.18, HONEY),
      band(x, h + 2.46, z, 1.35, 0.3, AZURE), band(x, h + 2.68, z, 1.44, 0.21, HONEY));
    windows(o, x, h + 2.75, z, 1.1, 1.83, CREAM);
    o.push(band(x, h + 4.64, z, 1.34, 0.28, blush), band(x, h + 4.87, z, 1.56, 0.21, HONEY),
      part("@spire", [x, h + 4.95, z], [1.56, 3.24, 1.56], rose), bead(x, h + 8.24, z, 0.25),
      disc(x, h + 1.51, z + 1.18, 0.62, 0.16, HONEY), disc(x, h + 1.51, z + 1.28, 0.48, 0.09, AZURE),
      block(x, h + 1.51, z + 1.35, 0.36, 0.36, 0.1, HONEY, [0, 0, Math.PI / 4]));
  }
  const point = (i: number) => 2.23 + 1.93 * (i / 7) ** 2;
  const step = dx / 7;
  for (let i = -7; i < 7; i++) {
    const x = i * step, y = point(i);
    o.push(brace(x, h + y, x + step, h + point(i + 1), z + 1.24, 0.16, HONEY),
      block(x, h + (y + 1.65) / 2, z + 1.24, 0.08, y - 1.65, 0.09, HONEY));
  }
  o.push(block(0, h + 1.68, z + 1.22, dx * 2, 0.16, 0.18, blush),
    block(dx, h + 2.91, z + 1.24, 0.08, 2.51, 0.09, HONEY));
}

/** The glasshouse lantern is crowned with a pair of leaves and a golden bud. */
function conservatory(o: Put[], p: Place, glass: string) {
  const { W } = frame(p), { h, out } = frontOf(p);
  const y = h + 5.38, leaf = "#8cce58", stem = "#5aa053";
  vault(o, p, 0, W, 5.5, stem, glass);
  o.push(band(0, y, 0, 2, 0.26, HONEY));
  windows(o, 0, y, 0, 1.65, 1.5, MINT, 12);
  o.push(band(0, y + 1.58, 0, 2.09, 0.24, HONEY), part("@copper", [0, y + 1.68, 0], [2, 1.5, 2], AZURE),
    band(0, y + 3.6, 0, 0.16, 1.56, stem), bead(0, y + 3.14, 0, 0.41), bead(0, y + 4.73, 0, 0.47));
  for (const k of SIDES) {
    const roll = -k * 0.91;
    o.push(part("@finial", [k * 1.13, y + 4.36, 0], [0.73, 1.53, 0.45], leaf, [0, 0, roll]),
      brace(0, y + 3.46, 2.03 * k, y + 5.07, 0.45, 0.11, stem));
    for (let j = 0; j < 3; j++) {
      const x = k * (W / 2 - 0.63 - 0.66 * j), dy = 5.5 * Math.sqrt(1 - (2 * x / W) ** 2);
      o.push({ p: "Prop_Vine1", at: [x, h + dy, out - 0.29], s: [0.58, 0.48, 0.48] },
        { p: "bushflower", at: [x, h + dy - 0.27, out - 0.42], s: 0.58 });
    }
  }
}

/** A ribbed sky-blue dome with a colonnaded drum above the two trading counters. */
function exchange(o: Put[], p: Place, glass: string) {
  const { W } = frame(p), { h } = frontOf(p);
  const y = h + 3.41, blue = "#639cc4";
  vault(o, p, 0, W, 3.5, blue, glass);
  o.push(band(0, y - 0.37, 0, 4.22, 1, CREAM), band(0, y, 0, 4.49, 0.25, HONEY));
  windows(o, 0, y + 0.06, 0, 3.98, 2.29, CREAM, 20);
  o.push(band(0, y + 2.39, 0, 4.47, 0.33, blue), band(0, y + 2.67, 0, 4.62, 0.24, HONEY),
    part("@copper", [0, y + 2.76, 0], [4.42, 4.58, 4.42], p.roof));
  for (let j = 0; j < 8; j++) o.push(part("@arch", [0, y + 2.76, 0], [4.46, 4.58, 3.1], j % 2 ? blue : HONEY, Math.PI * j / 8));
  o.push(band(0, y + 7.29, 0, 1.05, 0.28, HONEY), band(0, y + 7.89, 0, 0.68, 0.95, CREAM),
    part("@copper", [0, y + 8.36, 0], [0.93, 0.88, 0.93], blue), bead(0, y + 9.42, 0, 0.39));
}

/** The small merchants on the east side have stepped canal-house gables.
 * Keep the centre open, with stair-shaped verges in front of the glazing. */
function steps(o: Put[], p: Place) {
  const { W } = frame(p), { h, out } = frontOf(p), z = out - 0.19;
  const stone = p.key === "jbroker" ? PERIWINKLE : "#df9373";
  for (const k of SIDES) {
    for (let j = 0; j < 5; j++) {
      const w = W / 10, x = k * (W / 2 - (j + 0.5) * w), y = h + j * 0.8;
      o.push(block(x, y + 0.42, z, w + 0.02, 1.14, 0.42, stone),
        block(x, y + 1.01, z, w + 0.22, 0.18, 0.6, CREAM));
    }
  }
  const y = h + 4.48;
  o.push(block(0, y, z, 1.44, 1.68, 0.45, stone), block(0, y + 0.82, z, 1.74, 0.22, 0.72, CREAM),
    disc(0, y, z + 0.22, 0.59, 0.2, HONEY), disc(0, y, z + 0.35, 0.41, 0.08, stone),
    block(0, y, z + 0.42, 0.36, 0.36, 0.07, HONEY, [0, 0, Math.PI / 4]), bead(0, y + 1.24, z, 0.33));
}

/** Two glazed workshop bays meeting at a copper engine flue. */
function workshop(o: Put[], p: Place, glass: string) {
  const { W } = frame(p), { h, out } = frontOf(p);
  for (const k of SIDES) {
    vault(o, p, k * W / 4, W / 2, 3.34, BRONZE, glass);
    const x = k * 1.35, y = h + 5.42 + 0.78 * k;
    o.push(band(x, (y + h) / 2, 0, 0.81, y - h, PERIWINKLE),
      band(x, y - 1.21, 0, 0.83, 0.62, CREAM), band(x, y - 0.56, 0, 0.92, 0.29, HONEY),
      band(x, y - 0.13, 0, 1.02, 0.53, p.trim), band(x, y + 0.14, 0, 0.88, 0.06, INK));
  }
  const cy = h + 2.74, z = out - 0.35;
  for (let j = 0; j < 10; j++) {
    const a = j * Math.PI / 5;
    o.push(block(1.12 * Math.sin(a), cy + 1.12 * Math.cos(a), z, 0.48, 0.66, 0.32, HONEY, [0, 0, -a]));
  }
  o.push(disc(0, cy, z, 1.16, 0.43, HONEY), disc(0, cy, z + 0.24, 0.78, 0.11, PERIWINKLE),
    disc(0, cy, z + 0.34, 0.49, 0.13, p.trim));
}

/** Turrets bracketing a reinforced vault. */
function treasury(o: Put[], p: Place, glass: string) {
  const { W, D } = frame(p), { h } = frontOf(p);
  vault(o, p, 0, W, 3.9, INK, glass);
  for (const k of SIDES) {
    const x = k * (W / 2 - 0.73), z = D / 2 - 0.63;
    windows(o, x, h, z, 0.95, 3, CREAM);
    o.push(band(x, h + 3, z, 1.21, 0.32, PERIWINKLE), band(x, h + 3.22, z, 1.29, 0.18, HONEY),
      part("@spire", [x, h + 3.27, z], [1.31, 2.38, 1.31], PERIWINKLE), bead(x, h + 5.69, z, 0.25));
  }
}

/** Pink glass arcade, with a gilded carrot above the stall that sells it. */
function arcade(o: Put[], p: Place, glass: string) {
  const { W } = frame(p), { h } = frontOf(p);
  vault(o, p, 0, W, 3.6, "#db81a0", glass);
  const y = h + 3.56;
  o.push(band(0, y, 0, 1.48, 0.35, PERIWINKLE), band(0, y + 0.22, 0, 1.34, 0.18, HONEY),
    part("@cone", [0, y + 1.67, 0], [1.09, 2.85, 1.09], "#ffb460", [0, 0, Math.PI]),
    part("@copper", [0, y + 3.08, 0], [1.09, 0.43, 1.09], HONEY));
  for (const k of [-1, 0, 1]) o.push(part("@finial", [k * 0.54, y + 4.01, 0], [0.32, 0.97, 0.32], "#71b95b", [0, 0, -k * 0.56]));
}

/** Returns true if the roof is fully vaulted. The clock hall still needs
 *  the centre gable between the two vaulted wings. */
export function pavilion(o: Put[], p: Place, glass: string) {
  switch (p.key) {
    case "verex": market(o, p, glass); return false;
    case "wallet": bridge(o, p, glass); return true;
    case "defi": conservatory(o, p, glass); return true;
    case "exchange": exchange(o, p, glass); return true;
    case "agent": workshop(o, p, glass); return true;
    case "jcustody": treasury(o, p, glass); return true;
    case "store": arcade(o, p, glass); return true;
    case "jbacked":
    case "jbroker": steps(o, p); return false;
    default: return false;
  }
}
