// Faye — Agent Office 의 명세 (jay, 2026-12-01).
//
// 무엇인가: 레일의 "Agent Office"(/live/office). Faye 라는 에이전트 하나가 서브에이전트 다섯(사회자 · 만드는 사람 · 의심하는 사람 ·
// 사용자 · 미래를 보는 사람)과 기록자 하나를 데리고 Jayverse 의 제품 기획과 미래 분석을 두고 이야기한다. 목록에서 주제를 고르면
// 그 주제로 10분 동안, 10초에 한 줄씩 보인다.
//
// 대화에서 정한 것 (2026-12-01, jay 와의 대화):
//   - 기존 에이전트 이름(Alice · Rabbit · David · Emily)과 겹치지 않게 **새 이름 Faye**, 서브에이전트는 사람 이름 대신 **역할**로.
//   - 10초마다 모델을 부르지 않는다. **한 번 부르면 몇 턴을 한꺼번에** 쓰고, 페이지가 10초에 하나씩 꺼내 보인다.
//   - **대화는 하나뿐** — 방문자마다 따로가 아니다. 10분 창 안에서 누군가 보고 있을 때만 이어 가고, 아무도 없으면 멈춘다.
//   - 맞장구 대화로 흐르지 않게: 입장이 정해진 역할, 주제 대기열, 실제 Jayverse 사실, 주제가 끝날 때마다 회의록.
//   - Faye 의 기억은 전체 대화가 아니라 **회의록 + 마지막 몇 턴**이다. Claude 는 호출 사이에 아무것도 기억하지 않는다.
//   - 키는 Jay Chat 과 따로 (`FAYE_ANTHROPIC_API_KEY`), 돈은 Jay Chat 장부(ChatSpend)의 **따로 된 줄** `faye:day:<KST 날짜>`.
//   - 도구도 지갑 키도 없다. 말만 한다. 공개 페이지라 "AI 가 만든 대화" 표시.
//
//   - **주제는 사람이 고른다** (jay, 2026-12-02: "I want to select the subject from this list. don't shuffle or round robin on
//     subjects"). 저절로 다음 주제로 넘어가지 않는다. 12턴마다 회의록을 남기고 **같은 주제로** 다음 라운드를 이어 가며,
//     그 주제의 앞선 회의록이 기억이 된다. 누구나 고를 수 있고(jay 가 정함), 회의는 하나뿐이라 고르면 모두의 주제가 바뀐다.
//   - **고른 뒤 10분만** (jay, 2026-12-02: "it's only continuing for 10 minutes after a new start in order to save token").
//     주제를 고르는 것이 "새 시작"이고, 서버가 그때부터 RUN_S 초를 잰다. 지나면 어떤 탭이 보고 있어도 새 묶음을 만들지 않는다.
//     페이지를 여는 것만으로는 시작되지 않는다. 그래서 아무도 없을 때 한 시간마다 이어 가던 Cloud Scheduler 경로는 뺐다.
//
// 이 파일만 고치면 역할·주제·예산이 바뀐다.

export type Role = "moderator" | "builder" | "skeptic" | "user" | "futurist" | "scribe";
export type Mode = "planning" | "future";

