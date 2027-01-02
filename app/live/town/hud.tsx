"use client";

import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type MouseEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { ALICE } from "@/lib/office/spec";
import { SPEEDS, actOf, actText, type Play } from "./trade";
import { RUN, marketOf } from "./run";
import { CAFE_NAME } from "./menu";
import { AGORA, AGORA_ICON, AGORA_NAME, BEDS, CAFE, LANES, PLACES, POOL, SPANS, SQUARE, START, ZONES, edgeAt, frame, type Place, type XZ } from "./places";
import { CAMINO, CLIMB, HILLS, HILLWAY, LIFT, SHORELINE, SHOREWAY, TRAIL, VIEWS, browZ, hillLine, onTop, type Outlook } from "./ground";
import { OUTLOOKS } from "./nearby";
import { toneOf } from "./agora";
import { drawSketch, sketchText } from "./sketch";
import { before, controls, noteOf, rowNote, typingNote, waiting, type Key, type Line, type Player } from "./talk";
import { AliceForm, Before } from "./bubble";
import { Typed } from "./typed";
import { TradeLine } from "./journey";

// 화면 위에 얹는 게임 화면들: 문 위의 설명과 문 양옆의 단추, 오른쪽 위의 작은 지도, 아래의 대화 상자, 그리고 베렉스 홀에서만 보이는
// 거래 기록과 재생 막대. 대화 상자와 막대는 예전 3D 거리와 토끼굴의 것을 옮겼다.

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

/** In front of a shop: the name and what the place is over its open front, and a way in on each side (jay, 2026-12-21: "the two button … both side of the gate",
 *  "the title and explanation … over the gate and under the roof"). TownScene writes where the door is on screen into this element's style. */
export function DoorSigns({ at, on, place, lang, enter, site }: { at: RefObject<HTMLDivElement>; on: boolean; place: Place; lang: Lang; enter: () => void; site: ReactNode }) {
  return (
    <div ref={at} className="jt-door" data-on={on || undefined}>
      <div className="jt-over" aria-live="polite"><b>{place.icon} {pick(lang, place.name.ko, place.name.en)}</b><p>{pick(lang, place.blurb.ko, place.blurb.en)}</p></div>
      <button type="button" className="jt-go" data-kind="in" onClick={enter}><span>🚪 {pick(lang, "안으로 들어가기", "Go inside")}</span> <kbd>Enter ↵</kbd></button>
      <div className="jt-sites">{site}</div>
    </div>
  );
}

/** First-look shortcuts leave the horizon free. Full instructions stay under How to play. */
export function WalkHints({ lang, touch }: { lang: Lang; touch: boolean }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div className="jt-shortcuts">
      <span>{touch ? t("방향 패드로 걷기", "Walk with the pad") : <><kbd>WASD</kbd> {t("걷기", "Move")}</>}</span>
      <span><svg viewBox="0 0 20 20" aria-hidden><path d="M2 10h16M6 6l-4 4 4 4m8-8 4 4-4 4" /></svg>{t("끌어서 둘러보기", "Drag to look")}</span>
      {!touch && <span><svg viewBox="0 0 20 20" aria-hidden><rect x="4" y="1" width="12" height="18" rx="6" /><path d="M10 5v4" /></svg>{t("휠로 확대", "Scroll to zoom")}</span>}
      <span><svg viewBox="0 0 20 20" aria-hidden><path d="m3 2 14 8-6 1 4 6-3 1-4-6-4 4Z" /></svg>{touch ? t("눌러서 대화 또는 입장", "Tap to talk or enter") : t("클릭해서 대화 또는 입장", "Click to talk or enter")}</span>
    </div>
  );
}

// 작은 지도는 세 장이다: 광장, 광장을 둘러싼 섬, 토끼 언덕 위의 들. 앨리스가 있는 곳의 장이 펴진다 (jay, 2027-01-01 에 광장 밖으로도 걷게 되면서). 모두 정사각형이고, 저마다 담는 땅은 (m) 왼쪽 위 모퉁이와 너비다
export type Sheet = "square" | "land" | "top";
const SHEETS: Record<Sheet, { x: number; z: number; w: number }> = { square: { x: -52, z: -53, w: 104 }, land: { x: -128, z: -126, w: 256 }, top: { x: -122, z: -333, w: 244 } };
/** The sheet of the map that shows a spot. */
export const sheetOf = (x: number, z: number): Sheet => (onTop(x, z) ? "top" : Math.abs(x) < 50 && z > -52 && z < 49 ? "square" : "land");
const on = (x: number, z: number, w = 0, d = 0, { x: X, z: Z, w: W } = SHEETS.square): CSSProperties => ({ left: `${((x - w / 2 - X) / W) * 100}%`, top: `${((z - d / 2 - Z) / W) * 100}%`, ...(w && { width: `${(w / W) * 100}%`, height: `${(d / W) * 100}%` }) });
/** Put the visitor on a sheet of the map. `heading` is the way they look: 0 is south. */
export const pinOn = (el: HTMLElement, sheet: Sheet, x: number, z: number, heading: number) => { Object.assign(el.style, on(x, z, 0, 0, SHEETS[sheet])); el.style.setProperty("--turn", `${180 - (heading * 180) / Math.PI}deg`); };

