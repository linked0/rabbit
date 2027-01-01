"use client";

import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { ALICE, JAY_KEY, agentName, colorOf, type Agent } from "@/lib/office/spec";
import { BOX, FONT, PLANE, Part, TUBE, canvasTexture, cut, fold, solid, type V3 } from "./art";
import { Kit, Words } from "./kit";
import { Seat } from "./chair";
import type { Pioneer } from "./pioneers";
import { AGORA, AGORA_NAME, JAY, chairsOf, onFloor, seatsOf } from "./places";
import { Sitter, figures } from "./sitters";
import { drawQuote, drawSketch, words, type Box } from "./sketch";
import { TOPICS_SHOWN, controls, noteOf, rowNote, topicPage, waiting, type Player } from "./talk";
import { TABLE } from "./walk";

// 아고라: 분수 오른쪽의 트인 둥근 바닥에서, 여러 회사의 AI 모델이 앨리스와 둥근 탁자에 둘러앉아 이야기한다 (jay, 2026-12-30: "we name the place where advisors is called
// agora", "탁자 같은데서 앉아서 하면 좋은데"). 이름표에는 지금 말하는 모델의 이름이 적힌다 ("이름을 그냥 모델명으로 해줘"). 자리는 places.ts, 앉은 이들은 sitters.tsx, 대화는 talk.ts.
//   - 에이전트를 누르면 그가 말한다. 앨리스를 누르면 앨리스의 말을 적는 칸이 열린다 (TownScene, bubble.tsx).
//   - 주제 목록 오른쪽 위의 단추로 질문을 더한다. 같은 칸이 열리고, 적은 질문이 새 주제가 된다 (jay, 2027-01-01: "아고라 주제 목록에 사용자가 질문을 추가할 수 있는 기능").
//   - 정보창은 게시판 하나다 ("너무 많은 정보창을 혼란을 주지", "차라리 아래의 패널을 없애고"). 이야기 전에는 주제 목록이고, 이야기가 시작되면 지금 하는 말의 그림이 그려진다
//     ("이야기가 시작되면 저 보드는 화자의 내용에 대한 다이어그램이 그려지면 좋을 듯"). 아래의 ◀ ▶ 는 목록에서는 주제를, 이야기에서는 말을 넘긴다. 폰에서는 화면 아래의 카드가 같은 일을 한다 (hud.tsx).
//   - 앨리스가 이 바닥에 멈춰 서거나 무엇이든 누르면, 앨리스는 의자에 앉고 카메라가 앞에 서서 모두를 한 화면에 담는다(agoraEye).

const STONE = "#f5ecdb", EDGE = "#dfcfb3", LINE = "#cdb798";
const { plan: PLAN } = AGORA, [TX, TZ] = PLAN.table; // 여기의 그림은 모두 아고라의 자리표에 그리고, 맨 아래 Agora 가 통째로 옮기고 돌린다

/** The camera in front of the table, as near as lets everybody at it and the board fit. On a tall phone the board is left out (the card at the bottom of the screen has all of it),
 *  and the camera looks lower, so that they sit above the card. */
export function agoraEye(aspect: number, fov: number) {
  const t = Math.tan((fov * Math.PI) / 360), tall = aspect < 0.9, back = Math.max(8.6, (tall ? 6.6 : 12.4) / (2 * t * aspect)), up = (back - 8.6) * 0.12;
  const [x, z] = onFloor(tall ? [TX, TZ - 0.1] : [0.9, -0.6]);
  return tall ? { x, z, y: 5.2 + up, back, tilt: 40 } : { x, z, y: 5 + up, back, tilt: 18 };
}

