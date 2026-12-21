"use client";

import { useEffect, useRef, useState, type ComponentType, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { STOCKS, officialAt, sessionAt, type Session } from "@/lib/jyse";
import { BALL, Bubble, DISC, Decal, Part, Pill, TUBE, glass, lit, type V3 } from "./art";
import { Bookshelf, Cabinet, Carrot, Coins, Counter, Desk, Monitor, Pedestal, Plant, RoundTable, Screen, Tank, Train, Turning, Words, type Row } from "./kit";
import { useBlock, useMarkets, usePool, useReserve, useShop, useVault, type Live } from "./live";
import { Bot, Jay } from "./people";
import { Trade, type Play } from "./trade";
import type { Talk } from "./talk";
import type { Floor } from "./walk";

// 건물 안 (jay, 2026-12-21: "for the rabbit to enter the house and see the space where what the venue provides like prediction market or
// agents talking"). 방마다 그 서비스가 무엇을 하는지 가구와 화면으로 보여 주고, 안내원 하나가 말로 설명한다.
// 화면의 숫자는 그 서비스에서 읽어 온 진짜 값이거나(live.ts), 지어낸 것이면 지어냈다고 적는다.
// 좌표는 방 가운데가 (0, 0), 안쪽 벽이 -z, 들어오는 문이 +z 다.

/** Facts the page hands over from the site's own data, so the rooms don't repeat them by hand. */
export type Facts = {
  map: { status: string; n: number; names: string }[]; mapNote: string;
  docs: { title: string; href: string }[];
  rules: { a: string; up: boolean }[]; rulesNote: string;
};
export type Ctx = {
  lang: Lang; night: boolean; calm: boolean; facts: Facts;
  talk: Talk | null; now: number;
  play: Play; trader: MutableRefObject<{ x: number; z: number }>; onThere: () => void; onNext: () => void;
};
/** A place to stand and read. `href` opens something other than the building's own page. */
export type Spot = { key: string; at: [number, number]; r?: number; who: Bi; text: Bi; href?: string; go?: Bi };
export type Room = Floor & { floor: "wood" | "tile" | "carpet"; tint: string; host: { at: [number, number]; lines: Bi[] }; spots: Spot[]; Stuff: ComponentType<Ctx> };

const QUIET = bi("No answer right now.", "지금은 답이 없습니다.");
const tx = (lang: Lang) => (b: Bi) => pick(lang, b.ko, b.en);
/** Rows from a live value, keeping "still loading" and "no answer" as they are. */
const rowsOf = <T,>(v: Live<T>, f: (x: T) => Row[]): Row[] | "off" | null => (v === null ? null : v === "off" ? "off" : f(v as T));
const HOST: [number, number] = [-3.6, 3.1]; // 문으로 들어오면 바로 왼쪽

/* ── the rooms with something of their own to say ─────────────────────────── */

function Verex({ lang, calm, play, trader, onThere, onNext }: Ctx) {
  const t = tx(lang), markets = useMarkets();
  return (<>
    <Screen at={[0, 7.45, -6.75]} w={15} h={3.9} title={t(bi("Open on Verex now", "지금 베렉스에서 열린 시장"))} off={t(QUIET)}
      rows={rowsOf(markets, (l) => l.slice(0, 5).map((m) => ({ a: m.title, b: `${t(bi("Yes", "예"))} ${Math.round(m.yes * 100)}¢` })))} />
    <Words text={t(bi("REPLAY · made-up sample", "다시 보기 · 지어낸 예시"))} at={[0, 5.02, -6.1]} w={5.4} h={0.44} bg="#8f7fdc" />
    <Trade play={play} spot={trader} lang={lang} calm={calm} onThere={onThere} onNext={onNext} />
    <Desk at={[9.4, 0, 1.2]} w={4.2}><Monitor at={[-1, 0, -0.1]} /><Monitor at={[0.7, 0, -0.1]} c="#fb7185" /></Desk>
    <group position={[9.4, 0, -0.5]}><Bot color="#f08a3a" seated /></group>
    <Plant at={[-13, 0, 4.6]} /><Plant at={[13, 0, 4.6]} />
  </>);
}

const SEATS: Record<string, { at: V3; turn: number; color: string }> = {
  optimist: { at: [-3.7, 0, -3], turn: 0, color: "#f8b62d" },
  coordinator: { at: [-1.2, 0, -3], turn: 0, color: "#7c7cf0" },
  jay: { at: [1.3, 0, -3], turn: 0, color: "#ef5148" },
  pessimist: { at: [3.7, 0, -0.9], turn: -1.1, color: "#7d93ad" },
  realist: { at: [-6.1, 0, -0.9], turn: 1.1, color: "#3fbf8f" },
};
export const seatOf = (key: string) => SEATS[key] ?? SEATS.coordinator;

function Office({ lang, calm, talk, now }: Ctx) {
  const t = tx(lang), line = talk?.lines[now];
  return (<>
    <Screen at={[-1.2, 5.3, -6.25]} w={11.6} h={2.7} title={t(bi("On the table today", "오늘의 주제"))} off={t(QUIET)}
      rows={talk ? [{ a: talk.title, sub: talk.live ? t(bi(`Topic ${talk.no} in Agent Office`, `에이전트 오피스의 ${talk.no}번 주제`)) : t(bi("Agent Office isn't answering, so these are sample lines.", "에이전트 오피스가 답하지 않아 예시 대화를 보여 줍니다.")) }] : null} />
    {/* 회의 탁자 */}
    <Part c="#ffffff" at={[-1.2, 1.05, -0.9]} s={[7, 0.2, 2.6]} />
    {[-3.8, 1.4].map((x) => <Part key={x} c="#8b9cc9" at={[x, 0.5, -0.9]} s={[0.5, 1, 1.6]} line={0.05} />)}
    {[-3.6, -1.2, 1.2].map((x, i) => <group key={x}><Part c="#fffaf0" at={[x, 1.18, -1.3 + (i % 2) * 0.5]} s={[0.7, 0.04, 0.9]} line={0.03} /><Part g={TUBE} c={i % 2 ? "#ef6a5a" : "#5b9fe3"} at={[x + 0.8, 1.3, -1]} s={[0.15, 0.26, 0.15]} line={0.035} /></group>)}
    {Object.entries(SEATS).filter(([k]) => k !== "jay").map(([k, s]) => <group key={k} position={s.at} rotation={[0, s.turn, 0]}><Bot color={s.color} seated /></group>)}
    {talk?.lines.some((l) => l.key === "jay") && <Jay at={SEATS.jay.at} turn={0} still={calm} seated />}
    {line && <Bubble who={line.who} text={line.text} color={seatOf(line.key).color} at={[seatOf(line.key).at[0], 2.75, seatOf(line.key).at[2]]} />}
    {/* 일하는 자리 */}
    {[-3.6, 0].map((z, i) => <group key={z}><Desk at={[8, 0, z]} turn={-Math.PI / 2} c="#ffffff" w={2.8}><Monitor at={[0, 0, -0.2]} c={i ? "#f8b62d" : "#4da3ff"} /></Desk><group position={[6.5, 0, z]} rotation={[0, Math.PI / 2, 0]}><Bot color={i ? "#e8506e" : "#22c55e"} seated /></group></group>)}
    <group position={[-9.2, 0, -4.6]}><Part c="#ffffff" at={[0, 0.8, 0]} s={[0.9, 1.6, 0.9]} line={0.06} /><Part g={TUBE} c="#8fc6f5" at={[0, 2.05, 0]} s={[0.36, 0.8, 0.36]} line={0.05} /></group>
    <Plant at={[-9.2, 0, 4.2]} /><Plant at={[9.2, 0, 4.2]} />
  </>);
}

function TownHall({ lang, facts }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[0, 4.5, -5.7]} w={11} h={3.9} title={t(bi("What is running", "무엇이 돌고 있나"))} off="" note={facts.mapNote}
      rows={facts.map.map((m, i) => ({ a: m.status, b: String(m.n), sub: m.names, c: ["#4ade80", "#f8d648", "#9fb0cf"][i] }))} />
    <group position={[0, 0, -0.6]}>
      <Part g={TUBE} c="#ffffff" at={[0, 0.95, 0]} s={[2.9, 0.2, 2.9]} />
      <Part g={TUBE} c="#f0a35e" at={[0, 0.45, 0]} s={[0.7, 0.9, 0.7]} line={0.06} />
      <mesh geometry={DISC} material={lit("#a5dd78")} position={[0, 1.07, 0]} scale={[2.7, 1, 2.7]} />
      <Part c="#f9d2c6" at={[0, 1.08, 0]} s={[0.4, 0.03, 4.9]} line={0} /><Part c="#f9d2c6" at={[0, 1.08, 0.8]} s={[4.7, 0.03, 0.4]} line={0} /><Part c="#f9d2c6" at={[0, 1.08, -0.9]} s={[4.6, 0.03, 0.4]} line={0} />
      {([[-0.9, -0.05, "#a99be3"], [0.9, -0.05, "#ef5148"], [-1.3, 1.5, "#f07059"], [1.2, 1.6, "#ee5a72"], [-1.4, -1.6, "#6fcb84"], [1.4, -1.6, "#5b8fe8"], [1.9, 0.1, "#f08a3a"], [-1.9, 0.1, "#5b7fd6"]] as const).map(([x, z, c], i) => (
        <group key={i}><Part c="#fffaf0" at={[x, 1.3, z]} s={[0.55, 0.46, 0.5]} line={0.03} /><Part c={c} at={[x, 1.58, z]} s={[0.68, 0.14, 0.62]} line={0.03} /></group>
      ))}
    </group>
    <Plant at={[-7.9, 0, -4.6]} /><Plant at={[7.9, 0, -4.6]} />
  </>);
}

