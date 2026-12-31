"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from "@pixiv/three-vrm";
import type { Agent, Vendor } from "@/lib/office/spec";
import { council } from "./body";
import type { GuestKey } from "./guests";
import { Seat } from "./chair";
import { Bot, Handle, heightOf, once, shadows, useFile } from "./people";
import { PIONEERS, dress, type Pioneer } from "./pioneers";
import { SEAT, wrap, type Seat as Chair } from "./walk";

// 아고라의 탁자에 앉아 이야기하는 에이전트들 (jay, 2026-12-30: "탁자 같은데서 앉아서 하면 좋은데"). 회사마다 한 사람이고, 생김새는 pioneers.ts, 몸짓은 body.ts 의 council 이다.
// 말하는 이는 오른손을 들고 입을 움직이고, 나머지는 그쪽으로 고개를 돌린다. 회사가 없거나 같은 회사의 둘째인 이는 로봇이 앉는다.
// 카페의 네 사람(guests.ts)도 같은 몸짓으로 앉아 있다. 이들은 만화풍이 아니라 나이 든 사람의 모습이다 (jay, 2026-12-31: "The characters you suggested are so young and … don't look like the
// philosophers"). scripts/town-sages.py 가 MakeHuman 의 무료(CC0) 몸과 옷으로 지어서, 옷을 갈아입히는 pioneers.ts 를 거치지 않는다.

type Body = { vrm: VRM; drop: number };
const LOOKS: Record<Vendor, Pioneer> = { claude: "ada", openai: "turing", qwen: "babbage" };
type Figure = Pioneer | GuestKey;
const PEOPLE: Record<Figure, { file: string; tall: number }> = {
  ...PIONEERS,
  host: { file: "/live/town/host.vrm", tall: 2.8 }, nietzsche: { file: "/live/town/nietzsche.vrm", tall: 2.8 }, confucius: { file: "/live/town/confucius.vrm", tall: 2.85 }, zhuangzi: { file: "/live/town/zhuangzi.vrm", tall: 2.7 },
};
const FILES = Object.fromEntries(Object.entries(PEOPLE).map(([who, { file, tall }]) => [who, once(async (): Promise<Body> => {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(file)).userData.vrm as VRM, k = tall / heightOf(vrm.scene);
  VRMUtils.rotateVRM0(vrm); if (who in PIONEERS) dress(vrm, who as Pioneer); shadows(vrm.scene); vrm.scene.scale.setScalar(k); vrm.scene.updateMatrixWorld(true);
  return { vrm, drop: (vrm.humanoid.getNormalizedBoneNode("hips")?.getWorldPosition(new THREE.Vector3()).y ?? 1.5) - SEAT - 0.08 };
}, true)])) as Record<Figure, () => Promise<Body>>;

/** Which figure each agent has, in the order they sit. Every figure is there only once. */
export function figures(agents: Pick<Agent, "by">[]): (Pioneer | null)[] {
  const used = new Set<Pioneer>();
  return agents.map(({ by }) => { const who = by && LOOKS[by]; if (!who || used.has(who)) return null; used.add(who); return who; });
}

type Mood = { speaking: boolean; thinking: boolean; still: boolean };
/** Somebody sitting on `chair`, drawn at the origin of the group that stands there. */
export function Person({ who, chair, toward, speaking, thinking, still }: { who: Figure; chair: Chair; toward: { x: number; z: number } } & Mood) {
  const body = useFile(FILES[who]), me = useRef({ say: 0, look: 0, think: 0, sat: false, off: who.length * 1.7 }), g = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }, raw) => {
    if (!body || !g.current) return;
    const { vrm } = body, s = me.current, dt = Math.min(raw, 0.05), now = still ? 0 : clock.elapsedTime + s.off, k = still ? 1 : Math.min(1, dt * 5);
    if (Math.hypot(chair.x - camera.position.x, chair.z - camera.position.z) > 45 && s.say < 0.01 && s.sat) return; // 멀리서는 움직임이 보이지 않는다. 처음 한 번은 멀어도 앉힌다: 그러지 않으면 두 팔을 벌리고 서 있는 처음 자세로 남는다
    s.sat = true;
    s.say += ((speaking ? 1 : 0) - s.say) * k; s.think += ((thinking ? 1 : 0) - s.think) * k; s.look += (wrap(Math.atan2(toward.x - chair.x, toward.z - chair.z) - chair.heading) - s.look) * k;
    council((b, x, y = 0, z = 0) => { vrm.humanoid.getNormalizedBoneNode(b as VRMHumanBoneName)?.rotation.set(x, y, z); }, now, s.say, s.look, s.think);
    const face = vrm.expressionManager;
    face?.setValue("relaxed", 0.4); face?.setValue("aa", still ? 0 : s.say * Math.abs(Math.sin(now * 8.3)) * 0.6); face?.setValue("blink", still ? 0 : Math.max(0, 1 - Math.abs((now % 4.1) - 0.09) / 0.08));
    vrm.update(still ? 0 : dt);
  });
  return <group ref={g} position={[0, body ? -body.drop : 0, 0]}>{body && <primitive object={body.vrm.scene} />}</group>;
}

/** One agent on their chair. `toward` is where they look: at whoever is speaking. A click on them calls `onPick`. */
export function Sitter({ who, chair, color, toward, onPick, ...mood }: { who: Pioneer | null; chair: Chair; color: string; toward: { x: number; z: number }; onPick: () => void } & Mood) {
  return (
    <group position={[chair.x, 0, chair.z]} rotation={[0, chair.heading, 0]}>
      {who ? <><Person who={who} chair={chair} toward={toward} {...mood} /><Seat /></> : <Bot color={color} seated />}
      <Handle onPick={onPick} w={1.3} h={who === "babbage" ? 2.7 : 2.3} />
    </group>
  );
}
