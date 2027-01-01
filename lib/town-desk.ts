import { bi, type Bi } from "./demo-scenarios";

// 폴리마켓 간판이 걸린 홀(우리 Verex)에서 진짜로 거래하는 창구의 계산 (jay, 2027-01-01: "가장 중요한 기능하나 폴리 마켓에서 진짜 거래가 가능하도록 해줘" ·
// "전체 목록이 텍스트로 나오고 선택하면 상세 내용이 나오고 사용자가 JYVE를 jUSD로 브릿지하고, 디파짓하는거를 다 해줘. 원래는 브릿지에서 해야하는건데 일괄 처리할 수 있도록 하구").
// 여기에는 숫자를 정하는 일만 있다. 체인과 서명은 lib/town-verex.ts, 화면은 app/live/town/desk.tsx 가 맡는다.
// 모두 Jayverse devnet(313370)의 시험용 토큰이다. polymarket.com 과 이어져 있지 않다.

export type Label = "Yes" | "No";
export type Level = { price: number; size: number };
export type Book = { bids: Level[]; asks: Level[] };
export type DeskMarket = { slug: string; title: Bi; rule: Bi; topic: Bi; closes: string; open: boolean; sides: Record<Label, { price: number; token: string }> };
/** `price` is the limit to sign, in cents. `cost` is what the book asks for right now, and `most` is the most the order can take (shares at the limit). */
export type Plan = { shares: number; price: number; cost: number; most: number; thin: boolean };

export const STAKES = [10, 50, 100, 200], MIN_STAKE = 1, MAX_STAKE = 1000; // jUSD

// Verex 의 시장은 영어로만 적혀 있다. 한국어로 보는 사람에게 보일 말은 여기에 두고, 없는 시장은 영어 그대로 보인다.
const KO: Record<string, [title: string, rule: string]> = {
  "eth-above-10k-2026": ["2026년에 ETH가 1만 달러를 넘겨 마감할까요?", "2026년의 어느 하루라도 ETH/USD 일일 종가가 1만 달러를 넘으면 ‘예’예요."],
  "fed-rate-below-3-dec-2027": ["2027년 12월에 미국 기준금리가 3% 아래일까요?", "2027년 12월 FOMC 회의 뒤에 기준금리 목표 범위의 위쪽 끝이 3.00%보다 낮으면 ‘예’예요."],
  "ai-imo-gold-2027": ["2027년에 AI가 국제수학올림피아드 금메달을 딸까요?", "AI가 2027년 국제수학올림피아드에서 주최 측이 인정한 평가로 금메달 점수를 받으면 ‘예’예요."],
  "kr-world-cup-quarterfinals-2030": ["한국이 2030년 월드컵 8강에 오를까요?", "한국 남자 대표팀이 2030 FIFA 월드컵 8강 경기를 치르면 ‘예’예요."],
  "btc-dominance-below-40-2026": ["2026년에 비트코인 점유율이 40% 아래로 내려갈까요?", "2026년 중에 한 번이라도 비트코인의 시가총액 점유율이 40% 아래로 찍히면 ‘예’예요."],
  "us-federal-stablecoin-law-2026": ["미국이 2026년에 연방 스테이블코인 법을 만들까요?", "결제용 스테이블코인의 규제 틀을 세우는 연방 법안이 2027년 1월 1일 전에 서명되어 법이 되면 ‘예’예요."],
  "humanoid-robot-100k-units-2026": ["2026년에 휴머노이드 로봇 한 모델이 10만 대 넘게 출하될까요?", "휴머노이드 로봇 한 모델이 2026년 동안 고객에게 10만 대 이상 출하되면 ‘예’예요."],
  "hottest-year-record-2026": ["2026년이 관측 이래 가장 더운 해가 될까요?", "NASA GISS나 NOAA 기준으로 2026년이 지구 평균 지표 온도의 새 기록을 세우면 ‘예’예요."],
  "kpop-headliner-coachella-2027": ["2027년 코첼라의 헤드라이너로 K-pop 가수가 설까요?", "K-pop 가수나 그룹이 2027년 코첼라의 헤드라이너로 발표되면 ‘예’예요."],
  "kr-constitutional-referendum-2027": ["한국이 2028년이 되기 전에 개헌 국민투표를 할까요?", "한국에서 2028년 1월 1일 전에 헌법 개정 국민투표가 치러지면 ‘예’예요."],
};
const TOPICS: Record<string, string> = { Crypto: "암호화폐", Economics: "경제", "Tech & Science": "기술과 과학", Sports: "스포츠", Politics: "정치", Climate: "기후", Culture: "문화" };