function Library({ lang, facts }: Ctx) {
  return (<>
    {[-7, -3.5, 0, 3.5, 7].map((x) => <Bookshelf key={x} at={[x, 0, -5.4]} />)}
    <Bookshelf at={[-8.5, 0, -1.4]} turn={Math.PI / 2} /><Bookshelf at={[8.5, 0, -1.4]} turn={-Math.PI / 2} />
    <Words text={pick(lang, "제이버스를 설명하는 책 네 권", "Four books that explain Jayverse")} at={[0, 5.4, -5.85]} w={8} h={0.8} bg="#8f7fdc" />
    {facts.docs.map((d, i) => {
      const x = -4.8 + i * 3.2, c = ["#5b9fe3", "#6fcb84", "#f8b62d", "#e8506e"][i % 4];
      return (
        <group key={d.href} position={[x, 0, -1.2]}>
          <Part g={TUBE} c="#c77a52" at={[0, 0.6, 0]} s={[0.16, 1.2, 0.16]} line={0.05} />
          <group position={[0, 1.4, 0.05]} rotation={[0.5, 0, 0]}>
            <Part c={c} at={[0, 0, 0]} s={[1.7, 0.12, 1.15]} line={0.05} />
            {[-1, 1].map((k) => <Part key={k} c="#fffaf0" at={[k * 0.4, 0.1, 0]} s={[0.74, 0.1, 0.98]} line={0.03} />)}
          </group>
          <Pill text={d.title} at={[0, 2.75, 0]} h={0.56} />
        </group>
      );
    })}
  </>);
}

function Shop({ lang, calm }: Ctx) {
  const t = tx(lang), shop = useShop();
  return (<>
    <Screen at={[0, 4.6, -5.7]} w={8.4} h={3.2} title={t(bi("Golden Carrot", "황금 당근"))} off={t(bi("The Store's chain isn't answering.", "스토어의 체인이 답하지 않습니다."))}
      rows={rowsOf(shop, (s) => [{ a: t(bi("Price", "가격")), b: `${s.price.toFixed(2)} jUSD` }, { a: t(bi("Left in stock", "남은 수")), b: String(s.stock), c: "#f8d648" }])} />
    <Pedestal at={[0, 0, -1.4]} h={1.1} r={1}><Turning still={calm}><Carrot k={1.15} /></Turning></Pedestal>
    <Counter at={[6.2, 0, 0.6]} turn={-Math.PI / 2} w={4.4} c="#f07059" />
    <group position={[7.6, 0, 0.6]} rotation={[0, -Math.PI / 2, 0]}><Bot color="#f07059" /></group>
    <Part c="#4b4458" at={[6.2, 1.62, 1.6]} s={[0.8, 0.5, 0.7]} line={0.05} />
    {[-7, -5.2].map((x) => <group key={x}><Part c="#e58a62" at={[x, 0.55, -4.6]} s={[1.5, 1.1, 1.2]} line={0.06} />{[-0.35, 0.05, 0.42].map((k) => <Carrot key={k} at={[x + k, 0.9, -4.6 + (k > 0.3 ? 0.2 : 0)]} k={0.5} />)}</group>)}
    <Plant at={[7.9, 0, -4.6]} />
  </>);
}

function Observatory({ lang, calm, facts }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[-2.4, 4.5, -5.7]} w={9.6} h={3.9} title={t(bi("If the Fed raises rates…", "연준이 금리를 올리면…"))} off="" note={facts.rulesNote}
      rows={facts.rules.map((r) => ({ a: r.a, b: r.up ? t(bi("▲ up", "▲ 오름")) : t(bi("▼ down", "▼ 내림")), c: r.up ? "#4ade80" : "#fb7185" }))} />
    <group position={[5.8, 0, -1.6]}>
      {[0, 2.1, 4.2].map((a) => <Part key={a} g={TUBE} c="#8b7fc9" at={[Math.sin(a) * 0.6, 0.9, Math.cos(a) * 0.6]} s={[0.09, 1.9, 0.09]} r={[-Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35]} line={0.05} />)}
      <group position={[0, 2.2, 0]} rotation={[-0.75, 0.5, 0]}><Part g={TUBE} c="#ffd84d" at={[0, 0, -0.4]} s={[0.42, 3.6, 0.42]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c="#5b8fe8" at={[0, 0, -2.2]} s={[0.55, 0.4, 0.55]} r={[Math.PI / 2, 0, 0]} line={0.06} /></group>
    </group>
    <group position={[0, 0, -1]}>
      <Pedestal at={[-2.4, 0, 0]} c="#d3e6ff" h={0.7} r={1.3}><Turning still={calm} speed={0.5} bob={0}>
        <Part g={BALL} mat={lit("#ffd84d")} at={[0, 1.1, 0]} s={[0.55, 0.55, 0.55]} />
        {[["#5b9fe3", 1.2, 0.26], ["#ee5a72", 1.9, 0.34], ["#6fcb84", 2.5, 0.22]].map(([c, r, s], i) => <Part key={i} g={BALL} c={String(c)} at={[Math.sin(i * 2.2) * Number(r), 1.1, Math.cos(i * 2.2) * Number(r)]} s={[Number(s), Number(s), Number(s)]} line={0.05} />)}
      </Turning></Pedestal>
    </group>
    <Plant at={[7.9, 0, -4.6]} />
  </>);
}

