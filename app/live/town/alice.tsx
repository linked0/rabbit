"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLANE, STEPS, UNSEEN, canvasTexture, m, type V3 } from "./art";
import { CrossBag, OUT, STRAP, strap } from "./bag";
import { sipOf } from "./body";
import { heightAt } from "./ground";
import { Vivi } from "./vivi";
import { SEAT, afoot, bag, held } from "./walk";

// 방문자 앨리스. 보통은 vivi.tsx 의 모델이 나오고, 그 파일을 받지 못하면 아래에서 코드로 빚은 앨리스가 대신 나온다.
// 코드로 빚은 앨리스 (jay, 2026-12-21: "a user is alice who explore the Jverse like wonderland", "more anime looking … currently the alice looks
// lego charactor"). 공과 원기둥을 쌓지 않고 모양을 직접 빚는다: 턱이 갸름한 얼굴에 눈을 그려 넣고, 머리카락은 끝이 뾰족한 가닥으로 흐르고,
// 치마에는 주름이 잡히고, 팔다리는 가늘어지면서 무릎과 팔꿈치가 굽는다. 받아 온 모델 파일은 없다. 대개 뒷모습이 보인다.

const HAIR = "#ffdb7d", STRAND = "#f3bf5c", GLOSS = "#fff6d6", DRESS = "#7cc1f7", BOW = "#4a8fe6", WHITE = "#ffffff", SKIN = "#ffe9dc", SHOE = "#5b4a6b";
const LINE = 0.013; // 선은 건물보다 훨씬 가늘게
/** 까만 선은 얼굴과 머리에서 무섭게 보인다. 색마다 그 색을 짙게 한 선을 쓴다. */
const edge = (c: string) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
const LINES: Record<string, THREE.Material> = { [HAIR]: edge("#b9782f"), [SKIN]: edge("#c98a74"), [DRESS]: edge("#3f73b5"), [BOW]: edge("#2a5aa3"), [WHITE]: edge("#8f9dbd"), [SHOE]: edge("#3a2f4a") };

/* ── shaping ── */

/** A surface through rings of points. `open` leaves the ring unjoined (an apron). It always faces outwards. */
function loft(rings: V3[][], open = false) {
  const n = rings[0].length, pos = rings.flat(2), idx: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < (open ? n - 1 : n); j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A round shape from a list of heights: [y, radius, depth ÷ width, z], top to bottom. */
const round = (profile: [number, number, number?, number?][], seg = 22) =>
  loft(profile.map(([y, r, flat = 1, z = 0]) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r * flat + z] as V3; })));
/** A lock of hair, or a ribbon: it follows a curve, `wide` across and `thick` through, and ends in a point unless `blunt`. */
function lock(path: V3[], wide: number, thick: number, blunt = false) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), n = 14, seg = 10, out = new THREE.Vector3(), side = new THREE.Vector3();
  return loft(Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, p = curve.getPoint(t), T = curve.getTangent(t);
    out.set(p.x, 0, p.z).addScaledVector(T, -out.dot(T)).normalize(); side.crossVectors(out, T).normalize();
    const k = blunt ? Math.min(1, 0.35 + t * 2) : Math.min(1, 0.5 + t * 2.4) * Math.pow(1 - t, 0.45);
    return Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return p.clone().addScaledVector(side, Math.sin(a) * wide * k).addScaledVector(out, Math.cos(a) * thick * k).toArray() as V3; });
  }));
}
/** The same surface pushed out along its normals: the ink line around it. */
function swell(g: THREE.BufferGeometry, by: number) {
  const s = g.clone(), p = s.attributes.position, n = s.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * by, p.getY(i) + n.getY(i) * by, p.getZ(i) + n.getZ(i) * by);
  return s;
}
type Shape = { g: THREE.BufferGeometry; line?: THREE.BufferGeometry };
const inked = (g: THREE.BufferGeometry | THREE.BufferGeometry[], by = LINE): Shape => { const one = Array.isArray(g) ? mergeGeometries(g)! : g; return { g: one, line: by ? swell(one, by) : undefined }; };

