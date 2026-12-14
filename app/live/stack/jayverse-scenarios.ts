import type { Txt } from "./std";
import type { JvId } from "./jayverse";

// Jayverse Ecosystem 의 시나리오 탭 (jay, 2026-12-10, alice docs/tasks/plan-rabbit-ecosystem-scenarios.md).
// 패널 맨 위 탭 `Detail | Case | S1 | S2 | S3 | S4`. 시나리오 탭을 열면 지도에서 그 시나리오가 지나는 칸과 선만 켜지고,
// 패널에는 단계가 순서대로 나온다. 지도 데이터(jayverse.ts)와 따로 둔다 — 시나리오를 더하는 일은 이 파일만 고치면 된다.
//
// **글은 이상적인 생태계를 그린다** (jay, 2026-12-10: "I just want the scenario descriptions that assume the ideal Jayverse
// ecosystem that I will implement later" → "drop the chips"). 그래서 단계에 상태 칩, "today", "needs" 가 없다.
// 오늘 무엇이 돌고 무엇이 없는지는 페이지가 아니라 alice 의 2026-12-10 rabbit history("Ecosystem scenarios S0 · S4")에 있다.
//
// **공개 페이지다.** jayverse.ts 머리말이 금하는 것(운영자 쪽 내용, 클라우드 id, 시크릿 이름, 비용, 키, 오너 전용 경로)은 여기도 넣지 않는다.

export type JvStep = {
  path: JvId[]; // 칸 하나 이상, 순서대로. 이웃한 두 칸 사이의 선이 이 단계의 선이다(칸이 하나면 그 칸만 켜진다)
  actor?: Txt; // 역할이 여럿인 시나리오에서 누가 하는지 — 제목 앞에 붙는다
  title: Txt; // 목록에 보이는 한 줄
  what: Txt; // 단계를 열면 보이는 한두 문장
};

export type JvScenario = {
  id: string; // "s1", "s2", … / 사례는 "verex-mislabel" 처럼
  title: Txt;
  summary: Txt;
  box?: JvId; // 사례일 때만: 속한 칸. S1, S2 … 에는 없다
  boxName?: Txt; // 제목 앞에 붙는 짧은 이름 — 사례는 칸("Verex · The mislabeled wallet"), Flow 는 프로토콜("AP2 · …")
  basedOn?: { text: Txt; url?: string }; // 사례일 때만: 바탕이 된 실제 사건과 출처
  steps: JvStep[];
};

const OWNER: Txt = { ko: "소유자", en: "Owner" };
const RESEARCH: Txt = { ko: "조사 에이전트", en: "Research agent" };

export const SCENARIOS: JvScenario[] = [
  {
    id: "s1",
    title: { ko: "카드 결제에서 Sepolia의 JYVE까지", en: "From a card payment to JYVE on Sepolia" },
    summary: {
      ko: "방문자가 카드로 결제해 Verex에서 jUSD를 받고, 시장에 걸고, 이긴 토큰을 정산받고, 그 jUSD를 JYVE로 바꿔 Sepolia로 브리지해요. 한 번의 여정이 Jayverse 시스템 열 개를 지나가요.",
      en: "A visitor pays by card, gets jUSD in Verex, bets on a market, redeems the winning tokens, swaps the jUSD for JYVE, and bridges the JYVE to Sepolia. One journey crosses ten of Jayverse's systems.",
    },
    steps: [
      { path: ["visitors", "rabbit"], title: { ko: "포털에 들어온다", en: "Arrive at the portal" },
        what: { ko: "방문자가 브라우저 지갑을 갖고 www.jaylabs.xyz에 들어와요.", en: "A visitor opens www.jaylabs.xyz with a browser wallet." } },
      { path: ["rabbit", "verex"], title: { ko: "Verex를 연다", en: "Open Verex" },
        what: { ko: "포털에서 Verex 예측시장을 열어요.", en: "From the portal, the visitor opens the Verex prediction market." } },
      { path: ["verex", "stripe"], title: { ko: "카드로 결제한다", en: "Pay by card" },
        what: { ko: "Stripe Checkout으로 jUSD를 사고, Stripe가 웹훅으로 Verex에 결제를 확인해 줘요.", en: "The visitor buys jUSD through Stripe Checkout, and Stripe confirms the payment to Verex with a webhook." } },
      { path: ["verex", "devnet"], title: { ko: "jUSD를 받는다", en: "Receive jUSD" },
        what: { ko: "Verex가 1 USD = 1 jUSD로 같은 양의 jUSD를 데브넷의 방문자 지갑에 발행해요.", en: "Verex mints the same amount of jUSD to the visitor's wallet on the devnet, 1 USD = 1 jUSD." } },
      { path: ["wallet", "devnet"], title: { ko: "서명 전에 미리 본다", en: "Preview before signing" },
        what: { ko: "Jayverse 지갑이 주문을 풀어 보이고 거래를 시뮬레이션해서, 무엇을 내고 무엇을 받는지 보여 줘요.", en: "The Jayverse Wallet decodes the order and simulates the trade, showing what the visitor pays and gets." } },
      { path: ["verex", "devnet"], title: { ko: "YES를 산다", en: "Buy YES" },
        what: { ko: "Verex가 주문을 맞추고 체인에서 정산하면, YES 토큰이 방문자 지갑에 들어와요.", en: "Verex matches the order and settles it on chain, and the YES tokens land in the visitor's wallet." } },
      { path: ["verex", "sepolia"], title: { ko: "시장이 해소된다", en: "The market resolves" },
        what: { ko: "UMA 낙관적 오라클에 답이 제안되고, 아무도 이의를 걸지 않으면 어댑터가 그 결과를 시장에 적어요.", en: "An answer is proposed to UMA's optimistic oracle; when nobody disputes it, the adapter writes the result into the market." } },
      { path: ["verex", "devnet"], title: { ko: "정산받는다", en: "Redeem" },
        what: { ko: "이긴 YES 토큰 하나가 1 jUSD가 돼요.", en: "Each winning YES token pays 1 jUSD." } },
      { path: ["verex", "exchange"], title: { ko: "JYVE로 바꾼다", en: "Swap for JYVE" },
        what: { ko: "거래소 풀에서 jUSD를 JYVE로 스왑해요. 이 풀은 Verex와 같은 jUSD를 써요.", en: "The visitor swaps the jUSD for JYVE in the Exchange's pool, which uses the same jUSD as Verex." } },
      { path: ["exchange", "bridge", "sepolia"], title: { ko: "Sepolia로 브리지한다", en: "Bridge to Sepolia" },
        what: { ko: "브리지가 데브넷에서 JYVE를 잠그면 릴레이어가 Sepolia에서 같은 양을 발행해요.", en: "The bridge locks the JYVE on the devnet, and a relayer mints the same amount on Sepolia." } },
    ],
  },
  {
    id: "s2",
    title: { ko: "에이전트가 대신 거래한다", en: "An agent trades for you" },
    summary: {
      ko: "소유자가 정산 에이전트에게 지출 한도를 줘요. 에이전트는 정해진 주기로 뉴스를 읽고, Claude에게 확률을 묻고, 그 한도 안에서 Verex에서 거래해요. 멈추면 가진 것을 모두 돌려줘요.",
      en: "The owner gives the settlement agent a spending limit. On a schedule the agent reads the news, asks Claude for a probability, and trades on Verex inside that limit. When stopped, it hands back everything it holds.",
    },
    steps: [
      { path: ["visitors", "rabbit"], title: { ko: "권한을 준다", en: "Grant a mandate" },
        what: { ko: "소유자가 ERC-7715 권한에 서명해요. 정한 시각까지 정한 양의 jUSD만 쓸 수 있어요.", en: "The owner signs an ERC-7715 mandate: the agent may spend up to a set amount of jUSD until a set time." } },
      { path: ["rabbit", "agent"], title: { ko: "주기마다 깨어난다", en: "Wake on schedule" },
        what: { ko: "페이지를 열어 둔 사람이 없어도 스케줄러가 정해진 간격으로 에이전트를 깨워요.", en: "A scheduler wakes the agent at a fixed interval, whether or not anyone has the page open." } },
      { path: ["agent", "llm"], title: { ko: "추정한다", en: "Estimate" },
        what: { ko: "최근 뉴스를 Claude에게 보내 시장의 확률을 받아요.", en: "The agent sends recent news to Claude and gets a probability for the market." } },
      { path: ["agent", "devnet"], title: { ko: "jUSD를 꺼낸다", en: "Draw jUSD" },
        what: { ko: "가격이 추정과 충분히 벌어지면 소유자 계정에서 jUSD를 꺼내요. 권한이 허락한 양을 넘지는 않아요.", en: "When the price is far enough from its estimate, the agent draws jUSD from the owner's account, never more than the mandate allows." } },
      { path: ["agent", "verex"], title: { ko: "주문을 낸다", en: "Place an order" },
        what: { ko: "지정가 주문에 서명해 Verex에 올려요.", en: "The agent signs a limit order and posts it to Verex." } },
      { path: ["verex", "devnet"], title: { ko: "정산한다", en: "Settle" },
        what: { ko: "Verex가 주문을 맞추고 체결을 체인에서 정산해요.", en: "Verex matches the order and settles the fill on chain." } },
      { path: ["agent", "devnet"], title: { ko: "멈추고 돌려준다", en: "Stop and return" },
        what: { ko: "소유자가 멈추면 에이전트가 토큰과 쓰지 않은 jUSD를 돌려보내고, 권한은 거둬져요.", en: "When the owner stops the agent, it sends back its tokens and unused jUSD, and the mandate is revoked." } },
    ],
  },
  {
    id: "s3",
    title: { ko: "에이전트가 x402로 데이터 값을 낸다", en: "An agent pays for data with x402" },
    summary: {
      ko: "에이전트가 x402 상점에서 JYVE/jUSD 가격 견적을 0.01 jUSD에 사요. 서명으로 내니 가스가 필요 없고, 우리 facilitator가 결제를 확인하고 정산해요.",
      en: "The agent buys a JYVE/jUSD price quote from the x402 shop for 0.01 jUSD. It pays with a signature, so it needs no gas, and our facilitator verifies and settles the payment.",
    },
    steps: [
      { path: ["agent", "shop"], title: { ko: "묻고 402를 받는다", en: "Ask, get a 402" },
        what: { ko: "상점이 가격과 조건을 담아 402 Payment Required로 답해요.", en: "The shop answers 402 Payment Required with its price and terms." } },
      { path: ["agent", "shop"], title: { ko: "서명으로 낸다", en: "Pay with a signature" },
        what: { ko: "0.01 jUSD짜리 EIP-3009 송금에 서명해 요청과 함께 보내요.", en: "The agent signs an EIP-3009 transfer for 0.01 jUSD and sends it with the request." } },
      { path: ["shop", "facilitator"], title: { ko: "확인한다", en: "Verify" },
        what: { ko: "facilitator가 서명이 조건과 맞는지 봐요.", en: "The facilitator checks the signature against the terms." } },
      { path: ["shop", "exchange"], title: { ko: "가격을 읽는다", en: "Read the price" },
        what: { ko: "상점이 JYVE/jUSD 풀의 가격과 준비금을 읽어요. 그게 상점이 파는 물건이에요.", en: "The shop reads the JYVE/jUSD pool's price and reserves, which is what it sells." } },
      { path: ["facilitator", "devnet"], title: { ko: "정산한다", en: "Settle" },
        what: { ko: "facilitator가 체인에서 jUSD를 에이전트에서 상점으로 옮기고 가스를 내요. 같은 결제를 다시 내면 거절돼요.", en: "The facilitator moves the jUSD from the agent to the shop on chain and pays the gas; a replayed payment is refused." } },
    ],
  },
  {
    id: "s4",
    title: { ko: "에이전트 팀이 포지션 하나를 함께 굴린다", en: "A team of agents works one position" },
    summary: {
      ko: "역할이 다른 에이전트 다섯(조사, 매수, 위험 감시, 매도, 보고)이 소유자의 계정 하나로 포지션 하나를 굴려요. 저마다 역할에 맞게 제한된 키를 갖고, 소유자는 다른 에이전트를 멈추지 않고 키 하나만 거둘 수 있어요.",
      en: "Five agents (research, buyer, risk guard, seller and reporter) work one position on an account the owner owns. Each holds its own key, limited to its role, and the owner can take any one key back without stopping the others.",
    },
    // 지도에서는 에이전트 단계가 모두 같은 칸 "정산 에이전트"를 켠다 — 어느 역할인지는 actor 로 패널에 적는다.
    steps: [
      { path: ["visitors", "rabbit", "devnet"], actor: OWNER, title: { ko: "키를 나눠 준다", en: "Hand out the keys" },
        what: { ko: "에이전트마다 스마트 계정 하나에 대한 자기 키를 받고, 키는 역할에 맞게 제한돼요. 매수 쪽은 지출 상한, 매도 쪽은 팔기만, 보고 쪽은 지출 없음이에요.", en: "Each agent gets its own key to one smart account, limited to its role: a spending cap for the buyer, sell-only for the seller, no spending for the reporter." } },
      { path: ["agent", "shop", "facilitator", "devnet"], actor: RESEARCH, title: { ko: "견적을 산다", en: "Buy a quote" },
        what: { ko: "서명한 결제로 x402 상점에서 가격 견적을 사요.", en: "It buys a price quote from the x402 shop with a signed payment." } },
      { path: ["agent", "llm"], actor: RESEARCH, title: { ko: "추정한다", en: "Estimate" },
        what: { ko: "뉴스와 견적을 놓고 Claude에게 확률을 물어요.", en: "It asks Claude for a probability from the news and the quote." } },
      { path: ["agent", "verex"], actor: { ko: "매수 에이전트", en: "Buyer agent" }, title: { ko: "기준값 아래에서 산다", en: "Buy under the threshold" },
        what: { ko: "YES가 기준값보다 싸면 Verex에 지정가 주문을 내요.", en: "When YES costs less than its threshold, it places a limit order on Verex." } },
      { path: ["verex", "devnet"], actor: { ko: "Verex", en: "Verex" }, title: { ko: "소유자에게 정산한다", en: "Settle to the owner" },
        what: { ko: "체결분이 에이전트가 아니라 소유자 계정으로 들어가요.", en: "Verex settles the fill into the owner's account, not the agent's." } },
      { path: ["agent", "verex"], actor: { ko: "위험 감시", en: "Risk guard" }, title: { ko: "한도에서 멈춘다", en: "Pause at the limit" },
        what: { ko: "가격과 포지션을 지켜보다가 손실 한도에 닿으면 매수 에이전트를 멈춰요.", en: "It watches the price and the position, and pauses the buyer when the loss limit is reached." } },
      { path: ["agent", "verex", "sepolia"], actor: { ko: "매도 에이전트", en: "Seller agent" }, title: { ko: "팔거나 정산받는다", en: "Sell or redeem" },
        what: { ko: "가격이 회복되면 팔고, UMA 오라클이 시장을 해소하면 정산받아요.", en: "It sells when the price recovers, or redeems after the UMA oracle resolves the market." } },
      { path: ["agent", "rabbit", "discord"], actor: { ko: "보고 에이전트", en: "Reporter agent" }, title: { ko: "보고한다", en: "Report" },
        what: { ko: "그날의 저널을 Discord에 올려요.", en: "It posts the day's journal to Discord." } },
      { path: ["visitors", "rabbit", "devnet"], actor: OWNER, title: { ko: "키 하나를 거둔다", en: "Take one key back" },
        what: { ko: "에이전트 하나의 키를 빼면 그 에이전트만 바로 멈추고 나머지는 계속 움직여요.", en: "The owner removes one agent's key; that agent stops at once and the others carry on." } },
    ],
  },
];

