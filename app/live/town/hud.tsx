"use client";

import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { SPEEDS, actOf, actText, type Play } from "./trade";
import { RUN, marketOf } from "./run";

// 화면 위에 얹는 게임 화면들: 아래의 대화 상자, 그리고 베렉스 홀에서만 보이는 거래 기록과 재생 막대. 예전 3D 거리와 토끼굴의 것을 옮겼다.
// 작은 지도는 없다 (jay, 2026-12-21: "shown like game which is our previous version", "not map").

export const JAY_LINES: { mood: string; text: Bi }[] = [
  { mood: "👋", text: bi("Hi, I'm Jay. Welcome to J-Town! I'm glad you're here.", "안녕하세요, Jay예요. 제이타운에 어서 오세요! 와 주셔서 반가워요.") },
  { mood: "👉", text: bi("Walk up the street. Every building with a signboard is one of my services.", "길을 따라 걸어 보세요. 간판이 선 건물은 모두 제가 만든 서비스예요.") },
  { mood: "🚪", text: bi("Stop at a door and pick one: go inside and look around, or open the real site.", "문 앞에 멈추면 고를 수 있어요. 안에 들어가 둘러보거나, 실제 사이트를 열거나.") },
  { mood: "📈", text: bi("In the Verex hall, my payment agent walks from board to board and trades on evidence.", "베렉스 홀에서는 제 결제 에이전트가 가격판을 돌며 근거가 있을 때만 사요.") },
  { mood: "🏢", text: bi("In the Agent Office, you can listen in while the agents talk a topic through.", "에이전트 오피스에서는 에이전트들이 한 주제를 두고 나누는 이야기를 들을 수 있어요.") },
  { mood: "🐇", text: bi("That's all from me. Enjoy your walk!", "제 이야기는 여기까지예요. 즐겁게 둘러보세요!") },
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
export function Say({ who, mood, color, text, calm, live, onNext, lang, children }: {
  who: string; mood?: string; color?: string; text: string; calm: boolean; live?: boolean; onNext?: () => void; lang: Lang; children?: ReactNode;
}) {
  return (
    <div className="jt-say" style={{ borderColor: color }} aria-live={live ? "polite" : undefined}>
      <div className="jt-say-h" style={{ color }}><b>{who}</b>{mood && <span aria-hidden>{mood}</span>}</div>
      <p><Typed key={text} text={text} calm={calm} /></p>
      {children}
      {onNext && <button type="button" className="jt-next" onClick={onNext}>{pick(lang, "다음", "Next")} <kbd>{pick(lang, "스페이스", "Space")}</kbd></button>}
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
