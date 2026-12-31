"use client";

import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type MouseEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { ALICE } from "@/lib/office/spec";
import { SPEEDS, actOf, actText, type Play } from "./trade";
import { RUN, marketOf } from "./run";
import { CAFE_NAME } from "./menu";
import { AGORA, AGORA_ICON, AGORA_NAME, BOARD, CAFE, LANES, PLACES, POOL, SQUARE, frame, type Place } from "./places";
import { toneOf } from "./agora";
import { drawSketch, sketchText } from "./sketch";
import { before, controls, noteOf, typingNote, waiting, type Key, type Line, type Player } from "./talk";
import { AliceForm, Before } from "./bubble";

// 화면 위에 얹는 게임 화면들: 문 위의 설명과 문 양옆의 단추, 오른쪽 위의 작은 지도, 아래의 대화 상자, 그리고 베렉스 홀에서만 보이는
// 거래 기록과 재생 막대. 대화 상자와 막대는 예전 3D 거리와 토끼굴의 것을 옮겼다.

/** Text that types itself out. All of it is on the page from the start, so the box doesn't grow and a screen reader reads it once. */
function Typed({ text, calm }: { text: string; calm: boolean }) {
  const [n, setN] = useState(calm ? text.length : 0);
  useEffect(() => {
    if (calm) return;
    const id = setInterval(() => setN((k) => { if (k >= text.length) clearInterval(id); return k + 1; }), 24);
    return () => clearInterval(id);
  }, [text, calm]);
  return <>{text.slice(0, n)}<span style={{ opacity: 0 }}>{text.slice(n)}</span></>;
}

/** The game's talk box: who is speaking, what they say, and what you can do about it. */
export function Say({ who, color, text, calm, live, children }: {
  who: string; color?: string; text: string; calm: boolean; live?: boolean; children?: ReactNode;
}) {
  return (
    <div className="jt-say" style={{ borderColor: color }} aria-live={live ? "polite" : undefined}>
      <div className="jt-say-h" style={{ color }}><b>{who}</b></div>
      <p><Typed key={text} text={text} calm={calm} /></p>
      {children}
    </div>
  );
}

/** At a door: the name and what the place is over it, and a way in on each side (jay, 2026-12-21: "the two button … both side of the gate",
 *  "the title and explanation … over the gate and under the roof"). TownScene writes where the door is on screen into this element's style. */
export function DoorSigns({ at, on, place, lang, enter, site }: { at: RefObject<HTMLDivElement>; on: boolean; place: Place; lang: Lang; enter: () => void; site: ReactNode }) {
  return (
    <div ref={at} className="jt-door" data-on={on || undefined}>
      <div className="jt-over" aria-live="polite"><b>{place.icon} {pick(lang, place.name.ko, place.name.en)}</b><p>{pick(lang, place.blurb.ko, place.blurb.en)}</p></div>
      <button type="button" className="jt-go" data-kind="in" onClick={enter}><span>🚪 {pick(lang, "안으로 들어가기", "Go inside")}</span> <kbd>Enter ↵</kbd></button>
      {site}
    </div>
  );
}

// 지도가 담는 땅 (m): 왼쪽 위 모퉁이와 너비 · 높이. globals.css 의 .jt-map 도 같은 비율이다
const LAND = { x: -48, z: -49, w: 96, h: 96 };
const on = (x: number, z: number, w = 0, d = 0): CSSProperties => ({ left: `${((x - w / 2 - LAND.x) / LAND.w) * 100}%`, top: `${((z - d / 2 - LAND.z) / LAND.h) * 100}%`, ...(w && { width: `${(w / LAND.w) * 100}%`, height: `${(d / LAND.h) * 100}%` }) });
/** Put the visitor on the map. `heading` is the way they look: 0 is south. */
export const pinOn = (el: HTMLElement, x: number, z: number, heading: number) => { Object.assign(el.style, on(x, z)); el.style.setProperty("--turn", `${180 - (heading * 180) / Math.PI}deg`); };