// 가게 이름은 광장 쪽에 쓴다. 가게마다 분수를 보고 서 있으니 이름이 안쪽으로 모이고, 뒤의 풀밭은 비어 깔끔하다. 이름이 서로 닿는 데서는 조금씩 옮긴다 (NUDGE, m)
const NUDGE: Record<string, [x: number, z: number]> = {};
const nameAt = ({ key, at: [x, z], turn, size: [, , d] }: Place): CSSProperties => {
  const dx = Math.sin(turn), dz = Math.cos(turn), out = Math.max(d, 7) / 2 + 3, [nx, nz] = NUDGE[key] ?? [0, 0];
  return { ...on(x + dx * out + nx, z + dz * out + nz), transform: `translate(${(dx * 50 - 50).toFixed(0)}%, ${(dz * 50 - 50).toFixed(0)}%)` };
};
const points = (l: XZ[]) => l.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(" ");
const steps = (from: number, to: number, n: number, at: (v: number) => XZ) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n));
/** The outline of each quarter along the square's edge, of the island, of the high hill at three heights (the higher, the darker), and of the fields on top of it. */
const BANDS = ZONES.map(({ key, color }) => ({ key, color, line: points(steps(...SPANS[key], 40, (s) => { const { x, z } = edgeAt(s, -0.6); return [x, z]; })) }));
/** The four ways, written on the map's edges. */
const WAYS: [key: "n" | "e" | "s" | "w", ko: string, en: string][] = [["n", "북", "N"], ["e", "동", "E"], ["s", "남", "S"], ["w", "서", "W"]];
const SIDE = 128, back = (z: number): XZ[] => [[-SIDE, z], [SIDE, z]], ISLE = points(SHORELINE), RISE = [0.08, 0.42, 0.78].map((k) => points([...steps(SIDE, -SIDE, 64, (x) => [x, hillLine(x, k)]), ...back(-130)])), FIELDS = points([...steps(SIDE, -SIDE, 64, (x) => [x, browZ(x)]), ...back(-340)]);

/** The mini map in the top right corner, with every shop's name (jay, 2026-12-21: "show the name of the stores by making it a little bit
 *  bigger"). North is up, and the four ways are written on its edges (jay, 2027-01-01: "맵에 동서남북 표시해줘"). The cursor tells what a click does (jay, 2026-12-23: "맵위에서 플러스/마이너스 아이콘일때는 맵을 확장/축소하고,
 *  손가락 모양일때는 그 지점으로 가도록", "도로와 스토어를 찍을때만 손가락으로 바뀌고, 나머지는 플러스/마이너스"): over a store (the café is one), a lookout, the lift
 *  or the paving it is a finger, and a click walks Alice there (to the door, or to that spot) and leaves the map as big as it is.
 *  Everywhere else (the grass, the sea) it is a magnifier, and a click makes the map twice as big, or small
 *  again (jay, 2026-12-23: "When clicking the map, it bloated 200% and it restored to the original size when clicking it again"). On a phone
 *  it is a small picture, and a tap opens it. */
