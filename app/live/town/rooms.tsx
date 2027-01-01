"use client";

import { useEffect, useRef, useState, type ComponentType, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { STOCKS, officialAt, sessionAt, type Session } from "@/lib/jyse";
import { tok } from "@/lib/jbacked-scenarios";
import { AS_OF, REGIONS, type Region } from "@/lib/jlex";
import { BALL, DOME, Part, Pill, TUBE, lit, type V3 } from "./art";
import { STANDS, STAND_X } from "./furnish";
import { Kit, Monitor, Screen, Tank, Turning, Words, type Row } from "./kit";
import { useBlock, useBroker, useCustody, useMarkets, usePool, useReserve, useShop, useVault, type Live } from "./live";
import { Bot } from "./people";
import { Trade, type Play } from "./trade";
import type { Floor } from "./walk";

// 건물 안 (jay, 2026-12-21: "for the rabbit to enter the house and see the space where what the venue provides like prediction market or
// agents talking"). 벽과 가구는 furnish.ts 가 놓고, 여기서는 방마다 화면 · 글 · 움직이는 것을 더해 그 서비스가 무엇을 하는지 보여 준다. 말로 하는 설명은 앨리스의 어깨에 탄 토끼가 맡는다(npcs.ts 의 GUIDES).
// 화면의 숫자는 그 서비스에서 읽어 온 진짜 값이거나(live.ts), 지어낸 것이면 지어냈다고 적는다.
// 좌표는 방 가운데가 (0, 0), 안쪽 벽이 -z, 들어오는 문이 +z 다.

/** Facts the page hands over from the site's own data, so the rooms don't repeat them by hand. */
export type Facts = {
  rules: { a: string; up: boolean }[]; rulesNote: string;
};
export type Ctx = {
  lang: Lang; night: boolean; calm: boolean; facts: Facts;
  play: Play; trader: MutableRefObject<{ x: number; z: number }>; onThere: () => void; onNext: () => void;
  /** Whose questions are open (a key of npcs.ts), and where Alice is, so whoever she asks can look at her. */
  asking: string; alice: MutableRefObject<{ x: number; z: number; ask?: string }>; onPayer: () => void;
};
/** A place to stand and read. `href` opens something other than the building's own page. */
export type Spot = { key: string; at: [number, number]; r?: number; who: Bi; text: Bi; href?: string; go?: Bi };
export type Room = Floor & { floor: "wood" | "tile"; tint: string; spots: Spot[]; Stuff: ComponentType<Ctx> };

const QUIET = bi("No answer right now.", "지금은 답이 없습니다.");
const tx = (lang: Lang) => (b: Bi) => pick(lang, b.ko, b.en);
/** Rows from a live value, keeping "still loading" and "no answer" as they are. */
const rowsOf = <T,>(v: Live<T>, f: (x: T) => Row[]): Row[] | "off" | null => (v === null ? null : v === "off" ? "off" : f(v as T));
const RIGHT = -Math.PI / 2; // 오른쪽 벽에 등을 대고

/* ── the rooms with something of their own to say ─────────────────────────── */

function Verex({ lang, calm, play, trader, onThere, onNext, asking, alice, onPayer }: Ctx) {
  const t = tx(lang), markets = useMarkets();
  return (<>
    <Screen at={[0, 7.45, -6.75]} w={15} h={3.9} title={t(bi("Verex · open now", "Verex · 지금 열린 시장"))} off={t(QUIET)}
      rows={rowsOf(markets, (l) => l.slice(0, 5).map((m) => ({ a: m.title, b: `${t(bi("Yes", "예"))} ${Math.round(m.yes * 100)}¢` })))} />
    <Words text={t(bi("REPLAY · made-up sample", "다시 보기 · 지어낸 예시"))} at={[0, 5.02, -6.1]} w={5.4} h={0.44} bg="#8f7fdc" />
    <Trade play={play} spot={trader} lang={lang} calm={calm} asked={asking === "payer"} alice={alice} onPick={onPayer} onThere={onThere} onNext={onNext} />
    <Monitor at={[8.5, 1.15, 1.1]} /><Monitor at={[10.2, 1.15, 1.1]} c="#fb7185" />
    <group position={[9.4, 0, -0.5]}><Bot color="#f08a3a" seated /></group>
  </>);
}

/** The desks of the law office, one per place; Hong Kong and Singapore share one. The words are in lib/jlex.ts, which /live/jlex reads too. */
const DESKS: Region[][] = [["kr"], ["us"], ["eu"], ["jp"], ["hk", "sg"], ["uk"]].map((keys) => keys.map((k) => REGIONS.find((r) => r.key === k)!));
const FOLDERS = ["#e8506e", "#5b9fe3", "#3f6fd8", "#ef5148", "#f08a3a", "#6a9b4e"];
const deskName = (d: Region[]) => bi(d.map((r) => `${r.flag} ${r.name.en}`).join(" · "), d.map((r) => `${r.flag} ${r.name.ko}`).join(" · "));
const deskText = (d: Region[]) => bi(d.map((r) => r.room.en).join(" "), d.map((r) => r.room.ko).join(" "));

function Institute({ lang }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[0, 4.5, -5.75]} w={12.4} h={4.6} title={t(bi(`Where the rules stand · ${AS_OF}`, `규칙은 지금 어디까지 왔나 · ${AS_OF}`))} off=""
      note={t(bi("A summary, not legal advice. Sources are on the JLex page.", "요약일 뿐 법률 조언이 아닙니다. 출처는 JLex 페이지에 있습니다."))}
      rows={DESKS.flat().map((r) => ({ a: `${r.flag} ${t(r.name)}`, b: t(r.tag), c: r.tagColor }))} />
    {DESKS.map((d, i) => (
      <group key={i} position={[STAND_X[i], 0, -1.2]}>
        <group position={[0, 1.5, 0.05]} rotation={[0.35, 0, 0]} scale={0.86}>
          <Part c={FOLDERS[i]} at={[0, 0, 0]} s={[1.5, 0.1, 1.1]} />
          <Part c="#fffaf0" at={[0, 0.08, 0.02]} s={[1.3, 0.08, 0.95]} />
          <Part c="#2b2430" at={[0, 0.13, -0.2]} s={[0.9, 0.02, 0.06]} />
        </group>
        <Pill text={t(deskName(d))} at={[0, i % 2 ? 3.3 : 2.65, 0]} h={0.54} />
      </group>
    ))}
  </>);
}