const D2R = Math.PI / 180;
/** How far out the skirt is at a height (0 waist … 1 hem) and an angle. The folds deepen towards the hem. */
const flare = (t: number, a: number) => 0.15 + 0.46 * Math.pow(Math.sin((t * Math.PI) / 2), 0.85) + 0.045 * Math.pow(t, 1.6) * Math.cos(a * 11);
const sheet = (from: number, to: number, out: number, span: number, hem = 0) => loft(Array.from({ length: 13 }, (_, i) => {
  const t = from + ((to - from) * i) / 12;
  return Array.from({ length: 45 }, (_, j) => { const a = -span + (2 * span * j) / 44, r = flare(t, a) + out + (hem && i > 10 ? 0.02 * Math.cos(a * 34) : 0); return [Math.sin(a) * r, 1.27 - t * 0.56, Math.cos(a) * r * 0.94] as V3; });
}), true);

/** A face with a narrow chin, and the part of it the features are drawn on. */
function faces() {
  const g = new THREE.SphereGeometry(1, 36, 28), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.pow(Math.max(0, -y), 1.7);
    uv.setXY(i, x / 2 + 0.5, y / 2 + 0.5); // 앞에서 본 자리 그대로 그림을 붙인다
    p.setXYZ(i, x * 0.345 * (1 - 0.36 * low), y * 0.375, z * 0.335 * (1 - 0.2 * low) + 0.03 * low);
  }
  g.computeVertexNormals();
  const front = swell(g, 0.004), all = [...g.index!.array], keep: number[] = [];
  for (let i = 0; i < all.length; i += 3) if ([0, 1, 2].every((k) => p.getZ(all[i + k]) > 0.06)) keep.push(all[i], all[i + 1], all[i + 2]);
  front.setIndex(keep);
  return { head: inked(g), front };
}

/** Large, soft eyes that fill with colour, a blush and a closed smile. `shut` is the blink. */
const drawFace = (shut: boolean) => canvasTexture(256, 256, (g) => {
  const oval = (x: number, y: number, a: number, b: number, c: string | CanvasGradient) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fillStyle = c; g.fill(); };
  const line = (c: string, w: number, f: () => void) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
  g.lineCap = "round"; g.lineJoin = "round";
  for (const k of [-1, 1]) {
    const x = 128 + k * 47, y = 150;
    if (shut) line("#7a4f3c", 5, () => { g.moveTo(x - 21, y + 4); g.quadraticCurveTo(x, y + 19, x + 21, y + 4); });
    else {
      oval(x, y, 21, 25, "#ffffff");
      const iris = g.createLinearGradient(0, y - 24, 0, y + 25); iris.addColorStop(0, "#2f64b8"); iris.addColorStop(0.45, "#4c9bee"); iris.addColorStop(1, "#b4efff");
      oval(x, y + 1, 18.5, 23.5, iris); oval(x, y, 8, 10.5, "#24407f");
      oval(x - 6, y - 9, 7, 7.5, "#ffffff"); oval(x + 7, y + 11, 3.8, 4, "#ffffff");
      line("#7a4f3c", 5.5, () => { g.moveTo(x - k * 20, y - 11); g.quadraticCurveTo(x - k * 5, y - 32, x + k * 18, y - 16); g.lineTo(x + k * 25, y - 14); });
    }
    line("#d9ab5c", 3.5, () => { g.moveTo(x - k * 14, y - 42); g.quadraticCurveTo(x + k * 3, y - 50, x + k * 20, y - 41); });
    oval(x + k * 15, y + 36, 14, 7, "rgba(255,140,158,.45)");
  }
  line("#d2756b", 4, () => { g.moveTo(115, 198); g.quadraticCurveTo(128, 211, 141, 198); });
});

/** Where this Alice's bag hangs: she is shorter than the model. */
const LOW: V3 = [-0.52, 1.1, -0.12];