export function MiniMap({ tradeStep, me, sheet, near, lang, onPick, onCafe, onAgora, onWalk, onView, onLift, cafe }: {
  tradeStep: number; me: RefObject<HTMLDivElement>; sheet: Sheet; near: string; lang: Lang; onPick: (p: Place) => void; onCafe: () => void; onAgora: () => void; onWalk: (x: number, z: number) => void; onView: (k: Outlook["key"]) => void; onLift: () => void; cafe: boolean;
}) {
  const [big, setBig] = useState(false), choose = (go: () => void) => (e: MouseEvent) => {
      e.stopPropagation();
      if (matchMedia("(max-width: 700px)").matches) setBig(false);
      // A pointer selection should leave Enter and the movement keys with the game.
      if (e.detail) e.currentTarget.closest<HTMLElement>(".jt-stage")?.focus({ preventScroll: true });
      go();
    },
    // 돌바닥 위를 누른 자리를 땅의 좌표로 바꾼다
    walk = (e: MouseEvent<HTMLElement>) => { // 테두리 안쪽이 땅이다
      const m = e.currentTarget.parentElement!, r = m.getBoundingClientRect(), { x, z, w } = SHEETS.square; e.stopPropagation();
      onWalk(x + ((e.clientX - r.left - m.clientLeft) / m.clientWidth) * w, z + ((e.clientY - r.top - m.clientTop) / m.clientHeight) * w);
    }, t = (ko: string, en: string) => pick(lang, ko, en), cafeName = t(CAFE_NAME.ko, CAFE_NAME.en), agoraName = t(AGORA_NAME.ko, AGORA_NAME.en), { x, z, w } = SHEETS[sheet];
  /** A place out on the land or up on the heights that a click walks to. */
  const mark = (key: string, icon: string, name: string, label: string, [mx, mz]: XZ, go: () => void, side = "") =>
    <button key={key} type="button" title={label} aria-label={label} data-key={key} data-mark={side || "under"} style={on(mx, mz, 0, 0, SHEETS[sheet])} onClick={choose(go)}><span aria-hidden>{icon}</span>{name && <em aria-hidden>{name}</em>}</button>;
  const up = t("리프트 타고 토끼 언덕 위로", "Ride the lift up Rabbit Hill"), sea = t("바닷가로", "Down to the beach"), climb = t("토끼 언덕을 걸어서 오르기", "Walk up Rabbit Hill"), west = t("서쪽으로 돌아 토끼 언덕 위로", "Up Rabbit Hill by the west way");
  return (
    <div className="jt-map" data-sheet={sheet} data-big={big || undefined} onClick={() => setBig((b) => !b)} role="group" aria-label={t("작은 지도. 위쪽이 북쪽입니다. 건물이나 표시를 고르면 그 앞까지, 광장을 누르면 그 자리까지 걸어갑니다. 풀밭이나 바다를 누르면 지도가 커지거나 작아집니다.", "Mini map. North is up. Choose a building or a mark to walk to it, or click the square to walk to that spot. Click the grass or the sea to make the map bigger or smaller.")}>
      {sheet === "square" ? (<>
        {/* 광장과 북쪽 통로. 광장의 모퉁이는 실제와 같은 만큼 둥글고, 가장자리에 구역마다 그 색의 띠를 두른다 */}
        {LANES.map(([x0, z0, x1, z1]) => <i key={z0} style={on((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 2, z1 - z0)} onClick={walk} />)}
        <i data-key="square" style={{ ...on(0, 0, SQUARE.half * 2 + 2, SQUARE.half * 2 + 2), borderRadius: `${((SQUARE.round + 1) / (SQUARE.half * 2 + 2)) * 100}%` }} onClick={walk} />
        <svg viewBox={`${x} ${z} ${w} ${w}`} aria-hidden>
          <path d="M-4 -34v68m8-68v68M-34 -3h68M-34 3h68" fill="none" stroke="#cfa16b" strokeWidth=".6" opacity=".44" />
          <ellipse rx={POOL.a + 4} ry={POOL.b + 4} fill="var(--paving)" stroke="#76bcee" strokeWidth=".85" />
          {BEDS.map(([bx, bz, r]) => <g key={bx + "," + bz} transform={`translate(${bx} ${bz})`}>
            <circle r={r + 0.6} fill="#8bc775" /><circle cy={-0.6} r={r} fill="#ff9eaa" /><circle cx={-0.55} cy={-1.4} r={1.4} fill="#ffd0cd" />
          </g>)}
          {BANDS.map(({ key, color, line }) => <polyline key={key} points={line} stroke={color} strokeWidth={1.5} />)}
          {tradeStep >= 0 && <TradeLine step={tradeStep} />}
        </svg>
        {/* 분수는 표시일 뿐 누르는 곳이 아니다. 누르면 그 아래의 광장이 받는다 */}
        <span className="jt-mark" data-key="fountain" style={on(0, 0, POOL.a * 2, POOL.b * 2)} aria-hidden>⛲</span>
        {PLACES.map((p) => {
          const { W, D } = frame(p), name = t(p.name.ko, p.name.en), turn = `${((p.turn * 180) / Math.PI).toFixed(1)}deg`;
          return <button key={p.key} type="button" title={name} aria-label={name} data-key={p.key} data-near={p.key === near || undefined} style={{ ...on(p.at[0], p.at[1], W, Math.max(D, 7)), background: p.roof, transform: `rotate(-${turn})`.replace("--", "") }} onClick={choose(() => onPick(p))}><span aria-hidden style={{ transform: `rotate(${turn})` }}>{p.icon}</span></button>;
        })}
        {PLACES.map((p) => <b key={p.key} data-name={p.key} data-long={t(p.sign.ko, p.sign.en).length > 16 || undefined} style={nameAt(p)} aria-hidden>{t(p.sign.ko, p.sign.en)}</b>)}
        {/* 광장 서쪽의 노천카페 (cafe.tsx) */}
        <button type="button" title={cafeName} aria-label={cafeName} data-key="cafe" data-near={cafe || undefined} style={on((CAFE.rect[0] + CAFE.rect[2]) / 2 - 0.6, (CAFE.rect[1] + CAFE.rect[3]) / 2, 10, 13)} onClick={choose(onCafe)}><span aria-hidden>☕</span><em aria-hidden>{t("카페", "Café")}</em></button>
        {/* 분수 오른쪽의 아고라 (agora.tsx) */}
        <button type="button" title={agoraName} aria-label={agoraName} data-key="agora" style={on(AGORA.at[0], AGORA.at[1], AGORA.r * 2, AGORA.r * 2)} onClick={choose(onAgora)}><span aria-hidden>{AGORA_ICON}</span><em aria-hidden>{t("아고라", "Agora")}</em></button>
        {mark("lift", "🛗", "", up, [4.6, -44.4], onLift)}{mark("climb", OUTLOOKS.ridge.icon, "", climb, [-4.6, -44.4], () => onView("town"))}{mark("sea", OUTLOOKS.sea.icon, "", sea, [12.5, 46.6], () => onView("sea"))}
      </>) : sheet === "land" ? (<>
        <svg viewBox={`${x} ${z} ${w} ${w}`} aria-hidden>
          <polygon points={ISLE} data-part="sand" /><polygon points={ISLE} data-part="grass" />{HILLS.map(([a, b, , r]) => <circle key={`${a}`} cx={a} cy={b} r={r * 1.1} data-part="hill" />)}{RISE.map((l) => <polygon key={l} points={l} data-part="hill" data-high />)}
          {[TRAIL, SHOREWAY, HILLWAY, CLIMB].map((l, i) => <polyline key={i} points={points(l)} data-part="path" data-wide={l === CLIMB || undefined} />)}<rect x={-SQUARE.half} y={-SQUARE.half} width={SQUARE.half * 2} height={SQUARE.half * 2} rx={SQUARE.round} data-part="paving" /><rect x={-4} y={-52} width={8} height={20} data-part="paving" />
          {PLACES.map((p) => { const { W, D } = frame(p); return <rect key={p.key} x={p.at[0] - W / 2} y={p.at[1] - D / 2} width={W} height={D} rx={1} fill={p.roof} transform={`rotate(${(-p.turn * 180) / Math.PI} ${p.at[0]} ${p.at[1]})`} />; })}
        </svg>
        {mark("home", "⛲", t("광장", "Square"), t("광장으로", "To the square"), [0, 2], () => onWalk(...START))}{mark("lift", "🛗", t("리프트", "Lift"), up, [LIFT.at[0], LIFT.at[1] + 1], onLift, "beside")}{mark("climb", OUTLOOKS.ridge.icon, t("토끼 언덕", "Rabbit Hill"), climb, [-22, -86], () => onView("town"))}{mark("west", "🥾", t("서쪽 길", "West way"), west, [-91, -66], () => onView("ridge"))}{mark("sea", OUTLOOKS.sea.icon, t("바닷가", "Beach"), sea, VIEWS[0].at, () => onView("sea"))}
      </>) : (<>
        <svg viewBox={`${x} ${z} ${w} ${w}`} aria-hidden><polygon points={FIELDS} data-part="grass" /><polyline points={points(CAMINO)} data-part="path" data-wide="most" /><polyline points={points(CLIMB)} data-part="path" data-wide /></svg>
        {mark("lift", "🛗", t("리프트", "Lift"), t("리프트 타고 광장으로", "Ride the lift down to the square"), [LIFT.top[0], LIFT.top[1] + 2], onLift, "beside")}{mark("ridge", OUTLOOKS.ridge.icon, t("서쪽 끝", "West end"), t(OUTLOOKS.ridge.name.ko, OUTLOOKS.ridge.name.en), [VIEWS[3].at[0] - 2, VIEWS[3].at[1] - 2], () => onView("ridge"), "beside")}{mark("town", OUTLOOKS.town.icon, t("전망 자리", "Lookout"), t(OUTLOOKS.town.name.ko, OUTLOOKS.town.name.en), [VIEWS[2].at[0] - 16, VIEWS[2].at[1] - 2], () => onView("town"))}
        {mark("santiago", "⛪", t("산티아고 가는 길", "Way to Santiago"), t("들길 끝까지 걷기", "Walk to the end of the field path"), [CAMINO[CAMINO.length - 1][0], CAMINO[CAMINO.length - 1][1] + 2], () => onView("santiago"))}
      </>)}
      {WAYS.map(([key, ko, en]) => <span key={key} className="jt-way" data-way={key} aria-hidden>{t(ko, en)}</span>)}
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
  const at = useRef<HTMLCanvasElement>(null), { sketch } = line, tall = sketch?.kind === "loop" ? 230 : 176; // 낮게: 그 위의 말이 더 많이 보인다. 이보다 낮으면 낱말이 두 줄로 들어가지 않아 잘린다
  useEffect(() => {
    const g = at.current?.getContext("2d"); if (!g || !sketch) return;
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, PEN, tall); drawSketch(g, { x: 3, y: 3, w: PEN - 6, h: tall - 6 }, sketch, lang, tone);
  }, [sketch, lang, tone, tall]);
  return sketch ? <canvas ref={at} width={PEN * 2} height={tall * 2} role="img" aria-label={sketchText(sketch, lang)} /> : null;
}
/** What the board beside the table shows, on a phone or in a low window, where the board is too small to read or not on screen: the topics, or the line somebody is saying with
 *  its diagram, and the same buttons (controls in talk.ts). It is the only box there, and the speech bubble stays away (jay, 2026-12-30: "너무 많은 정보창을 혼란을 주지"). */
export function AgoraCard({ player, owner, lang, onTopic, onDone }: { player: Player; owner: boolean; lang: Lang; onTopic: (id: number) => void; onDone: () => void }) {
  const { talk, now, open, picked, thinking, typing } = player, { prev, next, count, list, again, add } = controls(player, owner, lang), line = open && !thinking ? talk?.lines[now] : undefined;
  const [mine, setMine] = useState(false), last = before({ talk, now, thinking, typing: false }); // mine: 적는 칸에 커서가 있다. 그동안에는 들리던 말이 앞의 말이라 흐려지고, 칸 위에 앨리스의 이름이 선다
  // 목록이 길면 고른 줄이 보이는 데까지 넘겨 둔다
  const rows = useRef<HTMLOListElement>(null), many = talk!.topics.length;
  useEffect(() => { const ol = rows.current, li = ol?.querySelector('[aria-pressed="true"]')?.parentElement; if (ol && li) ol.scrollTop = Math.max(0, li.offsetTop - ol.offsetTop - ol.clientHeight + li.offsetHeight + 8); }, [open, picked, many]);
  // 단추 서넛이 한 줄에 서서, ◀ ▶ 는 화살표만 보인다
  const key = ({ label, on, act }: Key, name: string) => <button key={name} type="button" data-key={name} disabled={!on} onClick={act} aria-label={label}>{/[◀▶]/.exec(label)?.[0] ?? label}</button>, tone = line ? toneOf(line.key, talk!.agents) : "#8ea2cc";
  return (
    <section className="jt-agora" data-open={open || undefined} data-typing={(open && mine) || undefined} aria-label={pick(lang, "아고라의 게시판", "The Agora's board")}>
      {!open ? <ol ref={rows} data-scroll>
        {talk!.topics.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === picked} onClick={() => onTopic(t.id)}><b>{t.no}.</b><span>{t.title}</span><small>{rowNote(t, lang)}</small></button></li>)}
      </ol> : <>
        <h3>{talk!.no}. {talk!.title}</h3>
        <div aria-live="polite">
          {last && !mine && <Before line={last} lang={lang} />}
          {line ? <><b style={{ "--c": tone } as CSSProperties}><i aria-hidden />{line.who}{line.aim && <span className="jt-aim">{line.aim}</span>}</b><p key={now} data-scroll tabIndex={0}>{line.text}</p><Drawing line={line} lang={lang} tone={tone} /></> : <p>{waiting(player, lang)}</p>}
        </div>
      </>}
      {open && mine && <b className="jt-agora-me">{pick(lang, ALICE.nameKo, ALICE.name)}</b>}
      {(talk!.id === picked || typing === "topic") && <AliceForm player={player} owner={owner} lang={lang} open={!!typing} onClose={onDone} onCursor={setMine} />}
      <small role="status">{!player.why && (typing || player.draft) ? typingNote(owner, lang, typing === "topic") : noteOf(player, owner, lang)}</small>
      <nav>{list && key(list, "list")}{key(prev, "prev")}<span>{count}</span>{key(next, "next")}{again && key(again, "again")}{add && key(add, "add")}</nav>
    </section>
  );
}
