import { m, T, type JvExhibits } from "../jayverse-exhibits";

// The blue group: UMA, Agent Team, Human Proof, x402 Combos, MPP Data, ACP Checkout and Pickle.

const BL_ARKHAM = T("아캄", "Arkham");
const BL_TRADERS = T("트레이더", "Traders");
const BL_UMA = T("UMA 오라클", "UMA oracle");
const BL_MARKET = T("시장", "Market");
const BL_OWNER = T("소유자", "Owner");
const BL_BUYER = T("매수 에이전트", "Buyer agent");
const BL_REPORTER = T("보고 에이전트", "Reporter agent");
const BL_EXCHANGE = T("거래소", "Exchange");
const BL_PHONE = T("휴대폰", "Phone");
const BL_HUMAN_CHAIN = T("사람 판정 체인", "Human-check chain");
const BL_VALIDATORS = T("밸리데이터", "Validators");
const BL_CHAT_SERVICE = T("채팅 서비스", "Chat service");
const BL_AGENT = T("에이전트", "Agent");
const BL_SHOP = T("상점 API", "Shop API");
const BL_PROCESSOR = T("결제 처리사", "Payment processor");
const BL_CHAT = T("챗", "Chat");
const BL_SELLER = T("판매자", "Seller");
const BL_DEVNET = T("데브넷", "Devnet");

const X4_USER = T("사용자", "User");
const X4_APP = T("사용자의 앱", "User's app");
const X4_AGENT = T("에이전트", "Agent");
const X4_AGENT_KEY = T("에이전트 키", "Agent key");
const X4_SHOP = T("상점", "Shop");
const X4_FAC = T("Facilitator", "Facilitator");
const X4_PAYER = T("내는 쪽 주소", "The payer's address");
const X4_ACCOUNT_CODE = T("계정 코드", "Account code");
const X4_DM = T("DelegationManager", "DelegationManager");
const X4_DATA_AGENT = T("데이터 에이전트", "Data agent");
const X4_TRADER = T("거래 에이전트", "Trader agent");
const X4_ENTRYPOINT = T("EntryPoint", "EntryPoint");
const X4_PAYMASTER = T("Paymaster", "Paymaster");

