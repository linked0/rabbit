import type { Txt } from "./std";

// Jayverse Ecosystem (jay, 2026-11-30: "Add Jayverse under Bird view where my systems are connected" → its own rail
// item above Bird View → "name it Jayverse Ecosystem").
// Bird View 의 세 판(에이전트 결제 · Canton · AiTM)이 **지출 한 건의 각본**이라면, 이 판은 각본이 아니라 **지도**다 —
// Jayverse 를 이루는 시스템들이 실제로 어디서 돌고, 무엇을 무엇으로 부르는지.
//
// 사실의 출처: 2026-11-30 저장소 읽기(rabbit · verex · jayverse-* · 데브넷)와 읽기 전용 확인(curl, 데브넷 JSON-RPC
// eth_getCode). 숫자나 상태가 바뀌면 이 파일 한 곳만 고친다.
//
// **공개 페이지다.** 넣지 않는 것: 운영자 쪽(비공개 노트 · 에이전트 작업 · 알림)의 내용, GCP 프로젝트 id · *.run.app ·
// VM/DB/시크릿 이름, 비용, 키와 계정, Tailscale 주소, 오너 전용 경로. 비공개 저장소는 이름만 쓰고 링크하지 않는다.

export type Status = "live" | "partial" | "down" | "plan";
export type JvId =
  | "visitors" | "discord" | "operator"
  | "rabbit" | "chat" | "demos" | "console" | "birdview" | "market"
  | "wallet" | "exchange" | "defi" | "verex" | "street" | "number"
  | "devnet" | "sepolia" | "llm" | "apis" | "cloud";

export type JvNode = {
  id: JvId;
  col: 0 | 1 | 2 | 3;
  row: number;
  title: Txt;
  sub: Txt; // 칸 안의 둘째 줄
  status: Status;
  role: Txt;
  runs: Txt;
  url?: string;
  repo?: { name: string; open: boolean };
  parts?: Txt[];
  note?: Txt; // 상태에 대한 한 줄 (일부만 · 멈춤의 이유)
};

// kind: run = 실제로 도는 호출 · link = 카드/링크/생존 점검 · deploy = 배포·시드 · plan = 계획 · host = 어디서 도는지(클라우드를 고를 때만)
// ops = 운영자 쪽(내용은 적지 않는다)
export type JvEdge = { a: JvId; b: JvId; via: string; what: Txt; kind: "run" | "link" | "deploy" | "plan" | "host" | "ops" };

export const LANES: Txt[] = [
  { ko: "사람 · 입구", en: "People · entry" },
  { ko: "Rabbit 포털 · 데모", en: "Rabbit portal · demos" },
  { ko: "서비스", en: "Services" },
  { ko: "체인 · 인프라", en: "Chains · infra" },
];

export const CHECKED = { ko: "2026-11-30 확인", en: "checked 2026-11-30" };