function sculpt() {
  const { head, front } = faces();
  // 뒤로 기울인 덮개가 앞머리 선에서 목덜미까지 덮고, 그 위로 가닥이 흐른다
  const tilt = 34 * D2R, cap = new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, 100 * D2R).rotateX(-tilt).scale(0.39, 0.4, 0.4);
  const shine = 62 * D2R, gloss = loft([0, 1].map((i) => Array.from({ length: 40 }, (_, j) => { const u = (j / 39) * 2 - 1, a = Math.PI + u * shine, t = (33 + (i ? 1 : -1) * 2.6 * Math.sqrt(1 - u * u)) * D2R; return [Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)] as V3; })), true).rotateX(-tilt).scale(0.4, 0.41, 0.41);
  // 뒷머리는 한 덩어리로 흐른다. 아래로 갈수록 굵은 물결이 지고 끝은 둥글게 모인다. 앞쪽은 얼굴과 목 뒤에서 멈춘다
  const WAVES = 7, wave = (a: number) => Math.cos(a * WAVES), ends = (a: number) => 0.7 + 0.1 * Math.cos(a) + 0.055 * wave(a);
  const wide = (t: number, a: number) => (0.392 + 0.035 * Math.sin(t * Math.PI * 0.9) + 0.02 * t * wave(a)) * (t > 0.72 ? 1 - 0.62 * Math.pow((t - 0.72) / 0.28, 2.2) : 1);
  const mane = loft(Array.from({ length: 27 }, (_, i) => { const t = i / 26; return Array.from({ length: 84 }, (_, j) => {
    const a = (j / 84) * Math.PI * 2 - Math.PI, w = wide(t, a), y = 0.1 - t * (0.1 + ends(a)); // a = 0이 뒤쪽 한가운데
    return [-Math.sin(a) * w, y, Math.min(-Math.cos(a) * w * 0.98, 0.06 - 0.17 * Math.min(1, t * 2.4)) - 0.03 * t] as V3;
  }); }));
  const strands = mergeGeometries([-52, -26, 0, 26, 52].map((d) => { const a = d * D2R; return lock([0.1, 0.32, 0.54, 0.74].map((t) => { const w = wide(t, a) + 0.002; return [-Math.sin(a) * w, 0.1 - t * (0.1 + ends(a)), -Math.cos(a) * w * 0.98 - 0.03 * t] as V3; }), 0.011, 0.008); }))!;
  const bangs = ([[-60, 0.03, -0.02], [-31, 0.07, 0.03], [-2, 0.085, 0.04], [29, 0.07, -0.03], [60, 0.03, 0.02]] as const).map(([d, up, lean]) => { const a = d * D2R, x = Math.sin(a), z = Math.cos(a); return lock([[x * 0.1, 0.4, 0.06 + z * 0.06], [x * 0.29, 0.32, z * 0.3], [x * 0.38 + lean * 0.5, 0.19, z * 0.375], [x * 0.385 + lean, up, z * 0.365]], 0.125, 0.036); });
  const sides = [-1, 1].map((k) => lock([[k * 0.32, 0.22, 0.12], [k * 0.385, 0.02, 0.16], [k * 0.375, -0.2, 0.17], [k * 0.33, -0.42, 0.16]], 0.07, 0.05));
  // 리본의 고리: 매듭 쪽이 잘록하고 바깥이 부푼 모양 (매듭이 원점, 바깥이 +x)
  const loop = new THREE.SphereGeometry(0.5, 20, 14).translate(0.5, 0, 0), lp = loop.attributes.position;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i); lp.setXYZ(i, x, lp.getY(i) * (0.35 + 0.95 * x), lp.getZ(i) * (0.5 + 0.5 * x)); }
  loop.computeVertexNormals();
  const bow = (w: number, h: number, d: number, up: number) => [-1, 1].map((k) => { const g = loop.clone().scale(w, h, d).rotateZ(up); if (k < 0) g.rotateY(Math.PI); return g; });
  const tail = (k: number, path: V3[]) => lock(path.map(([x, y, z]) => [x * k, y, z] as V3), 0.055, 0.014, true);
  const limb = (r0: number, r1: number, len: number) => round([[r0 * 0.8, 0], [r0 * 0.5, r0 * 0.75], [0, r0], [-len * 0.5, (r0 + r1) / 2 + 0.003], [-len, r1], [-len - r1 * 0.6, r1 * 0.7], [-len - r1 * 0.85, 0]], 14);
  const shoe = new THREE.SphereGeometry(1, 18, 12).scale(0.07, 0.06, 0.125), sp = shoe.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) < -0.035) sp.setY(i, -0.035);
  shoe.computeVertexNormals();
  const torso = inked(round([[1.72, 0.05], [1.69, 0.1, 0.8], [1.64, 0.185, 0.7], [1.55, 0.2, 0.74], [1.44, 0.185, 0.78], [1.3, 0.14, 0.85], [1.22, 0.16, 0.9]])), skirt = inked(sheet(0, 1, 0, Math.PI));
  const points = [torso.g, skirt.g].flatMap((g) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)); });
  return {
    head, front, face: [drawFace(false), drawFace(true)].map((map) => new THREE.MeshToonMaterial({ map, gradientMap: STEPS, transparent: true, depthWrite: false })),
    cap: inked(cap), gloss, mane: inked(mane), strands, bangs: inked(bangs, 0.009), sides: inked(sides, 0.01),
    torso, strap: strap(points, [0.12, 1.69, 0], LOW),
    neck: inked(round([[1.86, 0.06], [1.66, 0.065]], 14)),
    skirt, frill: inked(sheet(0.86, 1.09, -0.012, Math.PI, 1), 0.014),
    apron: sheet(0.03, 0.8, 0.022, 50 * D2R, 1), edge: sheet(0.03, 0.83, 0.016, 53.5 * D2R, 1),
    bib: inked(round([[1.6, 0.02, 0.4, 0.09], [1.58, 0.1, 0.5, 0.1], [1.45, 0.115, 0.5, 0.105], [1.3, 0.1, 0.5, 0.085], [1.28, 0.02, 0.4, 0.08]], 18), 0.012),
    sash: inked(round([[1.325, 0.145, 0.86], [1.315, 0.165, 0.88], [1.245, 0.18, 0.9], [1.235, 0.16, 0.9]]), 0.014),
    waistBow: inked([...bow(0.31, 0.21, 0.12, 0.22), new THREE.SphereGeometry(0.052, 12, 10), ...[-1, 1].map((k) => tail(k, [[0.02, -0.02, -0.01], [0.07, -0.16, -0.17], [0.13, -0.32, -0.31], [0.17, -0.47, -0.39]]))].map((g) => { g.deleteAttribute("uv"); return g; }), 0.016),
    hairBow: inked([...bow(0.3, 0.25, 0.13, 0.42), new THREE.SphereGeometry(0.055, 12, 10)].map((g) => { g.deleteAttribute("uv"); return g; }), 0.012),
    shoulder: inked(new THREE.SphereGeometry(1, 16, 10).scale(0.075, 0.035, 0.125), 0.01),
    band: new THREE.TorusGeometry(1, 0.07, 8, 30, Math.PI).scale(0.4, 0.405, 0.4),
    puff: inked(round([[0.1, 0.02], [0.095, 0.07], [0.04, 0.125], [-0.03, 0.135], [-0.09, 0.105], [-0.115, 0.075]], 18)),
    cuff: inked(round([[-0.1, 0.075], [-0.11, 0.09], [-0.14, 0.09], [-0.15, 0.06]], 16), 0.012),
    upper: inked(limb(0.052, 0.042, 0.27)), fore: inked(limb(0.042, 0.031, 0.22)), hand: inked(new THREE.SphereGeometry(1, 14, 10).scale(0.036, 0.062, 0.045)),
    thigh: inked(limb(0.085, 0.066, 0.36)), shin: inked(limb(0.066, 0.043, 0.32)), shoe: inked(shoe), 
  };
}
let made: ReturnType<typeof sculpt> | null = null;