// 사례(Case 탭) — 칸 하나에 속한 시나리오. 그 칸을 골랐을 때만 Case 탭이 열린다 (jay, 2026-12-10: "Just Case, not C1 C2").
export const CASES: JvScenario[] = [
  {
    id: "verex-mislabel",
    box: "verex",
    boxName: { ko: "Verex", en: "Verex" },
    title: { ko: "잘못 붙은 지갑 이름표", en: "The mislabeled wallet" },
    summary: {
      ko: "서울경제TV 보도에 따르면, 잘못 붙은 지갑 이름표 하나가 예측시장을 4센트에서 53센트로 올렸다가 다시 떨어뜨렸고, 해소는 UMA 토큰 보유자들의 투표로 끝났어요. 이 사례는 그 이야기를, 이런 상황에 대비해 만든 Verex에서 재연해요.",
      en: "As reported by 서울경제TV, a wrong wallet label once sent a prediction market from 4 cents to 53 cents and back, and its resolution ended in a vote by UMA token holders. This case replays the story on a Verex built to handle it.",
    },
    // 숫자(4 · 53 · 3센트)는 jay 가 영상을 요약한 글에서 왔고 두 번째 출처로 확인하지 않았다 — 그래서 "보도에 따르면".
    basedOn: { text: { ko: "서울경제TV 보도, 2026-12-10", en: "As reported by 서울경제TV, 2026-12-10" }, url: "https://www.youtube.com/watch?v=Jso0YHY_qww" },
    steps: [
      { path: ["verex"], title: { ko: "시장이 열린다", en: "A market opens" },
        what: { ko: "Verex가 온체인 사건에 대한 예/아니오 질문을 올려요. 규칙에는 기준이 되는 출처와, 그 출처가 틀렸을 때 어떻게 되는지가 적혀 있어요. YES는 4센트예요.", en: "Verex lists a yes-or-no question about an on-chain event. Its rules name the source that counts and say what happens if that source is wrong. YES trades at 4 cents." } },
      { path: ["agent", "verex"], title: { ko: "잘못 붙은 이름표", en: "A wrong label" },
        what: { ko: "분석 회사가 어떤 지갑에 유명한 지갑이라는 이름표를 붙이자 YES가 53센트까지 올라요. 뉴스로 거래하는 에이전트는 사기 전에 그 출처가 얼마나 믿을 만한지부터 확인해요.", en: "An analytics firm labels a wallet as the famous one, and YES climbs to 53 cents. An agent that trades on news checks how reliable the source is before it buys." } },
      { path: ["verex"], title: { ko: "이름표가 철회된다", en: "The label is withdrawn" },
        what: { ko: "회사가 이름표를 거두고 YES는 3센트로 떨어져요.", en: "The firm takes the label back, and YES falls to 3 cents." } },
      { path: ["verex", "sepolia"], title: { ko: "제안과 이의", en: "Proposed and disputed" },
        what: { ko: "누군가 그래도 UMA 오라클에 \"Yes\"를 제안하고, 다른 사람이 이의를 제기해요. Verex는 이의가 정리될 때까지 시장을 얼려요.", en: "Someone still proposes \"Yes\" to UMA's oracle, and someone else disputes it. Verex freezes the market until the dispute is settled." } },
      { path: ["sepolia"], title: { ko: "UMA 보유자들이 투표한다", en: "UMA holders vote" },
        what: { ko: "이의는 UMA 토큰 보유자들의 투표로 넘어가고, 그 시장이 보이는 Verex의 모든 화면에 이의 중이라고 표시돼요.", en: "The dispute goes to a vote by UMA token holders, and every Verex page that shows the market marks it as under dispute." } },
      { path: ["verex", "devnet"], title: { ko: "해소하고 지급한다", en: "Resolve and pay" },
        what: { ko: "Verex가 투표 결과를 시장에 적고 체인에서 지급해요. 답할 수 없는 질문으로 판명되면 양쪽이 반씩 받아요.", en: "Verex writes the vote's answer into the market and pays out on chain; if the question proves unanswerable, both sides get half." } },
    ],
  },
];

// Duet 탭 (jay, 2026-12-11: "add more scenario where something is done from slack to developing or trading or something
// through Claude Duet" → "not T but Duet"). Slack 에서 시작해 Claude Duet 을 거치는 흐름 셋 — 개발, 거래, 결제.
// Duet 의 몫은 공개 보도에 맞춘다: 연결된 앱을 살피고, 아침 브리핑을 보내고, 움직이기 전에 묻는다. 증권 매매는 하지 않는다고
// 알려져서 거래 시나리오에서 Duet 은 규칙 초안만 만들고, 사는 것은 Jayverse 의 정산 에이전트다.
const DUET_SOURCE = {
  text: { ko: "Duet의 역할은 2026년 10월 공개 때 알려진 내용 기준", en: "Duet's part as described at its October 2026 launch" },
  url: "https://claude.com/duet",
};

