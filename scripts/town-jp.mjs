// Packs the bought village models J-Town's East-Asian look is built from into one file: public/live/town/jp.bin.
//
// The models are paid assets by Midnight Misfit Studio (itch.io): "Cozy Village — Japanese", "Japanese Village 2" and "Cozy Nature"; the
// and the café's tables, chairs, stall and cups from "Cozy Study", "Cozy Village — Village", "Cozy Christmas Cabin" and the winter-edition "Cozy Interior" props.
// (For a day it also carried a rabbit and a cat for the guide and the agents; jay liked the free ones better, so they went back: 2026-12-23.)
// Their licence lets us build them into this site, but not hand out the files: so jp.bin is NOT in git (see .gitignore), it is uploaded
// with each deploy (see .gcloudignore), and it is written in J-Town's own format below instead of a model format.
// Without jp.bin the town still runs; the pieces that come from it are simply left out.
//
// How to run it: unzip these eight packs into one folder:
//   CozyVillage-Japanese-GLB, JapaneseVillage2-GLB, CozyNature-Nature-GLB, CozyStudy-Desk-GLB, CozyStudy-Furniture-GLB,
//   CozyVillage-Village-GLB, CozyChristmasCabin-GLB, cozy-interior-winter-edition-christmas-props-glb
// then
//   node scripts/town-jp.mjs <that folder> public/live/town/jp.bin
// It needs nothing but Node: the models are plain glTF binaries, colours without pictures.
//
// The format: "JTW1", the length of a JSON index, the index, then the shapes. Each shape keeps one colour; its corners are stored as 16-bit
// steps across the piece's box and its normals as bytes. Some colours become paint "slots" (app/live/town/pieces.ts), so a house can take
// another roof or wall colour: then the stored colour's brightness against the slot's own colour is kept as `shade`.
import fs from "node:fs";
import path from "node:path";

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error("node scripts/town-jp.mjs <folder with the unzipped GLB packs> <out: public/live/town/jp.bin>"); process.exit(1); }

/* ── what goes in: J-Town's name for each piece, and the model it comes from ── */

