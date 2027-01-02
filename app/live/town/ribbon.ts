import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// In Vivi's head-bone coordinates, before VRM0's half turn. +z is behind her.
// A small satin fold across the parting, two flared loops and a two-sided jewel.
export function hairRibbon() {
  const silk = "#145aa4", light = "#39b9e7", shadow = "#152f73", gold = "#ffc25a";
  const parts: THREE.BufferGeometry[] = [], tint = new THREE.Color();
  const add = (g: THREE.BufferGeometry, color: (u: number, v: number) => string) => {
    const uv = g.attributes.uv, colors = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) tint.set(color(uv.getX(i), uv.getY(i))).toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    parts.push(g);
  };
  // Shape each section separately so the narrow piping follows the fabric.
  const band = new THREE.PlaneGeometry(1, 1, 40, 8), p = band.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * 3.32, d = p.getY(i);
    p.setXYZ(i, 0.14 * Math.sin(a), 0.098 + 0.11 * Math.cos(a) - 0.008 * d * d, 0.012 + 0.041 * d);
  }
  band.computeVertexNormals();
  add(band, (_, v) => v === 0 || v === 1 ? gold : v === 0.5 ? light : silk);
  const knot = 0.226;
  for (const side of [-1, 1]) {
    const loop = new THREE.SphereGeometry(1, 32, 20), pos = loop.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = 0.5 + 0.5 * pos.getY(i), y = pos.getX(i), z = pos.getZ(i);
      const crease = 0.008 * Math.cos(y * 6) * (1 - t);
      pos.setXYZ(i, side * 0.114 * t, knot + 0.049 * t + y * (0.013 + 0.054 * t),
        0.012 + z * (0.014 + 0.031 * t - crease) + 0.009 * Math.sin(t * 4));
    }
    loop.computeVertexNormals();
    add(loop, (_, t) => t > 0.94 && t < 0.96 ? gold : t < 0.22 ? shadow : t > 0.7 ? light : silk);
    const tail = new THREE.PlaneGeometry(1, 1, 8, 14), q = tail.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const t = 0.5 - q.getY(i), u = q.getX(i);
      q.setXYZ(i, side * (t * 0.078 + u * (0.028 + t * 0.017)), knot - t * 0.116 - Math.abs(u) * 0.038 * t ** 6,
        0.028 + 0.104 * Math.sin(t * 1.72) + 0.014 * Math.sin(u * 5 + t * 4));
    }
    tail.computeVertexNormals();
    add(tail, (u, v) => v < 0.05 || u === 0 || u === 1 ? gold : u > 0.5 ? silk : "#2086c7");
  }
  add(new THREE.SphereGeometry(1, 18, 12).scale(0.023, 0.026, 0.031).translate(0, knot, 0.012), () => gold);
  for (const side of [-1, 1]) {
    add(new THREE.OctahedronGeometry(1).scale(0.014, 0.019, 0.01).translate(0, knot, 0.012 + side * 0.028), () => "#5cf4de");
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g)),
    new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 22, specular: "#524739" }));
  mesh.name = "Satin ribbon";
  mesh.castShadow = true;
  mesh.raycast = () => {};
  return mesh;
}
