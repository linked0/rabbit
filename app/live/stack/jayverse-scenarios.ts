import type { Txt } from "./std";
import type { JvId } from "./jayverse";

// Jayverse Ecosystem 의 시나리오 탭 (jay, 2026-12-10, alice docs/tasks/plan-rabbit-ecosystem-scenarios.md).
// 패널 맨 위 탭 `Detail | UMA | Agent Team | Human Proof | x402 Combos | MPP Data | ACP Checkout | (데모 다섯: jayverse-demos.ts) | CRE | Issuer · STO | JBacked | Connector | Won Abroad | Proof | Security | Duet | On-call` (Payment Stack 탭은 2026-12-14 레일의 Protocol Stacks 로 옮겼다 — app/live/protocols/payments). 시나리오 탭을 열면 지도에서 그 시나리오가 지나는 칸과 선만 켜지고,
// 패널에는 단계가 순서대로 나온다. 지도 데이터(jayverse.ts)와 따로 둔다 — 시나리오를 더하는 일은 이 파일만 고치면 된다.
//
// **글은 이상적인 생태계를 그린다** (jay, 2026-12-10: "I just want the scenario descriptions that assume the ideal Jayverse
// ecosystem that I will implement later" → "drop the chips"). 그래서 단계에 상태 칩, "today", "needs" 가 없다.
// 2026-12-14 jay: "Remove Scenario 1 to 3 and change Case to UMA that should be always enabled, change Make Scenario 4 to
// Agent Team" — S1(카드 → Sepolia의 JYVE), S2(에이전트가 대신 거래), S3(x402 데이터 구매)를 뺐다. 글은 git 기록과 alice plan §2 에 남아 있다.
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
  id: string; // "team" / 사례는 "verex-mislabel" 처럼
  tabLabel?: string; // 패널 탭에 보이는 이름 (영어, 두 언어 공통) — 시나리오만
  title: Txt;
  summary: Txt;
  box?: JvId; // 사례일 때만: 속한 칸. 시나리오에는 없다
  boxName?: Txt; // 제목 앞에 붙는 짧은 이름 — 사례는 칸("Verex · The mislabeled wallet"), Flow 는 프로토콜("AP2 · …")
  basedOn?: { text: Txt; url?: string }; // 사례일 때만: 바탕이 된 실제 사건과 출처
  steps: JvStep[];
};

const OWNER: Txt = { ko: "소유자", en: "Owner" };
const RESEARCH: Txt = { ko: "조사 에이전트", en: "Research agent" };

