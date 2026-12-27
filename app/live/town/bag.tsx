"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit, solid, type V3 } from "./art";
import { TABLE, bag, wrap } from "./walk";

// 앨리스의 미니백이자 지갑 (jay, 2026-12-27: "앨리스 배에서 코인이 나오는 모습이 이상한데, 그냥 지갑을 하나 들고 다니는건 어때?", "약간 미니백같은거"). 늘 오른손에
// 들고 다닌다. 돈이 오갈 때는 팔을 들어 뚜껑을 열고, 동전은 그 안에서 나오고 그 안으로 들어간다 (coins.tsx). 카페에 앉으면 두 손을 써야 하니 탁자에 내려놓는다.

/** The bag hangs from its origin, the top of its handle. `x` is its width, `z` its front. All in metres. */
const TOP = -0.14, TALL = 0.25, DEEP = 0.13, FLAP = 0.13; // 몸통의 윗면, 몸통의 높이와 두께, 뚜껑의 반 너비
/** Where it stands on a café table, from her chair (to her left, forward): the far corner, clear of her cup and plate. */
const PUT: V3 = [-0.35, TABLE - TOP + TALL, 1.17], PUT_TURN = 0.5;
const OPEN = -1.95, SWING = 0.16; // 뚜껑이 젖혀지는 각도, 손이 움직이는 만큼 뒤처져 흔들리는 정도

/** A plate with round corners, narrower at the top, and soft edges. */
function slab(top: number, bottom: number, h: number, deep: number, r: number, soft: number) {
  const s = new THREE.Shape(), t = top - soft, b = bottom - soft, y = -h + soft;
  s.moveTo(-t, -soft); s.lineTo(t, -soft); s.lineTo(b, y + r); s.quadraticCurveTo(b, y, b - r, y); s.lineTo(-b + r, y); s.quadraticCurveTo(-b, y, -b, y + r); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: deep - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 4, curveSegments: 10 });
  return g.translate(0, 0, -deep / 2 + soft);
}
const make = () => ({
  body: slab(0.155, 0.185, TALL, DEEP, 0.06, 0.022).translate(0, TOP, 0),
  seam: new THREE.BoxGeometry(0.33, 0.014, DEEP + 0.008).translate(0, TOP - TALL + 0.045, 0),
  // 뚜껑은 몸통 뒤쪽 위 모서리에 달려 있다. 원점이 그 경첩이다
  flap: mergeGeometries([slab(FLAP, FLAP, DEEP + 0.026, 0.02, 0.01, 0.006).rotateX(-Math.PI / 2).translate(0, 0.008, 0), slab(FLAP, FLAP, 0.145, 0.02, 0.1, 0.006).translate(0, 0.016, DEEP + 0.012)])!,
  clasp: new THREE.CylinderGeometry(0.027, 0.027, 0.016, 20).rotateX(Math.PI / 2).translate(0, -0.095, DEEP + 0.028),
  handle: new THREE.TorusGeometry(0.135, 0.0125, 10, 26, Math.PI).translate(0, -0.135, 0),
  rings: mergeGeometries([-1, 1].map((k) => new THREE.SphereGeometry(0.02, 12, 8).translate(k * 0.135, TOP + 0.002, 0)))!,
  inside: new THREE.BoxGeometry(0.25, 0.004, DEEP - 0.035).translate(0, TOP + 0.002, 0),
  money: mergeGeometries([[-0.07, 0.01], [0, -0.014], [0.068, 0.012]].map(([x, z], i) => new THREE.CylinderGeometry(0.034, 0.034, 0.012, 18).rotateX(0.25 - i * 0.2).rotateZ(i * 0.25 - 0.2).translate(x, TOP + 0.012, z)))!,
});
let made: ReturnType<typeof make> | null = null;

const v = new THREE.Vector3(), way = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** The bag, drawn in Alice's own frame: in her hand (`bag.hand`, which whichever Alice is drawn puts there), or on the table while she sits. */
export function MiniBag({ calm }: { calm: boolean }) {
  const a = useMemo(() => (made ??= make()), []), g = useRef<THREE.Group>(null), flap = useRef<THREE.Group>(null), money = useRef<THREE.Group>(null);
  const s = useRef({ down: 0, turn: -Math.PI / 2, swing: 0, z: 0, new: true });
  useFrame((_, raw) => {
    const o = g.current, her = o?.parent, x = s.current, dt = Math.min(raw, 0.05), to = (speed: number) => (calm || x.new ? 1 : Math.min(1, dt * speed));
    if (!o || !her || !(o.visible = !!bag.hand)) return;
    x.down += ((her.userData.seated ? 1 : 0) - x.down) * to(9);
    bag.lift += ((bag.open ? 1 : 0) - bag.lift) * to(9);
    bag.hand!.getWorldPosition(v); her.worldToLocal(v);
    // 손잡이가 손 안에 놓인 방향으로 가방이 돌고, 무게 때문에 늘 아래로 늘어진다. 팔이 앞뒤로 움직이면 조금 늦게 따라온다
    way.set(0, 0, 1).applyQuaternion(bag.hand!.getWorldQuaternion(q).premultiply(her.getWorldQuaternion(q2).invert()));
    if (Math.hypot(way.x, way.z) > 0.3) x.turn += wrap(Math.atan2(-way.z, way.x) - x.turn) * to(12);
    const speed = x.new || !dt ? 0 : (v.z - x.z) / dt; x.z = v.z;
    x.swing += (Math.max(-0.5, Math.min(0.5, -speed * SWING)) - x.swing) * to(9);
    x.new = false;
    o.position.set(v.x + (PUT[0] - v.x) * x.down, v.y + (PUT[1] - v.y) * x.down, v.z + (PUT[2] - v.z) * x.down);
    o.rotation.set(0, x.turn + wrap(PUT_TURN - x.turn) * x.down, calm ? 0 : x.swing * (1 - x.down), "YXZ");
    flap.current!.rotation.x = OPEN * bag.lift; money.current!.visible = bag.lift > 0.1; // 닫힌 뚜껑 위로 동전이 비어져 나오지 않게
    o.updateWorldMatrix(false, false); o.localToWorld(v.set(0, TOP + 0.02, 0)); Object.assign(bag.mouth, { x: v.x, y: v.y, z: v.z });
  });
  const paint = (geometry: THREE.BufferGeometry, material: THREE.Material) => <mesh geometry={geometry} material={material} castShadow raycast={() => null} />;
  return (
    <group ref={g} visible={false}>
      {paint(a.body, solid("#ff8fa3"))}{paint(a.seam, solid("#fff3e4"))}{paint(a.handle, solid("#d94f6b"))}{paint(a.rings, solid("#f5b301"))}
      {paint(a.inside, solid("#7a2f42"))}<group ref={money}>{paint(a.money, lit("#ffd84d"))}</group>
      <group ref={flap} position={[0, TOP, -DEEP / 2]}>{paint(a.flap, solid("#f0637d"))}{paint(a.clasp, lit("#ffc928"))}</group>
    </group>
  );
}
