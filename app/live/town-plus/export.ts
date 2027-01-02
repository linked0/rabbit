import * as THREE from "three";

// The Unity player consumes local WebGL packets, never URLs or copies of the
// asset packs. All fields are 32-bit words except RGBA8 pixels. Matrices are
// column-major, in the same world space used for navigation and picking.
const TEXTURE = 1, GEOMETRY = 2, RELEASE = 3, DRAW = 4;
const VERTEX = 12, FRAME = 49, BATCH = 16;
const white = new THREE.Color(), black = new THREE.Color(0);
const matrix = new THREE.Matrix4(), sphere = new THREE.Sphere(), point = new THREE.Vector3();

// Three's own flags work across the ESM and CommonJS versions of its classes.
type Kind = "Mesh" | "InstancedMesh" | "SkinnedMesh" | "Sprite" | "DataTexture" | "Fog" | "Color"
  | "DirectionalLight" | "AmbientLight" | "HemisphereLight" | "ShaderMaterial" | "SpriteMaterial"
  | "MeshBasicMaterial" | "MeshPhongMaterial" | "MeshLambertMaterial";
function is<K extends Kind>(value: object | null, kind: K): value is InstanceType<(typeof THREE)[K]> {
  return value !== null && ("is" + kind) in value;
}

class Packet {
  readonly bytes: Uint8Array;
  readonly i: Int32Array;
  readonly f: Float32Array;
  constructor(type: number, words: number) {
    this.bytes = new Uint8Array(words * 4);
    this.i = new Int32Array(this.bytes.buffer);
    this.f = new Float32Array(this.bytes.buffer);
    this.i[0] = type;
  }
}

// Sign canvases and GLTF bitmaps have different origins. The first row in
// Unity's raw texture is v=0. Keep the aspect ratio of long bilingual boards.
function pixels(id: number, map: THREE.Texture) {
  const image = map.image as CanvasImageSource & { width: number; height: number };
  // Preserve the coast's sampling grid and the width of bilingual signs.
  const budget = map.colorSpace === THREE.NoColorSpace ? 640 : 448;
  const scale = Math.min(1, 1024 / Math.max(image.width, image.height), budget / Math.sqrt(image.width * image.height));
  const w = Math.max(1, Math.round(image.width * scale)), h = Math.max(1, Math.round(image.height * scale));
  const out = new Packet(TEXTURE, 4 + w * h);
  out.i.set([id, w, h], 1);
  if (is(map, "DataTexture")) {
    // The paint on the KIP robots is a tiny RGBA palette. Preserve each
    // texel exactly, including data textures with fewer than four channels.
    const data = map.image.data as Uint8Array;
    const channels = map.format === THREE.RedFormat ? 1 : map.format === THREE.RGFormat ? 2 : 4;
    for (let y = 0; y < h; y++) {
      const row = Math.floor(((map.flipY ? h - y - 1 : y) + 0.5) * image.height / h);
      for (let x = 0; x < w; x++) {
        const start = (row * image.width + Math.floor((x + 0.5) * image.width / w)) * channels;
        const target = 16 + (y * w + x) * 4;
        out.bytes[target] = data[start];
        out.bytes[target + 1] = channels >= 2 ? data[start + 1] : 0;
        out.bytes[target + 2] = channels === 4 ? data[start + 2] : 0;
        out.bytes[target + 3] = channels === 4 ? data[start + 3] : 255;
      }
    }
  } else {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    if (map.flipY) ctx.setTransform(1, 0, 0, -1, 0, h);
    ctx.drawImage(image, 0, 0, w, h);
    out.bytes.set(ctx.getImageData(0, 0, w, h).data, 16);
    canvas.width = canvas.height = 0;
  }
  return out.bytes;
}

