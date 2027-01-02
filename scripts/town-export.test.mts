// Exercise the Unity WebGL packet boundary without a GPU or a Unity license.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TownStream } from "../app/live/town-plus/export.ts";

const words = (p: Uint8Array) => new Int32Array(p.buffer, p.byteOffset, p.byteLength / 4);
const floats = (p: Uint8Array) => new Float32Array(p.buffer, p.byteOffset, p.byteLength / 4);
function town() {
  const camera = new THREE.PerspectiveCamera(52, 1.6, 0.5, 900), scene = new THREE.Scene();
  camera.position.z = 10;
  scene.background = new THREE.Color("#badeef");
  scene.fog = new THREE.Fog(scene.background, 46, 420);
  const stream = new TownStream();
  return { scene, camera, frame: (time: number) => stream.frame(scene, camera, time) };
}

test("Unity receives one shared mesh, exact camera matrices, lights and transformed instances", () => {
  const { scene, camera, frame } = town();
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  scene.add(sun, new THREE.AmbientLight(0xffffff, 1.25));
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial(), 3);
  mesh.position.y = 2;
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3, 0, 0));
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(-3, 0, 0));
  mesh.setMatrixAt(2, new THREE.Matrix4().makeTranslation(500, 0, 0)); // outside the camera
  const pick = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
  scene.add(mesh, pick);
  const packets = frame(0);
  assert.deepEqual(packets.map(p => words(p)[0]), [2, 4]);
  const [geometry, view] = packets, data = floats(view), ints = words(view);
  assert.deepEqual([...words(geometry).slice(2, 4)], [4, 6]);
  assert.deepEqual([...data.slice(1, 17)], camera.matrixWorldInverse.elements);
  assert.deepEqual([...data.slice(17, 33)], camera.projectionMatrix.elements.map(Math.fround));
  assert.deepEqual([...data.slice(36, 47)], [46, 420, 1.25, 1.25, 1.25, 0, 1, 0, 2, 2, 2]);
  assert.deepEqual([...ints.slice(47, 52)], [0, 1, words(geometry)[1], 0, 1]);
  assert.equal(ints[64], 2);
  assert.equal(ints.length, 49 + 16 + 16 * 2);
  assert.deepEqual([...data.slice(77, 80)], [3, 2, 0]);
  assert.deepEqual([...data.slice(93, 96)], [-3, 2, 0]);
  mesh.position.x++;
  const next = frame(50);
  assert.equal(next.length, 1);
  assert.equal(floats(next[0])[77], 4);
});

test("Unity fades the fountain ripples to transparent without turning them black", () => {
  const { scene, frame } = town();
  const waves = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.84, 1), waves, 1);
  scene.add(ring);
  for (const value of [0.5, 0.25, 0]) {
    ring.setColorAt(0, new THREE.Color().setScalar(value));
    const draw = floats(frame(1 - value).at(-1)!);
    assert.deepEqual([...draw.slice(52, 56)], [1, 1, 1, value]);
  }
});

test("texture origin, UV transform, bitmap reuse, eviction and regeneration on returning to town", () => {
  const { scene, frame } = town();
  const map = new THREE.DataTexture(new Uint8Array([1, 2, 3, 255, 4, 5, 6, 255]), 1, 2);
  map.flipY = true;
  map.repeat.set(2, 3); map.offset.set(0.5, 0.25);
  const tile = new THREE.PlaneGeometry();
  const a = new THREE.Mesh(tile, new THREE.MeshLambertMaterial({ map }));
  const b = new THREE.Mesh(tile, new THREE.MeshLambertMaterial({ map: map.clone() }));
  scene.add(a, b);
  const initial = frame(0);
  assert.deepEqual(initial.map(p => words(p)[0]), [2, 1, 4]);
  const [geometry, texture, view] = initial;
  assert.deepEqual([...texture.slice(16)], [4, 5, 6, 255, 1, 2, 3, 255]);
  assert.equal(words(view)[50], words(texture)[1]);
  assert.deepEqual([...floats(view).slice(60, 64)], [2, 3, 0.5, 0.25]);
  map.needsUpdate = true;
  assert.deepEqual(frame(16).map(p => words(p)[0]), [1, 4]);
  scene.remove(a, b);
  assert.equal(frame(100).length, 1);
  const expired = frame(6000);
  assert.deepEqual(expired.slice(0, -1).map(p => [...words(p)]), [[3, 1, words(texture)[1]], [3, 2, words(geometry)[1]]]);
  scene.add(a);
  assert.deepEqual(frame(6100).map(p => words(p)[0]), [2, 1, 4]);
});

test("a character pose matches Three skinning and only updates referenced vertices after the first draw", () => {
  const { scene, frame } = town();
  const g = new THREE.PlaneGeometry();
  g.setIndex([0, 2, 3]);
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(16), 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array(4).fill([1, 0, 0, 0]).flat(), 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial());
  const joint = new THREE.Bone();
  mesh.add(joint);
  mesh.bind(new THREE.Skeleton([joint]));
  scene.add(mesh);
  const initial = frame(0);
  assert.deepEqual([...words(initial[0]).slice(2, 4)], [3, 3]);
  assert.deepEqual([...words(initial[0]).slice(-3)], [0, 1, 2]);
  joint.rotation.z = Math.PI / 2;
  joint.position.x = 2;
  assert.equal(frame(10).length, 1);
  const [update] = frame(50);
  assert.deepEqual([...words(update).slice(0, 4)], [2, words(initial[0])[1], 3, 0]);
  assert.equal(update.byteLength, (4 + 12 * 3) * 4);
  for (const [index, original] of [0, 2, 3].entries()) {
    const p = mesh.getVertexPosition(original, new THREE.Vector3());
    assert.ok(p.distanceTo(new THREE.Vector3().fromArray(floats(update), 4 + index * 12)) < 1e-5);
  }
});

test("night sky and coast shaders receive the tide clock, ship track and unclipped distance field", () => {
  const { scene, frame } = town();
  scene.background = new THREE.Color("#455986");
  const coast = new THREE.DataTexture(new Uint8Array(512 * 608).fill(173), 512, 608, THREE.RedFormat);
  const ocean = new THREE.ShaderMaterial({ uniforms: {
    coast: { value: coast }, time: { value: 2.5 },
    ship: { value: new THREE.Vector2(45, 135) }, course: { value: new THREE.Vector2(-1, 0) },
  } });
  const sky = new THREE.ShaderMaterial({ uniforms: { halo: { value: new THREE.Color() } } });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(), ocean), new THREE.Mesh(new THREE.SphereGeometry(), sky));
  const packets = frame(0);
  const map = packets.find(p => words(p)[0] === 1)!, view = packets.at(-1)!;
  assert.deepEqual([...words(map).slice(2, 4)], [512, 608]);
  assert.deepEqual([...map.slice(-4)], [173, 0, 0, 255]);
  assert.deepEqual([...words(view).slice(47, 49)], [1, 2]);
  assert.ok(words(view)[51] & 16);
  assert.equal(floats(view)[56], 2.5);
  assert.deepEqual([...floats(view).slice(60, 64)], [45, 135, -1, 0]);
  assert.ok(words(view)[83] & 32);
});