function Arcade({ lang }: Ctx) {
  return (<>
    <Words text={pick(lang, "제이타운이 자라난 게임들", "The games J-Town grew from")} at={[0, 5.3, -5.75]} w={9} h={0.95} bg="#e8506e" />
    <Cabinet at={[-2.4, 0, -3.6]} c="#a99be3" screen="#7df3e6" /><Cabinet at={[2.4, 0, -3.6]} c="#5b9fe3" screen="#ffd97a" />
    <Pill text={pick(lang, "토끼굴 (Unity)", "Rabbit Hole (Unity)")} at={[-2.4, 4.3, -3.4]} h={0.6} /><Pill text={pick(lang, "3D 거리", "3D street")} at={[2.4, 4.3, -3.4]} h={0.6} />
    {[-6.6, 6.6].map((x, i) => <Cabinet key={x} at={[x, 0, -3.2]} turn={x < 0 ? 0.5 : -0.5} c={i ? "#6fcb84" : "#f07059"} screen="#33405e" />)}
    <RoundTable at={[5.2, 0, 1.6]} c="#ffd84d" />
  </>);
}

function ExchangeHall({ lang }: Ctx) {
  const t = tx(lang), pool = usePool(), live = pool !== null && pool !== "off" ? pool : null;
  return (<>
    <Screen at={[0, 4.9, -5.7]} w={9} h={2.9} title={t(bi("The pool, live from Sepolia", "Sepolia에서 읽은 지금의 풀"))} off={t(bi("Sepolia isn't answering.", "Sepolia가 답하지 않습니다."))}
      rows={rowsOf(pool, (p) => [{ a: t(bi("Price of 1 JYVE", "JYVE 하나의 값")), b: `${p.price} jUSD` }])} note={t(bi("Test tokens, with no real value", "값이 없는 시험용 토큰입니다"))} />
    {/* 풀의 두 쪽은 값으로 치면 늘 같다. 그래서 높이도 같다 */}
    <Tank at={[-3.4, 0, -2.4]} c="#f8b62d" level={0.7} /><Tank at={[3.4, 0, -2.4]} c="#4ade80" level={0.7} />
    <Part g={TUBE} c="#ffffff" at={[0, 0.7, -2.4]} s={[0.24, 3.9, 0.24]} r={[0, 0, Math.PI / 2]} line={0.05} />
    <Pill text={`${live ? live.jyve : "…"} JYVE`} at={[-3.4, 2.9, -0.6]} h={0.62} /><Pill text={`${live ? live.jusd : "…"} jUSD`} at={[3.4, 2.9, -0.6]} h={0.62} />
    <Plant at={[-7.9, 0, -4.6]} /><Plant at={[7.9, 0, -4.6]} />
  </>);
}

const SESSION: Record<Session, Bi> = {
  pre: bi("Pre-market", "개장 전 거래"), regular: bi("Market open", "정규장"), post: bi("After hours", "마감 후 거래"), overnight: bi("Overnight", "야간 거래"), weekend: bi("Closed for the weekend", "주말 휴장"),
};
function StockFloor({ lang, calm }: Ctx) {
  const t = tx(lang), [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(id); }, []);
  return (<>
    <Screen at={[0, 4.6, -5.7]} w={10.4} h={3.9} title={`JYSE · ${t(SESSION[sessionAt(now)])}`} off="" note={t(bi("Every company and price here is made up", "회사도 값도 모두 지어낸 것입니다"))}
      rows={STOCKS.map((s) => ({ a: `${s.symbol}  ${t(s.name)}`, b: `$${officialAt(s, now).price.toFixed(2)}` }))} />
    {[-4.8, 0, 4.8].map((x, i) => <group key={x}><Desk at={[x, 0, -1.6]} w={3.2}><Monitor at={[-0.7, 0, -0.1]} turn={0.12} c={["#4ade80", "#fb7185", "#4da3ff"][i]} /><Monitor at={[0.7, 0, -0.1]} turn={-0.12} c="#f8d648" /></Desk><group position={[x, 0, -3.1]}><Bot color={["#e8506e", "#5b9fe3", "#6fcb84"][i]} seated /></group></group>)}
    <group position={[6.4, 0, 2.2]}><Part g={TUBE} c="#c77a52" at={[0, 0.8, 0]} s={[0.12, 1.6, 0.12]} line={0.05} /><Turning still={calm} speed={0} bob={0.04}><Part g={BALL} c="#ffd84d" at={[0, 1.85, 0]} s={[0.55, 0.5, 0.55]} /></Turning></group>
  </>);
}

function Bank({ lang }: Ctx) {
  const t = tx(lang), r = useReserve(), live = r !== null && r !== "off" ? r : null, won = (n: number) => n.toLocaleString("en-US");
  const gap = live ? live.bank - live.supply : 0, tilt = live ? Math.max(-0.18, Math.min(0.18, (gap / Math.max(live.supply, 1)) * 2)) : 0; // 은행 쪽이 무거우면 왼쪽으로 기운다
  return (<>
    <Screen at={[-1.6, 4.6, -5.7]} w={10.6} h={3.4} title={t(bi("Is every jKRW backed?", "jKRW는 모두 뒷받침되나"))} off={t(bi("The demo bank is closed right now.", "데모 은행이 지금은 닫혀 있습니다."))} note={t(bi("The bank and the won are made up", "은행도 원화도 지어낸 것입니다"))}
      rows={rowsOf(r, (x) => [{ a: t(bi("The bank signed for", "은행이 서명한 금액")), b: `₩${won(x.bank)}` }, { a: t(bi("jKRW on the chain", "체인에 발행된 jKRW")), b: won(x.supply), c: "#f8d648" }])} />
    <group position={[-0.6, 0, -1.4]}>
      <Part g={TUBE} c="#ffffff" at={[0, 0.2, 0]} s={[1.1, 0.4, 1.1]} line={0.06} /><Part g={TUBE} c="#f0a35e" at={[0, 1.5, 0]} s={[0.14, 2.4, 0.14]} line={0.05} />
      <group position={[0, 2.7, 0]} rotation={[0, 0, tilt]}>
        <Part c="#f0a35e" at={[0, 0, 0]} s={[4.6, 0.18, 0.24]} line={0.05} />
        {[-2.1, 2.1].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, 0, -tilt]}><Part g={TUBE} c="#8b7fc9" at={[0, -0.6, 0]} s={[0.03, 1.2, 0.03]} line={0.02} /><Part g={TUBE} c="#ffffff" at={[0, -1.25, 0]} s={[0.85, 0.12, 0.85]} line={0.05} />{x < 0 ? <Coins at={[0, -1.18, 0]} n={4} /> : <Coins at={[0, -1.18, 0]} n={4} c="#7df3e6" />}</group>)}
      </group>
    </group>
    <Pill text={t(bi("Won in the bank", "은행의 원화"))} at={[-2.8, 0.7, -0.2]} h={0.56} /><Pill text="jKRW" at={[1.6, 0.7, -0.2]} h={0.56} />
    {/* 금고 */}
    <group position={[6.6, 2.5, -5.6]}><Part g={TUBE} c="#8b9cc9" at={[0, 0, 0]} s={[1.9, 0.5, 1.9]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c="#dfe9f7" at={[0, 0, 0.3]} s={[1.45, 0.2, 1.45]} r={[Math.PI / 2, 0, 0]} line={0.06} />{[0, 1.05, 2.1].map((a) => <Part key={a} c="#ffd84d" at={[0, 0, 0.5]} s={[1.5, 0.14, 0.14]} r={[0, 0, a]} line={0.04} />)}</group>
    <Coins at={[4.2, 0, -4.4]} n={7} /><Coins at={[5, 0, -4]} n={4} /><Coins at={[3.6, 0, -3.8]} n={3} />
    <Plant at={[-7.9, 0, -4.6]} />
  </>);
}