export const DUET: JvScenario[] = [
  {
    id: "duet-dev",
    title: { ko: "Slack 버그 제보가 배포된 수정이 된다", en: "A Slack bug report becomes a deployed fix" },
    summary: {
      ko: "누군가 Slack에 버그를 알려요. Claude Duet이 그걸 알아채 작업 초안을 만들고 소유자에게 물어요. 승인되면 Claude Code 세션이 풀 리퀘스트로 고치고, 소유자가 머지해 배포하면, Duet이 원래 스레드에 결과를 알려요.",
      en: "Someone reports a bug in Slack. Claude Duet notices it, drafts a task and asks the owner. Once approved, a Claude Code session fixes it in a pull request, the owner merges and deploys, and Duet closes the loop in the thread.",
    },
    basedOn: DUET_SOURCE,
    steps: [
      { path: ["slack"], title: { ko: "Slack에 제보가 올라온다", en: "A report lands in Slack" },
        what: { ko: "팀원이 채널에 Chains 페이지의 최신 블록이 멈춰 보인다고 적어요.", en: "A teammate writes in a channel that the Chains page shows a stale head block." } },
      { path: ["slack", "duet"], title: { ko: "Duet이 알아챈다", en: "Duet notices" },
        what: { ko: "채널에 연결된 Duet이 다음 점검 때 제보를 읽고, 작업 초안과 함께 소유자의 브리핑에 넣어요.", en: "Duet, connected to the channel, reads the report on its next check and puts it in the owner's brief with a drafted task." } },
      { path: ["slack", "duet"], actor: OWNER, title: { ko: "승인한다", en: "Approve" },
        what: { ko: "Duet은 움직이기 전에 물어요. 소유자가 Slack에서 좋다고 답해요.", en: "Duet asks before it acts; the owner says yes in Slack." } },
      { path: ["duet", "github"], title: { ko: "이슈가 된다", en: "Filed as an issue" },
        what: { ko: "승인된 작업이 rabbit 저장소의 GitHub 이슈로 올라가요.", en: "The approved task becomes a GitHub issue on the rabbit repository." } },
      { path: ["github", "claudecode", "llm"], title: { ko: "Claude Code가 고친다", en: "Claude Code makes the change" },
        what: { ko: "Claude Code 세션이 저장소를 받아 페이지를 고치고, 타입 검사를 돌리고, 풀 리퀘스트를 열어요.", en: "A Claude Code session clones the repository, fixes the page, runs the typecheck and opens a pull request." } },
      { path: ["github"], actor: OWNER, title: { ko: "리뷰하고 머지한다", en: "Review and merge" },
        what: { ko: "소유자가 변경을 읽고 rebase 머지해요.", en: "The owner reads the diff and rebase-merges it." } },
      { path: ["github", "cloud", "rabbit"], title: { ko: "배포된다", en: "Deploy" },
        what: { ko: "머지된 커밋이 Cloud Run에 배포되고, 포털이 고친 페이지를 내보내요.", en: "The merged commit is deployed to Cloud Run, and the portal serves the fixed page." } },
      { path: ["github", "duet", "slack"], title: { ko: "스레드에 알린다", en: "Report back" },
        what: { ko: "Duet이 머지된 풀 리퀘스트를 보고 원래 스레드에 한 줄 요약을 올려요.", en: "Duet sees the merged pull request and posts a one-line summary in the original thread." } },
    ],
  },
  {
    id: "duet-trade",
    title: { ko: "Slack 소식이 한도 안의 거래가 된다", en: "A Slack tip becomes a guarded trade" },
    summary: {
      ko: "열린 Verex 시장에 영향을 주는 소식이 Slack에 올라와요. Duet이 기준값 규칙 초안을 만들어 소유자에게 묻고, Duet 자신은 거래하지 않아요. 승인된 규칙은 정산 에이전트에게 가고, 에이전트가 권한 한도 안에서 사며, 체결은 다음 브리핑에 나와요.",
      en: "News that bears on an open Verex market appears in Slack. Duet drafts a threshold rule and asks the owner; Duet itself never trades. The approved rule goes to the settlement agent, which buys inside its mandate, and the fills show up in the next brief.",
    },
    basedOn: DUET_SOURCE,
    steps: [
      { path: ["slack"], title: { ko: "Slack에 소식이 올라온다", en: "News in Slack" },
        what: { ko: "누군가 열린 Verex 시장과 관련된 기사를 채널에 공유해요.", en: "Someone shares an article in a channel that bears on an open Verex market." } },
      { path: ["slack", "duet"], title: { ko: "Duet이 이어 본다", en: "Duet connects it" },
        what: { ko: "Duet이 그 메시지를 알아채고, 어느 시장과 이어지는지 브리핑에 적어요.", en: "Duet notices the message and notes in the brief which market it bears on." } },
      { path: ["duet"], title: { ko: "규칙 초안을 만든다", en: "Draft a rule" },
        what: { ko: "정산 에이전트용 기준값 규칙 초안을 만들어요. 예: YES가 0.50 아래면 한 번에 5 jUSD, 많아야 두 번. Duet 자신은 거래하지 않아요.", en: "It drafts a threshold rule for the settlement agent, for example: buy YES below 0.50, 5 jUSD a time, at most twice. Duet itself never trades." } },
      { path: ["slack", "duet"], actor: OWNER, title: { ko: "승인한다", en: "Approve" },
        what: { ko: "소유자가 Slack에서 좋다고 하기 전에는 아무 일도 일어나지 않아요.", en: "Nothing happens until the owner says yes in Slack." } },
      { path: ["duet", "rabbit", "agent"], title: { ko: "규칙이 에이전트에게 간다", en: "The rule reaches the agent" },
        what: { ko: "승인된 규칙이 포털의 규칙 API를 거쳐 정산 에이전트에 걸려요.", en: "The approved rule goes through the portal's rules API to the settlement agent." } },
      { path: ["agent", "verex"], title: { ko: "기준값 아래에서 산다", en: "Buy under the threshold" },
        what: { ko: "에이전트가 틱마다 매도 호가를 보고, 기준값 아래면 권한 한도 안에서 Verex에 지정가 주문을 내요.", en: "On each tick the agent checks the ask and, below the threshold, places a limit order on Verex inside its mandate." } },
      { path: ["verex", "devnet"], title: { ko: "정산한다", en: "Settle" },
        what: { ko: "Verex가 주문을 맞추고 체결을 체인에서 정산해요.", en: "Verex matches the order and settles the fill on chain." } },
      { path: ["agent", "rabbit", "duet", "slack"], title: { ko: "브리핑에 나온다", en: "In the next brief" },
        what: { ko: "다음 날 아침 Duet의 브리핑에 체결과 열린 포지션이 나와요.", en: "Next morning, Duet's brief lists the fills and the open position." } },
    ],
  },
  {
    id: "duet-pay",
    title: { ko: "실패한 카드 충전이 해결된다", en: "A failed card top-up gets sorted out" },
    summary: {
      ko: "방문자의 카드 충전이 실패하고, 방문자가 Slack에서 물어요. Duet이 실패한 결제와 질문을 이어 답장 초안을 만들고 소유자의 승인을 기다려요. 다시 결제하면 통과하고 Verex가 jUSD를 발행해요.",
      en: "A visitor's card top-up fails and they ask about it in Slack. Duet links the failed payment to the question, drafts a reply and waits for the owner's yes. The retry goes through, and Verex mints the jUSD.",
    },
    basedOn: DUET_SOURCE,
    steps: [
      { path: ["stripe"], title: { ko: "충전이 실패한다", en: "A top-up fails" },
        what: { ko: "방문자가 jUSD를 사려고 카드로 결제했는데 Stripe에서 거절돼요.", en: "A visitor's card payment for jUSD is declined at Stripe." } },
      { path: ["slack"], title: { ko: "Slack에서 묻는다", en: "A question in Slack" },
        what: { ko: "방문자가 커뮤니티 Slack에 충전이 안 된다고 적어요.", en: "The visitor writes in the community Slack that the top-up didn't work." } },
      { path: ["stripe", "duet", "slack"], title: { ko: "Duet이 둘을 잇는다", en: "Duet links the two" },
        what: { ko: "다음 점검 때 Duet이 Stripe의 실패한 결제와 Slack의 질문을 이어서 소유자의 브리핑에 넣어요.", en: "On its next check Duet matches the failed payment in Stripe to the question in Slack and puts both in the owner's brief." } },
      { path: ["duet", "slack"], title: { ko: "답장 초안", en: "A drafted reply" },
        what: { ko: "실패 이유와 다시 결제하는 방법을 담은 답장 초안을 만들고, 보내기 전에 소유자에게 물어요.", en: "Duet drafts a reply with the reason and how to retry, and asks the owner before sending it." } },
      { path: ["slack"], actor: OWNER, title: { ko: "승인한다", en: "Approve" },
        what: { ko: "소유자가 좋다고 하면 Duet이 스레드에 답장을 올려요.", en: "The owner says yes, and Duet posts the reply in the thread." } },
      { path: ["stripe", "verex"], title: { ko: "다시 결제한다", en: "Pay again" },
        what: { ko: "방문자가 다시 결제하고, Stripe가 웹훅으로 Verex에 결제를 확인해 줘요.", en: "The visitor retries, and Stripe confirms the payment to Verex with a webhook." } },
      { path: ["verex", "devnet"], title: { ko: "jUSD가 들어온다", en: "jUSD arrives" },
        what: { ko: "Verex가 1 USD = 1 jUSD로 데브넷의 방문자 지갑에 jUSD를 발행해요.", en: "Verex mints the jUSD to the visitor's wallet on the devnet, 1 USD = 1 jUSD." } },
    ],
  },
];