export const NODES: JvNode[] = [
  // ── 사람 · 입구 ──────────────────────────────────────────────
  {
    id: "visitors", col: 0, row: 0, status: "live",
    title: { ko: "방문자 · 지갑", en: "Visitors · wallets" },
    sub: { ko: "브라우저 + MetaMask", en: "browser + MetaMask" },
    role: { ko: "브라우저로 www.jaylabs.xyz 와 각 Jayverse 앱에 들어오는 사람. 데모에서는 자기 MetaMask 로 EIP-7702 전환과 ERC-7715 권한에 서명한다.", en: "People who arrive in a browser at www.jaylabs.xyz and the Jayverse apps. In the demos they sign the EIP-7702 upgrade and the ERC-7715 permission with their own MetaMask." },
    runs: { ko: "방문자의 브라우저와 지갑 확장", en: "the visitor's browser and wallet extension" },
  },
  {
    id: "discord", col: 0, row: 1, status: "partial",
    title: { ko: "Discord · X 봇", en: "Discord · X bot" },
    sub: { ko: "서명된 웹훅", en: "signed webhook" },
    role: { ko: "Discord 슬래시 명령이 서명된 웹훅으로 rabbit 에 들어온다. X 봇은 계획만 있다.", en: "Discord slash commands reach rabbit as signed webhooks. The X bot is a plan only." },
    runs: { ko: "Discord(외부) → rabbit 안의 /api/discord/interactions", en: "Discord (external) → /api/discord/interactions inside rabbit" },
    note: { ko: "서명 검사와 PING → PONG 까지만 된다. /ask · /status 는 아직 없다. X 봇은 코드가 없다.", en: "Signature check and PING → PONG only; /ask and /status are not built; the X bot has no code." },
  },
  {
    id: "operator", col: 0, row: 4, status: "live",
    title: { ko: "운영자 쪽", en: "Operator side" },
    sub: { ko: "비공개", en: "private" },
    role: { ko: "운영자의 비공개 노트와 에이전트 작업, 알림. 설계 문서가 여기서 나오고, 데브넷 시드도 여기서 돌린다. 공개 페이지라 안쪽은 그리지 않는다.", en: "The operator's private notes, agent jobs and alerts. Design documents come from here, and the devnet seed runs from here. This is a public page, so the inside is not drawn." },
    runs: { ko: "운영자의 Mac (비공개)", en: "the operator's Mac (private)" },
  },

  // ── Rabbit 포털 · 데모 ───────────────────────────────────────
  {
    id: "rabbit", col: 1, row: 0, status: "live", url: "https://www.jaylabs.xyz",
    repo: { name: "rabbit", open: true },
    title: { ko: "Rabbit 포털", en: "Rabbit portal" },
    sub: { ko: "www.jaylabs.xyz", en: "www.jaylabs.xyz" },
    role: { ko: "Jayverse 의 관문. 프로필, Jay Chat, 체인과 서비스 상태를 보여 주는 /chains, /live 데모 레일을 Next.js 앱 하나가 페이지와 API 라우트로 서빙한다.", en: "The Jayverse front door. One Next.js app serves the profile, Jay Chat, /chains (chain and service status) and the /live demo rail, as pages and API routes." },
    runs: { ko: "Cloud Run · 도쿄 · 인스턴스 최대 1, 안 쓰면 0", en: "Cloud Run · Tokyo · max one instance, scales to zero" },
    parts: [
      { ko: "/chains — 로컬 Anvil · 데브넷 · Sepolia 상태, 데브넷 주소록, 서비스 생존 점검, 클라우드 배치표", en: "/chains — local Anvil, devnet and Sepolia status, the devnet address book, service liveness, the cloud placement table" },
      { ko: "docs/ — GitHub Pages 로 공개되는 문서", en: "docs/ — published on GitHub Pages" },
    ],
  },
  {
    id: "chat", col: 1, row: 1, status: "live", url: "https://www.jaylabs.xyz",
    repo: { name: "rabbit", open: true },
    title: { ko: "Jay Chat", en: "Jay Chat" },
    sub: { ko: "+ 매시간 상태 점검", en: "+ hourly health probe" },
    role: { ko: "홈 화면의 'Jay 에 대해 묻기'. 이력 기반 RAG 로 Claude 가 답하고, 하루·주간 달러 상한과 서명된 입장권이 남용을 막는다. 매시간 프로브가 LLM 과 데브넷을 점검한다.", en: "The home page's 'ask about Jay'. Claude answers from a profile RAG corpus; daily and weekly dollar caps and a signed page-load ticket stop abuse. An hourly probe checks the LLM and the devnet." },
    runs: { ko: "rabbit 안의 /api/jay-chat · 프로브는 Cloud Scheduler 가 매시간 부른다", en: "/api/jay-chat inside rabbit · the probe is called hourly by Cloud Scheduler" },
  },
  {
    id: "demos", col: 1, row: 2, status: "live", url: "https://www.jaylabs.xyz/live",
    repo: { name: "rabbit (권한 감사기는 jayverse-auditor 에서)", open: true },
    title: { ko: "결제 · 지갑 데모", en: "Payment · wallet demos" },
    sub: { ko: "/live 레일", en: "the /live rail" },
    role: { ko: "레일에 걸린, 실제로 도는 데모들. 각본이 아니라 진짜 서명과 진짜 API 를 쓴다(결제는 테스트 모드).", en: "The working demos on the rail. Real signatures and real APIs, not scripts (payments in test mode)." },
    runs: { ko: "rabbit 안 · 지갑 호출과 감사기는 방문자의 브라우저에서", en: "inside rabbit · wallet calls and the auditor run in the visitor's browser" },
    parts: [
      { ko: "EIP-7702 검사기 — Sepolia 에서 계정의 위임 지정자를 읽는다", en: "EIP-7702 inspector — reads an account's delegation designator on Sepolia" },
      { ko: "AA 세션 키 — ERC-7715 권한으로 상한 안에서 jUSD 를 쓴다(데브넷) · thirdweb ERC-4337 계정(Sepolia)", en: "AA session key — spends jUSD within a cap under an ERC-7715 permission (devnet) · a thirdweb ERC-4337 account (Sepolia)" },
      { ko: "AP2 — Stripe Checkout(테스트) + 서버 재확인", en: "AP2 — Stripe Checkout (test) + server re-verify" },
      { ko: "토스 — 원화 결제 위젯(테스트) + 서버 승인", en: "Toss — KRW payment widget (test) + server confirm" },
      { ko: "결제 에이전트 목업 · 권한 감사기 · 가짜 편지(메모리 오염)", en: "payment-agent mock · Authority Auditor · fake letter (memory poisoning)" },
    ],
  },
  {
    id: "console", col: 1, row: 3, status: "partial", url: "https://www.jaylabs.xyz/live/agent/console",
    repo: { name: "rabbit", open: true },
    title: { ko: "정산 에이전트 콘솔", en: "Settlement agent console" },
    sub: { ko: "/live/agent/console", en: "/live/agent/console" },
    role: { ko: "위임 부여, 증거, 틱, 저널을 다루는 조작판. 에이전트 키가 Verex 오더북에 지정가 주문을 서명하고, 한도는 체인 위의 caveat 가 집행한다. 페이지는 공개, 조작은 오너만.", en: "The operator panel for granting a mandate, filing evidence, running ticks and reading the journal. The agent key signs limit orders on the Verex book; on-chain caveats enforce the caps. The page is public; actions are owner-only." },
    runs: { ko: "rabbit 안 · 프로세스 안 스케줄러", en: "inside rabbit · an in-process scheduler" },
    note: { ko: "주문을 받는 Verex 쪽 정산이 지금 막혀 있다(아래 Verex 참고).", en: "Settlement on the Verex side, where its orders go, is blocked right now (see Verex)." },
  },
  {
    id: "birdview", col: 1, row: 4, status: "live", url: "https://www.jaylabs.xyz/live/stack",
    repo: { name: "rabbit (Unity 빌드는 rabbit-hole)", open: true },
    title: { ko: "Bird View", en: "Bird View" },
    sub: { ko: "+ Metaverse · Game View", en: "+ Metaverse · Game View" },
    role: { ko: "지출 한 건에서 데모들이 어떤 순서로 맞물리는지 보여 주는 각본 판(에이전트 결제 · Canton · AiTM)과 이 지도. 같은 각본을 3D 섬(three.js)과 Unity 로도 그린다.", en: "Scripted boards that show the order in which the demos engage in one spend (agentic payment · Canton · AiTM), plus this map. The same scripts are drawn as a 3D island (three.js) and in Unity." },
    runs: { ko: "rabbit 안(브라우저에서 그림) · Unity WebGL 빌드는 iframe", en: "inside rabbit (drawn in the browser) · the Unity WebGL build in an iframe" },
  },
  {
    id: "market", col: 1, row: 5, status: "live", url: "https://www.jaylabs.xyz/market",
    repo: { name: "rabbit", open: true },
    title: { ko: "시장 · MEV 페이지", en: "Market · MEV pages" },
    sub: { ko: "/market · /xyz · /til", en: "/market · /xyz · /til" },
    role: { ko: "Hyperliquid 호가창과 지수·코인 시세, MEV-Boost 릴레이 관찰(번들 제출은 오너만), LMSR 정독 노트.", en: "The Hyperliquid order book with index and coin quotes, MEV-Boost relay watching (bundle submission is owner-only), and the LMSR reading note." },
    runs: { ko: "rabbit 안", en: "inside rabbit" },
  },

  // ── 서비스 ───────────────────────────────────────────────────
  {
    id: "wallet", col: 2, row: 0, status: "live", url: "https://wallet.jaylabs.xyz",
    repo: { name: "jayverse-wallet", open: false },
    title: { ko: "Jayverse 지갑", en: "Jayverse Wallet" },
    sub: { ko: "서명 전 시뮬레이션", en: "simulate before sign" },
    role: { ko: "서명하기 전에 트랜잭션을 시뮬레이션해 토큰 증감, 승인, 경고를 풀어 보여 주는 지갑.", en: "A wallet that simulates a transaction before you sign and spells out token deltas, approvals and warnings." },
    runs: { ko: "Cloud Run · 도쿄", en: "Cloud Run · Tokyo" },
    parts: [
      { ko: "/bridge — 자리표시(아직 비활성)", en: "/bridge — a placeholder (inactive)" },
      { ko: "MV3 개발용 확장 — 로컬 Chrome 에서만", en: "MV3 dev extension — local Chrome only" },
    ],
  },
  {
    id: "exchange", col: 2, row: 1, status: "live", url: "https://exchange.jaylabs.xyz",
    repo: { name: "jayverse-token", open: false },
    title: { ko: "JYVE 토큰 · 거래소", en: "JYVE token · Exchange" },
    sub: { ko: "jUSD 상수곱 풀", en: "jUSD constant-product pool" },
    role: { ko: "JYVE 토큰과 jUSD, 준비금 비율이 곧 가격인 상수곱 풀(수수료 0.30%), 공급 무결성 시뮬레이션.", en: "The JYVE token and jUSD, a constant-product pool whose reserve ratio is the price (0.30% fee), and a supply-integrity simulation." },
    runs: { ko: "Cloud Run · 도쿄 · 라이브 앱의 컨트랙트는 Sepolia", en: "Cloud Run · Tokyo · the live app's contracts are on Sepolia" },
    parts: [
      { ko: "브리지(데브넷 ⇄ Sepolia, 그다음 CCIP · CCTP) — 계획", en: "bridge (devnet ⇄ Sepolia, then CCIP · CCTP) — planned" },
      { ko: "Personas(페르소나 NFT 대여) — 로컬에서만", en: "Personas (persona NFT rentals) — local only" },
    ],
  },
  {
    id: "defi", col: 2, row: 2, status: "live", url: "https://defi.jaylabs.xyz",
    repo: { name: "jayverse-defi", open: false },
    title: { ko: "DeFi — jeETH", en: "DeFi — jeETH" },
    sub: { ko: "EtherFi 다시 만들기", en: "EtherFi, rebuilt" },
    role: { ko: "EtherFi 구조를 처음부터 다시 만든 학습용 DeFi: 리베이싱 LST jeETH, 래퍼 jweETH, 모의 리스테이킹, 출금 대기열.", en: "EtherFi rebuilt from scratch for study: a rebasing LST (jeETH), a wrapper (jweETH), mock restaking and a withdrawal queue." },
    runs: { ko: "Firebase Hosting(정적) · 컨트랙트는 Sepolia", en: "Firebase Hosting (static) · contracts on Sepolia" },
  },
  {
    id: "verex", col: 2, row: 3, status: "partial", url: "https://verex.jaylabs.xyz",
    repo: { name: "verex", open: true },
    title: { ko: "Verex 예측시장", en: "Verex prediction market" },
    sub: { ko: "CLOB + LMSR 마켓메이커", en: "CLOB + LMSR market maker" },
    role: { ko: "호가창 예측시장. Next.js 웹이 Fastify API 를 부르고, API 안의 작업 큐가 체결을 체인에 정산하며, LMSR 마켓메이커가 체결마다 호가를 다시 건다. 마켓 · 주문 · 체결은 Postgres 에 있다.", en: "An order-book prediction market. The Next.js web calls a Fastify API; a job queue inside the API settles fills on-chain, and an LMSR market maker re-quotes after every fill. Markets, orders and trades live in Postgres." },
    runs: { ko: "Cloud Run · 서울(웹 · API) + Cloud SQL · 컨트랙트는 데브넷 313370", en: "Cloud Run · Seoul (web · API) + Cloud SQL · contracts on devnet 313370" },
    parts: [
      { ko: "UMA 낙관적 오라클 연결 — Sepolia 스테이징에서만", en: "UMA optimistic-oracle adapter — Sepolia staging only" },
      { ko: "Sepolia 스테이징 — 멈춤(정리하기로 함)", en: "Sepolia staging — stopped (to be retired)" },
    ],
    note: { ko: "웹과 API 는 돈다. 하지만 설정된 데브넷 주소(거래소 · CTF · jUSD)에 컨트랙트 코드가 없어 체인 정산이 지금 막혀 있다.", en: "The web and API run, but the configured devnet addresses (exchange · CTF · jUSD) hold no contract code, so on-chain settlement is blocked right now." },
  },
  {
    id: "street", col: 2, row: 4, status: "live", url: "https://game.jaylabs.xyz",
    repo: { name: "jayverse-game · rabbit-hole", open: false },
    title: { ko: "거리 게임 · Rabbit Hole", en: "Street game · Rabbit Hole" },
    sub: { ko: "3D + Unity", en: "3D + Unity" },
    role: { ko: "결제 에이전트의 저널을 3D 거리의 마켓 게시판 위에서 다시 보여 주는 화면(three.js)과, 같은 거리를 Unity WebGL 로 옮긴 Rabbit Hole(hole.jaylabs.xyz). Rabbit Hole 빌드가 Bird View 의 Game View 도 그린다.", en: "A 3D street (three.js) that replays the payment agent's journal on market boards, and Rabbit Hole (hole.jaylabs.xyz), the same street ported to Unity WebGL. The Rabbit Hole build also draws Bird View's Game View." },
    runs: { ko: "Firebase Hosting(정적 사이트 둘)", en: "Firebase Hosting (two static sites)" },
    note: { ko: "지금은 저장해 둔 표본 저널을 재생한다. 라이브 저널과 Verex 호가 연결은 계획.", en: "It replays a bundled sample journal for now; the live journal and Verex quotes are planned." },
  },
  {
    id: "number", col: 2, row: 5, status: "partial", url: "https://number.jaylabs.xyz",
    repo: { name: "jayverse-number", open: false },
    title: { ko: "Number", en: "Number" },
    sub: { ko: "수학 · 투자 작업대", en: "math · investing bench" },
    role: { ko: "Rabbit 의 포트폴리오에서 떼어 낸 관리자용 수학·투자 작업대.", en: "An admin maths and investment workbench split out of Rabbit's portfolio." },
    runs: { ko: "Cloud Run · 도쿄", en: "Cloud Run · Tokyo" },
    note: { ko: "뼈대 페이지만 떠 있다. 로그인과 데이터는 아직 연결 전.", en: "Only a scaffold page is up; sign-in and data are not wired yet." },
  },

  // ── 체인 · 인프라 ────────────────────────────────────────────
  {
    id: "devnet", col: 3, row: 0, status: "partial", url: "https://devnet.jaylabs.xyz",
    repo: { name: "jayverse-devnet · jayverse-rails", open: false },
    title: { ko: "Jayverse 데브넷", en: "Jayverse devnet" },
    sub: { ko: "체인 313370", en: "chain 313370" },
    role: { ko: "클라우드 서비스가 함께 쓰는 체인. Sepolia 를 고정 블록에서 포크한 anvil 을 공개 RPC 프록시(메서드 허용 목록), faucet, 상태 페이지, 온체인 Registry 주소록이 감싼다.", en: "The chain the cloud services share: an anvil fork of Sepolia at a pinned block, wrapped by a public RPC proxy (method allowlist), a faucet, a status page and the on-chain Registry address book." },
    runs: { ko: "Compute Engine VM · 서울 · 늘 켜 둠", en: "Compute Engine VM · Seoul · always on" },
    parts: [
      { ko: "RPC · WS 프록시 — 허용 목록, IP 당 한도, 치트는 관리자만", en: "RPC · WS proxy — allowlist, per-IP limit, cheats admin-only" },
      { ko: "faucet — 테스트 ETH 10개, 하루·주소·IP 상한", en: "faucet — 10 test ETH under daily, address and IP caps" },
      { ko: "Registry 주소록 — 48개", en: "Registry address book — 48 entries" },
      { ko: "jayverse-rails — 체인 정의와 Registry 조회 라이브러리(아직 가져다 쓰는 곳 없음)", en: "jayverse-rails — the shared chain and Registry library (not imported anywhere yet)" },
    ],
    note: { ko: "RPC · faucet 은 돈다. 탐색기(Otterscan)는 멈춤. 11/23~11/30 에는 포크 원본 RPC 한도가 차서 노드가 멈췄었다.", en: "RPC and faucet run; the Otterscan explorer is down. From 11/23 to 11/30 the node was down because the fork-upstream RPC ran out of quota." },
  },
  {
    id: "sepolia", col: 3, row: 1, status: "live", url: "https://sepolia.etherscan.io",
    title: { ko: "Ethereum Sepolia", en: "Ethereum Sepolia" },
    sub: { ko: "공개 테스트넷 11155111", en: "public testnet 11155111" },
    role: { ko: "데브넷이 포크하는 원본이자, 거래소·DeFi 의 라이브 컨트랙트, Verex 스테이징, UMA 오라클, MetaMask 7715 와 thirdweb 데모가 실제로 도는 곳.", en: "The devnet's fork upstream, and where the live Exchange and DeFi contracts, Verex staging, the UMA oracle and the MetaMask 7715 and thirdweb demos actually run." },
    runs: { ko: "공개 체인 · 호스팅 RPC 와 공개 노드로 접속", en: "public chain · reached through a hosted RPC and public nodes" },
    parts: [
      { ko: "UMA Optimistic Oracle V2(외부)", en: "UMA Optimistic Oracle V2 (external)" },
      { ko: "Base Sepolia 84532 — 둘째 체인으로 계획", en: "Base Sepolia 84532 — planned as a second chain" },
    ],
  },
  {
    id: "llm", col: 3, row: 2, status: "live",
    title: { ko: "Claude API", en: "Claude API" },
    sub: { ko: "Anthropic", en: "Anthropic" },
    role: { ko: "Jay Chat 의 답, 에이전트의 확률 추정, 매시간 상태 점검에 쓰는 LLM. OpenAI 호환 경로는 대기용으로 남아 있다.", en: "The LLM behind Jay Chat's answers, the agent's probability estimates and the hourly health probe. An OpenAI-compatible path stays on standby." },
    runs: { ko: "외부 API", en: "external API" },
  },
  {
    id: "apis", col: 3, row: 3, status: "live",
    title: { ko: "외부 API", en: "External APIs" },
    sub: { ko: "결제 · 지갑 · 시세", en: "payments · wallets · quotes" },
    role: { ko: "데모와 서비스가 부르는 바깥 API.", en: "The third-party APIs the demos and services call." },
    runs: { ko: "외부 SaaS", en: "external SaaS" },
    parts: [
      { ko: "Stripe · 토스 — 테스트 모드", en: "Stripe · Toss — test mode" },
      { ko: "thirdweb — ERC-4337 번들러와 가스 대납(Sepolia)", en: "thirdweb — ERC-4337 bundler and gas sponsorship (Sepolia)" },
      { ko: "Hyperliquid · Yahoo · CoinGecko · Upbit — 시세", en: "Hyperliquid · Yahoo · CoinGecko · Upbit — quotes" },
      { ko: "MEV-Boost 릴레이 · Flashbots", en: "MEV-Boost relays · Flashbots" },
      { ko: "Google 로그인 — 오너 한 명", en: "Google sign-in — the single owner" },
    ],
  },
  {
    id: "cloud", col: 3, row: 4, status: "live",
    title: { ko: "Google Cloud · Firebase", en: "Google Cloud · Firebase" },
    sub: { ko: "도쿄 + 서울", en: "Tokyo + Seoul" },
    role: { ko: "두 갈래로 나눴다: 돈을 다루지 않는 Jayverse 쪽은 도쿄, 돈이 오가는 Verex 쪽은 서울. 누르면 무엇이 어디서 도는지 선이 켜진다.", en: "Split in two: the no-funds Jayverse side in Tokyo, the money-moving Verex side in Seoul. Press it to light up what runs where." },
    runs: { ko: "Cloud Run · Cloud SQL · Compute Engine · Firebase Hosting · Cloud DNS · Secret Manager · Cloud Build · Cloud Scheduler", en: "Cloud Run · Cloud SQL · Compute Engine · Firebase Hosting · Cloud DNS · Secret Manager · Cloud Build · Cloud Scheduler" },
    parts: [
      { ko: "도쿄 Cloud Run — rabbit, 지갑, 거래소, Number", en: "Tokyo Cloud Run — rabbit, wallet, exchange, Number" },
      { ko: "서울 — Verex 웹 · API, Cloud SQL, 데브넷 VM", en: "Seoul — Verex web · API, Cloud SQL, the devnet VM" },
      { ko: "Firebase Hosting — Verex(Cloud Run 으로 넘김), DeFi, 게임, Rabbit Hole", en: "Firebase Hosting — Verex (rewrite to Cloud Run), DeFi, game, Rabbit Hole" },
      { ko: "Cloud SQL — rabbit(거래 · 위임 · 틱 · 뉴스 · 챗 지출 장부), Verex", en: "Cloud SQL — rabbit (trades, mandates, ticks, news, the chat spend ledger), Verex" },
    ],
  },
];

