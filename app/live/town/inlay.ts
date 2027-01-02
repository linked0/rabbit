import * as THREE from "three";
import { canvasTexture } from "./art";
import { BEDS, BENCHES, POOL } from "./places";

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

// This medallion is the closest thing to the camera at the gate. Give it its
// own texels instead of stretching a small patch of the 68 metre paving map.
export function compass() {
  const map = canvasTexture(384, 384, g => {
    g.translate(192, 192);
    const ring = (r: number, color: string | CanvasGradient) => {
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = color; g.fill();
    };
    const metal = g.createLinearGradient(-130, -130, 130, 130);
    ["#a5652e", "#fff0ad", "#cd8732", "#ffc96e", "#a95e28"].forEach((c, i) => metal.addColorStop(i / 4, c));
    ring(190, "#89604450"); ring(187, "#865741"); ring(185, metal); ring(180, "#215265");
    for (let i = 0; i < 64; i++) {
      g.rotate(Math.PI / 32);
      g.fillStyle = i % 4 ? "#b9e1cb" : "#ffc865";
      if (i % 4) g.fillRect(-1, 166, 2, 9);
      else { g.beginPath(); g.moveTo(0, 161); g.lineTo(5, 169); g.lineTo(0, 178); g.lineTo(-5, 169); g.fill(); }
    }
    ring(159, metal); ring(155, "#fff1d4"); ring(147, "#b88649"); ring(145, "#f3dfbc");
    for (let i = 0; i < 32; i++) {
      g.rotate(Math.PI / 16);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 145, 0.006, Math.PI / 16 - 0.006);
      g.fillStyle = i % 2 ? "#ffeaca" : "#fff5d9"; g.fill();
    }
    ring(106, "#c78c44"); ring(103, "#225664"); ring(97, "#b3dec9");
    // Match the two-tone compass on the lift and the embroidered apron.
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(0, 0); g.lineTo(26 * side, -61);
        g.lineTo(0, i % 2 ? -151 : -114); g.closePath();
        g.fillStyle = i % 2 ? side > 0 ? "#d4913a" : "#ffd174" : side > 0 ? "#398f93" : "#1b5b70";
        g.fill(); g.strokeStyle = "#935a32"; g.lineWidth = 1.2; g.stroke();
      }
    }
    ring(43, metal); ring(37, "#fff2c7"); ring(34, "#215265"); ring(24, "#388c95"); ring(17, metal);
  });
  return new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
