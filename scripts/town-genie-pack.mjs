// Compress the Blender rabbit for the site: node scripts/town-genie-pack.mjs <in.glb> <out.glb>
// Run it from any folder where  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer  (as town-kit.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { weld, quantize, reorder, prune, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
const [src, dst] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(src);
await doc.transform(dedup(), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8 }), prune());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(dst, doc);
