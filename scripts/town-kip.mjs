// Packs Wonderland's agents: public/live/town/kip.bin, from KIP-07 by Formonaut Studio (https://legiosha.itch.io/kip-07-animated-3d-courier-robot).
//
// Its download names no licence, so it is handled like the bought models (scripts/town-jp.mjs): kip.bin is NOT in git (see .gitignore), it is uploaded with
// each deploy (see .gcloudignore), and it is masked, so that it isn't a model file somebody can simply pick up. Without it the agents are the older robot (robot.glb).
//
// How to run it: from any folder where  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer  has been run:
//   node <rabbit>/scripts/town-kip.mjs <KIP07_Citrus.glb> <rabbit>/public/live/town/kip.bin
//
// What it changes: the three materials become one and the picture goes. The picture is sixteen plain squares, so the game paints them itself, in each agent's
// own colour (app/live/town/kip.tsx). Shapes too small to see in the game are thinned out.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const need = createRequire(path.join(process.cwd(), "x.js"));
const { NodeIO } = need("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression } = need("@gltf-transform/extensions");
const { weld, quantize, reorder, prune, dedup, resample, joinPrimitives, simplify } = need("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = need("meshoptimizer");
const MASK = [0x4a, 0x54, 0x77, 0x6e]; // the same as in app/live/town/pieces.ts
const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error("node town-kip.mjs <KIP07_Citrus.glb> <out: public/live/town/kip.bin>"); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(from), root = doc.getRoot(), count = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + p.getIndices().getCount() / 3, 0), before = count();

const [one] = root.listMaterials(); one.setBaseColorTexture(null).setEmissiveTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null);
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) p.setMaterial(one);
for (const x of root.listExtensionsUsed()) if (/emissive_strength/.test(x.extensionName)) x.dispose();
// every corner takes the middle of its square, so that thinning out can't bleed one colour into another
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) { const uv = p.getAttribute("TEXCOORD_0"), v = [0, 0]; for (let i = 0; i < uv.getCount(); i++) { uv.getElement(i, v); uv.setElement(i, v.map((x) => (Math.min(3, Math.floor(x * 4)) + 0.5) / 4)); } }
for (const mesh of root.listMeshes()) { const all = mesh.listPrimitives(), p = joinPrimitives(all); for (const old of all) old.dispose(); mesh.addPrimitive(p); }
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.0012 }), resample(), dedup(), prune({ keepLeaves: true, keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const out = Buffer.from(await io.writeBinary(doc)); for (let i = 0; i < out.length; i++) out[i] ^= MASK[i % 4];
fs.writeFileSync(to, out);
console.log(`${before} → ${count()} triangles, ${root.listMeshes().flatMap((m) => m.listPrimitives()).length} draw call(s), ${(out.length / 1024).toFixed(0)} KB, ${root.listAnimations().map((a) => a.getName()).join(" ")}, bones: ${root.listSkins()[0].listJoints().map((j) => j.getName()).join(" ")}`);