// Many VRM primitives share attributes for a whole body but index just a
// sleeve, eye or ribbon. Compact those ranges before animating or transferring.
function geometry(id: number, g: THREE.BufferGeometry, start: number, count: number, colors: boolean, skin?: THREE.SkinnedMesh) {
  const { position, normal, uv, color } = g.attributes;
  const remap = new Int32Array(position.count).fill(-1), vertices = new Uint32Array(Math.min(count, position.count));
  const indices = new Uint32Array(count);
  let size = 0;
  for (let j = 0; j < count; j++) {
    const k = g.index ? g.index.getX(start + j) : start + j;
    if (remap[k] < 0) { remap[k] = size; vertices[size++] = k; }
    indices[j] = remap[k];
  }
  const out = new Packet(GEOMETRY, 4 + size * VERTEX + count);
  out.i.set([id, size, count], 1);
  out.i.set(indices, 4 + size * VERTEX);
  for (let j = 0, at = 4; j < size; j++, at += VERTEX) {
    const k = vertices[j], f = out.f;
    f[at] = position.getX(k); f[at + 1] = position.getY(k); f[at + 2] = position.getZ(k);
    f[at + 3] = normal?.getX(k) ?? 0; f[at + 4] = normal?.getY(k) ?? 0; f[at + 5] = normal?.getZ(k) ?? 1;
    if (colors && color) {
      f[at + 6] = color.getX(k); f[at + 7] = color.getY(k); f[at + 8] = color.getZ(k);
      f[at + 9] = color.itemSize === 4 ? color.getW(k) : 1;
    } else f.fill(1, at + 6, at + 10);
    f[at + 10] = uv?.getX(k) ?? 0; f[at + 11] = uv?.getY(k) ?? 0;
  }
  if (!skin) return { out };
  const update = pose(skin, vertices.subarray(0, size), out.f);
  // A zero index count on later updates tells the player to reuse its topology.
  const changed = out.bytes.subarray(0, 16 + size * VERTEX * 4);
  return { out, animate: () => { update(); out.i[3] = 0; return changed; }, update };
}

// Bake the current pose, including VRM expressions, without modifying the
// source mesh. Compose bind and inverse bind once per bone, not per vertex.
function pose(mesh: THREE.SkinnedMesh, vertices: Uint32Array, f: Float32Array) {
  const { skinIndex, skinWeight, normal, position } = mesh.geometry.attributes;
  const { bones, boneInverses } = mesh.skeleton, palette = new Float32Array(bones.length * 16);
  return () => {
    for (let i = 0; i < bones.length; i++) {
      matrix.multiplyMatrices(mesh.bindMatrixInverse, bones[i].matrixWorld).multiply(boneInverses[i]).multiply(mesh.bindMatrix);
      matrix.toArray(palette, 16 * i);
    }
    const morph = mesh.morphTargetInfluences?.some(weight => weight !== 0);
    for (let i = 0, at = 4; i < vertices.length; i++, at += VERTEX) {
      const k = vertices[i];
      if (morph) THREE.Mesh.prototype.getVertexPosition.call(mesh, k, point);
      else point.fromBufferAttribute(position, k);
      const { x, y, z } = point, nx = normal?.getX(k) ?? 0, ny = normal?.getY(k) ?? 0, nz = normal?.getZ(k) ?? 1;
      // Accumulate in registers. The same transform acts on the position
      // and normal, but translation applies only to the position.
      let px = 0, py = 0, pz = 0, dx = 0, dy = 0, dz = 0;
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.getComponent(k, j);
        if (!w) continue;
        const m = 16 * skinIndex.getComponent(k, j), p = palette;
        px += w * (p[m] * x + p[m + 4] * y + p[m + 8] * z + p[m + 12]);
        py += w * (p[m + 1] * x + p[m + 5] * y + p[m + 9] * z + p[m + 13]);
        pz += w * (p[m + 2] * x + p[m + 6] * y + p[m + 10] * z + p[m + 14]);
        dx += w * (p[m] * nx + p[m + 4] * ny + p[m + 8] * nz);
        dy += w * (p[m + 1] * nx + p[m + 5] * ny + p[m + 9] * nz);
        dz += w * (p[m + 2] * nx + p[m + 6] * ny + p[m + 10] * nz);
      }
      f[at] = px; f[at + 1] = py; f[at + 2] = pz;
      f[at + 3] = dx; f[at + 4] = dy; f[at + 5] = dz;
    }
  };
}

type Paint = THREE.Material & {
  map?: THREE.Texture | null; color?: THREE.Color; emissive?: THREE.Color; emissiveIntensity?: number;
  emissiveMap?: THREE.Texture | null; fog?: boolean; isOutline?: boolean;
};
type Batch = {
  geometry: number; texture: number; flags: number; color: THREE.Color; opacity: number;
  emissive: THREE.Color; cut: number; scale: THREE.Vector2; offset: THREE.Vector2; matrices: THREE.Matrix4[];
};
type Cached = { id: number; version: number; used: number };
type Shape = Cached & { animate?: () => Uint8Array; nextPose: number };
const zero = new THREE.Vector2(), one = new THREE.Vector2(1, 1);

