import * as THREE from "three";
import type { VRM } from "@pixiv/three-vrm";

// 아고라의 탁자에 앉는 AI 에이전트들의 차림 (jay, 2026-12-30: "컴퓨터 과학쪽으로 유명한 인물 에셋을 가져다 쓰면 안되나?", "좀 전문가 이미지가 없을까?").
// 살아 있거나 떠난 지 오래되지 않은 사람은 쓰지 않는다: 공개된 곳에서 그 얼굴이 AI 가 만든 말을 하게 된다. 그래서 떠난 지 70년이 넘은 컴퓨터 과학의 선구자
// 셋의 차림을 한 만화 인물이다. 이름표에는 말하는 모델의 이름만 적는다. 몸과 옷은 자유 이용(CC0) 모델을 고친 것이고 (scripts/town-people.py),
// 머리와 얼굴에 얹는 것(올림머리, 안경, 콧수염, 모자)은 여기서 빚는다. 치수는 모델 파일의 것이다 (m, 앞이 -z).

export type Pioneer = "ada" | "turing" | "babbage";
export const PIONEERS: Record<Pioneer, { file: string; tall: number }> = {
  ada: { file: "/live/town/ada.vrm", tall: 2.6 }, // 에이다 러브레이스
  turing: { file: "/live/town/turing.vrm", tall: 2.85 }, // 앨런 튜링
  babbage: { file: "/live/town/babbage.vrm", tall: 2.85 }, // 찰스 배비지
};
const HEAD = 0.9; // 머리를 조금 줄이면 학생이 아니라 어른으로 보인다

const paint = (color: string) => new THREE.MeshLambertMaterial({ color });
const ball = new THREE.SphereGeometry(1, 20, 14);
type V3 = [number, number, number];
function put(g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, at: V3, s: V3 | number = 1, r: V3 = [0, 0, 0]) {
  const o = new THREE.Mesh(geo, mat); o.position.set(...at); o.rotation.set(...r); if (typeof s === "number") o.scale.setScalar(s); else o.scale.set(...s); o.castShadow = true; g.add(o); return o;
}
/** Glasses in front of eyes at height `y`, `x` to each side: `rx` by `ry` lenses, `ear` where the temples end. */
function glasses(g: THREE.Group, { x, y, z, rx, ry, ear }: { x: number; y: number; z: number; rx: number; ry: number; ear: V3 }, color: string) {
  const wire = paint(color), rim = new THREE.TorusGeometry(1, 0.09, 8, 28), pane = new THREE.MeshBasicMaterial({ color: "#e8f4ff", transparent: true, opacity: 0.16, depthWrite: false });
  for (const k of [-1, 1]) {
    put(g, rim, wire, [k * x, y, z], [rx, ry, 0.026]); put(g, new THREE.CircleGeometry(1, 24), pane, [k * x, y, z], [rx, ry, 1], [0, Math.PI, 0]);
    const a = new THREE.Vector3(k * (x + rx), y + 0.004, z), b = new THREE.Vector3(k * ear[0], ear[1], ear[2]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.0018, 6), wire));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-x + rx, y, z), new THREE.Vector3(0, y + 0.006, z - 0.004), new THREE.Vector3(x - rx, y, z)), 8, 0.0018, 6), wire));
}

const WEAR: Record<Pioneer, (g: THREE.Group) => void> = {
  ada(g) {
    const hair = paint("#3d2620");
    put(g, ball, hair, [0, 1.565, 0.115], [0.062, 0.056, 0.05]); put(g, new THREE.TorusGeometry(0.052, 0.011, 8, 24), paint("#e8b04a"), [0, 1.562, 0.09], 1, [0.12, 0, 0]); // 올림머리와 끈
    glasses(g, { x: 0.034, y: 1.478, z: -0.113, rx: 0.03, ry: 0.025, ear: [0.1, 1.485, -0.01] }, "#b98a3a");
  },
  turing(g) { glasses(g, { x: 0.034, y: 1.737, z: -0.13, rx: 0.029, ry: 0.021, ear: [0.1, 1.745, -0.02] }, "#3a2c26"); },
  babbage(g) {
    const silver = paint("#e9e7ee"), felt = paint("#26232d");
    put(g, new THREE.CylinderGeometry(0.128, 0.12, 0.17, 32), felt, [0, 1.93, 0.004], [0.96, 1, 1.06], [0.06, 0, 0]); put(g, new THREE.CylinderGeometry(0.176, 0.176, 0.009, 36), felt, [0, 1.846, 0.002], [0.94, 1, 1.05], [0.06, 0, 0]);
    put(g, new THREE.CylinderGeometry(0.1245, 0.1235, 0.032, 32), paint("#6d4ae0"), [0, 1.868, 0.003], [0.96, 1, 1.06], [0.06, 0, 0]);
    for (const k of [-1, 1]) {
      put(g, ball, silver, [k * 0.017, 1.697, -0.121], [0.021, 0.0062, 0.0065], [0, k * 0.25, k * -0.22]); put(g, ball, silver, [k * 0.037, 1.691, -0.112], [0.009, 0.0045, 0.005], [0, k * 0.4, k * 0.35]); // 콧수염
      put(g, ball, silver, [k * 0.083, 1.717, -0.038], [0.011, 0.043, 0.02], [0.25, 0, k * -0.12]); // 구레나룻
    }
    glasses(g, { x: 0.034, y: 1.737, z: -0.13, rx: 0.027, ry: 0.026, ear: [0.1, 1.745, -0.02] }, "#c9a24a");
  },
};

/** Puts on somebody what goes on their head. Once for a model, before it moves: the pieces then go with the head. */
export function dress(vrm: VRM, who: Pioneer) {
  const g = new THREE.Group(), head = vrm.humanoid.getRawBoneNode("head");
  if (!head) return;
  WEAR[who](g); vrm.scene.add(g); vrm.scene.updateMatrixWorld(true); head.attach(g); head.scale.setScalar(HEAD);
}
