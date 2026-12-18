import type { Txt } from "../stack/std";

// Universe Ecosystem (jay, 2026-12-15: "a new item called Universe Ecosystem after Jayverse Ecosystem which looks like
// Jayverse Ecosystem but runs as this picture … I want to see the market's flow and effects of some trigger").
// Jayverse Ecosystem 이 jay 의 시스템 지도라면, 이 판은 그 바깥 — 시장 — 의 원인과 결과를 그린다. 트리거에 체크하고
// Effect 를 누르면 그 트리거가 어느 칸을 어느 쪽으로 미는지가 나온다.
// 계획: alice docs/tasks/plan-rabbit-universe-ecosystem.md (결정 U1~U13). 이 파일은 그 계획의 **기본형**이다
// (jay, 같은 날: "일단 기본적인 형태로 실제 페이지에 넣어줘").
//
// **초안이다.** 아래 방향과 이유는 손으로 적은 "보통의 방향"이고, 아직 출처와 대조하지 않았다(계획의 S0). 전망도 조언도 아니다.
// 숫자가 없는 것도 그래서다 — 재지 않은 것을 잰 것처럼 보이게 하지 않는다(U5).
//
// **공개 페이지다.** 넣지 않는 것: 보유 자산과 매매, 비공개 리포트의 문장, app/live/stack/jayverse.ts 머리말이 금하는 것.
// 출처는 자기 말로 다시 쓰고, 확인한 뒤에 링크한다.

export type UvId = "dxy" | "fed" | "binance" | "spot" | "rsi" | "yields" | "liquidity" | "liq" | "stock" | "coin";

export type UvBox = {
  id: UvId;
  col: 0 | 1 | 2;
  row: number; // 반 칸(0.5)도 쓴다
  title: Txt;
  sub: Txt; // 칸 안의 둘째 줄
  what: Txt; // Detail 탭의 설명
  choices?: { id: string; label: Txt }[]; // 트리거 · 계기 칸에만
  gauge?: true; // U13: 원인이 아니라 읽기 — 규칙은 언제나 sign "note"
  drawn?: true; // jay 의 손그림에 있던 칸
  body?: Txt[]; // Detail 탭의 추가 문단
  bands?: { range: string; name: Txt; mean: Txt }[]; // RSI 구간표
};

export type UvEdge = { a: UvId; b: UvId; what: Txt; reads?: true }; // reads: 계기의 점선

export type UvSign = "up" | "down" | "note";

export type UvRule = {
  id: string;
  when: { box: UvId; choice: string };
  to: UvId;
  sign: UvSign;
  note?: Txt; // sign 이 "note" 일 때 칸 아래에 쓰는 짧은 글
  why: Txt;
  unless: Txt; // 성립하지 않는 때 (U9)
  via: UvId[]; // 트리거 칸에서 to 까지, 양 끝 포함
};

export type UvPicked = Partial<Record<UvId, string>>; // 칸 id → 체크한 선택지 id

export const LANES: Txt[] = [
  { ko: "트리거", en: "Triggers" },
  { ko: "통로", en: "Channels" },
  { ko: "결과", en: "Outcomes" },
];

export const CHECKED = { ko: "2026-12-15 초안 · 출처 확인 전", en: "draft of 2026-12-15 · not yet checked against sources" };