// Flow 탭 (jay, 2026-12-11: "add a flow tab that explain from user to agent to buy something through MPP, AP2, or related
// protocol", "It should be next to Duet"). 사용자 → 에이전트 → 구매를 프로토콜 하나에 흐름 하나씩 — AP2, MPP, ACP. x402 는 S3.
// 단계는 각 프로토콜의 공개 스펙을 따르고(2026-12-11 읽음), 어느 칸이 어느 역할인지만 Jayverse 의 설계다.
// - AP2 v0.2(2026-04-28): mandate 는 Checkout Mandate 와 Payment Mandate(열린 · 닫힌 단계). 상점이 체크아웃 JWT 에 먼저 서명하고,
//   사용자(또는 사람이 없는 흐름에서는 에이전트)가 그 해시에 묶인 닫힌 mandate 에 서명한다. 역할: 쇼핑 에이전트 · 자격 증명 제공자 ·
//   상점 · 상점 결제 처리사 · 믿을 수 있는 화면(Trusted Surface). https://ap2-protocol.org/ap2/flows/
// - MPP(2026-03-18, Stripe + Tempo): 402 + `WWW-Authenticate: Payment` → `Authorization: Payment` → 200 + `Payment-Receipt`.
//   Stripe 카드 수단은 Shared Payment Token(최소 0.50 USD), 스테이블코인은 Tempo 의 USDC. https://docs.stripe.com/payments/machine/mpp
// - ACP(2025-09-29, OpenAI + Stripe): POST /checkout_sessions → 수정 → …/complete. 토큰은 Stripe Shared Payment Token
//   (usage_limits: 금액 · 통화 · 만료, 판매자 프로필). 판매자는 끝까지 merchant of record. https://www.agenticcommerce.dev/docs/reference/checkout
// - 미래 · AP2 + x402 (jay, 2026-12-11: "Future: AP2 + x402 | 7702 | AP2 (+ 7715) | x402 | shop"): 계정 7702, 권한 AP2 + ERC-7715,
//   결제 x402, 판매자 상점. AP2 의 A2A x402 확장(https://github.com/google-agentic-commerce/a2a-x402)을 따르는 설계이고 아직 만들지
//   않았다. 인출은 지금의 정산 에이전트처럼 ERC-7710 redeemDelegations, 결제와 정산은 S3 의 x402 그대로다. 새 선은 필요 없다.
const USER: Txt = { ko: "사용자", en: "User" };

