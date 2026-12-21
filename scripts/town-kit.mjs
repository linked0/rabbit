// Packs the free models J-Town is built from into one file: public/live/town/kit.glb.
//
// Everything in it is CC0 (public domain):
//   village  Medieval Village MegaKit, by Quaternius        https://quaternius.com/packs/medievalvillagemegakit.html
//            (glTF copy: https://github.com/J-Ponzo/gltf-medieval-village-megakit)
//   nature   Stylized Nature MegaKit and others, by Quaternius   https://poly.pizza/u/Quaternius   (one .glb per model, ids below)
//   kaykit   KayKit packs, by Kay Lousberg                  https://github.com/KayKit-Game-Assets
//            (Halloween, Dungeon, City Builder, Furniture, Medieval Hexagon, Restaurant, each "-1.0")
//
// How to run it: download the above into one folder (nature models as src/<name>.glb), then, from any folder where
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// has been run:   node <rabbit>/scripts/town-kit.mjs <folder with the downloads> <rabbit>/public/live/town/kit.glb
//
// What it changes: the paint is split into a few kinds ("slots", app/live/town/pieces.ts gives each one a material). Walls, roof tiles, painted
// wood and leaves are turned pale, so the town can colour each house itself. The KayKit colours move from a picture into the corners of
// each shape. Tree trunks and a few props lose triangles. Pictures shrink to 256–1024 pixels.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const need = createRequire(path.join(process.cwd(), "x.js"));
const { Document, NodeIO } = need("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } = need("@gltf-transform/extensions");
const { weld, simplify, quantize, reorder, prune, dedup } = need("@gltf-transform/functions"), { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } = need("meshoptimizer"), sharp = need("sharp");
const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error("node town-kit.mjs <downloads> <out.glb>"); process.exit(1); }

/* ── what goes in ── */

const V = "gltf-medieval-village-megakit/glTF/";
const VILLAGE = `Wall_Plaster_Straight Wall_Plaster_Straight_Base Wall_Plaster_Straight_L Wall_Plaster_Straight_R Wall_Plaster_Door_Round Wall_Plaster_Door_Flat Wall_Plaster_Window_Wide_Round
  Wall_Plaster_Window_Wide_Flat Wall_Plaster_Window_Wide_Flat2 Wall_Plaster_Window_Thin_Round Wall_Plaster_WoodGrid Wall_UnevenBrick_Straight Wall_UnevenBrick_Door_Round Wall_UnevenBrick_Door_Flat
  Wall_UnevenBrick_Window_Wide_Round Wall_UnevenBrick_Window_Wide_Flat Wall_UnevenBrick_Window_Thin_Round Wall_Arch Corner_Exterior_Wood Corner_ExteriorWide_Wood
  Door_1_Round Door_1_Flat Door_8_Round DoorFrame_Round_WoodDark DoorFrame_Flat_WoodDark DoorFrame_Round_Brick Window_Wide_Round1 Window_Wide_Flat1 Window_Thin_Round1 Window_Thin_Flat1
  WindowShutters_Wide_Flat_Open WindowShutters_Wide_Round_Open WindowShutters_Thin_Round_Open Window_Roof_Wide Roof_RoundTiles_4x4 Roof_RoundTiles_4x6 Roof_RoundTiles_4x8 Roof_RoundTiles_6x6 Roof_RoundTiles_6x8
  Roof_RoundTiles_6x10 Roof_RoundTiles_6x12 Roof_RoundTiles_8x8 Roof_RoundTiles_8x10 Roof_RoundTiles_8x12 Roof_Front_Brick4 Roof_Front_Brick6 Roof_Front_Brick8 Roof_Tower_RoundTiles Roof_Dormer_RoundTile
  Roof_2x4_RoundTile Roof_Support2 Roof_Wooden_2x1 Prop_Chimney Prop_Chimney2 Prop_Crate Prop_Wagon Prop_Vine1 Prop_Vine2 Prop_Vine4 Prop_Vine5 Prop_Vine6 Prop_Vine9 Prop_WoodenFence_Single
  Prop_WoodenFence_Extension1 Prop_WoodenFence_Extension2 Prop_MetalFence_Ornament Prop_Support Prop_ExteriorBorder_Straight1 Balcony_Cross_Straight Balcony_Simple_Straight Overhang_Plaster_Short Overhang_Side_Plaster_Short_L
  Overhang_Side_Plaster_Short_R Floor_WoodDark Stairs_Exterior_Straight`.split(/\s+/);