const PIECES = {
  // houses
  machiya: "Jpn_Building_Machiya", shop: "Jpn_Building_Shop", kura: "Jpn_Building_Kura", minka: "Jpn_Building_Minka", teahouse: "Jpn_Building_TeaHouse",
  watchtower: "Jpn_Building_Watchtower", housegate: "Jpn_Building_Gate", shrine: "Jpn_Building_ShrineHall", shed: "Jpn_Building_Shed",
  belltemple: "Jv2_01_BellTemple", servery: "Jv2_02_ServingTeahouse", torii: "Jpn_Shrine_ToriiVermilion", torii2: "Jv2_04_SplitPillarTorii",
  // the street
  lanternpole: "Jpn_Street_LanternPole", lantern: "Jpn_Street_LanternHanging", floorlamp: "Jpn_Street_FloorLamp", stonelantern: "Jpn_Shrine_StoneLanternTall",
  stonelamp: "Jpn_Shrine_StoneLanternLow", foodstall: "Jpn_Street_FoodStall", vegstall: "Jpn_Street_VegetableStall", ramen: "Jv2_05_RamenYatai",
  taiyaki: "Jv2_06_TaiyakiCounter", charms: "Jv2_07_CharmKiosk", lanterns: "Jv2_08_FestivalLanternString", drum: "Jv2_14_FestivalDrum", well: "Jpn_Street_Well",
  rainbarrel: "Jpn_Street_RainBarrel", sake: "Jpn_Street_SakeBarrelStack", sakebarrel: "Jpn_Street_SakeBarrel", notice: "Jpn_Street_NoticeBoard",
  signpost: "Jpn_Street_SignboardPost", handcart: "Jpn_Street_Handcart", bales: "Jpn_Street_RiceBaleStack", parasol: "Jpn_Garden_Parasol",
  redbench: "Jpn_Garden_BenchRedCloth", basin: "Jpn_Garden_WaterBasin", pottedpine: "Jpn_Garden_PottedPine", rocks: "Jpn_Garden_RockGroup",
  carp: "Jpn_Farm_CarpStreamerPole", umbrella: "Jpn_Farm_UmbrellaOpen", slatbench: "Jv2_26_CurvedSlatBench", screen: "Jv2_22_WovenBambooScreen",
  // walls and fences
  bamboofence: "Jpn_Fence_BambooStraight", bamboogate: "Jpn_Fence_BambooGate", earthwall: "Jpn_Fence_EarthWallStraight", earthend: "Jpn_Fence_EarthWallEnd",
  plankfence: "Jpn_Fence_PlankStraight", stonewall: "Jpn_Fence_StoneWall", steps: "Jpn_Shrine_StoneSteps",
  // trees and plants
  cherry: "Jpn_Plant_CherryLarge", cherrysmall: "Jpn_Plant_CherrySmall", gardenpine: "Jpn_Plant_GardenPine", bamboo: "Jpn_Plant_BambooTall",
  bamboosmall: "Jpn_Plant_BambooSmall", maplered: "Jpn_Plant_MapleRed", weeping: "Jv2_16_WeepingCherry", oak: "Nat_01_OakRound", oakwide: "Nat_02_OakWide",
  maple: "Nat_04_Maple", pine: "Nat_06_Pine", spruce: "Nat_07_Spruce", blossom: "Nat_10_CherryBlossom", bush: "Nat_13_BushRound", bushlarge: "Nat_14_BushLarge",
  bushbloom: "Nat_16_BushBlossom", fern: "Nat_17_FernLarge", tallgrass: "Nat_37_TallGrass", rocklarge: "Nat_22_RockLarge", rocktall: "Nat_24_RockTall",
  // the open-air café on the square's lawn (jay, 2026-12-23): "Cozy Study", "Cozy Village — Village", "Cozy Christmas Cabin" and the
  // winter-edition "Cozy Interior" props (the cream cup)
  cafetable: "Furn_18_SideTableRound", cafechair: "Furn_04_ChairWood", stall: "Vil_10_MarketStallB", mug: "Cabin_16_CocoaMug", teacup: "Desk_05_TeaCup",
  creamcup: "Nook_26_MintCreamCup", cookies: "Cabin_15_CookiePlate",
};

// Colours a house may change, and the colour each slot is measured against. Everything else keeps its colour ("jp").
const SLOT = [[/^Roof_Kawara/, "roof", "Roof_Kawara"], [/^Plaster_/, "wall", "Plaster_White"], [/^(Roof_Thatch|Thatch_Aged)$/, "thatch", "Roof_Thatch"],
  [/^Leaf_(Green|Light|Dark|Olive)$/, "jleaf", "Leaf_Green"], [/^Paper_/, "shoji", null], [/^Light_Warm$/, "glow", null], [/^Glass_Tint$/, "glass", null]];
// The tea house's roof is bark, so it gets its own rule: the first colour is the one the others are measured against.
const ROOF_OF = { teahouse: ["Bark_Brown", "Cozy_Cocoa"] };
// slot colours, for a model that doesn't have the slot's own colour
const REF = { Roof_Kawara: [63 / 255, 66 / 255, 68 / 255], Plaster_White: [222 / 255, 216 / 255, 200 / 255], Roof_Thatch: [149 / 255, 96 / 255, 26 / 255], Leaf_Green: [29 / 255, 70 / 255, 23 / 255] };
export const MASK = [0x4a, 0x54, 0x77, 0x6e]; // the shapes are xor-ed with these four bytes

/* ── reading a .glb ── */

