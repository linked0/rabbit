import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import * as THREE from "three";
import { COLS, ROWS, behind, rabbitGeometry } from "../app/live/town/pixel";

// The rabbit on Alice's shoulder (app/live/town/pixel.ts): the picture from the front, and a back of its own.
const g = rabbitGeometry(), pos = g.getAttribute("position"), col = g.getAttribute("color");
/** What is seen from the front (+1) or the back (-1): the colour of the nearest face at the middle of each cell. */
function seen(dir: 1 | -1) {
  const out = new Map<string, { z: number; hex: string }>();
  for (let i = 0; i < pos.count; i += 4) {
    const z = pos.getZ(i); if (Math.abs(pos.getZ(i + 2) - z) > 1e-6) continue; // 앞이나 뒤를 보는 면만
    const c = Math.round(((pos.getX(i) + pos.getX(i + 2)) / 2) * ROWS + (COLS - 1) / 2), r = Math.round((ROWS - 1) / 2 - ((pos.getY(i) + pos.getY(i + 2)) / 2) * ROWS), k = `${c},${r}`, was = out.get(k);
    if (!was || z * dir > was.z * dir) out.set(k, { z, hex: new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString() });
  }
  return out;
}

/** The pixels of an 8-bit RGBA PNG, 4 bytes each. */
function pixels(path: string) {
  const f = readFileSync(path), idat: Buffer[] = []; let width = 0, height = 0;
  for (let at = 8; at < f.length; ) {
    const n = f.readUInt32BE(at), kind = f.toString("latin1", at + 4, at + 8), body = f.subarray(at + 8, at + 8 + n); at += n + 12;
    if (kind === "IHDR") { width = body.readUInt32BE(0); height = body.readUInt32BE(4); assert.deepEqual([...body.subarray(8, 13)], [8, 6, 0, 0, 0]); }
    if (kind === "IDAT") idat.push(body);
  }
  const raw = inflateSync(Buffer.concat(idat)), row = width * 4, data = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < row; x++) {
    const o = y * row + x, a = x > 3 ? data[o - 4] : 0, b = y ? data[o - row] : 0, c = x > 3 && y ? data[o - row - 4] : 0, how = raw[y * (row + 1)], p = a + b - c, [pa, pb, pc] = [a, b, c].map((v) => Math.abs(p - v));
    data[o] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][how];
  }
  return { data, width, height };
}

test("from the front it is the picture, cell for cell", () => {
  const { data, width, height } = pixels("public/jayi/rabbit-front.png"), front = seen(1), s = width / COLS;
  assert.equal(s, height / ROWS);
  let filled = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = (Math.floor((r + 0.5) * s) * width + Math.floor((c + 0.5) * s)) * 4, has = data[i + 3] > 127, cell = front.get(`${c},${r}`);
    assert.equal(!!cell, has, `cell ${c},${r}`);
    if (has) { filled++; assert.equal(cell!.hex, Buffer.from(data.subarray(i, i + 3)).toString("hex"), `colour of ${c},${r}`); }
  }
  assert.ok(filled > 500);
});

test("from behind there is no face and no bubble, only fur and a tail", () => {
  const face = ["fff7ed", "1e1b4b", "ffffff", "f472b6"].map((h) => new THREE.Color(`#${h}`).multiplyScalar(0.94).getHexString()), pale = [...seen(-1)].filter(([, v]) => face.includes(v.hex)).map(([k]) => k.split(",").map(Number));
  assert.ok(pale.length >= 12 && pale.length <= 30, `the tail: ${pale.length} cells`);
  for (const [c, r] of pale) assert.ok(c >= 13 && c <= 19 && r >= 31 && r <= 37, `pale cell at ${c},${r}`);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) assert.ok(!"JKLM".includes(behind(c, r)));
});

test("it is as big as the picture, 39 cells by 23, and round rather than flat", () => {
  g.computeBoundingBox(); const s = g.boundingBox!.getSize(new THREE.Vector3());
  assert.ok(Math.abs(s.y - 39 / ROWS) < 1e-6 && Math.abs(s.x - 23 / ROWS) < 1e-6 && s.z > 0.3 && s.z < 0.5, `${s.x} ${s.y} ${s.z}`);
  assert.ok(g.index!.count / 3 < 16000, `${g.index!.count / 3} triangles`);
});