// 가게 이름은 광장 쪽에 쓴다. 가게마다 광장을 보고 서 있으니 이름이 안쪽으로 모이고, 뒤의 풀밭은 비어 깔끔하다. 골목 안 가게는 골목이 아니라 광장 쪽에,
// 정산 문은 골목이 좁아 문 오른쪽 풀밭에 쓴다. 모퉁이에서는 이름이 서로 닿아 조금씩 옮긴다 (NUDGE, m)
const NUDGE: Record<string, [x: number, z: number]> = { universe: [-1.2, 0], wallet: [-0.8, 0], jcustody: [0, -1.8], jbacked: [1.1, -0.2], jlex: [-1.1, 0] };
const nameAt = ({ key, at: [x, z], turn, size: [w, , d] }: Place): CSSProperties => {
  if (key === "street") return { ...on(x + w / 2 + 0.8, z), transform: "translate(0, -50%)" };
  const lane = Math.abs(x) < 12 && Math.abs(z) > SQUARE.half , [dx, dz] = lane ? [0, -Math.sign(z)] : [Math.sin(turn), Math.cos(turn)], out = (lane ? w : Math.max(d, 7)) / 2 + 1, [nx, nz] = NUDGE[key] ?? [0, 0];
  return { ...on(x + dx * out + nx, z + dz * out + nz), transform: `translate(${(dx * 50 - 50).toFixed(0)}%, ${(dz * 50 - 50).toFixed(0)}%)` };
};
/** The mini map in the top right corner, with every shop's name (jay, 2026-12-21: "show the name of the stores by making it a little bit
 *  bigger"). North is up. The cursor tells what a click does (jay, 2026-12-23: "맵위에서 플러스/마이너스 아이콘일때는 맵을 확장/축소하고,
 *  손가락 모양일때는 그 지점으로 가도록", "도로와 스토어를 찍을때만 손가락으로 바뀌고, 나머지는 플러스/마이너스"): over a store (the café is one)
 *  or the paving it is a finger, and a click walks Alice there (to the door, or to that spot) and leaves the map as big as it is.
 *  Everywhere else (the grass, the guide board's mark) it is a magnifier, and a click makes the map twice as big, or small
 *  again (jay, 2026-12-23: "When clicking the map, it bloated 200% and it restored to the original size when clicking it again"). On a phone
 *  it is a small picture, and a tap opens it. */