export const BOXES: UvBox[] = [
  // ── 트리거 ──────────────────────────────────────────────
  // 달러의 계기 (jay, 2026-12-15: Tavi Costa 의 DXY 차트를 보내며 "add this to markets anyway as you wish"). 과매수는 원인이 아니라
  // 읽기라서 RSI 칸처럼 계기(U13)다. 금리 · 달러와 나란히 두려고 맨 위에, Fed 는 반 칸 아래로. 숫자는 Yahoo DX-Y.NYB 주봉 종가(1971-01 ~
  // 2026-12-15)로 직접 센 것: RSI(14, Wilder)가 앞선 26주 동안 넘지 않던 선을 새로 넘은 때만 센다. 70 위 21번(이번 제외) → 26주 뒤 하락 10번,
  // 52주 뒤 하락 7번. 30 아래 23번 → 26주 뒤 상승 9번. 아무 주나 고르면 26주 뒤 하락은 52%.
  {
    id: "dxy", col: 0, row: 0, gauge: true,
    title: { ko: "달러 모멘텀", en: "Dollar momentum" },
    sub: { ko: "DXY 의 주봉 RSI", en: "weekly RSI of DXY" },
    what: { ko: "달러 인덱스(DXY)는 유로, 엔 등 여섯 통화에 견준 달러의 값이다. 여기에 14주 RSI 를 대어 달러가 너무 빨리 오르거나 내렸는지 잰다. 달러를 움직이는 원인이 아니라 계기다.", en: "The dollar index (DXY) is the dollar's value against six currencies, the euro and the yen among them. Its 14-week RSI shows whether the dollar has risen or fallen too fast. It is a gauge, not something that moves the dollar." },
    choices: [
      { id: "over", label: { ko: "70 위 (과매수)", en: "above 70" } },
      { id: "under", label: { ko: "30 아래 (과매도)", en: "below 30" } },
    ],
    body: [
      { ko: "2026-12-15 에 DXY 는 105.9, 주봉 RSI 는 77 로 과매수다.", en: "On 2026-12-15 DXY was 105.9 and its weekly RSI 77, which is overbought." },
      { ko: "과매수가 곧 하락을 뜻하지는 않았다. 1971년 이후 주봉 RSI 가 70 을 새로 넘은 21번 가운데 26주 뒤 달러가 내려 있던 때는 10번이다. 아무 주나 골랐을 때(52%)와 비슷하다. 1년 뒤에는 7번뿐이었다.", en: "Overbought has not meant a fall was near. Since 1971 the weekly RSI newly crossed 70 21 times before this one, and the dollar was lower 26 weeks later in 10 of them, much like any random week (52%). A year later it was lower in only 7." },
    ],
  },
  {
    id: "fed", col: 0, row: 1, drawn: true,
    title: { ko: "Fed", en: "Fed" },
    sub: { ko: "미국 기준금리", en: "US policy rate" },
    what: { ko: "미국 연방준비제도. 기준금리를 올리거나 내려 돈을 빌리는 값을 정한다. 그 값은 국채 금리와 달러, 시중의 유동성을 거쳐 주식과 코인까지 전해진다.", en: "The US Federal Reserve. By raising or cutting its policy rate it sets the price of borrowing money. That price travels through Treasury yields, the dollar and liquidity to stocks and coins." },
    choices: [
      { id: "higher", label: { ko: "금리 인상", en: "higher rate" } },
      { id: "lower", label: { ko: "금리 인하", en: "lower rate" } },
    ],
  },
  {
    id: "binance", col: 0, row: 2, drawn: true,
    title: { ko: "Binance", en: "Binance" },
    sub: { ko: "파생상품 · 레버리지", en: "derivatives · leverage" },
    what: { ko: "가장 큰 코인 파생상품 거래소. 여기서 트레이더들이 빌린 돈으로 잡은 포지션이 얼마나 쌓였는지가 레버리지다. 레버리지가 많으면 가격이 조금만 움직여도 강제 청산이 따라온다.", en: "The largest crypto derivatives venue. Leverage here means how many positions traders hold with borrowed money. When leverage is high, a small price move brings forced liquidations with it." },
    choices: [
      { id: "up", label: { ko: "레버리지 증가", en: "leverage up" } },
      { id: "down", label: { ko: "레버리지 감소", en: "leverage down" } },
    ],
  },
  {
    id: "spot", col: 0, row: 3,
    title: { ko: "현물 수요", en: "Spot demand" },
    sub: { ko: "빌리지 않고 사는 힘", en: "buying without leverage" },
    what: { ko: "빌린 돈 없이 코인을 실제로 사고파는 힘. 레버리지에서 오는 압력이 줄면 가격의 방향은 이쪽이 정한다.", en: "Buying and selling the coin itself, with no borrowed money. When pressure from leverage fades, this is what decides the direction of the price." },
    choices: [
      { id: "stronger", label: { ko: "강해짐", en: "stronger" } },
      { id: "weaker", label: { ko: "약해짐", en: "weaker" } },
    ],
  },
  {
    id: "rsi", col: 0, row: 4, gauge: true,
    title: { ko: "모멘텀 · RSI", en: "Momentum · RSI" },
    sub: { ko: "계기 — 재기만 한다", en: "a gauge — it only measures" },
    what: { ko: "RSI(상대강도지수)는 최근의 상승이 최근의 하락에 견주어 얼마나 센지를 0에서 100 사이로 잰다. 보통 최근 14개 기간(일봉이면 14일)으로 계산한다. 가격을 움직이는 원인이 아니라, 움직임을 어떻게 읽을지를 알려 주는 계기다.", en: "RSI (Relative Strength Index) measures how strong recent rises are against recent falls, on a scale from 0 to 100, usually over the last 14 periods (14 days on a daily chart). It does not move the price; it is a gauge that tells how to read a move." },
    choices: [
      { id: "above", label: { ko: "50 위", en: "above 50" } },
      { id: "below", label: { ko: "50 아래", en: "below 50" } },
    ],
    bands: [
      { range: "70–100", name: { ko: "과매수", en: "Overbought" }, mean: { ko: "상승이 지나쳤을 수 있다", en: "The rise may be overdone" } },
      { range: "50–70", name: { ko: "상승 모멘텀", en: "Upward momentum" }, mean: { ko: "매수세가 우세하다", en: "Buyers lead" } },
      { range: "30–50", name: { ko: "하락 모멘텀", en: "Downward momentum" }, mean: { ko: "매도세가 우세하다", en: "Sellers lead" } },
      { range: "0–30", name: { ko: "과매도", en: "Oversold" }, mean: { ko: "하락이 지나쳤을 수 있다", en: "The fall may be overdone" } },
    ],
    body: [
      { ko: "한계: 30 아래라고 반드시 반등하는 것이 아니고, 70 위라고 반드시 내리는 것도 아니다.", en: "The limit: below 30 does not mean a rebound must come, and above 70 does not mean a fall must come." },
      { ko: "공식: RSI = 100 − 100 / (1 + RS), RS = 평균 상승폭 ÷ 평균 하락폭. 보통 Wilder 의 평활 방식으로 구한다. 예: RS 가 0.6 이면 RSI 는 37.5 로, 하락 모멘텀이다.", en: "The formula: RSI = 100 − 100 / (1 + RS), where RS = average gain ÷ average loss, usually smoothed by Wilder's method. Example: RS 0.6 gives RSI 37.5, which is downward momentum." },
      { ko: "다이버전스: 가격과 RSI 가 서로 다르게 움직이는 것. 가격 저점은 낮아지는데 RSI 저점이 높아지면 상승으로 돌아설 수 있다는 신호(상승 다이버전스), 가격 고점은 높아지는데 RSI 고점이 낮아지면 하락으로 돌아설 수 있다는 신호(하락 다이버전스)다.", en: "Divergence: the price and RSI disagree. A lower low in price with a higher low in RSI hints that a rise may follow (bullish divergence); a higher high in price with a lower high in RSI hints that a fall may follow (bearish divergence)." },
    ],
  },
  // ── 통로 ──────────────────────────────────────────────
  {
    id: "yields", col: 1, row: 0,
    title: { ko: "금리 · 달러", en: "Yields · dollar" },
    sub: { ko: "국채 금리와 달러", en: "Treasury yields, dollar" },
    what: { ko: "미국 국채 금리와 달러의 강세. 기준금리가 오르면 함께 오르는 경향이 있고, 오르면 미래에 벌 돈의 오늘 가치가 줄어든다.", en: "US Treasury yields and the strength of the dollar. They tend to rise with the policy rate, and when they rise, money earned in the future is worth less today." },
  },
  {
    id: "liquidity", col: 1, row: 1,
    title: { ko: "유동성 · 레포", en: "Liquidity · repo" },
    sub: { ko: "돈을 빌리기 쉬운 정도", en: "ease of borrowing" },
    what: { ko: "시중에서 돈을 빌리기가 얼마나 쉬운가. 국채를 담보로 하루짜리 돈을 빌리는 레포 시장이 여기에 든다. 유동성이 줄면 위험 자산을 살 돈부터 줄어든다.", en: "How easy it is to borrow money in the market. The repo market, where cash is borrowed overnight against Treasuries, sits here. When liquidity shrinks, money for risky assets is the first to go." },
  },
  {
    id: "liq", col: 1, row: 2,
    title: { ko: "펀딩 · 청산", en: "Funding · liquidations" },
    sub: { ko: "강제 청산의 위험", en: "risk of forced closing" },
    what: { ko: "선물 시장의 펀딩비와, 레버리지 포지션이 강제로 닫히는 청산. 화살표는 청산 위험이 커지는지 줄어드는지를 뜻한다.", en: "Funding rates in the futures market, and liquidations, where leveraged positions are closed by force. The arrow here means the risk of liquidations rising or falling." },
  },
  // ── 결과 ──────────────────────────────────────────────
  {
    id: "stock", col: 2, row: 0.5, drawn: true,
    title: { ko: "Stock", en: "Stock" },
    sub: { ko: "주식 시장", en: "the stock market" },
    what: { ko: "주식 시장. 금리와 유동성에 민감하다.", en: "The stock market. Sensitive to rates and liquidity." },
  },
  {
    id: "coin", col: 2, row: 2.5, drawn: true,
    title: { ko: "Coin", en: "Coin" },
    sub: { ko: "비트코인 · 이더리움", en: "Bitcoin · Ethereum" },
    what: { ko: "비트코인과 이더리움. 유동성을 따라 다른 위험 자산과 함께 움직이고, 그 위에 레버리지와 현물 수요가 얹힌다.", en: "Bitcoin and Ethereum. They move with liquidity alongside other risky assets, with leverage and spot demand on top." },
  },
];