export const EDGES: JvEdge[] = [
  // 입구
  { a: "visitors", b: "rabbit", kind: "run", via: "HTTPS", what: { ko: "프로필, Jay Chat, /chains, /live 데모", en: "profile, Jay Chat, /chains, the /live demos" } },
  { a: "visitors", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "상태 페이지, 네트워크 추가 버튼, faucet, 공개 RPC", en: "status page, add-network button, faucet, public RPC" } },
  { a: "discord", b: "rabbit", kind: "run", via: "Ed25519 webhook", what: { ko: "슬래시 명령(지금은 PING → PONG)", en: "slash commands (PING → PONG for now)" } },
  { a: "demos", b: "visitors", kind: "run", via: "EIP-1193 · ERC-7715", what: { ko: "7702 전환, 7715 권한 팝업, 서명", en: "7702 upgrade, the 7715 permission popup, signatures" } },
  // Rabbit 안쪽
  { a: "chat", b: "llm", kind: "run", via: "Messages API", what: { ko: "질문 + 소개 프롬프트 · RAG → 스트리밍 답", en: "question + About-Jay prompt · RAG → streamed answer" } },
  { a: "chat", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "매시간 체인 id 와 최신 블록 시각 점검", en: "hourly chain-id and head-block clock check" } },
  { a: "chat", b: "cloud", kind: "run", via: "Cloud SQL · Scheduler", what: { ko: "하루·주간 달러 상한 장부 · 매시간 점검 호출", en: "daily and weekly dollar-cap ledger · the hourly probe call" } },
  { a: "console", b: "verex", kind: "run", via: "REST + EIP-712", what: { ko: "마켓 · 호가 읽기, 서명된 지정가 주문", en: "read markets and books, signed limit orders" } },
  { a: "console", b: "devnet", kind: "run", via: "ERC-7710", what: { ko: "caveat 안에서 위임 사용(redeemDelegations), jUSD", en: "spend under caveats (redeemDelegations), jUSD" } },
  { a: "console", b: "llm", kind: "run", via: "Messages API", what: { ko: "틱마다 뉴스 증거로 확률 추정", en: "a probability estimate per tick from news evidence" } },
  { a: "console", b: "cloud", kind: "run", via: "Cloud SQL", what: { ko: "위임, 틱 저널, 뉴스 증거", en: "mandates, the tick journal, news evidence" } },
  { a: "demos", b: "devnet", kind: "run", via: "ERC-7715 · 7710", what: { ko: "세션 키가 상한 안에서 jUSD 를 쓴다", en: "a session key spends jUSD within a cap" } },
  { a: "demos", b: "sepolia", kind: "run", via: "JSON-RPC · ERC-4337", what: { ko: "7702 지정자 읽기, thirdweb 스마트 계정 거래", en: "7702 designator read, thirdweb smart-account transactions" } },
  { a: "demos", b: "apis", kind: "run", via: "HTTP API", what: { ko: "Stripe · 토스 테스트 결제, thirdweb 번들러 · 페이마스터", en: "Stripe · Toss test payments, thirdweb bundler · paymaster" } },
  { a: "market", b: "apis", kind: "run", via: "HTTP API", what: { ko: "Hyperliquid 호가, 시세, 릴레이 입찰", en: "Hyperliquid book, quotes, relay bids" } },
  { a: "birdview", b: "demos", kind: "link", via: "link", what: { ko: "각본의 단계마다 실제로 도는 데모로", en: "each scripted step links to the demo that runs it" } },
  { a: "birdview", b: "console", kind: "link", via: "link", what: { ko: "에이전트 결제 단계 → 정산 에이전트 콘솔", en: "the agentic-payment steps → the agent console" } },
  { a: "street", b: "birdview", kind: "deploy", via: "Unity build · iframe", what: { ko: "Rabbit Hole 빌드가 Game View 를 그린다", en: "the Rabbit Hole build draws the Game View" } },
  { a: "rabbit", b: "devnet", kind: "run", via: "/status · Registry", what: { ko: "/chains 의 포크 고정점, faucet 예산, 주소록", en: "/chains' fork pin, faucet budget, address book" } },
  { a: "rabbit", b: "sepolia", kind: "run", via: "JSON-RPC", what: { ko: "/chains 의 최신 블록", en: "/chains head block" } },
  { a: "rabbit", b: "apis", kind: "run", via: "OAuth", what: { ko: "오너 Google 로그인", en: "owner Google sign-in" } },
  { a: "rabbit", b: "wallet", kind: "link", via: "card · probe", what: { ko: "카드와 생존 점검", en: "card and liveness probe" } },
  { a: "rabbit", b: "exchange", kind: "link", via: "card · probe", what: { ko: "카드, 생존 점검, Registry 행", en: "card, liveness probe, Registry rows" } },
  { a: "rabbit", b: "defi", kind: "link", via: "card · probe", what: { ko: "카드와 생존 점검", en: "card and liveness probe" } },
  { a: "rabbit", b: "verex", kind: "link", via: "card · probe", what: { ko: "카드와 생존 점검", en: "card and liveness probe" } },
  { a: "rabbit", b: "street", kind: "link", via: "card · probe", what: { ko: "게임 · Rabbit Hole 카드와 생존 점검", en: "game · Rabbit Hole cards and probe" } },
  { a: "rabbit", b: "number", kind: "plan", via: "card · migration", what: { ko: "카드 · 포트폴리오 페이지들이 옮겨 갈 곳(계획)", en: "card · where the portfolio pages will move (planned)" } },
  // 서비스
  { a: "verex", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "체결 정산, 지급 보고, jUSD — 지금 컨트랙트 코드가 없어 실패", en: "settle fills, report payouts, jUSD — failing now: no contract code" } },
  { a: "verex", b: "apis", kind: "run", via: "Stripe · webhook", what: { ko: "카드 충전 → jUSD 발행(운영 사용은 미확인)", en: "card top-up → jUSD mint (production use unverified)" } },
  { a: "verex", b: "sepolia", kind: "run", via: "UMA OOv2", what: { ko: "스테이징 거래(멈춤)와 UMA 오라클 정산", en: "staging trades (stopped) and UMA oracle resolution" } },
  { a: "verex", b: "exchange", kind: "plan", via: "ERC-20", what: { ko: "jUSD 담보 공유, JYVE 보상(설계만)", en: "shared jUSD collateral, JYVE rewards (design only)" } },
  { a: "wallet", b: "devnet", kind: "run", via: "eth_simulateV1", what: { ko: "서명 전 시뮬레이션, Registry 조회", en: "pre-sign simulation, Registry lookups" } },
  { a: "wallet", b: "sepolia", kind: "run", via: "JSON-RPC", what: { ko: "/sepolia 송금 미리보기 → 자기 지갑으로 서명", en: "/sepolia transfer preview → signed in the user's own wallet" } },
  { a: "wallet", b: "exchange", kind: "link", via: "link", what: { ko: "서로 링크, /bridge", en: "links both ways, /bridge" } },
  { a: "exchange", b: "sepolia", kind: "run", via: "contract", what: { ko: "가격 · 준비금 폴링, 스왑, jUSD faucet", en: "price and reserve polling, swaps, jUSD faucet" } },
  { a: "exchange", b: "devnet", kind: "deploy", via: "seed", what: { ko: "데브넷 Registry 에도 배포됨(라이브 앱은 안 씀)", en: "also deployed in the devnet Registry (the live app does not use it)" } },
  { a: "defi", b: "sepolia", kind: "run", via: "contract", what: { ko: "예치, 래핑, 출금", en: "deposit, wrap, withdraw" } },
  { a: "defi", b: "devnet", kind: "deploy", via: "seed", what: { ko: "데브넷 Registry 에도 배포됨", en: "also deployed in the devnet Registry" } },
  { a: "street", b: "console", kind: "plan", via: "journal API", what: { ko: "라이브 저널 폴링(계획 — 지금은 표본 재생)", en: "poll the live journal (planned — replays a sample now)" } },
  { a: "street", b: "verex", kind: "plan", via: "HTTP API", what: { ko: "게시판의 라이브 호가(계획)", en: "live quotes on the boards (planned)" } },
  // 체인
  { a: "devnet", b: "sepolia", kind: "run", via: "fork reads", what: { ko: "고정 블록의 Sepolia 상태를 필요할 때 읽어 온다(EntryPoint, USDC, Chainlink)", en: "lazily reads Sepolia state at the pinned block (EntryPoint, USDC, Chainlink)" } },
  // 운영자 쪽 — 연결만, 내용은 적지 않는다
  { a: "operator", b: "devnet", kind: "ops", via: "seed", what: { ko: "Registry 와 위임 프레임워크 시드", en: "seeds the Registry and the delegation framework" } },
  { a: "operator", b: "rabbit", kind: "ops", via: "design docs", what: { ko: "설계 문서(런타임 연결 아님)", en: "design documents (not a runtime link)" } },
  // 어디서 도나 — 클라우드를 고를 때만
  { a: "cloud", b: "rabbit", kind: "host", via: "Cloud Run · Tokyo", what: { ko: "포털", en: "the portal" } },
  { a: "cloud", b: "wallet", kind: "host", via: "Cloud Run · Tokyo", what: { ko: "지갑", en: "the wallet" } },
  { a: "cloud", b: "exchange", kind: "host", via: "Cloud Run · Tokyo", what: { ko: "거래소", en: "the exchange" } },
  { a: "cloud", b: "number", kind: "host", via: "Cloud Run · Tokyo", what: { ko: "Number", en: "Number" } },
  { a: "cloud", b: "verex", kind: "host", via: "Cloud Run + SQL · Seoul", what: { ko: "Verex 웹 · API · DB", en: "Verex web · API · DB" } },
  { a: "cloud", b: "devnet", kind: "host", via: "VM · Seoul", what: { ko: "데브넷 VM", en: "the devnet VM" } },
  { a: "cloud", b: "defi", kind: "host", via: "Firebase Hosting", what: { ko: "DeFi 정적 사이트", en: "the DeFi static site" } },
  { a: "cloud", b: "street", kind: "host", via: "Firebase Hosting", what: { ko: "게임 · Rabbit Hole 정적 사이트", en: "the game and Rabbit Hole static sites" } },
];
