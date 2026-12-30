"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { ALICE, JAY_KEY, agentName, colorOf, type Agent, type Vendor } from "@/lib/office/spec";
import { BOX, FONT, PLANE, Part, Pill, TUBE, canvasTexture, cut, fold, lit, solid, type V3 } from "./art";
import { Kit, Words } from "./kit";
import { Bot, Handle } from "./people";
import { AGORA, AGORA_NAME, JAY } from "./places";
import type { Player, Talk } from "./talk";

// 아고라: 분수 오른쪽의 트인 둥근 바닥에 여러 회사의 AI 모델이 조언자로 선다 (jay, 2026-12-30: "you create an advisor place like the image", "we name the place where advisors
// is called agora"). 손그림에 적힌 대로 이름에 회사 이름이 들어가고, 받침과 이름표, 로봇의 색이 회사마다 다르다. 자리는 places.ts, 대화는 talk.ts, 화면 아래의 막대는 hud.tsx.
//   - 조언자를 누르면 그가 말한다. 앨리스를 누르면 앨리스가 말한다 (TownScene).
//   - 오른쪽의 작은 게시판에 주제가 적혀 있고, 그 아래 ◀ ▶ 로 지난 말을 다시 본다 ("the agora have a small board that list our previous topics", "replayed by prev/next button").
//   - 앨리스가 이 바닥에 멈춰 서거나 무엇이든 누르면 카메라가 앞에 서서 모두를 한 화면에 담는다(agoraEye).

const STONE = "#f5ecdb", EDGE = "#dfcfb3", LINE = "#cdb798";
const PLINTH = 0.36, BIG = 1.35; // 받침의 높이와 조언자의 크기: 광장의 다른 로봇보다 크다
/** The company in an advisor's name: over the head from afar, and on the buttons of a phone, where four whole names don't fit in a row. */
export const COMPANY: Record<Vendor, string> = { claude: "Claude", openai: "OpenAI", qwen: "Qwen" };
const [CX, CZ] = AGORA.at;

/** The camera in front of the advisors, as near as lets all of them, Alice and the board fit. On a tall phone the board is left out (its topics are in a list there),
 *  and the camera looks lower, so that the advisors stand above the words and the buttons at the bottom of the screen. */
export function agoraEye(aspect: number, fov: number) {
  const t = Math.tan((fov * Math.PI) / 360), tall = aspect < 0.9, back = Math.max(10.4, (tall ? 9.8 : 17) / (2 * t * aspect));
  return { x: CX + (tall ? -0.6 : 1.2), z: CZ - 1.2, y: 4.5 + (back - 10.4) * 0.1, back, tilt: tall ? 21 : 7 };
}
const EYE_AT: [number, number] = [CX + 1, CZ + 8.2]; // 조언자들이 바라보는 쪽

/** Over somebody's head, where the tail of the speech bubble points. The bubble measures itself again when this changes, so each stays the same object. */
const HEADS = AGORA.seats.map(([x, z]): V3 => [x, PLINTH + 2.42 * BIG, z]), HER: V3 = [AGORA.stand[0], 2.35, AGORA.stand[1]], HIS: V3 = [JAY[0], 2.9, JAY[1]];
export const headOf = (key: string, agents: Agent[]): V3 => (key === ALICE.key ? HER : key === JAY_KEY ? HIS : HEADS[Math.max(0, agents.findIndex((a) => a.key === key))] ?? HEADS[0]);
export const toneOf = (key: string, agents: Agent[]) => (key === JAY_KEY ? "#c2410c" : colorOf(key === ALICE.key ? ALICE : agents.find((a) => a.key === key) ?? { key }, Math.max(0, agents.findIndex((a) => a.key === key))));
/** The speech bubble stays between these when it can: the open side on the left, and the board's edge on the right. */
export const BETWEEN: [V3, V3] = [[CX - 7, 4, CZ - 2], [AGORA.board.at[0] - 1.75, 4, AGORA.board.at[1]]];

/* ── the advisors ── */

