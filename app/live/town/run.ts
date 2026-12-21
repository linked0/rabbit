import { bi, type Bi } from "@/lib/demo-scenarios";

// 결제 에이전트가 베렉스 홀의 가격판을 돌며 사고, 막히고, 대부분은 그냥 지나가는 22걸음. jayverse-game 의
// data/sample-journal.json 을 옮겼다. 손으로 지어낸 예시 기록이라 화면에도 예시라고 적고, 지어낸 기사 제목에 실제 언론사 이름은 붙이지 않는다.

export type Reason = "no_evidence" | "position_limit" | "budget_exhausted" | "market_closed" | "expired";
export type Quote = [bid: number, ask: number, last: number];
export type Tick = { market: string; quote: Quote; buy?: ["YES" | "NO", number, number]; refused?: Reason; evidence?: Bi; note?: Bi };

export const REASONS: Record<Reason, Bi> = {
  no_evidence: bi("no fresh evidence", "새 근거 없음"),
  position_limit: bi("position limit", "보유 한도 초과"),
  budget_exhausted: bi("budget spent", "예산 소진"),
  market_closed: bi("market closed", "마감된 시장"),
  expired: bi("mandate expired", "위임 기간 만료"),
};

// 가격판은 베렉스 홀의 안쪽 벽을 따라 한 줄로 선다 (jay, 2026-12-21: "this billboards should moves to the Verex house"). x 는 판의 자리,
// 에이전트는 그 앞에 선다.
export const MARKETS: { id: string; title: Bi; x: number }[] = [
  { id: "eth-4k", title: bi("ETH above $4k this week?", "ETH, 이번 주에 4천 달러 돌파?"), x: -11.5 },
  { id: "btc-etf", title: bi("BTC ETF inflow above $1B?", "BTC ETF 유입, 10억 달러 돌파?"), x: -6.9 },
  { id: "fed-cut", title: bi("Fed cuts rates in Sept?", "연준, 9월에 금리 인하?"), x: -2.3 },
  { id: "gpt5", title: bi("GPT-5 out before Oct?", "GPT-5, 10월 전에 출시?"), x: 2.3 },
  { id: "nvda-er", title: bi("NVDA beats Q3 earnings?", "NVDA, 3분기 실적 예상 상회?"), x: 6.9 },
  { id: "runoff", title: bi("Incumbent wins runoff?", "현직 후보, 결선에서 승리?"), x: 11.5 },
];
export const BOARDS_AT = -6.1; // 판이 서는 z
export const marketOf = (id: string) => MARKETS.find((x) => x.id === id)!;
export const standAt = (id: string): [number, number] => [marketOf(id).x, BOARDS_AT + 2.7];

export const RUN: Tick[] = [
  { market: "eth-4k", quote: [0.41, 0.44, 0.43] },
  { market: "btc-etf", quote: [0.55, 0.58, 0.56] },
  { market: "fed-cut", quote: [0.62, 0.65, 0.63] },
  { market: "btc-etf", quote: [0.56, 0.59, 0.57], buy: ["YES", 60, 0.57], evidence: bi("Spot BTC ETFs log $1.4B daily inflow", "현물 BTC ETF, 하루 14억 달러 유입") },
  { market: "gpt5", quote: [0.18, 0.22, 0.2] },
  { market: "eth-4k", quote: [0.42, 0.45, 0.44] },
  { market: "gpt5", quote: [0.18, 0.23, 0.21], refused: "no_evidence", note: bi("The price moved, but there was no source to cite.", "가격은 움직였지만 근거로 댈 자료가 없었어요.") },
  { market: "nvda-er", quote: [0.7, 0.73, 0.71] },
  { market: "fed-cut", quote: [0.63, 0.66, 0.64], buy: ["YES", 80, 0.64], evidence: bi("CPI cools to 2.6%, cut odds jump", "소비자물가 2.6%로 둔화, 인하 기대 급등") },
  { market: "eth-4k", quote: [0.43, 0.46, 0.45] },
  { market: "runoff", quote: [0.49, 0.52, 0.5] },
  { market: "nvda-er", quote: [0.71, 0.74, 0.72], refused: "position_limit", evidence: bi("Analysts raise NVDA targets", "증권사들, NVDA 목표가 상향"), note: bi("One more would go over my cap for a single market.", "더 사면 한 시장에 정해 둔 한도를 넘어요.") },
  { market: "eth-4k", quote: [0.44, 0.47, 0.45], buy: ["NO", 50, 0.55], evidence: bi("ETH stalls below $3.8k into the weekly close", "ETH, 주간 마감을 앞두고 3,800달러 아래서 주춤") },
  { market: "btc-etf", quote: [0.58, 0.61, 0.59] },
  { market: "gpt5", quote: [0.17, 0.21, 0.19] },
  { market: "fed-cut", quote: [0.64, 0.67, 0.65], refused: "budget_exhausted", evidence: bi("Second dovish Fed speaker overnight", "밤사이 연준 인사 또 한 명이 완화 발언"), note: bi("The signal was good, but the budget was already spent.", "신호는 좋았지만 예산을 이미 다 썼어요.") },
  { market: "runoff", quote: [0.5, 0.53, 0.51] },
  { market: "nvda-er", quote: [0.72, 0.75, 0.73] },
  { market: "runoff", quote: [0.5, 0.54, 0.52], refused: "market_closed", note: bi("This market is settled and takes no more orders.", "이미 정산이 끝나서 주문을 받지 않아요.") },
  { market: "eth-4k", quote: [0.45, 0.48, 0.46] },
  { market: "btc-etf", quote: [0.59, 0.62, 0.6], refused: "expired", evidence: bi("Late inflow spike, $2B in a day", "뒤늦은 유입 급증, 하루 20억 달러"), note: bi("A strong signal, but my mandate had run out. Nobody revoked it; the clock did.", "신호는 강했지만 위임 기간이 끝났어요. 누가 거둔 게 아니라 시간이 다 된 거예요.") },
  { market: "fed-cut", quote: [0.65, 0.68, 0.66] },
];

/** What each board shows once the agent has got as far as tick `i`. A board it hasn't reached yet shows its first price. */
export function quotesAt(i: number): Record<string, Quote> {
  const q: Record<string, Quote> = {};
  RUN.forEach((t, k) => { if (k <= i || !q[t.market]) q[t.market] = t.quote; });
  return q;
}