export const EDGES: UvEdge[] = [
  { a: "dxy", b: "yields", what: { ko: "원인이 아니라 읽기", en: "a reading, not a cause" }, reads: true },
  { a: "fed", b: "yields", what: { ko: "기준금리가 국채 금리와 달러를 끈다", en: "the policy rate pulls yields and the dollar" } },
  { a: "fed", b: "liquidity", what: { ko: "금리가 돈을 빌리는 값을 정한다", en: "the rate sets the price of borrowing" } },
  { a: "yields", b: "stock", what: { ko: "금리가 오르면 미래 이익의 오늘 가치가 준다", en: "higher yields discount future profits more" } },
  { a: "liquidity", b: "stock", what: { ko: "살 돈이 늘거나 준다", en: "more or less money to buy with" } },
  { a: "liquidity", b: "coin", what: { ko: "위험 자산으로 가는 돈이 늘거나 준다", en: "more or less money for risky assets" } },
  { a: "binance", b: "liq", what: { ko: "레버리지가 청산 위험을 정한다", en: "leverage sets the risk of liquidations" } },
  { a: "liq", b: "coin", what: { ko: "강제 매도가 가격을 민다", en: "forced selling pushes the price" } },
  { a: "spot", b: "coin", what: { ko: "실제 매수와 매도", en: "real buying and selling" } },
  { a: "rsi", b: "coin", what: { ko: "원인이 아니라 읽기", en: "a reading, not a cause" }, reads: true },
];