/** Over somebody's head, where the tail of the speech bubble points. The bubble measures itself again when this changes, so each spot stays the same object. */
const TOP: Record<Pioneer | "alice" | "robot", number> = { alice: 2.25, ada: 2.2, turing: 2.3, babbage: 2.72, robot: 2.1 };
const spots = new Map<string, V3>(), HIS: V3 = [JAY[0], 2.9, JAY[1]];
export function headOf(key: string, agents: Agent[]): V3 {
  if (key === JAY_KEY) return HIS;
  const i = key === ALICE.key ? 0 : Math.max(0, agents.findIndex((a) => a.key === key)) + 1, who = i ? figures(agents)[i - 1] ?? "robot" : "alice", id = `${i} ${agents.length} ${who}`, { x, z } = seatsOf(agents.length)[i];
  if (!spots.has(id)) spots.set(id, [x, TOP[who], z]);
  return spots.get(id)!;
}
export const toneOf = (key: string, agents: Agent[]) => (key === JAY_KEY ? "#c2410c" : colorOf(key === ALICE.key ? ALICE : agents.find((a) => a.key === key) ?? { key }, Math.max(0, agents.findIndex((a) => a.key === key))));
/** The speech bubble stays between these when it can: the open side on the left, and the board's edge on the right. */
export const BETWEEN = ([[-7, -2], [PLAN.board[0] - AGORA.board.w / 2 - 0.1, PLAN.board[1]]] as [number, number][]).map((p): V3 => { const [x, z] = onFloor(p); return [x, 4, z]; }) as [V3, V3];

/* ── the table ── */