export function MiniMap({ me, near, lang, onPick, onCafe, onAgora, onWalk, cafe }: { me: RefObject<HTMLDivElement>; near: string; lang: Lang; onPick: (p: Place) => void; onCafe: () => void; onAgora: () => void; onWalk: (x: number, z: number) => void; cafe: boolean }) {
  const [big, setBig] = useState(false), choose = (go: () => void) => (e: MouseEvent) => { e.stopPropagation(); if (matchMedia("(max-width: 700px)").matches) setBig(false); go(); }, // 폰에서는 커진 지도가 화면을 다 가리니, 고르면 접는다
    // 돌바닥 위를 누른 자리를 땅의 좌표로 바꾼다. 지도는 LAND 를 그대로 늘려 그렸다
    walk = (e: MouseEvent<HTMLElement>) => { // 테두리 안쪽이 땅이다
      const m = e.currentTarget.parentElement!, r = m.getBoundingClientRect(); e.stopPropagation();
      onWalk(LAND.x + ((e.clientX - r.left - m.clientLeft) / m.clientWidth) * LAND.w, LAND.z + ((e.clientY - r.top - m.clientTop) / m.clientHeight) * LAND.h);
    }, cafeName = pick(lang, CAFE_NAME.ko, CAFE_NAME.en), agoraName = pick(lang, AGORA_NAME.ko, AGORA_NAME.en);
  return (
    <div className="jt-map" data-big={big || undefined} onClick={() => setBig((b) => !b)} role="group" aria-label={pick(lang, "작은 지도. 건물을 고르면 그 문 앞까지, 광장을 누르면 그 자리까지 걸어갑니다. 풀밭을 누르면 지도가 커지거나 작아집니다.", "Mini map. Choose a building to walk to its door, or click the square to walk to that spot. Click the grass to make the map bigger or smaller.")}>
      {/* 광장과 두 골목. 광장의 모퉁이는 실제와 같은 만큼 둥글다 */}
      {LANES.map(([x0, z0, x1, z1]) => <i key={z0} style={on((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 2, z1 - z0)} onClick={walk} />)}
      <i data-key="square" style={{ ...on(0, 0, SQUARE.half * 2 + 2, SQUARE.half * 2 + 2), borderRadius: `${((SQUARE.round + 1) / (SQUARE.half * 2 + 2)) * 100}%` }} onClick={walk} />
      {/* 분수와 안내판은 표시일 뿐 누르는 곳이 아니다. 누르면 그 아래의 광장이나 풀밭이 받는다 */}
      <span className="jt-mark" data-key="fountain" style={on(0, 0, POOL.a * 2, POOL.b * 2)} aria-hidden>⛲</span>
      {PLACES.map((p) => {
        const { W, D } = frame(p), name = pick(lang, p.name.ko, p.name.en), turn = `${((p.turn * 180) / Math.PI).toFixed(1)}deg`;
        return <button key={p.key} type="button" title={name} aria-label={name} data-key={p.key} data-near={p.key === near || undefined} style={{ ...on(p.at[0], p.at[1], W, Math.max(D, 7)), background: p.roof, transform: `rotate(-${turn})`.replace("--", "") }} onClick={choose(() => onPick(p))}><span aria-hidden style={{ transform: `rotate(${turn})` }}>{p.icon}</span></button>;
      })}
      {PLACES.map((p) => <b key={p.key} data-name={p.key} style={nameAt(p)} aria-hidden>{pick(lang, p.sign.ko, p.sign.en)}</b>)}
      {/* 광장 서쪽의 노천카페 (cafe.tsx) */}
      <button type="button" title={cafeName} aria-label={cafeName} data-key="cafe" data-near={cafe || undefined} style={on((CAFE.rect[0] + CAFE.rect[2]) / 2 - 0.6, (CAFE.rect[1] + CAFE.rect[3]) / 2, 10, 13)} onClick={choose(onCafe)}><span aria-hidden>☕</span><em aria-hidden>{pick(lang, "카페", "Café")}</em></button>
      {/* 분수 오른쪽의 아고라 (agora.tsx) */}
      <button type="button" title={agoraName} aria-label={agoraName} data-key="agora" style={on(AGORA.at[0], AGORA.at[1], AGORA.r * 2, AGORA.r * 2)} onClick={choose(onAgora)}><span aria-hidden>{AGORA_ICON}</span><em aria-hidden>{pick(lang, "아고라", "Agora")}</em></button>
      {/* 광장 동쪽의 큰 안내판 (board.tsx). 판 앞으로 다가가는 것은 광장에서 판을 누를 때 */}
      <span className="jt-mark" data-key="board" style={on(BOARD.at[0] - 5.4, BOARD.at[1], 13, 6)} aria-hidden><span>📋</span><em>{pick(lang, "안내판", "Guide")}</em></span>
      <div ref={me} className="jt-me" aria-hidden />
    </div>
  );
}

/** What the payment agent says when you stand close to it. */
export function agentLine({ tick, there }: Play, lang: Lang) {
  const t = RUN[tick], tx = (b: Bi) => pick(lang, b.ko, b.en), name = tx(marketOf(t.market).title);
  if (!there) return pick(lang, `다음은 “${name}” 가격판이에요.`, `Next board: “${name}”`);
  if (t.buy) return pick(lang, `${t.buy[0]}를 ${t.buy[1]}개, ${t.buy[2].toFixed(2)}에 샀어요. 근거: ${tx(t.evidence!)}.`, `I bought ${t.buy[1]} ${t.buy[0]} at ${t.buy[2].toFixed(2)}. My evidence: ${tx(t.evidence!)}.`);
  if (t.refused) return tx(t.note!);
  return pick(lang, "새로운 근거가 없네요. 그냥 지나갈게요.", "Nothing new here, so I'll leave it.");
}

/** The record of the current step, as on the old screens: market, action, bid/ask/last and evidence. */
export function TickCard({ play, lang }: { play: Play; lang: Lang }) {
  const t = RUN[play.tick], tx = (b: Bi) => pick(lang, b.ko, b.en), act = actOf(play.tick);
  return (
    <div className="jt-tick" data-act={play.there ? act : "walking"}>
      <div className="jt-tick-n">{pick(lang, `${play.tick + 1} / ${RUN.length}번째`, `Tick ${play.tick + 1} / ${RUN.length}`)}</div>
      <b className="jt-tick-m">{tx(marketOf(t.market).title)}</b>
      <div className="jt-tick-a">{play.there ? actText(play.tick, lang) : pick(lang, "가격판으로 걸어가는 중", "Walking to the board")}</div>
      <dl>{(["BID", "ASK", "LAST"] as const).map((k, i) => <div key={k}><dt>{k}</dt><dd>{t.quote[i].toFixed(2)}</dd></div>)}</dl>
      {t.evidence && <p><small>{pick(lang, "근거", "EVIDENCE")}</small>{tx(t.evidence)}</p>}
      <small className="jt-tick-s">{pick(lang, "다시 보기입니다. 시장과 기사 제목, 값은 모두 지어낸 예시예요.", "A replay. The markets, headlines and prices are a made-up sample.")}</small>
    </div>
  );
}

export function PlayBar({ play, set, lang }: { play: Play; set: Dispatch<SetStateAction<Play>>; lang: Lang }) {
  const seek = (i: number, playing: boolean) => set((p) => ({ ...p, tick: Math.min(Math.max(i, 0), RUN.length - 1), there: false, playing }));
  return (
    <div className="jt-bar" role="group" aria-label={pick(lang, "결제 에이전트 다시 보기", "Payment agent replay")}>
      <button type="button" aria-label={pick(lang, "이전 단계", "Step back")} onClick={() => seek(play.tick - 1, false)}>⏮</button>
      <button type="button" className="jt-play" aria-label={play.playing ? pick(lang, "멈춤", "Pause") : pick(lang, "재생", "Play")} onClick={() => set((p) => ({ ...p, playing: !p.playing }))}>{play.playing ? "⏸" : "▶"}</button>
      <button type="button" aria-label={pick(lang, "다음 단계", "Step forward")} onClick={() => seek(play.tick + 1, false)}>⏭</button>
      <button type="button" className="jt-speed" aria-label={pick(lang, `속도 ${play.speed}배`, `Speed ${play.speed}×`)} onClick={() => set((p) => ({ ...p, speed: SPEEDS[(SPEEDS.indexOf(p.speed) + 1) % SPEEDS.length] }))}>{play.speed}×</button>
      <input type="range" min={0} max={RUN.length - 1} value={play.tick} aria-label={pick(lang, "단계", "Tick")} onChange={(e) => seek(Number(e.target.value), false)} />
      <span>{play.tick + 1} / {RUN.length}</span>
    </div>
  );
}

/* ── the Agora in a small window ── */

const PEN = 600; // 카드의 그림을 그리는 너비 (px). 화면에서는 카드의 너비에 맞춰 준다
/** The diagram of a line on the card. It is drawn low and wide, as the card is. */
function Drawing({ line, lang, tone }: { line: Line; lang: Lang; tone: string }) {
  const at = useRef<HTMLCanvasElement>(null), { sketch } = line, tall = sketch && (sketch.kind === "loop" || sketch.items.length > 3) ? 230 : 170;
  useEffect(() => {
    const g = at.current?.getContext("2d"); if (!g || !sketch) return;
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, PEN, tall); drawSketch(g, { x: 3, y: 3, w: PEN - 6, h: tall - 6 }, sketch, lang, tone);
  }, [sketch, lang, tone, tall]);
  return sketch ? <canvas ref={at} width={PEN * 2} height={tall * 2} role="img" aria-label={sketchText(sketch, lang)} /> : null;
}
/** What the board beside the table shows, on a phone or in a low window, where the board is too small to read or not on screen: the topics, or the line somebody is saying with
 *  its diagram, and the same buttons (controls in talk.ts). It is the only box there, and the speech bubble stays away (jay, 2026-12-30: "너무 많은 정보창을 혼란을 주지"). */