function Shop({ lang, calm }: Ctx) {
  const t = tx(lang), shop = useShop();
  return (<>
    <Screen at={[0, 4.6, -5.7]} w={8.4} h={3.2} title={t(bi("Golden Carrot", "황금 당근"))} off={t(bi("The NFT Market's chain isn't answering.", "NFT 시장의 체인이 답하지 않습니다."))}
      rows={rowsOf(shop, (s) => [{ a: t(bi("Price", "가격")), b: `${s.price.toFixed(2)} jUSD` }, { a: t(bi("Left in stock", "남은 수")), b: String(s.stock), c: "#f8d648" }])} />
    <group position={[0, 1.35, -1.4]}><Turning still={calm}><Kit id="golden carrot" puts={() => [{ p: "food_ingredient_carrot", at: [0, 0.98, 0], s: 1.6, tint: { flat: "#cdff4a" }, lift: 2 }]} /></Turning></group>
    <group position={[7.6, 0, 0.6]} rotation={[0, RIGHT, 0]}><Bot color="#f07059" /></group>
  </>);
}

/** A telescope on three legs that looks up over the back wall. `rim` is the colour round its glass. */
const Telescope = ({ at, turn, rim, scale = 1 }: { at: V3; turn: number; rim: string; scale?: number }) => (
  <group position={at} scale={scale}>
    {[0, 2.1, 4.2].map((a) => <Part key={a} g={TUBE} c="#8a5a36" at={[Math.sin(a) * 0.6, 0.9, Math.cos(a) * 0.6]} s={[0.09, 1.9, 0.09]} r={[-Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35]} />)}
    <group position={[0, 2.2, 0]} rotation={[-0.75, turn, 0]}><Part g={TUBE} c="#ffd84d" at={[0, 0, -0.4]} s={[0.42, 3.6, 0.42]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c={rim} at={[0, 0, -2.2]} s={[0.55, 0.4, 0.55]} r={[Math.PI / 2, 0, 0]} /></group>
  </group>
);

function MarketView({ lang, calm, facts }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[-2.4, 4.5, -5.7]} w={9.6} h={3.9} title={t(bi("If the Fed raises rates…", "연준이 금리를 올리면…"))} off="" note={facts.rulesNote}
      rows={facts.rules.map((r) => ({ a: r.a, b: r.up ? t(bi("▲ up", "▲ 오름")) : t(bi("▼ down", "▼ 내림")), c: r.up ? "#4ade80" : "#fb7185" }))} />
    <Telescope at={[5.8, 0, -1.6]} turn={0.5} rim="#5b8fe8" />
    <group position={[-2.4, 0.9, -1]}>
      <Turning still={calm} speed={0.5} bob={0}>
        <Part g={BALL} mat={lit("#ffd84d")} at={[0, 1.1, 0]} s={[0.55, 0.55, 0.55]} />
        {[["#5b9fe3", 1.2, 0.26], ["#ee5a72", 1.9, 0.34], ["#6fcb84", 2.5, 0.22]].map(([c, r, s], i) => <Part key={i} g={BALL} c={String(c)} at={[Math.sin(i * 2.2) * Number(r), 1.1, Math.cos(i * 2.2) * Number(r)]} s={[Number(s), Number(s), Number(s)]} />)}
      </Turning>
    </group>
  </>);
}