function Workshop({ lang, calm }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[0, 4.6, -5.7]} w={11} h={3.7} title={t(bi("What the agent may do, and who holds it to that", "에이전트가 할 수 있는 일과, 그것을 지키는 쪽"))} off=""
      rows={[
        { a: t(bi("Buy, and only at this Store", "이 스토어에서 사는 일만")), b: t(bi("the delegation", "위임")) },
        { a: t(bi("Until the time you set", "정한 시각까지만")), b: t(bi("the delegation", "위임")) },
        { a: t(bi("Up to the amount you set", "정한 금액까지만")), b: t(bi("the jUSD token", "jUSD 토큰")), c: "#f8d648" },
        { a: t(bi("Not if the price has gone up", "결정한 뒤 값이 오르면 사지 않기")), b: t(bi("the Store", "스토어")), c: "#4da3ff" },
      ]} />
    <Desk at={[1.2, 0, -2]} w={6} d={1.8} c="#e58a62">
      <group position={[-1.6, 0, 0]} scale={0.7}><Part g={BALL} c="#4da3ff" at={[0, 0.62, 0]} s={[0.5, 0.62, 0.44]} line={0.05} /></group>
      <group position={[-0.3, 0, 0.1]} scale={0.8}><Part c="#ffffff" at={[0, 0.34, 0]} s={[0.86, 0.66, 0.66]} line={0.05} /><Part c="#4b4458" at={[0, 0.34, 0.32]} s={[0.64, 0.4, 0.08]} line={0} />{[-1, 1].map((k) => <mesh key={k} geometry={BALL} material={lit("#7df3e6")} position={[k * 0.16, 0.36, 0.38]} scale={[0.07, 0.1, 0.03]} />)}</group>
      <Part c="#ef5148" at={[1.9, 0.3, 0]} s={[1.3, 0.6, 0.7]} line={0.05} /><Part g={TUBE} c="#8b7fc9" at={[1.9, 0.72, 0]} s={[0.06, 0.9, 0.06]} r={[0, 0, Math.PI / 2]} line={0.03} />
    </Desk>
    <group position={[5.9, 0, -0.6]}><Turning still={calm} speed={0.5} bob={0.05}><Bot color="#4da3ff" /></Turning></group>
    <Pill text={t(bi("Shopping Agent", "쇼핑 에이전트"))} at={[5.9, 3.2, -0.6]} h={0.6} bg="#d9ecff" />
    {[-7.2, -5.9].map((x, i) => <Part key={x} c={i ? "#8fd98a" : "#f8d648"} at={[x, 0.65, -4.6]} s={[1.15, 1.3, 1.15]} line={0.06} />)}
    <Carrot at={[-7.2, 1.3, -4.6]} k={0.6} />
  </>);
}

function WalletShop({ lang }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[-1.8, 3.6, -5.6]} w={7.4} h={5} title={t(bi("Before you sign", "서명하기 전에"))} off="" note={t(bi("An example of the preview", "미리 보기의 예입니다"))}
      rows={[
        { a: t(bi("What leaves your account", "나가는 것")), b: "−0.01 ETH", c: "#fb7185" },
        { a: t(bi("What arrives", "들어오는 것")), b: "+0.01 jeETH" },
        { a: t(bi("The fee for the network", "네트워크 수수료")), b: t(bi("shown", "보여 줌")), c: "#9fb0cf" },
        { a: t(bi("Anything dangerous", "위험한 것")), b: t(bi("none found", "찾지 못함")), c: "#4ade80" },
      ]} />
    <group position={[5, 0, -4.4]}>
      <Part c="#8b9cc9" at={[0, 1.7, 0]} s={[3, 3.4, 1.8]} /><Part c="#dfe9f7" at={[0, 1.7, 0.95]} s={[2.4, 2.8, 0.12]} line={0.06} />
      <Part g={TUBE} c="#ffd84d" at={[0, 1.8, 1.08]} s={[0.55, 0.16, 0.55]} r={[Math.PI / 2, 0, 0]} line={0.05} />
      {[0, 1.57].map((a) => <Part key={a} c="#4b4458" at={[0, 1.8, 1.2]} s={[0.8, 0.09, 0.08]} r={[0, 0, a]} line={0} />)}
    </group>
    <Counter at={[0.8, 0, -1.2]} w={5} c="#f0633f" />
    {([[-0.8, "#3fae93"], [0.8, "#8f7fdc"], [2.4, "#f8b62d"]] as const).map(([x, c]) => <group key={x} position={[x, 1.36, -1.1]}><Part c={c} at={[0, 0.3, 0]} s={[0.95, 0.6, 0.3]} line={0.05} /><Part c="#ffd84d" at={[0.3, 0.32, 0.17]} s={[0.2, 0.2, 0.06]} line={0.03} /></group>)}
    <Plant at={[-7.9, 0, -4.6]} />
  </>);
}

const LINES: { x: number; c: string; name: Bi; id: string; what: Bi }[] = [
  { x: -6.4, c: "#6fcb84", name: bi("Jayverse devnet", "제이버스 데브넷"), id: "313370", what: bi("the cloud services share it", "클라우드 서비스들이 함께 쓴다") },
  { x: 0, c: "#5b8fe8", name: bi("Sepolia", "Sepolia"), id: "11155111", what: bi("Ethereum's public testnet", "이더리움의 공개 테스트넷") },
  { x: 6.4, c: "#f08a3a", name: bi("Local chain", "로컬 체인"), id: "11155111", what: bi("on the developer's computer", "개발자의 컴퓨터 안") },
];
function Station({ lang }: Ctx) {
  const t = tx(lang), block = useBlock();
  return (<>
    {LINES.map((l, i) => (
      <group key={l.x}>
        <Screen at={[l.x, 5.15, -5.7]} w={5.6} h={2.4} title={t(l.name)} off="" rows={[
          i === 1 ? { a: t(bi("Block now", "지금 블록")), b: block === null ? "…" : block === "off" ? "–" : block.toLocaleString("en-US") } : { a: t(l.what), sub: undefined },
          { a: t(bi("Chain ID", "체인 ID")), b: l.id, c: "#f8d648" },
        ]} />
        <Train at={[l.x, 0, -3.9]} c={l.c} />
      </group>
    ))}
    {[-3.2, 3.2].map((x) => <group key={x}><Part c="#e58a62" at={[x, 0.55, -1.6]} s={[1, 0.16, 3]} line={0.05} />{[-2.7, -0.5].map((z) => <Part key={z} c="#8b7fc9" at={[x, 0.25, z]} s={[0.8, 0.5, 0.16]} line={0.04} />)}</group>)}
  </>);
}