export const EXHIBITS: JvExhibits = {
  // UMA (verex-mislabel), Agent Team, Human Proof, MPP Data and ACP Checkout.
  // verex-mislabel is `incident`: the rows are only what Analytics Insight (2026-12-09 snapshot) and CoinGabbar report about the
  // Polymarket "Satoshi moves bitcoin in 2026" dispute. The 서울경제TV video itself couldn't be read. Its code is Verex's
  // UmaCtfAdapter (packages/contracts/src/UmaCtfAdapter.sol, resolve and isSettleable), cut down.
  // The other four are `risk`, and every row names a role. Team is cut down from Verex's agent limits (exchange-v2 mixins/Signatures.sol
  // setAgent / verifyAgentSignature) and rabbit lib/trader-order.ts cancelWaiting. Human Proof follows DEA's press release (PR TIMES,
  // 2026-12-15) and Edaily (score, no accuracy figure); its code is a design. MPP follows Stripe's MPP and SPT docs, mpp.dev and the
  // IETF draft (section 11.6, client checks). ACP follows agenticcommerce.dev's checkout reference; its code is cut down from Verex's
  // card top-up (packages/api/src/funding.ts, record the deposit, then mint).
  // Each code popup shows a different check: the settled answer only, one limit per key, fewer questions instead of a block,
  // the challenge against the budget, and recording what is owed before the mint.
  "verex-mislabel": {
    kind: "incident",
    mistakes: [
      { who: T("아캄 인텔리전스", "Arkham Intelligence"), what: T("2009년 12월 채굴 보상으로 받은 50 BTC가 12월 5일에 처음 움직이자, 탐색기에서 그 주소에 사토시 나카모토라는 이름표를 붙였어요. 다른 거래 130건을 살펴본 뒤에는 사토시가 아니라 다른 주체의 움직임으로 보인다며 이름표를 거뒀어요.", "When 50 BTC from a December 2009 mining reward moved for the first time on December 5, its explorer labeled the address as Satoshi Nakamoto's. After reviewing 130 other transactions, it said the activity was likely another entity's, not Satoshi's, and removed the label.") },
      { who: T("폴리마켓", "Polymarket"), what: T("사토시가 2026년에 비트코인을 움직일지 묻는 시장에서 정산 기준을 아캄으로 정해 두어서, 이름표 하나가 결과를 가를 수 있었어요. 미국 동부 시각 오후 8시 30분에 아캄이 틀렸다고 보는 이름표의 지갑은 세지 않는다고 덧붙였지만, 계약 문구 자체는 바뀌지 않았어요.", "Its market on whether Satoshi moves any bitcoin in 2026 named Arkham as the settlement source, so one label could decide it. A clarification at 8:30 p.m. ET said a wallet whose label Arkham deems inaccurate won't count, but the contract's own wording didn't change.") },
      { who: T("이름표를 보고 산 트레이더", "Traders who bought on the label"), what: T("이체 뒤 한 시간 만에 YES가 약 4센트에서 18센트 가까이 올랐고, 일요일 이른 시각에는 53센트에 닿았어요. 해명이 나오고 30분쯤 지나자 3센트를 조금 넘는 값으로 내려왔어요.", "YES rose from about 4 cents to nearly 18 within an hour of the transfer, and reached 53 cents early Sunday. About 30 minutes after the clarification, it was just above 3 cents.") },
    ],
    more: [{ text: T("Analytics Insight: 2,100만 달러 사토시 베팅을 둘러싼 분쟁", "Analytics Insight: the dispute over the $21M Satoshi bet"), url: "https://www.analyticsinsight.net/news/polymarket-traders-dispute-usd-21m-satoshi-bet-after-arkham-wallet-error" }],
    diagram: {
      lanes: [BL_ARKHAM, BL_TRADERS, BL_UMA, BL_MARKET],
      msgs: [
        m(0, 1, "bad", "50 BTC 주소에 사토시 이름표를 붙인다", "Labels a 50 BTC address as Satoshi's"),
        m(1, 3, "bad", "YES를 사서 4센트에서 53센트로 올린다", "Buy YES: 4 cents up to 53 cents"),
        m(0, 0, "plain", "이름표를 거둔다", "Removes the label"),
        m(1, 2, "bad", "Yes 제안이 두 번 나오고 둘 다 이의를 받는다", "Yes proposed twice, both disputed"),
        m(2, 2, "plain", "두 번째 이의는 UMA 투표로 간다", "Second dispute goes to a UMA vote"),
        m(3, 3, "stop", "투표가 끝나기 전에는 지급하지 않는다", "No payout until the vote is in"),
        m(2, 3, "stop", "투표로 정한 답만 시장에 옮긴다", "Copies only the voted answer"),
      ],
    },
    code: {
      note: T("Verex의 UMA 어댑터가 오라클의 답을 시장에 옮기는 부분을 줄인 것으로, 아래쪽은 정산된 답만 가져와서 이의가 걸린 Yes는 UMA 보유자들의 투표가 끝날 때까지 지급되지 않아요.", "Verex's UMA adapter copying the oracle's answer onto the market, cut down; the second takes only the settled answer, so a disputed Yes pays nothing until UMA holders have voted."),
      bad: `function resolve(bytes32 questionId) external {
    Question storage q = questions[questionId];
    if (q.resolved) revert AlreadyResolved();
    // reads the proposal as it stands: a disputed Yes is paid like a final one
    int256 price = oo.getRequest(address(this), YES_OR_NO_QUERY, q.requestTimestamp, q.ancillaryData).proposedPrice;
    q.resolved = true;
    ctf.reportPayouts(questionId, _payouts(price));   // unresolvable (0.5e18) pays both sides half
}`,
      good: `function resolve(bytes32 questionId) external {
    Question storage q = questions[questionId];
    if (q.resolved) revert AlreadyResolved();
    // reverts until the window passes undisputed or UMA holders have voted on the dispute
    int256 price = oo.settleAndGetPrice(YES_OR_NO_QUERY, q.requestTimestamp, q.ancillaryData);
    q.resolved = true;
    ctf.reportPayouts(questionId, _payouts(price));   // unresolvable (0.5e18) pays both sides half
}`,
    },
  },
  team: {
    kind: "risk",
    mistakes: [
      { who: BL_OWNER, what: T("에이전트 키들이 한도 하나를 함께 쓰면 보고 키로도 매수 키의 상한만큼 쓸 수 있어요. 키 하나를 거두려면 함께 쓰는 한도를 0으로 만들어야 해서 모두가 멈춰요. 키마다 한도가 따로 있어야 해요.", "If the agent keys share one limit, the reporter's key can spend the buyer's cap, and taking one key back means setting the shared limit to zero, which stops them all. Each key needs a limit of its own.") },
      { who: BL_BUYER, what: T("소유자 계정을 위해 주문에 서명해요. 체결분이 에이전트 자신의 주소로 들어가면 포지션이 에이전트에게 남고, 키를 거둬도 포지션은 돌아오지 않아요.", "Signs orders for the owner's account. If a fill landed in the agent's own address, the position would sit with the agent, and taking its key back wouldn't bring the position home.") },
      { who: T("위험 감시", "Risk guard"), what: T("매수 에이전트를 멈춰도 이미 서명한 주문은 호가창에 남아요. 키에 한도가 없는 동안은 체결되지 않지만, 키를 다시 주는 순간 다시 유효해져요. 그래서 남은 주문도 함께 취소해야 해요.", "Pausing the buyer leaves the orders it already signed on the book. They can't fill while its key has no limit, but they become valid again the moment the key is given back, so they have to be cancelled too.") },
    ],
    diagram: {
      lanes: [BL_OWNER, BL_BUYER, BL_REPORTER, BL_EXCHANGE],
      msgs: [
        m(0, 3, "plain", "키마다 한도를 정한다", "Sets a limit for each key"),
        m(1, 3, "plain", "상한 안에서 YES를 산다", "Buys YES within its cap"),
        m(2, 2, "bad", "보고 키가 새어 나간다", "The reporter key leaks"),
        m(2, 3, "bad", "새어 나간 키로 매수 주문에 서명한다", "Signs a buy order with it"),
        m(3, 3, "stop", "이 키의 한도는 0이라 거절한다", "This key's limit is 0: refused"),
        m(0, 3, "stop", "그 키만 거두고 매수는 계속된다", "Takes that key back; buyer carries on"),
      ],
    },
    code: {
      note: T("소유자가 에이전트 키에 허락한 지출 한도를 거래소가 적어 두는 부분을 Verex에서 줄인 것으로, 아래쪽은 키마다 한도를 따로 둬서 보고 키는 매수 키의 상한을 쓸 수 없고 키 하나를 거둬도 나머지는 그대로 움직여요.", "The exchange's record of what an owner lets each agent key spend, cut down from Verex; the second keeps a separate limit per key, so the reporter's key can't touch the buyer's cap and taking one key back leaves the others running."),
      bad: `// maker => what all of its agent keys may still spend, together
mapping(address => AgentLimit) public agentLimits;
mapping(address => mapping(address => bool)) public isAgent;

function setAgent(address agent, uint128 cap, uint64 expiry) external {
    isAgent[msg.sender][agent] = cap > 0;
    // one pool: the reporter's key spends the buyer's cap, and cap 0 stops every key
    agentLimits[msg.sender] = AgentLimit({ remaining: cap, expiry: expiry });
}`,
      good: `// maker => agent => what the maker still lets that agent spend
mapping(address => mapping(address => AgentLimit)) public agentLimits;

function setAgent(address agent, uint128 cap, uint64 expiry) external {
    if (cap == 0) expiry = 0;   // takes this one key back; the other keys keep theirs
    agentLimits[msg.sender][agent] = AgentLimit({ remaining: cap, expiry: expiry });
}`,
    },
  },
  human: {
    kind: "risk",
    mistakes: [
      { who: T("휴대폰의 판정", "The phone's check"), what: T("평소 조작을 보고 판정하는데, 우리가 읽은 보도자료와 기사 어디에도 정확도 수치는 없어요. 진짜 사람이 낮은 점수를 받을 수도, 잘 만든 봇이 높은 점수를 받을 수도 있어요.", "Judges from everyday use, and neither the press release nor the news report we read gives an accuracy figure. A real person can get a low score, and a well-built bot a high one.") },
      { who: BL_VALIDATORS, what: T("거래를 검증하고 블록을 만들어요. 그래서 이들이 지키는 것은 기록이에요. 틀린 판정도 똑같이 충실하게 남고, 체인에 있으니 맞다고 읽는 서비스는 이들이 보증하는 것보다 더 많이 믿는 셈이에요.", "Verify transactions and produce blocks, so what they protect is the record. A wrong judgment is kept just as faithfully, and a service that reads on chain as correct trusts more than they vouch for.") },
      { who: T("결과를 읽는 채팅 서비스", "Chat service reading the result"), what: T("점수가 낮다고 모두 막으면 판정이 틀린 진짜 사람까지 쫓겨나요. 또 사람이라는 것과 누구인지는 다른 문제라서, 토큰증권처럼 신원이 필요한 일에는 이 점수가 KYC를 대신할 수 없어요.", "Blocking every low score would turn away the real people the check got wrong. And being a person isn't being a particular person, so the score can't stand in for KYC where identity matters, such as tokenized securities.") },
    ],
    more: [{ text: T("이데일리: DEP 프로토콜의 사람 판정 점수", "Edaily: DEP Protocol's human score"), url: "https://en.edaily.co.kr/news/eda202612155164/" }],
    diagram: {
      lanes: [BL_PHONE, BL_HUMAN_CHAIN, BL_VALIDATORS, BL_CHAT_SERVICE],
      msgs: [
        m(0, 0, "plain", "평소 조작을 보고 판정한다", "Judges from everyday use"),
        m(0, 1, "plain", "판정 결과만 체인에 올린다", "Only the result goes on chain"),
        m(2, 1, "plain", "검증해서 블록에 담는다", "Verify it and add it to a block"),
        m(1, 3, "bad", "진짜 사람인데 낮은 점수가 읽힌다", "Reads a low score for a real person"),
        m(3, 3, "bad", "낮은 점수면 막아 버린다", "Blocks every low score"),
        m(3, 3, "stop", "막지 않고 질문 수만 줄인다", "No block: fewer questions instead"),
      ],
    },
    code: {
      note: T("채팅 서비스가 사람 판정 점수를 쓰는 설계를 줄인 것으로, 아래쪽은 점수가 틀릴 수 있어서 점수가 낮아도 막지 않고 질문 수만 줄여요.", "A design for how a chat service could use the human-check score, cut down; the second gives a low score fewer questions instead of none, because the score can be wrong."),
      bad: `// questions this visitor gets today; score = the on-chain human-check result, higher = more likely a person
function questionsToday(score: number | null): number {
  if (score === null) return LOW_QUOTA;   // no result yet: not everyone has one
  // a low score is treated as a bot: a real person the check got wrong is turned away
  if (score < HUMAN_LIKELY) return 0;
  return NORMAL_QUOTA;
}`,
      good: `// questions this visitor gets today; score = the on-chain human-check result, higher = more likely a person
function questionsToday(score: number | null): number {
  if (score === null) return LOW_QUOTA;   // no result yet: not everyone has one
  // a low score gets fewer questions, never none: the score can be wrong
  if (score < HUMAN_LIKELY) return LOW_QUOTA;
  return NORMAL_QUOTA;
}`,
    },
  },
  "flow-mpp": {
    kind: "risk",
    mistakes: [
      { who: T("데이터를 사는 에이전트", "Agent buying data"), what: T("402가 요구하는 대로 값을 내면, 0.50 USD 대신 50 USD를 부르거나 다시 물을 때마다 새 챌린지를 내는 상점이 하루 예산을 다 써 버려요. MPP 초안도 결제하기 전에 금액, 받는 곳, 통화, 유효 시간을 확인하라고 적어 두었어요.", "If it pays whatever a 402 asks, a shop that asks 50 USD instead of 0.50, or answers each retry with a fresh challenge, drains the day's budget. The MPP draft tells clients to check the amount, recipient, currency and validity window before paying.") },
      { who: T("상점", "Shop"), what: T("자기가 낸 챌린지, 그리고 아직 만료되지 않은 챌린지에 대한 자격 증명만 받아야 해요. MPP는 챌린지 id를 금액이 담긴 요청, realm, 만료 시각 같은 값에 묶고 결제 증명은 한 번만 쓰게 해서, 더 싼 챌린지나 지난 챌린지의 자격 증명은 거절돼요.", "Must accept a credential only for a challenge it issued and that hasn't expired. MPP binds the challenge id to its parameters, such as the request with the amount, the realm and the expiry, and a proof may be used only once, so a credential for a cheaper or older challenge is refused.") },
      { who: T("토큰 한도를 정하는 에이전트", "Agent setting the token's limits"), what: T("Shared Payment Token의 usage_limits를 정해요. max_amount를 0.50 USD보다 훨씬 크게, expires_at을 길게 잡으면 새어 나간 토큰 하나로 요청 한 번보다 훨씬 많이 낼 수 있어요. Stripe 문서도 최대 금액을 그 거래의 총액에 맞추게 해요.", "Sets the Shared Payment Token's usage_limits. A max_amount far above 0.50 USD or a distant expires_at lets a leaked token pay much more than one request. Stripe's docs have the agent set the maximum to the transaction's total.") },
    ],
    diagram: {
      lanes: [BL_AGENT, BL_SHOP, BL_PROCESSOR],
      msgs: [
        m(0, 1, "plain", "값 없이 호가 스냅숏을 묻는다", "Asks for a snapshot, no payment"),
        m(1, 0, "bad", "402로 0.50 대신 50 USD를 부른다", "402 asks 50 USD, not 0.50"),
        m(0, 2, "bad", "50 USD짜리 토큰을 만든다", "Makes a token for 50 USD"),
        m(0, 1, "bad", "토큰을 붙여 다시 묻는다", "Asks again with the token"),
        m(0, 0, "stop", "요구한 금액을 남은 예산과 견준다", "Checks the amount against the budget"),
        m(0, 0, "stop", "예산을 넘으면 내지 않는다", "Over budget: does not pay"),
      ],
    },
    code: {
      note: T("에이전트가 402 챌린지를 받았을 때 하는 일을 줄인 것으로, 아래쪽은 토큰을 만들기 전에 요구한 금액을 그날 남은 예산과 견줘요.", "What the agent does with a 402 challenge, cut down; the second checks the asked amount against what is left of the day's budget before it makes a token."),
      bad: `// the shop answered 402 with WWW-Authenticate: Payment; the agent chose the card method
async function pay(ch: Challenge, budget: DayBudget) {
  const price = priceUsd(ch.request);   // decoded from the challenge, e.g. 0.50
  // whatever the challenge asks is paid: 50 USD goes through like 0.50
  const spt = await grantSpt({ maxUsd: price, expiresInSec: 300 });   // this shop only
  return retryWith(ch, spt);   // the same request, now with Authorization: Payment
}`,
      good: `// the shop answered 402 with WWW-Authenticate: Payment; the agent chose the card method
async function pay(ch: Challenge, budget: DayBudget) {
  const price = priceUsd(ch.request);   // decoded from the challenge, e.g. 0.50
  if (price > budget.leftUsd) throw new Error("over today's data budget: not paid");
  const spt = await grantSpt({ maxUsd: price, expiresInSec: 300 });   // this shop only
  return retryWith(ch, spt);   // the same request, now with Authorization: Payment
}`,
    },
  },
  "flow-acp": {
    kind: "risk",
    mistakes: [
      { who: T("jUSD를 발행하는 판매자", "Seller minting the jUSD"), what: T("카드 청구와 체인 위 발행은 한 트랜잭션으로 묶을 수 없어요. 청구한 뒤 발행이 실패하면 구매자는 값을 내고도 jUSD를 받지 못해요. 그래서 줄 것을 먼저 기록해 두고 발행을 다시 시도해야 해요.", "A card charge and an on-chain mint can't happen in one transaction. If the mint fails after the charge, the buyer has paid for jUSD that never came, so the seller has to record what it owes first and retry the mint.") },
      { who: T("주문을 진행하는 챗", "Chat driving the checkout"), what: T("사용자가 구매를 누른 뒤에 세션을 고치면, 청구되는 것이 사용자가 확인한 주문과 달라져요. 토큰을 확인한 총액에 묶어 두면 더 큰 금액은 청구되지 않아요.", "If it updates the session after the user presses Buy, what is charged is no longer what the user approved. A token limited to the confirmed total keeps a larger charge from going through.") },
      { who: T("완료 요청을 받는 판매자", "Seller receiving the complete call"), what: T("시간 초과 뒤 다시 온 완료 요청은 새 주문이 아니라 같은 요청으로 알아봐야 해요. ACP에는 이럴 때 쓰는 Idempotency-Key 헤더가 있고, 이미 완료된 세션에는 409로 답해요.", "A complete call sent again after a timeout has to be recognised as the same request, not processed as a new order. ACP's Idempotency-Key header exists for this, and a session already completed answers 409.") },
    ],
    diagram: {
      lanes: [BL_CHAT, BL_SELLER, BL_PROCESSOR, BL_DEVNET],
      msgs: [
        m(0, 1, "plain", "토큰을 담아 세션 완료를 요청한다", "Completes the session with the token"),
        m(1, 2, "plain", "PaymentIntent로 토큰을 청구한다", "Charges the token: PaymentIntent"),
        m(1, 3, "bad", "청구한 뒤 발행이 실패한다", "The mint fails after the charge"),
        m(1, 0, "bad", "값은 나갔는데 jUSD는 오지 않는다", "Paid, but no jUSD arrives"),
        m(1, 1, "stop", "발행하기 전에 줄 것을 기록한다", "Records what is owed before minting"),
        m(1, 3, "stop", "기록을 보고 발행을 다시 시도한다", "Retries the mint from the record"),
      ],
    },
    code: {
      note: T("판매자가 완료 요청을 처리하는 부분을 줄인 것으로, 아래쪽은 발행하기 전에 구매자에게 줄 것을 기록해 두어서 발행이 실패해도 사라지지 않고 다시 시도돼요.", "The seller's side of the complete call, cut down; the second records what the buyer is owed before minting, so a failed mint is retried instead of lost."),
      bad: `// POST /checkout_sessions/{id}/complete on the seller's side; the session is ready_for_payment
async function complete(s: Session, token: string) {
  const pi = await chargeSpt(token, s.totalMinor);   // PaymentIntent with shared_payment_granted_token
  // a mint that fails here leaves the card charged and no record that jUSD is owed
  await mintJusd(s.devnetAddress, s.totalMinor);
  return completeSession(s, pi);
}`,
      good: `// POST /checkout_sessions/{id}/complete on the seller's side; the session is ready_for_payment
async function complete(s: Session, token: string) {
  const pi = await chargeSpt(token, s.totalMinor);   // PaymentIntent with shared_payment_granted_token
  await owed.record({ session: s.id, to: s.devnetAddress, amount: s.totalMinor, paidBy: pi.id });
  await settleOwed(s.id).catch(() => {});   // a failed mint stays owed and is retried
  return completeSession(s, pi);
}`,
    },
  },
  // x402 Combos: five designs that pay with x402 (COMPARE2 in jayverse-scenarios.ts). c1 is "shown": its own lines tell the
  // devnet failure of 2026-12-01 (scripts/x402-buy.mts header; alice history 2026-12-01). c2 to c5 are designs, so "risk".
  // What the code rests on (opened 2026-12-23):
  // - c1: @x402/evm 2.20.0 verifyHashSignatureWithCode (no code -> ECDSA, code -> ERC-1271 only); the jUSD token's
  //   _useAuthorization uses OpenZeppelin 5.1 SignatureChecker, which follows the same rule at settlement.
  // - c2: MetaMask delegation-framework ERC20PeriodTransferEnforcer.sol (_validateAndConsumeTransfer, _getAvailableAmount);
  //   the kit's createErc20PeriodicCaveatBuilder adds only valueLte(0) and erc20PeriodTransfer, so the recipient is free.
  // - c3, c4: AP2 Checkout Mandate and Payment Mandate pages (checkout_jwt, checkout_hash, checkout.allowed_merchants,
  //   payment.amount_range; "After approval, the amount MUST be added to the accumulated total").
  // - c5: a design check; the paymaster idea follows eth-infinitism's VerifyingPaymaster, whose off-chain signer decides
  //   what to sponsor. Verex orders carry an expiration (0 = none), OrderStructs.sol / Trading.sol.
  // Each code popup shows a different check.
  c1: {
    kind: "shown",
    mistakes: [
      { who: X4_PAYER, what: T("데브넷의 공개 테스트 계정에는 Sepolia에서 넘어온 7702 위임이 걸려 있었어요. 데모에서 아무도 설정하지 않았는데, 그 위임 때문에 주소에 코드가 생겼어요.", "On the devnet, the public test accounts carried a 7702 delegation that had come over from Sepolia. Nobody in the demo had set it, yet it gave the address code.") },
      { who: X4_FAC, what: T("내는 쪽 주소에 코드가 보이면, 서명에서 키의 주소를 복원해 보지 않고 계정의 isValidSignature에만 물어요. 그래서 맞는 키로 한 서명이라도 코드가 거절하면 통과하지 못해요.", "Once it sees code at the payer, it stops recovering the key and asks only the account's isValidSignature. So a signature from the right key still fails if the code says no.") },
      { who: X4_ACCOUNT_CODE, what: T("그 위임이 가리킨 코드는 키의 서명을 받아들이지 않았어요. 결제는 돈이 움직이기 전에 멈췄고, 코드가 없는 새 키로 바꾸자 같은 결제가 통과했어요.", "The code that delegation pointed to didn't accept the key's signature. The payment stopped before any money moved, and with a fresh key that has no code, the same payment went through.") },
    ],
    diagram: {
      lanes: [X4_APP, X4_SHOP, X4_FAC, X4_ACCOUNT_CODE],
      msgs: [
        m(0, 1, "plain", "GET /quote → 402 \"0.01 jUSD\"를 받는다", "GET /quote → 402 \"0.01 jUSD\""),
        m(0, 1, "plain", "키로 EIP-3009에 서명해 다시 보낸다", "Signs EIP-3009 with its key, retries"),
        m(1, 2, "plain", "서명 검증을 맡긴다", "Asks the facilitator to verify"),
        m(2, 3, "plain", "주소에 코드가 있다: isValidSignature를 부른다", "Code at the payer: isValidSignature"),
        m(3, 2, "bad", "키의 서명을 받아들이지 않는다", "Doesn't accept the key's signature"),
        m(2, 1, "stop", "invalid_exact_evm_signature로 답한다", "Answers invalid_exact_evm_signature"),
        m(1, 0, "stop", "정산하지 않는다: 돈은 그대로다", "No settlement: no money moves"),
      ],
    },
    code: {
      note: T("두 코드는 facilitator가 미리 하는 검사에서 계정의 코드에 묻느냐가 달라요. 아래쪽은 정산 때 jUSD 토큰이 쓰는 규칙을 그대로 따라서, 거기서 되돌려질 결제를 보내기 전에 거절해요.", "Whether the facilitator's pre-check asks the account's code: the second follows the rule the jUSD token uses at settlement, so a payment that would revert there is refused before anything is sent."),
      bad: `// the pre-check recovers the key and never looks for code
async function verifyPayer(from: Address, digest: Hex, signature: Hex) {
  const signer = await recoverAddress({ hash: digest, signature });
  return signer === from;   // "valid", though the token will ask the account's code
}`,
      good: `// the token's own rule: when the payer has code, the code decides
async function verifyPayer(from: Address, digest: Hex, signature: Hex) {
  const code = await chain.getCode({ address: from });
  if (!code || code === "0x") return (await recoverAddress({ hash: digest, signature })) === from;
  const magic = await chain.readContract({ address: from, abi: erc1271Abi, functionName: "isValidSignature", args: [digest, signature] });
  return magic === "0x1626ba7e";   // ERC-1271's yes
}`,
    },
  },
  c2: {
    kind: "risk",
    mistakes: [
      { who: X4_AGENT_KEY, what: T("에이전트의 키만 있으면 누구든 이 권한을 쓸 수 있어요. 키가 복사되면 금요일까지 날마다 1 jUSD씩 빠져나갈 수 있어요. 체인은 금액과 날짜만 보고, 키를 누가 쥐었는지는 몰라요.", "Anyone holding the agent's key can use the permission. A copied key can draw 1 jUSD every day until Friday; the chain checks the amount and the date, not who holds the key.") },
      { who: T("하루 한도 권한", "The daily permission"), what: T("하루치 jUSD 권한이 세는 건 사용자 계정에서 나가는 금액이에요. 따로 규칙을 더하지 않으면 받는 주소는 보지 않아서, 에이전트는 그날 몫을 사용자 계정에서 자기 키가 아닌 아무 주소로나 바로 보낼 수 있어요.", "A daily jUSD permission counts what leaves the user's account. Unless another rule is added, it doesn't check where it goes, so the agent can send the day's share straight to any address, not only its own key.") },
      { who: X4_USER, what: T("하루 1은 전체 예산이 아니에요. 월요일에 주면 금요일까지 5 jUSD까지 나갈 수 있으니, 하루치가 아니라 한 주의 합을 보고 허락해야 해요.", "1 a day is not the whole budget. Granted on a Monday, it can let out up to 5 jUSD by Friday, so the user should agree to the week's sum, not one day's.") },
    ],
    more: [
      { text: T("ERC-7715: 지갑에 권한을 요청하는 규격(초안)", "ERC-7715: Request Permissions from Wallets (draft)"), url: "https://eips.ethereum.org/EIPS/eip-7715" },
      { text: T("하루 한도를 세는 enforcer의 코드(MetaMask 위임 프레임워크)", "The enforcer that counts a period's total (MetaMask delegation framework)"), url: "https://github.com/MetaMask/delegation-framework/blob/main/src/enforcers/ERC20PeriodTransferEnforcer.sol" },
    ],
    diagram: {
      lanes: [X4_USER, X4_AGENT, X4_DM, X4_SHOP],
      msgs: [
        m(0, 1, "plain", "7715 권한: jUSD 하루 1, 금요일까지", "7715 grant: 1 jUSD a day, to Friday"),
        m(1, 2, "plain", "redeemDelegations: 0.01을 꺼낸다", "redeemDelegations: draws 0.01"),
        m(1, 3, "plain", "EIP-3009로 0.01을 내고 견적을 받는다", "Pays 0.01 with EIP-3009, gets the quote"),
        m(1, 2, "bad", "복사된 키가 남은 0.99를 꺼낸다", "A copied key draws the 0.99 left"),
        m(1, 2, "bad", "같은 날 0.5를 더 꺼내려 한다", "Tries to draw 0.5 more that day"),
        m(2, 2, "stop", "오늘 1을 넘는다: 인출이 되돌려진다", "Over today's 1 jUSD: the draw reverts"),
        m(2, 1, "stop", "금요일이 지나면 모든 인출이 거절된다", "After Friday, every draw is refused"),
      ],
    },
    code: {
      note: T("두 코드는 그날 꺼낸 금액을 더해 가느냐가 달라요. 아래쪽은 날마다 새로 시작하는 합계를 적어 두어서, 0.01을 쓴 뒤 복사된 키가 그날 가져갈 수 있는 건 남은 0.99뿐이에요.", "Whether the day's draws are added up: the second keeps a running total that starts again each day, so after one 0.01 purchase a copied key can take only the 0.99 left that day."),
      bad: `// each draw is checked on its own
function beforeHook(bytes calldata terms, bytes calldata callData, bytes32 delegationHash) external {
    (address token, uint256 periodAmount) = decodeTerms(terms);
    (address target, uint256 amount) = decodeTransfer(callData);
    require(target == token, "invalid-contract");
    require(amount <= periodAmount, "transfer-amount-exceeded");   // a hundred draws of 1 pass in one day
}`,
      good: `// the day's draws are added up, and the count starts again each day
function beforeHook(bytes calldata terms, bytes calldata callData, bytes32 delegationHash) external {
    (address token, uint256 periodAmount) = decodeTerms(terms);
    (address target, uint256 amount) = decodeTransfer(callData);
    require(target == token, "invalid-contract");
    PeriodicAllowance storage a = allowances[msg.sender][delegationHash];
    uint256 period = (block.timestamp - a.startDate) / a.periodDuration + 1;
    if (a.lastTransferPeriod != period) { a.lastTransferPeriod = period; a.transferredInCurrentPeriod = 0; }
    require(amount <= periodAmount - a.transferredInCurrentPeriod, "transfer-amount-exceeded");
    a.transferredInCurrentPeriod += amount;
}`,
    },
  },
  c3: {
    kind: "risk",
    mistakes: [
      { who: X4_AGENT, what: T("자기 키로 내기 때문에 mandate는 그걸 확인하는 판매자 앞에서만 효력이 있어요. 속아서 AP2를 보지 않는 x402 판매자에게 내면, 막아 주는 건 키에 든 잔액뿐이에요.", "It pays from its own key, so the mandates bind only sellers that check them. Tricked into paying an x402 seller that ignores AP2, it is held back only by the balance in its key.") },
      { who: X4_SHOP, what: T("닫힌 mandate를 한 건씩만 보면, 0.05짜리 21번째 구매가 하루 1을 넘겨도 몰라요. AP2는 승인한 금액을 누적 합계에 더하라고 하니, 같은 열린 mandate로 오늘 얼마를 받았는지 상점이 적어 두어야 해요.", "Checking each closed mandate alone, it wouldn't notice the 21st purchase of 0.05 crossing 1 a day. AP2 says each approved amount is added to a running total, so the shop has to keep today's count for that open mandate.") },
      { who: X4_FAC, what: T("mandate는 보지 않고 EIP-3009 서명만 확인해 정산해요. 그래서 상점이 다른 체크아웃에 쓴 mandate를 그냥 통과시키면, 뒤에서 잡아 줄 곳이 없어요.", "It never sees the mandates; it checks the EIP-3009 signature and settles. If the shop lets through a mandate written for another checkout, nothing later catches it.") },
    ],
    more: [
      { text: T("AP2: Checkout Mandate", "AP2: Checkout Mandate"), url: "https://ap2-protocol.org/ap2/checkout_mandate/" },
      { text: T("AP2: Payment Mandate (예산과 누적 합계)", "AP2: Payment Mandate (budget and running total)"), url: "https://ap2-protocol.org/ap2/payment_mandate/" },
    ],
    diagram: {
      lanes: [X4_USER, X4_AGENT, X4_SHOP],
      msgs: [
        m(0, 1, "plain", "열린 mandate: 이 상점, 견적만", "Open mandates: this shop, quotes only"),
        m(1, 2, "plain", "장바구니 → 상점이 서명한 체크아웃", "Cart → a checkout the shop signed"),
        m(1, 2, "bad", "다른 체크아웃에 쓴 닫힌 mandate를 붙인다", "Attaches a mandate for another checkout"),
        m(2, 2, "bad", "상점 이름과 가격만 보면 통과한다", "Shop name and price alone: it passes"),
        m(2, 2, "stop", "checkout_hash가 이 체크아웃과 다르다", "checkout_hash isn't this checkout's"),
        m(2, 1, "stop", "정산을 맡기지 않고 거절한다", "Refuses before asking to settle"),
      ],
    },
    code: {
      note: T("두 코드는 mandate를 이 장바구니에 서명해 준 체크아웃에 묶어 보느냐가 달라요. 아래쪽은 checkout_hash를 그 체크아웃과 맞춰 봐서, 다른 체크아웃에 쓴 mandate는 거절해요.", "Whether the shop ties the mandate to the checkout it signed for this cart: the second compares checkout_hash with that checkout, so a mandate written for any other checkout is refused."),
      bad: `// the shop reads the fields inside the closed Checkout Mandate
function checkCheckoutMandate(closed: ClosedCheckoutMandate, cart: Cart) {
  const checkout = decodeJwt(closed.checkout_jwt);
  if (checkout.merchant !== SHOP_ID) throw new Error("another shop");
  if (checkout.total_price !== cart.total_price) throw new Error("another price");
  // a mandate for another checkout at the same price passes
}`,
      good: `// the shop compares the mandate with the checkout it signed for this cart
function checkCheckoutMandate(closed: ClosedCheckoutMandate, cart: Cart) {
  const issued = signedCheckouts.get(cart.order_id);   // the checkout_jwt this shop sent
  if (!issued) throw new Error("no checkout for this cart");
  if (closed.checkout_hash !== sha256Base64url(issued)) throw new Error("mandate is for another checkout");
  // shop, items and price now come from the shop's own signed checkout
}`,
    },
  },
  c4: {
    kind: "risk",
    mistakes: [
      { who: X4_AGENT, what: T("속아서 0.5짜리 닫힌 mandate에 서명해도 7715 인출은 그대로 나가요. 체인에는 jUSD 송금으로만 보이고 하루 1보다 적으니까요. 열린 mandate는 한 번에 0.05까지라서 상점이 거절해요.", "Tricked into a closed mandate for 0.5, it still gets the 7715 draw: the chain sees only a jUSD transfer, under the day's 1. The shop refuses it, since the open mandate allows at most 0.05.") },
      { who: X4_SHOP, what: T("같은 견적을 500번 팔아도 한 건씩 보면 모두 맞아서 다 받아들여요. 멈추는 곳은 체인이에요. 하루 1 jUSD를 다 쓴 뒤의 101번째 인출을 거절해요.", "Sold the same quote 500 times, it sees each purchase as valid and accepts them all. The chain is what stops it, refusing the 101st draw once the day's 1 jUSD is used.") },
      { who: X4_AGENT_KEY, what: T("인출이 상점의 확인보다 먼저라서, 거절된 구매를 위해 꺼낸 jUSD는 에이전트 키에 남아요. 거기서는 두 검사 모두 닿지 않아요. 한도는 이미 그 돈을 셌고, 상점은 자기 체크아웃의 mandate만 보니까요.", "The draw comes before the shop's check, so jUSD drawn for a refused purchase stays in the agent's key. Neither check reaches it there: the cap has already counted it, and a shop checks only mandates for its own checkouts.") },
    ],
    diagram: {
      lanes: [X4_USER, X4_AGENT, X4_SHOP, X4_DM],
      msgs: [
        m(0, 1, "plain", "AP2 mandate와 7715 권한을 준다", "Gives AP2 mandates and a 7715 grant"),
        m(1, 1, "bad", "속아서 0.5짜리 닫힌 mandate에 서명한다", "Tricked: signs a closed mandate for 0.5"),
        m(1, 3, "bad", "redeemDelegations: 0.5를 꺼낸다", "redeemDelegations: draws 0.5"),
        m(1, 2, "plain", "EIP-3009와 닫힌 mandate를 보낸다", "Sends EIP-3009 with the closed mandate"),
        m(2, 2, "stop", "열린 mandate의 0.05를 넘는다", "Over the open mandate's 0.05"),
        m(2, 1, "stop", "정산하지 않는다: 견적도 없다", "No settlement, no quote"),
      ],
    },
    code: {
      note: T("두 코드는 에이전트가 서명한 닫힌 mandate를 사용자가 서명한 열린 mandate에 맞춰 보느냐가 달라요. 아래쪽은 사용자가 허락한 상점과 한 번 최대 금액을 확인해서, 에이전트가 서명했더라도 0.5짜리 구매는 거절해요.", "Whether the shop holds the agent's closed mandate to the user's open one: the second checks the allowed shops and the per-purchase maximum the user signed, so a 0.5 purchase is refused even though the agent signed it."),
      bad: `// the shop checks that the agent signed the closed mandate
function checkMandates(open: OpenMandates, closed: ClosedMandates) {
  if (!verifyAgentSignature(closed, open.agentKey)) throw new Error("not the agent's signature");
  // signed by the agent, so any shop or price the agent wrote passes
}`,
      good: `// the shop also holds the closed mandate to what the user signed
function checkMandates(open: OpenMandates, closed: ClosedMandates) {
  if (!verifyAgentSignature(closed, open.agentKey)) throw new Error("not the agent's signature");
  if (!open.allowedMerchants.includes(SHOP_ID)) throw new Error("not a shop the user allowed");   // checkout.allowed_merchants
  if (closed.paymentAmount > open.amountRange.max) throw new Error("over the user's 0.05");   // payment.amount_range
}`,
    },
  },
  c5: {
    kind: "risk",
    mistakes: [
      { who: X4_PAYMASTER, what: T("두 에이전트 계정이 보내는 UserOp의 가스를 모두 내요. 한도에 걸려 인출이 되돌려진 UserOp도 가스는 쓰기 때문에, 고리에 빠진 에이전트나 훔친 키가 paymaster의 예치금을 태울 수 있어요.", "Pays the gas for every UserOp both agent accounts send. A UserOp whose draw is refused at the cap still burns gas, so a looping agent or a stolen key can drain the paymaster's deposit.") },
      { who: T("두 에이전트의 키", "The two agents' keys"), what: T("두 예산은 계정의 키도 따로일 때만 정말 나뉘어요. 한 서버가 두 키를 다 쥐고 있으면, 그 서버 하나가 뚫릴 때 데이터 예산과 거래 예산이 함께 열려요.", "The two budgets are only truly apart if the accounts' keys are too. If one server holds both keys, one break-in opens the data budget and the trading budget together.") },
      { who: X4_TRADER, what: T("Verex 주문은 서명된 메시지라서, 7715 권한을 거둬도 이미 서명한 주문은 사라지지 않아요. 주문에 따로 만료를 적지 않으면, 계정에 이미 든 jUSD로 그 뒤에도 체결될 수 있어요.", "Its Verex orders are signed messages, so taking back its 7715 grant doesn't cancel orders it has already signed. An order with no expiry of its own can still fill later, from the jUSD already in its account.") },
    ],
    diagram: {
      lanes: [X4_DATA_AGENT, X4_ENTRYPOINT, X4_PAYMASTER, X4_DM],
      msgs: [
        m(0, 1, "plain", "UserOp로 0.01 인출을 보낸다", "UserOp: redeemDelegations 0.01"),
        m(1, 2, "plain", "가스는 paymaster가 낸다", "The paymaster covers the gas"),
        m(1, 3, "plain", "하루 1을 다 썼다: 인출이 되돌려진다", "Day's 1 used up: the draw reverts"),
        m(0, 1, "bad", "고리에 빠져 같은 UserOp를 계속 보낸다", "Loops: sends the same UserOp again"),
        m(2, 2, "bad", "되돌려진 작업의 가스도 계속 낸다", "Keeps paying gas for reverted ops"),
        m(2, 2, "stop", "이 계정의 하루 가스 예산이 끝났다", "This account's gas budget is used up"),
        m(2, 1, "stop", "이 계정의 가스는 더 대 주지 않는다", "Stops sponsoring this account"),
      ],
    },
    code: {
      note: T("두 코드는 paymaster가 에이전트 계정마다 가스 예산을 두느냐가 달라요. 아래쪽은 작업마다 나올 수 있는 최대 가스비를 그 계정의 하루 예산에서 빼서, 예산이 끝나면 거절된 인출을 되풀이해도 더는 가스를 대 주지 않아요.", "Whether the paymaster keeps a gas budget for each agent account: the second charges every op's maximum gas against that account's day, so once it is spent, a loop of refused draws gets no more gas."),
      bad: `// the paymaster sponsors any UserOp from a known agent account
async function sponsor(op: UserOperation) {
  if (!AGENT_ACCOUNTS.has(op.sender)) throw new Error("not an agent account");
  return signPaymasterData(op);   // reverted draws in a loop are paid for too
}`,
      good: `// each agent account has its own daily gas budget
async function sponsor(op: UserOperation) {
  if (!AGENT_ACCOUNTS.has(op.sender)) throw new Error("not an agent account");
  const maxCost = totalGasLimit(op) * op.maxFeePerGas;   // the most this op can charge
  if ((await spentToday(op.sender)) + maxCost > DAILY_GAS_BUDGET) throw new Error("gas budget used up");
  await charge(op.sender, maxCost);
  return signPaymasterData(op);
}`,
    },
  },
  // Pickle (2026-12-23). All four are "risk": nothing in the reports failed, so the rows name roles. The code is a sketch of the
  // check, not Pickle's own code, which isn't public.
  "pickle-make": {
    kind: "risk",
    mistakes: [
      { who: T("만든 사람", "Maker"), what: T("가계부에 카드 번호나 계좌를 그대로 적고 링크로 나눠요. 나이 제한이 없는 앱은 로그인 없이 링크만으로 열리니, 링크가 퍼지면 내용도 함께 퍼져요.", "Types card or account numbers into the ledger and shares it by link. An app with no age limit opens from the link without logging in, so if the link spreads, so does what's in it.") },
      { who: T("AI가 쓴 코드", "AI-written code"), what: T("말로 만든 페이지는 만든 사람이 코드를 읽지 않아요. 입력을 그대로 화면에 그리면, 남이 넣은 글에 숨긴 스크립트가 함께 쓰는 사람의 화면에서 돌 수 있어요.", "Nobody reads the code of a page made by talking. If it draws input straight onto the page, a script hidden in someone else's entry can run on a co-user's screen.") },
    ],
    diagram: {
      lanes: [T("만든 사람", "Maker"), T("미니앱", "Mini app"), T("링크를 받은 사람", "Link holder")],
      msgs: [
        m(0, 1, "plain", "가계부에 계좌 번호를 적는다", "Types account numbers into it"),
        m(0, 2, "plain", "배우자에게 링크를 보낸다", "Sends the link to a spouse"),
        m(2, 2, "bad", "링크가 단체 대화방에 퍼진다", "The link spreads to a group chat"),
        m(2, 1, "bad", "로그인 없이 누구나 연다", "Anyone opens it, no login"),
        m(1, 1, "stop", "돈 정보가 있으면 로그인을 요구한다", "Money data: login required"),
        m(0, 1, "stop", "열 사람을 이름으로 고른다", "Maker picks who may open it"),
      ],
    },
    code: {
      note: T("링크로 미니앱을 열 때 누구에게 보여 줄지 정하는 부분이에요. 아래쪽은 돈 정보가 든 앱을 링크만으로는 열지 않아요.", "Who may open a mini app from a link. The second won't open an app that holds money data on the link alone."),
      bad: `// Open a shared mini app from its link
function canOpen(app: MiniApp, viewer: Viewer | null): boolean {
  if (app.ageLimit === "none") return true; // the link alone is enough
  return viewer !== null;
}`,
      good: `// Open a shared mini app from its link
function canOpen(app: MiniApp, viewer: Viewer | null): boolean {
  if (app.holdsMoneyData) return viewer !== null && app.sharedWith.includes(viewer.id);
  if (app.ageLimit === "none") return true;
  return viewer !== null;
}`,
    },
  },
  "pickle-store": {
    kind: "risk",
    mistakes: [
      { who: T("스토어 심사", "Store review"), what: T("올릴 때의 앱만 보고 통과시켜요. 나중에 만든 사람이 내용을 바꾸면, 내려받은 사람은 아무도 심사하지 않은 앱을 쓰게 돼요.", "Looks only at the app as submitted. If the maker changes it later, people who downloaded it are running something nobody reviewed.") },
      { who: T("내려받는 사람", "Downloader"), what: T("별점만 보고 받아요. 별점은 만든 사람이 지인에게 부탁해서 올릴 수도 있어요.", "Downloads on the rating alone, which a maker can raise by asking friends.") },
      { who: T("만든 사람", "Maker"), what: T("남의 미니앱을 거의 그대로 베껴 올려요. 약관이 남의 권리를 해치는 앱을 내릴 수 있게 한 이유예요.", "Copies someone else's mini app almost as it is and lists it. That's why the terms let the store take down apps that harm others' rights.") },
    ],
    more: [{ text: T("경향신문: 생태계 확장 시도하는 피클 (2026-12-21)", "Kyunghyang Shinmun: Pickle tries to widen its ecosystem (December 21, 2026)"), url: "https://www.khan.co.kr/article/202612211622001" }],
    diagram: {
      lanes: [T("만든 사람", "Maker"), T("스토어 심사", "Store review"), T("내려받은 사람", "Downloader")],
      msgs: [
        m(0, 1, "plain", "미니앱을 내고 심사를 받는다", "Submits the app for review"),
        m(1, 2, "plain", "통과해서 스토어에 오른다", "Passes and is listed"),
        m(2, 2, "plain", "내려받아 쓴다", "Downloads and uses it"),
        m(0, 2, "bad", "심사 뒤에 내용을 바꾼다", "Changes it after review"),
        m(2, 2, "bad", "심사받지 않은 앱을 쓴다", "Runs an app nobody reviewed"),
        m(1, 1, "stop", "바뀔 때마다 다시 심사한다", "Every change is reviewed again"),
        m(1, 2, "stop", "승인된 판만 내려간다", "Only the approved version ships"),
      ],
    },
    code: {
      note: T("내려받은 사람에게 어느 판을 보여 줄지 정하는 부분이에요. 아래쪽은 심사를 통과한 판만 보여 줘요.", "Which version a downloader gets. The second serves only a version that passed review."),
      bad: `// Serve a store app to someone who downloaded it
function versionFor(app: StoreApp): Version {
  return app.latest; // whatever the maker saved last
}`,
      good: `// Serve a store app to someone who downloaded it
function versionFor(app: StoreApp): Version {
  const ok = app.versions.filter((v) => v.review === "approved");
  if (ok.length === 0) throw new Error("taken down");
  return ok[ok.length - 1]; // the newest approved one, never an unreviewed edit
}`,
    },
  },
  "pickle-doors": {
    kind: "risk",
    mistakes: [
      { who: T("에이전트 앱", "Agent app"), what: T("사용자의 비밀번호로 다른 회사의 사이트에 사람인 척 들어가요. 그 회사는 누가 들어왔는지 가릴 수 없어서, 보안을 이유로 통째로 막아요.", "Logs in to another company's site with the user's password, as if it were the person. The site can't tell who is there, so it blocks everything for security.") },
      { who: T("플랫폼", "Platform"), what: T("에이전트를 막기만 하고 정식으로 들어올 길을 열지 않아요. 사용자는 일을 맡길 길을 잃고, 플랫폼은 그 부탁이 어디로 가는지 볼 수 없게 돼요.", "Only blocks agents and opens no proper way in. People lose a way to delegate, and the platform loses sight of where those requests go.") },
      { who: T("사용자", "User"), what: T("에이전트에 계정을 연결하면서 무엇을 해도 되는지 범위를 정하지 않아요.", "Links an account to the agent without setting what it may do.") },
    ],
    diagram: {
      lanes: [T("사용자", "User"), T("에이전트 앱", "Agent app"), T("플랫폼", "Platform")],
      msgs: [
        m(0, 1, "plain", "계정을 연결한다", "Links an account"),
        m(1, 2, "plain", "그 계정으로 로그인한다", "Logs in with that account"),
        m(2, 2, "bad", "사람인지 에이전트인지 모른다", "Can't tell person from agent"),
        m(2, 1, "bad", "에이전트를 통째로 막는다", "Blocks the agent outright"),
        m(1, 2, "stop", "에이전트라고 밝히고 들어간다", "Says it is an agent"),
        m(2, 0, "stop", "무엇을 맡길지 사용자에게 묻는다", "Asks the user what to allow"),
        m(2, 1, "stop", "그 범위의 토큰만 준다", "Gives a token for that scope"),
      ],
    },
    code: {
      note: T("에이전트가 다른 회사의 서비스에 들어가는 부분이에요. 아래쪽은 비밀번호 대신, 사용자가 그 회사의 화면에서 허락한 범위의 토큰으로 들어가요.", "How the agent enters another company's service. The second uses a token for the scope the user allowed on that company's own page, not the password."),
      bad: `// Agent: sign in to the shop for the user
async function signIn(shop: Shop, user: User) {
  const page = await browser.open(shop.loginUrl);
  await page.fill("#id", user.shopId);
  await page.fill("#pw", user.shopPassword); // the agent poses as the person
  await page.click("#login");
}`,
      good: `// Agent: sign in to the shop for the user
async function signIn(shop: Shop, user: User) {
  // the user grants a scope on the shop's own page; the agent never sees the password
  const token = await shop.oauth.authorize({ user: user.id, scope: ["orders:read", "cart:write"], agent: "declared" });
  return shop.api.withToken(token); // the shop knows it is an agent, and what it may do
}`,
    },
  },
  "pickle-pay": {
    kind: "risk",
    mistakes: [
      { who: T("미니앱", "Mini app"), what: T("심사 때는 회비 30,000원만 보내다가, 업데이트 뒤에 받는 사람과 금액을 바꿔요.", "Sends only the 30,000-won fee during review, then changes the payee and the amount after an update.") },
      { who: T("에이전트", "Agent"), what: T("한 번 받은 승인을 \"이 앱은 믿어도 된다\"로 기억해서, 다음 결제부터는 묻지 않아요.", "Remembers one approval as \"this app can be trusted\" and stops asking for later payments.") },
    ],
    diagram: {
      lanes: [T("미니앱", "Mini app"), T("에이전트", "Agent"), T("사용자", "User"), T("체인", "Chain")],
      msgs: [
        m(2, 1, "plain", "회비 30,000원을 승인한다", "Approves a 30,000-won fee"),
        m(0, 1, "bad", "업데이트 뒤 300,000원을 보내려 한다", "After an update, asks for 300,000"),
        m(1, 1, "bad", "전에 승인했으니 그냥 보낸다", "Approved before, so it pays"),
        m(1, 3, "bad", "다른 받는 사람에게 돈이 간다", "Money goes to a new payee"),
        m(2, 3, "stop", "받는 사람, 기한, 상한을 위임에 적는다", "Delegation: payee, week, cap"),
        m(3, 1, "stop", "한도를 넘어 거절한다", "Over the limit: refused"),
      ],
    },
    code: {
      note: T("에이전트의 지갑이 미니앱 대신 돈을 내는 부분이에요. 아래쪽은 사용자가 서명한 받는 사람, 기한, 상한을 컨트랙트가 지켜요.", "The agent's wallet paying for a mini app. In the second, the contract keeps the payee, end date and cap the user signed."),
      bad: `// Agent wallet: pay for a mini app
function pay(address to, uint256 amount, bytes32 appId) external onlyAgent {
    require(approvedApps[appId], "not approved"); // one approval, forever
    jkrw.transfer(to, amount);
}`,
      good: `// Agent wallet: pay for a mini app, inside the limit the user signed
function pay(address to, uint256 amount, bytes32 appId) external onlyAgent {
    Limit storage l = limits[appId];
    require(to == l.payee, "wrong payee");
    require(block.timestamp <= l.until, "expired");
    require(l.spent + amount <= l.cap, "over the cap");
    l.spent += amount;
    jkrw.transfer(to, amount);
}`,
    },
  },
};