const SESSION: Record<Session, Bi> = {
  pre: bi("Pre-market", "개장 전 거래"), regular: bi("Market open", "정규장"), post: bi("After hours", "마감 후 거래"), overnight: bi("Overnight", "야간 거래"), weekend: bi("Closed for the weekend", "주말 휴장"),
};
const Bell = () => (<>
  <Part g={DOME} c="#f2b632" at={[0, 0.28, 0]} s={[0.4, 0.5, 0.4]} /><Part g={TUBE} c="#f2b632" at={[0, 0.2, 0]} s={[0.42, 0.2, 0.42]} /><Part g={TUBE} c="#ffd45a" at={[0, 0.1, 0]} s={[0.52, 0.09, 0.52]} />
  <Part g={BALL} c="#d99a1e" at={[0, 0.84, 0]} s={[0.1, 0.1, 0.1]} /><Part g={BALL} c="#a8693c" at={[0, 0.05, 0]} s={[0.13, 0.13, 0.13]} />
</>);
/** The two counters of the Exchange: stocks on the left (JYSE, which only tells prices), coins on the right (the pool, where JYVE and jUSD are swapped). */
const STOCK_X = -6.8, COIN_X = 6.8;
function ExchangeHall({ lang, calm }: Ctx) {
  const t = tx(lang), pool = usePool(), live = pool !== null && pool !== "off" ? pool : null, [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(id); }, []);
  return (<>
    <Screen at={[STOCK_X, 4.6, -5.7]} w={10} h={3.9} title={`${t(bi("📈 Stocks · JYSE", "📈 주식 창구 · JYSE"))} · ${t(SESSION[sessionAt(now)])}`} off="" note={t(bi("Every company and price here is made up", "회사도 값도 모두 지어낸 것입니다"))}
      rows={STOCKS.map((s) => ({ a: `${s.symbol}  ${t(s.name)}`, b: `$${officialAt(s, now).price.toFixed(2)}` }))} />
    {[-2.6, 2.6].map((dx, i) => { const x = STOCK_X + dx; return <group key={dx}><Monitor at={[x - 1, 1.15, -1.7]} turn={0.2} c={["#4ade80", "#fb7185"][i]} /><Monitor at={[x + 1, 1.15, -1.7]} turn={-0.2} c="#f8d648" /><group position={[x, 0, -3.1]}><Bot color={["#e8506e", "#5b9fe3"][i]} seated /></group></group>; })}
    <group position={[-11.8, 1.2, 2.2]}><Turning still={calm} speed={0} bob={0.03}><Bell /></Turning></group>
    <Screen at={[COIN_X, 4.6, -5.7]} w={10} h={3.9} title={t(bi("🔄 Coins · the pool, live from Sepolia", "🔄 코인 창구 · Sepolia에서 읽은 풀"))} off={t(bi("Sepolia isn't answering.", "Sepolia가 답하지 않습니다."))} note={t(bi("Test tokens, with no real value", "값이 없는 시험용 토큰입니다"))}
      rows={rowsOf(pool, (p) => [{ a: t(bi("Price of 1 JYVE", "JYVE 하나의 값")), b: `${p.price} jUSD` }, { a: t(bi("Fee for a swap", "바꿀 때 수수료")), b: "0.30%" }])} />
    {/* 풀의 두 쪽은 값으로 치면 늘 같다. 그래서 높이도 같다 */}
    <Tank at={[COIN_X - 3, 0, -2.4]} c="#f8b62d" level={0.62} h={2.1} r={1.25} /><Tank at={[COIN_X + 3, 0, -2.4]} c="#4ade80" level={0.62} h={2.1} r={1.25} />
    <Part g={TUBE} c="#9aa7b8" at={[COIN_X, 0.7, -2.4]} s={[0.24, 3.5, 0.24]} r={[0, 0, Math.PI / 2]} />
    <Pill text={`${live ? live.jyve : "…"} JYVE`} at={[COIN_X - 3, 1.5, -0.7]} h={0.56} /><Pill text={`${live ? live.jusd : "…"} jUSD`} at={[COIN_X + 3, 1.5, -0.7]} h={0.56} />
  </>);
}

function Bank({ lang }: Ctx) {
  const t = tx(lang), r = useReserve(), live = r !== null && r !== "off" ? r : null, won = (n: number) => n.toLocaleString("en-US");
  const gap = live ? live.bank - live.supply : 0, tilt = live ? Math.max(-0.18, Math.min(0.18, (gap / Math.max(live.supply, 1)) * 2)) : 0; // 은행 쪽이 무거우면 왼쪽으로 기운다
  return (<>
    <Screen at={[-1.6, 4.6, -5.7]} w={10.6} h={3.4} title={t(bi("Is every jKRW backed?", "jKRW는 모두 뒷받침되나"))} off={t(bi("The demo bank is closed right now.", "데모 은행이 지금은 닫혀 있습니다."))} note={t(bi("The bank and the won are made up", "은행도 원화도 지어낸 것입니다"))}
      rows={rowsOf(r, (x) => [{ a: t(bi("The bank signed for", "은행이 서명한 금액")), b: `₩${won(x.bank)}` }, { a: t(bi("jKRW on the chain", "체인에 발행된 jKRW")), b: won(x.supply), c: "#f8d648" }])} />
    <group position={[-0.6, 0, -1.4]}>
      <Part g={TUBE} c="#e0a63c" at={[0, 1.55, 0]} s={[0.14, 2.4, 0.14]} /><Part g={BALL} c="#ffd45a" at={[0, 2.85, 0]} s={[0.24, 0.24, 0.24]} />
      <group position={[0, 2.7, 0]} rotation={[0, 0, tilt]}>
        <Part c="#e0a63c" at={[0, 0, 0]} s={[4.6, 0.16, 0.2]} />
        {[-2.1, 2.1].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, 0, -tilt]}><Part g={TUBE} c="#8b7fc9" at={[0, -0.6, 0]} s={[0.03, 1.2, 0.03]} /><Part g={TUBE} c="#e0a63c" at={[0, -1.25, 0]} s={[0.85, 0.1, 0.85]} /><group position={[0, -1.2, 0]}><Kit id={x < 0 ? "won" : "jkrw"} puts={() => [{ p: "coin_stack_medium", at: [0, 0, 0], s: 1.1, ...(x < 0 ? {} : { over: "#5fd6c4" }) }]} /></group></group>)}
      </group>
    </group>
    <Pill text={t(bi("Won in the bank", "은행의 원화"))} at={[-2.8, 0.7, -0.2]} h={0.56} /><Pill text="jKRW" at={[1.6, 0.7, -0.2]} h={0.56} />
    {/* 금고 */}
    <group position={[6.6, 2.5, -5.6]}><Part g={TUBE} c="#8b9cc9" at={[0, 0, 0]} s={[1.9, 0.5, 1.9]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c="#dfe9f7" at={[0, 0, 0.3]} s={[1.45, 0.2, 1.45]} r={[Math.PI / 2, 0, 0]} />{[0, 1.05, 2.1].map((a) => <Part key={a} c="#ffd84d" at={[0, 0, 0.5]} s={[1.5, 0.14, 0.14]} r={[0, 0, a]} />)}</group>
  </>);
}

/** The two counters of the Agent Workshop: the trading agent at its desk on the left, and on the right the bench where the shopping agent is built
 *  (jay, 2027-01-01: "공방하고 트레이딩 에이전트하고 합칠수는 없나?", "합쳐줘"). */