// name: [poly.pizza id, how much of its triangles to keep]
const NATURE = {
  tree1: ["qZtx0AHhcy", 0.42], tree2: ["aVOxaHRPWe", 0.4], tree3: ["t9KbsfYdXz", 0.55], tree4: ["QVOop92WmG", 0.6], maple1: ["8oraKn9m0x", 0.34], maple2: ["9aWlx82xUf", 0.34], pine1: ["Zt62gceKXZ", 0.4], pine2: ["rfnxJv0Rqa", 0.4],
  bush: ["ooG6CkLyE8"], bushflower: ["U1ymDy8tbY"], flowers: ["hfPzQAedOe"], flower1: ["GvfHo0roi3"], flower2: ["rHBoS64rRL"], grass1: ["vUJjrRsFp4"], grass2: ["JSIYtscPmP"], wispy: ["Msr9zx66VU"], clover: ["u5SOgBFiut"],
  fern: ["jqcanvH7D6"], violets: ["uwJ1rwrZlB"], toadstool: ["db1tjMhmiA"], mushrooms: ["aOW08oSrd4"], rock1: ["s1OJ3bBzqc"], rock2: ["JQxF95498B"], mountains1: ["w9VBrh7Nz0"], mountains2: ["a52gSEEq8X"], cloud1: ["KdFNOVn1Gf"], cloud2: ["pjiBiLJwAl"],
  well: ["QlqncKYxXb"], goldchest: ["4jqKCGHpUO", 0.4],
};
const KAYKIT = {
  "Halloween-Bits": "bench post_lantern lantern_standing lantern_hanging arch pillar shrine pumpkin_orange pumpkin_yellow_small plaque",
  "Dungeon-Remastered": `banner_blue banner_red banner_green banner_yellow banner_white banner_patternA_red banner_patternA_blue banner_shield_yellow banner_triple_green barrel_large barrel_small_stack box_stacked crates_stacked chest coin
    coin_stack_large coin_stack_medium coin_stack_small keg_decorated table_long table_small table_medium shelves shelf_small_candles stool chair torch_mounted candle_triple trunk_medium_A bottle_A_labeled_green keyring_hanging sword_shield_gold`,
  "City-Builder-Bits": "bush:potted",
  "Furniture-Bits": `armchair book_set book_single cabinet_medium_decorated cabinet_small_decorated cactus_medium_A cactus_small_B chair_A_wood chair_C couch_pillows lamp_standing lamp_table pictureframe_large_A pictureframe_medium
    rug_oval_A rug_rectangle_A rug_rectangle_stripes_B shelf_A_big shelf_B_large_decorated shelf_B_small_decorated table_low table_medium:table_plain table_medium_long`,
  "Medieval-Hexagon-Pack": "building_market_red building_windmill_blue flag_red cloud_big cloud_small mountain_A_grass_trees mountain_B_grass_trees mountain_C hills_A_trees hills_B_trees resource_lumber wheelbarrow sack crate_long_A target",
  "Restaurant-Bits": "crate_carrots food_ingredient_carrot kitchencounter_straight_A menu",
};

/* ── the paint ── */

const SLOT = { MI_WoodTrim: "wood", MI_WoodTrim_Wear: "paint", MI_Plaster: "plaster", MI_RoundTiles: "tiles", MI_Brick: "brick", MI_UnevenBrick: "stones", MI_RockTrim: "rock", MI_MetalOrnaments: "metal", MI_WindowGlass: "glass", MI_Vine: "vine",
  Leaves_NormalTree: "leaf", Leaves_Pine: "needles", Leaves_TwistedTree: "blossom", Texture_Leaves: "hedge", Bark_NormalTree: "bark", Bark_TwistedTree: "bark", Leaves: "plant", Flowers: "petals", Grass: "grass" };