const ALREADY = { ko: "그 결정이 이미 가격에 반영돼 있었을 때. 시장은 발표가 아니라 예상과의 차이에 움직인다.", en: "When the decision was already priced in. Markets move on the gap between the decision and what was expected." };

export const RULES: UvRule[] = [
  // ── Fed: 금리 인상 ──
  { id: "fed-higher-yields", when: { box: "fed", choice: "higher" }, to: "yields", sign: "up", via: ["fed", "yields"],
    why: { ko: "기준금리가 오르면 국채 금리가 따라 오르고, 금리가 높은 통화로 돈이 모여 달러가 강해진다.", en: "When the policy rate rises, Treasury yields follow, and money moves to the higher-yielding currency, so the dollar strengthens." }, unless: ALREADY },
  { id: "fed-higher-liquidity", when: { box: "fed", choice: "higher" }, to: "liquidity", sign: "down", via: ["fed", "liquidity"],
    why: { ko: "돈을 빌리는 값이 올라 빌리는 사람이 줄어든다.", en: "Borrowing costs more, so less is borrowed." }, unless: ALREADY },
  { id: "fed-higher-stock-yields", when: { box: "fed", choice: "higher" }, to: "stock", sign: "down", via: ["fed", "yields", "stock"],
    why: { ko: "금리가 오르면 기업이 미래에 벌 이익의 오늘 가치가 줄고, 안전한 국채의 매력이 커진다.", en: "Higher yields make a company's future profits worth less today and make safe Treasuries more attractive." }, unless: { ko: "경기가 좋아서 올리는 인상일 때. 이익 전망이 함께 좋아지면 주식은 버틴다.", en: "When the hike comes because the economy is strong. If profit forecasts rise with it, stocks can hold up." } },
  { id: "fed-higher-stock-liquidity", when: { box: "fed", choice: "higher" }, to: "stock", sign: "down", via: ["fed", "liquidity", "stock"],
    why: { ko: "빌려서 살 돈이 줄어든다.", en: "There is less borrowed money to buy with." }, unless: ALREADY },
  { id: "fed-higher-coin", when: { box: "fed", choice: "higher" }, to: "coin", sign: "down", via: ["fed", "liquidity", "coin"],
    why: { ko: "유동성이 줄면 돈은 가장 위험한 자산에서 먼저 빠진다.", en: "When liquidity shrinks, money leaves the riskiest assets first." }, unless: { ko: "코인 고유의 수요(현물 ETF 유입 같은)가 그보다 클 때.", en: "When demand specific to crypto, such as spot ETF inflows, is larger." } },
  // ── Fed: 금리 인하 ──
  { id: "fed-lower-yields", when: { box: "fed", choice: "lower" }, to: "yields", sign: "down", via: ["fed", "yields"],
    why: { ko: "기준금리가 내리면 국채 금리가 따라 내리고 달러가 약해진다.", en: "When the policy rate falls, Treasury yields follow and the dollar weakens." }, unless: ALREADY },
  { id: "fed-lower-liquidity", when: { box: "fed", choice: "lower" }, to: "liquidity", sign: "up", via: ["fed", "liquidity"],
    why: { ko: "돈을 빌리는 값이 내려 빌리는 사람이 늘어난다.", en: "Borrowing costs less, so more is borrowed." }, unless: ALREADY },
  { id: "fed-lower-stock-yields", when: { box: "fed", choice: "lower" }, to: "stock", sign: "up", via: ["fed", "yields", "stock"],
    why: { ko: "금리가 내리면 미래 이익의 오늘 가치가 커진다.", en: "Lower yields make future profits worth more today." }, unless: { ko: "경기가 나빠서 내리는 인하일 때. 이익 전망이 무너지면 주식은 인하에도 내린다.", en: "When the cut comes because the economy is weakening. If profit forecasts fall, stocks can drop despite the cut." } },
  { id: "fed-lower-stock-liquidity", when: { box: "fed", choice: "lower" }, to: "stock", sign: "up", via: ["fed", "liquidity", "stock"],
    why: { ko: "빌려서 살 돈이 늘어난다.", en: "There is more borrowed money to buy with." }, unless: ALREADY },
  { id: "fed-lower-coin", when: { box: "fed", choice: "lower" }, to: "coin", sign: "up", via: ["fed", "liquidity", "coin"],
    why: { ko: "유동성이 늘면 돈이 위험 자산으로 흘러든다.", en: "When liquidity grows, money flows into risky assets." }, unless: { ko: "위기 때문에 내리는 인하일 때. 처음에는 위험 자산이 함께 팔린다.", en: "When the cut answers a crisis. At first, risky assets are sold along with everything else." } },
  // ── Binance: 레버리지 ──
  { id: "binance-up-liq", when: { box: "binance", choice: "up" }, to: "liq", sign: "up", via: ["binance", "liq"],
    why: { ko: "빌려서 잡은 포지션이 많을수록, 가격이 반대로 가면 강제로 닫히는 포지션도 많아진다.", en: "The more positions are held with borrowed money, the more are closed by force when the price goes the other way." }, unless: { ko: "담보가 넉넉해 청산 가격이 멀리 있을 때.", en: "When collateral is ample and liquidation prices are far away." } },
  { id: "binance-up-coin", when: { box: "binance", choice: "up" }, to: "coin", sign: "note", via: ["binance", "liq", "coin"],
    note: { ko: "움직임이 커진다", en: "moves get bigger" },
    why: { ko: "레버리지는 방향을 정하지 않고 폭을 키운다. 오를 때는 더 오르게 하고, 내릴 때는 청산이 청산을 불러 하락이 연쇄로 번질 수 있다.", en: "Leverage does not pick a direction; it enlarges the move. It adds to a rise, and in a fall one liquidation can trigger the next, so the drop cascades." }, unless: { ko: "롱과 숏이 고르게 쌓여 한쪽으로 쏠리지 않았을 때.", en: "When longs and shorts are built up evenly and neither side is crowded." } },
  { id: "binance-down-liq", when: { box: "binance", choice: "down" }, to: "liq", sign: "down", via: ["binance", "liq"],
    why: { ko: "포지션이 청산됐거나 트레이더들이 스스로 노출을 줄여, 강제로 닫힐 포지션이 적어졌다.", en: "Positions have been liquidated or traders have cut their exposure, so fewer positions are left to be closed by force." }, unless: { ko: "가격이 내리는 동안 레버리지가 다시 늘 때.", en: "When leverage builds again while the price is falling." } },
  { id: "binance-down-coin", when: { box: "binance", choice: "down" }, to: "coin", sign: "note", via: ["binance", "liq", "coin"],
    note: { ko: "강제 매도 압력 완화", en: "forced selling eases" },
    why: { ko: "억지로 팔아야 하는 압력이 풀린다. 그러나 그것이 하락 추세의 끝을 뜻하지는 않는다. 이제 방향은 현물 수요가 정한다.", en: "The pressure to sell by force eases. That does not mean the downtrend is over; from here spot demand decides the direction." }, unless: { ko: "현물 매도가 이어질 때. 레버리지가 없어도 가격은 내릴 수 있다.", en: "When spot selling continues. The price can fall without any leverage." } },
  // ── 현물 수요 ──
  { id: "spot-stronger-coin", when: { box: "spot", choice: "stronger" }, to: "coin", sign: "up", via: ["spot", "coin"],
    why: { ko: "빌리지 않고 사는 매수자가 가격을 받친다. 이렇게 오른 가격은 청산으로 무너지지 않는다.", en: "Buyers without leverage carry the price, and a rise built this way is not undone by liquidations." }, unless: { ko: "같은 때 더 큰 매도 물량이 나올 때.", en: "When larger selling arrives at the same time." } },
  { id: "spot-weaker-coin", when: { box: "spot", choice: "weaker" }, to: "coin", sign: "down", via: ["spot", "coin"],
    why: { ko: "사려는 힘이 줄면 작은 매도에도 가격이 밀린다.", en: "When buying fades, even small selling pushes the price down." }, unless: { ko: "매도도 함께 말랐을 때. 거래가 한산한 채 가격이 머문다.", en: "When selling has dried up too. The price then drifts on thin trading." } },
  // ── 계기: 달러 모멘텀 ──
  { id: "dxy-over-yields", when: { box: "dxy", choice: "over" }, to: "yields", sign: "note", via: ["dxy", "yields"],
    note: { ko: "과열, 반전은 미확인", en: "stretched, no turn yet" },
    why: { ko: "달러가 빨리 올랐다는 읽기일 뿐, 꺾인다는 신호로는 약하다. 과거에 과매수가 된 뒤 반년이 지나 내려 있던 때는 절반 정도였다.", en: "It says the dollar has risen fast; as a sign of a turn it is weak. After past overbought readings the dollar was lower half a year later only about half the time." }, unless: { ko: "지수가 오래된 저항선에서 막히고 RSI 가 70 아래로 내려올 때. 그때는 반전 쪽이 힘을 얻는다.", en: "When the index stalls at a long-standing resistance line and RSI drops back under 70. Then the case for a turn gets stronger." } },
  { id: "dxy-under-yields", when: { box: "dxy", choice: "under" }, to: "yields", sign: "note", via: ["dxy", "yields"],
    note: { ko: "많이 내림, 반등은 미확인", en: "beaten down, no turn yet" },
    why: { ko: "달러가 빨리 내렸다는 읽기다. 과거 23번 가운데 26주 뒤 올라 있던 때는 9번뿐이라, 하락이 이어진 쪽이 더 많았다.", en: "It says the dollar has fallen fast. In 23 past cases it was higher 26 weeks later in only 9, so the fall went on more often than not." }, unless: { ko: "저점을 더 낮추지 않고 RSI 가 30 위로 돌아올 때.", en: "When it stops making lower lows and RSI climbs back above 30." } },
  // ── 계기: RSI ──
  { id: "rsi-above-coin", when: { box: "rsi", choice: "above" }, to: "coin", sign: "note", via: ["rsi", "coin"],
    note: { ko: "상승이 모멘텀으로 확인", en: "momentum confirms a rise" },
    why: { ko: "평균 상승폭이 평균 하락폭보다 크다. 매수세가 우세하다는 읽기다.", en: "Average gains are larger than average losses: buyers lead." }, unless: { ko: "70 을 넘어 과매수 구간에 들어섰을 때는 상승이 지나쳤을 수 있다.", en: "Above 70, in the overbought band, the rise may be overdone." } },
  { id: "rsi-below-coin", when: { box: "rsi", choice: "below" }, to: "coin", sign: "note", via: ["rsi", "coin"],
    note: { ko: "반등은 아직 미확인", en: "a rebound is not confirmed" },
    why: { ko: "가격이 반등해도 RSI 가 약하면, 그 반등은 새 상승 추세의 시작이라기보다 급락 뒤의 반작용으로 읽는다.", en: "If the price bounces while RSI stays weak, the bounce reads as a reaction after the fall, not the start of a new uptrend." }, unless: { ko: "가격 저점은 낮아지는데 RSI 저점이 높아지는 상승 다이버전스가 나올 때.", en: "When a bullish divergence appears: lower lows in price with higher lows in RSI." } },
];