function Advisor({ agent, i, lang, close, speaking, thinking, still, onPick }: { agent: Agent; i: number; lang: Lang; close: boolean; speaking: boolean; thinking: boolean; still: boolean; onPick: () => void }) {
  const [x, z] = AGORA.seats[i], color = colorOf(agent, i), sway = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { const g = sway.current; if (g) g.rotation.z = (speaking || thinking) && !still ? Math.sin(clock.elapsedTime * (thinking ? 7 : 3.4)) * 0.035 : 0; });
  return (
    <group position={[x, 0, z]} rotation={[0, Math.atan2(EYE_AT[0] - x, EYE_AT[1] - z) * 0.7, 0]}>
      <Part g={TUBE} c={EDGE} at={[0, 0.09, 0]} s={[1.34, 0.18, 1.34]} /><Part g={TUBE} c={STONE} at={[0, PLINTH / 2, 0]} s={[1.14, PLINTH, 1.14]} />
      <Part g={TUBE} mat={speaking || thinking ? lit("#ffd84d") : solid(color)} at={[0, PLINTH - 0.05, 0]} s={[1.18, 0.09, 1.18]} />
      <group ref={sway} position={[0, PLINTH, 0]} scale={BIG}><Bot color={color} /></group>
      <Words text={agentName(agent, lang)} at={[0, 0.34, 1.32]} r={[-0.5, 0, 0]} w={2.5} h={0.46} bg={color} />
      {/* 멀리서는 머리 위의 회사 이름이 보인다. 가까이 서면 이름표가 있으니 물러난다 */}
      {!close && <Pill text={agent.by ? COMPANY[agent.by] : agentName(agent, lang)} at={[0, PLINTH + 2.75 * BIG, 0]} h={0.9} bg={color} fg="#ffffff" near={6} />}
      <Handle onPick={onPick} w={2.1} h={3.9} />
    </group>
  );
}

/* ── the board ── */

const W = 700, H = 700, TOP = 92, NAV = 100, SHOWN = 4; // 게시판의 그림 (px). 한꺼번에 적는 주제는 넷, 전부는 아고라 페이지에 있다
const BACK = [24, 236], NEXT = [464, 676]; // ◀ 와 ▶ 의 왼쪽과 오른쪽 끝
/** The latest topics, or the ones from the picked topic on when it is older than those. */
const listed = ({ topics, id }: Talk) => { const at = topics.findIndex((t) => t.id === id), from = Math.max(0, topics.length - SHOWN); return topics.slice(at < 0 ? from : Math.min(from, at)).slice(0, SHOWN); };
const tall = (n: number) => Math.min(150, (H - TOP - NAV - 16) / Math.max(1, n));

