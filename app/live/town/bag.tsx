"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit, solid, type V3 } from "./art";
import { bag } from "./walk";

// 앨리스의 크로스백이자 지갑 (jay, 2026-12-27: "앨리스 배에서 코인이 나오는 모습이 이상한데, 그냥 지갑을 하나 들고 다니는건 어때?", "약간 미니백같은거", 같은 날 "저런 백말고 크로스백에
// 낫지 않을까?"). 끈이 왼쪽 어깨를 넘어 오른쪽 골반까지 몸에 붙어 내려오고, 두 손은 늘 비어 있다. 돈이 오갈 때는 오른손으로 뚜껑을 열고, 동전은 그 안에서 나오고 그 안으로 들어간다 (coins.tsx).

/** The bag hangs from its origin, the middle between the two rings its strap ends in. `x` is its width, `z` its front. All in metres. */
const TOP = -0.03, TALL = 0.2, DEEP = 0.1, FLAP = 0.112, RING = 0.122; // 몸통의 윗면, 몸통의 높이와 두께, 뚜껑의 반 너비, 가운데에서 고리까지
const OPEN = -1.95, BOUNCE = 0.13; // 뚜껑이 젖혀지는 각도, 걸을 때 골반에서 들썩이는 정도
/** Where the strap goes over her left shoulder, and where the bag hangs: at her right hip, a little behind her hand, its front turned out and a little back. */
export const OVER: V3 = [0.115, 2.2, -0.02], HIP: V3 = [-0.425, 1.5, -0.1], OUT = -1.78;

/** A plate with round corners, narrower at the top, and soft edges. */
function slab(top: number, bottom: number, h: number, deep: number, r: number, soft: number) {
  const s = new THREE.Shape(), t = top - soft, b = bottom - soft, y = -h + soft;
  s.moveTo(-t, -soft); s.lineTo(t, -soft); s.lineTo(b, y + r); s.quadraticCurveTo(b, y, b - r, y); s.lineTo(-b + r, y); s.quadraticCurveTo(-b, y, -b, y + r); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: deep - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 4, curveSegments: 10 });
  return g.translate(0, 0, -deep / 2 + soft);
}
const make = () => ({
  body: slab(0.13, 0.15, TALL, DEEP, 0.055, 0.02).translate(0, TOP, 0),
  seam: new THREE.BoxGeometry(0.262, 0.012, DEEP + 0.008).translate(0, TOP - TALL + 0.04, 0),
  // 뚜껑은 몸통 뒤쪽 위 모서리에 달려 있다. 원점이 그 경첩이다
  flap: mergeGeometries([slab(FLAP, FLAP, DEEP + 0.026, 0.02, 0.01, 0.006).rotateX(-Math.PI / 2).translate(0, 0.008, 0), slab(FLAP, FLAP, 0.12, 0.02, 0.085, 0.006).translate(0, 0.016, DEEP + 0.012)])!,
  clasp: new THREE.CylinderGeometry(0.024, 0.024, 0.016, 20).rotateX(Math.PI / 2).translate(0, -0.076, DEEP + 0.028),
  rings: mergeGeometries([-1, 1].map((k) => new THREE.TorusGeometry(0.021, 0.0065, 8, 18).rotateY(Math.PI / 2).translate(k * RING, TOP + 0.016, 0)))!,
  inside: new THREE.BoxGeometry(0.21, 0.004, DEEP - 0.03).translate(0, TOP + 0.002, 0),
  money: mergeGeometries([[-0.06, 0.008], [0, -0.01], [0.058, 0.01]].map(([x, z], i) => new THREE.CylinderGeometry(0.03, 0.03, 0.011, 18).rotateX(0.25 - i * 0.2).rotateZ(i * 0.25 - 0.2).translate(x, TOP + 0.011, z)))!,
});
let made: ReturnType<typeof make> | null = null;

/** The strap: from the bag's front ring up across her chest, over her left shoulder and down her back to the other ring, as tight as a string around `body`
 *  (points on her clothes, without her arms, in the same frame as `over` and `hip`). */