const TRADE_X = -6.8, BENCH_X = 6.8;
function Workshop({ lang, calm }: Ctx) {
  const t = tx(lang);
  return (<>
    <Screen at={[TRADE_X, 4.6, -5.7]} w={10} h={3.8} title={t(bi("💹 Trading agent · what its key can do", "💹 트레이딩 에이전트 · 키로 할 수 있는 일"))} off=""
      rows={[
        { a: t(bi("Buy on Verex from your account", "내 계정으로 베렉스에서 사기")), b: t(bi("Yes", "됨")) },
        { a: t(bi("Go past the total or the deadline", "정한 총액이나 시각을 넘기기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
        { a: t(bi("Sell", "팔기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
        { a: t(bi("Send your money anywhere", "내 돈을 다른 곳으로 보내기")), b: t(bi("No", "안 됨")), c: "#fb7185" },
      ]} />
    {[-2.2, -0.95, 0.95, 2.2].map((x, i) => <Monitor key={x} at={[TRADE_X + x, 1.15, -1.9 + Math.abs(x) * 0.14]} turn={-x * 0.2} c={["#4ade80", "#4da3ff", "#f8b62d", "#fb7185"][i]} />)}
    <group position={[TRADE_X, 0, -3.2]}><Bot color="#a855f7" seated /></group>
    <Screen at={[BENCH_X, 4.6, -5.7]} w={10} h={3.8} title={t(bi("🛒 Shopping agent · its limits, and who keeps them", "🛒 쇼핑 에이전트 · 한도와 그것을 지키는 쪽"))} off=""
      rows={[
        { a: t(bi("Buy, and only at this NFT Market", "이 NFT 시장에서 사는 일만")), b: t(bi("the delegation", "위임")) },
        { a: t(bi("Until the time you set", "정한 시각까지만")), b: t(bi("the delegation", "위임")) },
        { a: t(bi("Up to the amount you set", "정한 금액까지만")), b: t(bi("the jUSD token", "jUSD 토큰")), c: "#f8d648" },
        { a: t(bi("Not if the price has gone up", "결정한 뒤 값이 오르면 사지 않기")), b: t(bi("the NFT Market", "NFT 시장")), c: "#4da3ff" },
      ]} />
    <group position={[BENCH_X - 1.2, 1.15, -1.9]} rotation={[0, 0.35, 0]} scale={0.62}><Bot color="#f8b62d" /></group>
    <group position={[11.4, 0, 0.6]}><Turning still={calm} speed={0.5} bob={0.05}><Bot color="#4da3ff" /></Turning></group>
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
      <Part c="#8b9cc9" at={[0, 1.7, 0]} s={[3, 3.4, 1.8]} /><Part c="#dfe9f7" at={[0, 1.7, 0.95]} s={[2.4, 2.8, 0.12]} />
      <Part g={TUBE} c="#ffd84d" at={[0, 1.8, 1.08]} s={[0.55, 0.16, 0.55]} r={[Math.PI / 2, 0, 0]} />
      {[0, 1.57].map((a) => <Part key={a} c="#4b4458" at={[0, 1.8, 1.2]} s={[0.8, 0.09, 0.08]} r={[0, 0, a]} />)}
    </group>
    {([[-0.8, "#3fae93"], [0.8, "#8f7fdc"], [2.4, "#f8b62d"]] as const).map(([x, c]) => <group key={x} position={[x, 1.26, -1.1]}><Part c={c} at={[0, 0.3, 0]} s={[0.95, 0.6, 0.3]} /><Part c="#ffd84d" at={[0.3, 0.32, 0.17]} s={[0.2, 0.2, 0.06]} /></group>)}
  </>);
}

// 체인 전망대의 세 행성: 시험용 체인 하나에 하나씩
const LINES: { x: number; c: string; name: Bi; id: string; what: Bi }[] = [
  { x: -6.4, c: "#6fcb84", name: bi("Jayverse devnet", "제이버스 데브넷"), id: "313370", what: bi("the cloud services share it", "클라우드 서비스들이 함께 쓴다") },
  { x: 0, c: "#5b8fe8", name: bi("Sepolia", "Sepolia"), id: "11155111", what: bi("Ethereum's public testnet", "이더리움의 공개 테스트넷") },
  { x: 6.4, c: "#f08a3a", name: bi("Local chain", "로컬 체인"), id: "11155111", what: bi("on the developer's computer", "개발자의 컴퓨터 안") },
];
/** The Chains Observatory: each test chain is a planet with a telescope pointed at it. */
function ChainsView({ lang, calm }: Ctx) {
  const t = tx(lang), block = useBlock();
  return (<>
    {LINES.map((l, i) => (
      <group key={l.x}>
        <Screen at={[l.x, 5.15, -5.7]} w={5.6} h={2.4} title={t(l.name)} off="" rows={[
          i === 1 ? { a: t(bi("Block now", "지금 블록")), b: block === null ? "…" : block === "off" ? "–" : block.toLocaleString("en-US") } : { a: t(l.what), sub: undefined },
          { a: t(bi("Chain ID", "체인 ID")), b: l.id, c: "#f8d648" },
        ]} />
        <Part g={TUBE} c="#8a5a36" at={[l.x - 1.2, 0.5, -3.9]} s={[0.55, 1, 0.55]} /><Part g={TUBE} c="#ffd84d" at={[l.x - 1.2, 1.03, -3.9]} s={[0.62, 0.08, 0.62]} />
        <group position={[l.x - 1.2, 2.15, -3.9]}>
          <Turning still={calm} speed={0.35 + i * 0.1} bob={0.08}><Part g={BALL} c={l.c} at={[0, 0, 0]} s={[0.78, 0.78, 0.78]} /><Part g={BALL} mat={lit("#fff1bf")} at={[1.15, 0.25, 0]} s={[0.13, 0.13, 0.13]} /></Turning>
          <Part g={TUBE} c="#fff1c9" at={[0, 0.08, 0]} s={[1.18, 0.04, 1.18]} r={[0.35, 0, 0.2]} />
        </group>
        <Telescope at={[l.x + 1.1, 0, -1.5]} turn={0.42} rim={l.c} scale={0.8} />
      </group>
    ))}
  </>);
}

function Greenhouse({ lang, calm }: Ctx) {
  const t = tx(lang), v = useVault();
  const sway = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (sway.current && !calm) sway.current.rotation.z = Math.sin(clock.elapsedTime * 1.1) * 0.02; });
  return (<>
    <Screen at={[0, 5, -5.7]} w={9.4} h={2.9} title={t(bi("jeETH, live from Sepolia", "Sepolia에서 읽은 지금의 jeETH"))} off={t(bi("Sepolia isn't answering.", "Sepolia가 답하지 않습니다."))}
      rows={rowsOf(v, (x) => [{ a: t(bi("ETH in the pool", "풀에 모인 ETH")), b: `${x.pooled} ETH` }, { a: t(bi("Value of 1 share", "지분 하나의 값")), b: `${x.rate} ETH`, c: "#f8d648" }])} />
    <group ref={sway} position={[0, 0.7, -1.9]}><Kit id="staking tree" puts={() => [
      { p: "tree1", at: [0, 0, 0], s: [0.56, 0.46, 0.56], tint: { leaf: "#8fd35c" }, lift: 1.2 },
      ...([[-0.75, 2.1, 0.95], [0.6, 2.5, 0.95], [-0.2, 1.75, 1.15], [0.95, 1.85, 0.75], [-1.05, 2.65, 0.45], [0.1, 2.95, 0.75]] as V3[]).map((at) => ({ p: "coin", at, r: [Math.PI / 2, 0, 0] as V3, s: 1.25, lift: 1.25 })),
    ]} /></group>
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
    coin.current.position.set(last ? 8 : -8 + (i + k) * 4, 2.55 + (last ? 0 : Math.sin(k * Math.PI) * 1.2), -1.4);
    coin.current.rotation.y = clock.elapsedTime * 3;
  });
  return (<>
    <Screen at={[0, 5.2, -5.7]} w={11.5} h={2.6} title={t(bi("One $20 card payment, five stops", "카드로 낸 20달러가 지나는 다섯 자리"))} off=""
      rows={[{ a: t(bi("You only feel one tap. Behind it, two systems move the money.", "느끼는 것은 카드 한 번뿐이지만, 뒤에서는 두 체계가 돈을 옮깁니다.")) }]} />
    {STOPS.map((s) => <group key={s.x}><Part g={TUBE} c={s.c} at={[s.x, 1.2, -1.8]} s={[0.98, 0.08, 0.98]} /><Pill text={t(s.name)} at={[s.x, 3.3, -2.4]} h={0.66} /></group>)}
    <group ref={coin} position={[-8, 2.55, -1.4]}><Kit id="one coin" puts={() => [{ p: "coin", at: [0, 0, 0], r: [Math.PI / 2, 0, 0], s: [2.6, 1.7, 2.6], lift: 1.25 }]} /></group>
  </>);
}

/* ── every room, by building ──────────────────────────────────────────────── */

/* ── 거래소 거리 남쪽: 주식이 토큰이 되는 회사 셋 (alice docs/tasks/plan-rabbit-stock-token-entities.md 7절) ──
   증권사의 가격과 열림은 JYSE 의 시계로 어디서나 보인다. 주문과 장부는 로컬 데모에서만 답하고(배포된 사이트는 403), 그때 화면은 그렇다고 적는다. */

const LOCAL = bi("Local only. This desk works on a test chain, so its live numbers show only there.", "로컬에서만 돕니다. 이 창구는 시험용 체인 위에서 일해서, 실제 숫자는 거기서만 보입니다.");
const RED = "#fb7185";
const JAYX = STOCKS.find((s) => s.symbol === "JAYX") ?? STOCKS[0];
/** The clock JYSE keeps: the room looks again every 15 seconds. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(id); }, []);
  return now;
}

function BrokerDesk({ lang }: Ctx) {
  const t = tx(lang), now = useNow(), open = sessionAt(now) !== "weekend", book = useBroker(); // 증권사는 주말에만 쉰다 (lib/jbroker.ts 의 brokerQuote)
  return (<>
    <Screen at={[-4.3, 4.6, -5.7]} w={7.6} h={3.4} title={`JBroker · ${t(open ? bi("Trading", "거래 중") : bi("Closed for the weekend", "주말 휴장"))}`} off="" note={t(bi("JYSE and its prices are made up", "JYSE도 그 가격도 지어낸 것입니다"))}
      rows={[
        { a: t(bi("JAYX, official price on JYSE", "JAYX, JYSE 공식 가격")), b: `$${officialAt(JAYX, now).price.toFixed(2)}` },
        { a: t(open ? bi("Orders are filled at that price", "주문은 이 가격에 체결됩니다") : bi("Orders wait until Monday", "주문은 월요일까지 기다립니다")), c: open ? "#4ade80" : "#f8d648" },
      ]} />
    <Screen at={[4.3, 4.6, -5.7]} w={7.6} h={3.4} title={t(bi("Orders from the token issuer", "토큰 발행사의 주문"))} off={t(LOCAL)}
      rows={rowsOf(book, (b) => [
        { a: t(bi("Waiting", "기다리는 주문")), b: String(b.waiting) },
        ...(b.fills.length
          ? b.fills.slice(0, 2).map((f) => ({ a: t(f.side === "buy" ? bi(`Bought ${tok(f.shares)} JAYX`, `JAYX ${tok(f.shares)}주 삼`) : bi(`Sold ${tok(f.shares)} JAYX`, `JAYX ${tok(f.shares)}주 팖`)), b: `$${f.price.toFixed(2)}` }))
          : [{ a: t(bi("Nothing filled yet", "아직 체결된 주문이 없습니다")) }]),
      ])} />
    {/* 주문 창구: 로봇 중개인이 화면 둘을 보고, 창구 앞에는 거래 중이나 휴장 팻말이 걸린다 */}
    <Monitor at={[-1.1, 1.25, -1.75]} turn={0.2} c="#4da3ff" /><Monitor at={[1.1, 1.25, -1.75]} turn={-0.2} c={open ? "#4ade80" : "#f8d648"} />
    <group position={[0, 0, -3.1]}><Bot color="#5b9fe3" seated /></group>
    <Words text={t(open ? bi("OPEN", "거래 중") : bi("CLOSED · back Monday", "휴장 · 월요일에 열어요"))} at={[0, 0.85, -1.2]} w={open ? 1.6 : 3.4} h={0.5} bg={open ? "#3fae93" : "#e8506e"} />
  </>);
}