export const FLOWS: JvScenario[] = [
  {
    id: "flow-ap2",
    boxName: { ko: "AP2", en: "AP2" },
    title: { ko: "에이전트가 장바구니를 채우고, 사용자가 서명한다", en: "The agent fills the cart, the user signs it" },
    summary: {
      ko: "사용자가 정산 에이전트에게 상점의 시장 인사이트를 사 달라고 해요. AP2에서는 상점이 체크아웃에 먼저 서명하고, 사용자의 지갑이 거기에 묶인 Checkout Mandate와 Payment Mandate에 서명하며, Stripe는 그 묶임을 확인한 뒤에야 카드를 청구해요. 사용자가 한도를 담은 열린 mandate에 미리 서명해 두면, 사용자가 없을 때도 에이전트가 닫힌 mandate에 스스로 서명해 살 수 있어요.",
      en: "A user asks the settlement agent to buy a market insight from the shop. Under AP2 the shop signs the checkout first, the user's wallet signs a Checkout Mandate and a Payment Mandate bound to it, and Stripe charges the card only after checking that binding. If the user signs open mandates with limits in advance, the agent can sign the closed ones itself and buy while the user is away.",
    },
    basedOn: { text: { ko: "AP2 v0.2 스펙(2026-04-28)의 사람이 있는 흐름 기준", en: "Follows the human-present flow in the AP2 v0.2 spec (2026-04-28)" }, url: "https://ap2-protocol.org/ap2/flows/" },
    steps: [
      { path: ["visitors", "rabbit", "agent"], actor: USER, title: { ko: "에이전트에게 부탁한다", en: "Ask the agent" },
        what: { ko: "사용자가 정산 에이전트에게 프리미엄 시장 인사이트를 1 USD 안에서 사 달라고 해요.", en: "The user asks the settlement agent to buy the Premium Market Insight, for no more than 1 USD." } },
      { path: ["agent", "shop"], title: { ko: "장바구니를 만든다", en: "Build the cart" },
        what: { ko: "에이전트가 상점에서 인사이트(0.50 USD)를 장바구니에 담아요. 결제로 넘어가면 상점이 스스로 서명한 체크아웃을 돌려주고, mandate가 있어야 한다고 알려요.", en: "The agent puts the insight (0.50 USD) in a cart at the shop. At checkout the shop returns a checkout it has signed itself and says a mandate is required." } },
      { path: ["agent", "stripe"], title: { ko: "결제 수단을 묻는다", en: "Ask for payment options" },
        what: { ko: "에이전트가 사용자의 카드를 맡고 있는 자격 증명 제공자(이 설계에서는 Stripe)에게 쓸 수 있는 결제 수단을 물어요.", en: "The agent asks the credential provider that holds the user's card (Stripe, in this design) which payment methods it can use." } },
      { path: ["agent", "rabbit", "visitors"], title: { ko: "사용자에게 보여 준다", en: "Show it to the user" },
        what: { ko: "에이전트가 mandate 내용을 믿을 수 있는 화면, 여기서는 사용자의 지갑으로 보내요. 지갑은 상품, 가격, 카드를 그대로 보여 줘요.", en: "The agent sends the mandate contents to a trusted surface, here the user's own wallet, which shows the exact item, price and card." } },
      { path: ["visitors"], actor: USER, title: { ko: "mandate 둘에 서명한다", en: "Sign two mandates" },
        what: { ko: "사용자가 승인하면 지갑이 사용자의 키로 Checkout Mandate와 Payment Mandate에 서명해요. 둘 다 상점이 서명한 체크아웃의 해시를 담고 있어서 다른 장바구니에는 쓸 수 없어요.", en: "The user approves, and the wallet signs a Checkout Mandate and a Payment Mandate with the user's key. Both carry the hash of the shop's signed checkout, so neither works for another cart." } },
      { path: ["agent", "stripe"], title: { ko: "결제 토큰을 받는다", en: "Get a payment token" },
        what: { ko: "에이전트가 Payment Mandate를 자격 증명 제공자에게 넘기면, 제공자가 확인하고 결제 토큰을 돌려줘요.", en: "The agent hands the Payment Mandate to the credential provider, which checks it and returns a payment token." } },
      { path: ["agent", "shop"], title: { ko: "결제를 요청한다", en: "Check out" },
        what: { ko: "에이전트가 토큰과 Checkout Mandate를 상점에 보내요. 상점은 mandate가 지금 가진 장바구니와 맞는지 확인해요.", en: "The agent sends the token and the Checkout Mandate to the shop, which checks the mandate against the cart it holds now." } },
      { path: ["shop", "stripe"], title: { ko: "청구한다", en: "Charge" },
        what: { ko: "상점이 결제 처리사인 Stripe에 결제를 넘겨요. Stripe는 Payment Mandate가 같은 체크아웃에 묶여 있는지 확인한 뒤 카드를 청구해요.", en: "The shop starts the payment with its processor, Stripe, which checks that the Payment Mandate is bound to the same checkout and charges the card." } },
      { path: ["shop", "agent", "rabbit", "visitors"], title: { ko: "영수증과 인사이트", en: "Receipts and the insight" },
        what: { ko: "Stripe가 결제 영수증에, 상점이 체크아웃 영수증에 서명해요. 에이전트가 두 영수증과 함께 인사이트를 사용자에게 건네요.", en: "Stripe signs a payment receipt and the shop signs a checkout receipt. The agent delivers the insight to the user with both receipts." } },
    ],
  },
  {
    id: "flow-mpp",
    boxName: { ko: "MPP", en: "MPP" },
    title: { ko: "에이전트가 요청마다 값을 낸다", en: "The agent pays per request" },
    summary: {
      ko: "사용자가 에이전트에게 하루 데이터 예산을 줘요. 상점 API는 값을 안 낸 요청에 402 챌린지로 답하고, 에이전트는 사용자의 카드로 만든 Shared Payment Token으로 값을 내고 다시 요청해요. 상점은 영수증과 함께 데이터를 돌려줘요. MPP는 x402(시나리오 3)의 402 방식을 여러 결제 수단으로 넓힌 것이라, 같은 챌린지에 Stripe 카드와 Tempo의 USDC를 함께 내놓을 수 있어요.",
      en: "A user gives the agent a daily data budget. The shop's API answers an unpaid request with a 402 challenge, and the agent pays with a Shared Payment Token made from the user's card and asks again. The shop returns the data with a receipt. MPP takes the 402 idea of x402 (Scenario 3) to many payment methods, so one challenge can offer a card through Stripe and USDC on Tempo side by side.",
    },
    basedOn: { text: { ko: "MPP 초안과 Stripe 문서 기준, 2026-03-18 공개", en: "Follows the MPP draft and Stripe's docs; launched 2026-03-18" }, url: "https://docs.stripe.com/payments/machine/mpp" },
    steps: [
      { path: ["visitors", "rabbit", "agent"], actor: USER, title: { ko: "예산을 정한다", en: "Set a budget" },
        what: { ko: "사용자가 에이전트에게 상점의 시장 데이터에 하루 5 USD까지 쓰게 해요.", en: "The user lets the agent spend up to 5 USD a day on market data from the shop." } },
      { path: ["agent", "shop"], title: { ko: "값 없이 묻는다", en: "Ask without paying" },
        what: { ko: "에이전트가 결제 없이 상점의 호가 스냅숏 API를 불러요.", en: "The agent calls the shop's order-book snapshot API with no payment attached." } },
      { path: ["agent", "shop"], title: { ko: "402 챌린지를 받는다", en: "Get a 402 challenge" },
        what: { ko: "상점이 402 Payment Required와 WWW-Authenticate: Payment 챌린지로 답해요. 값은 0.50 USD이고, 받는 수단은 Stripe를 통한 카드나 Tempo의 USDC예요.", en: "The shop answers 402 Payment Required with a WWW-Authenticate: Payment challenge: 0.50 USD, payable by card through Stripe or in USDC on Tempo." } },
      { path: ["agent", "stripe"], title: { ko: "범위가 정해진 토큰을 만든다", en: "Make a scoped token" },
        what: { ko: "에이전트가 카드를 고르고, Stripe에 사용자가 저장해 둔 카드로 Shared Payment Token을 만들어 달라고 해요. 토큰은 이 상점, 0.50 USD, 짧은 만료 시각에 묶여요.", en: "The agent picks the card and asks Stripe for a Shared Payment Token from the user's saved card, limited to this shop, 0.50 USD and a short expiry." } },
      { path: ["agent", "shop"], title: { ko: "자격 증명을 붙여 다시 묻는다", en: "Ask again with the credential" },
        what: { ko: "에이전트가 같은 요청에 토큰을 담은 Authorization: Payment를 붙여 다시 보내요.", en: "The agent sends the same request again, with an Authorization: Payment header carrying the token." } },
      { path: ["shop", "stripe"], title: { ko: "토큰을 청구한다", en: "Charge the token" },
        what: { ko: "상점이 Stripe PaymentIntent로 토큰을 청구해요. 한도를 넘거나 만료된 토큰은 청구되지 않아요.", en: "The shop charges the token with a Stripe PaymentIntent. A token past its limit or its expiry can't be charged." } },
      { path: ["shop", "agent"], title: { ko: "데이터와 영수증", en: "Data and a receipt" },
        what: { ko: "상점이 스냅숏과 Payment-Receipt 헤더를 담아 200으로 답하고, 에이전트는 영수증을 그날 예산에 적어요.", en: "The shop answers 200 with the snapshot and a Payment-Receipt header, and the agent records the receipt against the day's budget." } },
    ],
  },
  {
    id: "flow-acp",
    boxName: { ko: "ACP", en: "ACP" },
    title: { ko: "Jay Chat을 떠나지 않고 jUSD를 산다", en: "Buy jUSD without leaving Jay Chat" },
    summary: {
      ko: "사용자가 Jay Chat에 jUSD를 사 달라고 해요. ACP에서는 챗이 Verex의 체크아웃 세션 API로 주문을 진행하고, 사용자는 챗 안에서 확인하며, Verex가 Stripe로 Shared Payment Token을 청구해요. 판매자는 끝까지 Verex예요. 그다음 Verex가 평소처럼 jUSD를 발행해요.",
      en: "A user asks Jay Chat to buy jUSD. Under ACP the chat drives Verex's checkout through its checkout-session API, the user confirms in the chat, and Verex charges a Shared Payment Token through Stripe, staying the merchant of record throughout. Then Verex mints the jUSD as usual.",
    },
    basedOn: { text: { ko: "ACP 체크아웃 · 결제 레퍼런스 기준, 2025-09-29 공개", en: "Follows ACP's checkout and payments reference; launched 2025-09-29" }, url: "https://www.agenticcommerce.dev/docs/reference/checkout" },
    steps: [
      { path: ["visitors", "rabbit", "chat"], actor: USER, title: { ko: "챗에서 부탁한다", en: "Ask in the chat" },
        what: { ko: "사용자가 Jay Chat에 \"Verex에서 20 jUSD 사 줘\"라고 적어요.", en: "The user types in Jay Chat: \"Buy me 20 jUSD on Verex.\"" } },
      { path: ["chat", "verex"], title: { ko: "체크아웃을 연다", en: "Open a checkout" },
        what: { ko: "Jay Chat이 Verex에 체크아웃 세션을 만들어요(POST /checkout_sessions). Verex는 상품, 총액, 아직 필요한 정보를 돌려줘요.", en: "Jay Chat creates a checkout session on Verex (POST /checkout_sessions). Verex answers with the item, the total and what it still needs." } },
      { path: ["chat", "verex"], title: { ko: "빈칸을 채운다", en: "Fill it in" },
        what: { ko: "Jay Chat이 사용자의 데브넷 주소를 넣어 세션을 고치면, 세션이 ready_for_payment가 돼요.", en: "Jay Chat updates the session with the user's devnet address, and the session becomes ready_for_payment." } },
      { path: ["visitors", "rabbit", "chat"], actor: USER, title: { ko: "확인한다", en: "Confirm" },
        what: { ko: "Jay Chat이 주문과 총액을 보여 주고 사용자가 구매를 눌러요. 그 전에는 아무것도 결제되지 않아요.", en: "Jay Chat shows the order and the total, and the user presses Buy. Nothing is paid before this." } },
      { path: ["chat", "stripe"], title: { ko: "Shared Payment Token을 받는다", en: "Get a Shared Payment Token" },
        what: { ko: "Jay Chat이 Stripe에 사용자의 저장된 카드로 토큰을 받아요. 토큰은 Verex, 이 총액, 짧은 만료 시각에 묶이고, 카드 번호는 Jay Chat도 Verex도 보지 못해요.", en: "Jay Chat gets a token from Stripe for the user's saved card, limited to Verex, this total and a short expiry. Neither Jay Chat nor Verex sees the card number." } },
      { path: ["chat", "verex"], title: { ko: "주문을 마친다", en: "Complete" },
        what: { ko: "Jay Chat이 토큰을 담아 세션을 완료해요(POST /checkout_sessions/{id}/complete).", en: "Jay Chat completes the session with the token (POST /checkout_sessions/{id}/complete)." } },
      { path: ["verex", "stripe"], title: { ko: "청구한다", en: "Charge" },
        what: { ko: "Verex가 PaymentIntent로 토큰을 청구해요. 판매자는 Verex 그대로라 판매, 환불, 문의 응대가 모두 Verex 몫이에요.", en: "Verex charges the token with a PaymentIntent. Verex stays the merchant of record, so the sale, refunds and support are all its own." } },
      { path: ["verex", "devnet"], title: { ko: "jUSD를 발행한다", en: "Mint jUSD" },
        what: { ko: "Verex가 1 USD = 1 jUSD로 사용자의 데브넷 주소에 20 jUSD를 발행해요.", en: "Verex mints 20 jUSD to the user's devnet address, 1 USD = 1 jUSD." } },
      { path: ["verex", "chat", "rabbit", "visitors"], title: { ko: "주문이 확인된다", en: "Order confirmed" },
        what: { ko: "Verex가 세션을 completed로 바꾸고 주문 소식을 Jay Chat에 보내면, Jay Chat이 사용자에게 jUSD가 들어왔다고 알려요.", en: "Verex marks the session completed and sends the order event back, and Jay Chat tells the user the jUSD has arrived." } },
    ],
  },
  {
    id: "flow-ap2-x402",
    boxName: { ko: "미래 · AP2 + x402", en: "Future · AP2 + x402" },
    title: { ko: "한도에 한 번 서명하면, 에이전트가 jUSD로 낸다", en: "Sign the limits once, and the agent pays in jUSD" },
    summary: {
      ko: "Jayverse가 따로따로 돌리는 세 조각을 잇는 앞으로의 흐름이에요. 사용자의 계정이 EIP-7702 스마트 계정이라, 지갑 팝업 한 번으로 AP2의 열린 mandate에 서명하면서 같은 한도의 ERC-7715 권한도 줄 수 있어요. 나중에 사용자가 없을 때 에이전트가 닫힌 mandate에 스스로 서명하고, 시나리오 3처럼 x402로 상점에 jUSD를 내요. 장바구니는 AP2가 확인하고, 금액과 기한은 체인이 지켜요.",
      en: "A future flow that joins three pieces Jayverse already runs separately. The user's account is an EIP-7702 smart account, so one wallet popup can sign AP2's open mandates and grant an ERC-7715 permission with the same limits. Later, while the user is away, the agent signs the closed mandates itself and pays the shop in jUSD over x402, as in Scenario 3. AP2 checks the cart, and the chain enforces the amount and the deadline.",
    },
    basedOn: { text: { ko: "AP2의 A2A x402 확장과 ERC-7715 기준, 아직 설계", en: "Follows AP2's A2A x402 extension and ERC-7715; a design, not built yet" }, url: "https://github.com/google-agentic-commerce/a2a-x402" },
    steps: [
      { path: ["visitors", "rabbit"], actor: USER, title: { ko: "계정을 바꾼다", en: "Upgrade the account" },
        what: { ko: "사용자의 지갑이 EIP-7702로 사용자 주소를 스마트 계정으로 바꿔요. 주소와 잔고는 그대로이고, 이제 이 계정은 권한을 줄 수 있어요.", en: "The user's wallet turns the user's address into a smart account with EIP-7702. The address and the funds stay where they are, and the account can now grant permissions." } },
      { path: ["visitors", "rabbit", "agent"], actor: USER, title: { ko: "한도에 한 번 서명한다", en: "Sign the limits once" },
        what: { ko: "지갑 팝업 한 번에서 사용자가 AP2의 열린 Checkout Mandate와 Payment Mandate(상점의 견적, 하루 1 jUSD까지, 금요일까지)에 서명하고, 같은 상한과 기한을 담은 ERC-7715 권한을 에이전트에게 줘요.", en: "In one wallet popup the user signs AP2's open Checkout and Payment Mandates (quotes from the shop, at most 1 jUSD a day, until Friday) and grants the agent an ERC-7715 permission with the same cap and deadline." } },
      { path: ["agent", "shop"], title: { ko: "장바구니를 만든다", en: "Build the cart" },
        what: { ko: "나중에 사용자가 없을 때 에이전트가 JYVE/jUSD 견적을 장바구니에 담아요. 상점이 스스로 서명한 체크아웃을 돌려주는데, 결제 조건은 x402로 데브넷의 상점 주소에 0.01 jUSD예요.", en: "Later, with the user away, the agent puts a JYVE/jUSD quote in a cart. The shop returns a checkout it has signed, with an x402 payment requirement: 0.01 jUSD to the shop's address on the devnet." } },
      { path: ["agent"], title: { ko: "닫힌 mandate에 서명한다", en: "Sign the closed mandates" },
        what: { ko: "에이전트가 닫힌 Checkout Mandate와 Payment Mandate에 스스로 서명해요. 둘 다 상점 체크아웃의 해시를 담고, 사용자가 서명한 열린 mandate 안에 들어가야 해요.", en: "The agent signs the closed Checkout and Payment Mandates itself. Both carry the hash of the shop's checkout, and both must fit inside the open mandates the user signed." } },
      { path: ["agent", "devnet"], title: { ko: "권한으로 꺼내 쓴다", en: "Draw through the permission" },
        what: { ko: "에이전트가 ERC-7715 권한으로 사용자 계정에서 0.01 jUSD만 꺼내요(redeemDelegations). 에이전트가 무엇에 서명하든, 하루 상한이나 기한을 넘는 인출은 체인이 거절해요.", en: "The agent uses the ERC-7715 permission to draw exactly 0.01 jUSD from the user's account (redeemDelegations). Whatever the agent signs, the chain refuses a draw past the daily cap or the deadline." } },
      { path: ["agent", "shop"], title: { ko: "x402로 낸다", en: "Pay with x402" },
        what: { ko: "에이전트가 0.01 jUSD짜리 EIP-3009 송금에 서명하고, 닫힌 Checkout Mandate와 함께 상점에 보내요. 가스는 필요 없어요.", en: "The agent signs an EIP-3009 transfer of 0.01 jUSD and sends it to the shop with the closed Checkout Mandate. It needs no gas." } },
      { path: ["shop", "facilitator"], title: { ko: "둘 다 확인한다", en: "Check both" },
        what: { ko: "상점은 mandate가 지금 가진 장바구니와 맞는지 보고, facilitator는 결제 서명이 조건과 맞는지 봐요.", en: "The shop checks the mandate against the cart it holds now, and the facilitator checks the payment signature against the terms." } },
      { path: ["facilitator", "devnet"], title: { ko: "정산한다", en: "Settle" },
        what: { ko: "facilitator가 체인에서 0.01 jUSD를 에이전트에서 상점으로 옮기고 가스를 내요. 같은 결제를 다시 내면 거절돼요.", en: "The facilitator moves the 0.01 jUSD from the agent to the shop on chain and pays the gas. A replayed payment is refused." } },
      { path: ["shop", "agent", "rabbit", "visitors"], title: { ko: "영수증과 견적", en: "Receipt and the quote" },
        what: { ko: "상점이 정산 tx 해시를 담은 체크아웃 영수증에 서명해요. 에이전트는 견적과 영수증을 사용자의 저널에 남기고, 사용자는 나중에 거기서 봐요.", en: "The shop signs a checkout receipt that carries the settlement tx hash. The agent files the quote and the receipt in the user's journal, where the user reads them later." } },
    ],
  },
];