// 화면 글자는 언어 스위치를 따른다 (jay, 2026-12-02: "apply language selection also to conversation"). label·stance·job 은
// 영어(프롬프트에도 들어간다), ko 는 화면용 한국어. 아바타 글자는 언어와 상관없이 영어 첫 글자 — 사회자·사용자가 둘 다 "사"라서.
export const ROLES: Record<Role, { label: string; stance: string; job: string; ko: { label: string; stance: string; job: string }; color: string; onScreen: boolean }> = {
  moderator: {
    label: "Moderator",
    stance: "Neutral and keeps time.",
    job: "Opens a topic with the one question that matters, stops loops, asks the quiet role, and closes the topic with a one-line summary.",
    ko: { label: "사회자", stance: "중립을 지키고 시간을 잰다.", job: "주제를 가장 중요한 질문 하나로 열고, 같은 말이 돌면 끊고, 말이 없는 역할에게 묻고, 한 줄 요약으로 주제를 닫는다." },
    color: "#64748b",
    onScreen: true,
  },
  builder: {
    label: "Builder",
    stance: "Let's ship it.",
    job: "Turns the topic into a concrete plan: what to build, in which repo or service, and the very first step.",
    ko: { label: "빌더", stance: "일단 만들어 보자.", job: "주제를 구체적인 계획으로 바꾼다. 무엇을, 어느 저장소나 서비스에 만들고, 맨 처음 할 일은 무엇인지." },
    color: "#2563eb",
    onScreen: true,
  },
  skeptic: {
    label: "Skeptic",
    stance: "What breaks?",
    job: "Names risks, costs, security holes and the reason it might not work. Disagrees on purpose, but with a reason.",
    ko: { label: "회의론자", stance: "어디가 깨지지?", job: "위험, 비용, 보안 구멍, 안 될 수도 있는 이유를 짚는다. 일부러 반대하지만 이유를 댄다." },
    color: "#dc2626",
    onScreen: true,
  },
  user: {
    label: "User",
    stance: "Would anyone care?",
    job: "Speaks for a visitor or a developer who arrives cold: is it clear, is it useful, would they come back.",
    ko: { label: "사용자", stance: "누가 신경이나 쓸까?", job: "아무것도 모르고 들어온 방문자나 개발자를 대신해 말한다. 알아보기 쉬운지, 쓸모 있는지, 다시 올지." },
    color: "#16a34a",
    onScreen: true,
  },
  futurist: {
    label: "Futurist",
    stance: "Where is this in two years?",
    job: "Brings trends and the market: agent payments, stablecoins, L2s, AI models, regulation, competitors.",
    ko: { label: "미래학자", stance: "2년 뒤엔 어디에 있을까?", job: "추세와 시장을 가져온다. 에이전트 결제, 스테이블코인, L2, AI 모델, 규제, 경쟁자." },
    color: "#9333ea",
    onScreen: true,
  },
  scribe: {
    label: "Scribe",
    stance: "Silent during the talk.",
    job: "At the end of a topic, writes the minutes: decisions, open questions, next steps.",
    ko: { label: "기록자", stance: "회의 중에는 말하지 않는다.", job: "라운드가 끝나면 회의록을 쓴다. 정한 것, 남은 질문, 다음 할 일." },
    color: "#a16207",
    onScreen: false,
  },
};

export const SPEAKING: Role[] = ["moderator", "builder", "skeptic", "user", "futurist"];

/** 모드마다 앞에 서는 둘 (대화에서 정한 것: 기획은 Builder·Skeptic, 미래 분석은 Futurist·User). */
export const LEADS: Record<Mode, [Role, Role]> = {
  planning: ["builder", "skeptic"],
  future: ["futurist", "user"],
};

export type Topic = { title: string; titleKo: string; mode: Mode; brief: string }; // brief 는 프롬프트용이라 영어만