function Vault({ lang }: Ctx) {
  const t = tx(lang), c = useCustody(), v = c !== null && c !== "off" ? c : null, differ = !!v && v.held !== null && v.held !== v.reported;
  return (<>
    <Screen at={[-4.3, 4.6, -5.7]} w={7.8} h={3.4} title={t(bi("The shares behind jJAYX", "jJAYX 뒤의 주식"))} off={t(LOCAL)} note={t(bi("Red: the chain was told a different number", "빨간색: 체인에 알린 수가 다릅니다"))}
      rows={rowsOf(c, (x) => !x ? [{ a: t(bi("The issuer has no desk yet.", "발행사에 아직 창구가 없습니다.")) }]
        : x.held === null ? [{ a: t(bi("Records lost in a restart", "재시작으로 장부를 잃었습니다")), c: RED }, { a: t(bi("Shares last reported", "마지막으로 알린 주식")), b: tok(x.reported) }]
        : [
          { a: t(bi("Shares held", "가진 주식")), b: tok(x.held), c: differ ? RED : undefined },
          { a: t(bi("Shares last reported", "마지막으로 알린 주식")), b: tok(x.reported), c: differ ? RED : undefined },
          { a: t(bi("jJAYX supply", "jJAYX 총량")), b: tok(x.supply), c: "#f8d648" },
        ])} />
    {/* 금고 문: 두꺼운 쇠문과 손잡이 바퀴. 은행의 작은 금고와 달리 벽 하나를 차지한다 */}
    <group position={[4.4, 2.55, -5.75]}>
      <Part g={TUBE} c="#6b7896" at={[0, 0, 0]} s={[2.5, 0.3, 2.5]} r={[Math.PI / 2, 0, 0]} /><Part g={TUBE} c="#b8c2d9" at={[0, 0, 0.2]} s={[2.15, 0.25, 2.15]} r={[Math.PI / 2, 0, 0]} />
      {[0, 1.05, 2.1].map((a) => <Part key={a} c="#4b4458" at={[0, 0, 0.42]} s={[1.7, 0.13, 0.1]} r={[0, 0, a]} />)}
      <Part g={TUBE} c="#ffd84d" at={[0, 0, 0.45]} s={[0.32, 0.14, 0.32]} r={[Math.PI / 2, 0, 0]} />
      {[-1, 1].map((y) => <Part key={y} c="#4b4458" at={[2.15, y * 0.9, 0.3]} s={[0.4, 0.5, 0.2]} />)}
    </group>
    <Pill text={!v ? t(bi("🔐 JAYX vault", "🔐 JAYX 금고")) : `🔐 ${v.held === null ? "?" : tok(v.held)} JAYX`} at={[0, 2.35, -0.9]} h={0.6} bg={differ || v?.held === null ? "#ffd5dc" : "#ffffff"} />
  </>);
}