// Compare 탭 (jay, 2026-12-11: 표 "jay의 시나리오를 이 지도에 놓으면 — 시나리오 | 계정 | 권한 | 결제망 | 어디서" + "can you add a tab
// that show this table"). 내용은 jay 의 표 그대로이고, 패널 폭에 맞춰 다섯 칸을 세 칸(시나리오 | 계정 / 권한 | 결제망 / 어디서)으로
// 접었다(표는 세 칸까지). tab 은 이름을 누르면 열릴 탭 id — "자율 에이전트 거래"는 Scenario 2.
export type JvCompareRow = { tab: string; name: Txt; account: string; permission: Txt; rail: Txt; where: Txt };

export const COMPARE: JvCompareRow[] = [
  { tab: "s2", name: { ko: "자율 에이전트 거래", en: "Autonomous agent trading" },
    account: "7702", permission: { ko: "7715/7710", en: "7715/7710" },
    rail: { ko: "체인 위 jUSD", en: "jUSD on chain" }, where: { ko: "Verex", en: "Verex" } },
  { tab: "s3", name: { ko: "에이전트가 데이터 구매", en: "The agent buys data" },
    account: "7702", permission: { ko: "7715", en: "7715" },
    rail: { ko: "x402", en: "x402" }, where: { ko: "데이터 상점", en: "the data shop" } },
  { tab: "flow-ap2", name: { ko: "AP2 (에이전트가 장바구니, 사용자가 서명)", en: "AP2 (the agent fills the cart, the user signs)" },
    account: "—", permission: { ko: "AP2", en: "AP2" },
    rail: { ko: "Stripe", en: "Stripe" }, where: { ko: "상점 체크아웃", en: "the shop's checkout" } },
  { tab: "flow-mpp", name: { ko: "MPP (요청마다 결제)", en: "MPP (pay per request)" },
    account: "—", permission: { ko: "하루 예산 (SPT 범위)", en: "a daily budget (SPT scope)" },
    rail: { ko: "MPP (SPT 카드 또는 Tempo의 USDC)", en: "MPP (an SPT card or USDC on Tempo)" }, where: { ko: "데이터 API", en: "the data API" } },
  { tab: "flow-acp", name: { ko: "ACP (Jay Chat 안에서 jUSD 구매)", en: "ACP (buy jUSD inside Jay Chat)" },
    account: "—", permission: { ko: "ACP 체크아웃 세션", en: "an ACP checkout session" },
    rail: { ko: "Stripe (SPT)", en: "Stripe (SPT)" }, where: { ko: "Jay Chat → Verex", en: "Jay Chat → Verex" } },
  { tab: "flow-ap2-x402", name: { ko: "앞으로: AP2 + x402", en: "Future: AP2 + x402" },
    account: "7702", permission: { ko: "AP2 (+ 7715)", en: "AP2 (+ 7715)" },
    rail: { ko: "x402", en: "x402" }, where: { ko: "상점", en: "the shop" } },
];

// Compare 2 탭 (jay, 2026-12-11: x402 조합 넷 ① x402 + 7715 · ② x402 + 7702 · ③ x402 + AP2 · ④ x402 + AP2 + 7715 의 예시를 붙이고
// "add this in the new compare 2 tab and make the tab section wider"). 내용은 그 예시 그대로이고, 공개 페이지라 "Jay"는 "사용자"로,
// 주소는 "사용자 주소"로 바꿨다. 고정폭 코드 블록은 패널에 들어가지 않아 단계 목록(준비 · 구매 · 안전 + 표준 태그)으로 옮겼다.
// "하루 1"은 설계의 예다 — 지금 rabbit 의 7715 상한은 기간이 아니라 총액이다(기간형은 7715 의 주기형 ERC-20 권한).
// ⑤ x402 + AP2 + 7715 + 4337 (jay, 2026-12-11: "add the fifth case also") — ④에 역할을 늘려 에이전트마다 4337 계정을 준다.
// 고친 점 둘: 7715는 얼마를 꺼내는지만 정하고 어디에 쓰는지는 정하지 않으니 "데이터 에이전트는 거래를 못 한다"는
// "한 역할이 다른 역할의 예산을 못 쓴다"로 썼다. 그리고 Verex 주문은 tx가 아니라 서명된 메시지라(lib/agent-rule-tick.ts:
// redeemMandate 다음 placeSignedLimitOrder) UserOp에 묶이는 것은 인출과 다른 체인 작업이지 주문 자체가 아니다.
// 순서 (jay, 2026-12-14: "swap the order"): ① 스마트 계정(7702)이 직접 내는 경우, ② 위임(7710)으로 에이전트가 내는 경우.
export type JvComboLine = { phase: "setup" | "buy" | "trade" | "guard"; text: Txt; tag?: Txt };
// 사용자 주소(7702 계정)에서 불리는 함수 하나 — 누가(by) 어떤 함수(fn)를 부르나.
// (jay, 2026-12-11: "add also the function names to the compare2" — 코드는 같고 경우마다 부르는 함수가 다르다)
export type JvCall = { by: Txt; fn: string };
export type JvCombo = {
  id: string;
  mark: string; // ① ② ③ ④ ⑤
  title: Txt;
  tab?: string; // 관련된 탭 — 누르면 열린다
  lead?: Txt[];
  lines: JvComboLine[];
  signs: Txt;
  limit: Txt;
  calls: JvCall[]; // 사용자 주소에서 불리는 순서대로. 비어 있으면 한 번도 불리지 않는다
  does: Txt; // 그 호출들이 하는 일
  note?: Txt;
  catches?: { wrong: Txt; ap2: Txt; p7715: Txt }[];
};

const tg = (s: string): Txt => ({ ko: s, en: s });
const DM = tg("DelegationManager");
// ②, ④, ⑤가 같은 함수를 부른다: DelegationManager.redeemDelegations 가 위임자 주소에 코드가 있으면 ECDSA 대신
// ERC-1271 isValidSignature 로 서명을 확인하고, 그다음 executeFromExecutor 로 사용자 계정이 jUSD를 보내게 한다.
const DRAW_CALLS: JvCall[] = [{ by: DM, fn: "isValidSignature" }, { by: DM, fn: "executeFromExecutor" }];