const N = (f) => ({ src: `src/${f}.glb` });
/** slot: [picture, size, what to do to it] */
const PAINT = {
  wood: [V + "T_WoodTrim_BaseColor.png", 1024, { bright: 1.12 }], paint: [V + "T_WoodTrim_BaseColor.png", 512, { pale: 0.86, blur: 26 }], plaster: [V + "T_Plaster_BaseColor.png", 512, { pale: 0.95, blur: 90, soft: 0.6 }],
  tiles: [V + "T_RoundTiles_BaseColor.png", 1024, { pale: 0.82, blur: 120, top: true }], brick: [V + "T_Brick_BaseColor.png", 1024, { pale: 0.85, blur: 120, keep: 0.35 }], stones: [V + "T_UnevenBrick_BaseColor.png", 1024, { pale: 0.8, blur: 120, keep: 0.35 }],
  rock: [V + "T_RockTrim_BaseColor.png", 1024, { bright: 1.28 }], metal: [V + "T_MetalOrnaments_BaseColor.png", 256, { bright: 0.75 }], vine: [V + "T_VineLeaf_png.png", 256, { bright: 1.2 }],
  leaf: [N("tree1"), 512, { pale: 0.8, blur: 150 }, "Leaves_NormalTree_C.png"], needles: [N("pine1"), 512, { pale: 0.8, blur: 150 }, "Leaf_Pine_C.png"], blossom: [N("maple1"), 512, { pale: 0.86, blur: 150 }, "Leaves_TwistedTree_C.png"], hedge: [N("bush"), 256, { pale: 0.8, blur: 90 }, "Leaf_Texture.png"],
  bark: [N("tree1"), 256, { bright: 1.25 }, "Bark_NormalTree.png"], plant: [N("fern"), 512, { bright: 1.1 }, "Leaves.png"], petals: [N("flowers"), 512, { bright: 1.05 }, "Flowers.png"],
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const read = async (f) => io.read(path.join(from, f));

async function paint(slot) {
  const [pic, size, { bright, pale, blur, soft = 1, keep = 0, top }, name] = PAINT[slot];
  let input = typeof pic === "string" ? path.join(from, pic) : null;
  if (!input) { const t = (await read(pic.src)).getRoot().listTextures().find((x) => x.getName() === name || x.getURI() === name); if (!t) throw new Error(`${slot}: no ${name}`); input = Buffer.from(t.getImage()); }
  const { data, info } = await sharp(input).ensureAlpha().resize(size, size, { kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  if (bright) for (let i = 0; i < n * 4; i++) if (i % 4 !== 3) data[i] = Math.min(255, data[i] * bright);
  if (pale) { // brightness only, evened out over `blur` pixels, around `pale`
    const lum = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]; lum[i] = top ? Math.max(r, g) : 0.3 * r + 0.59 * g + 0.11 * b; }
    const solid = []; for (let i = 0; i < n; i++) if (data[i * 4 + 3] > 128) solid.push(lum[i]);
    const mean = solid.reduce((a, b) => a + b, 0) / solid.length, flat = new Uint8Array(n); for (let i = 0; i < n; i++) flat[i] = data[i * 4 + 3] > 128 ? lum[i] : mean;
    const wide = await sharp(Buffer.from(flat), { raw: { width: info.width, height: info.height, channels: 1 } }).blur(blur * (size / 512)).toColourspace("b-w").raw().toBuffer();
    for (let i = 0; i < n; i++) { const k = (1 + (lum[i] / Math.max(24, wide[i]) - 1) * soft) * pale * 255, hue = [0, 1, 2].map((c) => 1 + (data[i * 4 + c] / Math.max(1, lum[i]) - 1) * keep); for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.max(0, Math.min(255, k * hue[c])); }
  }
  const clear = data.some((v, i) => i % 4 === 3 && v < 250);
  const img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
  return (clear ? img : img.removeAlpha()).webp({ quality: 86, alphaQuality: 80, effort: 6 }).toBuffer();
}

/* ── the shapes ── */

const out = new Document(), buffer = out.createBuffer(), scene = out.createScene("kit"), mats = {};
out.createExtension(EXTTextureWebP).setRequired(true);
async function material(slot) {
  if (mats[slot]) return mats[slot];
  const m = (mats[slot] = out.createMaterial(slot).setRoughnessFactor(1).setMetallicFactor(0));
  if (PAINT[slot]) { const img = await paint(slot); m.setBaseColorTexture(out.createTexture(slot).setImage(img).setMimeType("image/webp")); console.log(`  ${slot} ${PAINT[slot][1]}px ${Math.round(img.length / 1024)} KB`); }
  return m;
}
const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
const pics = new Map();
async function pixels(tex) {
  const img = Buffer.from(tex.getImage()), key = `${img.length} ${img.subarray(0, 4096).toString("base64").slice(0, 200)} ${img.subarray(-64).toString("base64")}`;
  if (!pics.has(key)) pics.set(key, sharp(img).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  return pics.get(key);
}
const mul = (m, [x, y, z], w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

async function add(name, file, keep = 1) {
  const doc = await read(file), bySlot = {};
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const M = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const m = p.getMaterial(), slot = SLOT[m?.getName()] ?? "flat", pos = p.getAttribute("POSITION"), nor = p.getAttribute("NORMAL"), uv = p.getAttribute("TEXCOORD_0"), idx = p.getIndices(), b = (bySlot[slot] ??= { pos: [], nor: [], uv: [], col: [], idx: [] });
      const base = b.pos.length / 3, factor = m?.getBaseColorFactor() ?? [1, 1, 1, 1], tex = slot === "flat" ? m?.getBaseColorTexture() : null, pic = tex ? await pixels(tex) : null;
      for (let i = 0, e = [], t = []; i < pos.getCount(); i++) {
        b.pos.push(...mul(M, pos.getElement(i, e), 1)); const n = mul(M, nor.getElement(i, e), 0), l = Math.hypot(...n) || 1; b.nor.push(n[0] / l, n[1] / l, n[2] / l);
        if (uv) uv.getElement(i, t); else t = [0, 0];
        b.uv.push(t[0], t[1]);
        let c = factor.slice(0, 3).map((x) => srgb(x) * 255);
        if (pic) { const { data, info } = pic, wrap = (v) => ((v % 1) + 1) % 1, x = Math.min(info.width - 1, Math.floor(wrap(t[0]) * info.width)), y = Math.min(info.height - 1, Math.floor(wrap(t[1]) * info.height)), o = (y * info.width + x) * 4; c = [0, 1, 2].map((k) => data[o + k]); }
        b.col.push(...c.map((x) => Math.round(Math.min(255, x))), 255);
      }
      const glows = slot === "flat" && /lantern|torch/.test(name) ? (bySlot.glow ??= { pos: b.pos, nor: b.nor, uv: b.uv, col: b.col, idx: [] }) : null;
      for (let i = 0; i < idx.getCount(); i += 3) {
        const t = [0, 1, 2].map((k) => base + idx.getScalar(i + k)), [r, g, bl] = [0, 1, 2].map((c) => t.reduce((a, v) => a + b.col[v * 4 + c], 0) / 3);
        (glows && r > 200 && g > 110 && bl < 150 ? glows : b).idx.push(...t); // the lit panes of a lantern
      }
    }
  }
  const mesh = out.createMesh(name);
  for (const [slot, b] of Object.entries(bySlot)) {
    const acc = (type, arr) => out.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const prim = out.createPrimitive().setMaterial(await material(slot)).setAttribute("POSITION", acc("VEC3", new Float32Array(b.pos))).setAttribute("NORMAL", acc("VEC3", new Float32Array(b.nor))).setIndices(acc("SCALAR", b.pos.length / 3 > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx)));
    if (slot === "flat" || slot === "glow") prim.setAttribute("COLOR_0", acc("VEC4", new Uint8Array(b.col)).setNormalized(true)); // written as the screen shows them, not as light
    else if (slot !== "glass") prim.setAttribute("TEXCOORD_0", acc("VEC2", new Float32Array(b.uv)));
    mesh.addPrimitive(prim);
  }
  scene.addChild(out.createNode(name).setMesh(mesh).setExtras(keep < 1 ? { keep } : {}));
}