type Raw = { slug: string; title: string; description?: string | null; category?: string; status: string; closesAt?: string | null; outcomes: { label: string; price: string | number; tokenId?: string }[] };
/** Verex's own list, for the hall: the open markets first, the soonest to close at the top, then the closed ones. A market without a Yes and a No is left out. */
export function deskMarkets(raw: Raw[], now = Date.now()): DeskMarket[] {
  const side = (m: Raw, l: Label) => { const o = m.outcomes.find((x) => x.label.toLowerCase() === l.toLowerCase()); return o && o.tokenId && /^\d+$/.test(o.tokenId) && Number(o.price) >= 0 ? { price: Number(o.price), token: o.tokenId } : null; };
  const list = raw.flatMap((m): DeskMarket[] => {
    const yes = side(m, "Yes"), no = side(m, "No"), ko = KO[m.slug]; if (!yes || !no) return [];
    return [{ slug: m.slug, title: bi(m.title, ko?.[0] ?? m.title), rule: bi(m.description ?? "", ko?.[1] ?? m.description ?? ""), topic: bi(m.category ?? "", TOPICS[m.category ?? ""] ?? m.category ?? ""),
      closes: m.closesAt ?? "", open: m.status === "OPEN" && (!m.closesAt || Date.parse(m.closesAt) > now), sides: { Yes: yes, No: no } }];
  });
  const at = (m: DeskMarket) => (m.closes ? Date.parse(m.closes) : Infinity);
  return list.sort((a, b) => Number(b.open) - Number(a.open) || (a.open ? at(a) - at(b) : at(b) - at(a)));
}
/** The Korean or English name of a market in the wallet's own list, which carries the English title only. */
export const titleOf = (slug: string, en: string): Bi => bi(en, KO[slug]?.[0] ?? en);

const down2 = (x: number) => Math.floor(x * 100 + 1e-6) / 100;
const cents = (p: number, up: boolean) => Math.min(99, Math.max(1, up ? Math.ceil(p * 100 - 1e-6) : Math.floor(p * 100 + 1e-6)));
/** What `shares` cost (or bring) level by level, best price first. */
const walk = (levels: Level[], shares: number) => { let left = shares, sum = 0; for (const l of levels) { const n = Math.min(left, l.size); sum += n * l.price; left -= n; if (left <= 1e-9) break; } return sum; };

/** The order that buys the most shares for at most `stake` jUSD, filled at once by what is on sale now. An order is signed at one price, so that price is the deepest level it has to reach. */
export function planBuy(asks: Level[], stake: number): Plan | null {
  if (!(stake > 0)) return null;
  let deep = 0, best: Plan | null = null;
  for (const l of asks) {
    deep += l.size; const c = cents(l.price, true), room = down2(deep), shares = Math.min(down2((stake * 100) / c), room);
    if (shares > (best?.shares ?? 0)) best = { shares, price: c / 100, cost: walk(asks, shares), most: (shares * c) / 100, thin: false };
  }
  return best && { ...best, thin: best.shares >= down2(deep) && best.most < stake * 0.98 };
}
/** The order that sells `shares` at once to the offers there are. `thin`: there aren't enough of them for all of it. */
export function planSell(bids: Level[], shares: number): Plan | null {
  const want = down2(shares); if (!(want > 0) || !bids.length) return null;
  let deep = 0, last = bids[0].price;
  for (const l of bids) { deep += l.size; last = l.price; if (deep + 1e-9 >= want) break; }
  const n = Math.min(want, down2(deep)), c = cents(last, false); if (!(n > 0)) return null;
  return { shares: n, price: c / 100, cost: walk(bids, n), most: (n * c) / 100, thin: n < want };
}
/** Has the price left what the visitor was looking at? Three cents is the most it may slip before we ask again. */
export const slipped = (shown: number, now: number) => Math.abs(now - shown) > 0.03 + 1e-9;

/** How much JYVE the pool takes for `out` jUSD (x·y = k, 0.3% fee), rounded up, or null when the pool can't give that much. */
export function jyveFor(out: bigint, pool: { jyve: bigint; jusd: bigint }): bigint | null {
  if (out <= 0n) return 0n;
  if (pool.jyve <= 0n || out >= pool.jusd) return null;
  return (pool.jyve * out * 1000n) / ((pool.jusd - out) * 997n) + 1n;
}
/** The same with half a percent to spare, in case somebody swaps a moment before her. What isn't needed comes back as jUSD. */
export const withSlack = (jyve: bigint) => (jyve * 1005n) / 1000n + 1n;

export type Config = { chainId: number; tradingEnabled: boolean; exchange: string | null; ctf: string | null; jusd: string | null };
/** Can Alice trade here? Only where Verex trades on the Jayverse devnet, in the same jUSD that the pool sells. `elsewhere`: this copy of the site has its own Verex on another chain. */
export function deskState(config: Config | null, pool: { jusd: string } | null, devnet: number): "on" | "off" | "paused" | "elsewhere" {
  if (!config) return "off";
  if (config.chainId !== devnet) return "elsewhere";
  if (!config.tradingEnabled || !config.exchange || !config.ctf || !config.jusd) return "paused";
  return pool && pool.jusd.toLowerCase() === config.jusd.toLowerCase() ? "on" : "off";
}