function Greenhouse({ lang, calm }: Ctx) {
  const t = tx(lang), v = useVault();
  const sway = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (sway.current && !calm) sway.current.rotation.z = Math.sin(clock.elapsedTime * 1.1) * 0.02; });
  return (<>
    <Screen at={[0, 5, -5.7]} w={9.4} h={2.9} title={t(bi("jeETH, live from Sepolia", "Sepolia에서 읽은 지금의 jeETH"))} off={t(bi("Sepolia isn't answering.", "Sepolia가 답하지 않습니다."))}
      rows={rowsOf(v, (x) => [{ a: t(bi("ETH in the pool", "풀에 모인 ETH")), b: `${x.pooled} ETH` }, { a: t(bi("Value of 1 share", "지분 하나의 값")), b: `${x.rate} ETH`, c: "#f8d648" }])} />
    <group position={[0, 0, -1.9]}>
      <Part g={TUBE} c="#e58a62" at={[0, 0.35, 0]} s={[1.7, 0.7, 1.7]} /><Part g={TUBE} c="#8a5a3c" at={[0, 0.68, 0]} s={[1.5, 0.12, 1.5]} line={0} />
      <group ref={sway}><Part g={TUBE} c="#c77a52" at={[0, 1.6, 0]} s={[0.22, 2, 0.22]} line={0.05} />
        {[[0, 3.2, 0, 1], [-0.8, 2.6, 0.2, 0.75], [0.85, 2.7, 0.1, 0.8]].map(([x, y, z, r]) => <Part key={x} g={BALL} c="#6fcb84" at={[x, y, z]} s={[r, r, r]} />)}
        {[[-0.4, 3.4, 0.85], [0.5, 2.9, 0.85], [-0.95, 2.4, 0.85], [0.1, 2.5, 0.8], [0.95, 3.2, 0.7]].map(([x, y, z]) => <Part key={x} g={BALL} mat={lit("#ffd84d")} at={[x, y, z]} s={[0.17, 0.17, 0.17]} line={0.04} />)}
      </group>
    </group>
    {[-6.6, 6.6].map((x) => <group key={x}><Part c="#ffffff" at={[x, 0.45, -1.8]} s={[1.8, 0.9, 5.4]} line={0.06} /><Part c="#8a5a3c" at={[x, 0.92, -1.8]} s={[1.5, 0.06, 5.1]} line={0} />
      {[-3.7, -2.4, -1.1, 0.2].map((z, i) => <group key={z} position={[x, 0.95, z]}><Part g={TUBE} c="#3f9d6e" at={[0, 0.3 + i * 0.1, 0]} s={[0.05, 0.6 + i * 0.2, 0.05]} line={0.03} /><Part g={BALL} c={["#f3a6cc", "#f8d648", "#8fc6f5", "#ee5a72"][i]} at={[0, 0.75 + i * 0.2, 0]} s={[0.32, 0.32, 0.32]} line={0.05} /></group>)}</group>)}
    {[-7.6, 7.6].map((x) => <mesh key={x} material={glass()} position={[x, 5.2, -5.6]} scale={[2.4, 2.4, 0.1]}><boxGeometry /></mesh>)}
  </>);
}