function IssueDesk({ lang }: Ctx) {
  const t = tx(lang), c = useCustody();
  return (<>
    <Screen at={[-4.3, 4.6, -5.7]} w={7.8} h={3.4} title={t(bi("How one jJAYX is made", "jJAYX 하나가 생기는 길"))} off=""
      rows={[
        { a: t(bi("1. You pay jUSD at this desk", "1. 이 창구에 jUSD를 냅니다")) },
        { a: t(bi("2. JBroker buys JAYX on JYSE", "2. 증권사가 JYSE에서 JAYX를 삽니다")) },
        { a: t(bi("3. JCustody keeps it and tells the chain", "3. 수탁기관이 보관하고 체인에 알립니다")) },
        { a: t(bi("4. The desk issues jJAYX, up to that number", "4. 창구가 그 수만큼만 jJAYX를 발행합니다")), c: "#f8d648" },
      ]} />
    <Screen at={[4.3, 4.6, -5.7]} w={7.6} h={3.4} title={t(bi("Room left to issue", "더 발행할 수 있는 양"))} off={t(LOCAL)}
      rows={rowsOf(c, (x) => {
        if (!x) return [{ a: t(bi("No desk yet. Open one on the JBacked page.", "아직 창구가 없습니다. JBacked 페이지에서 엽니다.")) }];
        const room = BigInt(x.reported) - BigInt(x.supply);
        return [
          { a: t(bi("Shares JCustody reported", "수탁기관이 알린 주식")), b: tok(x.reported) },
          { a: t(bi("jJAYX issued", "발행된 jJAYX")), b: tok(x.supply), c: room < 0n ? RED : "#f8d648" },
          { a: t(bi("Room left", "남은 양")), b: tok(room > 0n ? room : 0n) },
        ];
      })} />
    <group position={[0, 0, -3.2]}><Bot color="#f08a3a" seated /></group>
  </>);
}