function batch(geometry: number, texture: number, flags: number, m: Paint, map: THREE.Texture | null | undefined, tint: THREE.Color): Batch {
  const ocean = (flags & 16) && is(m, "ShaderMaterial") ? m.uniforms : undefined;
  // Emission maps (KIP's lamps, the fountain caustics) only illuminate small
  // details. Avoid turning the entire surface white when omitting these maps.
  const emissive = (m.emissive ?? black).clone().multiplyScalar(m.emissiveMap ? 0.04 : m.emissiveIntensity ?? 1);
  if (ocean) emissive.r = ocean.time.value;
  // The fountain fades additive ripple instances by reducing their tint.
  // With the player's alpha blending that intensity belongs in the opacity.
  const fades = m.blending === THREE.AdditiveBlending && tint.r === tint.g && tint.r === tint.b;
  return {
    geometry, texture, flags, color: (m.color ?? white).clone().multiply(fades ? white : tint), opacity: m.opacity * (fades ? tint.r : 1),
    emissive, cut: m.alphaTest, scale: ocean?.ship.value ?? map?.repeat ?? one,
    offset: ocean?.course.value ?? map?.offset ?? zero, matrices: [],
  };
}

function draw(camera: THREE.Camera, scene: THREE.Scene, ambient: THREE.Color, sun: THREE.Color, direction: THREE.Vector3, batches: Map<string, Batch>) {
  let words = FRAME;
  for (const b of batches.values()) words += BATCH + b.matrices.length * 16;
  const { i, f, bytes } = new Packet(DRAW, words);
  camera.matrixWorldInverse.toArray(f, 1); camera.projectionMatrix.toArray(f, 17);
  const sky = is(scene.background, "Color") ? scene.background : white, fog = is(scene.fog, "Fog") ? scene.fog : null;
  sky.toArray(f, 33); f[36] = fog?.near ?? 1000; f[37] = fog?.far ?? 2000;
  ambient.toArray(f, 38); direction.toArray(f, 41); sun.toArray(f, 44);
  i[47] = Number(sky.g < 0.2); i[48] = batches.size;
  let at = FRAME;
  for (const b of batches.values()) {
    i[at] = b.geometry; i[at + 1] = b.texture; i[at + 2] = b.flags;
    b.color.toArray(f, at + 3); f[at + 6] = b.opacity;
    b.emissive.toArray(f, at + 7); f[at + 10] = b.cut;
    b.scale.toArray(f, at + 11); b.offset.toArray(f, at + 13);
    i[at + 15] = b.matrices.length; at += BATCH;
    for (const world of b.matrices) { world.toArray(f, at); at += 16; }
  }
  return bytes;
}

function version(a?: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  return !a ? 0 : "data" in a ? a.data.version : a.version;
}

/** One stream per Unity instance. Consume the packets in order before asking for
 *  another frame: animated vertices reuse storage after Unity has copied them. */
export class TownStream {
  private textures = new Map<number, Cached>();
  private shapes = new Map<string, Shape>();
  private nextId = 1;
  private transforms: THREE.Matrix4[] = [];

  frame(scene: THREE.Scene, camera: THREE.Camera, now = performance.now()): Uint8Array[] {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const packets: Uint8Array[] = [], batches = new Map<string, Batch>();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const ambient = black.clone(), sun = black.clone(), direction = new THREE.Vector3(0, 1, 0);
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), tint = new THREE.Color();
    let used = 0;
    const transform = () => {
      if (used === this.transforms.length) this.transforms.push(new THREE.Matrix4());
      return this.transforms[used++];
    };

    const texture = (map?: THREE.Texture | null) => {
      if (!map?.image) return 0;
      // Tiles cloned with different UV transforms still share one bitmap.
      const key = map.source.id * 2 + Number(map.flipY), v = map.source.version;
      let entry = this.textures.get(key);
      if (!entry || entry.version !== v) {
        entry = { id: entry?.id ?? this.nextId++, version: v, used: now };
        packets.push(pixels(entry.id, map));
        this.textures.set(key, entry);
      }
      entry.used = now;
      return entry.id;
    };