export function AgoraCard({ player, owner, lang, onTopic, onDone }: { player: Player; owner: boolean; lang: Lang; onTopic: (id: number) => void; onDone: () => void }) {
  const { talk, now, open, picked, thinking, typing } = player, { prev, next, count, list, again } = controls(player, owner, lang), line = open && !thinking ? talk?.lines[now] : undefined;
  const [mine, setMine] = useState(false), last = before({ talk, now, thinking, typing: false }); // mine: 적는 칸에 커서가 있다. 그동안에는 들리던 말이 앞의 말이라 흐려지고, 칸 위에 앨리스의 이름이 선다
  // 이야기 중에는 단추 넷이 한 줄에 선다. 그때 ◀ ▶ 는 화살표만 보인다
  const key = ({ label, on, act }: Key, name: string, short = false) => <button key={name} type="button" data-key={name} disabled={!on} onClick={act} aria-label={label}>{short ? label.replace(/[^◀▶]/g, "") : label}</button>, tone = line ? toneOf(line.key, talk!.agents) : "#8ea2cc";
  return (
    <section className="jt-agora" data-open={open || undefined} data-typing={(open && mine) || undefined} aria-label={pick(lang, "아고라의 게시판", "The Agora's board")}>
      {!open ? <ol data-scroll>
        {talk!.topics.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === picked} onClick={() => onTopic(t.id)}><b>{t.no}.</b><span>{t.title}</span><small>{pick(lang, `${t.turns}마디`, `${t.turns} lines`)}</small></button></li>)}
      </ol> : <>
        <h3>{talk!.no}. {talk!.title}</h3>
        <div aria-live="polite">
          {last && !mine && <Before line={last} lang={lang} />}
          {line ? <><b style={{ "--c": tone } as CSSProperties}><i aria-hidden />{line.who}{line.aim && <span className="jt-aim">{line.aim}</span>}</b><p key={now} data-scroll tabIndex={0}>{line.text}</p><Drawing line={line} lang={lang} tone={tone} /></> : <p>{waiting(player, lang)}</p>}
        </div>
      </>}
      {open && mine && <b className="jt-agora-me">{pick(lang, ALICE.nameKo, ALICE.name)}</b>}
      {talk!.id === picked && <AliceForm player={player} owner={owner} lang={lang} open={typing} onClose={onDone} onCursor={setMine} />}
      <small role="status">{typing || player.draft ? typingNote(owner, lang) : noteOf(player, owner, lang)}</small>
      <nav>{list && key(list, "list")}{key(prev, "prev", open)}<span>{count}</span>{key(next, "next", open)}{again && key(again, "again")}</nav>
    </section>
  );
}