export const ROOMS: Record<string, Room> = {
  verex: {
    size: [29, 14, 9.6], floor: "tile", tint: "#d9d2f0", Stuff: Verex,
    blocks: [[-14, -7, 14, -5.4], [7.3, -1.2, 11.5, 1.9], ...STANDS.verex],
    spots: [{ key: "maker", at: [9.4, 3.2], who: bi("🤖 Market maker", "🤖 마켓메이커"), text: bi("I always have a price ready, so you never wait for someone to trade with. After every trade I set new prices.", "저는 늘 가격을 내놓고 있어요. 그래서 거래할 상대를 기다리지 않아도 돼요. 거래가 끝날 때마다 가격을 새로 내요.") }],
  },
  jlex: {
    size: [19, 12, 7.2], floor: "wood", tint: "#d9c9a3", Stuff: Institute,
    blocks: [[-9.5, -3.3, -8, 0.5], [8, -3.3, 9.5, 0.5], ...STAND_X.map((x): [number, number, number, number] => [x - 0.6, -1.7, x + 0.6, -0.8]), ...STANDS.jlex],
    spots: DESKS.map((d, i) => ({ key: `desk${i}`, at: [STAND_X[i], 0.5], r: 1.3, href: `/live/jlex#${d[0].key}`, go: bi("Read more", "자세히"), who: deskName(d), text: deskText(d) })),
  },
  store: {
    size: [18, 12, 7], floor: "tile", tint: "#f6d9c4", Stuff: Shop,
    blocks: [[-1.1, -2.5, 1.1, -0.3], [5.5, -1.7, 7.9, 2.9], [-7.8, -5.3, -4.4, -3.9], ...STANDS.store],
    spots: [{ key: "carrot", at: [0, 0.9], who: bi("🥕 Golden Carrot", "🥕 황금 당근"), text: bi("A collectible in limited supply. The price drops when the NFT Market runs a sale.", "수량이 정해진 수집품이에요. NFT 시장이 할인하면 가격이 내려가요.") }],
  },
  universe: {
    size: [18, 12, 7.2], floor: "wood", tint: "#8fa7e0", Stuff: MarketView,
    blocks: [[-3.8, -2.4, -1, 0.4], [4.8, -2.8, 6.8, -0.6], ...STANDS.universe],
    spots: [{ key: "scope", at: [5.4, 0.6], who: bi("🔭 The telescope", "🔭 망원경"), text: bi("Every arrow on the market map also says when it does not hold. It is a study aid, not advice.", "시장 지도의 화살표마다 맞지 않는 때도 적혀 있어요. 공부하려고 만든 것이지 투자 조언은 아니에요.") }],
  },
  street: {
    size: [22, 12, 7.2], floor: "tile", tint: "#f5e3a4", Stuff: Settlement,
    blocks: [...[-8, -4, 0, 4, 8].map((x): [number, number, number, number] => [x - 0.95, -2.75, x + 0.95, -0.85]), ...STANDS.street],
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
    size: [27, 12, 7.4], floor: "tile", tint: "#dcebdc", Stuff: ExchangeHall,
    blocks: [...[-2.6, 2.6].map((dx): [number, number, number, number] => [STOCK_X + dx - 1.6, -3.7, STOCK_X + dx + 1.6, -0.9]), [-12.2, 1.8, -11.4, 2.6], ...[-3, 3].map((dx): [number, number, number, number] => [COIN_X + dx - 1.45, -3.9, COIN_X + dx + 1.45, -0.9]), [COIN_X - 1.6, -2.8, COIN_X + 1.6, -2], ...STANDS.exchange],
    spots: [
      { key: "stocks", at: [STOCK_X, 0.5], r: 2.4, who: bi("📈 The stock counter", "📈 주식 창구"), text: bi("This is JYSE, a make-believe stock exchange. Other demos ask it for a stock's official price. Nothing can be bought here, and prices stop on weekends.", "여기는 지어낸 증권거래소 JYSE예요. 다른 데모들이 주식의 공식 가격을 여기에 물어봐요. 여기서 살 수 있는 것은 없고, 주말에는 가격이 멈춰요."), href: "/jyse", go: bi("See JYSE's prices", "JYSE 가격 보기") },
      { key: "coins", at: [COIN_X, 0.5], r: 2.4, who: bi("🔄 The coin counter", "🔄 코인 창구"), text: bi("Here you swap JYVE and jUSD, day and night. Measured in money, both tanks are always worth the same, so they stand level.", "여기서는 JYVE와 jUSD를 밤낮없이 바꿔요. 돈으로 치면 두 통의 값은 늘 같아서 높이도 같아요."), href: "/live/exchange", go: bi("Swap coins", "코인 바꾸러 가기") },
    ],
  },
  jkrw: {
    size: [18, 12, 7.2], floor: "tile", tint: "#f3e6b0", Stuff: Bank,
    blocks: [[-3.7, -2.5, 2.5, -0.4], [3.2, -5, 5.5, -3.4], ...STANDS.jkrw],
    spots: [{ key: "scale", at: [-0.6, 0.8], who: bi("⚖️ The scale", "⚖️ 저울"), text: bi("Left is what the bank signed for. Right is how much jKRW exists. Level means every coin is backed.", "왼쪽은 은행이 서명한 금액, 오른쪽은 발행된 jKRW예요. 수평이면 모든 코인이 뒷받침된다는 뜻이에요.") }],
  },
  jbroker: {
    size: [18, 12, 7.2], floor: "tile", tint: "#cfdcf2", Stuff: BrokerDesk,
    blocks: [[-3.8, -2.1, 3.8, -1.1], [-0.6, -3.7, 0.6, -2.5], ...STANDS.jbroker],
    spots: [{ key: "window", at: [0, 0.2], who: bi("💼 The order window", "💼 주문 창구"), text: bi("The token issuer's orders come in here, and each one is filled at JYSE's official price.", "토큰 발행사의 주문이 여기로 들어오고, 하나하나 JYSE의 공식 가격에 체결돼요.") }],
  },
  jcustody: {
    size: [18, 12, 7.2], floor: "tile", tint: "#d9d2f0", Stuff: Vault,
    blocks: [[-0.7, -1.6, 0.7, -0.2], ...STANDS.jcustody],
    spots: [{ key: "vault", at: [3.2, -2.2], who: bi("🔐 The vault", "🔐 금고"), text: bi("Shares come in only with a JBroker fill we haven't seen before, so one purchase can't be counted twice.", "처음 보는 증권사 체결이 있어야만 주식을 받아요. 그래서 한 번 산 것을 두 번 셀 수 없어요.") }],
  },
  jbacked: {
    size: [18, 12, 7.2], floor: "wood", tint: "#f0c9a0", Stuff: IssueDesk,
    blocks: [[-2.6, -2.3, 2.6, -1.3], [-0.6, -3.8, 0.6, -2.6], ...STANDS.jbacked],
    spots: [{ key: "desk", at: [0, -0.4], who: bi("🪙 The issue desk", "🪙 발행 창구"), text: bi("On the chain this desk is a contract called IssueDesk. It takes jUSD and hands out jJAYX.", "체인 위에서 이 창구는 IssueDesk라는 컨트랙트예요. jUSD를 받고 jJAYX를 내줘요.") }],
  },
  agent: {
    size: [27, 12, 7.4], floor: "wood", tint: "#e0b070", Stuff: Workshop,
    blocks: [[TRADE_X - 2.9, -3.9, TRADE_X + 2.9, -0.7], [BENCH_X - 3.1, -3, BENCH_X + 3.1, -1], [10.8, 0, 12, 1.2], ...STANDS.agent],
    spots: [
      { key: "trade", at: [TRADE_X, 0.6], r: 2.4, who: bi("💹 The trading agent", "💹 트레이딩 에이전트"), text: bi("I only sign orders. The tokens land in my owner's account, and the money never passes through me.", "저는 주문에 서명만 해요. 산 토큰은 주인의 계정으로 들어가고, 돈은 저를 거치지 않아요."), href: "/live/trader", go: bi("See the trading agent", "트레이딩 에이전트 보기") },
      { key: "bench", at: [BENCH_X, 0.3], r: 2.4, who: bi("🛒 The shopping agent", "🛒 쇼핑 에이전트"), text: bi("It checks the NFT Market's price again and again, and buys once the price drops to your limit.", "NFT 시장의 가격을 거듭 확인하다가, 내가 정한 값까지 내려오면 사요."), href: "/live/agent", go: bi("See the shopping agent", "쇼핑 에이전트 보기") },
    ],
  },
  wallet: {
    size: [18, 12, 7.2], floor: "wood", tint: "#f0c9a0", Stuff: WalletShop,
    blocks: [[-1.9, -2, 3.5, -0.4], [3.4, -5.4, 6.6, -3.3], ...STANDS.wallet],
    spots: [{ key: "counter", at: [0.8, 0.8], who: bi("👛 The counter", "👛 진열대"), text: bi("One wallet lives inside the page, and one is a browser extension.", "하나는 페이지 안에 있는 지갑이고, 하나는 브라우저 확장이에요.") }],
  },
  chains: {
    size: [21, 12, 7], floor: "tile", tint: "#cfdcf2", Stuff: ChainsView,
    blocks: [...LINES.flatMap(({ x }): [number, number, number, number][] => [[x - 1.8, -4.5, x - 0.6, -3.3], [x + 0.4, -2.2, x + 1.8, -0.8]]), ...STANDS.chains],
    spots: [
      { key: "devnet", at: [-6.4, 1], r: 2, who: bi("🪐 Jayverse devnet", "🪐 제이버스 데브넷"), text: bi("Our own chain, a copy of Sepolia from one fixed block. Verex settles its trades here.", "Sepolia를 한 블록에서 본떠 만든 우리 체인이에요. 베렉스가 여기서 거래를 정산해요.") },
      { key: "sepolia", at: [0, 1], r: 2, who: bi("🪐 Sepolia", "🪐 Sepolia"), text: bi("Ethereum's public testnet. The Coin Exchange and the DeFi app live here. The block number is live.", "이더리움의 공개 테스트넷이에요. 코인 거래소와 디파이가 여기 있어요. 블록 번호는 지금 값이에요.") },
      { key: "local", at: [6.4, 1], r: 2, who: bi("🪐 Local chain", "🪐 로컬 체인"), text: bi("It runs on the developer's own computer. New demos run here first.", "개발자의 컴퓨터 안에서 도는 체인이에요. 새 데모는 여기서 먼저 돌려 봐요.") },
    ],
  },
  defi: {
    size: [18, 12, 7.4], floor: "wood", tint: "#c9e4a8", Stuff: Greenhouse,
    blocks: [[-1.7, -3.6, 1.7, -0.2], [-7.6, -4.6, -5.6, 1], [5.6, -4.6, 7.6, 1], ...STANDS.defi],
    spots: [{ key: "tree", at: [0, 1], who: bi("🌳 The staking tree", "🌳 스테이킹 나무"), text: bi("A reward makes each share worth more. A loss makes it worth less. A new deposit changes nothing for the others.", "보상이 오면 지분 하나의 값이 오르고, 손실이 나면 내려요. 새로 맡기는 사람이 있어도 다른 사람의 값은 그대로예요.") }],
  },
};