const find = (dir, name, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) find(p, name, out); else if (e.name === `${name}.glb`) out.push(p); } return out; };
function readGlb(file) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(20 + jl + 8);
  if (j.extensionsUsed?.length) throw new Error(`${file}: extensions ${j.extensionsUsed} are not read here`);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    if (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error(`${file}: interleaved data is not read here`);
    const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT));
  };
  const parts = [];
  const walk = (ni, parent) => {
    const node = j.nodes[ni], m = mul(parent, local(node));
    if (node.mesh !== undefined) for (const p of j.meshes[node.mesh].primitives) {
      if ((p.mode ?? 4) !== 4) continue;
      const mat = j.materials[p.material], c = mat.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
      if (mat.pbrMetallicRoughness?.baseColorTexture) throw new Error(`${file}: ${mat.name} has a picture`);
      const pos = acc(p.attributes.POSITION), nor = acc(p.attributes.NORMAL), idx = p.indices !== undefined ? acc(p.indices) : Uint32Array.from(pos.length / 3, (_, i) => i);
      parts.push({ mat: mat.name, rgb: c.slice(0, 3), pos: xform(pos, m, 1), nor: xform(nor, m, 0), idx });
    }
    for (const c of node.children ?? []) walk(c, m);
  };
  for (const n of j.scenes[j.scene ?? 0].nodes) walk(n, ID);
  return parts;
}
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function local({ matrix, translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1] }) {
  if (matrix) return matrix;
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
}
const mul = (a, b) => Array.from({ length: 16 }, (_, k) => { const c = Math.floor(k / 4), r = k % 4; let s = 0; for (let i = 0; i < 4; i++) s += a[i * 4 + r] * b[c * 4 + i]; return s; });
function xform(v, m, w) {
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    const [x, y, z] = [v[i], v[i + 1], v[i + 2]];
    for (let r = 0; r < 3; r++) out[i + r] = m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w;
    if (!w) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; for (let r = 0; r < 3; r++) out[i + r] /= l; }
  }
  return out;
}

/* ── writing jp.bin ── */

const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const index = {}, chunks = [];
let at = 0;
const push = (typed) => { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); const o = at; at += b.length + pad; return o; };
for (const [name, model] of Object.entries(PIECES)) {
  const files = find(from, model);
  if (files.length !== 1) throw new Error(`${model}: found ${files.length} files`);
  const parts = readGlb(files[0]), ref = new Map(parts.map((p) => [p.mat, p.rgb]));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { pos } of parts) for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const step = hi.map((h, k) => (h - lo[k]) / 65535 || 1);
  // shapes of the same colour are joined
  const byMat = new Map();
  for (const p of parts) { const l = byMat.get(p.mat) ?? []; if (!l.length) byMat.set(p.mat, l); l.push(p); }
  index[name] = { lo, hi, parts: [] };
  for (const [mat, list] of byMat) {
    const rule = ROOF_OF[name]?.includes(mat) ? [null, "roof", ROOF_OF[name][0]] : SLOT.find(([re]) => re.test(mat)), slot = rule ? rule[1] : "jp", base = list[0].rgb;
    const refRgb = rule?.[2] ? ref.get(rule[2]) ?? REF[rule[2]] ?? base : base, shade = Math.round((lum(base) / lum(refRgb)) * 1000) / 1000;
    const v = list.reduce((a, p) => a + p.pos.length / 3, 0), n = list.reduce((a, p) => a + p.idx.length, 0);
    const q = new Uint16Array(v * 3), nb = new Int8Array(v * 3), ix = v > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    let o = 0, k = 0;
    for (const p of list) {
      for (let i = 0; i < p.pos.length; i++) { q[o * 3 + i] = Math.round((p.pos[i] - lo[i % 3]) / step[i % 3]); nb[o * 3 + i] = Math.round(p.nor[i] * 127); }
      for (let i = 0; i < p.idx.length; i++) ix[k + i] = p.idx[i] + o;
      o += p.pos.length / 3; k += p.idx.length;
    }
    index[name].parts.push({ slot, rgb: base.map((c) => Math.round(c * 1000) / 1000), shade, v, n, wide: ix instanceof Uint32Array, pos: push(q), nor: push(nb), idx: push(ix) });
  }
}

const body = Buffer.concat(chunks);
for (let i = 0; i < body.length; i++) body[i] ^= MASK[i % 4];
const json = Buffer.from(JSON.stringify(index)), jpad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20), head = Buffer.alloc(8);
head.write("JTW1", 0); head.writeUInt32LE(json.length + jpad.length, 4);
fs.writeFileSync(to, Buffer.concat([head, json, jpad, body]));
console.log(`${to}: ${Object.keys(index).length} pieces, ${(fs.statSync(to).size / 1e6).toFixed(2)} MB`);