function TraderDesk({ lang }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[0, 4.6, -5.7]} w={10.4} h={3.8} title={t(bi("What this agent's key can do", "이 에이전트의 키로 할 수 있는 일"))} off=""
      rows={[
        { a: t(bi("Buy on Verex from your account", "내 계정으로 베렉스에서 사기")), b: t(bi("Yes", "됨")) },
        { a: t(bi("Go past the total or the deadline", "정한 총액이나 시각을 넘기기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
        { a: t(bi("Sell", "팔기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
        { a: t(bi("Send your money anywhere", "내 돈을 다른 곳으로 보내기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
      ]} />
    <Desk at={[0.6, 0, -1.6]} w={5.6} d={1.7} c="#ffffff">{[-1.6, 0, 1.6].map((x, i) => <Monitor key={x} at={[x, 0, -0.2 + Math.abs(x) * 0.12]} turn={-x * 0.16} c={["#4ade80", "#4da3ff", "#fb7185"][i]} />)}</Desk>
    <group position={[0.6, 0, -3.2]}><Bot color="#a855f7" seated /></group>
    <Plant at={[-7.9, 0, -4.6]} /><Plant at={[7.9, 0, -4.6]} />
  </>);
}

const STOPS: { x: number; c: string; name: Bi }[] = [
  { x: -8, c: "#f07059", name: bi("🛒 Shop", "🛒 상점") }, { x: -4, c: "#f8b62d", name: bi("🏦 Banks", "🏦 은행들") }, { x: 0, c: "#3fae93", name: bi("👛 Wallet", "👛 지갑") },
  { x: 4, c: "#5b8fe8", name: bi("📜 Contract", "📜 컨트랙트") }, { x: 8, c: "#a99be3", name: bi("🔒 Final", "🔒 확정") },
];
function Settlement({ lang, calm }: Ctx) {
  const t = tx(lang), coin = useRef<THREE.Group>(null);
  // 동전 하나가 다섯 자리를 차례로 건너뛴다
  useFrame(({ clock }) => {
    if (!coin.current || calm) return;
    const s = (clock.elapsedTime * 0.55) % 5, i = Math.floor(s), k = Math.min(1, Math.max(0, (s - i - 0.35) / 0.5)), last = i === 4;
    coin.current.position.set(last ? 8 : -8 + (i + k) * 4, 2.1 + (last ? 0 : Math.sin(k * Math.PI) * 1.3), -1.8);
    coin.current.rotation.y = clock.elapsedTime * 3;
  });
  return (<>
    <Screen at={[0, 5.2, -5.7]} w={11.5} h={2.6} title={t(bi("One $20 card payment, five stops", "카드로 낸 20달러가 지나는 다섯 자리"))} off=""
      rows={[{ a: t(bi("You only feel one tap. Behind it, two systems move the money.", "느끼는 것은 카드 한 번뿐이지만, 뒤에서는 두 체계가 돈을 옮깁니다.")) }]} />
    {STOPS.map((s) => <group key={s.x}><Pedestal at={[s.x, 0, -1.8]} c={s.c} h={1.2} r={0.95} /><Pill text={t(s.name)} at={[s.x, 3.3, -2.4]} h={0.66} /></group>)}
    <group ref={coin} position={[-8, 2.1, -1.8]}><Part g={TUBE} c="#ffd84d" at={[0, 0, 0]} s={[0.5, 0.14, 0.5]} r={[Math.PI / 2, 0, 0]} line={0.05} /></group>
    {[-6, -2, 2, 6].map((x) => <Decal key={x} k="fence" c="#fff" night={false} at={[x, 0.45, -3.6]} w={3.6} h={0.9} repeat={2} />)}
  </>);
}

/* ── every room, by building ──────────────────────────────────────────────── */

export const ROOMS: Record<string, Room> = {
  verex: {
    size: [29, 14, 9.6], floor: "tile", tint: "#d9d2f0", Stuff: Verex,
    blocks: [[-14, -7, 14, -5.4], [7.3, -1.2, 11.5, 1.9]],
    host: { at: [-3.8, 4], lines: [
      bi("Welcome to Verex! People here trade Yes and No on questions about the future.", "베렉스에 오신 걸 환영해요! 앞으로 일어날 일을 두고 ‘예’와 ‘아니요’를 사고파는 곳이에요."),
      bi("The price is the market's guess. Yes at 60¢ means it thinks 60% is about right.", "가격이 곧 시장의 예상이에요. ‘예’가 60센트면 확률을 60%쯤으로 본다는 뜻이죠."),
      bi("The big screen at the top shows markets that are open right now.", "맨 위 큰 화면에는 지금 열려 있는 시장이 나와요."),
      bi("The six boards below it are a replay. The blue robot buys, or gets stopped, on a made-up sample.", "그 아래 가격판 여섯 개는 다시 보기예요. 파란 로봇이 지어낸 예시 기록대로 사기도 하고 막히기도 해요."),
    ] },
    spots: [{ key: "maker", at: [9.4, 3.2], who: bi("🤖 Market maker", "🤖 마켓메이커"), text: bi("I always have a price ready, so you never wait for someone to trade with. After every trade I set new prices.", "저는 늘 가격을 내놓고 있어요. 그래서 거래할 상대를 기다리지 않아도 돼요. 거래가 끝날 때마다 가격을 새로 내요.") }],
  },
  office: {
    size: [21, 13, 7.6], floor: "carpet", tint: "#b9cbe8", Stuff: Office,
    blocks: [[-4.8, -3.7, 2.4, 0.5], [-6.7, -1.6, -5.5, -0.2], [3.1, -1.6, 4.3, -0.2], [5.9, -5, 8.8, 1.4], [-9.8, -5.2, -8.6, -4]],
    host: { at: [-3.8, 4], lines: [
      bi("Welcome to the Agent Office! Shh, a meeting is going on.", "에이전트 오피스에 오신 걸 환영해요! 쉿, 지금 회의 중이에요."),
      bi("Each agent takes one side of the topic, and a coordinator pulls it together.", "에이전트마다 한쪽 입장을 맡고, 조율자가 이야기를 모아요."),
      bi("Walk up to the table to follow what they say.", "탁자 앞으로 가면 무슨 말을 하는지 따라 읽을 수 있어요."),
    ] },
    spots: [{ key: "table", at: [-1.2, 1.8], r: 2, who: bi("The meeting", "회의"), text: bi("The agents are getting ready.", "에이전트들이 준비하고 있어요.") }],
  },
  map: {
    size: [19, 12, 7.2], floor: "wood", tint: "#f0c08c", Stuff: TownHall,
    blocks: [[-2.9, -3.5, 2.9, 2.3]],
    host: { at: [-4, 3.6], lines: [
      bi("Welcome to Town Hall! This is where you see all of Jayverse at once.", "시청에 오신 걸 환영해요! 제이버스 전체를 한눈에 보는 곳이에요."),
      bi("The screen counts what works now, what partly works and what is only planned.", "화면에는 지금 돌아가는 것, 일부만 되는 것, 아직 계획인 것이 나와요."),
    ] },
    spots: [{ key: "model", at: [4.1, 0.4], r: 2, who: bi("🗺️ The model town", "🗺️ 동네 모형"), text: bi("On the real map you can click a service and see what it calls and what calls it.", "실제 지도에서는 서비스를 누르면 무엇을 부르고 무엇이 그것을 부르는지 볼 수 있어요.") }],
  },
  docs: {
    size: [19, 12, 7], floor: "wood", tint: "#e9b48a", Stuff: Library,
    blocks: [[-9, -6, 9, -4.8], [-9.5, -3.3, -8, 0.5], [8, -3.3, 9.5, 0.5], ...[-4.8, -1.6, 1.6, 4.8].map((x): [number, number, number, number] => [x - 0.6, -1.7, x + 0.6, -0.8])],
    host: { at: HOST, lines: [
      bi("Welcome to the Library! These four books explain Jayverse from the start.", "도서관에 오신 걸 환영해요! 이 책 네 권이 제이버스를 처음부터 설명해 줘요."),
      bi("Stand at a book to open it. The chat rabbit reads these same pages before it answers.", "책 앞에 서면 펼칠 수 있어요. 채팅하는 토끼도 답하기 전에 이 글들을 읽어요."),
    ] },
    spots: [-4.8, -1.6, 1.6, 4.8].map((x, i) => ({
      key: `book${i}`, at: [x, 0.5], r: 1.55, href: `docs:${i}`, go: bi("Read it", "읽기"),
      who: [bi("📘 What is Jayverse?", "📘 제이버스란?"), bi("📗 The parts", "📗 구성 요소"), bi("📙 Real or not", "📙 진짜와 가짜"), bi("📕 Scenarios", "📕 시나리오")][i],
      text: [
        bi("What Jayverse is and what it is made of.", "제이버스가 무엇이고 무엇으로 이루어졌는지."),
        bi("Every service, one by one, with whether it runs today.", "서비스를 하나씩, 지금 돌아가는지까지."),
        bi("Which parts are working code, and which money and companies are made up.", "무엇이 실제로 도는 코드이고, 어떤 돈과 회사가 지어낸 것인지."),
        bi("Step-by-step stories of what happens when someone uses it.", "누군가 쓸 때 무슨 일이 일어나는지, 단계별 이야기."),
      ][i],
    })),
  },
  store: {
    size: [18, 12, 7], floor: "tile", tint: "#f6d9c4", Stuff: Shop,
    blocks: [[-1.1, -2.5, 1.1, -0.3], [5.5, -1.7, 7.9, 2.9], [-7.8, -5.3, -4.4, -3.9]],
    host: { at: HOST, lines: [
      bi("Welcome to the Store! We sell one thing: the Golden Carrot.", "스토어에 오신 걸 환영해요! 저희는 딱 하나, 황금 당근만 팔아요."),
      bi("You pay in jUSD, and the carrot goes straight to your own account.", "jUSD로 내면 당근이 내 계정으로 바로 들어와요."),
      bi("An agent can shop here for you too. They build it in the Workshop.", "에이전트가 대신 사러 오기도 해요. 그 에이전트는 공방에서 만들어요."),
    ] },
    spots: [{ key: "carrot", at: [0, 0.9], who: bi("🥕 Golden Carrot", "🥕 황금 당근"), text: bi("A collectible in limited supply. The price drops when the Store runs a sale.", "수량이 정해진 수집품이에요. 스토어가 할인하면 가격이 내려가요.") }],
  },
  universe: {
    size: [18, 12, 7.2], floor: "carpet", tint: "#8fa7e0", Stuff: Observatory,
    blocks: [[-3.8, -2.4, -1, 0.4], [4.8, -2.8, 6.8, -0.6]],
    host: { at: HOST, lines: [
      bi("Welcome to the Observatory! From here you watch what moves the markets.", "전망대에 오신 걸 환영해요! 무엇이 시장을 움직이는지 내다보는 곳이에요."),
      bi("Pick a trigger and follow the push, step by step, down to stocks and coins.", "계기를 하나 고르면 그 힘이 주식과 코인까지 어떻게 내려가는지 따라갈 수 있어요."),
    ] },
    spots: [{ key: "scope", at: [5.4, 0.6], who: bi("🔭 The telescope", "🔭 망원경"), text: bi("Every arrow on the market map also says when it does not hold. It is a study aid, not advice.", "시장 지도의 화살표마다 맞지 않는 때도 적혀 있어요. 공부하려고 만든 것이지 투자 조언은 아니에요.") }],
  },
  arcade: {
    size: [18, 12, 6.8], floor: "carpet", tint: "#7a6bb8", Stuff: Arcade,
    blocks: [[-3.5, -4.4, -1.3, -2.4], [1.3, -4.4, 3.5, -2.4], [-7.8, -4.4, -5.4, -2], [5.4, -4.4, 7.8, -2], [4, 0.4, 6.4, 2.8]],
    host: { at: HOST, lines: [
      bi("Welcome to the Arcade! Before J-Town there was one street, and you can still play it.", "오락실에 오신 걸 환영해요! 제이타운이 생기기 전에는 거리가 하나뿐이었어요. 지금도 해 볼 수 있어요."),
      bi("The left machine is the Unity version. The right one is the first 3D street.", "왼쪽은 Unity로 만든 것이고, 오른쪽은 처음 만든 3D 거리예요."),
    ] },
    spots: [
      { key: "hole", at: [-2.4, -1.4], r: 1.9, href: "/live/hole", go: bi("Play", "해 보기"), who: bi("🐇 Rabbit Hole", "🐇 토끼굴"), text: bi("Verex Street rebuilt in Unity.", "베렉스 거리를 Unity로 다시 만든 것이에요.") },
      { key: "old", at: [2.4, -1.4], r: 1.9, href: "/live/street", go: bi("Play", "해 보기"), who: bi("🕹️ 3D street", "🕹️ 3D 거리"), text: bi("The first street, where the payment agent walked from board to board.", "결제 에이전트가 가격판 사이를 걸어 다니던 첫 거리예요.") },
    ],
  },
  street: {
    size: [22, 12, 7.2], floor: "tile", tint: "#f5e3a4", Stuff: Settlement,
    blocks: [-8, -4, 0, 4, 8].map((x): [number, number, number, number] => [x - 0.95, -2.75, x + 0.95, -0.85]),
    host: { at: HOST, lines: [
      bi("Welcome to the Settlement room! Watch the coin: that is a $20 card payment.", "정산실에 오신 걸 환영해요! 저 동전을 보세요. 카드로 낸 20달러예요."),
      bi("Stand at any stop to hear what happens there.", "자리마다 서 보면 거기서 무슨 일이 일어나는지 들려 드려요."),
    ] },
    spots: STOPS.map((s, i) => ({
      key: `stop${i}`, at: [s.x, 0.4], r: 1.8, who: s.name,
      text: [
        bi("You tap your card for a $20 hoodie. Nothing has moved yet. It is only a request.", "20달러짜리 후디를 사려고 카드를 댑니다. 아직 아무것도 움직이지 않았고, 요청일 뿐이에요."),
        bi("The shop's bank asks your bank, through the card network: will this be paid?", "상점의 은행이 카드망을 거쳐 내 은행에 물어요. 이 돈을 낼 수 있나요?"),
        bi("Your balance is in stablecoins. They turn into dollars on the spot, so the card network never sees any crypto.", "내 잔액은 스테이블코인이에요. 그 자리에서 달러로 바뀌기 때문에 카드망에는 크립토가 보이지 않아요."),
        bi("A helper pays the network fee and calls the settlement contract, which moves the stablecoins.", "도우미가 네트워크 수수료를 대신 내고 정산 컨트랙트를 불러 스테이블코인을 옮겨요."),
        bi("The block is final and the payment can't be undone. The shop's bank gets its dollars later.", "블록이 확정되면 되돌릴 수 없어요. 상점의 은행은 달러를 나중에 받아요."),
      ][i],
    })),
  },
  exchange: {
    size: [18, 12, 7.2], floor: "tile", tint: "#cdeedd", Stuff: ExchangeHall,
    blocks: [[-5, -4, -1.8, -0.8], [1.8, -4, 5, -0.8], [-1.8, -2.8, 1.8, -2]],
    host: { at: HOST, lines: [
      bi("Welcome to the Exchange! Here you swap JYVE and jUSD.", "거래소에 오신 걸 환영해요! 여기서는 JYVE와 jUSD를 서로 바꿔요."),
      bi("There is no price tag. The balance of these two tanks is the price.", "정해진 가격표는 없어요. 이 두 통의 비율이 곧 가격이에요."),
      bi("Take JYVE out and put jUSD in, and JYVE gets dearer. Each swap leaves 0.30% in the tanks.", "JYVE를 꺼내고 jUSD를 넣으면 JYVE가 비싸져요. 바꿀 때마다 0.30%가 통에 남아요."),
    ] },
    spots: [{ key: "pool", at: [0, 0.4], who: bi("🔄 The two tanks", "🔄 두 개의 통"), text: bi("Measured in money, both sides are always worth the same, so they stand level.", "돈으로 치면 양쪽의 값은 늘 같아요. 그래서 높이도 같아요.") }],
  },
  jyse: {
    size: [19, 12, 7.4], floor: "tile", tint: "#f4cdd2", Stuff: StockFloor,
    blocks: [[-6.4, -3.7, -3.2, -0.9], [-1.6, -3.7, 1.6, -0.9], [3.2, -3.7, 6.4, -0.9], [6, 1.8, 6.8, 2.6]],
    host: { at: HOST, lines: [
      bi("Welcome to JYSE! It is a stock exchange that exists only for testing.", "증권거래소 JYSE에 오신 걸 환영해요! 시험할 때만 쓰는 거래소예요."),
      bi("It keeps New York hours. On weekends the prices stop, like the real ones do.", "뉴욕 시간으로 움직여요. 주말이면 진짜 거래소처럼 가격도 멈춰요."),
    ] },
    spots: [{ key: "bell", at: [6.4, 3.7], who: bi("🔔 The bell", "🔔 종"), text: bi("Other demos ask this exchange for a stock's official price. Nothing can be bought here.", "다른 데모들이 주식의 공식 가격을 여기에 물어봐요. 여기서 살 수 있는 것은 없어요.") }],
  },
  jkrw: {
    size: [18, 12, 7.2], floor: "tile", tint: "#f3e6b0", Stuff: Bank,
    blocks: [[-3.7, -2.5, 2.5, -0.4], [3.2, -5, 5.5, -3.4]],
    host: { at: HOST, lines: [
      bi("Welcome to the jKRW Bank! One jKRW is meant to be worth one won.", "jKRW 은행에 오신 걸 환영해요! jKRW 하나는 1원의 값을 하도록 만들었어요."),
      bi("For that to hold, the bank needs a won for every jKRW. The scale compares the two.", "그러려면 jKRW 하나마다 은행에 1원이 있어야 해요. 저울이 둘을 견줘 봐요."),
    ] },
    spots: [{ key: "scale", at: [-0.6, 0.8], who: bi("⚖️ The scale", "⚖️ 저울"), text: bi("Left is what the bank signed for. Right is how much jKRW exists. Level means every coin is backed.", "왼쪽은 은행이 서명한 금액, 오른쪽은 발행된 jKRW예요. 수평이면 모든 코인이 뒷받침된다는 뜻이에요.") }],
  },
  agent: {
    size: [18, 12, 7], floor: "wood", tint: "#e0b070", Stuff: Workshop,
    blocks: [[-1.9, -3, 4.3, -1], [5.3, -1.2, 6.5, 0], [-7.9, -5.3, -5.2, -3.9]],
    host: { at: HOST, lines: [
      bi("Welcome to the Workshop! We build an agent that shops for you.", "공방에 오신 걸 환영해요! 대신 장을 봐 주는 에이전트를 만드는 곳이에요."),
      bi("It never holds your money. It only gets permission to buy one thing, within limits you set.", "에이전트는 돈을 맡지 않아요. 정한 한도 안에서 한 가지를 살 권한만 받아요."),
    ] },
    spots: [{ key: "bench", at: [1.2, 0.2], who: bi("🔧 The workbench", "🔧 작업대"), text: bi("It checks the Store's price again and again, and buys once the price drops to your limit.", "스토어의 가격을 거듭 확인하다가, 내가 정한 값까지 내려오면 사요.") }],
  },
  wallet: {
    size: [18, 12, 7.2], floor: "wood", tint: "#f0c9a0", Stuff: WalletShop,
    blocks: [[-1.9, -2, 3.5, -0.4], [3.4, -5.4, 6.6, -3.3]],
    host: { at: HOST, lines: [
      bi("Welcome to the Wallet shop! Our wallets try a transaction out before you sign it.", "지갑 가게에 오신 걸 환영해요! 저희 지갑은 서명하기 전에 거래를 먼저 돌려 봐요."),
      bi("Then they tell you in plain words what would leave, what would arrive and what looks dangerous.", "그리고 무엇이 나가고 무엇이 들어오는지, 위험해 보이는 것은 없는지 쉬운 말로 알려 줘요."),
    ] },
    spots: [{ key: "counter", at: [0.8, 0.8], who: bi("👛 The counter", "👛 진열대"), text: bi("One wallet lives inside the page, and one is a browser extension.", "하나는 페이지 안에 있는 지갑이고, 하나는 브라우저 확장이에요.") }],
  },
  chains: {
    size: [21, 12, 7], floor: "tile", tint: "#cfdcf2", Stuff: Station,
    blocks: [[-7.8, -5.2, -5, -0.3], [-1.4, -5.2, 1.4, -0.3], [5, -5.2, 7.8, -0.3], [-3.7, -3.1, -2.7, -0.1], [2.7, -3.1, 3.7, -0.1]],
    host: { at: HOST, lines: [
      bi("Welcome to Chain Station! Jayverse runs on three test chains, one per platform.", "체인 역에 오신 걸 환영해요! 제이버스는 시험용 체인 세 개에서 돌아요. 승강장마다 하나씩이에요."),
      bi("None of them carries real money.", "어느 체인에도 진짜 돈은 다니지 않아요."),
    ] },
    spots: [
      { key: "devnet", at: [-6.4, 1], r: 2, who: bi("🚆 Jayverse devnet", "🚆 제이버스 데브넷"), text: bi("Our own chain, a copy of Sepolia from one fixed block. Verex settles its trades here.", "Sepolia를 한 블록에서 본떠 만든 우리 체인이에요. 베렉스가 여기서 거래를 정산해요.") },
      { key: "sepolia", at: [0, 1], r: 2, who: bi("🚆 Sepolia", "🚆 Sepolia"), text: bi("Ethereum's public testnet. The Exchange and the DeFi app live here. The block number is live.", "이더리움의 공개 테스트넷이에요. 거래소와 디파이가 여기 있어요. 블록 번호는 지금 값이에요.") },
      { key: "local", at: [6.4, 1], r: 2, who: bi("🚆 Local chain", "🚆 로컬 체인"), text: bi("It runs on the developer's own computer. New demos run here first.", "개발자의 컴퓨터 안에서 도는 체인이에요. 새 데모는 여기서 먼저 돌려 봐요.") },
    ],
  },
  defi: {
    size: [18, 12, 7.4], floor: "wood", tint: "#c9e4a8", Stuff: Greenhouse,
    blocks: [[-1.7, -3.6, 1.7, -0.2], [-7.6, -4.6, -5.6, 1], [5.6, -4.6, 7.6, 1]],
    host: { at: HOST, lines: [
      bi("Welcome to the Greenhouse! You plant ETH here and get jeETH for it.", "온실에 오신 걸 환영해요! 여기에 ETH를 심으면 jeETH를 받아요."),
      bi("When rewards come in, your jeETH balance grows by itself.", "보상이 들어오면 jeETH 잔액이 저절로 불어나요."),
      bi("It is a study copy of liquid staking, on a test network.", "유동성 스테이킹을 공부하려고 시험망에 다시 만든 것이에요."),
    ] },
    spots: [{ key: "tree", at: [0, 1], who: bi("🌳 The staking tree", "🌳 스테이킹 나무"), text: bi("A reward makes each share worth more. A loss makes it worth less. A new deposit changes nothing for the others.", "보상이 오면 지분 하나의 값이 오르고, 손실이 나면 내려요. 새로 맡기는 사람이 있어도 다른 사람의 값은 그대로예요.") }],
  },
  trader: {
    size: [18, 12, 7], floor: "carpet", tint: "#d8b8dc", Stuff: TraderDesk,
    blocks: [[-2.3, -3.9, 3.5, -0.7]],
    host: { at: HOST, lines: [
      bi("Welcome! The Trading Agent works at that desk, buying on Verex for its owner.", "어서 오세요! 트레이딩 에이전트가 저 책상에서 주인 대신 베렉스에서 사요."),
      bi("The owner approves its key once, with a total and a deadline. The exchange checks both on every fill.", "주인은 총액과 기한을 정해 키를 한 번만 승인해요. 거래소는 체결할 때마다 둘 다 확인해요."),
    ] },
    spots: [{ key: "desk", at: [0.6, 0.6], who: bi("💹 Trading Agent", "💹 트레이딩 에이전트"), text: bi("I only sign orders. The tokens land in my owner's account, and the money never passes through me.", "저는 주문에 서명만 해요. 산 토큰은 주인의 계정으로 들어가고, 돈은 저를 거치지 않아요.") }],
  },
};
