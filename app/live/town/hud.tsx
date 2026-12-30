"use client";

import { useEffect, useState, type CSSProperties, type Dispatch, type MouseEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { SPEEDS, actOf, actText, type Play } from "./trade";
import { RUN, marketOf } from "./run";
import { ALICE, agentName } from "@/lib/office/spec";
import { AGORA, AGORA_ICON, AGORA_NAME, BOARD, CAFE, LANES, PLACES, POOL, SQUARE, frame, type Place } from "./places";
import { COMPANY, toneOf } from "./agora";
import type { Player, Talk } from "./talk";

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
export function Say({ who, color, text, calm, live, read, children }: {
  who: string; color?: string; text: string; calm: boolean; live?: boolean; read?: boolean; children?: ReactNode;
}) {
  return (
    <div className="jt-say" style={{ borderColor: color }} aria-live={live ? "polite" : undefined}>
      <div className="jt-say-h" style={{ color }}><b>{who}</b></div>
      {/* read: 길 수 있는 글. 한 자씩 찍지 않고 다 보이며, 넘치면 상자 안에서 넘긴다 */}
      {read ? <p key={text} className="jt-read" data-scroll tabIndex={0}>{text}</p> : <p><Typed key={text} text={text} calm={calm} /></p>}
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
  if (key === "jyse") return { ...on(x + 2, z + w / 2 + 1.5), transform: "translate(-50%, 0)" }; // 앞에 아고라가 있어 아래에 쓴다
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
    }, cafeName = pick(lang, "토끼굴 카페", "Rabbit Hole Café"), agoraName = pick(lang, AGORA_NAME.ko, AGORA_NAME.en);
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
      <button type="button" title={cafeName} aria-label={cafeName} data-key="cafe" data-near={cafe || undefined} style={on((CAFE.rect[0] + CAFE.rect[2]) / 2 - 0.4, (CAFE.rect[1] + CAFE.rect[3]) / 2, 14.4, 11)} onClick={choose(onCafe)}><span aria-hidden>☕</span><em aria-hidden>{pick(lang, "카페", "Café")}</em></button>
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

/** Every topic of the Agora, for a phone or a low window: the board in the square is too small to read there. */
export function Topics({ talk, onPick, lang }: { talk: Talk; onPick: (id: number) => void; lang: Lang }) {
  return (
    <ol className="jt-topics" data-scroll>
      {talk.topics.map((t) => (
        <li key={t.id}><button type="button" aria-pressed={t.id === talk.id} onClick={() => onPick(t.id)}>
          <b>{t.no}.</b><span>{t.title}</span><small aria-label={pick(lang, `말 ${t.turns}개`, `${t.turns} lines`)}>{t.turns}</small>
        </button></li>
      ))}
    </ol>
  );
}

// 새 말이 나오지 않은 까닭 (API 의 reason 과 talk.ts 의 것). 모델이나 하루 한도를 바꾸는 일은 아고라 페이지에서 한다
const WHY: Record<string, Bi> = {
  busy: bi("Someone is already speaking. Try again in a moment.", "지금 다른 말을 만드는 중이에요. 잠시 뒤에 다시 눌러 주세요."),
  budget: bi("Today's budget is used up. It starts again at midnight KST.", "오늘 쓸 수 있는 돈을 다 썼어요. 자정이 지나면 이어 갈 수 있어요."),
  "over-cap": bi("One line from this model could cost more than a day's budget. Pick another model on the Agora page.", "이 모델은 한 마디가 하루 한도보다 비쌀 수 있어요. 아고라 페이지에서 다른 모델을 골라 주세요."),
  refused: bi("The model declined to answer. Click somebody else, or pick another model on the Agora page.", "모델이 답을 거절했어요. 다른 조언자를 누르거나, 아고라 페이지에서 다른 모델을 골라 주세요."),
  away: bi("This model can't be reached from here, so you are hearing what it said before.", "여기서는 이 모델을 부를 수 없어서, 전에 한 말을 들려줘요."),
  silent: bi("They haven't said anything on this topic yet. Click somebody else.", "이 주제에서는 아직 한 말이 없어요. 다른 조언자를 눌러 보세요."),
  error: bi("That didn't work. Try again in ten seconds or so.", "새 말을 만들지 못했어요. 10초쯤 뒤에 다시 눌러 주세요."),
};
/** 이 or 가, after a name. */
const ga = (s: string) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return `${s}${c >= 0 && c < 11172 && c % 28 ? "이" : "가"}`; };

/** Under the advisors: a button for each of them and for Alice (the same as clicking them), how the talk stands, and its language. ◀ ▶ are on the board
 *  beside them (agora.tsx); on a small screen, where that can't be read, they are here as well. */
export function TalkBar({ player, small, owner, lang, onSpeak }: { player: Player; small: boolean; owner: boolean; lang: Lang; onSpeak: (who: string) => void }) {
  const { now, to, failed, thinking, why, lang: spoken, setLang } = player, talk = player.talk!, last = talk.lines.length - 1, left = last - now, all = [...talk.agents, ALICE];
  const said = WHY[why] ?? (why ? WHY.error : undefined), name = (key: string) => agentName(all.find((a) => a.key === key) ?? ALICE, lang);
  return (
    <div className="jt-player">
      {small && <div className="jt-bar" role="group" aria-label={pick(lang, "대화 넘겨 보기", "Step through the talk")}>
        <button type="button" aria-label={pick(lang, "이전", "Previous")} disabled={now <= 0} onClick={() => to(now - 1)}>◀</button>
        <button type="button" aria-label={pick(lang, "다음", "Next")} disabled={!left} onClick={() => to(now + 1)}>▶</button>
        <input type="range" min={0} max={Math.max(last, 0)} value={Math.max(now, 0)} disabled={last < 1} aria-label={pick(lang, "대화의 현재 위치", "Where you are in the talk")} onChange={(e) => to(Number(e.target.value))} />
        <span>{now + 1} / {last + 1}</span>
      </div>}
      <div className="jt-voices" role="group" aria-label={pick(lang, "말할 이 고르기", "Choose who speaks")}>
        {all.map((a, i) => <button key={a.key} type="button" data-who={a.key} aria-pressed={(thinking || talk.lines[now]?.key) === a.key} disabled={!!thinking} style={{ "--c": toneOf(a.key, talk.agents) } as CSSProperties} onClick={() => onSpeak(a.key)}><i aria-hidden />{small && a.by && a.key !== ALICE.key ? COMPANY[a.by] : agentName(a, lang)} <kbd>{i + 1}</kbd></button>)}
      </div>
      <div className="jt-foot">
        <p role="status">{failed ? pick(lang, "그 주제를 불러오지 못했어요. 다시 골라 주세요.", "That topic didn't load. Pick it again.")
          : thinking ? pick(lang, `${ga(name(thinking))} 생각하고 있어요…`, `${name(thinking)} is thinking…`)
          : said ? pick(lang, said.ko, said.en)
          : now < 0 ? pick(lang, "조언자나 앨리스를 누르면 그가 말해요.", "Click an advisor, or Alice, and they speak.")
          : left ? pick(lang, `${left}마디 더 있어요.`, `${left} more to go.`)
          : owner ? pick(lang, "맨 끝이에요. 누군가를 누르면 새로 말해요.", "This is the end. Click somebody and they say something new.")
          : pick(lang, "맨 끝이에요. 다른 주제도 골라 보세요.", "This is the end. Try another topic.")}{" "}
          {!small && left > 0 && now >= 0 && !failed && !thinking && !said && <span className="jt-keys">{pick(lang, "게시판의 ▶나 스페이스로 이어 들어요. ", "Use ▶ on the board, or Space. ")}</span>}
          {!said && !thinking && <small>{pick(lang, "AI가 만든 말이라 사실과 다를 수 있어요.", "AI-generated. It may be wrong.")}</small>}</p>
        <div className="jt-lang" role="group" aria-label={pick(lang, "대화의 언어", "Language of the talk")}>
          {(["ko", "en"] as const).map((l) => <button key={l} type="button" lang={l} aria-pressed={spoken === l} onClick={() => setLang(l)}>{l === "ko" ? "한국어" : "English"}</button>)}
        </div>
      </div>
    </div>
  );
}