export function strap(body: THREE.Vector3[], over: V3 = OVER, hip: V3 = HIP, out = OUT) {
  const O = new THREE.Vector3(...over), H = new THREE.Vector3(...hip), along = new THREE.Vector3(Math.cos(out), 0, -Math.sin(out)); // 고리 둘을 잇는 방향 (가방의 x)
  const up = O.clone().sub(H); up.addScaledVector(along, -up.dot(along)).normalize();
  const flat = along.clone().cross(up), WIDE = 0.021, THICK = 0.006; // 끈이 놓이는 평면에서 떨어지는 쪽, 끈의 반 너비와 반 두께
  // 그 평면 가까이에 있는 몸의 점들을 평면에 눕혀, 고리 둘과 함께 감싸는 볼록한 테두리를 구한다. 팽팽한 끈은 그 테두리를 따라간다
  const near = body.map((p) => p.clone().sub(H)).filter((p) => Math.abs(p.dot(flat)) < WIDE + 0.012 && p.dot(up) > 0.05).map((p) => [p.dot(along), p.dot(up)] as [number, number]);
  const pts = [...near, [-RING, 0], [RING, 0]].sort((a, b) => a[0] - b[0] || a[1] - b[1]) as [number, number][], turn = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = (l: [number, number][]) => { const h: [number, number][] = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half(pts.slice().reverse())], first = hull.findIndex((p) => p[1] === 0 && p[0] === RING), ring = [...hull.slice(first), ...hull.slice(0, first)]; // 앞 고리에서 시작해 뒤 고리에서 끝난다
  const line = new THREE.CatmullRomCurve3(ring.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal"), N = 56, pos: number[] = [], idx: number[] = [], t = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    line.getPointAt(i / N, q); line.getTangentAt(i / N, t);
    const [nx, ny] = [t.y, -t.x], lift = 0.004 + THICK; // 바깥쪽
    // 네 면이 저마다 제 꼭짓점을 가져 모서리가 살아 있다
    for (const [a, b] of [[-1, 1], [1, 1], [1, 1], [1, -1], [1, -1], [-1, -1], [-1, -1], [-1, 1]]) { const o = lift + b * THICK; pos.push(...H.clone().addScaledVector(along, q.x + nx * o).addScaledVector(up, q.y + ny * o).addScaledVector(flat, a * WIDE).toArray()); }
    if (i < N) for (let f = 0; f < 4; f++) { const a = i * 8 + f * 2, b = a + 1, c = a + 8, d = b + 8; idx.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const STRAP = solid("#d94f6b");

const v = new THREE.Vector3(), way = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** The bag, drawn in Alice's own frame at the end of the strap she wears (`bag.hang`, which whichever Alice is drawn puts there). */
export function CrossBag({ calm }: { calm: boolean }) {
  const a = useMemo(() => (made ??= make()), []), g = useRef<THREE.Group>(null), flap = useRef<THREE.Group>(null), money = useRef<THREE.Group>(null), s = useRef({ x: 0, z: 0, go: 0, t: 0 });
  useFrame((_, raw) => {
    const o = g.current, her = o?.parent, x = s.current, dt = Math.min(raw, 0.05), to = (speed: number) => (calm ? 1 : Math.min(1, dt * speed));
    if (!o || !her || !(o.visible = !!bag.hang)) return;
    bag.lift += ((bag.open ? 1 : 0) - bag.lift) * to(9);
    bag.hang!.getWorldPosition(v); her.worldToLocal(v); o.position.copy(v);
    way.set(0, 0, 1).applyQuaternion(bag.hang!.getWorldQuaternion(q).premultiply(her.getWorldQuaternion(q2).invert()));
    const running = !her.userData.seated && Math.hypot(her.position.x - x.x, her.position.z - x.z) > 0.004; x.x = her.position.x; x.z = her.position.z;
    x.go += ((running && !calm ? 1 : 0) - x.go) * to(9); x.t += dt * 11; // 걸음(vivi.tsx)과 같은 빠르기
    o.rotation.set(-Math.abs(Math.sin(x.t)) * BOUNCE * x.go, Math.atan2(way.x, way.z), Math.cos(x.t) * BOUNCE * 0.5 * x.go, "YXZ"); // 한 걸음마다 골반에서 떴다가 내려앉는다
    flap.current!.rotation.x = OPEN * bag.lift; money.current!.visible = bag.lift > 0.1; // 닫힌 뚜껑 위로 동전이 비어져 나오지 않게
    o.updateWorldMatrix(false, false); o.localToWorld(v.set(0, TOP + 0.02, 0)); Object.assign(bag.mouth, { x: v.x, y: v.y, z: v.z });
  });
  const paint = (geometry: THREE.BufferGeometry, material: THREE.Material) => <mesh geometry={geometry} material={material} castShadow raycast={() => null} />;
  return (
    <group ref={g} visible={false}>
      {paint(a.body, solid("#ff8fa3"))}{paint(a.seam, solid("#fff3e4"))}{paint(a.rings, solid("#f5b301"))}
      {paint(a.inside, solid("#7a2f42"))}<group ref={money}>{paint(a.money, lit("#ffd84d"))}</group>
      <group ref={flap} position={[0, TOP, -DEEP / 2]}>{paint(a.flap, solid("#f0637d"))}{paint(a.clasp, lit("#ffc928"))}</group>
    </group>
  );
}