// 주제 목록 — 페이지에서 사람이 고른다. 순서대로 돌거나 섞지 않는다 (jay, 2026-12-02). 번호(인덱스)가 DB 의 FayeState.topic 과
// FayeTurn.topic 에 저장되므로, 순서를 바꾸거나 중간을 빼면 지난 턴의 주제 이름이 어긋난다 — 새 주제는 끝에 붙인다.
// 사실은 실제 Jayverse 상태(app/live/stack/jayverse.ts)와 맞춰 둔다.
export const TOPICS: Topic[] = [
  {
    title: "Verex settlement is blocked. Fix it, or reroute it?",
    titleKo: "Verex 정산이 막혔다. 고칠까, 돌아갈까?",
    mode: "planning",
    brief: "The Verex web and API run, but the configured devnet addresses hold no contract code, so on-chain settlement fails. The settlement agent console depends on it.",
  },
  {
    title: "Agent payments in 2028: x402 and stablecoins, or cards with agent tokens?",
    titleKo: "2028년 에이전트 결제: x402와 스테이블코인일까, 에이전트 토큰을 단 카드일까?",
    mode: "future",
    brief: "Jayverse demos both: x402 (HTTP 402, pay per request in jUSD) and AP2 / card rails. Which one will agents actually use, and what should Jayverse bet on?",
  },
  {
    title: "Should the Jayverse Wallet add a bridge now?",
    titleKo: "Jayverse 지갑에 지금 브리지를 붙일까?",
    mode: "planning",
    brief: "The wallet's /bridge is a placeholder. Options: a simple devnet-Sepolia lock-and-mint, Hyperlane, or waiting for CCIP / CCTP. The wallet's core feature is simulate-before-sign.",
  },
  {
    title: "Robots that get paid: a Jetson-driven arm or duck as an x402 service",
    titleKo: "돈 받는 로봇: Jetson이 움직이는 로봇 팔이나 Microduck을 x402 서비스로",
    mode: "future",
    brief: "Idea on the table: a Jetson Orin Nano runs a small paid HTTP service; after payment a robot (SO-101 arm or Microduck) does a task and a photo hash goes on the devnet. Is physical AI plus agent payments real, or a toy?",
  },
  {
    title: "Jay Chat: what would make a visitor come back?",
    titleKo: "Jay Chat: 방문자가 다시 오게 하려면?",
    mode: "planning",
    brief: "Jay Chat answers questions about Jay from a profile RAG, with daily and weekly dollar caps. It is the first thing most visitors use on the portal.",
  },
  {
    title: "Own L2 on the OP Stack, or keep the Sepolia fork devnet?",
    titleKo: "OP Stack으로 자체 L2를 띄울까, Sepolia 포크 데브넷을 지킬까?",
    mode: "future",
    brief: "The devnet is an anvil fork of Sepolia on one VM. From 11/23 to 11/30 it was down because the fork upstream ran out of RPC quota. An OP Stack L2 would settle to Ethereum instead.",
  },
  {
    title: "Number: keep it, kill it, or fold it back into Rabbit?",
    titleKo: "Number: 살릴까, 접을까, Rabbit으로 다시 합칠까?",
    mode: "planning",
    brief: "Number is an admin maths and investing bench split out of Rabbit. Only a scaffold page is up; sign-in and data are not wired.",
  },
  {
    title: "If the AI trade is in a bubble regime, what changes for a solo builder?",
    titleKo: "AI 장이 거품 국면이라면, 혼자 만드는 사람에게 무엇이 달라질까?",
    mode: "future",
    brief: "Late 2026: Nasdaq about 20% below its October high, valuations still high by CAPE. Jayverse depends on cheap AI APIs and on crypto interest. What should a one-person ecosystem plan for?",
  },
];

// ── 속도와 돈 ─────────────────────────────────────────────────────────────
export const REVEAL_MS = 10_000; // 화면에 한 줄씩 꺼내는 간격 (jay: "once 10 seconds")
export const BATCH = 6; // 한 번 부를 때 쓰는 턴 수 → 한 묶음이 약 1분
export const TURNS_PER_TOPIC = 12; // 한 라운드 = 두 묶음. 끝나면 회의록을 남기고 같은 주제로 다음 라운드 (주제는 그대로)
export const RUN_S = 10 * 60; // 주제를 고른 뒤 이어 가는 시간 (jay, 2026-12-02: 토큰을 아끼려고 10분) — 10분이면 묶음 약 10개
export const WATCHED_GAP_S = 45; // 누가 보고 있을 때 묶음 사이 최소 간격 (모두 합쳐서)
export const START_GAP_S = 10; // 새로 시작한 뒤 첫 묶음은 이만큼만 기다린다 — 고르자마자 45초를 기다리지 않게
export const START_MIN_S = 30; // 새 시작 사이 최소 간격 (모두 합쳐서) — 연달아 고르며 짧은 첫 묶음 간격으로 돈을 빨리 쓰지 못하게.
//                               진행 중인 주제를 다시 고르는 것은 10분 연장일 뿐이라 이 간격에 걸리지 않는다.
export const LOCK_S = 90; // 한 묶음을 만드는 동안 다른 요청이 끼어들지 못하게

export const fayeModel = () => process.env.FAYE_MODEL || "claude-haiku-5-5";
/** 하루 상한(달러). Jay Chat 의 주 $10 · 조직 월 $50 안에 들어가게 작게. Haiku 로 한 묶음은 약 $0.001. */
export const fayeDayCap = () => Number(process.env.FAYE_CAP_DAY || 0.3);
export const MAX_OUTPUT = 3200; // 턴마다 영어와 한국어를 함께 쓰므로 1600 에서 두 배로 (2026-12-02). Haiku 출력 $0.5/M 이라 최악이어도 묶음당 $0.0016
export const EST_INPUT = 4000; // 예약용 입력 추정치 — 실제 사용량으로 정산한다

/** 언어 스위치에 맞는 화면 글자. */
export const topicTitle = (tp: Topic, lang: "ko" | "en") => (lang === "ko" ? tp.titleKo : tp.title);
export const roleText = (r: Role, lang: "ko" | "en") => (lang === "ko" ? ROLES[r].ko : ROLES[r]);