    scene.traverseVisible((obj) => {
      if (!obj.layers.test(camera.layers)) return;
      if (is(obj, "DirectionalLight")) {
        direction.subVectors(obj.position, obj.target.position).normalize();
        sun.copy(obj.color).multiplyScalar(obj.intensity);
      } else if (is(obj, "AmbientLight")) ambient.add(obj.color.clone().multiplyScalar(obj.intensity));
      else if (is(obj, "HemisphereLight")) ambient.add(obj.color.clone().lerp(obj.groundColor, 0.5).multiplyScalar(obj.intensity));
      if (!(is(obj, "Mesh") || is(obj, "Sprite"))) return;
      const g: THREE.BufferGeometry = obj.geometry;
      if (!g.attributes.position) return;
      const skin = is(obj, "SkinnedMesh") ? obj : undefined;
      const many = is(obj, "InstancedMesh") ? obj : undefined;
      if (skin) {
        // Rest-pose bounds can miss seated or walking characters. Enclose the
        // entire actor around the root joint, including the shoulder rabbit.
        sphere.center.setFromMatrixPosition(skin.skeleton.bones[0]?.matrixWorld ?? obj.matrixWorld);
        sphere.radius = 4;
        if (!frustum.intersectsSphere(sphere)) return;
      } else if (!many && obj.frustumCulled && !frustum.intersectsObject(obj)) return;
      const distance = skin ? sphere.center.distanceTo(eye) : 0;
      const limit = g.index?.count ?? g.attributes.position.count;

      const add = (m: Paint, first: number, length: number) => {
        if (!m?.visible || !m.colorWrite || m.isOutline || (m.transparent && !m.opacity)) return;
        const start = Math.max(first, g.drawRange.start);
        const count = Math.min(limit, first + length, g.drawRange.start + g.drawRange.count) - start;
        if (count < 3) return;
        const key = [g.id, start, count, Number(m.vertexColors), skin?.id].join("/");
        const v = version(g.index ?? undefined) + version(g.attributes.position) + version(g.attributes.normal) + version(g.attributes.uv) + version(g.attributes.color);
        let shape = this.shapes.get(key);
        const nextPose = now + (distance < 18 ? 30 : distance < 42 ? 80 : 200);
        if (!shape || shape.version !== v) {
          const id = shape?.id ?? this.nextId++, { out, animate, update } = geometry(id, g, start, count, m.vertexColors, skin);
          update?.();
          shape = { id, version: v, used: now, animate, nextPose };
          this.shapes.set(key, shape);
          packets.push(out.bytes);
        } else if (shape.animate && now >= shape.nextPose) {
          packets.push(shape.animate());
          shape.nextPose = nextPose;
        }
        shape.used = now;
        const uniforms = is(m, "ShaderMaterial") ? m.uniforms : undefined;
        const map = m.map ?? uniforms?.coast?.value as THREE.Texture | undefined;
        const flags = (is(m, "MeshBasicMaterial") || is(m, "SpriteMaterial") ? 1 : 0) |
          (m.transparent ? 2 : 0) | (m.depthWrite ? 0 : 4) | (m.fog === false ? 8 : 0) |
          (uniforms?.coast ? 16 : 0) | (uniforms?.halo ? 32 : 0) | (m.depthTest ? 0 : 64) |
          (map?.wrapS === THREE.ClampToEdgeWrapping ? 128 : 0) | (map?.wrapT === THREE.ClampToEdgeWrapping ? 256 : 0) |
          (is(m, "MeshLambertMaterial") && Object.hasOwn(m, "onBeforeCompile") ? 512 : 0) |
          (obj.castShadow ? 1024 : 0) | (is(m, "MeshPhongMaterial") ? 2048 : 0) | (obj.receiveShadow ? 4096 : 0) |
          // The guide's inverted outline shell must only show at its edges.
          (m.side === THREE.FrontSide && m.vertexColors && !g.attributes.normal ? 8192 : 0);
        const group = shape.id + "/" + m.uuid + "/" + flags;
        if (many && !g.boundingSphere) g.computeBoundingSphere();
        for (let j = 0; j < (many?.count ?? 1); j++) {
          let world = obj.matrixWorld, name = group;
          tint.copy(white);
          if (many) {
            many.getMatrixAt(j, matrix);
            matrix.premultiply(world);
            if (!frustum.intersectsSphere(sphere.copy(g.boundingSphere!).applyMatrix4(matrix))) continue;
            world = transform().copy(matrix);
            if (many.instanceColor) {
              many.getColorAt(j, tint);
              // A small palette keeps the forest instanced even when its
              // individual crowns have subtly different brightness.
              name += "/" + Math.round(tint.r * 16) + "/" + Math.round(tint.g * 16) + "/" + Math.round(tint.b * 16);
            }
          } else if (is(obj, "Sprite")) {
            world = transform().extractRotation(camera.matrixWorld).scale(point.setFromMatrixScale(world)).copyPosition(world);
          }
          let b = batches.get(name);
          if (!b) batches.set(name, b = batch(shape.id, texture(map), flags, m, map, tint));
          b.matrices.push(world);
        }
      };
      if (Array.isArray(obj.material)) {
        for (const group of g.groups) add(obj.material[group.materialIndex ?? 0], group.start, group.count);
      } else add(obj.material, 0, limit);
    });

    // Keep recent resources through camera pans, then reclaim them on both
    // sides as the visitor goes between the square, residences and trail.
    const release = <K, V extends Cached>(cache: Map<K, V>, kind: number) => {
      for (const [key, item] of cache) if (now - item.used > 5000) {
        cache.delete(key);
        packets.push(new Uint8Array(new Int32Array([RELEASE, kind, item.id]).buffer));
      }
    };
    release(this.textures, TEXTURE); release(this.shapes, GEOMETRY);
    packets.push(draw(camera, scene, ambient, sun, direction, batches));
    return packets;
  }
}