/** Skin keeps a little warmth of its own, so her face never turns grey in the shade. */
const skin = new THREE.MeshToonMaterial({ color: SKIN, gradientMap: STEPS, emissive: "#ff9d7a", emissiveIntensity: 0.16 });
/** One sculpted part and its line. */
const Bit = ({ s, c, at, r }: { s: Shape; c: string; at?: V3; r?: V3 }) => (
  <group position={at} rotation={r}><mesh geometry={s.g} material={c === SKIN ? skin : m(c)} castShadow />{s.line && <mesh geometry={s.line} material={LINES[c]} />}</group>
);

/** What a click on her has to hit: her outline and no more, so the door behind her can still be clicked beside her. */
const outline = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 14);
const OUTLINE = {
  model: outline([[0, 0], [0.17, 0], [0.19, 0.95], [0.5, 0.98], [0.46, 1.2], [0.36, 1.7], [0.3, 2], [0.32, 2.2], [0.3, 2.55], [0, 2.64]]),
  coded: outline([[0, 0], [0.21, 0], [0.21, 0.73], [0.65, 0.73], [0.52, 0.99], [0.21, 1.31], [0.31, 1.56], [0.42, 1.79], [0.44, 2.39], [0.29, 2.83], [0, 2.83]]),
};

/** Soft contact under her shoes. The slope is in world space, while the plane turns with Alice. */
function FootShade() {
  const ref = useRef<THREE.Mesh>(null);
  const normal = useMemo(() => new THREE.Vector3(), []);
  const shade = useMemo(() => canvasTexture(64, 64, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(31,27,60,.44)");
    fade.addColorStop(0.45, "rgba(31,27,60,.17)");
    fade.addColorStop(1, "rgba(31,27,60,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  }), []);
  useEffect(() => () => shade.dispose(), [shade]);
  useFrame(() => {
    const foot = ref.current, her = foot?.parent;
    if (!foot || !her) return;
    const { x, y, z } = her.position, rise = y - heightAt(x, z);
    // Don't project the shade through a chair or down from the lift.
    foot.visible = !her.userData.seated && !her.userData.carried && rise < 0.15;
    if (!foot.visible) return;
    foot.position.y = 0.085 - rise; // just above the paving, independent of her stride
    normal.set(heightAt(x - 0.5, z) - heightAt(x + 0.5, z), 1, heightAt(x, z - 0.5) - heightAt(x, z + 0.5));
    normal.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -her.rotation.y);
    foot.quaternion.setFromUnitVectors(Z_AXIS, normal);
  });
  return (
    <mesh ref={ref} geometry={PLANE} scale={[1.45, 1.12, 1]} raycast={() => null} renderOrder={2}>
      <meshBasicMaterial map={shade} transparent depthWrite={false} />
    </mesh>
  );
}
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/** Alice as the visitor. A click on her turns her round to show her face, and another turns her back (jay, 2026-12-21: "When click the
 *  charactor, make it turn around 180 degree which make me see the face"). */
export function Visitor({ body, calm, onTurn }: { body: RefObject<THREE.Group>; calm: boolean; onTurn: () => void }) {
  const [failed, setFailed] = useState(false), onFail = useCallback(() => setFailed(true), []);
  const point = (on: boolean) => { document.body.style.cursor = on ? "pointer" : ""; };
  return (
    <group ref={body}>
      <FootShade />
      {failed ? <Alice calm={calm} /> : <Vivi calm={calm} onFail={onFail} />}
      <CrossBag calm={calm} />
      <mesh geometry={failed ? OUTLINE.coded : OUTLINE.model} material={UNSEEN}
        onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onTurn(); }}
        onPointerOver={(e) => { e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </group>
  );
}

function Alice({ calm }: { calm: boolean }) {
  const a = useMemo(() => (made ??= sculpt()), []);
  const g = useRef<THREE.Group>(null), hair = useRef<THREE.Group>(null), skirt = useRef<THREE.Group>(null), face = useRef<THREE.Mesh>(null), joints = useRef<Record<string, THREE.Group | null>>({}), last = useRef({ x: 0, z: 0, t: 0, go: 0 });
  const grip = useRef<THREE.Group>(null), hang = useRef<THREE.Group>(null); // 카페에서 왼손에 든 것이 놓이는 자리, 크로스백이 끈에 매달리는 자리
  useEffect(() => { const o = grip.current, b = hang.current; held.grip = o; bag.hang = b; return () => { if (held.grip === o) held.grip = null; if (bag.hang === b) bag.hang = null; }; }, []);
  useFrame(({ clock }, raw) => {
    const p = g.current?.parent, l = last.current, dt = Math.min(raw, 0.1), now = calm ? 0 : clock.elapsedTime, j = joints.current;
    if (!p || (calm && !p.userData.seated && !g.current!.position.y)) return; // 움직임을 줄인 화면에서도 앉는 자세는 잡는다
    const seated = !!p.userData.seated, walking = afoot(p, l);
    l.go = calm ? 0 : THREE.MathUtils.damp(l.go, walking ? 1 : 0, 11, dt); l.t += dt * 11;
    const go = l.go, s = Math.sin(l.t), c = Math.cos(l.t), rest = Math.sin(now * 1.7);
    [1, -1].forEach((k) => {
      j[`hip${k}`]!.rotation.x = -k * s * 0.72 * go; j[`knee${k}`]!.rotation.x = Math.max(0, k * c) * 1.05 * go + 0.04; // 앞으로 나올 때 무릎이 굽는다
      j[`arm${k}`]!.rotation.x = k * s * 0.6 * go + 0.02 * rest; j[`elbow${k}`]!.rotation.x = -0.22 - 0.5 * go;
      if (seated) { j[`hip${k}`]!.rotation.x = -1.5; j[`knee${k}`]!.rotation.x = 1.5; j[`arm${k}`]!.rotation.x = -0.3; j[`elbow${k}`]!.rotation.x = -0.6; } // 카페 의자에 앉아 손을 무릎에
    });
    if (!seated) { j["arm-1"]!.rotation.x += (0.35 - j["arm-1"]!.rotation.x) * bag.lift; j["elbow-1"]!.rotation.x += (-0.75 - j["elbow-1"]!.rotation.x) * bag.lift; } // 돈이 오갈 때 가방에 손을 얹는다
    // 주문한 것이 손에 오면 왼손으로 들고, 가끔 입으로 가져간다. 든 것은 아래팔이 드는 만큼 거꾸로 돌려 똑바로 서 있게 하고, 마실 때만 입 쪽으로 기울인다
    const e = seated && held.how && !calm ? sipOf(now - held.since) : 0;
    if (seated && held.how) { j.arm1!.rotation.x = -0.45 - 0.55 * e; j.elbow1!.rotation.x = -0.9 - 1.5 * e; }
    if (grip.current) grip.current.rotation.x = -(held.how === "straw" ? 0.35 : 0.85) * e - j.arm1!.rotation.x - j.elbow1!.rotation.x;
    g.current!.position.y += ((seated ? -Math.max(0, 0.79 * 1.04 - SEAT - 0.04) : 0) - g.current!.position.y) * (calm ? 1 : Math.min(1, dt * 10));
    g.current!.rotation.set(0.09 * go, 0, s * 0.025 * go);
    hair.current!.rotation.set(-0.2 * go + Math.abs(c) * 0.07 * go + rest * 0.015, 0, -s * 0.06 * go + Math.sin(now * 1.1) * 0.012);
    skirt.current!.rotation.set(-0.05 * go, 0, -s * 0.05 * go);
    face.current!.material = a.face[!calm && now % 4.3 < 0.13 ? 1 : 0];
  });
  const joint = (k: string) => (el: THREE.Group | null) => { joints.current[k] = el; };
  return (
    <group ref={g} scale={1.04}>
      {[-1, 1].map((k) => (
        <group key={k} ref={joint(`hip${k}`)} position={[k * 0.095, 0.79, 0]}>
          <Bit s={a.thigh} c={WHITE} />
          <group ref={joint(`knee${k}`)} position={[0, -0.36, 0]}>
            <Bit s={a.shin} c={WHITE} /><Bit s={a.shoe} c={SHOE} at={[0, -0.375, 0.045]} />
          </group>
        </group>
      ))}
      <Bit s={a.neck} c={SKIN} /><Bit s={a.torso} c={DRESS} /><Bit s={a.bib} c={WHITE} />
      <group ref={skirt} position={[0, 1.27, 0]}><group position={[0, -1.27, 0]}>
        <Bit s={a.frill} c={WHITE} /><Bit s={a.skirt} c={DRESS} />
        <mesh geometry={a.edge} material={m("#a9b8d8")} /><mesh geometry={a.apron} material={m(WHITE)} />
        <Bit s={a.waistBow} c={WHITE} at={[0, 1.28, -0.19]} />
      </group></group>
      <Bit s={a.sash} c={WHITE} />
      <mesh geometry={a.strap} material={STRAP} castShadow /><group ref={hang} position={LOW} rotation={[0, OUT, 0]} />
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.215, 1.585, 0]} rotation={[0, 0, k * 0.26]}>
          <group ref={joint(`arm${k}`)}>
            <Bit s={a.upper} c={SKIN} at={[0, -0.08, 0]} />
            <group ref={joint(`elbow${k}`)} position={[0, -0.35, 0]} rotation={[-0.22, 0, 0]}><Bit s={a.fore} c={SKIN} /><Bit s={a.hand} c={SKIN} at={[0, -0.27, 0.005]} />{k > 0 && <group ref={grip} position={[-0.06, -0.29, 0]} />}</group>
            <Bit s={a.cuff} c={WHITE} /><Bit s={a.puff} c={DRESS} />
          </group>
          {/* 어깨의 앞치마 프릴 */}
          <Bit s={a.shoulder} c={WHITE} at={[-k * 0.05, 0.075, 0]} r={[0, 0, -k * 0.5]} />
        </group>
      ))}
      <group position={[0, 2.09, 0]}>
        <Bit s={a.head} c={SKIN} /><mesh ref={face} geometry={a.front} material={a.face[0]} />
        <Bit s={a.cap} c={HAIR} />
        <group ref={hair}><Bit s={a.mane} c={HAIR} /><mesh geometry={a.strands} material={m(STRAND)} /></group>
        <mesh geometry={a.gloss} material={m(GLOSS)} />
        <Bit s={a.sides} c={HAIR} /><Bit s={a.bangs} c={HAIR} />
        <mesh geometry={a.band} material={m(BOW)} position={[0, 0.005, 0.03]} rotation={[-0.12, 0, 0]} />
        <Bit s={a.hairBow} c={BOW} at={[0, 0.43, -0.02]} r={[-0.15, 0, 0]} />
      </group>
    </group>
  );
}