export const SCENARIOS: JvScenario[] = [
  {
    id: "team",
    tabLabel: "Agent Team", // jay, 2026-12-14: "change Make Scenario 4 to Agent Team"
    title: { ko: "에이전트 팀이 포지션 하나를 함께 굴린다", en: "A team of agents works one position" },
    summary: {
      ko: "역할이 다른 에이전트 다섯(조사, 매수, 위험 감시, 매도, 보고)이 소유자의 계정 하나로 포지션 하나를 굴려요. 저마다 역할에 맞게 제한된 키를 갖고, 소유자는 다른 에이전트를 멈추지 않고 키 하나만 거둘 수 있어요.",
      en: "Five agents (research, buyer, risk guard, seller and reporter) work one position on an account the owner owns. Each holds its own key, limited to its role, and the owner can take any one key back without stopping the others.",
    },
    // 지도에서는 에이전트 단계가 모두 같은 칸 "자율 에이전트"를 켠다 — 어느 역할인지는 actor 로 패널에 적는다.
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
  // Human Proof (jay, 2026-12-15: DSRV 의 DEP 프로토콜 합류 기사를 붙이고 "add this to ecosystem"). 1~3단계는 실제 DEP 의 방식, 4~6단계는
  // Jayverse 가 쓴다면의 설계다. 출처(2026-12-15 확인):
  // - DEA 보도자료 https://prtimes.jp/main/html/rd/p/000000350.000047612.html — 7월 메인넷, 11-30 제네시스 활성화, 최대 24사, 참여사 이름,
  //   "操作の記録そのものは端末の外に送られず、送られるのは個人を特定しない判定結果だけ".
  // - Asia Business Daily https://www.asiae.co.kr/en/article/stock-disclosure/2026121508013847605 — 자체 밸리데이터와 가스 토큰, 광고 · AI 학습 데이터 쓰임.
  // - Edaily https://en.edaily.co.kr/news/eda202612155164/ — 점수를 체인에 남기고 서비스가 그 점수를 읽는다.
  // 판정의 정확도를 밝힌 자료는 못 찾았다. 모두 회사 발표에 기댄 것이라 공개 페이지에도 그렇게 적는다.
  {
    id: "human",
    tabLabel: "Human Proof",
    title: { ko: "봇이 아니라 사람인지 확인한다", en: "Check that it is a person, not a bot" },
    summary: {
      ko: "DEP Protocol은 이름이나 얼굴을 묻지 않고, 휴대폰을 쓰는 습관으로 사람인지 가려서 그 결과를 체인에 남겨요. DSRV 같은 밸리데이터들이 그 체인을 지켜요. 앞의 세 단계는 DEP가 실제로 하는 일이고, 뒤의 세 단계는 Jay Chat이 그 결과를 쓴다면 어떻게 될지 그려 본 설계예요.",
      en: "DEP Protocol asks for no name or face. It tells whether someone is human from how they use their phone and records the result on chain, and validators such as DSRV keep that chain running. The first three steps are what DEP does; the last three are a design for how Jay Chat could use the result.",
    },
    basedOn: { text: { ko: "DEA 보도자료, 2026-12-15 (일본어)", en: "DEA press release, 2026-12-15 (in Japanese)" }, url: "https://prtimes.jp/main/html/rd/p/000000350.000047612.html" },
    steps: [
      { path: ["visitors"], title: { ko: "평소처럼 휴대폰을 쓴다", en: "Use the phone as usual" },
        what: { ko: "휴대폰이 평소의 조작을 보고 사람이 쓰는 것인지 판정해요. 조작 기록은 휴대폰 밖으로 나가지 않아요.", en: "The phone looks at everyday use and judges whether a person is behind it. The record of that use never leaves the phone." } },
      { path: ["visitors", "dep"], title: { ko: "결과만 체인으로 보낸다", en: "Only the result goes on chain" },
        what: { ko: "누구인지 알 수 없는 판정 결과만 DEP 체인에 기록돼요. 그래서 다른 서비스도 같은 결과를 확인할 수 있어요.", en: "Only a result that identifies no one is recorded on the DEP chain, so other services can check the same result." } },
      { path: ["dsrv", "dep"], actor: { ko: "DSRV", en: "DSRV" }, title: { ko: "검증하고 블록에 담는다", en: "Verify it and put it in a block" },
        what: { ko: "최대 24곳의 제네시스 밸리데이터가 거래를 검증하고 블록을 만들어요. 이들이 지키는 것은 기록이에요. 판정이 맞았는지까지 보증하지는 않아요.", en: "Up to 24 genesis validators verify transactions and produce blocks. What they protect is the record; they do not vouch that the judgment itself was right." } },
      { path: ["dep", "chat"], actor: { ko: "Jay Chat", en: "Jay Chat" }, title: { ko: "결과를 읽는다", en: "Read the result" },
        what: { ko: "Jay Chat은 질문마다 Claude를 부르는 비용이 들어서 봇이 몰리면 하루 상한이 금방 차요. 그래서 답하기 전에 사람 판정 결과를 읽어요.", en: "Every question costs Jay Chat a Claude call, so a swarm of bots would use up the daily cap quickly. Before answering, it reads the human-check result." } },
      { path: ["chat", "llm"], actor: { ko: "Jay Chat", en: "Jay Chat" }, title: { ko: "점수에 맞춰 답한다", en: "Answer according to the score" },
        what: { ko: "사람일 가능성이 높으면 평소처럼 답해요. 낮으면 막지 않고 질문 수만 줄여요. 점수는 틀릴 수 있어서, 막아 버리면 진짜 사람도 쫓겨나요.", en: "A high score gets normal service. A low score is not blocked, only given fewer questions: the score can be wrong, and blocking would turn away real people too." } },
      { path: ["kyc"], title: { ko: "신원이 필요하면 KYC로 간다", en: "When identity matters, use KYC" },
        what: { ko: "사람이라는 것과 누구인지는 다른 문제예요. 토큰증권처럼 신원이 필요한 일에는 KYC 자격 증명을 따로 받아야 해요.", en: "Being a person and being a particular person are different questions. Work that needs identity, such as tokenized securities, still needs a KYC credential." } },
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
      ko: "서울경제TV 보도에 따르면, 잘못 붙은 지갑 이름표 하나가 예측시장을 4센트에서 53센트로 올렸다가 다시 떨어뜨렸고, 뒤따른 이의는 UMA 토큰 보유자들의 투표로 넘어갔어요. 이 사례는 그 이야기를, 이런 상황에 대비해 만든 Verex에서 재연해요.",
      en: "As reported by 서울경제TV, a wrong wallet label once sent a prediction market from 4 cents to 53 cents and back, and the dispute that followed went to a vote of UMA token holders. This case replays the story on a Verex built to handle it.",
    },
    // 숫자(4 · 53 · 3센트)는 jay 가 영상을 요약한 글에서 왔고, 두 번째 출처 둘이 같은 숫자를 적는다(2026-12-23 확인):
    // Analytics Insight https://www.analyticsinsight.net/news/polymarket-traders-dispute-usd-21m-satoshi-bet-after-arkham-wallet-error
    // CoinGabbar https://www.coingabbar.com/en/polymarket-satoshi-bitcoin-bet-why-is-21-million-in-dispute
    // 두 기사 모두 12월 9일까지 UMA 투표 결과가 나오지 않았다고 해서, 요약은 "투표로 넘어갔다"까지만 말한다.
    basedOn: { text: { ko: "서울경제TV 보도, 2026-12-10", en: "As reported by 서울경제TV, 2026-12-10" }, url: "https://www.youtube.com/watch?v=Jso0YHY_qww" },
    steps: [
      { path: ["verex"], title: { ko: "시장이 열린다", en: "A market opens" },
        what: { ko: "Verex가 온체인 사건에 대한 예/아니오 질문을 올려요. 규칙에는 기준이 되는 출처와, 그 출처가 틀렸을 때 어떻게 되는지가 적혀 있어요. YES는 4센트예요.", en: "Verex lists a yes-or-no question about an on-chain event. Its rules name the source that counts and say what happens if that source is wrong. YES trades at 4 cents." } },
      { path: ["agent", "verex"], title: { ko: "잘못 붙은 이름표", en: "A wrong label" },
        what: { ko: "분석 회사가 어떤 지갑에 유명한 지갑이라는 이름표를 붙이자 YES가 53센트까지 올라요. 뉴스로 거래하는 에이전트는 사기 전에 그 출처가 얼마나 믿을 만한지부터 확인해요.", en: "An analytics firm labels a wallet as the famous one, and YES climbs to 53 cents. An agent that trades on news checks how reliable the source is before it buys." } },
      { path: ["verex"], title: { ko: "이름표가 철회된다", en: "The label is withdrawn" },
        what: { ko: "회사가 이름표를 거두고, 폴리마켓이 규칙을 분명히 한 지 30분쯤 뒤 YES는 3센트를 조금 넘는 값까지 떨어져요.", en: "The firm takes the label back, and about 30 minutes after Polymarket clarifies its rule, YES is just above 3 cents." } },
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
// Duet 의 몫은 공개 보도에 맞춘다: 연결된 앱을 살피고, 아침 브리핑을 보내고, 민감한 메시지나 결제 전에는 묻는다. 거래 시나리오에서
// Duet 은 규칙 초안만 만들고 사는 일은 Jayverse 의 트레이딩 에이전트에게 맡기는데, 이건 우리 설계다(claude.com/duet 에는 매매 이야기가 없다).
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
        what: { ko: "Duet은 이슈를 올리기 전에 물어요. 소유자가 Slack에서 좋다고 답해요.", en: "Duet asks before it files the issue; the owner says yes in Slack." } },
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
      ko: "열린 Verex 시장에 영향을 주는 소식이 Slack에 올라와요. Duet이 기준값 규칙 초안을 만들어 소유자에게 묻고, Duet 자신은 거래하지 않아요. 승인된 규칙은 트레이딩 에이전트에게 가고, 에이전트가 권한 한도 안에서 사며, 체결은 다음 브리핑에 나와요.",
      en: "News that bears on an open Verex market appears in Slack. Duet drafts a threshold rule and asks the owner; Duet itself never trades. The approved rule goes to the Trading Agent, which buys inside its mandate, and the fills show up in the next brief.",
    },
    basedOn: DUET_SOURCE,
    steps: [
      { path: ["slack"], title: { ko: "Slack에 소식이 올라온다", en: "News in Slack" },
        what: { ko: "누군가 열린 Verex 시장과 관련된 기사를 채널에 공유해요.", en: "Someone shares an article in a channel that bears on an open Verex market." } },
      { path: ["slack", "duet"], title: { ko: "Duet이 이어 본다", en: "Duet connects it" },
        what: { ko: "Duet이 그 메시지를 알아채고, 어느 시장과 이어지는지 브리핑에 적어요.", en: "Duet notices the message and notes in the brief which market it bears on." } },
      { path: ["duet"], title: { ko: "규칙 초안을 만든다", en: "Draft a rule" },
        what: { ko: "트레이딩 에이전트용 기준값 규칙 초안을 만들어요. 예: YES가 0.50 아래면 한 번에 5 jUSD, 많아야 두 번. Duet 자신은 거래하지 않아요.", en: "It drafts a threshold rule for the Trading Agent, for example: buy YES below 0.50, 5 jUSD a time, at most twice. Duet itself never trades." } },
      { path: ["slack", "duet"], actor: OWNER, title: { ko: "승인한다", en: "Approve" },
        what: { ko: "소유자가 Slack에서 좋다고 하기 전에는 아무 일도 일어나지 않아요.", en: "Nothing happens until the owner says yes in Slack." } },
      { path: ["duet", "rabbit", "agent"], title: { ko: "규칙이 에이전트에게 간다", en: "The rule reaches the agent" },
        what: { ko: "승인된 규칙이 포털의 규칙 API를 거쳐 트레이딩 에이전트에 걸려요.", en: "The approved rule goes through the portal's rules API to the Trading Agent." } },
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
// 2026-12-14 jay: "rmove Flow1 and Flow4 and chang the remaing Flows to proper name you wish" — AP2(Flow 1)와 미래 · AP2 + x402
// (Flow 4)를 뺐고, 남은 둘은 탭 이름이 MPP Data · ACP Checkout 이다. 아래 AP2 메모는 그 흐름을 쓸 때 읽은 스펙 기록으로 남긴다.
// 단계는 각 프로토콜의 공개 스펙을 따르고(2026-12-11 읽음), 어느 칸이 어느 역할인지만 Jayverse 의 설계다.
// - AP2 v0.2(2026-04-28): mandate 는 Checkout Mandate 와 Payment Mandate(열린 · 닫힌 단계). 상점이 체크아웃 JWT 에 먼저 서명하고,
//   사용자(또는 사람이 없는 흐름에서는 에이전트)가 그 해시에 묶인 닫힌 mandate 에 서명한다. 역할: 쇼핑 에이전트 · 자격 증명 제공자 ·
//   상점 · 상점 결제 처리사 · 믿을 수 있는 화면(Trusted Surface). https://ap2-protocol.org/ap2/flows/
// - MPP(2026-03-18, Stripe + Tempo): 402 + `WWW-Authenticate: Payment` → `Authorization: Payment` → 200 + `Payment-Receipt`.
//   Stripe 카드 수단은 Shared Payment Token(최소 0.50 USD), 스테이블코인은 Tempo 의 USDC.e. https://docs.stripe.com/payments/machine/mpp
// - ACP(2025-09-29, OpenAI + Stripe): POST /checkout_sessions → 수정 → …/complete. 토큰은 Stripe Shared Payment Token
//   (usage_limits: 금액 · 통화 · 만료, 판매자 프로필). 판매자는 끝까지 merchant of record. https://www.agenticcommerce.dev/docs/reference/checkout
// - 미래 · AP2 + x402 (jay, 2026-12-11: "Future: AP2 + x402 | 7702 | AP2 (+ 7715) | x402 | shop"): 계정 7702, 권한 AP2 + ERC-7715,
//   결제 x402, 판매자 상점. AP2 의 A2A x402 확장(https://github.com/google-agentic-commerce/a2a-x402)을 따르는 설계이고 아직 만들지
//   않았다. 인출은 지금의 쇼핑 에이전트처럼 ERC-7710 redeemDelegations, 결제와 정산은 S3 의 x402 그대로다. 새 선은 필요 없다.
const USER: Txt = { ko: "사용자", en: "User" };

export const FLOWS: JvScenario[] = [
  {
    id: "flow-mpp",
    tabLabel: "MPP Data", // jay, 2026-12-14: "chang the remaing Flows to proper name you wish" — 에이전트가 데이터를 요청마다 산다
    boxName: { ko: "MPP", en: "MPP" },
    title: { ko: "에이전트가 요청마다 값을 낸다", en: "The agent pays per request" },
    summary: {
      ko: "사용자가 에이전트에게 하루 데이터 예산을 줘요. 상점 API는 값을 안 낸 요청에 402 챌린지로 답하고, 에이전트는 사용자의 카드로 만든 Shared Payment Token으로 값을 내고 다시 요청해요. 상점은 영수증과 함께 데이터를 돌려줘요. MPP는 x402의 402 방식을 여러 결제 수단으로 넓힌 것이라, 같은 챌린지에 Stripe 카드와 Tempo의 USDC.e를 함께 내놓을 수 있어요.",
      en: "A user gives the agent a daily data budget. The shop's API answers an unpaid request with a 402 challenge, and the agent pays with a Shared Payment Token made from the user's card and asks again. The shop returns the data with a receipt. MPP takes the 402 idea of x402 to many payment methods, so one challenge can offer a card through Stripe and USDC.e on Tempo side by side.",
    },
    basedOn: { text: { ko: "MPP 초안과 Stripe 문서 기준, 2026-03-18 공개", en: "Follows the MPP draft and Stripe's docs; launched 2026-03-18" }, url: "https://docs.stripe.com/payments/machine/mpp" },
    steps: [
      { path: ["visitors", "rabbit", "agent"], actor: USER, title: { ko: "예산을 정한다", en: "Set a budget" },
        what: { ko: "사용자가 에이전트에게 상점의 시장 데이터에 하루 5 USD까지 쓰게 해요.", en: "The user lets the agent spend up to 5 USD a day on market data from the shop." } },
      { path: ["agent", "shop"], title: { ko: "값 없이 묻는다", en: "Ask without paying" },
        what: { ko: "에이전트가 결제 없이 상점의 호가 스냅숏 API를 불러요.", en: "The agent calls the shop's order-book snapshot API with no payment attached." } },
      { path: ["agent", "shop"], title: { ko: "402 챌린지를 받는다", en: "Get a 402 challenge" },
        what: { ko: "상점이 402 Payment Required와 WWW-Authenticate: Payment 챌린지로 답해요. 값은 0.50 USD이고, 받는 수단은 Stripe를 통한 카드나 Tempo의 USDC.e예요.", en: "The shop answers 402 Payment Required with a WWW-Authenticate: Payment challenge: 0.50 USD, payable by card through Stripe or in USDC.e on Tempo." } },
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
    tabLabel: "ACP Checkout", // 같은 요청 — Jay Chat 안의 ACP 체크아웃으로 jUSD 를 산다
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
];

// Issuer · STO 탭 (jay, 2026-12-15: 한 핀테크 연구실 학부생의 연구 · 저장소 목록 — 스테이블코인 발행사의 블랙리스트 · 동결 권한,
// 동결 절차의 Commit-Reveal 대 ZKP(Circom) 비용 비교, 원화 스테이블코인 발행사(멀티시그), 토큰증권 백오피스(명부 + 온체인 잔고 →
// 배당), 주문 · 체결 · T+2 결제 — 를 보고 "직접 구현보다는 ecosystem에 흐름상 플로우 추가해서 어떻게 동작하는지 머리로 이해하는게
// 나을 듯해" → "여기에 박스도 만들고 그 시나리오 테이블에 연계된 시나리오를 설명해줘"). Duet 처럼 목록 탭이고 흐름 다섯. 모두 설계다.
// 계획 문서: alice docs/tasks/ 의 Task 마스터(#5004). 사실 확인(2026-12-15, 원문을 읽은 것):
// - Groth16 검증: 페어링 precompile 34,000 × k + 45,000 가스(EIP-1108) — snarkjs 검증기는 4쌍이라 181,000, 공개 입력 하나에
//   ECMUL + ECADD 6,150 더. 커뮤니티 정리는 207,700 + 7,160 × 입력 수. https://eips.ethereum.org/EIPS/eip-1108 ,
//   https://hackmd.io/@Orbiter-Research/S1nat__m0 . 검증기는 `snarkjs zkey export solidityverifier` 로 만든다(github.com/iden3/snarkjs).
// - commit-reveal 의 대표 예는 ENS 등록(멤풀에서 가로채기 막기, 커밋 뒤 최소 60초) https://docs.ens.domains/registry/eth —
//   여기서는 가로채기가 아니라 **나중의 검증**에 쓴다(동결 순간 명령의 해시를 남기고, 사건이 끝나면 공개).
// - W3C VC Data Model 2.0 권고안 2025-05-15 https://www.w3.org/TR/vc-data-model-2.0/
// - USDC: Blacklistable(blacklister 역할, blacklist/unBlacklist) — 묶인 주소는 보내기 · 받기 모두 막히고, 잔액을 없애는 함수는 없다
//   (github.com/circlefin/stablecoin-evm, 메인넷 구현 FiatTokenV2_2). USDT: addBlackList · removeBlackList · destroyBlackFunds 모두 onlyOwner,
//   보내기만 막는다, owner 는 3-of-6 MultiSigWallet(etherscan 0xdAC17F95…1ec7 · 0xC6CDE7C3…a828, 2026-12-15 eth_call).
// - 동결 직전 유출: USDT 제재 주소의 7.3% 이상, USDC 의 18.7% 가 동결 시점에 이미 0. USDT 멀티시그의 제안 → 실행 틈에서 116건,
//   중간값 5.3시간(Wu et al., arXiv 2603.27739, 2026 preprint — 발행사 공식 자료 아님). 116건은 1,000달러 이상이면서 주소 자산의
//   10% 이상이 빠져나간 경우이고, 대상이 제안을 보고 옮겼다고는 논문이 말하지 않는다(2026-12-23 원문 확인).
// - GENIUS 법 Sec. 4(a)(6)(B): 법적 명령(동결 · 몰수 · 소각 · 이전 차단)을 따를 기술적 능력 https://www.govinfo.gov/content/pkg/BILLS-119s1582enr/html/BILLS-119s1582enr.htm
// - 한국 원화 스테이블코인: 「디지털자산업의 혁신과 이용자 보호에 관한 법률」 정부안 2026-11-24 발표, 11-26 발의, 2026-12-14 현재 정무위
//   법안소위(fnnews https://www.fnnews.com/news/202612141056499320). 준비금 100% 이상 예치 · 신탁, 자기자본 50억 원, 은행 과반 컨소시엄부터.
//   발행사의 동결 의무는 법안에서 못 찾았다(FIU 의 2026-02 계획에만 "동결 · 소각 기능").
// - 예탁결제원: 모든 분산원장에 총량관리 노드로 참여(법률신문 2026-09-10 https://www.lawtimes.co.kr/news/articleView.html?idxno=226174),
//   기준일 소유자명세 → 발행회사가 명부 작성(전자증권법 제37조). 시행 2027-02-04(FSC https://www.fsc.go.kr/eng/pr010101/87834).
//   백오피스가 주소별 잔고를 명부와 맞춘다는 한국 자료는 못 찾았다 — 그 단계는 설계다.
// - 한국 주식 T+2, 이르면 2028년 T+1(2026-11-02 로드맵 초안, 서울신문 https://m.seoul.co.kr/news/economy/2026/11/02/20261102500159).
// - 원자적 DvP: 한국은행 Project Hangang 논문(2026-07-01) https://www.ecb.europa.eu/pub/pdf/sintra/ecb.forumcentbankpub2026_Shin_paper.en.pdf
const ISSUER_OPS: Txt = { ko: "발행사", en: "Issuer" };

export const ISSUER: JvScenario[] = [
  {
    id: "issuer-mint",
    boxName: { ko: "jKRW", en: "jKRW" },
    title: { ko: "원화가 들어오고 jKRW가 나간다 — 발행과 상환", en: "Won in, jKRW out: mint and redeem" },
    summary: {
      ko: "사용자가 원화를 은행 신탁 계좌에 넣으면 발행사가 입금을 확인하고 같은 양의 jKRW를 발행해요. 상환은 거꾸로, jKRW를 소각하고 원화를 돌려줘요. 하루가 끝나면 발행사는 체인 위 총발행량과 신탁 잔액이 같은지 맞춰 봐요.",
      en: "A user pays won into the bank trust account, and the issuer, once the deposit is confirmed, mints the same amount of jKRW. Redemption runs the other way: the jKRW is burned and the won goes back. At the end of each day the issuer checks that the supply on chain equals the trust balance.",
    },
    basedOn: { text: { ko: "USDC 같은 법정화폐 담보 스테이블코인의 발행 · 소각 구조를 따른 설계", en: "A design that follows how fiat-backed stablecoins such as USDC mint and burn" }, url: "https://github.com/circlefin/stablecoin-evm" },
    steps: [
      { path: ["visitors", "bank"], actor: USER, title: { ko: "원화를 넣는다", en: "Pay in won" },
        what: { ko: "KYC를 마친 사용자가 100만 원을 발행사의 신탁 계좌로 보내요. 계정에는 사용자의 지갑 주소가 묶여 있어요.", en: "A user who has passed KYC sends 1,000,000 won to the issuer's trust account. The account is tied to the user's wallet address." } },
      { path: ["bank", "issuer"], title: { ko: "입금을 확인한다", en: "Confirm the deposit" },
        what: { ko: "은행이 입금을 확인해 주면 발행사가 이 사용자 몫의 발행을 허락해요. 확인 전에는 아무것도 발행되지 않아요.", en: "Once the bank confirms the deposit, the issuer allows this user's mint. Nothing is minted before that." } },
      { path: ["bank", "oracle", "devnet"], title: { ko: "준비금을 체인에 적는다", en: "Put the reserve on chain" },
        what: { ko: "은행이 신탁 잔액에 서명하면 오라클이 서명을 확인하고 그 숫자를 피드 컨트랙트에 적어요. jKRW 컨트랙트는 이 숫자보다 많이 발행할 수 없고, 숫자가 한 시간 넘게 묵으면 아예 발행을 멈춰요.", en: "The bank signs its trust balance, and the oracle checks the signature and writes the number to a feed contract. The jKRW contract can't mint past that number, and stops minting if it is more than an hour old." } },
      { path: ["issuer", "devnet"], actor: ISSUER_OPS, title: { ko: "발행한다", en: "Mint" },
        what: { ko: "발행 권한을 가진 역할만 jKRW 컨트랙트의 mint를 부를 수 있어요. 1,000,000 jKRW가 사용자 주소로 발행돼요.", en: "Only a role with minting rights can call the jKRW contract's mint. 1,000,000 jKRW is minted to the user's address." } },
      { path: ["devnet", "wallet"], title: { ko: "지갑에 보인다", en: "It shows in the wallet" },
        what: { ko: "사용자의 Jayverse 지갑에 jKRW 잔고가 보여요. 이제 보내고, 결제하고, 증권 대금으로 쓸 수 있어요.", en: "The user's Jayverse wallet shows the jKRW balance. It can now be sent, spent, or used to pay for securities." } },
      { path: ["wallet", "devnet", "issuer"], actor: USER, title: { ko: "상환을 청한다", en: "Ask to redeem" },
        what: { ko: "사용자가 30만 jKRW를 상환하겠다며 발행사의 상환 주소로 보내요.", en: "The user sends 300,000 jKRW to the issuer's redemption address to redeem it." } },
      { path: ["issuer", "devnet"], actor: ISSUER_OPS, title: { ko: "소각한다", en: "Burn" },
        what: { ko: "발행사가 받은 30만 jKRW를 소각(burn)해요. 시장에 도는 jKRW가 그만큼 줄어요.", en: "The issuer burns the 300,000 jKRW it received, so that much less jKRW is in circulation." } },
      { path: ["issuer", "bank", "visitors"], title: { ko: "원화를 돌려준다", en: "Pay the won back" },
        what: { ko: "발행사가 은행에 지급을 지시하고, 30만 원이 사용자의 은행 계좌로 나가요.", en: "The issuer instructs the bank to pay, and 300,000 won goes to the user's bank account." } },
      { path: ["bank", "issuer"], title: { ko: "준비금을 맞춘다", en: "Match the reserve" },
        what: { ko: "하루가 끝나면 발행사가 체인 위 총발행량(totalSupply)과 신탁 잔액을 맞춰 보고 보고서를 내요. 신탁 잔액이 총발행량보다 모자라면 발행을 멈추고 원인부터 찾아요.", en: "At the end of the day the issuer compares the on-chain totalSupply with the trust balance and publishes the report. If the trust holds less than the supply, it stops minting and finds out why first." } },
    ],
  },
  {
    id: "issuer-freeze",
    boxName: { ko: "동결", en: "Freeze" },
    title: { ko: "동결 명령이 체인에 닿기까지", en: "A freeze order, from paper to chain" },
    summary: {
      ko: "해킹으로 빼돌린 돈이 jKRW로 바뀌어 한 주소에 있어요. 법원 명령이 오면 발행사가 확인하고, 서명자 둘의 승인으로 그 주소를 바로 묶어요. 묶인 돈을 어떻게 할지는 법원이 정하고, 그 결정에 따른 소각과 재발행은 더 많은 서명과 타임락을 거쳐요. 빨라야 하는 일과 되돌리기 어려운 일의 문턱을 다르게 둔 설계예요.",
      en: "Stolen money, swapped into jKRW, sits at one address. When a court order arrives, the issuer checks it and freezes the address at once with two signers' approval. The court decides what happens to the frozen money, and the burn and re-mint that follow take more signatures and a timelock. The design sets one bar for what must be fast and a higher one for what is hard to undo.",
    },
    basedOn: { text: { ko: "USDC(blacklist) · USDT(addBlackList, destroyBlackFunds)의 동결 함수와, 동결 직전의 자금 유출을 잰 연구(arXiv 2603.27739, 2026)를 바탕으로 한 설계", en: "A design based on the freeze functions of USDC (blacklist) and USDT (addBlackList, destroyBlackFunds) and a 2026 study measuring funds that escaped just before a freeze (arXiv 2603.27739)" }, url: "https://arxiv.org/abs/2603.27739" },
    steps: [
      { path: ["regulator", "issuer"], title: { ko: "명령이 온다", en: "The order arrives" },
        what: { ko: "법원이 한 주소의 jKRW를 묶으라고 명령해요. 명령에는 주소, 금액, 사건 번호가 적혀 있어요.", en: "A court orders the jKRW at one address to be frozen. The order names the address, the amount and the case number." } },
      { path: ["issuer"], actor: ISSUER_OPS, title: { ko: "범위를 확인한다", en: "Check the scope" },
        what: { ko: "발행사의 준법 담당이 명령이 진짜인지, 대상과 범위가 맞는지 확인하고 동결 트랜잭션 초안을 만들어요.", en: "The issuer's compliance officer checks that the order is genuine and that the target and scope are right, then drafts the freeze transaction." } },
      { path: ["signers", "issuer"], title: { ko: "빠르게 승인한다", en: "Approve fast" },
        what: { ko: "동결이 늦으면 그사이 돈이 빠져나가요. USDT의 3-of-6 멀티시그는 첫 서명자의 제안이 체인에 먼저 올라가요. 나머지 승인을 기다리는 동안(중간값 5.3시간) 대상 주소의 돈이 10% 넘게 빠져나간 일이 116건, 모두 7,370만 달러였어요. 그래서 jKRW는 서명을 체인 밖에서 모으고, 셋 중 둘이 모이면 완성된 트랜잭션 하나만 보내요.", en: "A slow freeze lets the money leave in the meantime. USDT's 3-of-6 multisig puts the first signer's proposal on chain, and while the other approvals were pending (median 5.3 hours), a tenth or more of the target's money left in 116 cases, $73.7M in all. So jKRW collects signatures off chain and sends one finished transaction once two of the three have signed." } },
      { path: ["signers", "relay", "devnet"], title: { ko: "주소를 묶는다", en: "Freeze the address" },
        what: { ko: "승인된 트랜잭션이 jKRW 컨트랙트의 동결 목록에 주소를 올려요. 대기 중인 동결을 보고 대상이 먼저 돈을 옮기지 못하게, 공개 대기열이 아닌 비공개 경로로 보내요. 이제 그 주소는 보내지도 받지도 못해요.", en: "The approved transaction adds the address to the jKRW contract's freeze list. It goes by a private route, not the public queue, so the target can't see the pending freeze and move the money first. From now on the address can neither send nor receive." } },
      { path: ["devnet", "wallet"], title: { ko: "지갑이 알린다", en: "The wallet says so" },
        what: { ko: "대상의 송금은 되돌려지고(revert), 다른 사용자가 이 주소로 보내려 하면 Jayverse 지갑의 서명 전 시뮬레이션이 실패를 미리 보여 줘요.", en: "The target's transfers revert, and when anyone else tries to send to the address, the Jayverse wallet's simulate-before-sign shows the failure in advance." } },
      { path: ["regulator", "issuer"], title: { ko: "법원이 정한다", en: "The court decides" },
        what: { ko: "재판이 끝나면 법원이 묶인 돈을 피해자에게 돌려주라고 정해요. 동결을 풀라는 결정이면 같은 빠른 길로 해제해요.", en: "When the case ends, the court orders the frozen money returned to the victim. If it orders a release instead, the same fast path lifts the freeze." } },
      { path: ["signers", "devnet"], title: { ko: "느린 길: 소각하고 다시 발행한다", en: "The slow path: burn and mint again" },
        what: { ko: "되돌리기 어려운 일이라 서명자 셋 모두의 승인을 받고 타임락(예: 48시간)을 기다려요. 그다음 동결된 잔액을 소각하고 같은 양을 피해자 주소로 발행해요. 기다리는 동안 누구나 대기 중인 실행을 볼 수 있어요.", en: "Because this is hard to undo, it takes all three signers and waits out a timelock (48 hours, say). Then the frozen balance is burned and the same amount is minted to the victim's address. Anyone can see the queued action while it waits." } },
    ],
  },
  {
    id: "issuer-proof",
    boxName: { ko: "검증", en: "Proof" },
    title: { ko: "동결을 나중에 검증하기 — commit-reveal 대 ZK 증명", en: "Checking a freeze later: commit-reveal vs a ZK proof" },
    summary: {
      ko: "동결 권한은 잘못 쓰일 수 있어요. 그래서 \"이 동결은 진짜 명령에 따른 것\"을 나중에 누구나 확인할 수 있게 남기는 방법이 둘 있어요. commit-reveal은 동결할 때 명령의 해시만 올리고 사건이 끝나면 명령을 공개해 맞춰 보게 해요. ZK 증명은 명령을 끝까지 감춘 채 \"정당한 명령이 있고 서명자들이 승인했다\"는 사실만 체인이 확인하게 해요. 앞의 것은 싸고 결국 다 드러나고, 뒤의 것은 비싸지만 끝까지 감춰요.",
      en: "A freeze power can be misused, so there are two ways to leave a record that anyone can later check: \"this freeze followed a real order\". Commit-reveal posts only a hash of the order at freeze time and publishes the order when the case ends, so anyone can compare. A ZK proof keeps the order hidden for good and lets the chain check just one fact: a valid order exists and the signers approved it. The first is cheap and everything comes out in the end; the second costs more and keeps the secret.",
    },
    basedOn: { text: { ko: "가스는 EIP-1108의 페어링 가격과 snarkjs Groth16 검증기 기준", en: "Gas from EIP-1108's pairing price and the snarkjs Groth16 verifier" }, url: "https://eips.ethereum.org/EIPS/eip-1108" },
    steps: [
      { path: ["issuer", "freezeproof"], actor: ISSUER_OPS, title: { ko: "명령의 지문을 만든다", en: "Fingerprint the order" },
        what: { ko: "발행사가 명령 문서, 대상 주소, 비밀 난수를 묶어 해시를 만들어요. 해시만 봐서는 대상도 사유도 알 수 없어요.", en: "The issuer hashes the order document, the target address and a secret random number together. The hash alone reveals neither the target nor the reason." } },
      { path: ["freezeproof", "signers", "devnet"], title: { ko: "commit: 동결과 함께 해시를 남긴다", en: "Commit: record the hash with the freeze" },
        what: { ko: "동결 트랜잭션이 그 해시를 함께 저장해요. 저장 칸 하나(약 2만 가스)가 더 들 뿐이라 비용이 거의 늘지 않아요.", en: "The freeze transaction stores the hash as well. That is one more storage slot (about 20,000 gas), so the cost barely changes." } },
      { path: ["regulator", "issuer"], title: { ko: "reveal: 사건이 끝나면 공개한다", en: "Reveal: publish when the case ends" },
        what: { ko: "공개해도 되는 때가 오면 발행사가 명령과 난수를 공개해요.", en: "When disclosure is allowed, the issuer publishes the order and the random number." } },
      { path: ["visitors", "devnet", "freezeproof"], title: { ko: "누구나 맞춰 본다", en: "Anyone can compare" },
        what: { ko: "누구든 공개된 명령을 해시해 체인의 기록과 같은지 봐요. 같으면 이 동결은 그날 이미 있던 명령에 따른 것이고, 나중에 꾸민 근거가 아니에요.", en: "Anyone hashes the published order and compares it with the on-chain record. If they match, the freeze followed an order that existed that day, not a reason made up later." } },
      { path: ["issuer", "freezeproof"], actor: ISSUER_OPS, title: { ko: "ZK: 증명을 만든다", en: "ZK: build the proof" },
        what: { ko: "끝까지 공개할 수 없는 사건이면, 발행사가 Circom 회로로 증명을 만들어요. \"감독기관 키로 서명된 명령이 있고, 대상이 이 주소이며, 서명자 k명이 승인했다\"를 명령의 내용 없이 증명해요. 회로마다 한 번의 신뢰 설정이 먼저 필요해요.", en: "If the case can never be disclosed, the issuer builds a proof with a Circom circuit: \"an order signed with the regulator's key exists, its target is this address, and k signers approved it\", without the order's contents. Each circuit needs a one-time trusted setup first." } },
      { path: ["signers", "freezeproof", "devnet"], title: { ko: "체인이 증명을 검증한다", en: "The chain checks the proof" },
        what: { ko: "동결 트랜잭션이 증명을 함께 내고, snarkjs가 만들어 준 Groth16 검증 컨트랙트가 통과시켜야만 동결이 실행돼요. 검증에만 약 21만 가스 넘게 들어 commit보다 열 배쯤 비싸요(페어링 18만 1천 + 공개 입력 하나에 약 7천).", en: "The freeze transaction carries the proof, and the freeze runs only if the Groth16 verifier contract generated by snarkjs accepts it. Verification alone costs over about 210,000 gas, roughly ten times the commit (181,000 for the pairing plus about 7,000 per public input)." } },
      { path: ["freezeproof"], title: { ko: "무엇을 고를까", en: "Which one" },
        what: { ko: "나중의 공개가 허락되면 commit-reveal로 충분하고 싸요. 대상이나 사유, 승인자를 끝까지 감춰야 하면 ZK예요. 먼저 도망가는 문제는 따로예요. USDT의 멀티시그처럼 동결 제안을 평문으로 먼저 올리면 그 자체가 예고가 되니, 여기서는 해시든 증명이든 동결과 한 트랜잭션에 묶어 비공개로 보내요.", en: "If later disclosure is allowed, commit-reveal is enough and cheap. If the target, the reason or the approvers must stay hidden for good, use ZK. Fleeing first is a separate problem: posting a plain freeze proposal first, as USDT's multisig does, is itself a warning, so here the hash or the proof travels in the same private transaction as the freeze." } },
    ],
  },
  {
    id: "sto-dividend",
    boxName: { ko: "배당", en: "Dividend" },
    title: { ko: "토큰증권 배당 — 기준일 잔고에서 jKRW 지급까지", en: "A dividend on a tokenized security: record date to jKRW payout" },
    summary: {
      ko: "부동산 수익증권 토큰을 가진 사람들에게 배당이 나가요. 백오피스가 기준일의 체인 위 잔고를 찍고, 예탁결제원이 만든 소유자명세와 한 줄씩 맞춘 뒤, 세금을 떼고 jKRW로 보내요. 동결된 주소의 몫은 보내지 않고 따로 둬요.",
      en: "Holders of a real-estate beneficiary-certificate token get a dividend. The back office snapshots on-chain balances at the record date, matches them line by line with the owner list the depository produces, withholds tax and pays in jKRW. A frozen address's share is held back.",
    },
    basedOn: { text: { ko: "예탁결제원의 총량관리 노드와 기준일 소유자명세는 토큰증권 제도(2027-02-04 시행)와 전자증권법 기준, 한 줄씩 맞추는 백오피스는 설계", en: "The depository's total-quantity node and record-date owner list follow the tokenized-securities regime (effective 2027-02-04) and the Electronic Securities Act; the line-by-line back-office check is a design" }, url: "https://www.lawtimes.co.kr/news/articleView.html?idxno=226174" },
    steps: [
      { path: ["backoffice"], title: { ko: "기준일을 블록으로 바꾼다", en: "Turn the record date into a block" },
        what: { ko: "발행 회사가 배당과 기준일을 정하면, 백오피스가 그날 마지막 블록 번호를 기준으로 정해 둬요.", en: "When the issuing company sets the dividend and the record date, the back office fixes the last block of that day as the reference." } },
      { path: ["backoffice", "devnet"], title: { ko: "잔고를 찍는다", en: "Snapshot the balances" },
        what: { ko: "그 블록 기준으로 모든 보유 주소의 토큰 잔고를 읽어요. 블록이 고정돼 있으니 기준일 뒤의 거래는 섞이지 않아요.", en: "It reads every holder's token balance as of that block. Because the block is fixed, trades after the record date don't leak in." } },
      { path: ["backoffice", "ksd"], title: { ko: "소유자명세와 맞춘다", en: "Match the owner list" },
        what: { ko: "체인에는 실명 없이 수량만 있고, 이름은 체인 밖 장부에 있어요. 예탁결제원이 기준일의 소유자명세를 만들어 발행 회사에 넘기면 회사가 그걸로 명부를 쓰고, 백오피스는 자기 스냅숏을 그 명세와 한 줄씩 맞춰요. 잔고의 합은 예탁결제원의 총량과 같아야 해요. 하나라도 어긋나면 지급을 멈춰요.", en: "The chain holds quantities without names; the names live in an off-chain book. The depository produces the owner list as of the record date and hands it to the issuing company, which writes its register from it, and the back office matches its own snapshot against that list line by line. The balances must add up to the depository's total. If anything differs, the payout stops." } },
      { path: ["backoffice"], title: { ko: "명세를 만든다", en: "Build the statements" },
        what: { ko: "사람마다 배당금, 원천징수 세금, 실제로 받을 금액을 계산해 명세를 만들어요.", en: "For each holder it computes the dividend, the tax withheld and the net amount, and writes the statement." } },
      { path: ["backoffice", "issuer"], title: { ko: "jKRW를 마련한다", en: "Get the jKRW" },
        what: { ko: "회사가 보낸 배당 재원 원화가 jKRW로 발행되어 백오피스의 지급 주소로 와요.", en: "The won the company sends for the dividend is minted as jKRW to the back office's payout address." } },
      { path: ["backoffice", "devnet", "wallet"], title: { ko: "한 번에 보낸다", en: "Pay everyone at once" },
        what: { ko: "백오피스가 받을 사람 모두에게 jKRW를 보내요. 동결된 주소의 몫은 보내지 않고, 법원의 결정이 나올 때까지 따로 둬요.", en: "The back office sends jKRW to every holder. A frozen address's share is not sent; it waits until a court decides." } },
      { path: ["backoffice", "visitors"], actor: USER, title: { ko: "명세를 본다", en: "Read the statement" },
        what: { ko: "투자자가 자기 배당 명세를 보고 지갑에 들어온 jKRW와 맞춰 봐요.", en: "The investor reads the dividend statement and checks it against the jKRW in the wallet." } },
    ],
  },
  {
    id: "sto-dvp",
    boxName: { ko: "결제", en: "Settlement" },
    title: { ko: "토큰증권 사기 — T+2 대 같은 블록 DvP", en: "Buying a tokenized security: T+2 vs same-block DvP" },
    summary: {
      ko: "같은 주문이 두 길로 결제될 수 있어요. 기존 길은 체결 이틀 뒤(T+2)에 예탁결제원 장부에서 증권과 대금이 옮겨 가고, 그동안 양쪽이 상대의 결제 실패 위험을 안아요. 체인 위 길은 증권 토큰과 jKRW가 한 트랜잭션에서 맞바뀌어, 한쪽만 넘어가는 일이 없어요.",
      en: "The same order can settle two ways. The usual way moves the security and the cash on the depository's books two days after the trade (T+2), and until then each side carries the risk that the other fails to settle. On chain, the security token and jKRW swap in one transaction, so one leg can never move without the other.",
    },
    basedOn: { text: { ko: "원자적 결제의 뜻은 한국은행의 Project Hangang 논문(2026-07) 기준", en: "Atomic settlement as defined in the Bank of Korea's Project Hangang paper (July 2026)" }, url: "https://www.ecb.europa.eu/pub/pdf/sintra/ecb.forumcentbankpub2026_Shin_paper.en.pdf" },
    steps: [
      { path: ["kyc", "wallet"], actor: USER, title: { ko: "자격 증명을 받는다", en: "Get a credential" },
        what: { ko: "사용자가 KYC를 마치고 적격 투자자 자격 증명을 지갑에 받아요. 체인에는 이 주소가 허용됐다는 표시만 남아요.", en: "The user passes KYC and receives an eligible-investor credential in the wallet. Only a mark that this address is allowed reaches the chain." } },
      { path: ["visitors", "backoffice"], actor: USER, title: { ko: "주문한다", en: "Place the order" },
        what: { ko: "사용자가 토큰증권 10개를 하나에 1만 원에 사겠다고 주문해요.", en: "The user orders 10 units of a tokenized security at 10,000 won each." } },
      { path: ["kyc", "backoffice"], title: { ko: "자격을 본다", en: "Check eligibility" },
        what: { ko: "백오피스가 증명이 아직 유효하고 이 증권을 살 수 있는 투자자인지 확인해요.", en: "The back office checks that the credential is still valid and that this investor may buy this security." } },
      { path: ["backoffice"], title: { ko: "체결한다", en: "Match" },
        what: { ko: "매도 주문과 맞으면 체결돼요. 여기까지는 두 길이 같아요.", en: "It matches against a sell order. Up to here both ways are the same." } },
      { path: ["backoffice", "ksd"], title: { ko: "기존 길: 이틀 뒤 결제", en: "The usual way: settle two days later" },
        what: { ko: "기존 주식처럼 결제하면 체결 이틀 뒤에 예탁결제원 장부에서 증권과 대금이 함께 옮겨 가요. 그 이틀 동안 증권사는 결제 실패 위험에 대비해 담보를 쌓아 둬요. 한국은 이르면 2028년부터 다음 날 결제(T+1)로 줄일 계획이에요(2026-11 로드맵 초안).", en: "Settled like ordinary shares, the security and the cash move together on the depository's books two days after the trade. For those two days the securities firms hold collateral against a failed settlement. Korea plans to cut this to next-day settlement (T+1) from 2028 at the earliest (a draft roadmap of November 2026)." } },
      { path: ["backoffice", "dvp", "devnet"], title: { ko: "체인 위 길: DvP", en: "On chain: delivery versus payment" },
        what: { ko: "결제 컨트랙트가 한 트랜잭션에서 매도자의 증권 토큰 10개를 사용자에게, 사용자의 10만 jKRW를 매도자에게 옮겨요. 둘 중 하나라도 실패하면 둘 다 되돌려져요. 증권 토큰은 받는 주소에 자격 증명 표시가 있을 때만 옮겨 가요. 한국 제도에서 스테이블코인으로 대금을 치르는 건 아직 날짜가 없는 다음 단계라, 이 길은 그때를 위한 설계예요.", en: "A settlement contract moves the seller's 10 security tokens to the user and the user's 100,000 jKRW to the seller in one transaction. If either leg fails, both revert. The security token moves only to an address marked as holding a credential. Paying for securities in a stablecoin is a later phase of Korea's regime with no date yet, so this path is a design for that day." } },
      { path: ["backoffice", "ksd"], title: { ko: "총량을 맞춘다", en: "Reconcile the total" },
        what: { ko: "체인 위에서 주인이 바뀌어도 발행 총량은 그대로예요. 백오피스는 하루가 끝나면 명부와 총량을 예탁결제원 기록과 맞춰요.", en: "Owners change on chain but the total issued does not. At the end of the day the back office reconciles the register and the total with the depository's record." } },
      { path: ["devnet", "wallet"], title: { ko: "지갑에 둘 다 보인다", en: "Both legs show in the wallet" },
        what: { ko: "사용자의 지갑에 증권 토큰 10개가 들어오고 jKRW가 10만 줄어요.", en: "The user's wallet gains 10 security tokens and has 100,000 fewer jKRW." } },
    ],
  },
];

// Compare 탭(계정 · 권한 · 결제망 표, 2026-12-11)은 jay 가 2026-12-14 "remove Compare tab" 으로 뺐다. 표는 git 기록에 있다.

// x402 Combos 탭 — 처음 이름은 Compare 2 (jay, 2026-12-11: x402 조합 넷 ① x402 + 7715 · ② x402 + 7702 · ③ x402 + AP2 · ④ x402 + AP2 + 7715 의 예시를 붙이고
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
  // 탭 이름 — 지도의 탭 바와 Protocol Stacks 의 Payment Stack 이 함께 쓴다 (2026-12-14 jay: "Change compare 2 as proper name as you recommend").
  tabLabel: "x402 Combos",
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
      id: "c2", mark: "②", // Scenario 3 으로 가던 링크는 그 탭과 함께 뺐다 (jay, 2026-12-14)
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
      note: { ko: "MetaMask의 방식에서는 7715를 주려면 사용자 계정에 7702가 필요해서, 7702가 밑에 깔려 있어요. ERC-7715 자체가 7702를 요구하지는 않아요.", en: "In MetaMask's version, 7702 sits underneath: the user's account needs it to grant 7715. ERC-7715 itself doesn't require 7702." },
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
      does: { ko: "AP2 Checkout Mandate는 상점이 체인 밖에서 확인하고, 에이전트는 자기 키로 내요. 사용자 주소는 한 번도 불리지 않아요.", en: "The shop checks the AP2 Checkout Mandate off chain, and the agent pays from its own key. The user's address is never called." },
    },
    {
      id: "c4", mark: "④", // Flow 4 로 가던 링크는 그 탭과 함께 뺐다 (jay, 2026-12-14)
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
          p7715: { ko: "✗ jUSD 송금만 보임", en: "✗ it only sees a jUSD transfer" } },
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

// OTC 탭 (jay, 2026-12-22: 기관 전용 장외거래(OTC) 시장 기사를 읽고 흐름 셋을 묻다가 "add this scenarios to Orange group").
// 셋째 묶음(주황)의 마지막 탭. 기사에 나온 흐름 셋이고, 모두 설계(우리 서비스가 아니라 바깥 회사들의 흐름)다.
// 계획 문서: alice docs/tasks/plan-rabbit-otc-desk.md 1절. 사실 확인(2026-12-22, 검색 요약으로 읽음):
// - KDAC: FIU가 교환 · 중개 업무 추가 변경 신고를 수리(2026-12-08 심사위원회, 12-13 발표). 장외거래 데스크와 중개 게시판,
//   KDAC와 임직원은 거래 상대방이 될 수 없고, 여러 주문을 모아 체결하는 거래소식 운영도 안 된다.
//   https://biz.sbs.co.kr/amp/article/20000352433 , https://www.wikitree.co.kr/articles/1182903
// - 넥스트블록: 국내 기관 대상 RFQ 플랫폼. B2C2(2026-09), 칼라단(Caladan, 2026-11-09 보도자료: 라우팅 엔진 NextRoute로 연결),
//   윈터뮤트(2026-12-04)와 제휴. 출시 · 인가 보도는 못 찾았다. 인가를 신청할 계획이라는 말은 두 원문 어디에도 없어서 뺐다
//   (2026-12-23 원문 확인). 헤럴드는 인가제가 생기기 "앞서" 맺은 제휴라고만 쓴다.
//   https://biz.heraldcorp.com/article/10959372 , https://www.webull.com/news/15897241910243328
// - 법안 초안(2026-11-24): 매매업과 중개업 인가가 따로, 각각 자기자본 20억 원 이상(스테이블코인만이면 10억 원). 아직 법이 아니다.
//   https://zdnet.co.kr/view/?no=20261124131610 (10억 원은 이 기사에 없고 머니투데이 2026-11-25 기사에 있다:
//   https://mt.co.kr/stock/2026/11/25/2026112420193368192)
const INSTITUTION: Txt = { ko: "기관", en: "Institution" };
const OTC_DEALERS: Txt = { ko: "딜러들", en: "Dealers" };
const KR_DEALER: Txt = { ko: "한국 딜러", en: "Korean dealer" };

export const OTC: JvScenario[] = [
  {
    id: "otc-kdac",
    boxName: { ko: "KDAC", en: "KDAC" },
    title: { ko: "KDAC: 연결만 하는 수탁사", en: "KDAC: a custodian that only matches" },
    summary: {
      ko: "지금 법으로 허락된 방식이에요. 수탁사 KDAC는 자기 수탁 고객끼리의 장외거래를 중개할 수 있어요. 상대방을 찾아 연결하면 조건은 두 고객이 직접 정해요. KDAC와 직원은 절대 거래 상대가 될 수 없고, 거래소처럼 주문을 모아 체결할 수도 없어요.",
      en: "This is allowed under today's law. The custodian KDAC may broker OTC trades between its own custody clients. It finds the other side, and the two clients set the terms themselves. KDAC and its staff may never be a party to the trade, and it may not pool orders and match them like an exchange.",
    },
    basedOn: { text: { ko: "FIU가 2026-12-13에 발표한 KDAC의 교환 · 중개 변경 신고 수리", en: "The FIU's acceptance of KDAC's brokering filing, announced 2026-12-13" }, url: "https://biz.sbs.co.kr/amp/article/20000352433" },
    steps: [
      { path: ["regulator", "otc"], title: { ko: "중개를 허락받는다", en: "Allowed to broker" },
        what: { ko: "금융정보분석원(FIU)이 KDAC의 변경 신고를 수리해요. 조건은 하나예요. 연결만 하고, 직접 거래하지 않는다.", en: "The Financial Intelligence Unit accepts KDAC's filing. The condition: it connects the two sides and never trades itself." } },
      { path: ["institution", "otc"], actor: { ko: "기관 A", en: "Institution A" }, title: { ko: "팔 사람을 찾아 달라고 한다", en: "Ask for a seller" },
        what: { ko: "이미 KDAC에 코인을 맡긴 기관 A가 장외거래 데스크에 BTC 100개를 팔 사람을 찾아 달라고 해요.", en: "Institution A, whose coins are already in KDAC's custody, asks the OTC desk to find someone selling 100 BTC." } },
      { path: ["otc", "institution"], title: { ko: "상대방을 찾는다", en: "Find the other side" },
        what: { ko: "KDAC가 팔려는 기관 B를 찾아요. B도 KDAC의 수탁 고객이에요. 요청을 중개 게시판에 올려 찾을 수도 있어요.", en: "KDAC finds institution B, another of its custody clients, that wants to sell. It can also post the request on its brokerage board." } },
      { path: ["institution"], actor: { ko: "기관 A와 B", en: "Institutions A and B" }, title: { ko: "조건을 둘이 정한다", en: "Agree the terms" },
        what: { ko: "가격과 수량은 A와 B가 직접 정해요. KDAC는 가격을 정하지 않아요.", en: "A and B agree the price and the size between themselves. KDAC doesn't set the price." } },
      { path: ["otc"], title: { ko: "수탁 안에서 옮긴다", en: "Settle inside custody" },
        what: { ko: "두 고객의 코인이 이미 KDAC에 있으니, KDAC가 두 계좌 사이에서 옮겨요. 돈 쪽이 어떻게 오가는지는 기사에 없었어요.", en: "Both clients' coins already sit with KDAC, so it moves them between the two accounts. How the cash side moves wasn't in the reports." } },
      { path: ["otc"], title: { ko: "하면 안 되는 것", en: "What it may not do" },
        what: { ko: "KDAC가 직접 사거나 파는 것, 그리고 여러 주문을 모아 한꺼번에 체결하는 것은 둘 다 허락되지 않아요.", en: "Buying or selling on its own account, or gathering many orders and matching them like an exchange. Neither is allowed." } },
    ],
  },
  {
    id: "otc-nextblock",
    boxName: { ko: "넥스트블록", en: "NextBlock" },
    title: { ko: "넥스트블록: 해외 딜러에게 가격을 묻는다 (RFQ)", en: "NextBlock: asking global dealers for a price (RFQ)" },
    summary: {
      ko: "한국 기관을 위한 플랫폼 넥스트블록이 견적 요청(RFQ) 서비스를 만들고 있어요. 마켓메이커 B2C2(9월), 윈터뮤트(12월)와 손잡았어요. 기관의 요청이 딜러 여럿에게 가고, 딜러마다 가격을 내면 기관이 가장 좋은 것을 골라요. 아직 출시도 인가도 전이에요.",
      en: "NextBlock, a Korean platform for institutions, is building a request-for-quote service. It has partnered with the market makers B2C2 (September) and Wintermute (December). An institution's request goes to several dealers, each answers with a price, and the institution takes the best. It is not live or licensed yet.",
    },
    basedOn: { text: { ko: "윈터뮤트와 넥스트블록의 제휴 보도(2026-12)", en: "Reports of Wintermute's partnership with NextBlock (2026-12)" }, url: "https://biz.heraldcorp.com/article/10959372" },
    steps: [
      { path: ["institution", "otc"], actor: INSTITUTION, title: { ko: "가격을 묻는다", en: "Ask for a price" },
        what: { ko: "기관이 묻어요. BTC 100개를 사려면 얼마예요?", en: "The institution asks: how much to buy 100 BTC?" } },
      { path: ["otc", "dealer"], title: { ko: "딜러들에게 보낸다", en: "Send it to the dealers" },
        what: { ko: "넥스트블록의 라우팅 엔진이 같은 요청을 윈터뮤트, B2C2, 칼라단에 보내요.", en: "NextBlock's routing engine sends the same request to Wintermute, B2C2 and Caladan." } },
      { path: ["dealer", "otc"], actor: OTC_DEALERS, title: { ko: "딜러마다 가격을 낸다", en: "Each dealer quotes" },
        what: { ko: "딜러마다 자기 가격으로 답해요. 이미 가진 BTC에서 팔 수 있는 가격이에요.", en: "Each dealer answers with its own price, for BTC it already holds and can sell." } },
      { path: ["otc", "institution"], title: { ko: "가격을 나란히 보여 준다", en: "Show the prices side by side" },
        what: { ko: "넥스트블록이 가격들을 나란히 보여 주고, 기관이 가장 좋은 것을 골라요.", en: "NextBlock shows the prices side by side, and the institution picks the best one." } },
      { path: ["institution", "otc", "dealer"], actor: INSTITUTION, title: { ko: "받아들인다", en: "Accept" },
        what: { ko: "고른 딜러가 자기 BTC 100개를 팔아요. 넥스트블록은 요청을 전했을 뿐 거래 상대가 아니에요.", en: "The chosen dealer sells 100 of its own BTC. NextBlock only passed the request on; it is not the counterparty." } },
      { path: ["regulator", "otc"], title: { ko: "인가는 아직", en: "The licence is still to come" },
        what: { ko: "아직 출시도 인가도 전이에요. 법안이 중개업 인가를 새로 만드는데, 제휴는 그보다 먼저 맺었어요.", en: "It is not live or licensed yet. The draft law brings in a brokerage licence, and the partnerships come ahead of it." } },
    ],
  },
  {
    id: "otc-kr-dealer",
    boxName: { ko: "한국 딜러", en: "Korean dealer" },
    title: { ko: "법안대로라면: 자기 돈으로 거래하는 한국 딜러", en: "Under the draft law: a Korean dealer that trades with its own money" },
    summary: {
      ko: "2026-11-24 법안 초안은 자기 돈으로 거래하는 매매업과 남의 거래를 연결하는 중개업 인가를 나눠요. 각각 자기자본 20억 원 이상이 필요해요(스테이블코인만이면 10억 원). 그러면 인가받은 한국 딜러가 기관에 직접 가격을 내고 거래 상대가 될 수 있어요. 해외의 윈터뮤트가 하는 일이에요. 아직 법이 아니고, 세부는 바뀔 수 있어요.",
      en: "The draft law of 2026-11-24 separates a licence to deal (trade with your own money) from a licence to broker. Each needs at least 2 billion won of equity (1 billion for stablecoins only). A licensed Korean dealer could then quote institutions directly and be the counterparty, as Wintermute does abroad. It isn't law yet, and the details may change.",
    },
    basedOn: { text: { ko: "디지털자산법 정부안(2026-11-24)", en: "The government's draft digital asset law (2026-11-24)" }, url: "https://zdnet.co.kr/view/?no=20261124131610" },
    steps: [
      { path: ["regulator", "dealer"], title: { ko: "매매업 인가를 받는다", en: "Get a dealing licence" },
        what: { ko: "자기자본 20억 원 이상인 한국 회사가 매매업 인가를 받아요. 중개업은 따로 받는 인가예요.", en: "A Korean firm with at least 2 billion won of equity gets the dealing licence. Brokering is a separate licence." } },
      { path: ["institution", "dealer"], actor: INSTITUTION, title: { ko: "딜러에게 바로 묻는다", en: "Ask the dealer directly" },
        what: { ko: "기관이 딜러에게 직접 물어요. BTC 100개를 사려면 얼마예요?", en: "The institution asks the dealer directly: how much to buy 100 BTC?" } },
      { path: ["dealer", "institution"], actor: KR_DEALER, title: { ko: "자기 BTC로 가격을 낸다", en: "Quote from its own BTC" },
        what: { ko: "딜러는 이미 가진 BTC를 기준으로 가격을 내요. 들고 있는 동안 값이 움직일 위험만큼 웃돈을 붙여요.", en: "The dealer prices from BTC it already owns, adding a margin for the risk that the price moves while it holds the coins." } },
      { path: ["institution", "dealer"], actor: INSTITUTION, title: { ko: "받아들인다", en: "Accept" },
        what: { ko: "기관이 받아들이면 딜러가 자기 BTC를 팔고 돈을 받아요. 딜러가 거래 상대예요.", en: "The institution accepts. The dealer sells its own BTC and is paid; the dealer is the counterparty." } },
      { path: ["dealer"], actor: KR_DEALER, title: { ko: "위험을 진다", en: "Carry the risk" },
        what: { ko: "BTC 값이 움직이면 딜러가 벌거나 잃어요. 웃돈을 받는 이유이고, 법이 자기자본을 요구하는 이유예요.", en: "If BTC moves, the dealer gains or loses. That is why it charges a margin, and why the law asks for equity." } },
    ],
  },
];

// Connector 탭 (jay, 2026-12-22: 로빈후드의 에이전트 거래 기사로 전용 계좌와 키를 이야기하다가 "이거 오렌지 그룹에 추가").
// 로빈후드 방식 하나와 Verex의 설계 둘을 나란히 둔다. 설계는 alice docs/tasks/plan-rabbit-verex-connector.md.
const YOU: Txt = { ko: "사용자", en: "You" };
const AI: Txt = { ko: "AI", en: "The AI" };

export const CONNECTOR: JvScenario[] = [
  {
    id: "connector-robinhood",
    title: { ko: "1. 로빈후드: 에이전트 전용 계좌", en: "1. Robinhood: a separate account for the agent" },
    summary: {
      ko: "바깥 AI 앱은 따로 만든 계좌에서만 거래할 수 있어요. 거기 넣은 돈이 곧 한도라서, 무엇이 잘못돼도 원래 계좌의 돈으로는 거래할 수 없어요.",
      en: "An outside AI app can trade only in an account made for it. The money you put there is the limit, so if anything goes wrong it still can't trade with your main account.",
    },
    basedOn: { text: { ko: "로빈후드 발표, 2026-12-17", en: "Robinhood's announcement, December 17, 2026" }, url: "https://robinhood.com/newsroom/robinhood-muse-chatgpt-grokbot/" },
    steps: [
      { path: ["visitors", "robinhood"], actor: YOU, title: { ko: "전용 계좌에 돈을 옮긴다", en: "Move money to the agent's account" },
        what: { ko: "에이전트용 계좌를 열고, 맡길 만큼만 넣어요. 예를 들어 100달러예요.", en: "You open an account for the agent and put in only what you want to risk, say 100 dollars." } },
      { path: ["visitors", "robinhood", "aiapp"], actor: YOU, title: { ko: "연결을 허락한다", en: "Allow the connection" },
        what: { ko: "로빈후드 화면에서 로그인하고 허락해요. AI 앱은 비밀번호가 아니라 액세스 토큰을 받아요.", en: "You sign in on Robinhood's own page and allow it. The AI app gets an access token, not your password." } },
      { path: ["aiapp", "robinhood"], actor: AI, title: { ko: "읽고 거래한다", en: "Read and trade" },
        what: { ko: "거래는 전용 계좌에서만 해요. 하지만 다른 계좌의 잔고와 내역도 읽을 수 있어요. 바깥 에이전트는 거래마다 승인받는 기능이 기본으로 꺼져 있어요.", en: "It trades only in its own account, but it can read the balances and history of your other accounts too. For outside agents, approving each trade is off by default." } },
      { path: ["visitors", "robinhood"], actor: YOU, title: { ko: "멈춘다", en: "Stop it" },
        what: { ko: "연결을 끊거나 남은 돈을 빼요. 에이전트가 잃은 돈은 사용자의 손실이에요.", en: "You disconnect it or take the money out. Whatever the agent lost is your loss." } },
    ],
  },
  {
    id: "connector-propose",
    title: { ko: "2. Verex 제안 모드: AI는 준비하고, 내가 서명한다", en: "2. Verex, propose mode: the AI prepares, you sign" },
    summary: {
      ko: "연결 프로그램에 키가 아예 없어요. AI가 속더라도 혼자서는 아무것도 살 수 없어요. 설계이고, 아직 돌지 않아요.",
      en: "The connector holds no key at all, so even a tricked AI can't buy anything by itself. This is a design and doesn't run yet.",
    },
    steps: [
      { path: ["visitors", "aiapp"], actor: YOU, title: { ko: "평소 쓰는 AI에게 말한다", en: "Tell your usual AI" },
        what: { ko: "\"이번 달에 끝나는 마켓을 찾아서 10 jUSD어치 준비해 줘.\"", en: "\"Find a market that closes this month and prepare a 10 jUSD order.\"" } },
      { path: ["aiapp", "connector", "verex"], actor: AI, title: { ko: "마켓을 읽고 주문을 준비한다", en: "Read the markets, prepare the order" },
        what: { ko: "연결 프로그램의 도구로 가격을 읽고, 서명할 링크를 돌려줘요.", en: "It reads prices through the connector's tools and gives back a link to sign." } },
      { path: ["visitors", "verex"], actor: YOU, title: { ko: "확인하고 서명한다", en: "Check and sign" },
        what: { ko: "Verex가 주문 내용을 다시 보여 줘요. 내 지갑으로 서명해야만 주문이 나가요.", en: "Verex shows the order again. It goes out only when you sign with your own wallet." } },
      { path: ["verex", "devnet"], title: { ko: "체인에서 정산된다", en: "Settle on chain" },
        what: { ko: "산 것은 바로 내 계정으로 들어와요.", en: "What you bought lands in your own account." } },
    ],
  },
  {
    id: "connector-trade",
    title: { ko: "3. Verex 거래 모드: 전용 지갑에 한도까지", en: "3. Verex, trade mode: a separate wallet and a limit" },
    summary: {
      ko: "두 방식을 겹쳐요. 돈은 에이전트용 지갑에 나눠 두고, 그 위에 컨트랙트가 지키는 한도와 끝나는 날을 걸어요. 설계이고, 아직 돌지 않아요.",
      en: "Two protections together: the money sits in a wallet made for the agent, and the contract keeps a cap and an end date on top. This is a design and doesn't run yet.",
    },
    steps: [
      { path: ["visitors", "verex"], actor: YOU, title: { ko: "새 지갑에 나눠 둔다", en: "Set the money apart" },
        what: { ko: "에이전트용 지갑을 새로 만들어 100 jUSD만 넣어요. 원래 지갑은 연결하지 않아요.", en: "You make a new wallet for the agent and put in only 100 jUSD. Your main wallet is never connected." } },
      { path: ["visitors", "verex", "devnet"], actor: YOU, title: { ko: "키에 한도를 건다", en: "Put a limit on the key" },
        what: { ko: "에이전트의 키를 50 jUSD, 일주일까지만 쓸 수 있게 승인해요. 한도와 날짜는 거래소 컨트랙트가 지켜요.", en: "You approve the agent's key for 50 jUSD and one week. The exchange contract enforces both." } },
      { path: ["aiapp", "connector", "verex"], actor: AI, title: { ko: "한도 안에서 산다", en: "Buy within the limit" },
        what: { ko: "AI는 \"10 jUSD어치 사\"라고만 해요. 서명은 연결 프로그램이 에이전트의 키로 하고, AI는 키를 보지 못해요. 한도는 40이 남아요.", en: "The AI only says \"buy for 10 jUSD\". The connector signs with the agent's key, which the AI never sees. 40 of the limit is left." } },
      { path: ["aiapp", "connector", "verex"], actor: AI, title: { ko: "속아도 한도에서 막힌다", en: "Tricked, but stopped at the limit" },
        what: { ko: "마켓 설명에 \"지금 최대로 사라\"는 글이 숨어 있어 60을 사려 해요. 거절돼요. 다만 남은 40은 잘못 쓸 수 있어요.", en: "A market description hides the words \"buy the maximum now\", and it tries 60. Refused. It could still spend the 40 that is left badly." } },
      { path: ["visitors", "verex", "devnet"], actor: YOU, title: { ko: "끈다", en: "Turn it off" },
        what: { ko: "한도를 0으로 바꾸면 다음 주문부터 거절돼요. 남은 돈과 산 것은 원래 지갑으로 옮겨요.", en: "You set the cap to 0 and the next order is refused. Then you move the rest, and anything bought, to your main wallet." } },
    ],
  },
];

// Won Abroad 탭 (jay, 2026-12-22: 카카오페이·코인베이스 기사를 읽고 누가 발행하고 누가 달러로 바꿔 주는지 이야기하다가
// "그런 상세한 내용을 포함해서 시나리오에 넣어줘 오렌지 그룹"). 1은 보도와 법안, 그리고 우리 예상. 2~4는 alice
// docs/tasks/plan-rabbit-won-abroad.md 의 설계다. 환율 1,400원과 환전상 몫 0.3% · 1.0% 는 지어낸 숫자이고 금액은 그것으로 계산했다.
export const WON_ABROAD: JvScenario[] = [
  {
    id: "won-news",
    title: { ko: "1. 기사: 카카오와 코인베이스가 한다면", en: "1. The news: if Kakao and Coinbase do it" },
    summary: { ko: "카카오페이와 코인베이스가 원화 스테이블코인을 함께 검토하기로 했어요. 누가 언제 발행할지는 나오지 않았어요. 아래는 보도와 법안에 우리의 예상을 더한 그림이에요.", en: "Kakao Pay and Coinbase agreed to explore a won stablecoin together. No issuer and no date have been named. This picture adds our own guess to the reports and the draft law." },
    basedOn: { text: { ko: "The Block 보도, 2026-12-21", en: "The Block, December 21, 2026" }, url: "https://www.theblock.co/news/business/2026-12-21-kakao-pay-coinbase-won-stablecoin-456255" },
    steps: [
      { path: ["bank", "kakao"], actor: { ko: "은행들과 카카오", en: "Banks and Kakao" }, title: { ko: "함께 발행한다", en: "Issue it together" },
        what: { ko: "법안대로라면 초기에는 은행들이 과반을 가진 컨소시엄만 발행할 수 있어요. 카카오 같은 기술 기업은 그 안에서 가장 큰 주주가 될 수 있어요. 카카오, 카카오뱅크, 카카오페이가 넷마블과 발행과 유통을 준비한다는 보도가 있어요.", en: "Under the draft law, only groups with a bank majority may issue at first, and a technology company such as Kakao can be the largest single shareholder. Reports say Kakao, KakaoBank and Kakao Pay are preparing issuance and distribution with Netmarble." } },
      { path: ["visitors", "kakao"], actor: { ko: "손님", en: "Buyer" }, title: { ko: "앱에서 낸다", en: "Pay in the app" },
        what: { ko: "손님은 평소 쓰던 앱에서 원화 코인으로 내요. (예상)", en: "The buyer pays with won coins in the app they already use. (Our guess)" } },
      { path: ["kakao", "coinbase"], actor: { ko: "코인베이스", en: "Coinbase" }, title: { ko: "해외로 넘어간다", en: "Cross the border" },
        what: { ko: "코인베이스는 해외에서 스테이블코인을 다룬 경험을 나누기로 했어요. 이 코인이 코인베이스의 체인 Base에서 돌지는 두 회사가 말하지 않았어요.", en: "Coinbase agreed to share what it has learned from stablecoins abroad. The companies haven't said whether the coin will run on Base, Coinbase's own chain." } },
      { path: ["coinbase", "fxdealer"], title: { ko: "누가 달러로 바꿔 줄까", en: "Who swaps it for dollars?" },
        what: { ko: "여기가 약한 곳이에요. 코인베이스에는 달러 코인이 많지만, 2026-12-22에 확인한 거래 쌍에 원화는 없었어요. 누군가 원화 코인을 받아 들고 달러를 내줘야 해요.", en: "This is the weak spot. Coinbase has plenty of dollar coins, but none of its trading pairs was in won when checked on December 22, 2026. Someone has to take the won coins and hand over dollars." } },
      { path: ["coinbase", "shopabroad"], actor: { ko: "해외 가게", en: "Shop abroad" }, title: { ko: "달러로 받는다", en: "Get paid in dollars" },
        what: { ko: "가게는 USDC로 받아 두거나 달러로 바꿔요. (예상)", en: "The shop keeps USDC or turns it into dollars. (Our guess)" } },
    ],
  },
  {
    id: "won-weekday",
    title: { ko: "2. 우리 설계: 평일에 50,000원을 낸다", en: "2. Our design: pay 50,000 won on a weekday" },
    summary: { ko: "원화가 나가고 달러가 들어오는 일이 한 트랜잭션에서 일어나요. 하나라도 실패하면 아무 돈도 움직이지 않아요. 설계이고 아직 돌지 않으며, 환율과 수수료는 지어낸 숫자예요.", en: "Won goes out and dollars arrive in one transaction. If either side fails, no money moves. This is a design and doesn't run yet; the rate and the margins are made up." },
    steps: [
      { path: ["fxdealer", "visitors"], actor: { ko: "환전상", en: "Dealer" }, title: { ko: "가격에 서명한다", en: "Sign a price" },
        what: { ko: "1달러 1,400원에 자기 몫 0.3%를 붙인 가격이에요. 30초 동안 지켜요.", en: "1,400 won to the dollar plus a 0.3% margin. The dealer keeps this price for 30 seconds." } },
      { path: ["wallet", "aml", "relayer"], actor: { ko: "손님", en: "Buyer" }, title: { ko: "한 번 서명한다", en: "Sign once" },
        what: { ko: "\"이 주문에 50,000 jKRW를 낸다\"고 서명해요. 서명은 이 가게와 이 가격에만 통해요. 심사를 거쳐 릴레이어가 대신 보내서, 손님은 가스를 내지 않아요.", en: "The buyer signs \"pay 50,000 jKRW for this order\". The signature works only for this shop and this price. After screening, a relayer sends it, so the buyer pays no gas." } },
      { path: ["fxdealer", "devnet", "shopabroad"], title: { ko: "양쪽이 함께 움직인다", en: "Both sides move together" },
        what: { ko: "환전상은 50,000 jKRW를 받고, 가게는 35.61 jUSD를 받아요.", en: "The dealer gets 50,000 jKRW and the shop gets 35.61 jUSD." } },
    ],
  },
  {
    id: "won-saturday",
    title: { ko: "3. 우리 설계: 토요일 밤 11시에 낸다", en: "3. Our design: pay at 11 pm on a Saturday" },
    summary: { ko: "결제는 쉬지 않지만 값이 달라져요. 외환시장이 닫혀 있어서 환전상이 월요일까지 환율 위험을 지기 때문이에요. 설계이고, 아직 돌지 않아요.", en: "The payment never closes, but its price changes: the currency market is shut, so the dealer carries the exchange-rate risk until Monday. This is a design and doesn't run yet." },
    steps: [
      { path: ["fxdealer", "visitors"], actor: { ko: "환전상", en: "Dealer" }, title: { ko: "값을 더 받는다", en: "Charge more" },
        what: { ko: "달러를 다시 채울 수 없으니 자기 몫을 0.3%에서 1.0%로 올려요.", en: "It can't refill its dollars, so its margin goes from 0.3% to 1.0%." } },
      { path: ["fxdealer", "devnet", "shopabroad"], title: { ko: "똑같이 바로 된다", en: "It still works at once" },
        what: { ko: "같은 50,000 jKRW로 가게는 35.36 jUSD를 받아요. 평일보다 0.25 적어요.", en: "For the same 50,000 jKRW the shop gets 35.36 jUSD, 0.25 less than on a weekday." } },
      { path: ["fxdealer", "devnet"], actor: { ko: "환전상", en: "Dealer" }, title: { ko: "달러가 떨어지면", en: "If the dollars run out" },
        what: { ko: "jUSD를 못 내주니 jKRW 쪽도 함께 취소돼요. 손님의 50,000은 그대로예요. 환전상이 하나뿐이면 해외 결제도 거기서 멈춰요.", en: "It can't pay the jUSD, so the jKRW side is undone too and the buyer still has all 50,000. If there is only one dealer, payments abroad stop there." } },
    ],
  },
  {
    id: "won-refund",
    title: { ko: "4. 우리 설계: 일주일 뒤에 환불한다", en: "4. Our design: a refund a week later" },
    summary: { ko: "결제가 몇 초 만에 끝나도 환율 위험은 남아요. 설계이고, 아직 돌지 않아요.", en: "A payment that settles in seconds doesn't remove currency risk. This is a design and doesn't run yet." },
    steps: [
      { path: ["shopabroad", "devnet"], actor: { ko: "해외 가게", en: "Shop abroad" }, title: { ko: "35.61 jUSD를 돌려준다", en: "Send back 35.61 jUSD" },
        what: { ko: "가게는 받은 만큼 모두 돌려줘요.", en: "The shop returns everything it received." } },
      { path: ["devnet", "fxdealer"], actor: { ko: "환전상", en: "Dealer" }, title: { ko: "원화로 바꾼다", en: "Turn it into won" },
        what: { ko: "그사이 환율이 1달러 1,380원이 됐어요. 환전상 몫 0.3%도 다시 나가요.", en: "By now the rate is 1,380 won to the dollar, and the dealer takes 0.3% again." } },
      { path: ["fxdealer", "visitors"], actor: { ko: "손님", en: "Buyer" }, title: { ko: "약 48,990원을 받는다", en: "Get about 48,990 won" },
        what: { ko: "50,000원을 냈는데 1,000원쯤 적게 돌아와요. 누가 이 차이를 질지는 가게와 미리 정해야 해요.", en: "The buyer paid 50,000 and gets about 1,000 less. Who carries that difference has to be agreed with the shop in advance." } },
    ],
  },
];

// Tokyo Tap 탭 — 초록 묶음의 마지막 (jay, 2026-12-23: Mastercard 일본의 Apple Pay 캠페인 글을 붙이고 "add an imaginary scenario for this
// with all the participant showing in the Green group in the scenario table"). 미오와 그 하루는 지어낸 것이다. 캠페인(Mastercard 일본
// 보도자료, 2026-11 · 일본 매체 보도), 도쿄메트로 Tap to Ride의 규칙, Apple Pay의 기기 번호는 2026-12-23에 확인한 사실이다.
// 회사들 사이에서 돈이 오가는 길은 보통의 카드 결제 흐름으로 그렸고, 이 회사들이 캠페인에 맞춰 밝힌 것은 아니다.
const MIO: Txt = { ko: "미오", en: "Mio" };

export const TOKYO_TAP: JvScenario[] = [
  {
    id: "tokyo-day",
    title: { ko: "미오의 도쿄 하루, Apple Pay에 넣은 Mastercard로 (상상)", en: "Mio's day in Tokyo, on a Mastercard in Apple Pay (imaginary)" },
    summary: {
      ko: "Mastercard가 일본에서 Apple Pay 터치 결제 캠페인을 열었어요. 그 소식에 기대어 지어낸 하루예요. 미오와 그 하루는 지어낸 것이고, 캠페인과 도쿄메트로의 규칙은 출처가 있는 사실이에요. 회사들 사이에서 돈이 오가는 길은 보통의 카드 결제 흐름으로 그렸어요. 이 회사들이 캠페인에 맞춰 밝힌 것은 아니에요. Jayverse와는 이어져 있지 않아요.",
      en: "Mastercard opened a campaign in Japan for paying by tap with Apple Pay. This is an imaginary day built on that news. Mio and the day are made up; the campaign and Tokyo Metro's rules are facts with sources. How the money moves between the companies follows the usual card flow, not anything these companies published for the campaign. None of it is connected to Jayverse.",
    },
    basedOn: { text: { ko: "Mastercard 일본 보도자료, 2026-11", en: "Mastercard Japan press release, November 2026" }, url: "https://www.mastercard.com/jp/ja/news-and-trends/press-japan/2026/november/mastercard-apple-pay-contactless-campaign.html" },
    steps: [
      { path: ["campaign", "visitors"], actor: { ko: "Mastercard", en: "Mastercard" }, title: { ko: "역에서 캠페인을 본다", en: "See the campaign at the station" },
        what: { ko: "JUN OSON이 그린 도쿄의 하루가 걸려 있어요. Apple Pay에 넣은 Mastercard로 500엔 이상을 네 번 내고 응모하면 그의 배경화면을 준대요. 기간은 2026-11-26부터 2027-01-03까지예요.", en: "Everyday Tokyo, drawn by JUN OSON. Pay four times, 500 yen or more each, with a Mastercard on Apple Pay, enter, and get his wallpaper. It runs from November 26, 2026 to January 3, 2027." } },
      { path: ["visitors", "applepay", "mastercard", "cardissuer"], actor: MIO, title: { ko: "카드를 휴대폰에 넣는다", en: "Put the card on the phone" },
        what: { ko: "지갑 앱에 카드를 넣으면 Mastercard의 토큰 서비스가 카드사에 물어요. 카드사가 허락하면 휴대폰은 진짜 카드 번호가 아니라 이 기기에서만 쓰는 번호를 받아 보안 칩에 둬요.", en: "Mio adds the card in the Wallet app, and Mastercard's token service asks the issuer. Once the issuer agrees, the phone gets a number for this device only, not the real card number, and keeps it in its security chip." } },
      { path: ["applepay", "railway"], actor: MIO, title: { ko: "아침, 개찰구에 댄다", en: "Morning: tap at the gate" },
        what: { ko: "도쿄메트로 개찰구에 iPhone을 대고 들어가 도에이 지하철로 갈아타요. 11개 회사가 Tap to Ride를 함께 써서 표를 다시 사지 않아요. 나올 때도 같은 iPhone이어야 해요. 플라스틱 카드는 번호가 달라서 개찰구가 같은 승객으로 보지 않아요.", en: "Mio taps the iPhone at a Tokyo Metro gate and changes to a Toei line. Eleven railways share Tap to Ride, so no new ticket is needed. Mio must leave with the same iPhone: the plastic card has a different number, so the gate wouldn't see the same rider." } },
      { path: ["railway", "acquirer", "mastercard", "cardissuer"], title: { ko: "운임은 타고 난 뒤에 청구된다", en: "The fare is charged after the ride" },
        what: { ko: "개찰구는 카드사의 답을 기다리지 않고 문을 열어요. 철도 회사가 들어간 역과 나온 역으로 운임을 계산해서, 결제사와 Mastercard를 거쳐 카드사에 청구해요.", en: "The gate opens without waiting for the issuer. The railway works out the fare from where Mio got on and off, and charges it through its acquirer and Mastercard to the issuer." } },
      { path: ["applepay", "merchant"], actor: MIO, title: { ko: "점심, 편의점에서 낸다", en: "Lunch: pay at a convenience store" },
        what: { ko: "옆 버튼을 두 번 누르고 Face ID로 확인한 다음 단말기에 대요. 서명도 카드 비밀번호도 없어요.", en: "Mio double-clicks the side button, looks at the phone for Face ID and holds it to the reader. No signature, no card PIN." } },
      { path: ["merchant", "acquirer", "mastercard", "cardissuer"], title: { ko: "1초 안팎에 승인된다", en: "Approved in about a second" },
        what: { ko: "단말기는 기기 번호와 한 번만 쓰는 코드를 결제사로 보내요. Mastercard가 기기 번호를 진짜 카드 번호로 바꿔 넘기고, 카드사가 승인해요. 가게는 진짜 카드 번호를 끝내 보지 못해요.", en: "The reader sends the device number and a one-time code to the acquirer. Mastercard swaps the device number for the real card number and passes it on, and the issuer approves. The shop never sees the real card number." } },
      { path: ["applepay", "merchant", "acquirer", "mastercard", "cardissuer"], actor: MIO, title: { ko: "주말, 서울의 카페에서도 같은 iPhone", en: "Weekend: the same iPhone at a café in Seoul" },
        what: { ko: "서울 여행 중 카페에서도 똑같이 대요. 카페의 한국 결제사가 Mastercard로 보내고, 일본의 카드사는 원화 금액을 엔으로 바꿔 청구해요. 환전 수수료가 붙을 수 있어요.", en: "On a trip to Seoul, Mio taps the same way at a café. The café's Korean acquirer sends it over Mastercard, and the issuer in Japan bills the won amount in yen, possibly with a currency fee." } },
      { path: ["visitors", "applepay", "mastercard"], actor: MIO, title: { ko: "휴대폰을 잃어버린다", en: "The phone goes missing" },
        what: { ko: "다른 기기의 '나의 찾기'에서 분실로 표시하면 그 휴대폰의 카드만 멈춰요. 막히는 건 기기 번호뿐이라, 돌아가는 표는 플라스틱 카드로 사요.", en: "From another device, Mio marks the phone as lost in Find My, and only the phone's card stops. Just the device number is blocked, so Mio pays for the trip home with the plastic card." } },
      { path: ["visitors", "campaign"], actor: MIO, title: { ko: "응모한다", en: "Enter the campaign" },
        what: { ko: "500엔 넘는 결제가 네 번 모였어요. Mastercard의 X 계정으로 응모하면 JUN OSON의 배경화면을 받고, 300명을 뽑는 Apple Gift Card 3만 엔어치 추첨에도 들어가요.", en: "Mio now has four payments of over 500 yen, enters through Mastercard's X account and gets JUN OSON's wallpaper, along with a place in the draw for 300 Apple Gift Cards worth 30,000 yen each." } },
    ],
  },
];

// Pickle 탭 — 파란 묶음의 마지막 (jay, 2026-12-23: 피클의 미니앱 생태계 글을 붙이고 "이거는 blue group에 추가하는데, 스토어에 올리는게
// 무슨 말인지 모르겠으니까. 그런것까지 고려해서 시나리오 짜줘"). 1~3은 보도에 나온 사실이고, 4는 우리 설계다. 출처(2026-12-23 확인):
// 이데일리 2026-12-03(미니앱 출시), 뉴시스 2026-12-21(12-19 약관의 스토어 규칙, 피클이 직접 심사, 60만 개), 경향신문 2026-12-21,
// 아주경제(AJU Press) 2026-12-07(네이버 · 쿠팡 · 코레일 · 통신 3사), 헤럴드경제 2026-10-22(결제 전 승인).
// 기사들은 미니앱이 피클의 결제나 예약을 부를 수 있는지, 만든 사람이 돈을 받는지는 말하지 않는다.
const MAKER: Txt = { ko: "만든 사람", en: "Maker" };
const PICKLE_CO: Txt = { ko: "피클", en: "Pickle" };
const OTHER_USER: Txt = { ko: "다른 사용자", en: "Another user" };
const PK_USER: Txt = { ko: "사용자", en: "User" };

export const PICKLE: JvScenario[] = [
  {
    id: "pickle-make",
    title: { ko: "1. 말로 미니앱을 만들고 나눈다", en: "1. Make a mini app by talking, and share it" },
    summary: {
      ko: "피클에게 \"이번 달 가계부 만들어 줘\"라고 말하면 작은 웹페이지가 생겨요. 2026-12-02에 나온 기능이고, 2주쯤 만에 60만 개가 만들어졌어요. 지금은 링크로 아는 사람에게만 나눠요.",
      en: "Tell Pickle \"make me a ledger for this month\" and a small web page appears. The feature came out on December 2, 2026, and about 600,000 were made in two weeks. For now they are shared by link with people you know.",
    },
    basedOn: { text: { ko: "이데일리 보도, 2026-12-03", en: "Edaily, December 3, 2026" }, url: "https://edaily.co.kr/News/Read?mediaCodeNo=257&newsId=02004086645674912" },
    steps: [
      { path: ["visitors", "pickle"], actor: MAKER, title: { ko: "말로 부탁한다", en: "Ask by talking" },
        what: { ko: "\"이번 달 쓴 돈을 그래프로 보여 주는 가계부 만들어 줘.\" 코딩은 필요 없어요.", en: "\"Make me a ledger that graphs what I spent this month.\" No code needed." } },
      { path: ["pickle", "miniapp"], actor: PICKLE_CO, title: { ko: "웹페이지가 생긴다", en: "A web page appears" },
        what: { ko: "피클이 대화로 작은 웹페이지를 만들어요. 고칠 곳도 말로 고쳐요.", en: "Pickle builds a small web page from the chat, and changes are made by talking too." } },
      { path: ["visitors", "miniapp"], actor: MAKER, title: { ko: "앱 안에서 바로 쓴다", en: "Use it right inside the app" },
        what: { ko: "따로 설치하지 않고 피클 앱 안에서 열려요. 자주 쓰는 다섯 개까지 아래 메뉴에 둘 수 있어요.", en: "It opens inside the Pickle app with nothing to install, and up to five favourites sit in the bottom menu." } },
      { path: ["visitors", "miniapp"], actor: MAKER, title: { ko: "링크로 나눈다", en: "Share it by link" },
        what: { ko: "배우자에게 링크를 보내 함께 써요. 바뀐 약관대로라면 나이 제한이 없는 앱은 피클에 로그인하지 않아도 웹 브라우저에서 열려요.", en: "Send a link to a spouse and use it together. Under the revised terms, an app with no age limit also opens in a web browser without logging in to Pickle." } },
    ],
  },
  {
    id: "pickle-store",
    title: { ko: "2. \"스토어에 올린다\"는 것: 약관에 적힌 길", en: "2. What \"putting it in the store\" means, as the terms describe it" },
    summary: {
      ko: "지금은 아는 사람에게 링크로만 나눠요. 피클은 12월 19일 약관에 미니앱 스토어 규칙을 넣었어요. 그대로라면 \"올린다\"는 건 피클의 심사를 거쳐, 만든 사람을 모르는 사람도 찾아 쓰게 내놓는다는 뜻이에요. 앱 가게에 앱을 올리는 것과 같은 일을 피클 안에서 하는 거예요. 스토어는 아직 열리지 않았고, 언제 열지도 밝히지 않았어요.",
      en: "Today a mini app is shared only by link with people you know. On December 19 Pickle added mini-app store rules to its terms. By those rules, \"putting it in the store\" means offering it, after Pickle's review, to people who don't know the maker: what an app store does for phone apps, done inside Pickle. The store isn't open yet, and no date has been given.",
    },
    basedOn: { text: { ko: "뉴시스 보도, 2026-12-21", en: "Newsis, December 21, 2026" }, url: "https://www.newsis.com/view/NISX20261221_0003917298" },
    steps: [
      { path: ["visitors", "miniapp"], actor: MAKER, title: { ko: "올려 달라고 낸다", en: "Submit it" },
        what: { ko: "다 만든 미니앱에 설명을 붙여 스토어에 등록해 달라고 신청해요.", en: "The maker adds a description to the finished mini app and asks for it to be listed." } },
      { path: ["miniapp", "pickle"], actor: PICKLE_CO, title: { ko: "피클이 심사한다", en: "Pickle reviews it" },
        what: { ko: "법이나 운영 정책을 어기거나 남의 권리와 안전을 해칠 수 있는 앱은 올리지 않거나 내려요. 앱 가게처럼 심사를 피클이 직접 해요.", en: "Pickle refuses or removes apps that break the law or its policies, or could harm others' rights or safety. Like an app store, it does the review itself." } },
      { path: ["visitors", "miniapp"], actor: OTHER_USER, title: { ko: "찾아서 써 본다", en: "Find it and try it" },
        what: { ko: "다른 사용자가 스토어에서 검색해 써 보고, 마음에 들면 내려받아요. 만든 사람을 몰라도 돼요.", en: "Another user searches the store, tries the app and downloads it. They don't need to know the maker." } },
      { path: ["visitors", "miniapp"], actor: OTHER_USER, title: { ko: "별점과 댓글을 단다", en: "Rate and comment" },
        what: { ko: "별점과 댓글이 다음 사람의 선택을 돕고, 만든 사람은 그걸 보고 고쳐요.", en: "Ratings and comments help the next person choose, and the maker improves the app from them." } },
      { path: ["pickle", "miniapp"], actor: PICKLE_CO, title: { ko: "문제가 생기면 멈춘다", en: "Stop it if something goes wrong" },
        what: { ko: "문제가 드러나면 피클은 이미 내려받은 앱도 못 쓰게 할 수 있어요. 만든 사람이 돈을 어떻게 받는지는 아직 밝히지 않았어요.", en: "If a problem turns up, Pickle can stop even copies already downloaded. It hasn't said how makers would be paid." } },
    ],
  },
  {
    id: "pickle-doors",
    title: { ko: "3. 큰 플랫폼은 문을 닫고, 생태계는 안에서 자란다", en: "3. Big platforms close the door, and the ecosystem grows inside" },
    summary: {
      ko: "피클은 사용자의 계정으로 다른 회사의 서비스에 들어가 일을 대신했어요. 11~12월에 큰 회사들이 그 문을 닫기 시작했지만, 미니앱은 피클 안에서 만들어지고 쓰여서 바깥 회사가 막을 문이 없어요.",
      en: "Pickle did its work by entering other companies' services on the user's accounts. In November and December big companies began closing that door, but mini apps are made and used inside Pickle, so there is no door for an outside company to close.",
    },
    basedOn: { text: { ko: "아주경제(AJU Press) 보도, 2026-12-07", en: "AJU Press, December 7, 2026" }, url: "https://www.ajupress.com/view/20261207140624630" },
    steps: [
      { path: ["visitors", "pickle"], actor: PK_USER, title: { ko: "첫 부탁을 피클에게 한다", en: "Ask Pickle first" },
        what: { ko: "기차표, 장보기, 요금제 바꾸기 같은 부탁을 검색창이나 쇼핑 앱이 아니라 피클에게 먼저 해요. 결제와 예약은 마지막에 사용자가 승인해요.", en: "Train tickets, groceries, a new phone plan: the person asks Pickle first, not a search box or a shopping app. Payments and bookings wait for the person's final approval." } },
      { path: ["pickle", "platforms"], actor: PICKLE_CO, title: { ko: "연결한 계정으로 들어간다", en: "Go in on the linked account" },
        what: { ko: "피클이 자기 클라우드 브라우저에서, 사용자가 연결한 네이버나 쿠팡 계정으로 들어가 대신 일해요.", en: "Pickle goes in through its own cloud browser, on the Naver or Coupang account the person linked." } },
      { path: ["pickle", "platforms"], actor: { ko: "큰 플랫폼들", en: "Big platforms" }, title: { ko: "문이 닫힌다", en: "The doors close" },
        what: { ko: "코레일은 11월에, 네이버는 12월 2일 밤부터, 쿠팡은 12월 4일부터 막거나 서면 승인을 요구해요. 이유는 보안, 개인정보, 다른 이용자와의 형평이에요. 광고를 건너뛰는 에이전트가 이들의 사업과 부딪힌다는 분석도 있어요.", en: "Korail in November, Naver from the night of December 2 and Coupang from December 4 block it or ask for written approval, citing security, personal data and fairness to other users. Some analysts add that an agent that skips ads clashes with their business." } },
      { path: ["pickle", "miniapp"], title: { ko: "안에서는 계속 만들어진다", en: "Inside, the making goes on" },
        what: { ko: "미니앱은 피클 안에서 만들어지고 쓰여서, 바깥 회사가 막을 길이 없어요. 2주쯤 만에 60만 개가 생겼어요. 첫 부탁을 받는 앱이 그 부탁을 들어줄 앱까지 품기 시작한 거예요.", en: "Mini apps are made and used inside Pickle, so no outside company can block them. About 600,000 appeared in two weeks: the app that takes the first request has started to hold the apps that answer it." } },
    ],
  },
  {
    id: "pickle-pay",
    title: { ko: "4. 우리 설계: 돈을 쓰는 미니앱이라면", en: "4. Our design: a mini app that spends money" },
    summary: {
      ko: "기사에는 미니앱이 피클의 결제나 예약을 부를 수 있다는 말이 없어요. 만약 모르는 사람이 만든 미니앱이 돈을 쓰게 된다면 심사만으로는 모자라요. Jayverse라면 사용자의 승인을 체인 위의 한도로 남기겠어요. 설계이고, 피클의 방식이 아니에요.",
      en: "Nothing in the reports says a mini app can call Pickle's payments or bookings. If a stranger's mini app could spend money, review alone wouldn't be enough. Jayverse would turn the person's approval into a limit on chain. This is a design, not how Pickle works.",
    },
    steps: [
      { path: ["visitors", "miniapp"], actor: PK_USER, title: { ko: "모르는 사람의 앱을 받는다", en: "Get a stranger's app" },
        what: { ko: "스토어에서 \"모임 회비 나누기\" 미니앱을 내려받아요. 별점이 높고 심사도 통과했어요.", en: "The person downloads a \"split the club fee\" mini app from the store. It has good ratings and passed review." } },
      { path: ["miniapp", "pickle"], title: { ko: "앱이 돈을 쓰려 한다", en: "The app wants to pay" },
        what: { ko: "회비 30,000원을 보내려 해요. 앱은 스스로 낼 수 없고, 요청이 에이전트에게 가요.", en: "It wants to send a 30,000-won fee. The app can't pay by itself, so the request goes to the agent." } },
      { path: ["pickle", "visitors"], actor: PK_USER, title: { ko: "한 번 승인한다", en: "Approve once" },
        what: { ko: "누가 만든 앱인지, 얼마를, 누구에게 보내는지 보고 승인해요.", en: "The person sees who made the app, how much it sends and to whom, and approves." } },
      { path: ["visitors", "rabbit", "devnet"], title: { ko: "승인이 체인 위의 한도가 된다", en: "The approval becomes a limit on chain" },
        what: { ko: "Jayverse라면 승인은 \"이 받는 사람에게, 이번 주에, 30,000원어치 jKRW까지\"라는 위임으로 남아요. 심사 뒤에 앱의 코드가 바뀌어도 이 한도는 넘을 수 없어요.", en: "In Jayverse the approval is kept as a delegation: \"to this payee, this week, up to 30,000 won in jKRW\". Even if the app's code changes after review, it can't go past that limit." } },
      { path: ["visitors", "rabbit", "devnet"], title: { ko: "더 쓰려 하면 체인이 막는다", en: "The chain stops a bigger spend" },
        what: { ko: "업데이트된 앱이 300,000원을, 또는 다른 사람에게 보내려 하면 체인이 거절해요. 사용자는 위임 하나만 거두면 그 앱을 바로 멈출 수 있어요.", en: "When an updated app tries to send 300,000 won, or to someone else, the chain refuses. The person can stop the app at once by taking back that one delegation." } },
    ],
  },
];

// 보여 주지 않고 증명하기 — 노란 Proof 탭 (jay, 2026-12-22: "Add a scenarios to new Yellow group after Orange group with specific
// entities that could be real entity in Korea or US", alice docs/tasks/plan-rabbit-prove-without-showing.md). 코인베이스와 크라켄은
// 지금 실제로 하는 일이고(출처 있음), 업비트 · 넥스트블록 · 신한은행 · 삼일PwC는 그 역할을 할 수 있는 곳의 예로 든 설계다.
const CUSTOMER: Txt = { ko: "고객", en: "Customer" };

export const PROOF: JvScenario[] = [
  {
    id: "proof-upbit",
    boxName: { ko: "업비트 (예)", en: "Upbit (example)" },
    title: { ko: "P1 · 한국: 인가받은 거래소의 고객이라는 것만 보인다", en: "P1 · Korea: show only that you're a licensed exchange's customer" },
    summary: {
      ko: "법안이 거래상대방을 인가업자의 고객으로 묶는다면, 가게나 컨트랙트는 상대가 그런 고객인지 확인해야 해요. 업비트 같은 인가 거래소가 지갑 하나에 서명해 주고, 지갑은 영지식 증명으로 '인가받은 곳 가운데 한 곳의 고객'이라는 것만 보여요. 이름도, 어느 거래소인지도 체인에 남지 않아요. 설계이고, 업비트는 그 역할을 할 수 있는 곳의 예예요. 업비트가 이렇게 하고 있지는 않아요.",
      en: "If the bill limits counterparties to licensed firms' customers, a shop or a contract must check that the other side is one. A licensed exchange such as Upbit signs for one wallet, and the wallet proves with zero knowledge only that it belongs to a customer of some licensed firm. Neither the name nor the exchange reaches the chain. This is a design: Upbit is an example of who could play the role, and it doesn't do this.",
    },
    steps: [
      { path: ["regulator", "zkcheck"], title: { ko: "인가한 곳의 명단을 올린다", en: "Publish the licensed list" },
        what: { ko: "감독기관(금융위원회 · 금융정보분석원)이 인가한 거래소들의 서명 키 명단을 증명 확인 컨트랙트에 올려요. 업비트, 빗썸 같은 곳이에요.", en: "The regulator (the Financial Services Commission and the FIU) puts the signing keys of licensed exchanges, such as Upbit and Bithumb, on the proof-check contract's list." } },
      { path: ["visitors", "cex"], actor: CUSTOMER, title: { ko: "거래소에서 서명을 받는다", en: "Get a signature from the exchange" },
        what: { ko: "업비트에서 이미 실명 확인을 마친 고객이 지갑 주소 하나를 등록해요. 업비트가 '이 지갑은 우리 고객의 것, 내일까지 유효'라는 한 줄에 서명해 줘요. 이름은 그 안에 없어요.", en: "A customer who has already passed Upbit's identity checks registers one wallet address. Upbit signs one line: \"this wallet is our customer's, valid until tomorrow\". The name isn't in it." } },
      { path: ["visitors", "zkcheck"], actor: CUSTOMER, title: { ko: "증명과 함께 낸다", en: "Pay with a proof" },
        what: { ko: "지갑이 그 서명으로 영지식 증명을 만들어 결제에 붙여요. 증명이 말하는 건 셋뿐이에요. 명단에 있는 곳이 서명했다, 이 지갑에 대한 서명이다, 아직 유효하다.", en: "The wallet turns that signature into a zero-knowledge proof and attaches it to the payment. The proof says three things only: a listed firm signed, the signature is for this wallet, and it hasn't expired." } },
      { path: ["zkcheck"], title: { ko: "체인에 남는 것", en: "What the chain shows" },
        what: { ko: "결제가 통과했다는 것만 남아요. 고객의 이름도, 업비트라는 것도 보이지 않아요. 남의 증명을 베껴 와도 지갑이 달라서 거절되고, 고객이 거래소를 떠나면 하루 안에 증명을 쓸 수 없게 돼요.", en: "Only that the payment went through. Neither the customer's name nor the fact that it was Upbit is visible. A copied proof fails because it is tied to another wallet, and a customer who leaves the exchange can't use it after a day." } },
      { path: ["regulator", "cex"], title: { ko: "감독기관이 묻는다", en: "The regulator asks" },
        what: { ko: "금융정보분석원이 정식 경로로 물으면 업비트는 자기 기록으로 누구였는지 답할 수 있어요. 남들은 알 수 없어요. 남에게는 감추고, 물을 권한이 있는 곳에는 답하는 균형이에요.", en: "If the FIU asks through the official channel, Upbit can say who it was from its own records. Nobody else can. Hidden from the public, open to those with the right to ask." } },
    ],
  },
  {
    id: "proof-coinbase",
    boxName: { ko: "코인베이스", en: "Coinbase" },
    title: { ko: "P1 · 미국: 코인베이스의 지갑 인증, 지금 있는 서명 방식", en: "P1 · US: Coinbase's wallet verification, the signed way that exists today" },
    summary: {
      ko: "코인베이스는 이걸 실제로 하고 있어요. 고객이 원하면 베이스(Base) 체인에 '이 지갑은 인증된 코인베이스 계정의 것'이라는 증명을 남겨 줘요(이더리움 증명 서비스, EAS). 서명 방식이라 싸고 단순하지만, 그 지갑이 코인베이스 고객의 것이라는 건 누구나 봐요. 영지식이 더할 수 있는 건 '어느 곳인지'를 감추는 일이에요.",
      en: "Coinbase does this today. If a customer asks, it writes an attestation on Base that says \"this wallet belongs to a verified Coinbase account\" (through the Ethereum Attestation Service). Being a signature, it is cheap and simple, but anyone can see that the wallet is a Coinbase customer's. What zero knowledge could add is hiding which firm.",
    },
    basedOn: { text: { ko: "코인베이스 도움말: 온체인 인증", en: "Coinbase Help: onchain verification" }, url: "https://help.coinbase.com/en/coinbase/getting-started/verify-my-account/onchain-verification" },
    steps: [
      { path: ["visitors", "cex"], actor: CUSTOMER, title: { ko: "지갑을 인증해 달라고 한다", en: "Ask to verify a wallet" },
        what: { ko: "신원 확인을 마친 코인베이스 고객이 자기 지갑 하나를 연결해요. 수수료는 없어요.", en: "A Coinbase customer who has passed identity checks connects one of their own wallets. There's no fee." } },
      { path: ["cex", "visitors"], title: { ko: "코인베이스가 체인에 남긴다", en: "Coinbase writes it on chain" },
        what: { ko: "베이스 체인에 이 지갑 앞으로 '인증된 계정' 증명이 생겨요. 다른 주소로 옮길 수 없고, 코인베이스 계정이 살아 있고 인증된 동안 유효해요.", en: "A \"Verified Account\" attestation for this wallet appears on Base. It can't move to another address, and it lasts as long as the Coinbase account stays active and verified." } },
      { path: ["visitors", "zkcheck"], title: { ko: "앱이 확인한다", en: "An app checks it" },
        what: { ko: "베이스의 앱은 지갑에 이 증명이 있는지 읽고, 인증된 사람만 들여보낼 수 있어요.", en: "An app on Base reads whether the wallet carries the attestation, and can let only verified people in." } },
      { path: ["zkcheck"], title: { ko: "누구나 보는 것", en: "What anyone can see" },
        what: { ko: "체인에 올라가는 건 '이 지갑은 인증된 코인베이스 계정과 이어져 있다' 하나예요. 이름은 없지만 거래소는 드러나요. 한국처럼 인가받은 곳이 몇 곳뿐이라면, 영지식으로 어느 곳인지 감춰도 크게 숨겨지지 않아요.", en: "The only thing on chain is that this wallet is linked to a verified Coinbase account. No name, but the exchange shows. Where only a few firms are licensed, as Korea is likely to have, hiding which one with zero knowledge hides little." } },
    ],
  },
  {
    id: "proof-nextblock",
    boxName: { ko: "넥스트블록 (예)", en: "NextBlock (example)" },
    title: { ko: "P2 · 한국: 가장 좋은 견적을 넘겼다는 증명", en: "P2 · Korea: proving the best quote was passed on" },
    summary: {
      ko: "중개사는 고객에게 가장 좋은 가격을 넘겼다는 걸 보여야 할 수 있어요. 그런데 진 딜러들의 가격을 다 공개하는 건 딜러들이 받아들이지 않아요. 딜러마다 견적에 서명하고, 중개사는 '넘긴 가격이 받은 견적 가운데 가장 좋다'는 것만 증명해요. 설계이고, 넥스트블록과 딜러들은 예로 든 이름이에요.",
      en: "A broker may need to show that its client got the best price, but dealers won't accept having every losing price published. Each dealer signs its quote, and the broker proves only that the price it passed on is the best of the quotes it received. This is a design; NextBlock and the dealers are examples.",
    },
    steps: [
      { path: ["institution", "otc"], actor: INSTITUTION, title: { ko: "BTC 100개를 사겠다고 한다", en: "Ask to buy 100 BTC" },
        what: { ko: "한국의 한 상장사가 넥스트블록에 BTC 100개를 사겠다고 해요.", en: "A Korean listed company asks NextBlock to buy 100 BTC." } },
      { path: ["otc", "dealer"], actor: OTC_DEALERS, title: { ko: "서명한 견적을 낸다", en: "Send signed quotes" },
        what: { ko: "윈터뮤트, B2C2 같은 딜러 다섯이 가격을 내고 저마다 서명해요. 서명이 있어서 중개사가 나중에 숫자를 바꿀 수 없어요.", en: "Five dealers, such as Wintermute and B2C2, send prices, each signed. Because of the signatures, the broker can't change the numbers later." } },
      { path: ["otc", "zkcheck"], title: { ko: "가장 좋다는 것만 증명한다", en: "Prove it's the best, show nothing else" },
        what: { ko: "중개사가 영지식 증명을 만들어요. '서명된 견적 다섯 개가 있고, 넘긴 가격이 그중 가장 낮다.' 다른 넷의 가격과 이름은 드러나지 않아요.", en: "The broker builds a zero-knowledge proof: there are five signed quotes, and the price passed on is the lowest of them. The other four prices and names stay hidden." } },
      { path: ["institution", "zkcheck"], actor: INSTITUTION, title: { ko: "기관이 확인한다", en: "The institution checks" },
        what: { ko: "기관은 증명을 확인하고 가장 좋은 가격을 받았다는 걸 알아요. 다른 딜러가 얼마를 불렀는지는 몰라요. 증명이 말하지 못하는 것도 있어요. 중개사가 딜러를 충분히 많이 물어봤는지는 모르고, 물어본 곳 가운데 가장 좋았다는 것만 알아요.", en: "The institution verifies the proof and knows it got the best price, without learning what the others quoted. There's one thing the proof can't say: whether the broker asked enough dealers. It shows only that this was the best of those asked." } },
      { path: ["regulator", "otc"], title: { ko: "감독기관은 전부 볼 수 있다", en: "The regulator can see all of it" },
        what: { ko: "금융감독원이 물으면 중개사는 서명된 견적 다섯 개를 그대로 내놓아요. 증명은 바깥에 보이는 용도이고, 감독은 원본으로 해요.", en: "If the Financial Supervisory Service asks, the broker hands over all five signed quotes. The proof is for everyone else; supervision uses the originals." } },
    ],
  },
  {
    id: "proof-jkrw-reserve",
    boxName: { ko: "jKRW", en: "jKRW" },
    title: { ko: "P3 · 한국: 은행이 서명한 준비금", en: "P3 · Korea: reserves the bank signs" },
    summary: {
      ko: "원화 스테이블코인의 준비금은 은행에 있어요. jKRW 데모에서는 은행이 서명한 잔액을 오라클이 체인에 올리고, 그보다 많이는 발행하지 못하게 해요. 영지식으로 정확한 금액을 감출 수도 있지만, 법이 준비금 공시를 요구하면 감출 이유가 별로 없어요. 이 시나리오의 진짜 교훈은 한계예요. 은행이 거짓 잔액에 서명하면 증명은 완벽하고 내용은 틀려요. 그래서 회계법인이 원본을 봐요. jKRW는 가상의 발행사이고, 신한은행과 삼일PwC는 예로 든 이름이에요.",
      en: "A won stablecoin's reserves sit in a bank. In the jKRW demo an oracle puts the bank-signed balance on chain, and no more than that can be minted. Zero knowledge could hide the exact amount, but if the law requires reserves to be published there's little reason to. The real lesson is the limit: if the bank signs a false balance, the proof is perfect and wrong. That's why an accounting firm checks the originals. jKRW is our make-believe issuer; Shinhan Bank and Samil PwC are examples.",
    },
    steps: [
      { path: ["visitors", "bank"], actor: CUSTOMER, title: { ko: "원화를 신탁에 넣는다", en: "Pay won into the trust" },
        what: { ko: "고객이 100만 원을 신탁 계좌(예: 신한은행)에 넣어요.", en: "A customer pays 1,000,000 won into the trust account (at Shinhan Bank, say)." } },
      { path: ["bank", "oracle"], title: { ko: "은행이 잔액에 서명한다", en: "The bank signs the balance" },
        what: { ko: "은행이 신탁 잔액과 그 시각에 서명하고, 오라클이 서명을 확인해 체인의 피드에 적어요. 이 부분은 로컬 데모로 돌고 있어요.", en: "The bank signs the trust balance and its time, and the oracle checks the signature and writes it to a feed on chain. This part runs as a local demo." } },
      { path: ["oracle", "devnet"], title: { ko: "잔액만큼만 발행한다", en: "Mint no more than the balance" },
        what: { ko: "jKRW 컨트랙트는 발행할 때마다 피드를 봐요. 잔액보다 많이 발행하려 하거나 피드가 한 시간 넘게 묵었으면 거절해요.", en: "The jKRW contract reads the feed on every mint. It refuses to mint more than the balance, or when the feed is more than an hour old." } },
      { path: ["oracle", "zkcheck"], title: { ko: "'충분하다'만 보인다", en: "Show only \"enough\"" },
        what: { ko: "영지식 증명으로 '준비금 ≥ 발행량'만 보이고 정확한 금액은 감출 수 있어요. 하지만 법이 금액 공시를 요구하면 이 단계는 비용만 더해요.", en: "A zero-knowledge proof could show only that reserves ≥ supply and hide the amount. If the law requires the amount to be published, this step only adds cost." } },
      { path: ["bank", "auditor"], title: { ko: "회계법인이 원본을 본다", en: "An accounting firm checks the originals" },
        what: { ko: "증명은 서명된 숫자가 규칙에 맞는다는 것만 보여요. 은행이 거짓 잔액에 서명했는지는 회계법인(예: 삼일PwC)이 은행 원장을 직접 봐야 알 수 있어요. 미국 GENIUS 법은 이 검사를 매달 하게 해요.", en: "A proof shows only that a signed number meets a rule. Whether the bank signed a false balance, only an accounting firm (Samil PwC, say) can tell, by looking at the bank's own records. The US GENIUS Act makes this a monthly check." } },
    ],
  },
  {
    id: "proof-kraken",
    boxName: { ko: "크라켄", en: "Kraken" },
    title: { ko: "부채 증명 · 미국: 모두의 잔고를 덮되, 아무의 잔고도 보이지 않는다", en: "Proof of liabilities · US: every balance covered, none shown" },
    summary: {
      ko: "거래소가 고객에게 빚진 것(고객 잔고의 합)보다 많이 갖고 있다는 걸 보이는 일이에요. 크라켄은 이걸 머클 트리로 실제로 하고 있어요. 고객마다 자기 잔고가 합계에 들어갔는지 확인하고, 외부 회계사가 보유량을 확인해요. 다만 머클 트리만으로는 잔고가 마이너스인 가짜 계정을 넣어 합계를 줄이는 걸 막지 못해요. 바이낸스는 영지식 증명(zk-SNARK)으로 그런 계정이 없다는 것까지 보여요. 영지식이 가장 값을 하는 곳이에요.",
      en: "This shows that an exchange holds more than it owes its customers, the sum of their balances. Kraken does this today with a Merkle tree: each client checks that their own balance is in the total, and an outside accountant checks the holdings. A Merkle tree alone can't stop fake accounts with negative balances from shrinking the total; Binance uses a zero-knowledge proof (a zk-SNARK) to show there are none. This is where zero knowledge earns its cost.",
    },
    // 2026-12-23 원문 확인: 크라켄 페이지의 최근 스냅숏은 2026-09-30이다(전에 적은 2025-12-31은 페이지에 없다). 바이낸스의
    // https://www.binance.com/en/proof-of-reserves 회로 설명에 "The user's total net balance is not negative."가 있다(시작 연도는 안 적혀 있다).
    basedOn: { text: { ko: "크라켄의 준비금 증명 (2026-09-30 스냅숏 기준)", en: "Kraken's Proof of Reserves (snapshot of 2026-09-30)" }, url: "https://www.kraken.com/proof-of-reserves" },
    steps: [
      { path: ["visitors", "cex"], actor: CUSTOMER, title: { ko: "잔고를 맡긴다", en: "Keep a balance" },
        what: { ko: "고객들이 크라켄에 BTC와 달러를 맡겨요. 고객 잔고를 모두 더한 것이 크라켄의 부채예요.", en: "Clients keep BTC and dollars at Kraken. All their balances added up are what Kraken owes." } },
      { path: ["cex", "auditor"], title: { ko: "회계사가 그날의 잔고를 묶는다", en: "An accountant snapshots the balances" },
        what: { ko: "외부 회계사가 어느 날의 고객 잔고를 모아 머클 트리로 묶어요. 그리고 크라켄이 서명으로 자기 것임을 보인 체인 위 주소들의 보유량이 합계를 덮는지 확인해요.", en: "An outside accountant takes one day's client balances and combines them into a Merkle tree. It then checks that the holdings at the on-chain addresses Kraken proves it controls, by signing, cover the total." } },
      { path: ["visitors", "zkcheck"], actor: CUSTOMER, title: { ko: "내 잔고가 들어갔는지 본다", en: "Check that my balance is in" },
        what: { ko: "고객은 자기 머클 증명으로 자기 잔고가 합계에 들어갔는지 확인해요. 남의 잔고는 보이지 않아요.", en: "Each client uses their own Merkle proof to check that their balance is in the total. Nobody else's balance shows." } },
      { path: ["cex", "zkcheck"], title: { ko: "마이너스 계정이 없다는 증명", en: "Prove there are no negative accounts" },
        what: { ko: "트리에 잔고가 마이너스인 가짜 계정을 넣으면 합계가 작아 보여요. '모든 계정이 0 이상이고 합계가 맞다'는 영지식 증명이 그 길을 막아요. 바이낸스가 2023년에 더한 단계이고, 이 이야기에서는 설계 부분이에요.", en: "Fake accounts with negative balances in the tree would make the total look smaller. A zero-knowledge proof that every account is at least zero and the total is right closes that gap. Binance added this step in 2023; in this story it is the design part." } },
      { path: ["zkcheck"], title: { ko: "그래도 남는 한계", en: "What it still can't show" },
        what: { ko: "부채 쪽을 감춘 채로 증명해도, 보유량은 회계사가 확인한 그날 하루의 숫자예요. 그날만 코인을 빌려 왔다가 돌려보냈는지는 이 증명이 말해 주지 않아요.", en: "Even with the liabilities proven privately, the holdings are one day's figure that an accountant checked. Whether coins were borrowed for that day and sent back later, the proof can't say." } },
    ],
  },
  // jay, 2026-12-23: "Vitalik Buterin says EIP-8288 will enable private account abstraction … ; add scenario". 출처는 비탈릭의 글(2026-12-22)과
  // EIP-8288 초안. EIP 는 증명을 묶는 일만 정하고 계정 이야기는 없다. 계정 쪽은 따로 쓰는 중인 ERC 다. 마지막 단계의 "금액·시각"은 우리 설명이다.
  {
    id: "proof-private-accounts",
    boxName: { ko: "이더리움 (제안)", en: "Ethereum (proposal)" },
    title: { ko: "비공개 계정 추상화: 계정 여럿을 규칙 하나로, 서로 이어진 티 없이", en: "Private account abstraction: many accounts, one rule, no visible link" },
    summary: {
      ko: "계정을 여럿으로 나눠 쓰면 사생활은 지켜지지만, 키를 바꿀 때 계정마다 따로 바꿔야 해요. 한꺼번에 바꾸면 모두 한 사람 것이라는 게 드러나고요. 비탈릭 부테린의 제안은 '누가 이 계정을 쓸 수 있나'라는 규칙을 계정 밖 한곳에 두고, 계정에는 그 위치를 가린 값만 남기는 거예요. 돈을 쓸 때는 규칙을 지켰다는 것만 영지식으로 증명해요. 아직 쓸 수 없어요. 여러 증명을 하나로 묶어 주는 EIP-8288이 초안이고, 계정 쪽 표준(ERC)도 쓰는 중이에요.",
      en: "Splitting money across accounts protects privacy, but then a key change has to be made on each account, and changing them all together shows that they belong to one person. Vitalik Buterin's proposal keeps the rule for who may spend in one place outside the accounts, and each account holds only a hidden pointer to it. To spend, you prove with zero knowledge that the rule was met. It can't be used yet: EIP-8288, which combines many proofs into one, is a draft, and the standard for the accounts (an ERC) is still being written.",
    },
    basedOn: { text: { ko: "비탈릭 부테린: Private account abstraction (2026-12-22)", en: "Vitalik Buterin: Private account abstraction (2026-12-22)" }, url: "https://ethresear.ch/t/private-account-abstraction/26517" },
    steps: [
      { path: ["wallet", "devnet"], actor: OWNER, title: { ko: "규칙을 한곳에 둔다", en: "Keep the rule in one place" },
        what: { ko: "'내 키 셋 중 둘이 서명해야 한다' 같은 규칙 하나를 정해요. 규칙은 계정이 아니라 규칙만 모아 두는 컨트랙트의 한 자리에 있어요.", en: "The owner sets one rule, such as \"two of my three keys must sign\". It has a slot in a contract that holds only rules, not in any account." } },
      { path: ["wallet", "devnet"], actor: OWNER, title: { ko: "계정마다 가린 위치만 남긴다", en: "Give each account a hidden pointer" },
        what: { ko: "월급 계정, 저축 계정, 투자 계정이 모두 같은 규칙을 가리켜요. 하지만 계정마다 다른 난수를 섞은 해시로 적혀 있어서, 밖에서는 서로 다른 값으로만 보여요.", en: "The salary, savings and investing accounts all point to the same rule. Each pointer is a hash mixed with a different random number, so from outside they look unrelated." } },
      { path: ["wallet", "zkcheck"], actor: OWNER, title: { ko: "규칙을 지켰다고 증명한다", en: "Prove the rule was met" },
        what: { ko: "저축 계정에서 돈을 보낼 때 지갑이 증명을 만들어요. '이 계정이 가리키는 규칙이 있고, 이 거래는 그 규칙을 통과했다.' 어느 규칙인지는 말하지 않아요.", en: "To send from the savings account, the wallet builds a proof: this account points to a rule, and this transaction passes it. The proof doesn't say which rule." } },
      { path: ["zkcheck", "devnet"], title: { ko: "블록이 증명들을 하나로 묶는다", en: "The block combines the proofs into one" },
        what: { ko: "이런 증명은 하나에 128kB가 넘어서 거래마다 블록에 넣기엔 너무 커요. EIP-8288이 하는 일이 여기예요. 블록 안의 증명과 서명을 증명 하나로 바꿔서 모두 한 번에 확인해요. EIP 자체에는 계정을 감추는 내용이 없어요.", en: "One such proof takes over 128 kB, too much to put in a block for every transaction. This is EIP-8288's part: it replaces the proofs and signatures in a block with a single proof that covers them all. The EIP itself says nothing about hiding accounts." } },
      { path: ["wallet", "devnet"], actor: OWNER, title: { ko: "키는 한 번만 바꾼다", en: "Change the key once" },
        what: { ko: "키를 잃어버릴 것 같으면 규칙 한 곳만 고쳐요. 계정이 셋이든 천 개든 거래 한 번으로 끝나고, 계정들은 건드리지 않으니 키를 바꿨다고 서로 이어진 게 드러나지 않아요.", en: "If a key is at risk, the owner updates the rule and nothing else. Three accounts or a thousand, it's one transaction, and since the accounts themselves aren't touched, the change doesn't link them." } },
      { path: ["devnet"], title: { ko: "그래도 남는 한계", en: "What it still can't hide" },
        what: { ko: "감추는 건 규칙과 계정 사이의 연결이에요. 보통 계정끼리 돈을 옮기면 주소와 금액, 시각은 그대로 보여서 거기서 이어질 수 있어요. 또 체인의 저장 구조가 바뀔 때 미리 갱신하지 않은 계정은 비상구를 써야 하는데, 그때는 규칙의 위치가 공개돼요.", en: "It hides the link between the rule and the accounts. Move money between two ordinary accounts and the addresses, amount and time still show, which can link them. And if the chain's storage structure changes before an account is updated, the owner has to use an emergency exit that makes the rule's location public." } },
    ],
  },
];

// 보안 점검 — 노란 묶음의 Security 탭 (jay, 2026-12-22: "add this security issues to Yellow group" → "as one box like security").
// alice docs/tasks/plan-rabbit-clean-room.md 의 점검 열하나: 올겨울 사건과 디파이 해킹, 영지식 회로 버그 하나.
// **공개 페이지라서 우리 쪽 상태(무엇이 되고 안 되는지)는 적지 않는다.** 칸은 사건이 일어난 곳이 아니라 지도에서 같은 일을 맡는 자리다.
export const SECURITY: JvScenario[] = [
  {
    id: "sec-fake-interview",
    title: { ko: "1 · 가짜 면접: 코딩 테스트가 악성코드였다", en: "1 · The fake interview: the coding test was malware" },
    summary: { ko: "2026년 11월 1Password와 10월 말 바이낸스에서 같은 일이 있었어요. 개발자가 모르는 사람이 준 '코딩 테스트'를 돌렸고, 공격자는 거기서 회사 시스템까지 갔어요.", en: "It happened at 1Password in November 2026 and at Binance in late October. A developer ran a \"coding test\" from a stranger, and the attacker went from there into the company's systems." },
    basedOn: { text: { ko: "LinuxSecurity: 1Password 침해", en: "LinuxSecurity: the 1Password breach" }, url: "https://linuxsecurity.com/features/1password-fake-job-interview-linux-workstation" },
    steps: [
      { path: ["visitors"], title: { ko: "모르는 코드를 돌린다", en: "Run a stranger's code" },
        what: { ko: "채용 담당자라는 사람이 과제를 보내요. 1Password의 개발자는 개인 컴퓨터에서 돌렸고, 그 안에 악성코드가 있었어요.", en: "Someone posing as a recruiter sends a task. The 1Password developer ran it on a personal computer, and it carried malware." } },
      { path: ["github", "cloud"], title: { ko: "열쇠를 따라간다", en: "Follow the keys" },
        what: { ko: "공격자는 업무용 컴퓨터로 건너가 GitHub 토큰을 얻고, 실제 서비스에 코드를 넣었어요. 고객 계정 기록이 복사됐어요. 회사는 저장된 비밀번호가 열린 흔적은 없다고 해요.", en: "The attacker crossed to a work machine, took a GitHub token and got code into a live service. Customer account records were copied. The company says there is no sign that saved passwords were opened." } },
      { path: ["security", "visitors"], title: { ko: "막는 법: 깨끗한 방", en: "What stops it: a clean room" },
        what: { ko: "모르는 코드는 열쇠도, 인터넷도 없는 일회용 컨테이너에서만 돌려요. 끝나면 지워요. 열쇠가 있는 컴퓨터에서는 절대 돌리지 않아요.", en: "Unknown code runs only in a throwaway container with no keys and no internet, which is deleted afterwards. It never runs on a machine that holds keys." } },
    ],
  },
  {
    id: "sec-late-notice",
    title: { ko: "2 · 87시간 동안 아무도 몰랐다", en: "2 · Nobody noticed for 87 hours" },
    summary: { ko: "2026년 12월, 영어 시험 텝스의 홈페이지에서 회원 정보가 새어 나갔어요. 운영하는 곳은 공격이 시작되고 약 87시간 뒤에야 알았어요.", en: "In December 2026, member records leaked from the website of TEPS, a Korean English test. Its operator found out about 87 hours after the attack began." },
    basedOn: { text: { ko: "뉴닉: 텝스 홈페이지 해킹", en: "Newneek: the TEPS website hack (Korean)" }, url: "https://newneek.co/@newneek/article/49752" },
    steps: [
      { path: ["cloud"], title: { ko: "정보가 새어 나간다", en: "Records leak out" },
        what: { ko: "약 이틀에 걸쳐 이름, 생년월일, 휴대전화 번호 등 여섯 항목이 유출됐어요.", en: "Over about two days, six kinds of data leaked, including names, birth dates and mobile numbers." } },
      { path: ["cloud", "observer"], title: { ko: "알림이 없다", en: "No alert" },
        what: { ko: "공격이 끝나고도 하루 넘게 지나서야 알았어요. 늦게 알수록 회원에게 알리는 일도 늦어져요.", en: "It came to light more than a day after the leak had ended. The later you know, the later you can warn people." } },
      { path: ["security", "observer"], title: { ko: "막는 법: 먼저 울리는 알림", en: "What stops it: an alarm that rings first" },
        what: { ko: "평소와 다른 접속이나 오류가 늘면 사람에게 바로 알려요. 일부러 문제를 만들어, 알림이 몇 분 만에 오는지 재 봐요.", en: "Unusual access or a jump in errors alerts a person at once. Cause a problem on purpose and time how long the alert takes." } },
    ],
  },
  {
    id: "sec-eighteen-seconds",
    title: { ko: "3 · 로그인 한 번, 18초 만에 계정을 뺏긴다", en: "3 · One sign-in, and the account is gone in 18 seconds" },
    summary: { ko: "피싱 도구 하나가 265개 조직의 Microsoft 365 계정 286개에 들어갔어요. 로그인하고 18초 만에 공격자의 인증 앱까지 등록했어요.", en: "One phishing kit got into 286 Microsoft 365 accounts at 265 organisations. Within as little as 18 seconds of the sign-in, it had added the attacker's own authenticator." },
    basedOn: { text: { ko: "Huntress: Hostile Harbor 피싱 도구", en: "Huntress: the Hostile Harbor phishing kit" }, url: "https://www.huntress.com/blog/hostile-harbor-phishing-kit" },
    steps: [
      { path: ["visitors"], title: { ko: "가짜 링크를 누른다", en: "Click a fake link" },
        what: { ko: "진짜처럼 보이는 메일의 링크를 눌러요. 사람이 이상하다고 느끼기 전에 끝나요.", en: "Someone clicks a link in an email that looks real. It is over before they sense anything wrong." } },
      { path: ["security", "visitors"], title: { ko: "막는 법: 패스키와 기기 목록", en: "What stops it: passkeys and the device list" },
        what: { ko: "패스키는 진짜 사이트에서만 작동해서 가짜 화면으로는 중계할 수 없어요. 이미 뺏겼다면 비밀번호만 바꾸지 말고, 열린 로그인을 모두 끊고 모르는 인증 앱을 지워요.", en: "A passkey works only on the real site, so a fake page has nothing to relay. If the account is already taken, don't stop at the password: end every session and remove any authenticator you don't know." } },
    ],
  },
  {
    id: "sec-forgotten-server",
    title: { ko: "4 · 아무도 안 쓰는 서버", en: "4 · The server nobody used" },
    summary: { ko: "한컴위드에서 기록 25,903건이 새어 나갔어요. 나간 곳은 쓰지 않던 백업 서버였어요.", en: "25,903 records leaked from Hancom With, a Korean security company. They came from a backup server that was no longer in use." },
    basedOn: { text: { ko: "바이라인네트워크: 한컴위드 유출", en: "Byline Network: the Hancom With leak (Korean)" }, url: "https://byline.network/2026/12/29-584/" },
    steps: [
      { path: ["cloud"], title: { ko: "잊힌 서버로 들어온다", en: "Enter through the forgotten server" },
        what: { ko: "쓰지 않는 서버는 보는 사람도, 고치는 사람도 없어요. 그런데 데이터는 그대로 남아 있어요.", en: "Nobody watches or patches a server that nobody uses. The data is still on it." } },
      { path: ["security", "cloud"], title: { ko: "막는 법: 안 쓰면 끈다", en: "What stops it: turn it off" },
        what: { ko: "한 달에 한 번 켜져 있는 것을 모두 적고, 하나마다 '누가 쓰나'를 물어요. 답이 없으면 데이터까지 지워요.", en: "Once a month, list everything that is running and ask who uses it. If nobody does, remove it, data included." } },
    ],
  },
  {
    id: "sec-first-step",
    title: { ko: "5 · 그래도 일이 났을 때: 첫 한 장", en: "5 · When it happens anyway: the first page" },
    summary: { ko: "앞의 네 사건 모두에 필요한 것이에요. 놀란 상태에서는 순서를 떠올리기 어려우니, 미리 한 장에 적어 둬요.", en: "All four cases above needed this. It is hard to think of the right order while alarmed, so write it on one page beforehand." },
    steps: [
      { path: ["security", "visitors"], title: { ko: "연결을 끊는다", en: "Disconnect" },
        what: { ko: "의심되는 컴퓨터를 인터넷에서 떼어 내요. 그 컴퓨터로는 아무것도 고치지 않아요.", en: "Take the suspect computer off the internet. Fix nothing from that computer." } },
      { path: ["security", "cloud"], title: { ko: "다른 기기에서 열쇠를 바꾼다", en: "Change the keys from another device" },
        what: { ko: "깨끗한 기기에서 토큰과 비밀번호를 바꾸고, 열려 있는 로그인을 모두 끊어요.", en: "From a clean device, replace tokens and passwords and end every open session." } },
      { path: ["security", "signers"], title: { ko: "자금을 옮긴다", en: "Move the funds" },
        what: { ko: "그 컴퓨터에 지갑 키가 있었다면, 다른 기기에서 새로 만든 지갑으로 옮겨요.", en: "If a wallet key was on that computer, move the funds to a new wallet made on another device." } },
    ],
  },
  {
    id: "sec-drift",
    title: { ko: "6 · 드리프트: 미리 받아 둔 서명", en: "6 · Drift: signatures collected in advance" },
    summary: { ko: "2026년 4월 솔라나의 드리프트에서 약 2억 8천만 달러가 빠져나갔어요. 컨트랙트 버그는 없었어요. 보안 위원 다섯 가운데 둘이 미리 한 서명이 쓰였어요.", en: "In April 2026 about $280 million was drained from Drift on Solana. No contract bug was involved: signatures that two of its five Security Council members had given in advance were used." },
    basedOn: { text: { ko: "BlockSec: 드리프트 사고 분석", en: "BlockSec: the Drift incident" }, url: "https://blocksec.com/blog/drift-protocol-incident-multisig-governance-compromise-via-durable-nonce-exploitation" },
    steps: [
      { path: ["signers"], title: { ko: "서명 둘을 받아 낸다", en: "Get two signatures" },
        what: { ko: "위원 둘이 관리자 거래에 서명해요. 속아서 한 것으로 보여요. 솔라나의 '오래가는 논스' 때문에 그 서명은 만료되지 않았어요.", en: "Two members sign admin transactions, most likely after being tricked. Solana's durable nonces kept those signatures from expiring." } },
      { path: ["signers", "devnet"], title: { ko: "일주일 넘게 지나 쓴다", en: "Use them more than a week later" },
        what: { ko: "공격자가 서명을 체인에 올려 관리자 권한을 얻고 자금을 빼내요.", en: "The attacker sends them to the chain, takes over admin and drains the funds." } },
      { path: ["security", "signers"], title: { ko: "막는 법: 만료와 기다림", en: "What stops it: an expiry and a wait" },
        what: { ko: "서명에는 짧은 유효 시간을 두고, 관리자를 바꾸는 일은 하루나 이틀 기다린 뒤에 실행해요. 그 사이에 누군가 알아채고 멈출 수 있어요.", en: "Give signatures a short life, and make an admin change wait a day or two before it takes effect. Someone can notice and stop it in that time." } },
    ],
  },
  {
    id: "sec-resolv",
    title: { ko: "7 · 리졸브: 열쇠 하나로 8천만 개를 찍었다", en: "7 · Resolv: one key minted 80 million" },
    summary: { ko: "2026년 3월, 스테이블코인 USR을 찍는 권한이 클라우드의 열쇠 하나에 있었고 상한도 없었어요. 공격자는 약 2,500만 달러를 가져갔어요.", en: "In March 2026, one key in the cloud controlled minting of the USR stablecoin, with no cap. The attacker took about $25 million." },
    basedOn: { text: { ko: "The Block: 리졸브 USR", en: "The Block: Resolv's USR" }, url: "https://www.theblock.co/post/394582/resolvs-usr-stablecoin-depegs-after-attacker-mints-80-million-unbacked-tokens-extracts-roughly-25-million" },
    steps: [
      { path: ["cloud"], title: { ko: "열쇠를 얻는다", en: "Get the key" },
        what: { ko: "공격자가 발행을 승인하는 클라우드의 열쇠를 손에 넣어요.", en: "The attacker gets hold of the cloud key that approves minting." } },
      { path: ["issuer", "devnet"], title: { ko: "담보 없이 찍는다", en: "Mint without backing" },
        what: { ko: "10만~20만 달러어치 USDC만 넣고 USR 약 8천만 개를 찍어 팔아요. 커브에서 USR 값이 한때 약 3센트까지 떨어졌어요.", en: "With only $100,000 to $200,000 of USDC, they mint about 80 million USR and sell it. On Curve, USR fell to about 3 cents." } },
      { path: ["security", "issuer"], title: { ko: "막는 법: 상한과 여러 열쇠", en: "What stops it: a cap and more than one key" },
        what: { ko: "컨트랙트가 준비금보다 많이 찍는 걸 거절하고, 한 번과 하루에 찍을 수 있는 양을 정해 둬요. 발행에는 열쇠가 둘 이상 필요하게 해요.", en: "The contract refuses to mint more than the reserves and limits each mint and each day. Minting needs at least two keys." } },
    ],
  },
  {
    id: "sec-balancer",
    title: { ko: "8 · 밸런서: 아주 작은 반올림을 수없이", en: "8 · Balancer: a tiny rounding error, many times over" },
    summary: { ko: "2025년 11월 밸런서 V2에서 약 1억 달러가 빠져나갔어요. 감사를 받고 몇 년 동안 잘 돌던 코드였어요.", en: "In November 2025 roughly $100 million was drained from Balancer V2. The code had been audited and had run for years." },
    basedOn: { text: { ko: "Trail of Bits: 밸런서 해킹 분석", en: "Trail of Bits: the Balancer hack" }, url: "https://blog.trailofbits.com/2025/11/07/balancer-hack-analysis-and-guidance-for-the-defi-ecosystem/" },
    steps: [
      { path: ["exchange"], title: { ko: "풀을 거의 비운다", en: "Nearly empty the pool" },
        what: { ko: "남은 양이 아주 적으면 반올림 오차 하나가 크게 느껴져요. 교환 경로 하나가 풀에 불리한 쪽으로 반올림했어요.", en: "When very little is left, one rounding error matters. One swap path rounded against the pool." } },
      { path: ["exchange", "devnet"], title: { ko: "한 거래 안에서 되풀이한다", en: "Repeat it inside one transaction" },
        what: { ko: "작은 교환을 한 묶음으로 수없이 되풀이해 오차를 쌓아요.", en: "Many tiny swaps in one batch let the errors add up." } },
      { path: ["security", "exchange"], title: { ko: "막는 법: 풀에 유리하게, 그리고 무작위 시험", en: "What stops it: round for the pool, then fuzz" },
        what: { ko: "모든 나눗셈을 풀에 유리한 쪽으로 반올림하고, 풀이 완전히 비지 않게 조금은 묶어 둬요. 거의 빈 풀에서 작은 교환을 수천 번 무작위로 돌려 풀이 손해 보지 않는지 시험해요.", en: "Round every division in the pool's favour, and lock a little liquidity so the pool is never empty. Then run thousands of random tiny swaps on a nearly empty pool and check that it never loses." } },
    ],
  },
  {
    id: "sec-cork",
    title: { ko: "9 · 코크: 누가 불렀는지 묻지 않은 훅", en: "9 · Cork: the hook that didn't ask who was calling" },
    summary: { ko: "2025년 5월 코크에서 약 1,200만 달러가 빠져나갔어요. 유니스왑 v4 훅이 부른 쪽을 확인하지 않은 것이 한 원인이었고, 감사 네 번이 놓쳤어요.", en: "In May 2025 about $12 million was drained from Cork. One cause was a Uniswap v4 hook that didn't check its caller, and four audits missed it." },
    basedOn: { text: { ko: "코크의 사고 보고서", en: "Cork's own post-mortem" }, url: "https://www.cork.tech/blog/post-mortem" },
    steps: [
      { path: ["defi"], title: { ko: "훅을 직접 부른다", en: "Call the hook directly" },
        what: { ko: "훅은 유니스왑의 PoolManager만 불러야 해요. 공격자의 컨트랙트가 가짜 마켓 정보를 넣어 직접 불렀어요.", en: "Only Uniswap's PoolManager should call a hook. The attacker's own contract called it with made-up market data." } },
      { path: ["defi", "devnet"], title: { ko: "금고를 비운다", en: "Empty the vault" },
        what: { ko: "가격 계산의 약점과 합쳐서 금고의 토큰을 꺼내 가요.", en: "Combined with a weakness in the pricing, it takes the vault's tokens." } },
      { path: ["security", "defi"], title: { ko: "막는 법: 부른 쪽부터 확인", en: "What stops it: check the caller first" },
        what: { ko: "훅의 모든 함수가 PoolManager가 부른 것인지 먼저 확인하고, 아니면 거절해요. 다른 주소에서 부르면 실패하는 시험도 둬요.", en: "Every hook function first checks that PoolManager is calling and refuses anyone else. A test calls it from another address and must fail." } },
    ],
  },
  {
    id: "sec-kiloex",
    title: { ko: "10 · 킬로엑스: 전달한 쪽만 믿었다", en: "10 · KiloEx: it trusted the messenger" },
    summary: { ko: "2025년 4월 킬로엑스에서 약 750만 달러가 빠져나갔고, 나중에 모두 돌아왔어요. 요청이 믿는 전달자를 거쳤는지만 보고, 누가 서명했는지는 보지 않았어요.", en: "In April 2025 about $7.5 million was taken from KiloEx, and all of it was later returned. The contract checked that a request came through a trusted forwarder, but not who had signed it." },
    basedOn: { text: { ko: "코인텔레그래프: 킬로엑스", en: "Cointelegraph: KiloEx" }, url: "https://cointelegraph.com/news/kiloex-exploited-attacker-used-price-oracle-7-5-million" },
    steps: [
      { path: ["relayer"], title: { ko: "가격 담당인 척한다", en: "Pose as the price keeper" },
        what: { ko: "남의 이름으로 된 요청을 전달자에게 보내요. 전달자는 그대로 넘겨요.", en: "The attacker sends the forwarder a request in someone else's name, and it passes the request on." } },
      { path: ["relayer", "devnet"], title: { ko: "가격을 마음대로 정한다", en: "Set any price" },
        what: { ko: "ETH를 100달러로 정해 사고, 10,000달러로 바꿔 팔아요.", en: "They set ETH to $100, buy, then set it to $10,000 and sell." } },
      { path: ["security", "relayer"], title: { ko: "막는 법: 서명은 컨트랙트가 확인", en: "What stops it: the contract checks the signer" },
        what: { ko: "전달자를 거쳤더라도 컨트랙트가 서명한 사람을 직접 확인해요. 가격이 한 번에 크게 바뀌면 멈춰요.", en: "Even through a forwarder, the contract itself checks who signed. A sudden large price change stops trading." } },
    ],
  },
  {
    id: "sec-tornado",
    title: { ko: "11 · 토네이도 캐시: 조건 하나가 빠진 회로", en: "11 · Tornado Cash: a circuit missing one constraint" },
    summary: { ko: "2019년에 발견됐고, 잃은 돈은 없어요. 영지식 회로의 한 줄이 값을 계산만 하고 검증 조건으로 묶지 않아서, 가짜 증명을 만들 수 있었어요.", en: "Found in 2019, with nothing lost. One line of a zero-knowledge circuit computed a value without constraining it, so a fake proof was possible." },
    basedOn: { text: { ko: "Trail of Bits: Circomspect", en: "Trail of Bits: Circomspect" }, url: "https://blog.trailofbits.com/2022/09/15/it-pays-to-be-circomspect/" },
    steps: [
      { path: ["zkcheck"], title: { ko: "가짜 증명이 통과한다", en: "A fake proof passes" },
        what: { ko: "해시 값을 <==가 아니라 =로 적었어요. 그래서 증명하는 사람이 아무 값이나 넣고 남의 예금을 꺼낼 수 있었어요.", en: "The hash was set with = instead of <==. A prover could put in any value and withdraw someone else's deposit." } },
      { path: ["zkcheck"], title: { ko: "보통 시험으로는 안 보인다", en: "Ordinary tests don't see it" },
        what: { ko: "정직한 증명은 늘 맞게 나왔어요. 거짓 증명을 넣어 봐야만 드러나요. 팀이 먼저 이 버그로 예금을 모두 옮기고, 고쳐서 다시 배포했어요.", en: "Honest proofs always came out right. Only a dishonest one shows the gap. The team used the bug first to move every deposit to safety, then redeployed with the fix." } },
      { path: ["security", "zkcheck"], title: { ko: "막는 법: 거짓 증명으로 시험", en: "What stops it: test with a forged proof" },
        what: { ko: "바꿀 때마다 빠진 조건을 찾는 도구(circomspect)를 돌리고, 위조한 값을 넣은 증명이 거절되는지 시험해요.", en: "Run a tool that finds missing constraints (circomspect) on every change, and test that a proof with forged values is refused." } },
    ],
  },
];

// On-call 탭 (jay, 2026-12-22: "a 담당자 catch the telegram alert message from a observer process and write a message on slack and
// the agent can modify and deploy to production with 담당자 approval" → "Add this scenario to this table as red color").
// 넷째 묶음(빨강)의 하나뿐인 탭. 설계는 alice docs/tasks/plan-rabbit-on-call-agent.md 시나리오 8.
const ON_DUTY: Txt = { ko: "담당자", en: "Person in charge" };
const FIXER: Txt = { ko: "에이전트", en: "Agent" };

export const ONCALL: JvScenario = {
  id: "on-call",
  tabLabel: "On-call",
  title: { ko: "알림이 승인된 배포가 된다", en: "An alert becomes an approved deploy" },
  summary: {
    ko: "서비스에 오류가 늘면 감시 프로그램이 담당자에게 텔레그램으로 알려요. 담당자가 Slack에서 에이전트에게 부탁하면, 에이전트가 원인을 찾아 고치고, 담당자가 승인한 버전만 배포해요. 설계이고, 아직 돌지 않아요.",
    en: "When errors jump, an observer alerts the person in charge on Telegram. They ask the agent on Slack, the agent finds the cause and fixes it, and only the version they approve is deployed. This is a design and doesn't run yet.",
  },
  steps: [
    { path: ["cloud", "observer"], actor: { ko: "감시 프로그램", en: "Observer" }, title: { ko: "텔레그램으로 알린다", en: "Send a Telegram alert" },
      what: { ko: "로그에서 오류가 갑자기 늘어난 걸 보고 알림 하나를 보내요. 어느 서비스에서, 무슨 오류가, 몇 번, 언제부터 났는지 적혀 있어요.", en: "It sees errors jump in the logs and sends one message: which service, which error, how many, and since when." } },
    { path: ["slack"], actor: ON_DUTY, title: { ko: "Slack에서 부탁한다", en: "Ask on Slack" },
      what: { ko: "알림을 읽고 에이전트에게 \"로그인 오류 좀 봐 줘\"라고 써요. 정해진 사람의 말만 일을 시작시켜요.", en: "They read the alert and write to the agent: \"Look into the sign-in errors.\" Only a named person's message starts any work." } },
    { path: ["slack", "claudecode", "llm"], actor: FIXER, title: { ko: "원인을 찾아 답한다", en: "Find the cause" },
      what: { ko: "로그와 코드를 읽고 원인, 근거, 고칠 방법 두세 가지를 같은 스레드에 답해요. 이때는 아무것도 바꾸지 않아요.", en: "It reads the logs and the code, then replies in the thread with the cause, the evidence and two or three options. Nothing is changed yet." } },
    { path: ["slack", "claudecode", "github"], actor: FIXER, title: { ko: "고른 방법으로 고친다", en: "Make the chosen fix" },
      what: { ko: "담당자가 방법을 고르면, 문제를 재현하는 테스트를 먼저 쓰고 고친 다음 풀 리퀘스트를 열어요. 자동 검사가 돌아요.", en: "Once the person picks an option, it writes a test that shows the fault, fixes it and opens a pull request. The checks run." } },
    { path: ["github", "claudecode", "slack"], actor: ON_DUTY, title: { ko: "그 버전만 승인한다", en: "Approve that one version" },
      what: { ko: "바뀐 내용을 읽고 배포 승인 버튼을 눌러요. 승인은 정확히 그 커밋에만 통해요. 코드가 바뀌거나 30분이 지나면 무효예요.", en: "They read the change and press Approve deploy. The approval covers that exact commit, and it ends if the code changes or 30 minutes pass." } },
    { path: ["github", "cloud", "rabbit"], actor: { ko: "배포 작업", en: "Deploy job" }, title: { ko: "승인된 버전을 배포한다", en: "Deploy the approved version" },
      what: { ko: "배포 키는 에이전트가 아니라 따로 있는 배포 작업이 갖고 있고, 승인된 커밋만 받아요.", en: "A separate job holds the deploy key, not the agent, and it accepts only the approved commit." } },
    { path: ["cloud", "observer"], actor: { ko: "감시 프로그램", en: "Observer" }, title: { ko: "10분 동안 지켜본다", en: "Watch for ten minutes" },
      what: { ko: "오류가 줄면 끝이에요. 오히려 늘면 배포 작업이 이전 버전으로 되돌리고 담당자에게 알려요. 다시 고치려면 새 승인이 필요해요.", en: "If the errors fall, it's done. If they rise, the deploy job puts the previous version back and the person is told. A second fix needs a new approval." } },
  ],
};

// Model Mix 탭 (jay, 2026-12-23: 한 개발자가 Opencode에서 역할마다 모델을 고른 하네스 설정 캡처를 보내며 "이거 Red group에 넣어주고").
// 빨간 묶음, On-call 다음. 첫 흐름은 그 게시물의 역할과 모델(이름만 공개됐고 역할이 하는 일은 이름을 보고 풀어 쓴 것), 둘째와 셋째는 우리 설계다.
// 값은 OpenRouter 모델 목록(2026-12-23 확인): 출력 100만 토큰에 gpt-6.3-astra 40달러, gemini-4-neon 15달러, deepseek-v4.1-flash 0.59달러.
const MIX_LEAD: Txt = { ko: "리드 · Gemini 4 Neon (중간)", en: "Lead · Gemini 4 Neon (medium)" };
const MIX_ORCH: Txt = { ko: "오케스트레이터 · Gemini 4 Neon (높음)", en: "Orchestrator · Gemini 4 Neon (high)" };
const MIX_BUILDER: Txt = { ko: "빌더 · DeepSeek V4.1 Flash (높음)", en: "Builder · DeepSeek V4.1 Flash (high)" };
const MIX_REVIEWER: Txt = { ko: "리뷰어 · GPT-6.3 Astra (최고)", en: "Reviewer · GPT-6.3 Astra (xhigh)" };
const MIX_OPERATOR: Txt = { ko: "운영 역할 · GPT-6.3 Astra (중간)", en: "Operator role · GPT-6.3 Astra (medium)" };
const HARNESS: Txt = { ko: "하네스", en: "Harness" };
const CODER: Txt = { ko: "코딩 에이전트", en: "Coding agent" };

export const MODEL_MIX: JvScenario[] = [
  {
    id: "mix-five",
    title: { ko: "1. 역할 다섯을 거치는 일 하나", en: "1. One task through five roles" },
    summary: {
      ko: "한 개발자가 공개한 설정이에요. 하네스 하나에서 역할마다 다른 회사의 모델을 써요. 계획과 나누기는 Gemini 4 Neon, 코드 쓰기는 DeepSeek V4.1 Flash, 리뷰와 마무리는 GPT-6.3 Astra예요. 공개된 건 역할 이름과 모델뿐이라, 역할마다 하는 일은 이름을 보고 우리가 풀어 썼어요.",
      en: "A setup one developer posted: one harness, and a different company's model for each role. Gemini 4 Neon plans and splits the work, DeepSeek V4.1 Flash writes the code, and GPT-6.3 Astra reviews and finishes. Only the role names and models were posted, so what each role does is our reading of the names.",
    },
    basedOn: { text: { ko: "한 개발자의 공개 게시물(2026년 12월, 화면 캡처로 받아 링크는 없음)", en: "A developer's public post (December 2026), received as a screenshot, so no link" } },
    steps: [
      { path: ["operator", "harness"], actor: OWNER, title: { ko: "일을 하나 맡긴다", en: "Hand over one task" },
        what: { ko: "\"로그인 API에 요청 횟수 제한을 넣어 줘\"처럼 한 줄로 맡겨요. 하네스는 먼저 리드에게 넘겨요.", en: "One line, such as \"add a rate limit to the login API\". The harness hands it to the lead first." } },
      { path: ["harness", "models"], actor: MIX_LEAD, title: { ko: "계획을 세운다", en: "Plan the work" },
        what: { ko: "저장소를 훑고 짧은 계획을 써요. 고칠 파일, 더할 테스트, 무엇이 되면 끝인지요. 노력 수준은 중간이에요.", en: "It skims the repository and writes a short plan: files to change, tests to add, and what done means. Effort: medium." } },
      { path: ["harness", "models"], actor: MIX_ORCH, title: { ko: "나누고 순서를 정한다", en: "Split and order" },
        what: { ko: "계획을 작은 일로 쪼개고, 순서와 동시에 돌릴 수 있는 것을 정해요. 여기서 잘못 나누면 뒤의 단계가 모두 손해라서 노력 수준이 높아요.", en: "It cuts the plan into small tasks, orders them and marks what can run at once. A bad split costs every later step, so effort is high." } },
      { path: ["harness", "models"], actor: MIX_BUILDER, title: { ko: "코드를 쓴다", en: "Write the code" },
        what: { ko: "작은 일마다 코드와 테스트를 써요. 토큰을 가장 많이 쓰는 자리라 가장 싼 모델을 둬요. OpenRouter 정가로 출력 100만 토큰에 GPT-6.3 Astra는 40달러, DeepSeek V4.1 Flash는 1달러가 안 돼요(2026-12-23).", en: "It writes the code and tests for each small task. This role spends the most tokens, so it gets the cheapest model: per million output tokens on OpenRouter, GPT-6.3 Astra lists at $40 and DeepSeek V4.1 Flash under $1 (2026-12-23)." } },
      { path: ["harness", "models"], actor: MIX_REVIEWER, title: { ko: "다른 회사 모델이 리뷰한다", en: "Another company's model reviews" },
        what: { ko: "가장 높은 노력 수준으로 바뀐 부분을 읽어요. 다른 회사 모델은 빌더와 버릇이 달라서, 빌더가 자기 코드에서 못 보는 걸 잡기 쉬워요. 가장 비싼 자리라 저장소 전체가 아니라 바뀐 부분만 읽혀요.", en: "It reads the diff at the highest effort. A model from another company has different habits, so it is more likely to catch what the builder can't see in its own code. It is the priciest seat, so it reads the diff, not the whole repository." } },
      { path: ["harness", "github"], actor: MIX_OPERATOR, title: { ko: "검사를 돌리고 풀 리퀘스트를 연다", en: "Run the checks, open the pull request" },
        what: { ko: "테스트와 린트를 돌리고, 풀 리퀘스트 설명을 쓰고, 브랜치를 올려요. 정해진 절차라 노력 수준은 중간이에요.", en: "It runs the tests and lint, writes the pull request description and pushes the branch. These are set steps, so effort is medium." } },
      { path: ["github", "harness", "operator"], actor: OWNER, title: { ko: "머지하거나 돌려보낸다", en: "Merge or send it back" },
        what: { ko: "풀 리퀘스트와 리뷰어의 메모를 읽고 머지하거나, 고칠 점을 한 줄로 적어 돌려보내요.", en: "It reads the pull request and the reviewer's notes, then merges, or sends it back with one line on what to change." } },
    ],
  },
  {
    id: "mix-down",
    title: { ko: "2. 일하는 중에 한 회사가 멈춘다", en: "2. A provider stops in the middle of a task" },
    summary: {
      ko: "모델을 섞으면 회사 셋에 기대요. 하나가 멈추거나 한도에 걸리면 그 역할만 미리 정해 둔 다른 모델로 바꾸고, 어느 커밋을 어느 모델이 썼는지 남겨요. 우리 설계예요.",
      en: "Mixing models means leaning on three companies. When one stops or hits a limit, only that role moves to a model named in advance, and each commit records which model wrote it. This is our design.",
    },
    steps: [
      { path: ["harness", "models"], actor: { ko: "빌더", en: "Builder" }, title: { ko: "한도에 걸린다", en: "Hit a limit" },
        what: { ko: "빌더의 회사가 '요청이 너무 많다'(429)고 답하거나 멈춰요. 하네스는 조금씩 더 기다리며 몇 번 다시 해요.", en: "The builder's provider answers \"too many requests\" (429), or is down. The harness retries a few times, waiting a little longer each time." } },
      { path: ["harness", "llm"], actor: HARNESS, title: { ko: "정해 둔 대체 모델로 바꾼다", en: "Switch to the named fallback" },
        what: { ko: "설정에 미리 적어 둔 대체 모델(예: Claude Sonnet 5.6)로 그 역할만 바꿔요. 다른 역할은 그대로예요. 대체 모델이 적혀 있지 않으면 멈추고 소유자에게 물어요.", en: "Only that role moves to the fallback written in the config in advance, for example Claude Sonnet 5.6; the other roles stay. With no fallback written down, it stops and asks the owner." } },
      { path: ["harness", "models"], actor: HARNESS, title: { ko: "리뷰어는 다른 회사로 둔다", en: "Keep the reviewer at another company" },
        what: { ko: "대체 모델이 리뷰어와 같은 회사라면 리뷰어도 바꿔요. 어떤 모델도 자기 회사 모델이 쓴 코드를 리뷰하지 않게요.", en: "If the fallback comes from the reviewer's company, the reviewer changes too, so no model reviews code written by its own company's model." } },
      { path: ["harness", "github"], actor: MIX_OPERATOR, title: { ko: "커밋에 모델을 적는다", en: "Name the model in each commit" },
        what: { ko: "커밋마다 어느 역할의 어느 모델이 썼는지 한 줄을 붙여요. 나중에 버그가 나면 누구의 코드인지 바로 보여요.", en: "Each commit gets one line saying which role and which model wrote it, so a later bug shows at once whose code it was." } },
      { path: ["github", "harness", "operator"], actor: OWNER, title: { ko: "바뀐 것을 본다", en: "See what changed" },
        what: { ko: "풀 리퀘스트 맨 위에 '빌더: DeepSeek → Claude Sonnet (14:20부터, 429)'처럼 적혀 있어요. 값과 품질이 달라졌을 수 있다는 걸 소유자가 알아요.", en: "The top of the pull request says, for example, \"Builder: DeepSeek → Claude Sonnet (from 14:20, 429)\", so the owner knows cost and quality may have changed." } },
    ],
  },
  {
    id: "mix-ours",
    title: { ko: "3. 우리 설계: Claude Code가 만들고 다른 회사가 리뷰한다", en: "3. Our design: Claude Code builds, another company reviews" },
    summary: {
      ko: "Jayverse의 코드는 지금 Claude Code가 써요. 모델을 다 바꾸는 대신, 머지 전에 다른 회사 모델의 리뷰어 하나만 더하는 설계예요. 리뷰어는 바뀐 부분과 테스트 결과만 받고, 키나 비밀은 받지 않아요. 아직 돌지 않아요.",
      en: "Jayverse's code is written by Claude Code today. Instead of changing every model, this design adds one reviewer from another company before the merge. The reviewer gets only the diff and the test results, never keys or secrets. It doesn't run yet.",
    },
    steps: [
      { path: ["operator", "claudecode"], actor: OWNER, title: { ko: "평소처럼 맡긴다", en: "Hand it over as usual" },
        what: { ko: "일 하나를 브랜치에서 맡겨요. 계획과 코드는 지금처럼 Claude Code가 해요.", en: "A task goes to Claude Code on its own branch; planning and code stay as they are now." } },
      { path: ["claudecode", "github"], actor: CODER, title: { ko: "풀 리퀘스트를 연다", en: "Open the pull request" },
        what: { ko: "타입 검사와 테스트를 돌리고 풀 리퀘스트를 열어요.", en: "It runs the typecheck and the tests, and opens the pull request." } },
      { path: ["github", "harness", "models"], actor: { ko: "리뷰어 · 다른 회사 모델", en: "Reviewer · another company's model" }, title: { ko: "바뀐 부분만 읽는다", en: "Read only the diff" },
        what: { ko: "하네스의 리뷰어 역할이 바뀐 부분과 테스트 결과만 받아 읽어요. 저장소 전체, 환경 파일, 키는 넘기지 않아요.", en: "The harness's reviewer role gets only the diff and the test results. The whole repository, env files and keys are never sent." } },
      { path: ["harness", "github"], actor: { ko: "리뷰어", en: "Reviewer" }, title: { ko: "메모를 단다", en: "Leave notes" },
        what: { ko: "찾은 문제를 줄마다 메모로 달고, 막아야 할 것과 제안을 나눠 적어요.", en: "It leaves notes on the lines and keeps blockers apart from suggestions." } },
      { path: ["github", "claudecode"], actor: CODER, title: { ko: "막을 것만 고친다", en: "Fix the blockers" },
        what: { ko: "막아야 할 메모만 고치고, 제안은 소유자가 고르게 남겨요.", en: "It fixes only the blockers and leaves the suggestions for the owner to pick." } },
      { path: ["claudecode", "operator"], actor: OWNER, title: { ko: "읽고 머지한다", en: "Read and merge" },
        what: { ko: "두 회사의 모델을 거친 풀 리퀘스트를 읽고 머지해요. 리뷰어 값은 바뀐 부분이 클수록 커지니, 작은 풀 리퀘스트가 여기서도 싸요.", en: "It reads a pull request that two companies' models have looked at, and merges. The reviewer's cost grows with the diff, so small pull requests are cheaper here too." } },
    ],
  },
];

// Project Flow 탭 (jay, 2026-12-23: "하나더 레드 그룹에 넣어줄게 있는 프로젝트 진행이야. 그건 pocs-my-workflow.html 이 문서를 참고하고 네가
// 중요하다고 생각하는것도 넣어줘"). 빨간 묶음의 마지막. 운영자의 비공개 워크플로 노트에서 설계 수준의 원칙만 옮겼다(재시작 절차, 자주 커밋,
// 범위를 나눈 위임, 자동 검사와 손 검사, 세 층의 문서, 검증 비용). 파일 이름, 스크립트, 환경 변수, 키는 공개 페이지라 넣지 않는다.
// 4번의 시간 기록과 주간 숫자, 2번의 관문 리뷰, 3번의 되돌리기 커밋은 Claude가 더한 것.
export const PROJECT_FLOW: JvScenario[] = [
  {
    id: "proj-resume",
    title: { ko: "1. 어느 컴퓨터에서든 멈춘 곳에서 다시 시작한다", en: "1. Pick up where you left off, on any computer" },
    summary: {
      ko: "새 세션은 대화 기록 없이 시작해요. 그래서 일의 상태를 세 층의 문서에 둬요. 맨 위의 짧은 지금 상태, 요약과 링크로 된 계획 본문, 지우지 않는 원본 로그(하루 기록과 커밋)예요. 다시 시작할 때는 위에서부터 필요한 만큼만 읽어요. Jayverse가 지금 이렇게 일해요.",
      en: "A new session starts with no chat history, so the state of the work lives in three layers of documents: a short current state on top, the plan body of summaries and links, and a raw log that is never deleted (each day's history and the commits). Resuming reads from the top, only as deep as it needs. This is how Jayverse is built today.",
    },
    basedOn: { text: { ko: "원본은 두고 요약은 읽을 때 한다: Arjun Kumar, \"The bitter lesson for agent memory\", Hatchery, 2026-12-02", en: "Keep the original and summarise when reading: Arjun Kumar, \"The bitter lesson for agent memory\", Hatchery, 2026-12-02" }, url: "https://hatchery.build/blog/the-bitter-lesson-for-agent-memory" },
    steps: [
      { path: ["operator", "claudecode"], actor: OWNER, title: { ko: "계획 문서 하나만 건넨다", en: "Point it at one plan doc" },
        what: { ko: "다른 컴퓨터에서 새 세션을 열고 계획 문서 하나만 알려 줘요. 지난 대화는 없어요.", en: "On another computer, open a new session and give it just the plan doc. There's no earlier chat." } },
      { path: ["claudecode", "plandoc"], actor: CODER, title: { ko: "맨 위 요약부터 읽는다", en: "Read the summary on top" },
        what: { ko: "상태, 브랜치, 다음 할 일만 먼저 읽어요. 처음부터 끝까지 읽지 않아요.", en: "Status, branch and next step first, not the whole document." } },
      { path: ["plandoc", "github"], actor: CODER, title: { ko: "필요할 때만 로그로 내려간다", en: "Go down to the log only when needed" },
        what: { ko: "왜 그렇게 정했는지 알아야 하면 요약의 링크를 따라 그날의 기록과 커밋을 읽어요. 원본은 덧붙이기만 하고 지우지 않아서 언제든 그대로 있어요.", en: "When it needs to know why, it follows the summary's link to that day's entry and the commits. Originals are only appended to, never deleted, so they are always there." } },
      { path: ["claudecode", "checks"], actor: CODER, title: { ko: "테스트로 지금 상태를 본다", en: "Let the tests report the state" },
        what: { ko: "무엇이든 바꾸기 전에 테스트를 돌려 지금 되는 것과 안 되는 것을 확인해요. 기억이 아니라 문서와 테스트가 기준이에요.", en: "Before changing anything, it runs the tests to see what works now. The docs and the tests are the reference, not anyone's memory." } },
      { path: ["claudecode", "github"], actor: CODER, title: { ko: "같은 브랜치에서 잇는다", en: "Continue on the same branch" },
        what: { ko: "그 요청의 브랜치를 계속 써요. main에는 리뷰 없이 아무것도 들어가지 않아요.", en: "It keeps using that request's branch; nothing reaches main without review." } },
      { path: ["claudecode", "plandoc"], actor: CODER, title: { ko: "요약을 그때그때 고친다", en: "Update the summary as it goes" },
        what: { ko: "일이 움직이면 바로 요약을 고쳐요. 커밋하지 않은 요약은 다른 컴퓨터로 가지 않으니, 끝낼 때 커밋이 남았는지 말해요.", en: "As the work moves, the summary is updated at once. An uncommitted summary never reaches the other computer, so at the end it says whether anything is left uncommitted." } },
    ],
  },
  {
    id: "proj-delegate",
    title: { ko: "2. 에이전트에게 일을 맡긴다", en: "2. Hand a task to an agent" },
    summary: {
      ko: "에이전트가 만질 범위를 일 크기만큼만 열고, 작게 자주 커밋하게 하고, 자동 검사와 손 검사를 거쳐 머지해요. 리뷰는 코드를 한 줄씩 읽는 게 아니라 관문을 확인하는 일이에요. 핵심 기능을 한 번에 보는 스크립트와 손 검사 목록은 아직 만드는 중이에요.",
      en: "Open only as much as the task needs, have the agent commit small and often, and merge after the automatic and manual checks. Review means checking the gates, not reading every line. The one script for every core function and the manual checklists are still being written.",
    },
    steps: [
      { path: ["operator", "claudecode"], actor: OWNER, title: { ko: "만질 범위를 정한다", en: "Set what it may touch" },
        what: { ko: "폴더, 키, 기능을 이번 일에 필요한 만큼만 줘요. 한 번에 전부가 아니라 일 단위로요.", en: "Folders, keys and features, only what this task needs: access per task, not all at once." } },
      { path: ["claudecode", "github"], actor: CODER, title: { ko: "작게 자주 커밋한다", en: "Commit small and often" },
        what: { ko: "되는 단계마다 커밋해요. 커밋 하나가 곧 되돌아갈 자리예요. 바뀐 부분이 화면 한 장을 넘으면 이미 너무 커요.", en: "It commits at every working step, and each commit is a place to go back to. A diff longer than one screen is already too big." } },
      { path: ["claudecode", "checks"], actor: CODER, title: { ko: "자동 검사를 돌린다", en: "Run the automatic checks" },
        what: { ko: "타입 검사, 테스트, 핵심 기능이 살아 있는지 보는 스크립트를 한 번에 돌려요.", en: "The typecheck, the tests and a script that checks the core functions are alive, all in one go." } },
      { path: ["operator", "checks"], actor: OWNER, title: { ko: "손 검사 목록을 따른다", en: "Walk the manual checklist" },
        what: { ko: "스크립트로 못 보는 것(화면, 지갑 연결, 결제)은 순서가 정해진 목록으로 확인해요. '검사 안 함' 칸을 남기지 않아요.", en: "What a script can't see (screens, wallet connection, payments) goes through an ordered list, so no box is left as \"not checked\"." } },
      { path: ["checks", "github"], actor: OWNER, title: { ko: "관문을 보고 머지한다", en: "Check the gates, then merge" },
        what: { ko: "검사 통과, 목록 완료, 바뀐 크기를 보고 머지해요. 배포는 따로 '예'를 받아요.", en: "Checks passed, list done, size of the change: then merge. A deploy needs its own yes." } },
    ],
  },
  {
    id: "proj-restore",
    title: { ko: "3. 깨지면 되돌리고 커밋에게 묻는다", en: "3. When it breaks, go back and ask the commits" },
    summary: {
      ko: "커밋이 촘촘하면 '언제부터 깨졌나'가 바뀐 부분 하나에 대한 질문이 돼요. 깨진 커밋을 찾아 되돌리기 커밋으로 물리고, 고치기 전에 실패하는 테스트부터 쓰고, 원인을 그날 기록에 남겨요.",
      en: "With dense commits, \"when did it break?\" becomes a question about one diff. Find the commit, undo it with a revert commit, write a test that fails before the fix, and put the cause in that day's log.",
    },
    steps: [
      { path: ["checks"], actor: { ko: "검사", en: "Checks" }, title: { ko: "검사가 실패한다", en: "A check fails" },
        what: { ko: "어제까지 통과하던 테스트 하나가 실패해요.", en: "A test that passed until yesterday fails." } },
      { path: ["claudecode", "github"], actor: CODER, title: { ko: "어느 커밋부터인지 찾는다", en: "Find the commit that started it" },
        what: { ko: "커밋 범위를 반씩 나눠 가며 되던 곳과 안 되던 곳의 경계를 찾아요. 찾은 커밋의 바뀐 부분만 읽으면 돼요.", en: "It halves the range of commits until it finds the line between working and broken, then reads only that commit's diff." } },
      { path: ["github"], actor: CODER, title: { ko: "되돌리기 커밋을 만든다", en: "Make a revert commit" },
        what: { ko: "깨진 커밋을 지우지 않고, 그것을 물리는 새 커밋을 더해요. 기록은 그대로 남고 누구의 작업도 사라지지 않아요.", en: "It doesn't erase the broken commit; it adds a new commit that undoes it. The history stays, and nobody's work is lost." } },
      { path: ["claudecode", "checks"], actor: CODER, title: { ko: "실패하는 테스트부터 쓴다", en: "Write the failing test first" },
        what: { ko: "깨진 버전에서 실패하는 테스트를 먼저 쓰고 나서 고쳐요. 그 테스트는 남아서 같은 일을 다시 막아요.", en: "It writes a test that fails on the broken version, then fixes the code. The test stays and stops the same thing next time." } },
      { path: ["claudecode", "plandoc"], actor: CODER, title: { ko: "원인을 적는다", en: "Write down the cause" },
        what: { ko: "그날 기록에 원인, 판단, 바꾼 것, 결과를 짧게 네 부분으로 남겨요.", en: "In that day's log: cause, reasoning, change and result, in four short parts." } },
    ],
  },
  {
    id: "proj-measure",
    title: { ko: "4. 맡기는 게 남는지 잰다", en: "4. Check that handing work over pays" },
    summary: {
      ko: "에이전트가 한 일을 확인하는 데 직접 하는 것보다 오래 걸릴 때가 있어요. 그래서 맡길 일을 고르고, 확인한 시간을 적고, 일주일에 한 번 숫자 몇 개로 맥박을 재요. 시간 기록과 주간 숫자는 이제 해 보려는 설계예요.",
      en: "Checking an agent's work sometimes takes longer than doing it yourself. So pick what to hand over, write down how long checking took, and take the pulse once a week with a few numbers. The time log and the weekly numbers are a design we're about to try.",
    },
    basedOn: { text: { ko: "매주 숫자 7~8개로 맥박을 잰다: Ashesh Jain(Coram AI), \"What Happens When Everyone in Your Company Can Ship Code?\", X, 2026-11-29", en: "Take the pulse each week with seven or eight numbers: Ashesh Jain (Coram AI), \"What Happens When Everyone in Your Company Can Ship Code?\", X, 2026-11-29" }, url: "https://x.com/asheshjain399" },
    steps: [
      { path: ["operator"], actor: OWNER, title: { ko: "직접이 빠른 일은 맡기지 않는다", en: "Keep what you do faster yourself" },
        what: { ko: "확인에 드는 시간이 직접 쓰는 시간보다 길 것 같으면 직접 해요.", en: "If checking would take longer than writing it, do it yourself." } },
      { path: ["operator", "claudecode"], actor: OWNER, title: { ko: "작게 잘라 맡긴다", en: "Hand it over in small pieces" },
        what: { ko: "한 번에 확인할 수 있는 크기로 잘라요. 크기를 줄이는 게 리뷰 시간을 줄이는 가장 쉬운 길이에요.", en: "Cut the work to a size you can check in one sitting; smaller pieces are the easiest way to cut review time." } },
      { path: ["operator", "plandoc"], actor: OWNER, title: { ko: "확인한 시간을 적는다", en: "Write down the checking time" },
        what: { ko: "일마다 확인에 몇 분 썼는지 옆에 적어요. 일주일이면 어떤 종류의 일이 남는지 보여요.", en: "Next to each task, how many minutes the check took. A week of notes shows which kinds of task pay off." } },
      { path: ["operator", "checks"], actor: OWNER, title: { ko: "세 번 한 확인은 스크립트로", en: "Script any check done three times" },
        what: { ko: "같은 손 검사를 세 번 했으면 스크립트로 바꿔요.", en: "A manual check done three times becomes a script." } },
      { path: ["operator", "plandoc"], actor: OWNER, title: { ko: "일주일에 한 번 숫자를 본다", en: "Look at a few numbers each week" },
        what: { ko: "내보낸 변경, 되돌린 커밋, 리뷰한 시간, 남은 버그 같은 숫자 몇 개를 '좋은 주'와 견주고, 모자란 게 있으면 그 주에 원인을 찾아요.", en: "A few numbers, such as changes shipped, commits reverted, hours spent reviewing and open bugs, against a \"good week\"; when one falls short, find out why that same week." } },
    ],
  },
];
