"use client";

import { useEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { ALICE, JAY_KEY, agentName, colorOf, type Agent } from "@/lib/office/spec";
import { FONT, PLANE, Part, canvasTexture, cut, fold, solid, type V3 } from "./art";
import { Kit, Words } from "./kit";
import { Seat } from "./chair";
import type { Pioneer } from "./pioneers";
import { AGORA, AGORA_ICON, AGORA_NAME, JAY, chairsOf, onFloor, seatsOf } from "./places";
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

const LINE = "#cdb798";
const { plan: PLAN } = AGORA, [TX, TZ] = PLAN.table; // 여기의 그림은 모두 아고라의 자리표에 그리고, 맨 아래 Agora 가 통째로 옮기고 돌린다

/** The camera in front of the table, as near as lets everybody at it and the big board behind them fit. On a tall phone the board is left out (the card at the bottom of the screen has all of it),
 *  and the camera looks lower, so that they sit above the card. */
export function agoraEye(aspect: number, fov: number) {
  const t = Math.tan((fov * Math.PI) / 360), tall = aspect < 0.9, back = tall ? Math.max(8.6, 6.6 / (2 * t * aspect)) : Math.max(11.6, 16.6 / (2 * t * aspect)), up = (back - 8.6) * 0.12;
  const [x, z] = onFloor(tall ? [TX, TZ - 0.1] : [-0.6, TZ]);
  return tall ? { x, z, y: 5.2 + up, back, tilt: 40 } : { x, z, y: 5.6 + (back - 11.6) * 0.1, back, tilt: 5 };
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
/** The speech bubble stays between these when it can: the open side on the left, and the middle of the board, where the picture of a talk starts, on the right. */
export const BETWEEN = ([[-11, PLAN.board[1]], [-1.15, PLAN.board[1]]] as [number, number][]).map((p): V3 => { const [x, z] = onFloor(p); return [x, 4, z]; }) as [V3, V3];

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

// 2026-12-26 부터 이 자리에 있던 안내판의 모양 그대로다 (jay, 2027-01-01: "저 안내판을 없애고 그 자리에 아고라 주제 목록을 보여줘", "질문 목록을 안내판 형태에 그대로 적용하면 좋을것 같아"): 높은 기둥 둘 위에 넓은 판이
// 걸리고 기와지붕이 덮는다. 목록은 판 전체를 쓴다. 이야기가 시작되면 왼쪽에는 주제만 남고(그 앞에 말풍선이 뜬다), 오른쪽에 지금 하는 말의 그림이 그려진다.
const W = 1240, H = Math.round((W * AGORA.board.h) / AGORA.board.w), SPLIT = 486; // 판의 그림 (px), SPLIT: 이야기할 때 오른쪽 칸이 시작하는 곳
const PREV: Box = { x: 28, y: H - 96, w: 260, h: 72 }, NEXT: Box = { ...PREV, x: W - 288 }, AGAIN: Box = { x: W - 318, y: 24, w: 290, h: 64 }, NOTE: Box = { x: 310, y: H - 54, w: W - 620, h: 36 }, COUNT: Box = { x: 310, y: H - 100, w: W - 620, h: 46 };
const TALK = { prev: { x: SPLIT + 14, y: H - 96, w: 216, h: 72 }, next: { x: W - 244, y: H - 96, w: 216, h: 72 }, list: { x: SPLIT + 14, y: 24, w: 250, h: 58 }, again: { x: W - 278, y: 24, w: 250, h: 58 }, count: { x: SPLIT + 238, y: H - 96, w: W - 244 - SPLIT - 246, h: 72 }, note: { x: SPLIT + 20, y: H - 158, w: W - SPLIT - 54, h: 54 } } satisfies Record<string, Box>;
const ROWS = 112, STAGE: Box = { x: SPLIT + 18, y: 232, w: W - SPLIT - 50, h: TALK.note.y - 232 - 10 };
const has = ({ x, y, w, h }: Box, px: number, py: number) => px >= x && px <= x + w && py >= y && py <= y + h;
type Button = { b: Box; label: string; on: boolean; gold: boolean; act: () => void };
type Row = { b: Box; id: number; no: number; title: string; note: string; on: boolean };

function Board({ player, owner, lang, onUse, onTopic }: { player: Player; owner: boolean; lang: Lang; onUse: () => void; onTopic: (id: number) => void }) {
  const { w, h, low } = AGORA.board, [x, z] = PLAN.board, turn = AGORA.board.turn - AGORA.turn, { talk, now, open, picked, thinking } = player, topics = talk?.topics ?? [], c = controls(player, owner, lang), line = open && !thinking ? talk?.lines[now] : undefined;
  const { page } = topicPage(topics, picked), step = Math.min(150, (COUNT.y - 10 - ROWS) / Math.max(3, Math.min(topics.length, TOPICS_SHOWN)));
  const rows: Row[] = open ? [] : topics.slice(page * TOPICS_SHOWN, (page + 1) * TOPICS_SHOWN).map((t, i) => ({ b: { x: 28, y: ROWS + i * step, w: W - 56, h: step - 14 }, id: t.id, no: t.no, title: t.title, note: rowNote(t, lang), on: t.id === picked }));
  const buttons: Button[] = [{ b: open ? TALK.prev : PREV, ...c.prev, gold: true }, { b: open ? TALK.next : NEXT, ...c.next, gold: true }, ...(c.list ? [{ b: TALK.list, ...c.list, gold: false }] : []), ...(c.again ? [{ b: TALK.again, ...c.again, gold: false }] : []), ...(c.add ? [{ b: AGAIN, ...c.add, gold: false }] : [])];
  const speaker = thinking ? { name: thinking === ALICE.key ? agentName(ALICE, lang) : talk?.agents.find((a) => a.key === thinking)?.shown ?? thinking, tone: toneOf(thinking, talk?.agents ?? []), aim: "" } : line && { name: line.who, tone: toneOf(line.key, talk!.agents), aim: line.aim };
  const key = JSON.stringify({ open, rows, buttons, count: c.count, note: noteOf(player, owner, lang), topic: talk ? `${talk.no}. ${talk.title}` : "", speaker, sketch: line?.sketch, text: line?.text, wait: waiting(player, lang) });
  const map = useMemo(() => canvasTexture(W, H, (g) => {
    const f = JSON.parse(key) as { open: boolean; rows: Row[]; buttons: Button[]; count: string; note: string; topic: string; speaker?: { name: string; tone: string; aim: string }; sketch?: Parameters<typeof drawSketch>[2] | null; text?: string; wait: string };
    const font = (size: number) => { g.font = `800 ${size}px ${FONT}`; g.textAlign = "left"; g.textBaseline = "middle"; };
    const cell = ({ x, y, w, h }: Box, fill: string, edge: string, line: number) => { g.beginPath(); g.roundRect(x, y, w, h, 16); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = line; g.stroke(); };
    g.fillStyle = "#1d2436"; g.fillRect(0, 0, W, H);
    for (const { b, label, on, gold } of f.buttons) { cell(b, !on ? "#222b42" : gold ? "#ffd84d" : "#33456f", !on ? "#2c3753" : gold ? "#ffd84d" : "#5b6fa3", 2); words(g, label, { x: b.x + 8, y: b.y, w: b.w - 16, h: b.h }, gold ? 36 : 30, { color: !on ? "#5d6a88" : gold ? "#2b2430" : "#ffffff" }); }
    words(g, f.count, f.open ? TALK.count : COUNT, 36); words(g, f.note, f.open ? TALK.note : NOTE, 26, { color: "#a9b8d6", least: 20 });
    if (!f.open) {
      font(44); g.fillStyle = "#ffd84d"; g.fillText(pick(lang, "🗣️ 아고라 주제 목록", "🗣️ The Agora's topics"), 32, 58);
      for (const { b, no, title, note, on } of f.rows) {
        cell(b, on ? "#33456f" : "#263150", on ? "#ffd84d" : "#3d4b70", on ? 5 : 2); font(28); const right = g.measureText(note).width; g.fillStyle = "#9fb0cf"; g.fillText(note, b.x + b.w - 24 - right, b.y + b.h / 2);
        font(37); g.fillStyle = "#ffffff"; const text = fold(g, `${no}. ${title}`, b.w - 80 - right, 2); text.forEach((l, k) => g.fillText(l, b.x + 28, b.y + b.h / 2 + (k - (text.length - 1) / 2) * 44));
      }
      return;
    }
    // 왼쪽: 지금 나누는 주제. 그 아래는 말풍선이 뜨는 자리라 비워 둔다
    g.fillStyle = "#263150"; g.fillRect(0, 0, SPLIT, H); g.fillStyle = "#ffd84d"; g.fillRect(SPLIT - 4, 0, 4, H);
    font(26); g.fillStyle = "#9fb0cf"; g.fillText(pick(lang, "지금 나누는 주제", "What we are talking about"), 32, 52); font(38); g.fillStyle = "#ffffff"; fold(g, f.topic, SPLIT - 70, 4).forEach((l, k) => g.fillText(l, 32, 104 + k * 50));
    const X = SPLIT + 20, R = W - 28;
    if (f.speaker) { g.beginPath(); g.arc(X + 14, 126, 13, 0, Math.PI * 2); g.fillStyle = f.speaker.tone; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.stroke(); font(28); const { aim } = f.speaker, tag = aim ? g.measureText(aim).width + 32 : 0; font(36); g.fillStyle = "#ffd84d"; const name = cut(g, f.speaker.name, R - X - 70 - tag); g.fillText(name, X + 40, 127);
      if (aim) { const at = X + 40 + g.measureText(name).width + 18; g.beginPath(); g.roundRect(at, 105, tag, 44, 22); g.fillStyle = "#33456f"; g.fill(); font(28); g.fillStyle = "#cbd7f0"; g.fillText(aim, at + 16, 128); } }
    if (f.sketch) { words(g, pick(lang, f.sketch.title.ko, f.sketch.title.en), { x: X, y: 158, w: R - X, h: 66 }, 42, { least: 28 }); drawSketch(g, STAGE, f.sketch, lang, f.speaker?.tone ?? "#8ea2cc"); }
    else if (f.text) drawQuote(g, { ...STAGE, y: 166, h: STAGE.y + STAGE.h - 166 }, f.text, f.speaker?.tone ?? "#8ea2cc");
    else words(g, f.wait, { x: X + 20, y: 166, w: R - X - 40, h: STAGE.y + STAGE.h - 166 }, 40, { color: "#cbd7f0" });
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
      {[-1, 1].map((k) => <Part key={k} c="#6b4a30" at={[k * (w / 2 - 0.5), (top + 0.4) / 2, -0.42]} s={[0.5, top + 0.4, 0.5]} />)}
      <Part c="#6b4a30" at={[0, low - 0.2, -0.42]} s={[w - 0.6, 0.34, 0.34]} />
      <Part c="#8a5a36" at={[0, low + h / 2, -0.14]} s={[w + 0.7, h + 0.7, 0.24]} /><Part c="#c98d52" at={[0, low + h / 2, -0.05]} s={[w + 0.32, h + 0.32, 0.14]} />
      <mesh geometry={PLANE} position={[0, low + h / 2, 0.04]} scale={[w, h, 1]}
        onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); under(e)?.(); }}
        onPointerMove={(e) => { e.stopPropagation(); document.body.style.cursor = under(e) ? "pointer" : ""; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {/* 기와지붕과, 그 앞에 붙은 이름 */}
      <Part c="#60b1de" at={[0, top + 0.72, -0.2]} s={[w + 1.8, 0.36, 1.5]} r={[0.12, 0, 0]} /><Part c="#4086b8" at={[0, top + 0.98, -0.3]} s={[w + 1.4, 0.24, 0.6]} />
      <Part c="#a8693c" at={[0, top + 0.98, 0.5]} s={[3.5, 1.02, 0.14]} /><Words text={`${AGORA_ICON} ${pick(lang, AGORA_NAME.ko, "AGORA")}`} at={[0, top + 0.98, 0.59]} w={3.24} h={0.8} bg="#fff6e2" fg="#3a2a1c" />
    </group>
  );
}

/* ── the place ── */

const ring = (r0: number, r1: number) => new THREE.RingGeometry(r0, r1, 72).rotateX(-Math.PI / 2);
const FLOOR = { disc: new THREE.CircleGeometry(AGORA.r, 72).rotateX(-Math.PI / 2), rim: ring(AGORA.r - 0.3, AGORA.r) };
const ASIDE = { solid: true, front: true, w: AGORA.r * 2, d: AGORA.r * 2 };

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
    <Table player={player} lang={lang} close={close} still={still} onSpeak={onSpeak} />
    <Board player={player} owner={owner} lang={lang} onUse={onUse} onTopic={onTopic} />
    </group></group>
  </>);
}
