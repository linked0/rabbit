import * as THREE from "three";
import { canvasTexture } from "./art";
import { BEDS, BENCHES, POOL, START } from "./places";

// One transparent drawing over the limestone. World units are metres and the
// top of the canvas is north, just like the mini map. No extra collision mesh.
export function inlay() {
  const size = 1536, span = 68, tau = Math.PI * 2;
  const brass = "#cf9752", stone = "#ffefd0", jade = "#428887", deep = "#2c686e";
  const map = canvasTexture(size / 2, size / 2, (g) => {
    g.setTransform(size / span, 0, 0, size / span, size / 2, size / 2);
    const oval = (a: number, b: number, c: string, w: number) => {
      g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, tau);
      g.lineWidth = w; g.strokeStyle = c; g.stroke();
    };
    const lozenge = (x: number, z: number, w: number, h: number, color: string) => {
      g.beginPath(); g.moveTo(x, z - h); g.lineTo(x + w, z); g.lineTo(x, z + h); g.lineTo(x - w, z);
      g.closePath(); g.fillStyle = color; g.fill();
    };
    // Short sight lines between the four approaches and the pool.
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(i * tau / 4);
      const from = (i % 2 ? POOL.a : POOL.b) + 4.35;
      for (const s of [-1, 1]) {
        g.fillStyle = "#bc885034"; g.fillRect(s * 3.5 - 0.29, from, 0.58, 25 - from);
        g.fillStyle = "#aa773882"; g.fillRect(s * 3.5 - 0.06, from, 0.12, 25 - from);
        for (let z = from + 1.5; z < 24.6; z += 3.25) {
          lozenge(s * 3.5, z, 0.35, 0.44, stone);
          lozenge(s * 3.5, z, 0.22, 0.31, "#639c96");
        }
      }
      g.restore();
    }

    // A border of individual glazed tiles, edged in brass. The alternating
    // facets echo the four-pointed windows over the shop entrances.
    const rim = (d: number, c: string, w: number) => oval(POOL.a + d, POOL.b + d, c, w);
    rim(2, "#fff1d059", 4.3);
    rim(0.45, "#aa724866", 0.88);
    rim(0.78, brass, 0.12);
    rim(3.97, deep, 0.85);
    rim(3.47, brass, 0.13);
    rim(4.46, brass, 0.12);
    const at = (a: number, d: number) => g.lineTo((POOL.a + d) * Math.cos(a), (POOL.b + d) * Math.sin(a));
    for (let i = 0; i < 96; i++) {
      const a = i * tau / 96, b = (i + 1) * tau / 96;
      g.beginPath(); at(a, 3.6); at(b, 3.6); at(b, 4.33); at(a, 4.33);
      g.fillStyle = i % 2 ? jade : "#56a6a0"; g.fill();
      g.beginPath(); at(a, 3.96); at((a + b) / 2, 3.72); at(b, 3.96); at((a + b) / 2, 4.2);
      g.fillStyle = i % 4 === 0 ? "#ffd380" : deep; g.fill();
      if (i % 2 === 0) {
        g.beginPath(); at(a, 0.93); at(a, 3.4);
        g.lineWidth = 0.045; g.strokeStyle = "#b898666b"; g.stroke();
      }
    }
    for (let i = 0; i < 16; i++) {
      const angle = i * tau / 16;
      g.save();
      g.translate((POOL.a + 2.18) * Math.cos(angle), (POOL.b + 2.18) * Math.sin(angle));
      g.rotate(angle);
      lozenge(0, 0, 0.91, 0.48, brass);
      lozenge(0, 0, 0.62, 0.30, stone);
      lozenge(0, 0, 0.33, 0.16, jade);
      g.restore();
    }
    // Compass rose at Alice's starting point.
    g.save(); g.translate(...START);
    oval(2.62, 2.62, "#e4c391", 0.32); oval(2.62, 2.62, "#92643e", 0.055);
    oval(2.24, 2.24, "#709f96", 0.07);
    for (let i = 0; i < 8; i++) {
      const h = i % 2 ? 1.53 : 2.48;
      g.rotate(tau / 8);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0.44, -0.65); g.lineTo(0, -h);
      g.fillStyle = i % 2 ? jade : brass; g.fill();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.lineTo(-0.44, -0.65); g.fillStyle = i % 2 ? "#88bcb3" : "#ebcc87"; g.fill();
    }
    oval(0.76, 0.76, stone, 0.32); oval(0.78, 0.78, brass, 0.08);
    g.restore();

    // Contact shadows under the benches and beds, even outside the sun's reach.
    const shade = (x: number, z: number, w: number, d: number, turn: number) => {
      g.save(); g.translate(x, z); g.rotate(-turn); g.scale(w, d);
      const fading = g.createRadialGradient(0, 0, 0.52, 0, 0, 1);
      fading.addColorStop(0, "#5f442e69"); fading.addColorStop(1, "#5f442e00");
      g.fillStyle = fading; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    for (const [x, z, r] of BEDS) shade(x, z, r + 1, r + 1, 0);
    for (const { at: [x, z], turn } of BENCHES) shade(x, z, 2, 1, turn);
  });
  map.name = "Plaza inlay";
  map.repeat.setScalar(1 / span); map.offset.setScalar(0.5);
  return new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}