const find = (dir, name) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { const r = find(f, name); if (r) return r; } else if ([".gltf", ".gltf.glb", ".glb"].some((x) => e.name === name + x)) return f; } return null; };
console.log("village"); for (const n of VILLAGE) await add(n, `${V}${n}.gltf`, n === "DoorFrame_Round_Brick" ? 0.35 : n === "Prop_MetalFence_Ornament" ? 0.4 : n === "Prop_Wagon" ? 0.6 : /^Roof_(RoundTiles|Tower)/.test(n) ? 0.62 : 1);
console.log("nature"); for (const [n, [, keep]] of Object.entries(NATURE)) await add(n, `src/${n}.glb`, keep);
console.log("kaykit"); for (const [pack, list] of Object.entries(KAYKIT)) for (const item of list.trim().split(/\s+/)) { const [file, name = file] = item.split(":"), f = find(path.join(from, `KayKit-${pack}-1.0`), file); if (!f) throw new Error(`no ${file} in ${pack}`); await add(name, path.relative(from, f)); }

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
await out.transform(weld());
for (const node of out.getRoot().listNodes()) {
  const { keep } = node.getExtras(); node.setExtras({}); if (!keep) continue;
  const { simplifyPrimitive } = need("@gltf-transform/functions");
  for (const p of node.getMesh().listPrimitives()) if (!["leaf", "needles", "blossom"].includes(p.getMaterial().getName())) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: keep, error: 0.02 });
}
await out.transform(dedup({ propertyTypes: ["Accessor"] }), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(to, out);
let tris = 0; const big = []; for (const m of out.getRoot().listMeshes()) { const t = m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0); tris += t; big.push([t, m.getName()]); }
console.log(`${out.getRoot().listMeshes().length} pieces, ${tris} triangles, ${(fs.statSync(to).size / 1024).toFixed(0)} KB\nlargest:`, big.sort((a, b) => b[0] - a[0]).slice(0, 14).map(([t, n]) => `${n} ${t}`).join(", "));