export const COMPARE2 = {
  intro: {
    ko: "x402로 내는 다섯 가지 방법이에요. 이야기는 모두 같아요. 에이전트가 0.01 jUSD짜리 가격 견적을 사요. 다른 점은 누가 결제에 서명하고, 무엇이 그걸 제한하느냐예요.",
    en: "Five ways to pay with x402, all told with the same story: an agent buys a 0.01 jUSD price quote. They differ in who signs the payment and what limits it.",
  } as Txt,
  combos: [
    {
      id: "c1", mark: "①",
      title: { ko: "x402 + 스마트 계정(EIP-7702): 사용자 계정이 직접 낸다", en: "x402 + smart account (EIP-7702): the user's account pays directly" },
      lines: [
        { phase: "setup", text: { ko: "사용자 주소에 스마트 계정 코드(7702)가 있어요. 에이전트에게 위임한 것은 없어요.", en: "The user's address has smart-account code (7702). Nothing is delegated to an agent." } },
        { phase: "buy", text: { ko: "사용자의 앱 → 상점: GET /quote → 402 \"0.01 jUSD\"", en: "The user's app → shop: GET /quote → 402 \"0.01 jUSD\"" } },
        { phase: "buy", text: { ko: "사용자 주소가 EIP-3009에 서명해요(내는 쪽 = 계정 자신).", en: "The user's address signs EIP-3009 (the payer is the account itself)." }, tag: tg("x402") },
        { phase: "buy", text: { ko: "facilitator가 내는 쪽에 코드가 있는 걸 보고 ERC-1271 isValidSignature로 검사해요.", en: "The facilitator sees code at the payer and checks with ERC-1271 isValidSignature." } },
        { phase: "buy", text: { ko: "✓ 계정 코드가 받아들이면 → 정산 → 200", en: "✓ The account's code accepts it → settle → 200." } },
        { phase: "buy", text: { ko: "✗ 아니면 → invalid_exact_evm_signature (2026-12-01 Jayverse 데브넷에서 실제로 난 경우)", en: "✗ It doesn't → invalid_exact_evm_signature (what the Jayverse devnet hit on 2026-12-01)." } },
      ],
      signs: { ko: "사용자의 스마트 계정 자체, 에이전트는 없음", en: "the user's own smart account, with no agent" },
      limit: { ko: "없음, 사용자가 직접 내니까", en: "none, since the user pays directly" },
      calls: [{ by: tg("facilitator"), fn: "isValidSignature" }, { by: { ko: "jUSD 토큰", en: "the jUSD token" }, fn: "isValidSignature" }],
      does: { ko: "사용자의 EIP-3009 서명을 확인만 해요. facilitator가 정산 전에 읽기로 미리 검사하고, 정산할 때 jUSD 토큰이 한 번 더 확인한 뒤 잔액을 직접 옮겨요.", en: "Only verifies the user's EIP-3009 signature: the facilitator checks it read-only before settling, and the jUSD token checks it again at settlement, then moves the balance itself." },
      note: { ko: "에이전트가 아니라 사용자가 스마트 계정으로 x402를 내는 경우예요.", en: "This is the case where the user, not an agent, pays with x402 from a smart account." },
    },
    {
      id: "c2", mark: "②", tab: "s3",
      title: { ko: "x402 + 위임(ERC-7710): 위임받은 예산에서 에이전트가 낸다", en: "x402 + delegation (ERC-7710): the agent pays from a delegated budget" },
      lines: [
        { phase: "setup", text: { ko: "사용자가 에이전트에게 7715 권한을 줘요. jUSD, 하루 1, 금요일까지.", en: "The user grants the agent a 7715 permission: jUSD, 1 a day, until Friday." } },
        { phase: "buy", text: { ko: "에이전트 → 상점: GET /quote → 402 \"0.01 jUSD\"", en: "Agent → shop: GET /quote → 402 \"0.01 jUSD\"" } },
        { phase: "buy", text: { ko: "에이전트 → DelegationManager.redeemDelegations: 사용자에게서 에이전트 키로 0.01 jUSD를 꺼내요.", en: "Agent → DelegationManager.redeemDelegations: draws 0.01 jUSD from the user to the agent's key." }, tag: tg("7710") },
        { phase: "buy", text: { ko: "에이전트가 자기 키로 EIP-3009에 서명하고 다시 요청해요.", en: "The agent signs EIP-3009 with its own key and asks again." }, tag: tg("x402") },
        { phase: "buy", text: { ko: "facilitator가 정산 → 200과 견적", en: "The facilitator settles → 200 and the quote." } },
        { phase: "guard", text: { ko: "하루 1 jUSD를 넘는 인출은 체인이 거절해요.", en: "The chain refuses any draw past 1 jUSD a day." } },
      ],
      signs: { ko: "에이전트의 일반 키", en: "the agent's plain key" },
      limit: { ko: "체인 위", en: "on chain" },
      calls: DRAW_CALLS,
      does: { ko: "먼저 사용자가 위임에 정말 서명했는지 확인하고, 그다음 사용자 계정으로서 에이전트에게 jUSD를 보내요.", en: "First checks that the user really signed the delegation, then sends the jUSD to the agent as the user's account." },
      note: { ko: "7715를 주려면 사용자 계정에 7702가 필요하니, 7702가 밑에 깔려 있어요.", en: "7702 sits underneath: the user's account needs it to grant 7715." },
    },
    {
      id: "c3", mark: "③",
      title: { ko: "x402 + AP2: 사용자가 서명한 의도가 돈의 용도를 정한다", en: "x402 + AP2: the user's signed intent says what the money is for" },
      lines: [
        { phase: "setup", text: { ko: "사용자가 열린 AP2 mandate에 서명해요. 이 상점, 견적만, 한 번 0.05 이하, 하루 1.", en: "The user signs open AP2 mandates: this shop, quotes only, at most 0.05 a purchase, 1 a day." } },
        { phase: "buy", text: { ko: "에이전트 → 상점: 장바구니 → 상점이 서명한 체크아웃을 돌려줘요(x402, 0.01 jUSD).", en: "Agent → shop: a cart → the shop returns a signed checkout (x402, 0.01 jUSD)." } },
        { phase: "buy", text: { ko: "에이전트가 닫힌 mandate에 서명해요(체크아웃 해시, 0.01).", en: "The agent signs the closed mandates (checkout hash, 0.01)." }, tag: tg("AP2") },
        { phase: "buy", text: { ko: "에이전트가 EIP-3009로 내고 닫힌 Checkout Mandate를 붙여요.", en: "The agent pays with EIP-3009 and attaches the closed Checkout Mandate." }, tag: tg("x402") },
        { phase: "buy", text: { ko: "상점: mandate가 장바구니와 맞나? ✓  facilitator: 서명이 맞나? ✓ → 정산", en: "Shop: does the mandate match the cart? ✓ Facilitator: is the signature valid? ✓ → settle." } },
        { phase: "guard", text: { ko: "AP2가 다른 상점이나 가격을 막아요. 누적 총액은 체인에서 막는 게 없어요.", en: "AP2 blocks a wrong shop or price; nothing on chain caps the total." } },
      ],
      signs: { ko: "에이전트의 키", en: "the agent's key" },
      limit: { ko: "체인 밖에서만. 하루 1 예산을 지키려면 상태를 기억하는 검증자가 필요해요", en: "off chain only; the 1-a-day budget needs a verifier that keeps state" },
      calls: [],
      does: { ko: "AP2 mandate는 상점이 체인 밖에서 확인하고, 에이전트는 자기 키로 내요. 사용자 주소는 한 번도 불리지 않아요.", en: "The shop checks AP2 mandates off chain, and the agent pays from its own key. The user's address is never called." },
    },
    {
      id: "c4", mark: "④", tab: "flow-ap2-x402",
      title: { ko: "x402 + AP2 + 위임: 무엇을은 체인 밖, 얼마나는 체인 위", en: "x402 + AP2 + delegation: what off chain, how much on chain" },
      lead: [
        { ko: "둘 다 \"mandate\"라고 불리지만 지키는 대상이 달라요.", en: "Both are called a \"mandate\", but they guard different things." },
        { ko: "AP2 mandate는 무엇을 살 수 있는지 정해요. 체인 밖에서 서명하고 상점이 검사해요. 이 상점에서, 견적만, 한 번에 0.05 이하로, 상점이 서명한 체크아웃에 묶여서.", en: "The AP2 mandate decides what may be bought. It is signed off chain and checked by the shop: this shop, quotes only, at most 0.05 a purchase, bound to the shop's signed checkout." },
        { ko: "7715 권한은 돈이 얼마나 움직일 수 있는지 정해요. 돈이 움직이는 순간 체인이 강제해요. jUSD를, 하루 1까지, 금요일까지. 장바구니에 대해서는 아무것도 몰라요.", en: "The 7715 permission decides how much money may move. The chain enforces it when the money moves: jUSD, 1 a day, until Friday. It knows nothing about the cart." },
      ],
      lines: [
        { phase: "setup", text: { ko: "지갑 팝업 한 번: 사용자가 AP2 열린 mandate에 서명하고 7715 권한을 줘요.", en: "One wallet popup: the user signs AP2 open mandates and grants a 7715 permission." } },
        { phase: "buy", text: { ko: "에이전트 → 상점: 장바구니 → 상점이 서명한 체크아웃을 돌려줘요(x402, 0.01 jUSD).", en: "Agent → shop: a cart → the shop returns a signed checkout (x402, 0.01 jUSD)." } },
        { phase: "buy", text: { ko: "에이전트가 닫힌 mandate에 서명해요(체크아웃 해시, 0.01).", en: "The agent signs the closed mandates (checkout hash, 0.01)." }, tag: { ko: "AP2: 무엇을", en: "AP2: what" } },
        { phase: "buy", text: { ko: "에이전트 → DelegationManager.redeemDelegations: 0.01 jUSD를 꺼내고, 체인이 상한을 확인해요.", en: "Agent → DelegationManager.redeemDelegations: draws 0.01 jUSD, and the chain checks the cap." }, tag: { ko: "7715: 얼마나", en: "7715: how much" } },
        { phase: "buy", text: { ko: "에이전트가 EIP-3009에 서명해 닫힌 Checkout Mandate와 함께 보내요.", en: "The agent signs EIP-3009 and sends it with the closed Checkout Mandate." }, tag: { ko: "x402: 결제", en: "x402: payment" } },
        { phase: "buy", text: { ko: "상점이 mandate를 확인하고 facilitator가 정산 → 200과 견적", en: "The shop checks the mandate, and the facilitator settles → 200 and the quote." } },
        { phase: "guard", text: { ko: "다른 상점이나 가격 → AP2가 막아요. 정상 구매 500번 → 7715가 막아요.", en: "A wrong shop or price → AP2 stops it. 500 valid purchases → 7715 stops it." } },
      ],
      catches: [
        { wrong: { ko: "다른 상점, 다른 가격", en: "Wrong shop or wrong price" },
          ap2: { ko: "✓ mandate가 맞지 않으면 상점이 거절", en: "✓ the shop refuses a mismatched mandate" },
          p7715: { ko: "✗ \"에이전트에게 jUSD 송금\"만 보임", en: "✗ it only sees \"transfer jUSD to the agent\"" } },
        { wrong: { ko: "맞는 견적을 500번", en: "The right quote, 500 times" },
          ap2: { ko: "✗ 한 건씩 보면 모두 정상", en: "✗ each purchase looks valid on its own" },
          p7715: { ko: "✓ 상한에 닿으면 체인이 거절", en: "✓ the chain refuses at the cap" } },
      ],
      signs: { ko: "에이전트의 키", en: "the agent's key" },
      limit: { ko: "체인 밖(무엇을)과 체인 위(얼마나) 둘 다", en: "both: off chain (what) and on chain (how much)" },
      calls: DRAW_CALLS,
      does: { ko: "②와 같아요. 사용자 주소에 닿는 체인 작업은 7715 인출뿐이에요.", en: "Same as ②: the 7715 draw is the only on-chain touch on the user's address." },
    },
    {
      id: "c5", mark: "⑤",
      title: { ko: "x402 + AP2 + 위임 + 에이전트 계정(ERC-4337): 역할이 다른 에이전트 여럿, 각자 자기 계정", en: "x402 + AP2 + delegation + agent accounts (ERC-4337): several agents, each with its own account" },
      lead: [
        { ko: "④를 바탕으로 같은 이야기에 역할만 늘렸어요. 데이터 에이전트와 거래 에이전트가 각자 자기 4337 계정을 가져요.", en: "It builds on ④: the same story with more roles. A data agent and a trader agent each have their own 4337 account." },
        { ko: "역할 분리: 에이전트마다 7715 권한, 상한, 주소가 따로라서 한 역할이 다른 역할의 예산을 쓸 수 없어요.", en: "Separate roles: each agent has its own 7715 grant, cap and address, so one role can't spend another's budget." },
        { ko: "어디에도 ETH가 필요 없어요. paymaster가 두 에이전트의 UserOp 가스를 내요.", en: "No ETH anywhere: a paymaster pays the gas for both agents' UserOps." },
        { ko: "묶어서 실행: UserOp 하나에 인출과 다른 체인 작업을 함께 담을 수 있어요.", en: "Batching: one UserOp can carry the draw together with other on-chain steps." },
        { ko: "깔끔한 기록: 역할마다 지출이 자기 주소에 남아요.", en: "Clean records: each role's spending sits on its own address." },
        { ko: "층으로 보면 1층에 사용자 계정(7702)과 에이전트마다 계정(4337), 2층에 7715/7710과 AP2, 3층에 x402, 4층에 상점과 Verex가 있어요.", en: "As layers: the user's account (7702) and each agent's account (4337) on layer 1, 7715/7710 and AP2 on layer 2, x402 on layer 3, the shop and Verex on layer 4." },
      ],
      lines: [
        { phase: "setup", text: { ko: "지갑 팝업 한 번: 사용자의 7702 계정이 데이터 에이전트에게 7715 권한(jUSD, 하루 1 이하)을 주고, 열린 AP2 mandate(이 상점, 견적만, 한 번 0.05 이하)에 서명해요.", en: "One wallet popup: the user's 7702 account grants the data agent a 7715 permission (jUSD, at most 1 a day) and signs open AP2 mandates (this shop, quotes only, at most 0.05 a purchase)." } },
        { phase: "setup", text: { ko: "같은 팝업에서 거래 에이전트에게 두 번째 7715 권한(Verex 거래용 jUSD, 하루 10 이하)을 줘요.", en: "In the same popup it grants the trader agent a second 7715 permission (jUSD for Verex trades, at most 10 a day)." } },
        { phase: "setup", text: { ko: "Jayverse의 paymaster가 두 에이전트 계정의 가스를 대신 내요.", en: "A Jayverse paymaster pays the gas for both agent accounts." } },
        { phase: "buy", text: { ko: "데이터 에이전트 → 상점: 장바구니 → 상점이 서명한 체크아웃을 돌려줘요(x402, 0.01 jUSD).", en: "Data agent → shop: a cart → the shop returns a signed checkout (x402, 0.01 jUSD)." } },
        { phase: "buy", text: { ko: "데이터 에이전트가 닫힌 mandate에 서명해요.", en: "The data agent signs the closed mandates." }, tag: { ko: "AP2: 무엇을", en: "AP2: what" } },
        { phase: "buy", text: { ko: "데이터 에이전트 계정에서 UserOp 하나(번들러 → EntryPoint, 가스는 paymaster). 그 안에서 DelegationManager.redeemDelegations가 사용자 계정에서 에이전트 계정으로 0.01 jUSD를 옮겨요.", en: "One UserOp from the data agent's account (bundler → EntryPoint, gas from the paymaster). Inside it, DelegationManager.redeemDelegations moves 0.01 jUSD from the user's account to the agent's account." }, tag: { ko: "4337 + 7715: 얼마나", en: "4337 + 7715: how much" } },
        { phase: "buy", text: { ko: "에이전트 계정이 EIP-3009에 서명해요. 이 계정에는 코드가 있어서 facilitator가 ERC-1271로 검사해요.", en: "The agent's account signs EIP-3009. It has code, so the facilitator checks the signature with ERC-1271." }, tag: { ko: "x402: 결제", en: "x402: payment" } },
        { phase: "buy", text: { ko: "상점이 mandate를 확인하고 facilitator가 정산 → 200과 견적", en: "The shop checks the mandate, and the facilitator settles → 200 and the quote." } },
        { phase: "trade", text: { ko: "같은 틱에 거래 에이전트 계정에서 UserOp 하나로 2 jUSD를 꺼내요. 다른 체인 작업이 있으면 같은 UserOp에 묶어요.", en: "In the same tick, one UserOp from the trader's account draws 2 jUSD, batched with any other on-chain step." }, tag: tg("4337 + 7710") },
        { phase: "trade", text: { ko: "거래 에이전트가 지정가 주문에 서명해 Verex에 올려요. 주문은 tx가 아니라 서명된 메시지예요.", en: "The trader signs a limit order and posts it to Verex. The order is a signed message, not a transaction." } },
        { phase: "guard", text: { ko: "에이전트마다 자기 상한에 닿으면 체인이 인출을 거절해요. 데이터 에이전트는 거래 예산에 손댈 수 없어요.", en: "Each agent's draws stop at its own cap, on chain. The data agent can't touch the trading budget." } },
      ],
      signs: { ko: "에이전트마다 자기 4337 계정(ERC-1271)", en: "each agent's own 4337 account (ERC-1271)" },
      limit: { ko: "④와 같고, 역할마다 상한이 따로", en: "as in ④, with a separate cap for each role" },
      calls: DRAW_CALLS,
      does: { ko: "④와 같아요. 사용자 주소에는 7715 인출만 닿아요. 새 호출은 에이전트 계정에서 일어나요. EntryPoint가 validateUserOp와 execute를, facilitator와 jUSD 토큰이 isValidSignature를 불러요.", en: "Same as ④: only the 7715 draws touch the user's address. The new calls land on the agent accounts: EntryPoint calls validateUserOp and execute, and the facilitator and the jUSD token call isValidSignature." },
      note: { ko: "새 함정: 에이전트 계정에는 코드가 있어서 x402는 EIP-3009 서명을 ①처럼 ERC-1271로 검사해요. 에이전트 계정의 isValidSignature가 키의 서명을 받아들여야 해요. 대부분의 4337 지갑은 받아들이지만, 고른 계정에서 확인해야 해요. 거래 에이전트의 계정이 Verex 주문에 서명하면 Verex도 ERC-1271로 검사해야 해요.", en: "New gotcha: the agent's account has code, so x402 checks its EIP-3009 signature with ERC-1271, as in ①. The account's isValidSignature has to accept its key's signature. Most 4337 wallets do, but check the one you pick. If the trader's account signs Verex orders, Verex has to check them with ERC-1271 too." },
    },
  ] as JvCombo[],
  // "사용자 주소에서 어떤 함수가 불리나" 표 — ①~④는 위 combos 의 calls/does 를 쓰고, 아래 둘은 참고로 덧붙인다.
  fns: {
    intro: {
      ko: "사용자 주소에 깔린 코드는 모든 경우에 같아요. 달라지는 건 누가 어떤 함수를 부르느냐예요.",
      en: "The code on the user's address is the same in every case. What changes is which function gets called, and by whom.",
    } as Txt,
    extra: [
      { name: { ko: "4337 UserOp (참고)", en: "4337 UserOp (for reference)" },
        calls: [{ by: tg("EntryPoint"), fn: "validateUserOp" }, { by: tg("EntryPoint"), fn: "execute" }] as JvCall[],
        does: { ko: "작업을 검증한 다음 실행해요.", en: "Validates the operation, then runs it." } as Txt },
      { name: { ko: "사용자에게 ETH 송금", en: "ETH sent to the user" },
        calls: [{ by: { ko: "누구나", en: "anyone" }, fn: "receive" }] as JvCall[],
        does: { ko: "ETH를 받아요.", en: "Accepts the ETH." } as Txt },
    ],
    pattern: [
      { fn: ["isValidSignature"], text: { ko: "\"이거 사용자 서명 맞아?\" 상태를 바꾸지 않는 검증이에요.", en: "\"Is this the user's signature?\" A read-only check." } as Txt },
      { fn: ["executeFromExecutor", "execute"], text: { ko: "\"사용자로서 이걸 해.\" 상태를 바꾸는 실행이에요.", en: "\"Do this as the user.\" It changes state." } as Txt },
      { fn: [], text: { ko: "체인 밖의 일(AP2)은 사용자 주소를 건드리지 않아요.", en: "Off-chain work (AP2) never touches the user's address." } as Txt },
    ],
  },
  summary: [
    { combo: "① + smart account", adds: { ko: "스마트 계정이 직접 낼 수 있음 (ERC-1271)", en: "A smart account can pay directly (ERC-1271)" }, missing: { ko: "에이전트도 한도도 없음", en: "No agent, no limits" } },
    { combo: "② + delegation", adds: { ko: "에이전트 지출에 체인 위 상한", en: "An on-chain cap on the agent's spending" }, missing: { ko: "\"무엇을 살 수 있나\" 규칙이 없음", en: "No rules for what may be bought" } },
    { combo: "③ + AP2", adds: { ko: "구매마다 무엇을, 어디서, 한 번에 얼마를 사용자가 서명", en: "What, where and how much per purchase, signed by the user" }, missing: { ko: "누적 총액을 체인에서 강제하지 않음", en: "Nothing on chain enforces the total" } },
    { combo: "④ + AP2 + delegation", adds: { ko: "둘 다: 무엇을은 AP2, 얼마나는 위임", en: "Both: AP2 for what, delegation for how much" }, missing: { ko: "에이전트가 하나뿐이고, 가스 처리가 필요", en: "Only one agent, and it needs gas" } },
    { combo: "⑤ + AP2 + delegation + agent accounts", adds: { ko: "역할이 나뉜 에이전트 여럿, paymaster 가스, 묶어서 실행하는 UserOp", en: "Several role-separated agents, a paymaster for gas, batched UserOps" }, missing: { ko: "움직이는 부품이 많음(번들러, paymaster, ERC-1271). 역할이 둘 이상일 때만 값어치가 있음", en: "More moving parts (bundler, paymaster, ERC-1271); worth it only with two or more roles" } },
  ],
  closing: {
    ko: "에이전트가 하나면 ④가 완성형이에요. 바탕은 7702, 무엇을은 AP2, 얼마나는 위임(ERC-7710), 결제는 x402예요. 역할이 둘 이상이면 ⑤처럼 에이전트마다 4337 계정을 줘요. 둘 다 아직 만들지 않은 설계예요.",
    en: "With one agent, ④ is the full design: 7702 as the base, AP2 for what, delegation (ERC-7710) for how much, and x402 for the payment. With two or more roles, ⑤ gives each agent its own 4337 account. Neither is built yet.",
  } as Txt,
};