const ROUND = new THREE.CylinderGeometry(1, 1, 1, 64), CLOTH = new THREE.CylinderGeometry(1.32, 1.24, 1, 64);
/** The card with a name on the table. The frame lights up while they speak or think. */
function Card({ text, at, w, h, color, on }: { text: string; at: V3; w: number; h: number; color: string; on: boolean }) {
  const map = useMemo(() => canvasTexture(w * 200, h * 200, (g) => {
    const W = w * 200, H = h * 200; g.fillStyle = on ? "#ffd84d" : "#fffaf0"; g.fillRect(0, 0, W, H); g.fillStyle = color; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 7); g.fill();
    let size = H * 0.62; do g.font = `800 ${size--}px ${FONT}`; while (g.measureText(text).width > W - 34 && size > 14);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff"; g.fillText(text, W / 2, H * 0.53);
  }), [text, w, h, color, on]);
  useEffect(() => () => map.dispose(), [map]);
  return <group position={at} rotation={[-0.42, 0, 0]}><Part c="#6b4a30" at={[0, h / 2, -0.03]} s={[w + 0.04, h + 0.02, 0.05]} /><mesh geometry={PLANE} position={[0, h / 2, 0]} scale={[w, h, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh></group>;
}

function Table({ player: { talk, now, thinking }, lang, close, still, onSpeak }: { player: Player; lang: Lang; close: boolean; still: boolean; onSpeak: (who: string) => void }) {
  const agents = talk?.agents ?? [], chairs = chairsOf(Math.max(agents.length, 3)), who = figures(agents), voice = thinking || (close && now >= 0 ? talk?.lines[now]?.key ?? "" : "");
  const speaker = chairs[voice === ALICE.key ? 0 : agents.findIndex((a) => a.key === voice) + 1], away = { x: TX + 0.6, z: TZ + 9 }; // away: 아무도 말하지 않을 때와 말하는 이가 보는 쪽, 화면 앞의 우리
  const cards = [{ key: ALICE.key, name: agentName(ALICE, lang), color: colorOf(ALICE, 0) }, ...agents.map((a, i) => ({ key: a.key, name: a.shown, color: colorOf(a, i) }))], w = agents.length > 3 ? 0.98 : 1.32;
  return (<>
    <group position={[TX, 0, TZ]}>
      <mesh geometry={ROUND} material={solid("#c9694a")} position={[0, 0.07, 0]} scale={[3, 0.03, 3]} receiveShadow /><mesh geometry={ROUND} material={solid("#f3dcae")} position={[0, 0.075, 0]} scale={[2.76, 0.03, 2.76]} receiveShadow />
      <mesh geometry={CLOTH} material={solid("#f7efe0")} position={[0, (TABLE - 0.1) / 2, 0]} scale={[1, TABLE - 0.1, 1]} castShadow receiveShadow /><mesh geometry={ROUND} material={solid("#5a7fb0")} position={[0, 0.16, 0]} scale={[1.265, 0.12, 1.265]} />
      <mesh geometry={ROUND} material={solid("#9a6a3f")} position={[0, TABLE - 0.06, 0]} scale={[AGORA.table.r, 0.12, AGORA.table.r]} castShadow receiveShadow /><mesh geometry={ROUND} material={solid("#b98350")} position={[0, TABLE - 0.005, 0]} scale={[AGORA.table.r - 0.09, 0.02, AGORA.table.r - 0.09]} receiveShadow />
      <group position={[0, TABLE, 0]}>
        <Kit id="agora table" puts={() => [{ p: "book_single", at: [0.5, 0, 1.22], r: 0.5, s: 0.62 }]} />
        <Part c="#fffdf6" at={[-0.34, 0.012, 1.16]} s={[0.5, 0.012, 0.36]} r={[0, 0.16, 0]} /><Part c="#fffdf6" at={[-0.1, 0.02, 1.08]} s={[0.5, 0.012, 0.36]} r={[0, -0.2, 0]} />
      </group>
    </group>
    <group position={[chairs[0].x, 0, chairs[0].z]} rotation={[0, chairs[0].heading, 0]}><Seat /></group>
    {agents.map((a, i) => <Sitter key={a.key} who={who[i]} chair={chairs[i + 1]} color={colorOf(a, i)} toward={!speaker || voice === a.key ? away : speaker} speaking={voice === a.key && !thinking} thinking={thinking === a.key} still={still} onPick={() => onSpeak(a.key)} />)}
    {cards.map(({ key, name, color }, i) => { const { x, z } = chairs[i], end = Math.abs(x - TX) > 1.8; return <Card key={key} text={name} color={color} on={voice === key} w={w} h={0.3} at={[TX + (x - TX) * (end ? 0.42 : 0.7), TABLE + 0.01, TZ + (end ? 0.62 : (z - TZ) * 0.3)]} />; })}
  </>);
}

/* ── the board ── */

const W = 760, H = Math.round((W * AGORA.board.h) / AGORA.board.w); // 게시판의 그림 (px)
const PREV: Box = { x: 24, y: H - 98, w: 224, h: 76 }, NEXT: Box = { ...PREV, x: W - 248 }, LIST: Box = { x: 24, y: 22, w: 250, h: 60 }, AGAIN: Box = { ...LIST, x: W - 274 }, NOTE: Box = { x: 30, y: H - 172, w: W - 60, h: 62 };
const ROWS = 92, STAGE: Box = { x: 26, y: 262, w: W - 52, h: NOTE.y - 262 - 14 };
const has = ({ x, y, w, h }: Box, px: number, py: number) => px >= x && px <= x + w && py >= y && py <= y + h;
type Button = { b: Box; label: string; on: boolean; gold: boolean; act: () => void };
type Row = { b: Box; id: number; no: number; title: string; note: string; on: boolean };

function Board({ player, owner, lang, onUse, onTopic }: { player: Player; owner: boolean; lang: Lang; onUse: () => void; onTopic: (id: number) => void }) {
  const { w, h, low } = AGORA.board, [x, z] = PLAN.board, turn = AGORA.board.turn - AGORA.turn, { talk, now, open, picked, thinking } = player, topics = talk?.topics ?? [], c = controls(player, owner, lang), line = open && !thinking ? talk?.lines[now] : undefined;
  const { page } = topicPage(topics, picked), step = Math.min(176, (NOTE.y - 8 - ROWS) / Math.max(3, Math.min(topics.length, TOPICS_SHOWN)));
  const rows: Row[] = open ? [] : topics.slice(page * TOPICS_SHOWN, (page + 1) * TOPICS_SHOWN).map((t, i) => ({ b: { x: 20, y: ROWS + i * step, w: W - 40, h: step - 14 }, id: t.id, no: t.no, title: t.title, note: rowNote(t, lang), on: t.id === picked }));
  const buttons: Button[] = [{ b: PREV, ...c.prev, gold: true }, { b: NEXT, ...c.next, gold: true }, ...(c.list ? [{ b: LIST, ...c.list, gold: false }] : []), ...(c.again ? [{ b: AGAIN, ...c.again, gold: false }] : []), ...(c.add ? [{ b: AGAIN, ...c.add, gold: false }] : [])];
  const speaker = thinking ? { name: thinking === ALICE.key ? agentName(ALICE, lang) : talk?.agents.find((a) => a.key === thinking)?.shown ?? thinking, tone: toneOf(thinking, talk?.agents ?? []), aim: "" } : line && { name: line.who, tone: toneOf(line.key, talk!.agents), aim: line.aim };
  const key = JSON.stringify({ open, rows, buttons, count: c.count, note: noteOf(player, owner, lang), topic: talk ? `${talk.no}. ${talk.title}` : "", speaker, sketch: line?.sketch, text: line?.text, wait: waiting(player, lang) });
  const map = useMemo(() => canvasTexture(W, H, (g) => {
    const f = JSON.parse(key) as { open: boolean; rows: Row[]; buttons: Button[]; count: string; note: string; topic: string; speaker?: { name: string; tone: string; aim: string }; sketch?: Parameters<typeof drawSketch>[2] | null; text?: string; wait: string };
    const font = (size: number) => { g.font = `800 ${size}px ${FONT}`; g.textAlign = "left"; g.textBaseline = "middle"; };
    const cell = ({ x, y, w, h }: Box, fill: string, edge: string, line: number) => { g.beginPath(); g.roundRect(x, y, w, h, 16); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = line; g.stroke(); };
    g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H);
    for (const { b, label, on, gold } of f.buttons) { cell(b, !on ? "#222b42" : gold ? "#ffd84d" : "#33456f", !on ? "#2c3753" : gold ? "#ffd84d" : "#5b6fa3", 2); words(g, label, { x: b.x + 8, y: b.y, w: b.w - 16, h: b.h }, gold ? 36 : 30, { color: !on ? "#5d6a88" : gold ? "#2b2430" : "#ffffff" }); }
    words(g, f.count, { x: PREV.x + PREV.w + 8, y: PREV.y, w: NEXT.x - PREV.x - PREV.w - 16, h: PREV.h }, 36); words(g, f.note, NOTE, 26, { color: "#a9b8d6" });
    if (!f.open) {
      font(44); g.fillStyle = "#ffd84d"; g.fillText(pick(lang, "주제 목록", "Topics"), 30, 50);
      for (const { b, no, title, note, on } of f.rows) {
        cell(b, on ? "#33456f" : "#263150", on ? "#ffd84d" : "#3d4b70", on ? 5 : 2); font(28); const right = g.measureText(note).width; g.fillStyle = "#9fb0cf"; g.fillText(note, b.x + b.w - 24 - right, b.y + b.h / 2);
        font(33); g.fillStyle = "#ffffff"; const text = fold(g, `${no}. ${title}`, b.w - 74 - right, 3); text.forEach((l, k) => g.fillText(l, b.x + 24, b.y + b.h / 2 + (k - (text.length - 1) / 2) * 40));
      }
      return;
    }
    words(g, f.topic, { x: 30, y: 92, w: W - 60, h: 36 }, 28, { align: "left", color: "#a9b8d6", least: 20 });
    if (f.speaker) { g.beginPath(); g.arc(44, 156, 13, 0, Math.PI * 2); g.fillStyle = f.speaker.tone; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.stroke(); font(28); const { aim } = f.speaker, tag = aim ? g.measureText(aim).width + 32 : 0; font(36); g.fillStyle = "#ffd84d"; const name = cut(g, f.speaker.name, W - 124 - tag); g.fillText(name, 70, 157);
      if (aim) { const at = 70 + g.measureText(name).width + 18; g.beginPath(); g.roundRect(at, 135, tag, 44, 22); g.fillStyle = "#33456f"; g.fill(); font(28); g.fillStyle = "#cbd7f0"; g.fillText(aim, at + 16, 158); } }
    if (f.sketch) { words(g, pick(lang, f.sketch.title.ko, f.sketch.title.en), { x: 30, y: 186, w: W - 60, h: 66 }, 42, { least: 28 }); drawSketch(g, STAGE, f.sketch, lang, f.speaker?.tone ?? "#8ea2cc"); }
    else if (f.text) drawQuote(g, { ...STAGE, y: 190, h: STAGE.y + STAGE.h - 190 }, f.text, f.speaker?.tone ?? "#8ea2cc");
    else words(g, f.wait, { x: 60, y: 190, w: W - 120, h: STAGE.y + STAGE.h - 190 }, 40, { color: "#cbd7f0" });
  }), [key, lang]);
  useEffect(() => () => map.dispose(), [map]);
  /** What a point on the board does, or nothing. */
  const under = (e: ThreeEvent<MouseEvent | PointerEvent>): (() => void) | undefined => {
    const px = (e.uv?.x ?? 0) * W, py = (1 - (e.uv?.y ?? 1)) * H, button = buttons.find((x) => has(x.b, px, py)), row = rows.find((r) => has(r.b, px, py));
    return button ? (button.on ? () => { onUse(); button.act(); } : undefined) : row && (() => onTopic(row.id));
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
const FLOOR = { disc: new THREE.CircleGeometry(AGORA.r, 72).rotateX(-Math.PI / 2), rim: ring(AGORA.r - 0.3, AGORA.r) };
const GABLE = (() => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.lineTo(0, 1); s.lineTo(-1, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })();
const ROOF = 4.2; // 기둥 위 들보의 높이
const ASIDE = { solid: true, front: true, w: AGORA.r * 2, d: AGORA.r * 2 };

/** The four columns behind the table with the beams on them, and the name over the middle. */
function Colonnade({ lang }: { lang: Lang }) {
  const cs = PLAN.columns;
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

/** `close` is set while the camera stands in front of them. `onSpeak` is a click on an agent, `onTopic` one on a topic, and `onUse` comes before any other button of the board. */
export function Agora({ player, owner, lang, close, still, onSpeak, onTopic, onUse }: {
  player: Player; owner: boolean; lang: Lang; close: boolean; still: boolean; onSpeak: (who: string) => void; onTopic: (id: number) => void; onUse: () => void;
}) {
  return (<>
    <group position={[AGORA.at[0], 0, AGORA.at[1]]}>
      <mesh geometry={FLOOR.disc} material={solid("#f1e4cc")} position={[0, 0.065, 0]} receiveShadow /><mesh geometry={FLOOR.rim} material={solid(LINE)} position={[0, 0.075, 0]} receiveShadow />
    </group>
    {/* 땅 위로 솟은 것은 이 둘레의 문을 마주 볼 때 비켜 준다 (TownScene 의 solids) */}
    <group position={[AGORA.at[0], 0, AGORA.at[1]]} userData={ASIDE}><group rotation={[0, AGORA.turn, 0]}>
    <Colonnade lang={lang} />
    <Table player={player} lang={lang} close={close} still={still} onSpeak={onSpeak} />
    <Board player={player} owner={owner} lang={lang} onUse={onUse} onTopic={onTopic} />
    </group></group>
  </>);
}
