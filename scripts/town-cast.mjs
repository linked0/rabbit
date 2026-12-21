// Packs J-Town's guide and its agents: public/live/town/rabbit.glb and robot.glb. (Alice and Jay come from town-people.py.)
//
// Both models are CC0 (public domain):
//   rabbit   "Rabbit Blond", by Quaternius              https://poly.pizza/m/cMsI6FDhNx
//   robot    "Polybot", 100Avatars, by Polygonal Mind   https://www.100avatars.com   (Polybot.vrm)
//
// How to run it: from any folder where  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// has been run:   node <rabbit>/scripts/town-cast.mjs <folder with RabbitBlond.glb and Polybot.vrm> <rabbit>/public/live/town
//
// What it changes: the rabbit loses its wig and every animation but four, and gets a red waistcoat under a blue jacket. The robot's green turns grey, with a
// mark in the picture's alpha that says where the town may paint it: every agent has its own colour (app/live/town/cast.tsx).
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const need = createRequire(path.join(process.cwd(), "x.js"));
const { NodeIO } = need("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } = need("@gltf-transform/extensions");
const { weld, quantize, reorder, prune, dedup, resample } = need("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder } = need("meshoptimizer"), sharp = need("sharp");
const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error("node town-cast.mjs <downloads> <public/live/town>"); process.exit(1); }
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

async function save(doc, name) {
  const root = doc.getRoot();
  for (const m of root.listMaterials()) m.setMetallicFactor(0).setRoughnessFactor(1).setNormalTexture(null).setEmissiveTexture(null);
  for (const x of root.listExtensionsUsed()) if (/^VRM|unlit|texture_transform/.test(x.extensionName)) x.dispose();
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) for (const k of p.listSemantics()) if (k === "TEXCOORD_1" || k === "COLOR_0") p.setAttribute(k, null);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(weld(), resample(), dedup(), prune({ keepLeaves: false, keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const file = path.join(to, name); await io.write(file, doc);
  const n = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
  console.log(`${name}: ${n} triangles, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${root.listAnimations().map((a) => a.getName()).join(" ")}`);
}

/* ── the rabbit ── */

const rabbit = await io.read(path.join(from, "RabbitBlond.glb"));
for (const node of rabbit.getRoot().listNodes()) if (node.getName() === "Hair") { node.getMesh().dispose(); node.dispose(); }
for (const a of rabbit.getRoot().listAnimations()) { const n = a.getName().split("|").pop(); if (["Idle", "Wave", "Yes", "Walk"].includes(n)) a.setName(n); else a.dispose(); }
{ // the picture is a chart of plain colours, and the body uses four of them
  const tex = rabbit.getRoot().listTextures()[0], { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hex = (i) => [0, 1, 2].map((k) => data[i + k].toString(16).padStart(2, "0")).join("");
  const OF = { "586d48": "e8505b", "3c3c3c": "4a66c2", d5d5dc: "fffdfa", d06d8f: "f7a3bf" }; // waistcoat, jacket, fur, ears and nose
  for (let i = 0; i < data.length; i += 4) { const c = OF[hex(i)]; if (c) for (const k of [0, 1, 2]) data[i + k] = parseInt(c.slice(k * 2, k * 2 + 2), 16); }
  tex.setImage(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).removeAlpha().webp({ lossless: true }).toBuffer()).setMimeType("image/webp");
}
await save(rabbit, "rabbit.glb");

/* ── the robot ── */

const robot = await io.read(path.join(from, "Polybot.vrm"));
for (const mesh of robot.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const t of p.listTargets()) p.removeTarget(t);
for (const mesh of robot.getRoot().listMeshes()) mesh.setWeights([]);
{
  const tex = robot.getRoot().listTextures()[0], { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().resize(512, 512).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const hi = Math.max(data[i], data[i + 1], data[i + 2]), lo = Math.min(data[i], data[i + 1], data[i + 2]), own = Math.min(1, (hi - lo) / Math.max(1, hi) / 0.55), grey = Math.min(255, (hi * 255) / 226);
    for (const k of [0, 1, 2]) data[i + k] = Math.round(data[i + k] * (1 - own) + grey * own);
    data[i + 3] = Math.round(128 + 127 * own); // 255 where the town paints it, 128 where it stays black or white
  }
  tex.setImage(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 100 }).toBuffer()).setMimeType("image/webp");
}
await save(robot, "robot.glb");