function Board({ player, lang, onTopic, onStep }: { player: Player; lang: Lang; onTopic: (id: number) => void; onStep: (by: number) => void }) {
  const { talk, now } = player, { at: [x, z], turn, w, h, low } = AGORA.board, rows = talk ? listed(talk) : [], n = talk?.lines.length ?? 0;
  const key = JSON.stringify([rows.map((t) => [t.id, t.no, t.title, t.turns]), talk?.id, now, n]);
  const map = useMemo(() => canvasTexture(W, H, (g) => {
    const [list, id, pos, all] = JSON.parse(key) as [[number, number, string, number][], number, number, number], font = (size: number) => { g.font = `800 ${size}px ${FONT}`; };
    const cell = (x0: number, y: number, w0: number, h0: number, on: boolean, fill = on ? "#33456f" : "#263150") => { g.beginPath(); g.roundRect(x0, y, w0, h0, 16); g.fillStyle = fill; g.fill(); g.strokeStyle = on ? "#ffd84d" : "#3d4b70"; g.lineWidth = on ? 5 : 2; g.stroke(); };
    g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H); g.textBaseline = "middle";
    font(42); g.fillStyle = "#ffd84d"; g.fillText(pick(lang, "이야기한 주제", "Our topics"), 28, 48);
    const step = tall(list.length);
    list.forEach(([tid, no, title, turns], i) => {
      const y = TOP + i * step; cell(18, y, W - 36, step - 14, tid === id);
      font(30); const count = String(turns), right = g.measureText(count).width; g.fillStyle = "#9fb0cf"; g.fillText(count, W - 42 - right, y + (step - 14) / 2);
      g.fillStyle = "#ffffff"; const text = fold(g, `${no}. ${title}`, W - 110 - right, 3);
      text.forEach((l, k) => g.fillText(l, 40, y + (step - 14) / 2 + (k - (text.length - 1) / 2) * 37));
    });
    const y = H - NAV, off = [pos <= 0, pos >= all - 1];
    [BACK, NEXT].forEach(([a, b], i) => {
      cell(a, y, b - a, NAV - 22, false, off[i] ? "#222b42" : "#ffd84d"); font(34); g.textAlign = "center"; g.fillStyle = off[i] ? "#5d6a88" : "#2b2430";
      g.fillText(i ? pick(lang, "다음 ▶", "Next ▶") : pick(lang, "◀ 이전", "◀ Prev"), (a + b) / 2, y + (NAV - 22) / 2);
    });
    font(36); g.fillStyle = "#ffffff"; g.fillText(cut(g, `${pos + 1} / ${all}`, NEXT[0] - BACK[1] - 20), W / 2, y + (NAV - 22) / 2);
  }), [key, lang]);
  useEffect(() => () => map.dispose(), [map]);
  /** What a point on the board does, or nothing. */
  const under = (e: ThreeEvent<MouseEvent | PointerEvent>): (() => void) | undefined => {
    const px = (e.uv?.x ?? 0) * W, py = (1 - (e.uv?.y ?? 1)) * H;
    if (py > H - NAV) return px > BACK[0] && px < BACK[1] && now > 0 ? () => onStep(-1) : px > NEXT[0] && px < NEXT[1] && now < n - 1 ? () => onStep(1) : undefined;
    const i = Math.floor((py - TOP) / tall(rows.length)); return rows[i] && py > TOP ? () => onTopic(rows[i].id) : undefined;
  };
  const top = low + h;
  return (
    <group position={[x, 0, z]} rotation={[0, turn, 0]}>
      {[-1, 1].map((k) => <Part key={k} c="#6b4a30" at={[k * (w / 2 - 0.1), (top + 0.25) / 2, -0.2]} s={[0.24, top + 0.25, 0.24]} />)}
      <Part c="#8a5a36" at={[0, low + h / 2, -0.08]} s={[w + 0.34, h + 0.34, 0.16]} /><Part c="#c98d52" at={[0, low + h / 2, -0.03]} s={[w + 0.14, h + 0.14, 0.12]} />
      <mesh geometry={PLANE} position={[0, low + h / 2, 0.04]} scale={[w, h, 1]}
        onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); under(e)?.(); }}
        onPointerMove={(e) => { e.stopPropagation(); document.body.style.cursor = under(e) ? "pointer" : ""; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      <Part c="#b5533a" at={[0, top + 0.36, -0.1]} s={[w + 0.8, 0.18, 0.7]} r={[0.14, 0, 0]} />
    </group>
  );
}

/* ── the place ── */

const ring = (r0: number, r1: number) => new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2);
const FLOOR = { disc: new THREE.CircleGeometry(AGORA.r, 72).rotateX(-Math.PI / 2), rim: ring(AGORA.r - 0.3, AGORA.r), inner: ring(4.1, 4.25), heart: new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), eye: ring(1.5, 1.66) };
const GABLE = (() => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.lineTo(0, 1); s.lineTo(-1, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })();
const ROOF = 4.2; // 기둥 위 들보의 높이
const ASIDE = { solid: true, front: true, w: AGORA.r * 2, d: AGORA.r * 2 };