// 시나리오 — Jayverse 지도의 시나리오 탭처럼 (요구 사항 3). 열면 체크가 들어가고 Effect 가 눌린다.
export type UvStep = { path: UvId[]; title: Txt; what: Txt };
export type UvScenario = { id: string; tabLabel: string; title: Txt; summary: Txt; picks: UvPicked; steps: UvStep[]; basedOn?: { text: Txt; url: string } };

export const SCENARIOS: UvScenario[] = [
  {
    id: "s1", tabLabel: "S1",
    title: { ko: "연준이 금리를 올린다", en: "The Fed raises rates" },
    summary: { ko: "금리 인상 하나가 통로 둘을 거쳐 주식과 코인에 닿는 길.", en: "How one rate hike reaches stocks and coins through two channels." },
    picks: { fed: "higher" },
    steps: [
      { path: ["fed"], title: { ko: "연준이 기준금리를 올린다", en: "The Fed raises its policy rate" }, what: { ko: "물가를 누르려고 돈을 빌리는 값을 올린다.", en: "It raises the price of borrowing to push inflation down." } },
      { path: ["fed", "yields"], title: { ko: "국채 금리와 달러가 오른다", en: "Treasury yields and the dollar rise" }, what: { ko: "국채 금리가 따라 오르고, 금리가 높은 달러로 돈이 모인다.", en: "Treasury yields follow, and money gathers in the higher-yielding dollar." } },
      { path: ["fed", "liquidity"], title: { ko: "돈을 빌리기 어려워진다", en: "Borrowing gets harder" }, what: { ko: "빌리는 값이 올라 시중의 유동성이 줄어든다.", en: "Borrowing costs more, so liquidity in the market shrinks." } },
      { path: ["yields", "stock", "liquidity"], title: { ko: "주식이 내린다", en: "Stocks fall" }, what: { ko: "미래 이익을 더 크게 할인하고, 살 돈도 줄어든다.", en: "Future profits are discounted more, and there is less money to buy with." } },
      { path: ["liquidity", "coin"], title: { ko: "코인이 위험 자산과 함께 내린다", en: "Coins fall with other risky assets" }, what: { ko: "유동성이 줄면 가장 위험한 자산에서 돈이 먼저 빠진다.", en: "When liquidity shrinks, money leaves the riskiest assets first." } },
    ],
  },
  {
    id: "s2", tabLabel: "S2",
    title: { ko: "레버리지가 씻겨 나간다", en: "Leverage is flushed out" },
    summary: { ko: "급락 뒤에 레버리지가 줄었을 때 무엇이 달라지고 무엇이 그대로인지. 2026년 12월 이더리움을 다룬 온체인 분석의 논지를 다시 쓴 것이다.", en: "What changes and what does not when leverage falls after a sharp drop. This retells the argument of an on-chain analysis of Ethereum from December 2026." },
    // 출처 확인: CryptoQuant QuickTake 검색으로 원문을 찾았다 (2026-12-15). 레버리지 비율 0.90 → 0.73 은 그 글의 수치다.
    basedOn: {
      text: { ko: "CryptoQuant QuickTake, PelinayPA, \"What Does Ethereum's Leverage Flush Signal?\" (2026-12-14)", en: "CryptoQuant QuickTake, PelinayPA, \"What Does Ethereum's Leverage Flush Signal?\" (2026-12-14)" },
      url: "https://cryptoquant.com/insights/quicktake/6b200e6c0a7fe14746f14461-What-Does-Ethereums-Leverage-Flush-Signal",
    },
    picks: { binance: "down", rsi: "below" },
    steps: [
      { path: ["coin"], title: { ko: "가격이 급락한다", en: "The price falls sharply" }, what: { ko: "이더리움이 10월부터 급락했고, 그 하락이 파생상품 시장의 포지션을 바꿔 놓았다.", en: "Ethereum fell sharply from October, and the fall changed how positions sit in the derivatives market." } },
      { path: ["binance", "liq"], title: { ko: "레버리지 비율이 떨어진다", en: "The leverage ratio drops" }, what: { ko: "바이낸스의 레버리지 비율이 11월에 0.90 으로, 이어서 0.73 으로 떨어졌다. 레버리지 포지션의 상당수가 청산됐거나, 트레이더들이 위험을 줄이려고 노출을 줄였다는 뜻이다.", en: "Binance's leverage ratio fell to 0.90 in November and then to 0.73. Many leveraged positions were liquidated, or traders cut their exposure to manage risk." } },
      { path: ["liq"], title: { ko: "펀딩비가 중립에 가깝다", en: "Funding sits near neutral" }, what: { ko: "선물 시장에서 롱에도 숏에도 쏠림이 없다. 가격을 끌어내릴 과도한 롱도, 급한 숏 스퀴즈를 부를 숏도 쌓여 있지 않다.", en: "Neither longs nor shorts are crowded: no excess of longs to drag the price down, and no pile of shorts to set off a squeeze." } },
      { path: ["liq", "coin"], title: { ko: "강제 매도 압력이 풀린다", en: "Forced-selling pressure eases" }, what: { ko: "레버리지에서 오는 추가 하락 압력이 크게 줄었다.", en: "The extra downward pressure that comes from leverage has faded." } },
      { path: ["spot", "coin"], title: { ko: "이제 현물 수요가 방향을 정한다", en: "Spot demand now decides the direction" }, what: { ko: "가격은 선물 거래보다 현물 매수자와 매도자의 움직임에 더 좌우된다.", en: "The price depends more on spot buyers and sellers than on futures trading." } },
      { path: ["rsi", "coin"], title: { ko: "모멘텀은 아직 약하다", en: "Momentum is still weak" }, what: { ko: "가격은 반등했지만 RSI 는 추세 전환을 확인해 주지 않는다. 억지로 팔아야 하는 압력이 풀린 것과 사려는 힘이 강해진 것은 별개의 문제다.", en: "The price bounced, but RSI does not confirm a change of trend. Less pressure to sell by force and stronger buying are two separate things." } },
    ],
  },
  {
    id: "s3", tabLabel: "S3",
    title: { ko: "인하가 오는 동안 레버리지가 쌓인다", en: "Cuts arrive while leverage builds" },
    summary: { ko: "오르는 이유와 취약해지는 이유가 함께 오는 경우.", en: "When the reason to rise and the reason to be fragile arrive together." },
    picks: { fed: "lower", binance: "up" },
    steps: [
      { path: ["fed", "liquidity"], title: { ko: "연준이 금리를 내린다", en: "The Fed cuts its rate" }, what: { ko: "빌리는 값이 내려 유동성이 늘어난다.", en: "Borrowing costs less and liquidity grows." } },
      { path: ["liquidity", "coin"], title: { ko: "코인이 오른다", en: "Coins rise" }, what: { ko: "늘어난 돈이 위험 자산으로 흘러든다.", en: "The extra money flows into risky assets." } },
      { path: ["binance", "liq"], title: { ko: "트레이더들이 레버리지를 늘린다", en: "Traders add leverage" }, what: { ko: "오르는 장에서 빌려서 잡는 포지션이 쌓이고, 청산 위험도 함께 커진다.", en: "Borrowed positions pile up in the rising market, and the risk of liquidations grows with them." } },
      { path: ["liq", "coin"], title: { ko: "상승이 취약해진다", en: "The rise becomes fragile" }, what: { ko: "급락 한 번이 청산의 연쇄를 부를 수 있다. 방향은 여전히 위지만 움직임의 폭이 커졌다.", en: "One sharp drop can set off a chain of liquidations. The direction is still up, but the moves have become larger." } },
    ],
  },
  {
    id: "s4", tabLabel: "S4",
    title: { ko: "달러가 곧 꺾인다는 주장", en: "The claim that the dollar is about to turn" },
    summary: { ko: "Tavi Costa 는 달러가 극단적인 과매수이고 크게 꺾이기 직전이라고 본다. 그 차트를 1971년 이후의 데이터에 대어 보면, 과매수는 맞지만 그것만으로 반전을 말하기는 어렵다.", en: "Tavi Costa argues that the dollar is extremely overbought and close to a major reversal. Set against data since 1971, the overbought part holds, but on its own it says little about a turn." },
    // 근거는 X 게시물의 차트(2026-12-10 기준)뿐이다. 게시물이 가리키는 글은 유료이고, 공개된 부분에는 달러 이야기가 없다.
    basedOn: {
      text: { ko: "Tavi Costa(Azuria Capital)의 X 게시물 차트, 2026-12-10 기준. 링크는 그 게시물이 가리키는 유료 글", en: "a chart posted on X by Tavi Costa (Azuria Capital), as of 2026-12-10; the link is the paid article his post points to" },
      url: "https://tavicosta.substack.com/p/a-self-inflicted-recession",
    },
    picks: { dxy: "over" },
    steps: [
      { path: ["dxy"], title: { ko: "달러가 과매수에 들어섰다", en: "The dollar is overbought" }, what: { ko: "DXY 가 105.69 까지 오르고 주봉 RSI 가 76 을 넘었다. 2022년과 2025년 고점을 이은 하락 추세선에도 다시 닿았다.", en: "DXY climbed to 105.69 and its weekly RSI passed 76. It also touched the falling line drawn through its 2022 and 2025 peaks again." } },
      { path: ["dxy", "yields"], title: { ko: "과매수는 반전 신호로 약하다", en: "Overbought is a weak sign of a turn" }, what: { ko: "1971년 이후 RSI 가 70 을 새로 넘은 21번 가운데 26주 뒤 내려 있던 때는 10번이다. 2022년에도 RSI 가 정점을 찍은 뒤 달러는 다섯 달 동안 8% 더 올랐다.", en: "Of 21 times since 1971 that RSI newly crossed 70, the dollar was lower 26 weeks later in 10. In 2022 the dollar rose another 8% over the five months after RSI peaked." } },
      { path: ["yields", "stock"], title: { ko: "달러가 내리면 주식은 조금 편해진다", en: "A falling dollar helps stocks a little" }, what: { ko: "최근 3년 동안 S&P 500 의 주간 수익률은 달러와 약하게만 반대로 움직였다(상관 −0.13).", en: "Over the past three years the S&P 500's weekly returns moved only weakly against the dollar (correlation −0.13)." } },
      { path: ["coin"], title: { ko: "코인은 거의 따라가지 않았다", en: "Coins barely followed" }, what: { ko: "같은 기간 비트코인과 달러의 주간 상관은 −0.06 으로, 거의 관계가 없었다. 달러가 꺾인다고 코인이 오른다고 볼 근거는 약하다.", en: "Over the same period Bitcoin's weekly correlation with the dollar was −0.06, close to none. A weaker dollar is thin evidence for higher coin prices." } },
      { path: ["dxy"], title: { ko: "추세선이 가른다", en: "The trendline decides" }, what: { ko: "추세선은 2026-12-15 에 106.3쯤이다. 주봉이 그 위에서 마감하면 이 주장의 근거가 깨지고, 거기서 막혀 RSI 가 70 아래로 내려오면 힘을 얻는다.", en: "On 2026-12-15 the line sits near 106.3. A weekly close above it breaks the argument; a stall there, with RSI back under 70, supports it." } },
    ],
  },
];
