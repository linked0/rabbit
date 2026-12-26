"use client";

import { useEffect, useState, type CSSProperties, type Dispatch, type MouseEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { SPEEDS, actOf, actText, type Play } from "./trade";
import { RUN, marketOf } from "./run";
import { ARCH, BOARD, CAFE, PLACES, STREETS, frame, type Place, type StreetKey } from "./places";
import type { Player, Talk } from "./talk";

// 화면 위에 얹는 게임 화면들: 문 위의 설명과 문 양옆의 단추, 오른쪽 위의 작은 지도, 아래의 대화 상자, 그리고 베렉스 홀에서만 보이는
// 거래 기록과 재생 막대. 대화 상자와 막대는 예전 3D 거리와 토끼굴의 것을 옮겼다.

export const JAY_LINES: { mood: string; text: Bi }[] = [
  { mood: "👋", text: bi("Hi, I'm Jay. Welcome to J-Town! I'm glad you're here.", "안녕하세요, Jay예요. 제이타운에 어서 오세요! 와 주셔서 반가워요.") },
  { mood: "🐇", text: bi("Today you're Alice, and this is your Wonderland. The rabbit is your guide. It's waiting inside every building.", "오늘은 당신이 앨리스예요. 여기가 이상한 나라고요. 안내는 토끼가 맡았어요. 건물마다 안에서 기다리고 있어요.") },
  { mood: "💬", text: bi("Come closer, and you can ask me anything. The rabbits and the robots answer questions too.", "가까이 오면 저한테 뭐든 물어볼 수 있어요. 토끼와 로봇들도 물어보면 대답해 줘요.") },
  { mood: "👉", text: bi("Walk up the street. Every building with a sign over its door is one of my services.", "길을 따라 걸어 보세요. 문 위에 간판이 달린 건물은 모두 제가 만든 서비스예요.") },
  { mood: "🚪", text: bi("Stop at a door and pick one: go inside and look around, or open the real site.", "문 앞에 멈추면 고를 수 있어요. 안에 들어가 둘러보거나, 실제 사이트를 열거나.") },
  { mood: "📈", text: bi("In the Verex hall, my payment agent walks from board to board and trades on evidence.", "베렉스 홀에서는 제 결제 에이전트가 가격판을 돌며 근거가 있을 때만 사요.") },
  { mood: "🏢", text: bi("In the Agent Office, you can listen in while the agents talk a topic through.", "에이전트 오피스에서는 에이전트들이 한 주제를 두고 나누는 이야기를 들을 수 있어요.") },
  { mood: "☕", text: bi("Thirsty? On the grass to the left of the square there's an open-air café. The robot barista will make you anything on the menu.", "목마르면 광장 왼쪽 잔디밭의 노천카페에 가 보세요. 로봇 바리스타가 메뉴에 있는 건 뭐든 만들어 줘요.") },
  { mood: "✨", text: bi("That's all from me. Enjoy your walk!", "제 이야기는 여기까지예요. 즐겁게 둘러보세요!") },
];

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
export function Say({ who, mood, color, text, calm, live, read, onNext, lang, children }: {
  who: string; mood?: string; color?: string; text: string; calm: boolean; live?: boolean; read?: boolean; onNext?: () => void; lang: Lang; children?: ReactNode;
}) {
  return (
    <div className="jt-say" style={{ borderColor: color }} aria-live={live ? "polite" : undefined}>
      <div className="jt-say-h" style={{ color }}><b>{who}</b>{mood && <span aria-hidden>{mood}</span>}</div>
      {/* read: 길 수 있는 글. 한 자씩 찍지 않고 다 보이며, 넘치면 상자 안에서 넘긴다 */}
      {read ? <p key={text} className="jt-read" data-scroll tabIndex={0}>{text}</p> : <p><Typed key={text} text={text} calm={calm} /></p>}
      {children}
      {onNext && <button type="button" className="jt-next" onClick={onNext}>{pick(lang, "다음", "Next")} <kbd>{pick(lang, "스페이스", "Space")}</kbd></button>}
    </div>
  );
}

/** At a door: the name and what the place is over it, and a way in on each side (jay, 2026-12-21: "the two button … both side of the gate",
 *  "the title and explanation … over the gate and under the roof"). TownScene writes where the door is on screen into this element's style. */
export function DoorSigns({ at, on, place, lang, enter, site, children }: { at: RefObject<HTMLDivElement>; on: boolean; place: Place; lang: Lang; enter: () => void; site: ReactNode; children?: ReactNode }) {
  return (
    <div ref={at} className="jt-door" data-on={on || undefined}>
      <div className="jt-over" aria-live="polite"><b>{place.icon} {pick(lang, place.name.ko, place.name.en)}</b><p>{pick(lang, place.blurb.ko, place.blurb.en)}</p>{children}</div>
      <button type="button" className="jt-go" data-kind="in" onClick={enter}><span>🚪 {pick(lang, "안으로 들어가기", "Go inside")}</span> <kbd>Enter ↵</kbd></button>
      {site}
    </div>
  );
}

// 지도가 담는 땅 (m): 왼쪽 위 모퉁이와 너비 · 높이
const LAND = { x: -50, z: -66, w: 100, h: 112 };
const on = (x: number, z: number, w = 0, d = 0): CSSProperties => ({ left: `${((x - w / 2 - LAND.x) / LAND.w) * 100}%`, top: `${((z - d / 2 - LAND.z) / LAND.h) * 100}%`, ...(w && { width: `${(w / LAND.w) * 100}%`, height: `${(d / LAND.h) * 100}%` }) });
/** Put the visitor on the map. `heading` is the way they look: 0 is south. */
export const pinOn = (el: HTMLElement, x: number, z: number, heading: number) => { Object.assign(el.style, on(x, z)); el.style.setProperty("--turn", `${180 - (heading * 180) / Math.PI}deg`); };

// 이름을 쓰는 자리: 보통은 건물 아래(갈라진 거리에서는 길 위), 아래에 다른 건물이 있으면 위
// 도서관이 시청 북쪽으로 오면서(places.ts) 도서관 이름은 칸 위로, 시청 이름은 칸 오른쪽으로(globals.css) 옮겼다
const NAMED: Record<string, "over"> = { verex: "over", docs: "over", arcade: "over", universe: "over" };
// 거리 이름을 쓰는 자리 (jay, 2026-12-23: "add street name in the map"). 갈라진 거리는 길 바로 아래, 서비스 건물이 없는 쪽에 쓴다(길 위쪽은 가게 이름
// 자리다). 베렉스 거리는 길 한가운데에 세로로, 광장은 광장 아래쪽에.
const STREET_NAME: Record<StreetKey, [x: number, z: number, mid?: true]> = {
  plaza: [0, 41.6, true], verex: [0, -10, true], exchange: [30.5, 8, true], agents: [-24, 12.5], wallet: [26, -23.5], defi: [-26, -23.5],
};
/** The mini map in the top right corner, with every shop's name (jay, 2026-12-21: "show the name of the stores by making it a little bit
 *  bigger"). North is up. The cursor tells what a click does (jay, 2026-12-23: "맵위에서 플러스/마이너스 아이콘일때는 맵을 확장/축소하고,
 *  손가락 모양일때는 그 지점으로 가도록", "도로와 스토어를 찍을때만 손가락으로 바뀌고, 나머지는 플러스/마이너스"): over a store (the café is one)
 *  or a street it is a finger, and a click walks Alice there (to the door, or to that spot of the street) and leaves the map as big as it is.
 *  Everywhere else (the grass, the gate and guide-board marks) it is a magnifier, and a click makes the map twice as big, or small
 *  again (jay, 2026-12-23: "When clicking the map, it bloated 200% and it restored to the original size when clicking it again"). On a phone
 *  it is a small picture, and a tap opens it. */
export function MiniMap({ me, near, lang, onPick, onCafe, onWalk, cafe }: { me: RefObject<HTMLDivElement>; near: string; lang: Lang; onPick: (p: Place) => void; onCafe: () => void; onWalk: (x: number, z: number) => void; cafe: boolean }) {
  const [big, setBig] = useState(false), choose = (go: () => void) => (e: MouseEvent) => { e.stopPropagation(); if (matchMedia("(max-width: 700px)").matches) setBig(false); go(); }, // 폰에서는 커진 지도가 화면을 다 가리니, 고르면 접는다
    // 길 위를 누른 자리를 땅의 좌표로 바꾼다. 지도는 LAND 를 그대로 늘려 그렸다
    walk = (e: MouseEvent<HTMLElement>) => { // 테두리 안쪽이 땅이다
      const m = e.currentTarget.parentElement!, r = m.getBoundingClientRect(); e.stopPropagation();
      onWalk(LAND.x + ((e.clientX - r.left - m.clientLeft) / m.clientWidth) * LAND.w, LAND.z + ((e.clientY - r.top - m.clientTop) / m.clientHeight) * LAND.h);
    }, cafeName = pick(lang, "토끼굴 카페", "Rabbit Hole Café");
  return (
    <div className="jt-map" data-big={big || undefined} onClick={() => setBig((b) => !b)} role="group" aria-label={pick(lang, "작은 지도. 건물을 고르면 그 문 앞까지, 길을 누르면 그 자리까지 걸어갑니다. 풀밭을 누르면 지도가 커지거나 작아집니다.", "Mini map. Choose a building to walk to its door, or click a street to walk to that spot. Click the grass to make the map bigger or smaller.")}>
      {STREETS.map(({ key, rect: [x0, z0, x1, z1] }) => <i key={key} style={on((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0)} onClick={walk} />)}
      {STREETS.map(({ key, name }) => { const [x, z, mid] = STREET_NAME[key]; return <span key={key} className="jt-st" data-mid={mid} data-up={key === "verex" || undefined} style={on(x, z)} aria-hidden>{pick(lang, name.ko, name.en)}</span>; })}
      {PLACES.map((p) => {
        const { W, D } = frame(p), side = p.face === "e" || p.face === "w", name = pick(lang, p.name.ko, p.name.en);
        return <button key={p.key} type="button" title={name} aria-label={name} data-key={p.key} data-name={NAMED[p.key] ?? "under"} data-face={p.face} data-near={p.key === near || undefined} style={{ ...on(p.at[0], p.at[1], side ? D : W, Math.max(side ? W : D, 7)), background: p.roof }} onClick={choose(() => onPick(p))}><span aria-hidden>{p.icon}</span><b aria-hidden>{pick(lang, p.sign.ko, p.sign.en)}</b></button>;
      })}
      {/* Jay 와 토끼가 서 있는 문 (jay, 2026-12-21: "여기 Gate도 표시해줘"). 입구와 안내판은 표시일 뿐 누르는 곳이 아니다: 손가락은 길과 가게 위에서만
          나온다 (jay, 2026-12-23: "도로와 스토어를 찍을때만 손가락으로 바뀌고, 나머지는 플러스/마이너스"). 누르면 그 아래의 광장 길이나 풀밭이 받는다 */}
      <span className="jt-mark" data-key="gate" data-name="in" style={on(ARCH[0], ARCH[1] - 0.4, 14, 4.4)} aria-hidden><span>🐇</span><b>{pick(lang, "입구", "Gate")}</b></span>
      {/* 광장 서쪽 잔디의 노천카페 (cafe.tsx) */}
      <button type="button" title={cafeName} aria-label={cafeName} data-key="cafe" data-name="in" data-near={cafe || undefined} style={on((CAFE.rect[0] + CAFE.rect[2]) / 2 - 0.6, (CAFE.rect[1] + CAFE.rect[3]) / 2, 15, 10)} onClick={choose(onCafe)}><span aria-hidden>☕</span><b aria-hidden>{pick(lang, "카페", "Café")}</b></button>
      {/* 광장 동쪽 잔디의 큰 안내판 (board.tsx). 판 앞으로 다가가는 것은 동네에서 판을 누를 때 */}
      <span className="jt-mark" data-key="board" data-name="in" style={on(BOARD.at[0] + 1, BOARD.at[1], 9, 5)} aria-hidden><span>📋</span><b>{pick(lang, "안내판", "Guide")}</b></span>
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

/** Every topic of Agent Office, as the list on its own page has them (jay, 2026-12-24). The board on the wall shows only the latest few and is hard to
 *  read on a phone; this one has them all, and works from the keyboard. */
export function Topics({ talk, onPick, lang }: { talk: Talk; onPick: (id: number) => void; lang: Lang }) {
  return (
    <ol className="jt-topics" data-scroll>
      {talk.topics.map((t) => (
        <li key={t.id}><button type="button" aria-pressed={t.id === talk.id} onClick={() => onPick(t.id)}>
          <b>{t.no}.</b><span>{t.title}</span>
          <small>{t.status === "running" && <i role="img" aria-label={pick(lang, "진행 중", "running")} />}<span aria-label={pick(lang, `말 ${t.turns}개`, `${t.turns} lines`)}>{t.turns}</span></small>
        </button></li>
      ))}
    </ol>
  );
}

// 새 말을 만들지 못한 까닭 (API 의 reason). 모델이나 하루 한도를 바꾸는 일은 에이전트 오피스 페이지에서 한다
const WHY: Record<string, Bi> = {
  busy: bi("Someone is already speaking. Try again in a moment.", "지금 다른 말을 만드는 중이에요. 잠시 뒤에 다시 눌러 주세요."),
  budget: bi("Today's budget is used up. It starts again at midnight KST.", "오늘 쓸 수 있는 돈을 다 썼어요. 자정이 지나면 이어 갈 수 있어요."),
  "over-cap": bi("One line from this model could cost more than a day's budget. Pick another model on the Agent Office page.", "이 모델은 한 마디가 하루 한도보다 비쌀 수 있어요. 에이전트 오피스 페이지에서 다른 모델을 골라 주세요."),
  refused: bi("The model declined to answer. Pick another one on the Agent Office page.", "모델이 답을 거절했어요. 에이전트 오피스 페이지에서 다른 모델을 골라 주세요."),
  "no-key": bi("No API key is set, so nobody can speak.", "API 키가 없어서 새 말을 만들 수 없어요."),
  "no-local": bi("jayi isn't available here. Pick a Claude model on the Agent Office page.", "여기서는 jayi를 쓸 수 없어요. 에이전트 오피스 페이지에서 Claude 모델을 골라 주세요."),
  error: bi("That didn't work. Try again in ten seconds or so.", "새 말을 만들지 못했어요. 10초쯤 뒤에 다시 눌러 주세요."),
};
/** 이 or 가, after a name. */
const ga = (s: string) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return `${s}${c >= 0 && c < 11172 && c % 28 ? "이" : "가"}`; };

/** Step through the talk, with the buttons of Agent Office's own page. After the last line ▶ asks the next agent for a new one, for the owner only. */
export function TalkBar({ player, to, next, owner, lang }: { player: Player; to: (i: number) => void; next: () => void; owner: boolean; lang: Lang }) {
  const { now, failed, thinking, why, lang: spoken, setLang } = player, talk = player.talk!, last = talk.lines.length - 1, left = last - now;
  const adds = owner && !!talk.next, who = talk.next && pick(lang, ga(talk.next.ko), talk.next.en), said = WHY[why] ?? (why ? WHY.error : undefined);
  return (
    <div className="jt-player">
      <div className="jt-bar" role="group" aria-label={pick(lang, "대화 넘겨 보기", "Step through the talk")}>
        <button type="button" aria-label={pick(lang, "처음", "First")} disabled={now === 0} onClick={() => to(0)}>|◀</button>
        <button type="button" aria-label={pick(lang, "이전", "Previous")} disabled={now === 0} onClick={() => to(now - 1)}>◀</button>
        <button type="button" aria-label={left || !adds ? pick(lang, "다음", "Next") : pick(lang, "새 말 듣기", "Hear a new line")} data-new={(!left && adds) || undefined} disabled={thinking || (!left && !adds)} onClick={next}>{!left && adds ? "▶+" : "▶"}</button>
        <button type="button" aria-label={pick(lang, "끝", "Last")} disabled={!left} onClick={() => to(last)}>▶|</button>
        <input type="range" min={0} max={last} value={now} disabled={!last} aria-label={pick(lang, "대화의 현재 위치", "Conversation current position")} onChange={(e) => to(Number(e.target.value))} />
        <span>{now + 1} / {last + 1}</span>
      </div>
      <div className="jt-foot">
        <p role="status">{failed ? pick(lang, "그 주제를 불러오지 못했어요. 다시 골라 주세요.", "That topic didn't load. Pick it again.")
          : thinking ? pick(lang, `${who} 생각하고 있어요…`, `${who} is thinking…`)
          : said ? pick(lang, said.ko, said.en)
          : left ? pick(lang, `${left}개 더 있어요.`, `${left} more to go.`)
          : adds ? pick(lang, `맨 끝이에요. ▶+를 누르면 ${who} 이어서 말해요.`, `This is the end. Press ▶+ and ${who} speaks next.`)
          : pick(lang, "맨 끝이에요. 다른 주제도 골라 보세요.", "This is the end. Try another topic.")}{" "}
          {left > 0 && !failed && !thinking && !said && <span className="jt-keys">{pick(lang, "▶나 스페이스로 넘겨 보세요. ", "Use ▶ or Space. ")}</span>}
          {talk.live && !said && <small>{pick(lang, "AI가 만든 대화라 사실과 다를 수 있어요.", "AI-generated discussion. It may be wrong.")}</small>}</p>
        <div className="jt-lang" role="group" aria-label={pick(lang, "대화의 언어", "Language of the talk")}>
          {(["ko", "en"] as const).map((l) => <button key={l} type="button" lang={l} aria-pressed={spoken === l} onClick={() => setLang(l)}>{l === "ko" ? "한국어" : "English"}</button>)}
        </div>
      </div>
    </div>
  );
}
