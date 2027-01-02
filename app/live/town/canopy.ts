import { canvasTexture } from "./art";
import { TILE } from "./foliage";

// Mostly neutral paint. The trees supply the local colour, so the same
// delicate margins and shadows work on both lime-green and blue-green leaves.
export function treePaint() {
  const size = 128;
  let seed = 731;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return canvasTexture(size * 3, size * 2, g => {
    function tile(t: number, draw: () => void) {
      g.save();
      g.translate((t % 3) * size, Math.floor(t / 3) * size);
      g.beginPath();
      g.rect(0, 0, size, size);
      g.clip();
      draw();
      g.restore();
    }
    const line = (x: number, y: number, X: number, Y: number, w: number, ink: string) => {
      g.strokeStyle = ink;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(X, Y);
      g.stroke();
    };
    function leaf(x: number, y: number, angle: number, r: number) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(r, r);
      g.fillStyle = rnd() < 0.5 ? "#ecf6de" : "#fbffe2";
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-0.47, -0.34, 0, -1);
      g.quadraticCurveTo(0.55, -0.43, 0, 0);
      g.fill();
      g.fillStyle = "rgba(86,102,112,0.38)";
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-0.47, -0.34, 0, -1);
      g.fill();
      g.restore();
    }
    function bloom(x: number, y: number, r: number) {
      g.save();
      g.translate(x, y);
      g.rotate(rnd() * 6);
      g.fillStyle = rnd() > 0.5 ? "#fffdf5" : "#ffdfeb";
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(0, -r * 0.52, r * 0.38, r * 0.53, 0, 0, 7);
        g.fill();
        g.rotate(Math.PI * 0.4);
      }
      g.fillStyle = "#ffac64";
      g.beginPath();
      g.arc(0, 0, r * 0.31, 0, 7);
      g.fill();
      g.restore();
    }
    for (const t of [TILE.leaves, TILE.flowers, TILE.needles]) tile(t, () => {
      // Short pairs of opposite leaves on a fan of tapering twigs. Leave
      // holes around the margins for sunlight to pass between branches.
      for (let i = 0; i < 13; i++) {
        const angle = (i - 6) * 0.139;
        const x = 64 + Math.sin(angle) * (47 + rnd() * 11), y = 19 + angle * angle * 39 + rnd() * 13;
        line(64, 120, x, y, 2, "#95ac9a");
        for (let j = 0; j < 9; j++) {
          const k = 0.15 + j * 0.106;
          const px = 64 + (x - 64) * k, py = 120 + (y - 120) * k;
          for (const side of [-1, 1]) {
            const a = angle + side * (0.54 + rnd() * 0.63) * (1 - k * 0.31);
            const r = (17 + rnd() * 9) * (1 - k * 0.29);
            if (t === TILE.needles) {
              line(px, py, px + Math.sin(a) * r, py - Math.cos(a) * r, 2.3 + rnd() * 1.8, rnd() < 0.42 ? "#b8d0c9" : "#f9ffea");
            } else if (t === TILE.flowers) bloom(px + side * (2 + rnd() * 7), py - rnd() * 6, r * 0.42);
            else leaf(px, py, a, r);
          }
        }
      }
    });
    tile(TILE.wood, () => {
      g.fillStyle = "#e1d6cf";
      g.fillRect(0, 0, size, size);
      for (let i = 0; i < 52; i++) {
        const x = rnd() * size, y = rnd() * 210 - 75;
        g.strokeStyle = i % 2 ? "#c39d92" : "#ffecd8";
        g.lineWidth = 0.6 + rnd() * 2.9;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 8, y + 35, x - 6, y + 46, x + 1, y + 78);
        g.stroke();
      }
      for (let i = 0; i < 50; i++) {
        const x = rnd() * size, y = rnd() * size;
        line(x, y, x + rnd() * 5 + 1, y - 0.5, 1.7, "#aa8982");
      }
    });
    // The cut-out sprays are downsampled into mip levels. Tint hidden
    // texels to avoid dark fringes along backlit leaves at long distances.
    g.save();
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = "rgba(229,246,216,0.024)";
    g.fillRect(0, 0, size * 3, size);
    g.restore();
    for (const t of [TILE.crown, TILE.blossom]) tile(t, () => {
      g.fillStyle = t === TILE.crown ? "#b9d4c5" : "#eea9c8";
      g.fillRect(0, 0, size, size);
      for (let i = 0; i < 240; i++) {
        const x = rnd() * size, y = rnd() * size;
        if (t === TILE.crown) leaf(x, y, rnd() * 2.7 - 1.35, 6 + rnd() * 12);
        else bloom(x, y, 1.4 + rnd() * 4);
      }
    });
  });
}