/** The four columns behind the advisors with the beams on them, and the name over the middle. */
function Colonnade({ lang }: { lang: Lang }) {
  const cs = AGORA.columns;
  return (<>
    {cs.map(([x, z]) => (
      <group key={x} position={[x, 0, z]}>
        <Part c={EDGE} at={[0, 0.13, 0]} s={[0.98, 0.26, 0.98]} /><Part g={TUBE} c={STONE} at={[0, ROOF / 2, 0]} s={[0.34, ROOF, 0.34]} />
        <Part g={TUBE} c={EDGE} at={[0, 0.36, 0]} s={[0.42, 0.2, 0.42]} /><Part g={TUBE} c={EDGE} at={[0, ROOF - 0.32, 0]} s={[0.42, 0.14, 0.42]} /><Part c={EDGE} at={[0, ROOF - 0.12, 0]} s={[0.94, 0.24, 0.94]} />
      </group>
    ))}
    {cs.slice(1).map(([x, z], i) => { const [a, b] = cs[i], dx = x - a, dz = z - b; return <Part key={x} g={BOX} c={STONE} at={[(x + a) / 2, ROOF + 0.26, (z + b) / 2]} s={[Math.hypot(dx, dz) + 0.62, 0.52, 0.72]} r={[0, -Math.atan2(dz, dx), 0]} />; })}
    <Part g={GABLE} c="#c9694a" at={[(cs[1][0] + cs[2][0]) / 2, ROOF + 0.52, cs[1][1]]} s={[2.6, 1.05, 0.9]} />
    <Words text={pick(lang, AGORA_NAME.ko, "AGORA")} at={[(cs[1][0] + cs[2][0]) / 2, ROOF + 0.26, cs[1][1] + 0.38]} w={2.5} h={0.5} bg="#3b3340" fg="#ffd84d" />
  </>);
}

/** `close` is set while the camera stands in front of them. `onSpeak` is a click on an advisor, and the board has the topics and ◀ ▶. */
export function Agora({ player, lang, close, still, onSpeak, onTopic, onStep }: {
  player: Player; lang: Lang; close: boolean; still: boolean; onSpeak: (who: string) => void; onTopic: (id: number) => void; onStep: (by: number) => void;
}) {
  const { talk, now, thinking } = player, agents = talk?.agents ?? [], cur = close && !thinking ? talk?.lines[now]?.key : undefined;
  return (<>
    <group position={[CX, 0, CZ]}>
      <mesh geometry={FLOOR.disc} material={solid("#f1e4cc")} position={[0, 0.065, 0]} receiveShadow /><mesh geometry={FLOOR.rim} material={solid(LINE)} position={[0, 0.075, 0]} receiveShadow />
      <mesh geometry={FLOOR.inner} material={solid(LINE)} position={[0, 0.075, 0]} receiveShadow /><mesh geometry={FLOOR.heart} material={solid("#c9694a")} position={[0, 0.075, 0]} receiveShadow /><mesh geometry={FLOOR.eye} material={solid(LINE)} position={[0, 0.08, 0]} receiveShadow />
    </group>
    {/* 땅 위로 솟은 것은 이 둘레의 문(증권거래소)을 마주 볼 때 비켜 준다 (TownScene 의 solids) */}
    <group position={[CX, 0, CZ]} userData={ASIDE}><group position={[-CX, 0, -CZ]}>
    <Colonnade lang={lang} />
    {agents.slice(0, AGORA.seats.length).map((a, i) => <Advisor key={a.key} agent={a} i={i} lang={lang} close={close} speaking={cur === a.key} thinking={thinking === a.key} still={still} onPick={() => onSpeak(a.key)} />)}
    {/* 비어 있는 자리에는 화분을 놓는다. 그 자리는 늘 막혀 있다 (places.ts) */}
    {AGORA.seats.slice(Math.max(agents.length, 3)).map(([x, z]) => <group key={x} position={[x, 0.06, z]}><Kit id="agora pot" puts={() => [{ p: "potted", at: [0, 0, 0], s: 6.4, lift: 1.3 }]} /></group>)}
    <Board player={player} lang={lang} onTopic={onTopic} onStep={onStep} />
    </group></group>
  </>);
}
