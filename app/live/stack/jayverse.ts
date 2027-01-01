import type { Txt } from "./std";

// Jayverse Ecosystem (jay, 2026-11-30: "Add Jayverse under Bird view where my systems are connected" → its own rail
// item above Bird View → "name it Jayverse Ecosystem").
// Bird View 의 세 판(에이전트 결제 · Canton · AiTM)이 **지출 한 건의 각본**이라면, 이 판은 각본이 아니라 **지도**다 —
// Jayverse 를 이루는 시스템들이 실제로 어디서 돌고, 무엇을 무엇으로 부르는지.
//
// **Rabbit 은 칸 하나** (jay, 2026-11-30: 'RABBIT 포털 · 데모' 레인을 가리키며 "this is not necessary … redundant",
// "I meant the column"). 그 레인의 여섯 칸(포털 · Jay Chat · 데모 · 에이전트 콘솔 · Bird View · 시장 페이지)은 이 사이트
// 자신의 페이지라 레일과 겹쳤다. 하나로 접어 입구 레인에 두고, 페이지들은 그 칸의 패널 목록으로, 선은 그 칸으로 모았다.
// 단 **Jay Chat 은 따로 선다** (jay, 같은 날: "Add also the Chat which is kind of important service even though it's part of
// Rabbit portal") — Rabbit 바로 아래 칸, 자기 선(Claude · 데브넷 점검 · 지출 장부)은 Rabbit 에서 옮겨 왔다.
//
// 사실의 출처: 2026-11-30 저장소 읽기(rabbit · verex · jayverse-* · 데브넷)와 읽기 전용 확인(curl, 데브넷 JSON-RPC
// eth_getCode). 숫자나 상태가 바뀌면 이 파일 한 곳만 고친다.
//
// **공개 페이지다.** 넣지 않는 것: 운영자 쪽(비공개 노트 · 에이전트 작업 · 알림)의 내용, GCP 프로젝트 id · *.run.app ·
// VM/DB/시크릿 이름, 비용, 키와 계정, Tailscale 주소, 오너 전용 경로. 비공개 저장소는 이름만 쓰고 링크하지 않는다.

export type Status = "live" | "partial" | "down" | "plan";
export type JvId =
  | "visitors" | "discord" | "rabbit" | "chat" | "agent" | "operator" | "gitboard"
  | "wallet" | "exchange" | "bridge" | "defi" | "verex" | "street" | "number" | "shop"
  | "devnet" | "sepolia" | "llm" | "apis" | "stripe" | "cloud" | "facilitator"
  | "slack" | "duet" | "github" | "claudecode"
  | "regulator" | "kyc" | "signers" | "issuer" | "backoffice" | "bank" | "ksd" | "freezeproof" | "relay" | "dvp"
  | "dep" | "dsrv" | "store"
  | "oracle" | "aml" | "relayer" | "auditlog" | "cre" | "jbacked" | "observer"
  | "institution" | "otc" | "dealer" | "aiapp" | "connector" | "robinhood" | "kakao" | "coinbase" | "fxdealer" | "shopabroad"
  | "cex" | "zkcheck" | "auditor" | "security"
  | "campaign" | "applepay" | "mastercard" | "railway" | "merchant" | "cardissuer" | "acquirer"
  | "pickle" | "miniapp" | "platforms"
  | "plandoc" | "harness" | "models" | "checks";

export type JvNode = {
  id: JvId;
  col: 0 | 1 | 2;
  row: number;
  title: Txt;
  sub: Txt; // 칸 안의 둘째 줄
  status: Status;
  role: Txt;
  runs: Txt;
  url?: string;
  local?: string; // 이 판을 로컬(localhost · Tailscale)에서 열었을 때 칸이 가는 주소. 호스트는 지금 브라우저의 것으로 바꿔 쓴다 — 클라우드에서 열면 url 로 간다
  repo?: { name: string; open: boolean };
  parts?: Txt[];
  note?: Txt; // 상태에 대한 한 줄 (일부만 · 멈춤의 이유)
};

// kind: run = 실제로 도는 호출 · link = 카드/링크/생존 점검 · deploy = 배포·시드 · plan = 계획 · host = 어디서 도는지(클라우드를 고를 때만)
// ops = 운영자 쪽(내용은 적지 않는다)
export type JvEdge = { a: JvId; b: JvId; via: string; what: Txt; kind: "run" | "link" | "deploy" | "plan" | "host" | "ops" };

export const LANES: Txt[] = [
  { ko: "입구 · 포털", en: "Entry · portal" },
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
    role: { ko: "브라우저로 이 사이트 www.jaylabs.xyz 에 들어오는 사람. 데모에서는 자기 MetaMask 로 EIP-7702 전환과 ERC-7715 권한에 서명한다.", en: "People who arrive at this site, www.jaylabs.xyz, in a browser. In the demos they sign the EIP-7702 upgrade and the ERC-7715 permission with their own MetaMask." },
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
    id: "rabbit", col: 0, row: 2, status: "live",
    repo: { name: "rabbit", open: true },
    title: { ko: "Rabbit 포털", en: "Rabbit portal" },
    sub: { ko: "www.jaylabs.xyz — 이 사이트", en: "www.jaylabs.xyz — this site" },
    role: { ko: "Jayverse 의 관문이자 지금 보고 있는 이 사이트. 프로필과 Jay Chat, 체인·서비스 상태(/live/chains), 그리고 레일의 데모들을 Next.js 앱 하나가 페이지와 API 라우트로 서빙한다. 아래 목록이 그 안의 페이지들이다.", en: "The Jayverse front door, and the site you are on. One Next.js app serves the profile and Jay Chat, chain and service status (/live/chains), and the demos on the rail, as pages and API routes. The list below is what lives inside it." },
    runs: { ko: "Cloud Run · 도쿄 · 인스턴스 최대 1, 안 쓰면 0", en: "Cloud Run · Tokyo · max one instance, scales to zero" },
    parts: [
      { ko: "Jay Chat — 중요한 서비스라 아래에 칸을 따로 그렸다", en: "Jay Chat — drawn as its own box below, as a key service" },
      { ko: "결제 · 지갑 데모 — 7702 검사기, AA 세션 키(데브넷) · thirdweb 4337(Sepolia), AP2(Stripe 테스트), 토스, 권한 감사기, 가짜 편지", en: "payment · wallet demos — 7702 inspector, AA session key (devnet) · thirdweb 4337 (Sepolia), AP2 (Stripe test), Toss, Authority Auditor, fake letter" },
      { ko: "NFT 시장(/store)과 두 에이전트의 페이지 — 쇼핑(/live/agent), 트레이딩(/live/trader). 조작은 오너만", en: "the NFT Market (/store) and the two agents' pages: shopping (/live/agent) and trading (/live/trader); owner-only actions" },
      { ko: "Bird View · Metaverse View · Game View — 지출 한 건의 각본 판, 그리고 이 지도", en: "Bird View · Metaverse View · Game View — the one-spend scripts, and this map" },
      { ko: "/market · /xyz · /til — Hyperliquid 호가, MEV-Boost 릴레이 관찰, LMSR 노트", en: "/market · /xyz · /til — Hyperliquid book, MEV-Boost relay watching, the LMSR note" },
      { ko: "/live/chains — 로컬 Anvil · 데브넷 · Sepolia 상태, 데브넷 주소록, 서비스 생존 점검", en: "/live/chains — local Anvil, devnet and Sepolia status, the devnet address book, service liveness" },
    ],
    note: { ko: "포털은 돈다. NFT 시장과 두 에이전트의 조작판은 로컬에서 돌릴 때만 쓸 수 있다.", en: "The portal runs; the NFT Market and the two agents' consoles work only when it runs locally." },
  },
  {
    id: "chat", col: 0, row: 3, status: "live",
    repo: { name: "rabbit", open: true },
    title: { ko: "Jay Chat", en: "Jay Chat" },
    sub: { ko: "jayi · Claude · RAG", en: "jayi · Claude · RAG" },
    role: { ko: "홈 화면의 채팅 창과 어느 페이지에나 떠 있는 토끼. 창은 둘이지만 같은 채팅이고, Jay 의 이력과 Jayverse 문서(Docs)에서 관련된 부분을 찾아 그것으로 답한다. Rabbit 포털 안에서 돌지만, 방문자가 가장 먼저 쓰는 서비스라 칸을 따로 둔다.", en: "The chat panel on the home page and the rabbit that floats on every page. They are two windows on one chat, which looks up the relevant parts of Jay's résumé and of the Jayverse Docs and answers from them. It runs inside the Rabbit portal, but as the first service most visitors use it gets its own box." },
    runs: { ko: "Rabbit 안의 /api/jay-chat · 점검은 Cloud Scheduler 가 매시간 부른다", en: "/api/jay-chat inside Rabbit · Cloud Scheduler calls the probe hourly" },
    parts: [
      { ko: "남용 막기 — 하루·주간 달러 상한(Cloud SQL 의 지출 장부), 페이지를 열 때 받는 서명된 입장권", en: "abuse guards — daily and weekly dollar caps (a spend ledger in Cloud SQL), a signed ticket issued on page load" },
      { ko: "매시간 점검 — Claude 에 아주 작은 호출 하나, 데브넷 체인 id 와 최신 블록 시각 확인, 실패하면 알림", en: "hourly probe — one tiny Claude call, a devnet chain-id and head-block clock check, an alert on failure" },
      { ko: "모델 — 개발자의 컴퓨터에서 도는 오픈 모델 jayi 가 연결되어 있으면 먼저 답하고(방문자 한 명 하루 50번, 모두 합쳐 1,000번), 아니면 Claude 가 답한다. 답마다 쓴 모델을 적는다", en: "model — jayi, an open model on the developer's computer, answers first when it is connected (50 answers a day per visitor, 1,000 in all); otherwise Claude does. Each answer names the model that wrote it" },
    ],
  },
  {
    // 에이전트를 Rabbit 칸에서 꺼냈다 (jay, 2026-12-01: "add facilitator and agent in the Jayverse Ecosystem").
    id: "agent", col: 0, row: 4, status: "partial",
    repo: { name: "rabbit", open: true },
    title: { ko: "자율 에이전트", en: "Autonomous agents" },
    sub: { ko: "쇼핑 · 트레이딩", en: "shopping · trading" },
    role: { ko: "사람 대신 움직이는 에이전트 둘. 쇼핑 에이전트는 NFT 시장의 가격을 보다가 정한 값까지 내려오면 소유자의 계정으로 산다. 트레이딩 에이전트는 소유자가 거래소에 승인해 둔 키로 Verex 매수 주문에 서명한다. 둘 다 돈을 맡아 두지 않는다. 돈은 소유자의 계정에서 바로 나가고 산 것도 그 계정으로 들어오며, 금액과 기한은 체인이 지킨다.", en: "Two agents that act instead of a person. The Shopping Agent watches the price at the NFT Market and buys from the owner's account when it drops to the limit. The Trading Agent signs Verex buy orders with a key the owner approved on the exchange. Neither one holds money: it leaves the owner's account directly, what is bought lands there, and the chain enforces the amount and the deadline." },
    runs: { ko: "Rabbit 서버 안의 타이머 · 조작판은 로컬에서만", en: "timers inside the Rabbit server · the consoles open only locally" },
    parts: [
      { ko: "쇼핑 에이전트(/live/agent) — NFT 시장의 buy 만 허락하는 ERC-7710 위임과 jUSD 허용량", en: "Shopping Agent (/live/agent) — an ERC-7710 delegation for the NFT Market's buy only, plus a jUSD allowance" },
      { ko: "트레이딩 에이전트(/live/trader) — 금액과 기한이 정해진 세션 키", en: "Trading Agent (/live/trader) — a session key with an amount and a deadline" },
      { ko: "x402 구매 — scripts/x402-buy.mts 가 EIP-3009 서명으로 견적 값을 낸다(가스 0)", en: "x402 purchases — scripts/x402-buy.mts pays for a quote with an EIP-3009 signature (no gas)" },
    ],
    note: { ko: "둘 다 로컬 체인에서만 돈다. x402 구매는 로컬에서 한 바퀴 돌았다(2026-12-01).", en: "Both run only on a local chain. An x402 purchase ran end to end locally (2026-12-01)." },
  },
  {
    id: "operator", col: 0, row: 5, status: "live",
    title: { ko: "운영자 쪽", en: "Operator side" },
    sub: { ko: "비공개", en: "private" },
    role: { ko: "운영자의 비공개 노트와 에이전트 작업, 알림. 설계 문서가 여기서 나오고, 데브넷 시드도 여기서 돌린다. 공개 페이지라 안쪽은 그리지 않는다.", en: "The operator's private notes, agent jobs and alerts. Design documents come from here, and the devnet seed runs from here. This is a public page, so the inside is not drawn." },
    runs: { ko: "운영자의 Mac (비공개)", en: "the operator's Mac (private)" },
  },
  {
    id: "gitboard", col: 0, row: 6, status: "live", local: "http://localhost:4321",
    repo: { name: "gitboard", open: false },
    title: { ko: "Gitboard", en: "Gitboard" },
    sub: { ko: "로컬 개발 대시보드", en: "local dev dashboard" },
    role: { ko: "운영자의 Mac 에서 도는 대시보드. 저장소마다 브랜치와 변경을 보여 주고, 개발 서버(Rabbit, Verex, 거래소, DeFi, 지갑, 게임, Number, x402 facilitator)를 켜고 끄며 살아 있는지 본다.", en: "A dashboard on the operator's Mac: branches and changes per repo, and the dev servers (Rabbit, Verex, exchange, DeFi, wallet, game, Number, the x402 facilitator) started, stopped and health-checked." },
    runs: { ko: "운영자의 Mac · launchd · :4321 (공개 안 함)", en: "the operator's Mac · launchd · :4321 (not public)" },
  },

  
  // ── 서비스 ───────────────────────────────────────────────────
  {
    id: "wallet", col: 1, row: 0, status: "live", url: "/live/wallet",
    repo: { name: "jayverse-wallet", open: false },
    title: { ko: "Jayverse 지갑", en: "Jayverse Wallet" },
    sub: { ko: "서명 전 시뮬레이션", en: "simulate before sign" },
    role: { ko: "서명하기 전에 트랜잭션을 시뮬레이션해 토큰 증감, 승인, 경고를 풀어 보여 주는 지갑. 이 사이트의 화면은 방문자의 지갑으로 보낼 Sepolia 트랜잭션을 미리 돌려 본다.", en: "A wallet that simulates a transaction before you sign and spells out token deltas, approvals and warnings. The page on this site previews a Sepolia transaction that your own wallet then sends." },
    runs: { ko: "화면은 Rabbit 안의 /live/wallet · 시뮬레이션은 브라우저가 공개 Sepolia 노드에 청한다", en: "the page is /live/wallet inside Rabbit · your browser asks a public Sepolia node for the simulation" },
    parts: [
      { ko: "MV3 개발용 확장 — 로컬 Chrome 에서만", en: "MV3 dev extension — local Chrome only" },
      { ko: "Hook Trap 데모, 로컬 — 나쁜 Uniswap v4 풀을 스왑하기 전에 걸러 낸다(/live/hooks)", en: "Hook Trap demo, local — catches bad Uniswap v4 pools before a swap (/live/hooks)" },
    ],
  },
  {
    id: "exchange", col: 1, row: 1, status: "live", url: "/live/exchange",
    repo: { name: "jayverse-token", open: false },
    title: { ko: "JYVE 토큰 · 거래소", en: "JYVE token · Exchange" },
    sub: { ko: "jUSD 상수곱 풀", en: "jUSD constant-product pool" },
    role: { ko: "JYVE 토큰과 jUSD, 준비금 비율이 곧 가격인 상수곱 풀(수수료 0.30%), 공급 무결성 시뮬레이션.", en: "The JYVE token and jUSD, a constant-product pool whose reserve ratio is the price (0.30% fee), and a supply-integrity simulation." },
    runs: { ko: "화면은 Rabbit 안의 /live/exchange · 컨트랙트는 Sepolia", en: "the page is /live/exchange inside Rabbit · contracts on Sepolia" },
    parts: [
      { ko: "Personas(페르소나 NFT 대여) — 로컬에서만", en: "Personas (persona NFT rentals) — local only" },
    ],
  },
  {
    // 지갑 · 토큰 · 브리지는 칸 셋 (jay, 2026-12-03: "how about separate the box for the three"). 브리지는 지갑 칸의
    // /bridge 한 줄과 거래소 칸의 '브리지 — 계획' 한 줄로 흩어져 있었다. 화면은 지갑에, 컨트랙트와 릴레이어는
    // jayverse-token 에 두기로 한 결정(2026-09-14)은 그대로 — 칸은 그 둘을 잇는 한 서비스로 보여 준다.
    id: "bridge", col: 1, row: 2, status: "partial", url: "/live/bridge",
    repo: { name: "jayverse-wallet · jayverse-token", open: false },
    title: { ko: "JYVE 브리지", en: "JYVE Bridge" },
    sub: { ko: "데브넷 ⇄ Sepolia", en: "devnet ⇄ Sepolia" },
    role: { ko: "JYVE 를 데브넷(313370)과 Sepolia 사이로 옮긴다. 한쪽에서 잠그면 릴레이어가 다른 쪽에서 발행하고(lock-and-mint), 돌아올 때는 태우고 풀어 준다(burn-and-release). 전송 id 마다 한 번만 처리하고, 잠긴 양과 발행된 양이 늘 같아야 한다. 그다음은 CCIP · CCTP.", en: "Moves JYVE between the devnet (313370) and Sepolia. A lock on one side lets the relayer mint on the other (lock-and-mint); the way back burns and releases (burn-and-release). Each transfer id is processed once, and locked must always equal minted. CCIP · CCTP come after." },
    runs: { ko: "데모 화면은 Rabbit 안의 /live/bridge · 컨트랙트(BridgeLock · BridgeMint)와 릴레이어는 jayverse-token", en: "the demo page is /live/bridge inside Rabbit · the contracts (BridgeLock · BridgeMint) and the relayer live in jayverse-token" },
    parts: [
      { ko: "Bridge & Swap 데모, 로컬 — Chainlink 의 인터페이스, 우리 릴레이(/live/bridge). 시험 체인 A 에서 로컬 Sepolia 포크로 jUSD 를 보내고, 도착하면 스왑한다", en: "Bridge & Swap demo, local: Chainlink's interface, our relay (/live/bridge). It sends jUSD from a test chain A to a local Sepolia fork and swaps it on arrival" },
    ],
    note: { ko: "돌고 있는 것은 로컬 데모뿐이다. 데브넷과 Sepolia 를 잇는 브리지는 아직 설계다.", en: "Only the local demo runs. The bridge between the devnet and Sepolia is still a design." },
  },
  {
    id: "defi", col: 1, row: 3, status: "live", url: "/live/defi",
    repo: { name: "jayverse-defi", open: false },
    title: { ko: "DeFi — jeETH", en: "DeFi — jeETH" },
    sub: { ko: "EtherFi 다시 만들기", en: "EtherFi, rebuilt" },
    role: { ko: "EtherFi 구조를 처음부터 다시 만든 학습용 DeFi: 리베이싱 LST jeETH, 래퍼 jweETH, 모의 리스테이킹, 출금 대기열.", en: "EtherFi rebuilt from scratch for study: a rebasing LST (jeETH), a wrapper (jweETH), mock restaking and a withdrawal queue." },
    runs: { ko: "화면은 Rabbit 안의 /live/defi · 컨트랙트는 Sepolia", en: "the page is /live/defi inside Rabbit · contracts on Sepolia" },
    parts: [
      { ko: "Weekend Price 데모, 로컬, 지어낸 가격 — 주말에 주식 토큰 담보를 무슨 가격으로 볼지(/live/weekend)", en: "Weekend Price demo, local, made-up prices — which price to use for stock-token collateral on a weekend (/live/weekend)" },
    ],
  },
  {
    id: "verex", col: 1, row: 4, status: "live", url: "/live/verex",
    repo: { name: "verex", open: true },
    title: { ko: "Verex 예측시장", en: "Verex prediction market" },
    sub: { ko: "CLOB + LMSR 마켓메이커", en: "CLOB + LMSR market maker" },
    role: { ko: "호가창 예측시장. 이 사이트의 화면이 검사를 거쳐 Fastify API 를 부르고, API 안의 작업 큐가 체결을 체인에 정산하며, LMSR 마켓메이커가 체결마다 호가를 다시 건다. 마켓 · 주문 · 체결은 Postgres 에 있다.", en: "An order-book prediction market. The screens on this site call a Fastify API through a checked route; a job queue inside the API settles fills on-chain, and an LMSR market maker re-quotes after every fill. Markets, orders and trades live in Postgres." },
    runs: { ko: "Cloud Run · 서울(웹 · API) + Cloud SQL · 컨트랙트는 데브넷 313370", en: "Cloud Run · Seoul (web · API) + Cloud SQL · contracts on devnet 313370" },
    parts: [
      { ko: "UMA 낙관적 오라클 연결 — Sepolia 스테이징에서만", en: "UMA optimistic-oracle adapter — Sepolia staging only" },
      { ko: "Sepolia 스테이징 — 멈춤(정리하기로 함)", en: "Sepolia staging — stopped (to be retired)" },
      { ko: "Combo Vault 데모, 로컬, 가짜 시장 — 여러 시장을 묶은 베팅 하나(/live/combo)", en: "Combo Vault demo, local, fake markets — one bet on several markets (/live/combo)" },
    ],
    note: { ko: "거래와 체인 정산이 돈다(2026-12-18부터, 시험용 jUSD). 화면에 보이는 거래량은 만든 숫자이고, UMA 판정은 데브넷에 아직 없다.", en: "Trading and on-chain settlement run (since 2026-12-18, in test jUSD). The trading volume shown is made up, and UMA resolution is not on the devnet yet." },
  },
  {
    id: "street", col: 1, row: 5, status: "live", url: "/live/street",
    repo: { name: "jayverse-game · rabbit-hole", open: false },
    title: { ko: "거리 게임 · Rabbit Hole", en: "Street game · Rabbit Hole" },
    sub: { ko: "3D + Unity", en: "3D + Unity" },
    role: { ko: "결제 에이전트의 저널을 3D 거리의 마켓 게시판 위에서 다시 보여 주는 화면(three.js)과, 같은 거리를 Unity WebGL 로 옮긴 Rabbit Hole(/live/hole). Rabbit Hole 빌드가 Bird View 의 Game View 도 그린다. Wonderland(/live/town)는 둘을 품은 3D 광장으로, 서비스마다 건물이 하나씩 있다.", en: "A 3D street (three.js) that replays the payment agent's journal on market boards, and Rabbit Hole (/live/hole), the same street ported to Unity WebGL. The Rabbit Hole build also draws Bird View's Game View. Wonderland (/live/town) is a 3D square with both of them in it, and a building for every service." },
    runs: { ko: "Rabbit 안의 정적 파일 — /live/street 와 /live/hole", en: "static files inside Rabbit — /live/street and /live/hole" },
    note: { ko: "지금은 저장해 둔 표본 저널을 재생한다. 라이브 저널과 Verex 호가 연결은 계획.", en: "It replays a bundled sample journal for now; the live journal and Verex quotes are planned." },
  },
  {
    id: "number", col: 1, row: 6, status: "partial", local: "http://localhost:3090",
    repo: { name: "jayverse-number", open: false },
    title: { ko: "Number", en: "Number" },
    sub: { ko: "수학 · 투자 작업대", en: "math · investing bench" },
    role: { ko: "Rabbit 의 포트폴리오에서 떼어 낸 관리자용 수학·투자 작업대.", en: "An admin maths and investment workbench split out of Rabbit's portfolio." },
    runs: { ko: "Cloud Run · 도쿄 · 비공개", en: "Cloud Run · Tokyo · private" },
    note: { ko: "뼈대 페이지만 떠 있다. 로그인과 데이터는 아직 연결 전.", en: "Only a scaffold page is up; sign-in and data are not wired yet." },
  },

  {
    // 에이전트가 살 수 있는 서비스 (jay, 2026-12-01: "how about some service that can be bought by agent").
    id: "shop", col: 1, row: 7, status: "partial", url: "/api/x402/quote",
    repo: { name: "rabbit", open: true },
    title: { ko: "x402 상점", en: "x402 shop" },
    sub: { ko: "견적 하나 0.01 jUSD", en: "one quote for 0.01 jUSD" },
    role: { ko: "에이전트가 돈을 내고 사는 API. JYVE/jUSD 가격 견적 하나를 0.01 jUSD 에 판다 — 값은 데브넷 Exchange 풀이 곧 가격이다. 돈을 안 내면 402 와 결제 조건을 돌려주고, 낸 서명은 우리 facilitator 가 검증 · 정산한다. 같은 결제를 다시 내면 체인의 nonce 를 보고 거절한다.", en: "An API agents pay for. It sells one JYVE/jUSD price quote for 0.01 jUSD — the devnet Exchange pool is the price. Without payment it answers 402 with the terms; the signed payment is verified and settled by our facilitator. A replayed payment is refused by its on-chain nonce." },
    runs: { ko: "Rabbit 안의 /api/x402/quote", en: "/api/x402/quote inside Rabbit" },
    parts: [
      { ko: "AP2 · MPP 로도 파는 것은 설계 — MPP 는 패널의 MPP Data 탭", en: "selling over AP2 and MPP too is a design; MPP is in the panel's MPP Data tab" },
    ],
    note: { ko: "facilitator 가 운영자의 Mac(:4402)에만 있어서 지금은 로컬에서만 판다. 클라우드에서는 503.", en: "The facilitator lives only on the operator's Mac (:4402), so it sells locally only for now; in the cloud it answers 503." },
  },

  // ── 체인 · 인프라 ────────────────────────────────────────────
  {
    id: "devnet", col: 2, row: 0, status: "partial", url: "/live/chains",
    repo: { name: "jayverse-devnet · jayverse-rails", open: false },
    title: { ko: "Jayverse 데브넷", en: "Jayverse devnet" },
    sub: { ko: "체인 313370", en: "chain 313370" },
    role: { ko: "클라우드 서비스가 함께 쓰는 체인. Sepolia 를 고정 블록에서 포크한 anvil 을 공개 RPC 프록시(메서드 허용 목록), faucet, 상태 페이지, 온체인 Registry 주소록이 감싼다.", en: "The chain the cloud services share: an anvil fork of Sepolia at a pinned block, wrapped by a public RPC proxy (method allowlist), a faucet, a status page and the on-chain Registry address book." },
    runs: { ko: "Compute Engine VM · 서울 · 늘 켜 둠", en: "Compute Engine VM · Seoul · always on" },
    parts: [
      { ko: "RPC · WS 프록시 — 허용 목록, IP 당 한도, 치트는 관리자만", en: "RPC · WS proxy — allowlist, per-IP limit, cheats admin-only" },
      { ko: "faucet — 테스트 ETH 10개, 하루·주소·IP 상한", en: "faucet — 10 test ETH under daily, address and IP caps" },
      { ko: "Registry 주소록 — 49개", en: "Registry address book — 49 entries" },
      { ko: "jayverse-rails — 체인 정의와 Registry 조회 라이브러리(아직 가져다 쓰는 곳 없음)", en: "jayverse-rails — the shared chain and Registry library (not imported anywhere yet)" },
    ],
    note: { ko: "RPC · faucet 은 돈다. 블록과 트랜잭션은 /live/chains/devnet 에서 본다. 11/23~11/30 에는 포크 원본 RPC 한도가 차서 노드가 멈췄었다.", en: "RPC and faucet run; blocks and transactions are at /live/chains/devnet. From 11/23 to 11/30 the node was down because the fork-upstream RPC ran out of quota." },
  },
  {
    id: "sepolia", col: 2, row: 1, status: "live", url: "https://sepolia.etherscan.io",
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
    id: "llm", col: 2, row: 2, status: "live",
    title: { ko: "Claude API", en: "Claude API" },
    sub: { ko: "Anthropic", en: "Anthropic" },
    role: { ko: "Jay Chat 의 답과 매시간 상태 점검에 쓰는 LLM. OpenAI 호환 경로는 대기용으로 남아 있다.", en: "The LLM behind Jay Chat's answers and the hourly health probe. An OpenAI-compatible path stays on standby." },
    runs: { ko: "외부 API", en: "external API" },
  },
  {
    id: "apis", col: 2, row: 3, status: "live",
    title: { ko: "외부 API", en: "External APIs" },
    sub: { ko: "결제 · 지갑 · 시세", en: "payments · wallets · quotes" },
    role: { ko: "데모와 서비스가 부르는 바깥 API.", en: "The third-party APIs the demos and services call." },
    runs: { ko: "외부 SaaS", en: "external SaaS" },
    parts: [
      { ko: "토스 — 테스트 모드 (Stripe 는 바로 아래 제 칸)", en: "Toss — test mode (Stripe has its own box just below)" },
      { ko: "thirdweb — ERC-4337 번들러와 가스 대납(Sepolia)", en: "thirdweb — ERC-4337 bundler and gas sponsorship (Sepolia)" },
      { ko: "Hyperliquid · Yahoo · CoinGecko · Upbit — 시세", en: "Hyperliquid · Yahoo · CoinGecko · Upbit — quotes" },
      { ko: "MEV-Boost 릴레이 · Flashbots", en: "MEV-Boost relays · Flashbots" },
      { ko: "Google 로그인 — 오너 한 명", en: "Google sign-in — the single owner" },
    ],
  },
  {
    // Stripe 는 제 칸 (jay, 2026-12-02: "add stripe box in this column"). 외부 API 칸의 한 줄이던 것을 꺼냈다 —
    // 선 둘(Rabbit 의 AP2 테스트 결제, Verex 의 카드 충전)도 함께 옮겼다.
    id: "stripe", col: 2, row: 4, status: "live",
    title: { ko: "Stripe", en: "Stripe" },
    sub: { ko: "카드 결제 · 테스트 모드", en: "card payments · test mode" },
    role: { ko: "카드 결제. Rabbit 의 AP2 데모가 Stripe Checkout 으로 테스트 결제를 만들고, Verex 에는 카드 충전을 jUSD 발행으로 바꾸는 웹훅이 있다. 둘 다 테스트 모드라 실제 돈은 오가지 않는다.", en: "Card payments. Rabbit's AP2 demo creates test payments with Stripe Checkout, and Verex has a webhook that turns a card top-up into a jUSD mint. Both run in test mode, so no real money moves." },
    runs: { ko: "외부 SaaS — 테스트 모드", en: "external SaaS — test mode" },
    parts: [
      { ko: "Rabbit /live/ap2 — Checkout 세션(/api/ap2/checkout)", en: "Rabbit /live/ap2 — Checkout session (/api/ap2/checkout)" },
      { ko: "Verex — 카드 충전 → jUSD 발행 웹훅(운영 사용은 미확인)", en: "Verex — card top-up → jUSD mint webhook (production use unverified)" },
      { ko: "Shared Payment Token — 에이전트가 사용자의 카드로 값을 내는 AP2 · MPP · ACP 흐름은 설계(MPP 와 ACP 는 패널의 MPP Data · ACP Checkout 탭)", en: "Shared Payment Tokens — the AP2, MPP and ACP flows where an agent pays with the user's card are a design (MPP and ACP are in the panel's MPP Data and ACP Checkout tabs)" },
    ],
  },
  {
    id: "cloud", col: 2, row: 5, status: "live",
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
  {
    // 우리 facilitator (jay, 2026-12-01: "implement the Facilitator … in the Rabbit repo that have its own port").
    id: "facilitator", col: 2, row: 6, status: "partial", local: "http://127.0.0.1:4402/supported",
    repo: { name: "rabbit", open: true },
    title: { ko: "x402 Facilitator", en: "x402 facilitator" },
    sub: { ko: "데브넷 jUSD 검증 · 정산", en: "verifies · settles devnet jUSD" },
    role: { ko: "x402 결제의 심판. 산 쪽이 서명한 EIP-3009 TransferWithAuthorization 이 조건에 맞는지 검증하고(/verify), 체인에 정산 트랜잭션을 보낸다(/settle) — jUSD 는 산 쪽에서 상점으로 바로 가고, facilitator 는 가스만 낸다. x402.org 의 공용 facilitator 는 데브넷(313370)과 jUSD 를 받지 않아서 직접 세웠다. 공식 x402 라이브러리를 그대로 쓴다.", en: "The referee of an x402 payment. It checks that the buyer's EIP-3009 TransferWithAuthorization matches the terms (/verify) and submits the settlement on chain (/settle) — the jUSD goes straight from buyer to shop; the facilitator only pays gas. Built because x402.org's public facilitator does not take the devnet (313370) or jUSD. It runs the official x402 library." },
    runs: { ko: "rabbit 저장소의 facilitator/server.mts · 운영자의 Mac :4402 (pnpm facilitator)", en: "facilitator/server.mts in the rabbit repo · the operator's Mac :4402 (pnpm facilitator)" },
    note: { ko: "로컬에서만 돈다. 클라우드에 올리려면 가스 지갑 키를 Secret Manager 에 두고 /settle 을 상점만 부르게 막아야 한다.", en: "Local only. Moving it to the cloud needs the gas wallet's key in Secret Manager and /settle locked to the shop." },
  },
  // Slack · Claude Duet · GitHub (jay, 2026-12-11: "add more scenario where something is done from slack to developing or
  // trading or something through Claude Duet" → 탭 이름 "Duet"). Duet 탭의 시나리오가 지나가는 칸들. Slack 과 Duet 은 아직
  // Jayverse 에 연결되지 않은 **계획**이라 점선 칸. Duet 의 사실은 2026-10 공개 보도(claude.com/duet, SiliconANGLE, 9to5Google) 기준.
  {
    id: "slack", col: 0, row: 7, status: "plan",
    title: { ko: "Slack", en: "Slack" },
    sub: { ko: "팀 채널 · 계획", en: "team channels · planned" },
    role: { ko: "일이 대화로 시작되는 곳. 버그 제보, 시장 소식, 결제 문의가 채널에 올라오면 Claude Duet 이 읽고 소유자에게 묻는다. 아직 Jayverse 에 연결되지 않았다 — 패널의 Duet 탭이 그 설계를 그린다.", en: "Where work starts as conversation: bug reports, market news and payment questions land in channels, and Claude Duet reads them and asks the owner. Not connected to Jayverse yet; the panel's Duet tab draws the design." },
    runs: { ko: "외부 SaaS — 아직 연결 안 됨", en: "external SaaS — not connected yet" },
  },
  {
    id: "duet", col: 2, row: 7, status: "plan", url: "https://claude.com/duet",
    title: { ko: "Claude Duet", en: "Claude Duet" },
    sub: { ko: "능동형 업무 에이전트 · 계획", en: "proactive work agent · planned" },
    role: { ko: "Anthropic 의 능동형 업무 에이전트(2026-10 공개). 연결된 앱(Slack, Stripe 등)을 몇 시간마다 살피고, 아침 브리핑을 보내고, 메시지를 보내거나 결제하기 전에는 먼저 묻는다. 증권 매매와 계좌 사이 송금은 하지 않는다고 알려졌다. Jayverse 에서 Duet 은 알아채고, 초안을 만들고, 묻는다 — 실제 일은 Jayverse 의 시스템(트레이딩 에이전트, Claude Code, Verex)이 한다.", en: "Anthropic's proactive work agent (launched October 2026). It checks connected apps (Slack, Stripe and others) every few hours, sends a morning brief, and asks before it sends a message or makes a payment; reports say trading securities and moving money between accounts are off-limits. In Jayverse, Duet notices, drafts and asks; Jayverse's own systems (the Trading Agent, Claude Code, Verex) do the work." },
    runs: { ko: "Anthropic 의 앱 — 아직 연결 안 됨", en: "Anthropic's app — not connected yet" },
  },
  {
    id: "github", col: 2, row: 8, status: "live",
    title: { ko: "GitHub", en: "GitHub" },
    sub: { ko: "저장소 · 풀 리퀘스트", en: "repos · pull requests" },
    role: { ko: "저장소가 사는 곳. 앱 코드는 브랜치 → 풀 리퀘스트 → rebase 머지로 main 에 들어간다. 배포는 아직 손으로 한다.", en: "Where the repositories live. App code reaches main through a branch, a pull request and a rebase merge. Deploys are still run by hand." },
    runs: { ko: "외부 SaaS", en: "external SaaS" },
  },
  // Claude Code (jay, 2026-12-11: "add the box whose entity are shown in Duet Flows in the ecosystem flow page"). Duet 흐름에 나오는
  // 것 중 칸이 없던 하나. 예전엔 Duet 개발 흐름이 GitHub → Claude API 로 바로 갔다. 계획이 아니라 지금 도는 도구다 — Jayverse 의
  // 코드 대부분이 Claude Code 세션에서 브랜치 → 풀 리퀘스트로 들어간다. 이슈가 세션을 시작하는 부분만 설계.
  {
    id: "claudecode", col: 1, row: 8, status: "live", url: "https://claude.com/claude-code",
    title: { ko: "Claude Code", en: "Claude Code" },
    sub: { ko: "코딩 에이전트", en: "coding agent" },
    role: { ko: "Anthropic 의 코딩 에이전트. 저장소를 읽고 고치고, 타입 검사와 테스트를 돌리고, 브랜치를 올려 풀 리퀘스트를 연다. Jayverse 의 코드 대부분이 이렇게 들어간다. Duet 탭의 개발 흐름에서는 승인된 이슈를 받아 고친다(그 시작 부분은 설계).", en: "Anthropic's coding agent. It reads and changes the repositories, runs the typecheck and the tests, pushes a branch and opens a pull request; most of Jayverse's code arrives this way. In the Duet tab's development flow it picks up an approved issue (that trigger is a design)." },
    runs: { ko: "운영자의 Mac(터미널) · 클라우드 세션", en: "the operator's Mac (terminal) · cloud sessions" },
  },
  // 원화 스테이블코인 발행사와 토큰증권 (jay, 2026-12-15: "직접 구현보다는 ecosystem에 흐름상 플로우 추가해서 어떻게 동작하는지
  // 머리로 이해하는게 나을 듯해" → "여기에 박스도 만들고 그 시나리오 테이블에 연계된 시나리오를 설명해줘"). 패널의 Issuer · STO 탭이
  // 지나가는 칸들(동결 증명 칸은 같은 날 jay 의 물음으로 하나 더). 모두 **설계**라 점선 칸이고, Jayverse 에 아직 컨트랙트도 서비스도 없다. 사실의 출처는 jayverse-scenarios.ts 의
  // ISSUER 머리말에.
  {
    id: "regulator", col: 0, row: 8, status: "plan",
    title: { ko: "감독기관 · 법원", en: "Regulator · court" },
    sub: { ko: "동결 명령 · 인가", en: "freeze orders · licences" },
    role: { ko: "동결이 시작되는 곳. 법원 명령이나 수사기관 · 감독기관의 요청이 공식 경로로 발행사에 온다. 발행사는 스스로 판단해서가 아니라 이 명령을 근거로 움직이고, 그 근거를 나중에 보일 수 있어야 한다. 인가도 여기서 나온다. OTC 탭에서는 KDAC의 중개 신고를 수리하고, 법안은 매매업과 중개업 인가를 따로 둔다.", en: "Where a freeze starts. A court order or a request from law enforcement or a supervisor reaches the issuer through an official channel. The issuer acts on that order, not on its own judgment, and must be able to show it later. It also grants licences: on the OTC tab it accepts KDAC's brokering filing, and the draft law would add separate licences to deal and to broker." },
    runs: { ko: "바깥 기관 — 설계", en: "an outside authority — design" },
  },
  {
    id: "kyc", col: 0, row: 9, status: "plan",
    title: { ko: "KYC · DID 발급자", en: "KYC · DID issuer" },
    sub: { ko: "검증 가능한 자격 증명", en: "verifiable credentials" },
    role: { ko: "신원을 확인한 뒤 \"이 주소의 주인은 실명 확인을 마친 적격 투자자다\" 같은 자격 증명을 발급한다. 증명은 사용자의 지갑이 들고 다니고, 체인에는 개인정보 대신 허용 여부만 남는다. 토큰증권은 이 증명이 있는 주소로만 옮겨 갈 수 있다.", en: "After checking identity, it issues a credential such as \"the owner of this address passed KYC and is an eligible investor\". The user's wallet carries it, and only an allowed or not-allowed mark reaches the chain, never the personal data. Security tokens can move only to addresses that hold one." },
    runs: { ko: "설계", en: "design" },
  },
  {
    id: "signers", col: 0, row: 10, status: "plan",
    title: { ko: "발행사 서명자", en: "Issuer signers" },
    sub: { ko: "멀티시그 · 타임락", en: "multisig · timelock" },
    role: { ko: "발행사의 권한(발행, 동결, 소각, 역할 변경)은 키 하나가 아니라 여러 사람의 서명으로 움직인다. 동결처럼 빨라야 하는 일은 적은 서명으로 바로, 소각이나 역할 변경처럼 되돌리기 어려운 일은 더 많은 서명을 모으고 타임락을 기다린 뒤에 실행된다.", en: "The issuer's powers (mint, freeze, burn, change roles) move with several people's signatures, not one key. Work that must be fast, like a freeze, takes fewer signatures and runs at once; work that is hard to undo, like burning or changing a role, takes more signatures and waits out a timelock." },
    runs: { ko: "설계 — Safe 같은 멀티시그 지갑과 타임락 컨트랙트", en: "design — a multisig wallet such as Safe and a timelock contract" },
  },
  {
    id: "issuer", col: 1, row: 9, status: "partial", url: "/live/jkrw",
    repo: { name: "jayverse-token · rabbit", open: false },
    title: { ko: "jKRW 발행사", en: "jKRW issuer" },
    sub: { ko: "원화 스테이블코인 · 로컬 데모", en: "KRW stablecoin · local demo" },
    role: { ko: "원화 1원마다 1 jKRW 를 발행하는 스테이블코인 발행사. 은행 신탁에 원화가 들어온 것을 확인하고 발행하며, 상환 때는 소각하고 원화를 돌려준다. 법적 명령이 오면 주소를 동결하고, 법원의 결정에 따라 묶인 잔액을 소각해 정당한 주인에게 다시 발행한다. 실제 발행사도 동결을 컨트랙트에 둔다: USDC 는 묶인 주소가 보내지도 받지도 못하게 하고, USDT 는 보내기만 막는 대신 묶인 잔액을 없애는 함수(destroyBlackFunds)까지 있다. 미국 GENIUS 법은 발행사에게 법적 명령대로 동결 · 몰수 · 소각할 기술적 능력을 요구한다. 한국의 원화 스테이블코인 법안(2026-11-26 발의)은 2026-12 현재 국회 소위에 있다.", en: "A stablecoin issuer that mints 1 jKRW for every won. It mints once the won has reached the bank trust, and on redemption it burns the tokens and pays the won back. On a lawful order it freezes an address, and on a court's decision it burns the frozen balance and mints it again to the rightful owner. Real issuers put the freeze in their contracts: USDC stops a frozen address from sending or receiving, while USDT blocks only sending but can also wipe the frozen balance (destroyBlackFunds). The US GENIUS Act requires issuers to have the technical ability to seize, freeze or burn on a lawful order. Korea's won stablecoin bill (introduced 2026-11-26) is still in a National Assembly subcommittee as of December 2026." },
    runs: { ko: "로컬 Sepolia 포크의 컨트랙트 · 백오피스는 Rabbit 안의 라우트", en: "a contract on a local Sepolia fork · the back office is a set of routes inside Rabbit" },
    parts: [
      { ko: "발행 · 소각 — 준비금이 확인된 만큼만", en: "mint · burn — only as much as the reserve confirms" },
      { ko: "동결(블랙리스트) — 묶인 주소는 보내지도 받지도 못한다", en: "freeze (blacklist) — a frozen address can neither send nor receive" },
      { ko: "준비금 보고 — 발행량과 신탁 잔액을 맞춘다", en: "reserve report — supply matched against the trust balance" },
    ],
    note: { ko: "로컬에서만 돌고 진짜 돈은 없다. 법원 명령, 여러 서명자, 소각 뒤 재발행은 아직 설계다.", en: "It runs only locally, with no real money. Court orders, several signers and the burn-and-mint-again path are still a design." },
  },
  {
    id: "backoffice", col: 1, row: 10, status: "plan",
    title: { ko: "증권 백오피스", en: "Securities back office" },
    sub: { ko: "명부 · 배당 · 결제", en: "register · dividends · settlement" },
    role: { ko: "토큰증권을 다루는 증권사의 뒷단. 투자자 명부(DB)와 체인 위 잔고를 맞춰 보고, 기준일 잔고로 배당 명세를 만들고, 주문을 받아 체결하고 결제한다. 기존 주식은 체결 이틀 뒤(T+2)에 결제되지만, 체인 위에서는 증권 토큰과 jKRW 를 한 트랜잭션에서 맞바꿀 수 있다(DvP).", en: "The back end of a securities firm that handles tokenized securities. It reconciles the investor register (a database) with on-chain balances, builds dividend statements from record-date balances, and takes, matches and settles orders. Ordinary shares settle two days after the trade (T+2); on chain, the security token and jKRW can swap in one transaction (delivery versus payment)." },
    runs: { ko: "설계", en: "design" },
  },
  {
    id: "bank", col: 2, row: 9, status: "partial",
    title: { ko: "은행 · 신탁", en: "Bank · trust" },
    sub: { ko: "준비금 · 원화 입출금", en: "reserves · won in and out" },
    role: { ko: "jKRW 의 준비금이 있는 곳. 사용자가 원화를 신탁 계좌에 넣으면 발행사가 그만큼 발행하고, 상환하면 여기서 원화가 나간다. 발행된 jKRW 총량과 신탁 잔액이 맞는지가 매일의 점검이다.", en: "Where jKRW's reserve sits. When a user pays won into the trust account the issuer mints that much, and on redemption the won leaves from here. The daily check is that the jKRW in circulation matches the trust balance." },
    runs: { ko: "지금은 Rabbit 안의 가상 은행 — 숫자로 된 계좌뿐이고 진짜 돈은 없다", en: "for now an imaginary bank inside Rabbit: accounts that are only numbers, no real money" },
  },
  // 가상 서버 넷 (2026-12-19, plan-rabbit-ccip-uniswap-bridge-demo B부). 발행사와 은행도 함께 점선에서 "일부만"으로 바뀌었다.
  // 오라클을 은행 바로 아래에 두려고 예탁결제원 · 비공개 전송 · DvP · DEP 를 한 줄씩 내렸다.
  {
    id: "oracle", col: 2, row: 10, status: "partial",
    title: { ko: "준비금 오라클", en: "Reserve oracle" },
    sub: { ko: "은행 잔액을 체인에", en: "the bank balance, on chain" },
    role: { ko: "은행이 서명한 잔액 증명서를 읽고, 서명이 맞으면 신탁 잔액과 그 시각을 체인의 피드 컨트랙트에 적는다. jKRW 컨트랙트는 발행할 때마다 이 피드를 본다. 잔액보다 많이 발행하려 하거나 피드가 한 시간 넘게 묵었으면 발행이 거절되고, 이미 나온 jKRW 는 계속 보낼 수 있다.", en: "It reads the balance statement the bank signed and, if the signature holds, writes the trust balance and its time to a feed contract on chain. The jKRW contract checks this feed on every mint. It refuses to mint more than the balance, or when the feed is over an hour old. jKRW already issued can still be sent." },
    runs: { ko: "Rabbit 안의 모듈 + 로컬 포크의 피드 컨트랙트", en: "a module inside Rabbit + a feed contract on the local fork" },
  },
  {
    id: "ksd", col: 2, row: 11, status: "plan",
    title: { ko: "예탁결제원", en: "Securities depository" },
    sub: { ko: "전자등록 · 총량 관리", en: "e-register · total quantity" },
    role: { ko: "한국에서 전자증권의 등록을 맡는 곳(한국예탁결제원). 2027-02-04 시행되는 토큰증권 제도에서 예탁결제원은 모든 분산원장에 총량관리 노드로 참여해, 체인 위 발행량이 등록된 총량과 늘 같게 지킨다. 배당 기준일에는 소유자명세를 만들어 발행 회사에 넘기고, 회사는 그걸로 명부를 쓴다. 기존 주식의 T+2 결제도 여기서 일어난다.", en: "The registry for electronic securities in Korea (the Korea Securities Depository). Under the tokenized-securities regime that takes effect on 2027-02-04, it joins every distributed ledger as a total-quantity node and keeps the on-chain supply equal to the registered total. On a dividend record date it produces the list of owners and hands it to the issuing company, which writes its register from it. The T+2 settlement of ordinary shares also happens here." },
    runs: { ko: "바깥 기관 — 설계", en: "an outside institution — design" },
  },
  // 동결 증명 (jay, 2026-12-15: "did you some entity about this as a box: 동결 절차를 Commit-Reveal과 ZKP(Circom)") — Issuer · STO 의
  // 셋째 흐름(동결을 나중에 검증하기)이 지나가는 칸. 처음엔 칸 없이 발행사 · 서명자 · 데브넷만 켰다. 가스 숫자의 출처는 ISSUER 머리말.
  {
    id: "freezeproof", col: 1, row: 11, status: "plan",
    title: { ko: "동결 증명", en: "Freeze proof" },
    sub: { ko: "Commit-Reveal · ZK(Circom)", en: "commit-reveal · ZK (Circom)" },
    role: { ko: "동결이 진짜 명령에 따른 것임을 나중에 누구나 확인할 수 있게 남기는 부품. 두 방법이 있다. commit-reveal 은 동결할 때 명령의 해시만 체인에 남기고, 사건이 끝나면 명령을 공개해 맞춰 보게 한다(저장 칸 하나, 약 2만 가스). ZK 는 Circom 회로로 \"감독기관이 서명한 명령이 있고 서명자 k명이 승인했다\"는 것만 증명하고, 체인의 Groth16 검증 컨트랙트가 확인해야 동결이 실행된다(약 21만 가스 이상). 앞의 것은 싸고 결국 다 드러나며, 뒤의 것은 비싸지만 끝까지 감춘다.", en: "The part that leaves a record anyone can later check: this freeze followed a real order. It works two ways. Commit-reveal stores only a hash of the order on chain at freeze time and publishes the order when the case ends, so anyone can compare (one storage slot, about 20,000 gas). ZK proves with a Circom circuit only that a regulator-signed order exists and k signers approved it, and the freeze runs only if the on-chain Groth16 verifier accepts the proof (about 210,000 gas or more). The first is cheap and everything comes out in the end; the second costs more and keeps the secret." },
    runs: { ko: "설계 — 증명은 체인 밖에서(Circom · snarkjs), 커밋 기록과 검증 컨트랙트는 체인 위에", en: "design — proofs are built off chain (Circom, snarkjs); the commit record and the verifier contract live on chain" },
    parts: [
      { ko: "커밋 기록 — 동결 트랜잭션에 명령의 해시를 함께 저장", en: "commit record — the order's hash stored with the freeze transaction" },
      { ko: "Circom 회로 + snarkjs — 체인 밖에서 증명을 만든다(회로마다 신뢰 설정 한 번)", en: "Circom circuit + snarkjs — builds the proof off chain (one trusted setup per circuit)" },
      { ko: "Groth16 검증 컨트랙트 — snarkjs 가 만들어 준다(zkey export solidityverifier)", en: "Groth16 verifier contract — generated by snarkjs (zkey export solidityverifier)" },
    ],
  },
  // 기술 칸 둘 더 (jay, 같은 날: "It could be weird to add some technology like ZKP or something but you can add as a box so that I can
  // understand what techologies is related to the flow") — 흐름이 기대는 기술 중 칸이 없던 것: 동결의 비공개 전송, 결제의 DvP 컨트랙트.
  {
    id: "relay", col: 2, row: 12, status: "plan",
    title: { ko: "비공개 전송", en: "Private relay" },
    sub: { ko: "공개 멤풀을 건너뛴다", en: "skips the public mempool" },
    role: { ko: "트랜잭션을 공개 대기열(멤풀)에 올리지 않고 블록을 만드는 쪽에 바로 보내는 경로. Ethereum 에서는 Flashbots Protect 같은 비공개 RPC 가 이 일을 한다. 동결처럼 대상이 미리 보면 안 되는 트랜잭션에 쓴다. 2026년의 한 연구(preprint)는 USDC 와 USDT 발행사가 2024년 말부터 동결을 비공개로 보내기 시작한 흔적을 찾았다.", en: "A route that sends a transaction straight to block builders instead of the public queue (the mempool). On Ethereum, private RPCs such as Flashbots Protect do this. It is for transactions the target must not see in advance, like a freeze. A 2026 study (a preprint) found signs that the USDC and USDT issuers began sending freezes privately from late 2024." },
    runs: { ko: "설계", en: "design" },
  },
  {
    id: "dvp", col: 2, row: 13, status: "plan",
    title: { ko: "DvP 결제 컨트랙트", en: "DvP settlement contract" },
    sub: { ko: "증권 ↔ jKRW 를 한 번에", en: "security ↔ jKRW in one go" },
    role: { ko: "체결된 거래의 두 다리(증권 토큰과 대금 jKRW)를 한 트랜잭션에서 옮기는 컨트랙트. 둘 중 하나라도 실패하면 둘 다 되돌려져서, 한쪽만 넘어가는 결제 위험이 없다. 증권 토큰을 옮기기 전에 받는 주소에 자격 증명 표시가 있는지 본다. 한국은행의 Project Hangang 은 같은 원리를 국채와 기관용 CBDC 로 2027년에 시험할 계획이다.", en: "A contract that moves both legs of a matched trade (the security token and the jKRW payment) in one transaction. If either leg fails both revert, so one side can never be delivered without the other. Before moving the security token it checks that the receiving address carries a credential mark. The Bank of Korea's Project Hangang plans to test the same idea with government bonds and wholesale CBDC in 2027." },
    runs: { ko: "설계", en: "design" },
  },
  {
    id: "aml", col: 0, row: 11, status: "partial",
    title: { ko: "AML 심사", en: "AML screening" },
    sub: { ko: "허용 · 검토 · 거절", en: "allow · review · deny" },
    role: { ko: "서명된 송금 요청을 먼저 받아 규칙으로 판정하는 곳. 가상의 제재 목록에 있거나 동결된 주소면 거절한다. 1,000만 원 이상이거나, 생긴 지 하루가 안 된 주소가 10분에 다섯 번 넘게 보내면 사람이 검토한다. 나머지는 허용한다. 허용된 요청만 릴레이어로 넘어간다.", en: "It takes a signed transfer request first and judges it by rules. An address on the imaginary sanctions list, or a frozen one, is denied. A transfer of ₩10,000,000 or more, or more than five in ten minutes from an address less than a day old, goes to a person for review. Everything else is allowed, and only allowed requests reach the relayer." },
    runs: { ko: "Rabbit 안의 라우트 — 규칙과 목록 모두 지어낸 것", en: "a route inside Rabbit — the rules and the list are made up" },
  },
  {
    id: "relayer", col: 0, row: 12, status: "partial",
    title: { ko: "송금 릴레이어", en: "Transfer relayer" },
    sub: { ko: "EIP-3009 · 가스 대납", en: "EIP-3009 · pays the gas" },
    role: { ko: "사용자가 서명한 송금(EIP-3009)을 대신 체인에 올리고 가스를 낸다. 보내기 전에 서명한 사람, 금액, 받는 주소, 유효 시간이 서명과 같은지 확인하고, 이미 쓴 서명이면 거절한다. 사용자는 ETH 없이 jKRW 만으로 보낼 수 있다.", en: "It puts a transfer the user signed (EIP-3009) on chain and pays the gas. Before sending, it checks that the signer, amount, recipient and time window match the signature, and refuses a signature that was already used. The user can send jKRW without holding any ETH." },
    runs: { ko: "Rabbit 안의 모듈 · 가스는 시험 계정", en: "a module inside Rabbit · gas from a test account" },
  },
  {
    id: "auditlog", col: 0, row: 13, status: "partial",
    title: { ko: "감사 기록", en: "Audit log" },
    sub: { ko: "해시로 이어진 장부", en: "a hash-linked record" },
    role: { ko: "은행, 오라클, 발행사, 심사, 릴레이어가 한 일을 한 줄씩 적는 장부. 줄마다 앞줄의 해시를 품고 있어서, 한 줄을 고치면 그 줄부터 검사가 어긋난다. 발행하거나 동결할 때마다 마지막 해시를 체인에 남겨, 장부를 통째로 다시 쓰는 일도 드러나게 한다.", en: "A record with one line for each thing the bank, oracle, issuer, screening and relayer do. Each line carries the hash of the line before it, so changing one line breaks the check from that line on. On every mint and freeze the latest hash goes on chain, so rewriting the whole record would show too." },
    runs: { ko: "Postgres 표 하나 + 로컬 포크의 앵커 컨트랙트", en: "one Postgres table + an anchor contract on the local fork" },
  },
  // 사람 증명 (jay, 2026-12-15: DSRV 가 DEP 프로토콜의 제네시스 밸리데이터로 합류한다는 기사를 붙이고 "add this to ecosystem"). 둘 다 바깥의
  // 것이고 Jayverse 와 이어진 곳은 아직 없어서 점선 칸이다. Human Proof 탭이 지나간다. 사실의 출처는 jayverse-scenarios.ts 의 그 탭 주석에.
  {
    id: "dsrv", col: 1, row: 12, status: "plan", url: "https://dsrv.com/",
    title: { ko: "DSRV", en: "DSRV" },
    sub: { ko: "밸리데이터 · 노드 운영", en: "validator · node operator" },
    role: { ko: "한국의 블록체인 인프라 회사. 70개가 넘는 네트워크에서 밸리데이터와 노드를 돌리고, Ethereum 스테이킹 프로토콜 Lido 의 노드 운영자이기도 하다. 2026-12-15 에 DEP Protocol 의 제네시스 밸리데이터로 합류한다고 발표했다. 최대 24곳이 맡는 자리로, 거래를 검증하고 블록을 만든다. Pacific Meta(일본), Ekotek(베트남), Anseta(BCW Group), FP Validated(Four Pillars, 한국)가 먼저 들어와 있다. 2026년 7월에는 일본 SBI VC Trade 와 스테이킹 인프라 계약도 맺었다.", en: "A Korean blockchain infrastructure company. It runs validators and nodes on more than 70 networks and is a node operator for Lido, the Ethereum staking protocol. On 2026-12-15 it announced that it is joining DEP Protocol as a genesis validator, one of up to 24 that verify transactions and produce blocks. Pacific Meta (Japan), Ekotek (Vietnam), Anseta (BCW Group) and FP Validated (Four Pillars, Korea) were already in. In July 2026 it also signed a staking infrastructure deal with Japan's SBI VC Trade." },
    runs: { ko: "바깥 회사", en: "an outside company" },
    note: { ko: "Jayverse 와 직접 이어진 곳은 없다. DEP 체인을 함께 지키는 쪽으로 그렸다.", en: "It has no direct link to Jayverse; it is drawn as one of the operators that keep the DEP chain running." },
  },
  {
    id: "dep", col: 2, row: 14, status: "plan", url: "https://dep-protocol.com/",
    title: { ko: "DEP Protocol", en: "DEP Protocol" },
    sub: { ko: "사람 증명 · Avalanche L1", en: "proof of human · Avalanche L1" },
    role: { ko: "온라인 활동 뒤에 AI 봇이 아니라 사람이 있었는지를 가려 그 판정을 기록하는 Avalanche 기반 레이어 1 체인. 일본 Digital Entertainment Asset(DEA)이 만들었고 2026년 7월에 메인넷이 돌기 시작했다. 이름이나 얼굴, 지문을 받지 않고 스마트폰을 쓰는 습관으로 사람일 가능성을 매긴다. 사용 기록은 휴대폰 안에 남고, 누구인지 알 수 없는 판정 결과만 밖으로 나가 체인에 남는다. KYC 칸이 \"누구인가\"를 확인한다면 이 칸은 \"사람이기는 한가\"만 본다.", en: "An Avalanche-based layer 1 chain that judges whether a person, not an AI bot, was behind an online action, and records that judgment. Japan's Digital Entertainment Asset (DEA) built it, and its mainnet started running in July 2026. It asks for no name, face or fingerprint; it scores how likely the user is human from the way they use their smartphone. The usage record stays on the phone, and only a result that does not identify anyone leaves it and goes on chain. The KYC box asks who someone is; this one asks only whether there is a person at all." },
    runs: { ko: "바깥 체인 — 자체 밸리데이터와 가스 토큰", en: "an outside chain with its own validators and gas token" },
    parts: [
      { ko: "쓰임 — 광고의 가짜 클릭 거르기, AI 학습 데이터가 사람에게서 왔는지 확인", en: "uses — filtering fake ad clicks, checking that AI training data came from people" },
      { ko: "한계 — 가능성의 점수라서, 신원도 확실한 증명도 아니다", en: "limit — it is a likelihood score, not an identity and not certainty" },
    ],
    note: { ko: "네트워크는 돌고 있지만 Jayverse 와는 이어져 있지 않다. 판정 방식은 회사 발표로만 확인했고, 정확도 수치는 찾지 못했다.", en: "The network is running, but Jayverse is not connected to it. How it judges is known only from the company's own announcement, and no accuracy figure was found." },
  },
  // Chainlink CRE (jay, 2026-12-21). 바깥 서비스이고 Jayverse 에서 도는 워크플로는 아직 없어서 점선 칸이다. CRE 탭이 지나간다.
  {
    id: "cre", col: 1, row: 14, status: "plan", url: "/live/docs/cre",
    title: { ko: "Chainlink CRE", en: "Chainlink CRE" },
    sub: { ko: "여러 노드가 도는 코드", en: "code run by many nodes" },
    role: { ko: "내가 쓴 코드를 Chainlink 노드 여러 대에서 돌려 주는 서비스. 정해진 시각이나 체인의 이벤트에 시작하고, API 에서 값을 가져오고, 노드들이 합의한 결과를 서명해 체인에 적는다. 2026년에 지원이 끝난 Chainlink Functions 와 Automation 을 대신한다.", en: "A service that runs your code on many Chainlink nodes. It starts on a schedule or on a chain event, fetches from APIs, and writes a result the nodes agreed on and signed. It replaces Chainlink Functions and Automation, both deprecated in 2026." },
    runs: { ko: "바깥 서비스 — Chainlink 의 노드들", en: "an outside service, on Chainlink's nodes" },
    note: { ko: "설계만 있다. Jayverse 에서 도는 워크플로는 아직 없다.", en: "Design only. No workflow runs in Jayverse yet." },
  },
  // JBacked (jay, 2026-12-22, alice docs/tasks/plan-rabbit-jbacked.md). 발행사 묶음 아래의 빈 칸(첫 줄 맨 아래)에 둔다. JBacked 탭이 지나간다.
  {
    id: "jbacked", col: 0, row: 14, status: "partial", url: "/live/jbacked",
    repo: { name: "jayverse-token · rabbit", open: false },
    title: { ko: "JBacked", en: "JBacked" },
    sub: { ko: "주식 토큰 발행사 · 로컬 데모", en: "Stock-token issuer · local demo" },
    role: { ko: "주식을 토큰으로 바꿔 주는 가상의 발행사. 승인된 고객에게서 jUSD를 받아 증권사를 시켜 JYSE에서 JAYX를 사고, 수탁 기관인 JCustody가 알린 주식 한 주마다 jJAYX 하나를 발행한다. 알린 주식보다 많이 발행하는 것은 토큰이 스스로 거절한다. 실제 발행사는 이 약속을 회사, 수탁 기관, 법에 맡긴다. 배당과 분할은 배수로 모든 잔고를 한꺼번에 바꾼다. 발행사가 망하면 담보 관리인이 주식을 팔아 토큰 하나에 똑같은 금액을 나눠 준다.", en: "A make-believe issuer of tokenized stocks. It takes jUSD from approved clients, has a broker buy JAYX on JYSE, and issues one jJAYX for each share that JCustody, the custodian, reports. The token itself refuses to mint more than the reported shares; real issuers leave that promise to the company, the custodian and the law. Dividends and splits change every balance at once through a multiplier. If the issuer fails, a Security Agent sells the shares and pays every holder the same amount per token." },
    runs: { ko: "로컬 Sepolia 포크의 컨트랙트 · 증권사는 Rabbit 안의 함수", en: "contracts on a local Sepolia fork · the broker is a function inside Rabbit" },
    parts: [
      { ko: "발행 · 되사기 — 승인된 지갑만 창구에서", en: "issue · redeem — only approved wallets, at the desk" },
      { ko: "주식 수 피드 — 수탁 기관의 보고, 한 시간 안의 것만", en: "share feed — the custodian's report, no more than an hour old" },
      { ko: "배수 — 배당과 분할이 모든 잔고에 닿는다", en: "multiplier — dividends and splits reach every balance" },
      { ko: "부도 — 담보 관리인이 팔고 똑같이 나눈다", en: "default — the Security Agent sells and pays everyone alike" },
    ],
    note: { ko: "로컬에서만 돌고, 회사도 주식도 가격도 지어낸 것이다. 코드는 수탁 기관의 보고를 믿을 뿐 진짜 금고를 볼 수 없다.", en: "It runs only locally, and the company, the shares and the prices are made up. The code trusts the custodian's report; it can't see a real vault." },
  },
  // 감시 프로그램 (jay, 2026-12-22, alice docs/tasks/plan-rabbit-on-call-agent.md 시나리오 8). On-call 탭이 지나간다. 설계만 있다.
  {
    id: "observer", col: 1, row: 15, status: "plan",
    title: { ko: "감시 프로그램", en: "Observer" },
    sub: { ko: "오류 알림 · 계획", en: "error alerts · planned" },
    role: { ko: "서비스의 로그에서 오류를 세는 작은 프로그램. AI가 아니다. 오류가 갑자기 늘면 담당자에게 알림 하나를 보낸다. 고치거나 배포할 권한은 없다.", en: "A small program, not an AI, that counts errors in a service's logs. When they jump, it sends the person in charge one alert. It can't fix or deploy anything." },
    runs: { ko: "아직 없음", en: "nowhere yet" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  // 장외거래(OTC) 세 칸 (jay, 2026-12-22: "add this scenarios to Orange group"). 맨 아래 빈 줄에 나란히 둔다. OTC 탭이 지나간다.
  // 우리 서비스가 아니라 기사에 나온 바깥 회사들이라 상태는 계획(설계)이다. alice docs/tasks/plan-rabbit-otc-desk.md 1절.
  {
    id: "institution", col: 0, row: 16, status: "plan",
    title: { ko: "기관 투자자", en: "Institution" },
    sub: { ko: "큰 주문 · 장외에서", en: "big orders · off-exchange" },
    role: { ko: "한 번에 크게 사고파는 회사나 기금. 큰 주문을 거래소에 넣으면 자기 주문이 가격을 밀기 때문에, 거래소 밖에서 상대방과 직접 거래한다. 법이 기업의 가상자산 투자를 열면 이런 고객이 늘어난다.", en: "A company or fund that buys and sells in size. A big order on an exchange pushes its own price, so it trades off-exchange, directly with one counterparty. Once the law lets companies invest in crypto, there will be more of them." },
    runs: { ko: "바깥 — 기사 속 고객", en: "outside: the clients in the news" },
    note: { ko: "설계만 있다. 기사(2026-12)에 나온 흐름을 보여 준다.", en: "Design only. It shows the flows in the news (2026-12)." },
  },
  {
    id: "otc", col: 1, row: 16, status: "plan",
    title: { ko: "장외 중개", en: "OTC broker" },
    sub: { ko: "KDAC · 넥스트블록", en: "KDAC · NextBlock" },
    role: { ko: "사고팔 양쪽을 이어 주지만 거래 상대는 되지 않는 곳. 수탁사 KDAC는 자기 수탁 고객끼리를 이어 주고(2026-12 승인), 넥스트블록은 기관의 견적 요청을 해외 딜러들에게 보내 가격을 받아 온다(아직 출시 전).", en: "Connects the two sides of a trade but never takes a side. The custodian KDAC matches its own custody clients (approved 2026-12); NextBlock sends an institution's request for a quote to global dealers and brings back their prices (not live yet)." },
    runs: { ko: "바깥 — 한국 회사들", en: "outside: Korean firms" },
    parts: [
      { ko: "KDAC — 장외거래 데스크와 중개 게시판, 수탁 고객끼리만", en: "KDAC: an OTC desk and a brokerage board, custody clients only" },
      { ko: "넥스트블록 — 견적 요청(RFQ) 라우팅", en: "NextBlock: request-for-quote routing" },
    ],
    note: { ko: "설계만 있다. Jayverse의 OTC Desk 계획은 이 자리에 우리 브로커를 둔다.", en: "Design only. The Jayverse's OTC Desk plan puts our own broker in this place." },
  },
  {
    id: "dealer", col: 2, row: 16, status: "plan",
    title: { ko: "장외 딜러", en: "OTC dealer" },
    sub: { ko: "자기 돈으로 거래", en: "trades with its own money" },
    role: { ko: "자기가 가진 코인과 돈으로 가격을 내고 직접 거래 상대가 되는 곳. 해외에서는 윈터뮤트와 B2C2 같은 마켓메이커가 이 일을 한다. 한국에서는 법안이 통과되면 매매업 인가를 받은 회사가 할 수 있다.", en: "Quotes from the coins and money it owns and becomes the counterparty itself. Abroad, market makers such as Wintermute and B2C2 do this. In Korea, a firm with the draft law's dealing licence could, once the law passes." },
    runs: { ko: "바깥 — 해외 마켓메이커, 나중에는 한국 딜러", en: "outside: global market makers, later Korean dealers" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  // 에이전트를 데려온다 (jay, 2026-12-22: "이거 오렌지 그룹에 추가", alice docs/tasks/plan-rabbit-verex-connector.md). Connector 탭이 지나가는 칸 셋.
  {
    id: "aiapp", col: 0, row: 15, status: "plan",
    title: { ko: "AI 앱", en: "AI app" },
    sub: { ko: "Claude · ChatGPT 등", en: "Claude, ChatGPT and others" },
    role: { ko: "사람이 이미 쓰는 AI 앱. 연결된 서비스의 도구를 써서 시장을 읽고 주문을 준비한다. 어떤 도구를 쓸 수 있는지는 연결된 쪽이 정한다.", en: "The AI app a person already uses. It reads markets and prepares orders with the tools of a connected service, and that service decides which tools exist." },
    runs: { ko: "사용자의 컴퓨터나 휴대폰", en: "the user's computer or phone" },
    note: { ko: "Verex와는 아직 이어지지 않았다.", en: "Not connected to Verex yet." },
  },
  {
    id: "connector", col: 2, row: 15, status: "plan",
    title: { ko: "Verex Connector", en: "Verex Connector" },
    sub: { ko: "MCP 서버 · 계획", en: "MCP server · planned" },
    role: { ko: "AI 앱과 Verex 사이의 작은 프로그램. 제안 모드에서는 키가 없어서 주문을 준비만 한다. 거래 모드에서는 에이전트의 키로 서명하고, AI는 그 키를 보지 못한다.", en: "A small program between an AI app and Verex. In propose mode it holds no key and only prepares orders. In trade mode it signs with the agent's key, which the AI never sees." },
    runs: { ko: "사용자의 컴퓨터 (설계)", en: "the user's computer (design)" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  {
    id: "robinhood", col: 1, row: 17, status: "plan", url: "https://robinhood.com/newsroom/robinhood-muse-chatgpt-grokbot/",
    title: { ko: "로빈후드", en: "Robinhood" },
    sub: { ko: "비교용 · 연결 안 됨", en: "for comparison · not connected" },
    role: { ko: "미국 증권사. 바깥 AI 앱이 에이전트 전용 계좌에서 거래하게 해 준다(2026-05 시작, 12-17에 Muse · ChatGPT · Grok Bot 추가). Jayverse와는 이어져 있지 않고, 비교하려고 그렸다.", en: "A US broker that lets outside AI apps trade in an account made for the agent (since May 2026; Muse, ChatGPT and Grok Bot added on December 17). Jayverse isn't connected to it; it is here for comparison." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
  },
  // 해외로 가는 원화 (jay, 2026-12-22, alice docs/tasks/plan-rabbit-won-abroad.md). Won Abroad 탭이 지나가는 칸 넷.
  {
    id: "kakao", col: 0, row: 17, status: "plan", url: "https://www.theblock.co/news/business/2026-12-21-kakao-pay-coinbase-won-stablecoin-456255",
    title: { ko: "카카오", en: "Kakao" },
    sub: { ko: "비교용 · 연결 안 됨", en: "for comparison · not connected" },
    role: { ko: "카카오, 카카오뱅크, 카카오페이가 넷마블과 함께 원화 스테이블코인을 발행하고 유통하는 생태계를 만들 계획이라고 보도됐다. 카카오페이는 2026-12-21에 코인베이스와 협약을 발표했다. 아직 검토 단계다.", en: "Kakao, KakaoBank and Kakao Pay are reported to plan, with Netmarble, an ecosystem to issue and distribute a won stablecoin. Kakao Pay announced a partnership with Coinbase on December 21, 2026. It is still being explored." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "coinbase", col: 2, row: 17, status: "plan", url: "https://www.base.org/payments",
    title: { ko: "코인베이스 · Base", en: "Coinbase · Base" },
    sub: { ko: "비교용 · 연결 안 됨", en: "for comparison · not connected" },
    role: { ko: "미국 거래소와 그 체인 Base. 달러 코인 USDC가 많이 쓰이는 곳이다. 2026-12-22에 거래소의 거래 쌍을 확인했을 때 원화는 없었다.", en: "A US exchange and its chain, Base, where the dollar coin USDC is widely used. When its trading pairs were checked on December 22, 2026, none was in won." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "fxdealer", col: 1, row: 18, status: "plan",
    title: { ko: "환전상", en: "Exchange dealer" },
    sub: { ko: "원화를 받고 달러를 낸다", en: "takes won, gives dollars" },
    role: { ko: "원화 코인을 받고 달러 코인을 내주는 곳. 정해진 시간 동안 지킬 가격에 서명한다. 외환시장이 닫혀 있으면 달러를 채울 수 없어서 값을 더 받는다.", en: "Takes won coins and hands over dollar coins. It signs a price it will keep for a short time. While the currency market is closed it can't refill its dollars, so it charges more." },
    runs: { ko: "아직 없음", en: "nowhere yet" },
    note: { ko: "설계만 있다. 환율과 수수료는 지어낸 숫자다.", en: "Design only. The rate and the margins are made up." },
  },
  {
    id: "shopabroad", col: 2, row: 18, status: "plan",
    title: { ko: "해외 가게", en: "Shop abroad" },
    sub: { ko: "달러로 받는다", en: "gets paid in dollars" },
    role: { ko: "서울의 손님에게 물건을 파는 해외 가게. 원화가 아니라 달러 코인을 받고 싶어 한다.", en: "A shop overseas that sells to a buyer in Seoul. It wants dollar coins, not won." },
    runs: { ko: "아직 없음", en: "nowhere yet" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  // 보여 주지 않고 증명하기 (jay, 2026-12-22: "Add a scenarios to new Yellow group after Orange group with specific entities that could be
  // real entity in Korea or US", alice docs/tasks/plan-rabbit-prove-without-showing.md). 노란 Proof 탭이 지나가는 칸 셋.
  // 17줄 왼쪽 · 오른쪽 칸은 Won Abroad 탭의 카카오 · 코인베이스 칸이다. 그래서 거래소와 증명 확인은 19줄에 있다.
  {
    id: "cex", col: 0, row: 19, status: "plan",
    title: { ko: "가상자산거래소", en: "Crypto exchange" },
    sub: { ko: "업비트 · 코인베이스 · 크라켄 (예)", en: "Upbit · Coinbase · Kraken (examples)" },
    role: { ko: "고객의 코인을 맡고, 고객이 누구인지 아는 인가받은 거래소. Proof 탭에서는 고객의 지갑에 \"우리 고객의 것\"이라고 서명해 주고, 고객에게 빚진 것보다 많이 갖고 있다는 걸 보인다. 코인베이스(지갑 인증)와 크라켄(준비금 증명)은 지금 실제로 하는 일을, 업비트는 설계를 보여 준다.", en: "A licensed exchange that holds customers' coins and knows who they are. In the Proof tab it signs that a wallet is a customer's, and shows that it holds more than it owes them. Coinbase (wallet verification) and Kraken (proof of reserves) show what they really do today; Upbit shows a design." },
    runs: { ko: "바깥 서비스 — Jayverse와 이어져 있지 않다", en: "outside services, not connected to Jayverse" },
    note: { ko: "이름은 그 역할을 하는 곳의 예다.", en: "The names are examples of who plays the role." },
  },
  {
    id: "zkcheck", col: 2, row: 19, status: "plan",
    title: { ko: "증명 확인", en: "Proof check" },
    sub: { ko: "서명 또는 영지식 증명 · 계획", en: "signature or ZK proof · planned" },
    role: { ko: "증명이 맞을 때만 결제나 주장을 받아들이는 컨트랙트. 서명 방식은 명단에 있는 곳의 서명을 그대로 확인하고, 영지식 방식은 그런 서명이 있다는 것만 확인하고 누가 서명했는지와 금액은 감춘다. 어느 쪽이든 서명된 말이 규칙에 맞는지만 확인하고, 그 말이 사실인지는 확인하지 못한다.", en: "A contract that accepts a payment or a claim only with a valid proof. The signed way checks a listed signer's signature as it is; the zero-knowledge way checks only that such a signature exists, and hides who signed and the amounts. Either way it checks that a signed statement meets a rule, not that the statement is true." },
    runs: { ko: "설계 — 증명 도구로는 Noir를 생각하고 있다", en: "design; the proof tool would be Noir" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  {
    id: "auditor", col: 0, row: 18, status: "plan",
    title: { ko: "회계법인", en: "Accounting firm" },
    sub: { ko: "원본을 보는 바깥 검사", en: "an outside check of the originals" },
    role: { ko: "증명이 하지 못하는 일, 곧 서명된 숫자가 사실인지를 원본으로 확인하는 곳. 은행 원장이나 거래소의 보유량을 직접 본다. 미국 GENIUS 법은 스테이블코인 발행사의 준비금 보고를 매달 등록된 회계법인이 검사하게 한다.", en: "Does what a proof can't: checks against the originals that a signed number is true, looking at the bank's own records or an exchange's holdings. The US GENIUS Act has a registered accounting firm examine a stablecoin issuer's reserve report every month." },
    runs: { ko: "바깥 기관", en: "an outside firm" },
  },
  // 보안 점검 (jay, 2026-12-22: "as one box like security"). 노란 Security 탭의 점검이 모두 이 칸에서 나간다.
  {
    id: "security", col: 1, row: 19, status: "plan",
    title: { ko: "보안 점검", en: "Security check" },
    sub: { ko: "사건 하나에 점검 하나", en: "one check per incident" },
    role: { ko: "다른 곳에서 난 사고를 읽고, 같은 일이 여기서 나지 않게 점검 하나씩으로 바꾼 것. 모르는 코드, 늦은 알림, 뺏긴 계정, 잊힌 서버, 그리고 서명, 발행, 반올림, 훅, 전달자, 영지식 회로를 본다.", en: "Reads incidents that happened elsewhere and turns each into one check, so the same thing doesn't happen here. It covers strangers' code, late alerts, stolen accounts and forgotten servers, then signatures, minting, rounding, hooks, relayers and zero-knowledge circuits." },
    runs: { ko: "설계 — 한 달에 한 번 하는 점검", en: "design; a check to run once a month" },
    note: { ko: "설계만 있다.", en: "Design only." },
  },
  // 도쿄의 터치 결제 (jay, 2026-12-23: Mastercard 일본의 Apple Pay 캠페인 글을 붙이고 "add an imaginary scenario for this with all the
  // participant showing in the Green group"). 초록 Tokyo Tap 탭이 지나가는 칸 일곱 — 모두 바깥 서비스이고 Jayverse와 이어져 있지 않다.
  // 사실의 출처: Mastercard 일본 보도자료(2026-11), 도쿄메트로 Tap to Ride 페이지, Apple의 Apple Pay 보안 개요(2026-12-23 확인).
  {
    id: "campaign", col: 0, row: 20, status: "plan", url: "https://www.mastercard.com/jp/ja/news-and-trends/press-japan/2026/november/mastercard-apple-pay-contactless-campaign.html",
    title: { ko: "캠페인 · JUN OSON", en: "Campaign · JUN OSON" },
    sub: { ko: "비교용 · 연결 안 됨", en: "for comparison · not connected" },
    role: { ko: "Mastercard가 일본에서 2026-11-26부터 2027-01-03까지 여는 캠페인. 일러스트레이터 JUN OSON이 그린 도쿄의 하루를 내세운다. Apple Pay에 넣은 Mastercard로 500엔 이상을 네 번 내고 Mastercard의 공식 X 계정으로 응모하면 그의 배경화면을 받고, 추첨으로 300명이 Apple Gift Card 3만 엔어치를 받는다.", en: "Mastercard's campaign in Japan from November 26, 2026 to January 3, 2027, built on everyday Tokyo as drawn by the illustrator JUN OSON. Pay four times, 500 yen or more each, with a Mastercard on Apple Pay, enter through Mastercard's official X account, and get his wallpaper; 300 people are drawn for a 30,000-yen Apple Gift Card." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "applepay", col: 1, row: 20, status: "plan", url: "https://support.apple.com/HT203027",
    title: { ko: "iPhone · Apple Pay", en: "iPhone · Apple Pay" },
    sub: { ko: "기기 번호를 보안 칩에 둔다", en: "keeps a device number in a security chip" },
    role: { ko: "카드를 넣으면 진짜 카드 번호 대신 이 기기에서만 쓰는 번호(Device Account Number)를 받아 보안 칩(Secure Element)에 둔다. 이 번호는 Apple의 서버에도 iCloud 백업에도 남지 않는다. 낼 때는 Face ID나 암호로 본인을 확인하고, 결제마다 한 번만 쓰는 코드를 붙인다.", en: "When a card is added, it gets a number for this device only (the Device Account Number) instead of the real card number, and keeps it in a security chip, the Secure Element. The number isn't on Apple's servers or in iCloud backups. To pay, the person confirms with Face ID or the passcode, and each payment carries a code that works once." },
    runs: { ko: "바깥 서비스 — 사람의 휴대폰", en: "an outside service, on the person's phone" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "mastercard", col: 2, row: 20, status: "plan",
    title: { ko: "Mastercard", en: "Mastercard" },
    sub: { ko: "카드 네트워크 · 토큰 서비스", en: "card network · token service" },
    role: { ko: "가게 쪽 결제사와 카드사 사이에서 결제를 나르는 카드 네트워크. 기기 번호를 만들어 주는 토큰 서비스도 맡아서, 결제가 들어오면 기기 번호를 진짜 카드 번호로 바꿔 카드사에 넘긴다.", en: "The card network that carries payments between the shop's acquirer and the card issuer. It also runs the token service that makes device numbers, and when a payment comes in it swaps the device number back to the real card number for the issuer." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "railway", col: 0, row: 21, status: "plan", url: "https://www.tokyometro.jp/en/ticket/tap-to-ride/index.html",
    title: { ko: "철도 개찰구", en: "Railway gate" },
    sub: { ko: "도쿄메트로 등 11개 회사 · Tap to Ride", en: "Tokyo Metro and ten others · Tap to Ride" },
    role: { ko: "도쿄메트로의 Tap to Ride는 터치 결제 표시가 있는 카드나, 카드를 넣은 휴대폰으로 개찰구를 지나게 한다. Mastercard는 카드로도 휴대폰으로도 된다. 간토의 11개 철도 회사가 함께 써서 갈아탈 때 표를 다시 사지 않는다. JR 동일본은 들어 있지 않다. 들어갈 때와 나올 때는 같은 카드나 같은 기기를 써야 하고, 같은 카드 번호를 넣은 휴대폰도 다른 것으로 친다.", en: "Tokyo Metro's Tap to Ride lets people through the gate with a card that has the contactless mark, or with a phone that holds a card; Mastercard works on both. Eleven railways around Tokyo share it, so a transfer needs no new ticket. JR East isn't one of them. Entry and exit must use the same card or device, and a phone holding the same card number counts as a different one." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "merchant", col: 1, row: 21, status: "plan",
    title: { ko: "가게", en: "Shop" },
    sub: { ko: "도쿄의 편의점 · 서울의 카페", en: "a Tokyo convenience store · a café in Seoul" },
    role: { ko: "카드 단말기를 둔 가게. Tokyo Tap 탭에서는 도쿄의 편의점과, 여행지 서울의 카페다. 단말기는 기기 번호와 한 번 쓰는 코드만 받고, 진짜 카드 번호는 보지 못한다.", en: "A shop with a card reader: in the Tokyo Tap tab, a convenience store in Tokyo and a café on a trip to Seoul. The reader gets only the device number and the one-time code, never the real card number." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "지어낸 가게다.", en: "A made-up shop." },
  },
  {
    id: "cardissuer", col: 2, row: 21, status: "plan",
    title: { ko: "카드사", en: "Card issuer" },
    sub: { ko: "일본의 카드 회사나 은행", en: "a card company or bank in Japan" },
    role: { ko: "카드를 내준 곳. 휴대폰에 카드를 넣어도 되는지 정하고, 결제를 승인하고, 한 달 치를 청구한다. 해외에서 쓴 돈은 엔으로 바꿔 청구한다.", en: "The company that gave out the card. It decides whether the card may go on a phone, approves each payment and bills the month. Money spent abroad is billed in yen." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "acquirer", col: 1, row: 22, status: "plan",
    title: { ko: "가맹점 결제사", en: "Acquirer" },
    sub: { ko: "가게와 철도의 카드 결제를 받는다", en: "takes card payments for shops and railways" },
    role: { ko: "가게나 철도 회사와 계약하고, 단말기의 결제를 받아 카드 네트워크로 보내는 곳. 며칠 뒤 수수료를 뺀 돈을 가게에 넣어 준다. 서울의 카페에는 그 나라의 결제사가 따로 있다.", en: "Signs up shops and railways, takes the payments from their readers and sends them to the card network. A few days later it pays the shop, less fees. A café in Seoul has its own acquirer there." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  // 피클의 미니앱 생태계 (jay, 2026-12-23: 피클 글을 붙이고 "이거는 blue group에 추가하는데, 스토어에 올리는게 무슨 말인지 모르겠으니까.
  // 그런것까지 고려해서 시나리오 짜줘"). 파란 Pickle 탭이 지나가는 칸 셋 — 바깥 서비스이고 Jayverse와 이어져 있지 않다.
  // 사실의 출처(2026-12-23 확인): 이데일리 2026-12-03, 뉴시스 · 경향신문 2026-12-21, 아주경제(AJU Press) 2026-12-07, 헤럴드경제 2026-10-22.
  {
    id: "pickle", col: 0, row: 23, status: "plan", url: "https://biz.heraldcorp.com/article/10911808",
    title: { ko: "피클", en: "Pickle" },
    sub: { ko: "AI 에이전트 앱 · 연결 안 됨", en: "AI agent app · not connected" },
    role: { ko: "실리콘밸리에서 한국인 창업자들이 만든 AI 에이전트 앱. 2026년 10월 한국에서 시작했다. 사용자가 연결한 계정으로 자기 클라우드 브라우저에서 기차표 예매, 장보기, 고객센터 전화 같은 일을 대신하고, 결제와 예약은 사용자의 마지막 승인을 받는다. 한국에서는 하루 한도 안에서 무료다. 12월 14~20일의 주간 사용자는 268만 명이었다(와이즈앱·리테일).", en: "An AI agent app made by Korean founders in Silicon Valley, started in Korea in October 2026. In its own cloud browser, on accounts the user links, it books trains, orders groceries and calls customer-service lines; payments and bookings wait for the user's final approval. In Korea it is free up to a daily limit. It had 2.68 million weekly users for December 14 to 20 (WiseApp Retail)." },
    runs: { ko: "바깥 서비스", en: "an outside service" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  {
    id: "miniapp", col: 1, row: 23, status: "plan", url: "https://www.newsis.com/view/NISX20261221_0003917298",
    title: { ko: "피클 미니앱 · 스토어", en: "Pickle mini apps · store" },
    sub: { ko: "말로 만드는 작은 웹페이지 · 스토어는 준비 중", en: "small web pages made by talking · store not open yet" },
    role: { ko: "피클과 대화해서 만드는 작은 웹페이지. 코딩 없이 가계부, 단어장, 여행 일정 같은 것을 만들고, 피클 앱 안에서 바로 쓰고, 링크로 가족과 나눈다. 2026-12-02에 나왔고 첫날 10만 개, 2주쯤에 60만 개가 만들어졌다(뉴시스). 12-19에 바뀐 약관에는 스토어 규칙이 들어갔다. 피클이 직접 심사해서 올리고, 다른 사용자가 찾아 써 보고 내려받고 별점과 댓글을 단다. 스토어가 언제 열릴지, 만든 사람이 돈을 어떻게 받는지는 아직 밝히지 않았다.", en: "Small web pages made by talking to Pickle. With no code, people make a household ledger, a word list or a trip plan, use it inside the Pickle app, and share it with family by link. It launched on December 2, 2026: 100,000 were made on the first day and about 600,000 in two weeks (Newsis). The terms revised on December 19 add store rules: Pickle reviews each app itself before listing it, and other users search, try, download, rate and comment. Pickle hasn't said when the store opens or how makers would be paid." },
    runs: { ko: "바깥 서비스 — 피클 앱 안", en: "an outside service, inside the Pickle app" },
    note: { ko: "스토어는 약관에만 있고 아직 열리지 않았다.", en: "The store is in the terms only and isn't open yet." },
  },
  {
    id: "platforms", col: 2, row: 23, status: "plan", url: "https://www.ajupress.com/view/20261207140624630",
    title: { ko: "큰 플랫폼들", en: "Big platforms" },
    sub: { ko: "네이버 · 쿠팡 · 코레일", en: "Naver · Coupang · Korail" },
    role: { ko: "피클이 사용자 대신 들어가던 곳들. 네이버는 12-02 밤부터 피클의 로그인 연동을 막았고(보안, 서비스 안정, 이용자 보호), 쿠팡은 12-04부터 바깥 AI 에이전트에 서면 승인을 요구한다(개인정보 보호). 코레일은 11월에 다른 승객과의 형평을 들어 막았다. 통신 3사는 본인 확인을 이유로 AI의 상담 전화를 받지 않는다.", en: "Places Pickle used to enter for its users. Naver blocked Pickle's login link from the night of December 2 (security, service stability and user protection), Coupang has required written approval for outside AI agents since December 4 (protecting personal data), and Korail blocked it in November, citing fairness to other passengers. The three mobile carriers decline AI calls to customer service, citing identity checks." },
    runs: { ko: "바깥 서비스", en: "outside services" },
    note: { ko: "Jayverse와는 이어져 있지 않다.", en: "Not connected to Jayverse." },
  },
  // 스토어 (2026-12-16, plan-rabbit-jayverse-store-delegation-agent ST7). 서비스 레인의 빈 맨 아래 칸에 둔다 — 다른 칸은 옮기지 않았다.
  {
    id: "store", col: 1, row: 13, status: "partial", url: "/store",
    repo: { name: "jayverse-token · rabbit", open: false },
    title: { ko: "NFT 시장", en: "Jayverse NFT Market" },
    sub: { ko: "황금 당근 · jUSD", en: "Golden Carrot · jUSD" },
    role: { ko: "수집품 NFT 인 황금 당근을 jUSD 에 파는 가게. 사람이 자기 지갑으로 살 수도 있고, 쇼핑 에이전트가 소유자의 계정으로 대신 살 수도 있다. 컨트랙트(JayverseStore, ERC-1155)가 jUSD 를 받으면서 바로 물건을 준다. 사는 쪽이 정한 값보다 비싸졌거나 품절이면 거절한다.", en: "A shop that sells the Golden Carrot, a collectible NFT, for jUSD. A person can buy with their own wallet, or the Shopping Agent can buy from the owner's account. The contract (JayverseStore, ERC-1155) takes the jUSD and hands over the item in one step, and refuses if the price went above the buyer's limit or the stock is gone." },
    runs: { ko: "로컬 Sepolia 포크의 컨트랙트 · 페이지는 Rabbit 안의 /store", en: "a contract on a local Sepolia fork · the page is /store inside Rabbit" },
    note: { ko: "로컬 체인에만 있어서 아직 방문자는 살 수 없다. 데브넷이나 Sepolia 에 올리는 일은 다음이다.", en: "It exists only on a local chain, so visitors can't buy yet. Putting it on the devnet or Sepolia comes later." },
  },
  // 빨간 묶음의 두 탭 (jay, 2026-12-23: 하네스 설정 캡처를 보내며 "이거 Red group에 넣어주고, 하나더 레드 그룹에 넣어줄게 있는 프로젝트 진행이야").
  // Model Mix 는 하네스와 다른 회사 모델 칸을, Project Flow 는 계획 · 기록 문서와 검사 칸을 지나간다. 공개 페이지라 문서와 검사의 안쪽(파일 이름, 경로)은 적지 않는다.
  {
    id: "plandoc", col: 0, row: 24, status: "live",
    title: { ko: "계획 · 기록 문서", en: "Plan · history docs" },
    sub: { ko: "지금 상태 · 요약 · 원본 로그", en: "current state · summaries · raw log" },
    role: { ko: "일의 상태를 대화가 아니라 문서에 두는 곳. 세 층이다. 맨 위는 짧은 지금 상태(상태, 브랜치, 다음 할 일), 가운데는 요약과 링크로 된 계획 본문, 맨 아래는 지우지 않는 원본 로그(하루 기록과 커밋)다. 새 세션은 위에서부터 필요한 만큼만 읽는다.", en: "Where the state of the work lives in documents, not in a chat. Three layers: a short current state on top (status, branch, next step), the plan body of summaries and links in the middle, and a raw log at the bottom that is never deleted (each day's history and the commits). A new session reads from the top, only as deep as it needs." },
    runs: { ko: "운영자 쪽 · 비공개 저장소", en: "operator side · private repository" },
    note: { ko: "공개 페이지라 안쪽은 그리지 않는다.", en: "This is a public page, so the inside is not drawn." },
  },
  {
    id: "harness", col: 1, row: 24, status: "plan",
    title: { ko: "에이전트 하네스", en: "Agent harness" },
    sub: { ko: "역할마다 다른 모델 · 연결 안 됨", en: "a model per role · not connected" },
    role: { ko: "코딩 에이전트를 돌리는 틀. 리드, 오케스트레이터, 빌더, 리뷰어, 운영자 같은 역할을 두고, 역할마다 모델과 노력 수준을 따로 고를 수 있다. Model Mix 탭의 첫 흐름은 오픈소스 하네스 Opencode에서 회사 셋의 모델을 섞은 한 개발자의 설정이다.", en: "A frame that runs coding agents. It has roles such as lead, orchestrator, builder, reviewer and operator, and each role can get its own model and effort level. The first flow on the Model Mix tab is one developer's setup that mixes three companies' models in the open-source harness Opencode." },
    runs: { ko: "바깥 도구", en: "an outside tool" },
    note: { ko: "Jayverse와는 아직 이어져 있지 않다.", en: "Not connected to Jayverse yet." },
  },
  {
    id: "models", col: 2, row: 24, status: "plan", url: "https://openrouter.ai/models",
    title: { ko: "다른 회사 모델", en: "Other model APIs" },
    sub: { ko: "Gemini · GPT · DeepSeek", en: "Gemini · GPT · DeepSeek" },
    role: { ko: "Claude 말고 다른 회사의 모델 API. 값 차이가 크다. OpenRouter 정가로 출력 100만 토큰에 GPT-6.3 Astra는 40달러, Gemini 4 Neon은 15달러, DeepSeek V4.1 Flash는 1달러가 안 된다(2026-12-23 확인).", en: "Model APIs from companies other than Anthropic. Prices differ a lot: per million output tokens on OpenRouter, GPT-6.3 Astra lists at $40, Gemini 4 Neon at $15, and DeepSeek V4.1 Flash under $1 (checked 2026-12-23)." },
    runs: { ko: "바깥 서비스", en: "outside services" },
    note: { ko: "Jayverse와는 아직 이어져 있지 않다.", en: "Not connected to Jayverse yet." },
  },
  {
    id: "checks", col: 1, row: 25, status: "partial",
    title: { ko: "검사", en: "Checks" },
    sub: { ko: "자동 검사 · 손 검사 목록", en: "automatic checks · manual checklist" },
    role: { ko: "머지 전에 지나는 관문. 타입 검사와 테스트는 주요 저장소에서 돈다. 핵심 기능이 살아 있는지 한 번에 보는 스크립트와, 스크립트로 못 보는 것(화면, 지갑 연결, 결제)을 순서대로 확인하는 손 검사 목록이 더해질 자리다.", en: "The gate before a merge. Typechecks and tests already run in the main repositories. One script that checks every core function is alive, and an ordered manual checklist for what a script can't see (screens, wallet connection, payments), are still to come." },
    runs: { ko: "주요 저장소", en: "in the main repositories" },
    note: { ko: "타입 검사와 테스트만 돈다.", en: "Only the typechecks and tests run so far." },
  },
];

export const EDGES: JvEdge[] = [
  // 입구
  { a: "visitors", b: "rabbit", kind: "run", via: "HTTPS · wallet", what: { ko: "페이지와 API, 그리고 데모의 지갑 서명(EIP-1193 · 7702 전환 · 7715 권한 팝업)", en: "pages and APIs, plus the demos' wallet signatures (EIP-1193 · 7702 upgrade · 7715 permission popup)" } },
  { a: "visitors", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "/live/chains 의 네트워크 추가 버튼과 faucet, 공개 RPC", en: "the add-network button and the faucet on /live/chains, and the public RPC" } },
  { a: "discord", b: "rabbit", kind: "run", via: "Ed25519 webhook", what: { ko: "슬래시 명령(지금은 PING → PONG)", en: "slash commands (PING → PONG for now)" } },
  // Jay Chat — Rabbit 안에서 돌지만 칸을 따로 (2026-11-30)
  { a: "rabbit", b: "chat", kind: "link", via: "home · /api/jay-chat", what: { ko: "홈 화면의 챗 창과 그 API — 같은 앱 안", en: "the home page's chat box and its API — inside the same app" } },
  { a: "chat", b: "llm", kind: "run", via: "Messages API", what: { ko: "질문 + 이력과 Docs 에서 찾은 글 → 스트리밍 답, 매시간 아주 작은 점검 호출", en: "question + the notes found in the résumé and the Docs → streamed answer; a tiny hourly probe call" } },
  { a: "chat", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "매시간 체인 id 와 최신 블록 시각 점검(10분 넘게 멈추면 알림)", en: "hourly chain-id and head-block clock check (alerts if stalled over 10 minutes)" } },
  { a: "chat", b: "cloud", kind: "run", via: "Cloud SQL · Scheduler", what: { ko: "하루·주간 달러 상한 장부, 매시간 점검 호출", en: "the daily and weekly dollar-cap ledger, the hourly probe call" } },
  // Rabbit 이 부르는 것 — 안의 페이지들 몫을 한 줄씩으로 모았다
  { a: "rabbit", b: "devnet", kind: "run", via: "JSON-RPC · ERC-7710/7715", what: { ko: "세션 키의 jUSD 지출, /live/chains 주소록", en: "session-key jUSD spends, the /live/chains address book" } },
  { a: "rabbit", b: "sepolia", kind: "run", via: "JSON-RPC · ERC-4337", what: { ko: "7702 지정자 읽기, thirdweb 스마트 계정 거래, /live/chains 최신 블록", en: "7702 designator read, thirdweb smart-account transactions, /live/chains head block" } },
  { a: "agent", b: "llm", kind: "plan", via: "Messages API", what: { ko: "거래 전에 확률을 추정한다(설계 — 뉴스 전략은 꺼져 있다)", en: "a probability estimate before a trade (design; the news strategy is switched off)" } },
  { a: "rabbit", b: "apis", kind: "run", via: "HTTP API · OAuth", what: { ko: "토스 테스트 결제, thirdweb 번들러 · 페이마스터, Hyperliquid 호가와 시세, 릴레이 입찰, 오너 Google 로그인", en: "Toss test payments, thirdweb bundler · paymaster, Hyperliquid book and quotes, relay bids, owner Google sign-in" } },
  { a: "rabbit", b: "stripe", kind: "run", via: "Checkout API", what: { ko: "AP2 데모의 테스트 결제(Stripe Checkout 세션)", en: "the AP2 demo's test payment (a Stripe Checkout session)" } },
  { a: "rabbit", b: "cloud", kind: "run", via: "Cloud SQL", what: { ko: "거래 · 위임 · 틱 저널 · 뉴스", en: "trades, mandates, the tick journal, news" } },
  { a: "rabbit", b: "verex", kind: "run", via: "/live/verex · HTTP API", what: { ko: "Verex 화면과, 검사를 거쳐 Verex API 로 가는 길", en: "the Verex pages, and the checked route to the Verex API" } },
  { a: "rabbit", b: "agent", kind: "link", via: "/live/agent · /live/trader", what: { ko: "두 에이전트의 페이지와 조작판 — 에이전트가 Rabbit 앱 안에서 돈다", en: "the two agents' pages and consoles — the agents run inside the Rabbit app" } },
  { a: "agent", b: "verex", kind: "run", via: "REST + EIP-712", what: { ko: "트레이딩 에이전트의 서명된 매수 주문과 호가 읽기 — 쇼핑 에이전트는 Verex 를 쓰지 않는다", en: "the Trading Agent's signed buy orders and quote reads; the Shopping Agent does not use Verex" } },
  { a: "agent", b: "store", kind: "run", via: "ERC-7710", what: { ko: "쇼핑 에이전트가 위임받은 대로 소유자의 계정에서 산다(redeemDelegations → buy)", en: "the Shopping Agent buys from the owner's account, inside its delegation (redeemDelegations → buy)" } },
  { a: "rabbit", b: "store", kind: "link", via: "/store", what: { ko: "NFT 시장 페이지 — 손님의 지갑이 직접 산다", en: "the NFT Market page, where a customer's own wallet buys" } },
  { a: "store", b: "devnet", kind: "plan", via: "deploy", what: { ko: "방문자도 살 수 있게 데브넷에 올린다(계획) — 지금은 로컬 포크에만", en: "deploying it there so visitors can buy (planned); today it is only on a local fork" } },
  // x402 — 에이전트가 사고, 상점이 팔고, facilitator 가 정산한다 (2026-12-01)
  { a: "agent", b: "shop", kind: "run", via: "HTTP 402 · x402", what: { ko: "견적 하나를 0.01 jUSD 에 산다 — 402 를 받고 EIP-3009 서명으로 낸다(가스 0)", en: "buys one quote for 0.01 jUSD — gets a 402, pays with an EIP-3009 signature (no gas)" } },
  { a: "shop", b: "facilitator", kind: "run", via: "/verify · /settle", what: { ko: "결제 서명 검증, 견적을 읽은 뒤 정산 요청", en: "verifies the payment, then asks for settlement once the quote is read" } },
  { a: "facilitator", b: "devnet", kind: "run", via: "transferWithAuthorization", what: { ko: "jUSD 를 산 쪽에서 상점으로 옮기는 정산 트랜잭션(가스는 facilitator)", en: "the settlement tx moving jUSD from buyer to shop (the facilitator pays gas)" } },
  { a: "shop", b: "exchange", kind: "link", via: "getPrice()", what: { ko: "파는 물건 — 데브넷 JYVE/jUSD 풀의 가격", en: "what it sells — the devnet JYVE/jUSD pool price" } },
  { a: "rabbit", b: "wallet", kind: "run", via: "/live/wallet", what: { ko: "서명 전 미리보기 화면", en: "the preview-before-you-sign page" } },
  { a: "rabbit", b: "exchange", kind: "run", via: "/live/exchange", what: { ko: "JYVE/jUSD 를 바꾸는 화면과 공급 시뮬레이션", en: "the JYVE/jUSD swap page and the supply simulation" } },
  { a: "rabbit", b: "defi", kind: "run", via: "/live/defi", what: { ko: "예치 · 출금 화면과 연습용 풀", en: "the deposit and withdrawal page, and a practice pool" } },
  { a: "rabbit", b: "street", kind: "link", via: "/live/street · /live/hole", what: { ko: "3D 거리와 Rabbit Hole 화면. Rabbit Hole 빌드가 Game View 를 그린다. 라이브 저널 폴링은 계획(지금은 표본 재생)", en: "the 3D street and Rabbit Hole pages; the Rabbit Hole build draws the Game View; live journal polling is planned (a sample replays now)" } },
  { a: "rabbit", b: "number", kind: "plan", via: "card · migration", what: { ko: "카드 · 포트폴리오 페이지들이 옮겨 갈 곳(계획)", en: "card · where the portfolio pages will move (planned)" } },
  // 서비스
  { a: "verex", b: "devnet", kind: "run", via: "JSON-RPC", what: { ko: "체결 정산, 지급 보고, jUSD", en: "settle fills, report payouts, jUSD" } },
  { a: "verex", b: "stripe", kind: "run", via: "webhook", what: { ko: "카드 충전 → jUSD 발행(운영 사용은 미확인)", en: "card top-up → jUSD mint (production use unverified)" } },
  { a: "verex", b: "sepolia", kind: "run", via: "UMA OOv2", what: { ko: "스테이징 거래(멈춤)와 UMA 오라클 정산", en: "staging trades (stopped) and UMA oracle resolution" } },
  { a: "verex", b: "exchange", kind: "plan", via: "ERC-20", what: { ko: "jUSD 담보 공유, JYVE 보상(설계만)", en: "shared jUSD collateral, JYVE rewards (design only)" } },
  { a: "wallet", b: "devnet", kind: "run", via: "eth_simulateV1", what: { ko: "서명 전 시뮬레이션, Registry 조회", en: "pre-sign simulation, Registry lookups" } },
  { a: "wallet", b: "sepolia", kind: "run", via: "JSON-RPC", what: { ko: "보낼 트랜잭션 미리 돌려 보기 → 자기 지갑으로 서명", en: "a try-out of the transaction → signed in the user's own wallet" } },
  { a: "wallet", b: "exchange", kind: "link", via: "JYVE", what: { ko: "지갑 화면의 미리보기 보기 셋이 JYVE 토큰을 쓴다", en: "the three examples on the wallet page use the JYVE token" } },
  // 브리지 — 아직 계획이라 선은 모두 점선 (2026-12-03)
  { a: "wallet", b: "bridge", kind: "plan", via: "/bridge", what: { ko: "브리지 화면 — 잠그기 전에 서명 전 시뮬레이션으로 결과를 보여 준다", en: "the bridge screen — simulate-before-sign previews the lock" } },
  { a: "exchange", b: "bridge", kind: "plan", via: "mint · burn", what: { ko: "JYVE 발행 · 소각 권한과 '잠긴 양 = 발행된 양' 점검 — 컨트랙트는 jayverse-token 에", en: "JYVE mint and burn rights and the locked = minted check — the contracts live in jayverse-token" } },
  { a: "bridge", b: "devnet", kind: "plan", via: "BridgeLock · BridgeMint", what: { ko: "데브넷 쪽 끝 — 잠금 · 해제 또는 발행 · 소각(어느 쪽이 원래 체인인지는 설계 때 정한다)", en: "the devnet end — lock · release or mint · burn (which chain is home is still open)" } },
  { a: "bridge", b: "sepolia", kind: "plan", via: "BridgeLock · BridgeMint", what: { ko: "Sepolia 쪽 끝 — 데브넷의 반대 짝", en: "the Sepolia end — the devnet side's mirror" } },
  { a: "exchange", b: "sepolia", kind: "run", via: "contract", what: { ko: "가격 · 준비금 폴링, 스왑, jUSD faucet", en: "price and reserve polling, swaps, jUSD faucet" } },
  { a: "exchange", b: "devnet", kind: "deploy", via: "seed", what: { ko: "데브넷에도 배포 — JYVE/jUSD 풀(jUSD 는 EIP-3009, 2026-12-01). 라이브 앱은 Sepolia 를 쓴다", en: "also deployed on the devnet — the JYVE/jUSD pool (jUSD with EIP-3009, 2026-12-01); the live app uses Sepolia" } },
  { a: "defi", b: "sepolia", kind: "run", via: "contract", what: { ko: "예치, 래핑, 출금", en: "deposit, wrap, withdraw" } },
  { a: "defi", b: "devnet", kind: "deploy", via: "seed", what: { ko: "데브넷 Registry 에도 배포됨", en: "also deployed in the devnet Registry" } },
  { a: "street", b: "verex", kind: "plan", via: "HTTP API", what: { ko: "게시판의 라이브 호가(계획)", en: "live quotes on the boards (planned)" } },
  // Slack → Claude Duet → 개발 · 거래 · 결제 (2026-12-11, Duet 탭) — 모두 설계라 점선
  { a: "slack", b: "duet", kind: "plan", via: "Slack connector", what: { ko: "연결된 채널을 읽고, 브리핑과 질문을 채널에 올린다(설계)", en: "reads the connected channels; posts its brief and questions there (design)" } },
  { a: "duet", b: "stripe", kind: "plan", via: "Stripe connector", what: { ko: "실패한 결제를 살핀다 — 돈이 움직이기 전에는 묻는다(설계)", en: "watches failed payments; asks before any money moves (design)" } },
  { a: "duet", b: "github", kind: "plan", via: "issue", what: { ko: "승인된 작업을 이슈로 올리고, 머지되면 알아챈다(설계)", en: "files an approved task as an issue and notices when it merges (design)" } },
  { a: "duet", b: "rabbit", kind: "plan", via: "rules API", what: { ko: "승인된 규칙을 트레이딩 에이전트의 규칙 API 로 보내고, 체결을 읽어 브리핑에 넣는다(설계)", en: "sends an approved rule to the Trading Agent's rules API and reads the fills back for the brief (design)" } },
  { a: "claudecode", b: "github", kind: "run", via: "branch · pull request", what: { ko: "브랜치를 올리고 풀 리퀘스트를 연다 — 지금 Jayverse 가 만들어지는 길. Duet 흐름에서는 승인된 이슈가 세션을 시작한다(설계)", en: "pushes a branch and opens a pull request, which is how Jayverse is built today; in the Duet flow an approved issue starts the session (design)" } },
  { a: "claudecode", b: "llm", kind: "run", via: "Claude models", what: { ko: "코드를 읽고 고치는 모델(Claude)", en: "the model (Claude) that reads and writes the code" } },
  { a: "github", b: "cloud", kind: "plan", via: "deploy", what: { ko: "머지된 커밋을 Cloud Run 에 배포한다(설계 — 지금은 손으로)", en: "deploys the merged commit to Cloud Run (design; by hand today)" } },
  // 당직 (2026-12-22, On-call 탭) — 모두 설계라 점선
  { a: "cloud", b: "observer", kind: "plan", via: "logs", what: { ko: "서비스의 오류 로그를 읽는다(설계)", en: "reads the services' error logs (design)" } },
  { a: "slack", b: "claudecode", kind: "plan", via: "request · approval", what: { ko: "담당자의 부탁과 배포 승인을 받고, 원인과 수정을 스레드에 답한다(설계)", en: "takes the request and the deploy approval from the person in charge, and answers in the thread with the cause and the fix (design)" } },
  // 에이전트를 데려온다 (2026-12-22, Connector 탭) — 모두 설계거나 바깥 서비스라 점선
  { a: "visitors", b: "aiapp", kind: "plan", via: "chat", what: { ko: "무엇을 찾거나 사고 싶은지 말한다(설계)", en: "says what to look for or buy (design)" } },
  { a: "aiapp", b: "connector", kind: "plan", via: "MCP tools", what: { ko: "시장 읽기와 주문 준비 도구를 부른다(설계)", en: "calls the tools that read markets and prepare orders (design)" } },
  { a: "connector", b: "verex", kind: "plan", via: "Verex API", what: { ko: "시장을 읽고 주문을 보낸다(설계)", en: "reads markets and sends orders (design)" } },
  { a: "visitors", b: "verex", kind: "plan", via: "approve · sign", what: { ko: "준비된 주문에 서명하거나, 에이전트의 키에 한도와 끝나는 날을 정한다(설계)", en: "signs a prepared order, or gives the agent's key a cap and an end date (design)" } },
  { a: "visitors", b: "robinhood", kind: "plan", via: "account · consent", what: { ko: "에이전트 전용 계좌를 열고 돈을 옮기고 연결을 허락한다(바깥 서비스)", en: "opens the agent's account, moves money in and allows the connection (outside service)" } },
  { a: "aiapp", b: "robinhood", kind: "plan", via: "MCP · access token", what: { ko: "액세스 토큰으로 계좌를 읽고 주문한다(바깥 서비스)", en: "reads accounts and places orders with an access token (outside service)" } },
  // 해외로 가는 원화 (2026-12-22, Won Abroad 탭) — 모두 설계거나 바깥 서비스라 점선
  { a: "bank", b: "kakao", kind: "plan", via: "consortium", what: { ko: "은행들이 과반을 갖는 발행 컨소시엄(법안)", en: "an issuing group in which banks hold a majority (draft law)" } },
  { a: "visitors", b: "kakao", kind: "plan", via: "pay", what: { ko: "앱에서 원화 코인으로 낸다(예상)", en: "pays in the app with a won coin (expected)" } },
  { a: "kakao", b: "coinbase", kind: "plan", via: "won coin abroad", what: { ko: "원화 코인이 해외에서 쓰이게 하는 방법을 함께 검토한다(보도)", en: "they explore how a won coin could be used abroad (reported)" } },
  { a: "coinbase", b: "fxdealer", kind: "plan", via: "won ⇄ USDC", what: { ko: "원화 코인을 USDC로 바꿔 줄 상대를 찾는다(예상)", en: "finds someone to swap won coins for USDC (expected)" } },
  { a: "coinbase", b: "shopabroad", kind: "plan", via: "USDC · dollars", what: { ko: "가게가 USDC나 달러로 받는다(예상)", en: "the shop is paid in USDC or dollars (expected)" } },
  { a: "visitors", b: "fxdealer", kind: "plan", via: "signed price", what: { ko: "30초 동안 유효한 가격을 받는다(설계)", en: "gets a price that is good for 30 seconds (design)" } },
  { a: "fxdealer", b: "devnet", kind: "plan", via: "jKRW ⇄ jUSD", what: { ko: "한 트랜잭션에서 jKRW를 받고 jUSD를 낸다(설계)", en: "takes jKRW and pays jUSD in one transaction (design)" } },
  { a: "shopabroad", b: "devnet", kind: "plan", via: "jUSD", what: { ko: "jUSD를 받고, 환불할 때 돌려준다(설계)", en: "receives jUSD, and sends it back for a refund (design)" } },
  // 보여 주지 않고 증명하기 (2026-12-22, Proof 탭) — 설계이거나 바깥 서비스라 점선
  { a: "regulator", b: "zkcheck", kind: "plan", via: "licensed list", what: { ko: "인가한 거래소들의 서명 키 명단(설계)", en: "the signing keys of the licensed exchanges (design)" } },
  { a: "visitors", b: "cex", kind: "plan", via: "account · signature", what: { ko: "실명 확인을 마친 고객이 지갑 하나에 대한 서명을 받고, 잔고를 맡긴다(바깥 서비스)", en: "a verified customer gets a signature for one wallet, and keeps a balance (outside service)" } },
  { a: "visitors", b: "zkcheck", kind: "plan", via: "proof", what: { ko: "결제에 증명을 붙이거나, 내 잔고가 합계에 들어갔는지 확인한다(설계)", en: "attaches a proof to a payment, or checks that one's balance is in the total (design)" } },
  { a: "regulator", b: "cex", kind: "plan", via: "lawful request", what: { ko: "정식 경로로 누구였는지 묻는다(설계)", en: "asks through the official channel who it was (design)" } },
  { a: "otc", b: "zkcheck", kind: "plan", via: "best-quote proof", what: { ko: "넘긴 가격이 서명된 견적 가운데 가장 좋다는 증명(설계)", en: "a proof that the price passed on is the best of the signed quotes (design)" } },
  { a: "institution", b: "zkcheck", kind: "plan", via: "verify", what: { ko: "가장 좋은 가격을 받았는지 증명으로 확인한다(설계)", en: "checks with the proof that it got the best price (design)" } },
  { a: "oracle", b: "zkcheck", kind: "plan", via: "reserves ≥ supply", what: { ko: "정확한 금액 없이 '충분하다'만 보이는 증명(설계)", en: "a proof of \"enough\" without the exact amount (design)" } },
  { a: "bank", b: "auditor", kind: "plan", via: "monthly check", what: { ko: "은행 원장을 직접 보고 서명된 잔액이 맞는지 확인한다(설계)", en: "checks the bank's own records against the signed balance (design)" } },
  { a: "cex", b: "zkcheck", kind: "plan", via: "liabilities proof", what: { ko: "모든 계정이 0 이상이고 합계가 맞다는 증명(설계)", en: "a proof that every account is at least zero and the total is right (design)" } },
  { a: "cex", b: "auditor", kind: "plan", via: "snapshot · holdings", what: { ko: "고객 잔고의 스냅숏과 체인 위 보유량을 확인한다(크라켄의 방식)", en: "checks a snapshot of client balances and the holdings on chain (Kraken's way)" } },
  { a: "wallet", b: "zkcheck", kind: "plan", via: "rule met", what: { ko: "계정의 규칙을 지켰다는 것만 보이고, 어느 규칙인지는 감추는 증명(이더리움의 제안)", en: "a proof that an account's rule was met, without showing which rule (a proposal for Ethereum)" } },
  { a: "zkcheck", b: "devnet", kind: "plan", via: "EIP-8288", what: { ko: "블록 안의 증명들을 하나로 묶는다(초안)", en: "combines a block's proofs into one (draft)" } },
  // 보안 점검 (2026-12-22, Security 탭) — 설계라 점선
  { a: "security", b: "visitors", kind: "plan", via: "clean room · passkey", what: { ko: "모르는 코드는 깨끗한 방에서만, 로그인은 패스키로(설계)", en: "unknown code only in a clean room; sign in with a passkey (design)" } },
  { a: "security", b: "cloud", kind: "plan", via: "unused servers", what: { ko: "안 쓰는 서버와 남은 열쇠를 찾아 없앤다(설계)", en: "finds and removes unused servers and leftover keys (design)" } },
  { a: "security", b: "observer", kind: "plan", via: "alert drill", what: { ko: "알림이 얼마나 빨리 오는지 재 본다(설계)", en: "times how fast an alert arrives (design)" } },
  { a: "security", b: "signers", kind: "plan", via: "expiry · timelock", what: { ko: "서명에 만료를, 관리자 변경에 기다림을 둔다(설계)", en: "an expiry on signatures and a wait on admin changes (design)" } },
  { a: "security", b: "issuer", kind: "plan", via: "mint cap", what: { ko: "발행 상한과 여러 열쇠(설계)", en: "a mint cap and more than one key (design)" } },
  { a: "security", b: "exchange", kind: "plan", via: "rounding · fuzz", what: { ko: "반올림 방향과 무작위 시험(설계)", en: "rounding direction and fuzz tests (design)" } },
  { a: "security", b: "defi", kind: "plan", via: "hook caller", what: { ko: "훅을 부른 쪽을 확인한다(설계)", en: "checks who called a hook (design)" } },
  { a: "security", b: "relayer", kind: "plan", via: "signer check", what: { ko: "전달한 쪽이 아니라 서명한 사람을 확인한다(설계)", en: "checks the signer, not the messenger (design)" } },
  { a: "security", b: "zkcheck", kind: "plan", via: "forged proof", what: { ko: "위조한 증명이 거절되는지 시험한다(설계)", en: "tests that a forged proof is refused (design)" } },
  // 도쿄의 터치 결제 (2026-12-23, Tokyo Tap 탭) — 모두 바깥 서비스라 점선
  { a: "campaign", b: "mastercard", kind: "plan", via: "campaign", what: { ko: "Mastercard가 일본에서 여는 Apple Pay 터치 결제 캠페인(바깥 서비스)", en: "Mastercard's campaign in Japan for paying by tap with Apple Pay (outside service)" } },
  { a: "campaign", b: "visitors", kind: "plan", via: "poster · X entry", what: { ko: "JUN OSON의 그림을 보고, 결제 네 번 뒤 X로 응모한다(바깥 서비스)", en: "sees JUN OSON's art, and enters on X after four payments (outside service)" } },
  { a: "visitors", b: "applepay", kind: "plan", via: "add card · Face ID", what: { ko: "카드를 지갑 앱에 넣고, 낼 때 Face ID로 확인한다(바깥 서비스)", en: "adds the card in the Wallet app, and confirms each payment with Face ID (outside service)" } },
  { a: "applepay", b: "mastercard", kind: "plan", via: "device token", what: { ko: "진짜 카드 번호 대신 이 기기에서만 쓰는 번호를 받는다(바깥 서비스)", en: "gets a number for this device only, instead of the real card number (outside service)" } },
  { a: "mastercard", b: "cardissuer", kind: "plan", via: "token OK · approval", what: { ko: "휴대폰에 넣어도 되는지, 결제를 승인하는지 묻는다(바깥 서비스)", en: "asks whether the card may go on the phone, and whether to approve a payment (outside service)" } },
  { a: "applepay", b: "railway", kind: "plan", via: "tap in · tap out", what: { ko: "개찰구에 댄다 — 들어갈 때와 나올 때 같은 기기로(바깥 서비스)", en: "taps at the gate, with the same device in and out (outside service)" } },
  { a: "applepay", b: "merchant", kind: "plan", via: "tap", what: { ko: "단말기에 대서 낸다(바깥 서비스)", en: "pays by holding the phone to the reader (outside service)" } },
  { a: "merchant", b: "acquirer", kind: "plan", via: "payment", what: { ko: "기기 번호와 한 번 쓰는 코드를 보낸다(바깥 서비스)", en: "sends the device number and the one-time code (outside service)" } },
  { a: "railway", b: "acquirer", kind: "plan", via: "fare", what: { ko: "탄 뒤에 계산한 운임을 청구한다(바깥 서비스)", en: "charges the fare worked out after the ride (outside service)" } },
  { a: "acquirer", b: "mastercard", kind: "plan", via: "authorize · clear", what: { ko: "승인을 묻고, 하루치를 정산한다(바깥 서비스)", en: "asks for approval, then settles the day's payments (outside service)" } },
  // 피클의 미니앱 생태계 (2026-12-23, Pickle 탭) — 바깥 서비스라 점선
  { a: "visitors", b: "pickle", kind: "plan", via: "chat · voice · approve", what: { ko: "말로 부탁하고, 결제와 예약은 마지막에 승인한다(바깥 서비스)", en: "asks by chat or voice, and gives the final approval for payments and bookings (outside service)" } },
  { a: "pickle", b: "miniapp", kind: "plan", via: "build · review", what: { ko: "대화로 미니앱을 만들고, 스토어에 올릴 앱을 심사한다(바깥 서비스)", en: "builds mini apps from a chat, and reviews the ones sent to the store (outside service)" } },
  { a: "visitors", b: "miniapp", kind: "plan", via: "use · share · rate", what: { ko: "미니앱을 쓰고, 링크로 나누고, 스토어에서 찾아 별점을 단다(바깥 서비스)", en: "uses mini apps, shares them by link, and finds and rates them in the store (outside service)" } },
  { a: "pickle", b: "platforms", kind: "plan", via: "linked account", what: { ko: "사용자가 연결한 계정으로 들어간다 — 12월부터 막히는 곳이 늘었다(바깥 서비스)", en: "goes in on the account the user linked; more places block it since December (outside service)" } },
  // 빨간 묶음의 Model Mix 탭 (2026-12-23) — 하네스와 다른 회사 모델은 바깥 것이라 점선
  { a: "operator", b: "harness", kind: "ops", via: "task · approve", what: { ko: "일을 맡기고 결과를 승인한다", en: "hands over a task and approves the result" } },
  { a: "harness", b: "models", kind: "plan", via: "a model per role", what: { ko: "역할마다 다른 회사의 모델을 부른다(바깥 서비스)", en: "calls a different company's model for each role (outside service)" } },
  { a: "harness", b: "llm", kind: "plan", via: "fallback · a role", what: { ko: "Claude도 한 역할이나 대체 모델이 될 수 있다", en: "Claude can take a role too, or stand in as the fallback" } },
  { a: "harness", b: "github", kind: "plan", via: "branch · review notes", what: { ko: "브랜치를 올리거나, 바뀐 부분을 받아 리뷰 메모를 단다", en: "pushes a branch, or takes a diff and leaves review notes" } },
  // 빨간 묶음의 Project Flow 탭 (2026-12-23) — 운영자 쪽 선은 내용을 적지 않는다
  { a: "operator", b: "claudecode", kind: "ops", via: "task · scope", what: { ko: "일과 만질 범위를 정해 맡긴다", en: "hands over a task and what it may touch" } },
  { a: "operator", b: "plandoc", kind: "ops", via: "read · append", what: { ko: "지금 상태를 읽고, 기록은 덧붙이기만 한다", en: "reads the current state; the log is only appended to" } },
  { a: "claudecode", b: "plandoc", kind: "ops", via: "summary · log", what: { ko: "맨 위 요약부터 읽고, 하루 기록에 원인과 결과를 남긴다", en: "reads the summary first, and writes cause and result in the day's log" } },
  { a: "plandoc", b: "github", kind: "ops", via: "links · commits", what: { ko: "요약의 링크가 하루 기록과 커밋으로 이어진다", en: "the summary's links lead to each day's history and the commits" } },
  { a: "claudecode", b: "checks", kind: "run", via: "typecheck · tests", what: { ko: "바꾸기 전과 후에 검사를 돌린다", en: "runs the checks before and after a change" } },
  { a: "operator", b: "checks", kind: "ops", via: "manual checklist", what: { ko: "스크립트로 못 보는 것을 순서대로 확인한다", en: "goes through what a script can't see, in order" } },
  { a: "checks", b: "github", kind: "plan", via: "gate before merge", what: { ko: "검사를 통과한 풀 리퀘스트만 머지한다", en: "only a pull request that passed the checks is merged" } },
  // 사용자 → 에이전트 → 구매: AP2 · MPP · ACP (2026-12-11, Flow 탭) — 모두 설계라 점선
  { a: "agent", b: "stripe", kind: "plan", via: "AP2 · MPP token", what: { ko: "결제 토큰을 받는다 — AP2 의 자격 증명 제공자, MPP 의 Shared Payment Token(설계)", en: "gets a payment token: from AP2's credential provider, or an MPP Shared Payment Token (design)" } },
  { a: "shop", b: "stripe", kind: "plan", via: "PaymentIntent", what: { ko: "AP2 · MPP 로 받은 결제를 청구한다(설계)", en: "charges payments taken over AP2 and MPP (design)" } },
  { a: "chat", b: "verex", kind: "plan", via: "ACP checkout", what: { ko: "Verex 의 체크아웃 세션을 만들고, 고치고, 완료한다(설계)", en: "creates, updates and completes a checkout session on Verex (design)" } },
  { a: "chat", b: "stripe", kind: "plan", via: "SPT", what: { ko: "사용자의 저장된 카드로 Verex · 총액 · 짧은 만료에 묶인 Shared Payment Token 을 받는다(설계)", en: "gets a Shared Payment Token from the user's saved card, limited to Verex, the total and a short expiry (design)" } },
  // 원화 스테이블코인 발행사 · 토큰증권 (2026-12-15, Issuer · STO 탭) — 모두 설계라 점선
  { a: "visitors", b: "bank", kind: "plan", via: "bank transfer", what: { ko: "원화를 신탁 계좌에 넣고, 상환한 원화를 받는다(설계)", en: "pays won into the trust account and receives won on redemption (design)" } },
  { a: "bank", b: "issuer", kind: "run", via: "deposit · payout", what: { ko: "입금 확인 → 발행 요청, 상환 → 원화 지급(가상 은행, 로컬)", en: "deposit confirmed → mint request, redemption → won paid out (an imaginary bank, local)" } },
  { a: "issuer", b: "devnet", kind: "plan", via: "mint · burn · freeze", what: { ko: "jKRW 컨트랙트의 발행, 소각, 동결과 그 기록 — 지금은 로컬 포크에만", en: "the jKRW contract's mint, burn and freeze, and their records; today only on a local fork" } },
  { a: "regulator", b: "issuer", kind: "plan", via: "order", what: { ko: "동결 · 해제 · 몰수 명령과 그 근거 문서(설계)", en: "freeze, release and seizure orders with the documents behind them (design)" } },
  { a: "signers", b: "issuer", kind: "plan", via: "k-of-n", what: { ko: "발행사 권한을 쓰기 전 여러 서명자의 승인(설계)", en: "several signers approve before an issuer power is used (design)" } },
  { a: "signers", b: "devnet", kind: "plan", via: "multisig · timelock", what: { ko: "승인된 트랜잭션 실행 — 동결은 바로, 소각과 역할 변경은 타임락 뒤(설계)", en: "executes approved transactions: a freeze at once, a burn or a role change after the timelock (design)" } },
  { a: "kyc", b: "wallet", kind: "plan", via: "verifiable credential", what: { ko: "적격 투자자 자격 증명을 지갑에 넣는다(설계)", en: "puts an eligible-investor credential in the wallet (design)" } },
  { a: "kyc", b: "backoffice", kind: "plan", via: "eligibility", what: { ko: "주문 전에 적격 투자자인지, 증명이 아직 유효한지 확인(설계)", en: "checks before an order that the investor is eligible and the credential still valid (design)" } },
  { a: "visitors", b: "backoffice", kind: "plan", via: "orders · statements", what: { ko: "주문을 넣고 배당 명세를 본다(설계)", en: "places orders and reads dividend statements (design)" } },
  { a: "backoffice", b: "devnet", kind: "plan", via: "snapshot · DvP", what: { ko: "기준일 잔고 스냅숏, 배당 지급, 증권 토큰과 jKRW 의 맞교환(설계)", en: "record-date balance snapshot, dividend payout, the security-token-for-jKRW swap (design)" } },
  { a: "backoffice", b: "ksd", kind: "plan", via: "register", what: { ko: "기준일 소유자명세와 발행 총량 대조, 기존 주식의 T+2 결제(설계)", en: "the record-date owner list and the total-quantity check; T+2 settlement of ordinary shares (design)" } },
  { a: "issuer", b: "freezeproof", kind: "plan", via: "hash · prove", what: { ko: "명령 문서 · 대상 · 난수의 해시, 또는 ZK 증명을 만든다(설계)", en: "hashes the order, target and nonce, or builds the ZK proof (design)" } },
  { a: "signers", b: "freezeproof", kind: "plan", via: "approvals", what: { ko: "서명자들의 승인이 ZK 증명의 입력이 된다(설계)", en: "the signers' approvals become inputs to the ZK proof (design)" } },
  { a: "freezeproof", b: "devnet", kind: "plan", via: "commit · verify", what: { ko: "동결과 함께 해시를 저장하거나, Groth16 검증 컨트랙트가 증명을 확인한다(설계)", en: "stores the hash with the freeze, or the Groth16 verifier checks the proof (design)" } },
  { a: "signers", b: "relay", kind: "plan", via: "private RPC", what: { ko: "동결 트랜잭션을 공개 대기열 대신 비공개 경로로 보낸다(설계)", en: "sends the freeze transaction by a private route instead of the public queue (design)" } },
  { a: "relay", b: "devnet", kind: "plan", via: "direct", what: { ko: "멤풀에 보이지 않은 채 블록에 들어간다(설계)", en: "lands in a block without ever showing in the mempool (design)" } },
  { a: "backoffice", b: "dvp", kind: "plan", via: "settle(trade)", what: { ko: "체결된 거래를 결제 컨트랙트에 넘긴다(설계)", en: "hands the matched trade to the settlement contract (design)" } },
  { a: "dvp", b: "devnet", kind: "plan", via: "atomic swap", what: { ko: "증권 토큰과 jKRW 를 한 트랜잭션에서 맞바꾼다 — 하나라도 실패하면 둘 다 되돌린다(설계)", en: "swaps the security token and jKRW in one transaction; if either fails, both revert (design)" } },
  { a: "backoffice", b: "issuer", kind: "plan", via: "jKRW", what: { ko: "배당금과 결제 대금을 jKRW 로 받는다(설계)", en: "gets dividend and settlement cash as jKRW (design)" } },
  // 로컬 데모 (2026-12-19, plan-rabbit-ccip-uniswap-bridge-demo) — 가상 은행 · 오라클 · 심사 · 릴레이어 · 감사 기록은 Rabbit 안에서 돈다.
  // 체인 쪽 선은 데브넷 칸으로 그리되 계획으로 둔다: 지금 컨트랙트는 로컬 포크에만 있다(스토어와 같은 방식).
  { a: "rabbit", b: "bridge", kind: "run", via: "/live/bridge", what: { ko: "브리지하고 스왑하는 로컬 데모 페이지 — 로컬에서 돌릴 때만 움직인다", en: "the local bridge-and-swap demo page; it acts only when Rabbit runs locally" } },
  { a: "rabbit", b: "issuer", kind: "run", via: "/live/jkrw", what: { ko: "jKRW 데모 페이지, 운영 콘솔(오너만), 준비금 공개 페이지", en: "the jKRW demo page, the operations console (owner only) and the reserve disclosure page" } },
  { a: "bank", b: "oracle", kind: "run", via: "signed statement", what: { ko: "은행이 서명한 신탁 잔액과 그 시각", en: "the trust balance and its time, signed by the bank" } },
  { a: "oracle", b: "devnet", kind: "plan", via: "reserve feed", what: { ko: "피드 컨트랙트에 준비금을 적는다 — 지금은 로컬 포크에만 있다", en: "writes the reserve to the feed contract; today it is only on a local fork" } },
  { a: "wallet", b: "aml", kind: "run", via: "EIP-3009", what: { ko: "사용자가 서명한 송금 요청(데모에서는 시험 계정이 서명)", en: "a transfer request the user signed (a test account signs in the demo)" } },
  { a: "aml", b: "relayer", kind: "run", via: "ALLOW", what: { ko: "허용된 요청만 넘긴다. 검토로 간 요청은 사람이 허용해야 넘어간다", en: "passes on allowed requests only; one under review needs a person's approval first" } },
  { a: "relayer", b: "devnet", kind: "plan", via: "transferWithAuthorization", what: { ko: "서명된 송금을 체인에 올린다 — 지금은 로컬 포크에만", en: "puts the signed transfer on chain; today only on a local fork" } },
  { a: "issuer", b: "auditlog", kind: "run", via: "append", what: { ko: "입금 확인, 발행, 소각, 동결을 한 줄씩 남긴다", en: "adds a line for each confirmed deposit, mint, burn and freeze" } },
  { a: "relayer", b: "auditlog", kind: "run", via: "append", what: { ko: "보낸 송금과 거절한 송금을 남긴다", en: "records the transfers it sent and the ones it refused" } },
  { a: "auditlog", b: "devnet", kind: "plan", via: "anchor", what: { ko: "장부의 마지막 해시를 체인에 남긴다 — 지금은 로컬 포크에만", en: "stores the record's latest hash on chain; today only on a local fork" } },
  // 체인
  // Chainlink CRE (2026-12-21)
  { a: "claudecode", b: "cre", kind: "plan", via: "cre CLI", what: { ko: "워크플로를 만들고, 돌려 보고, 배포한다(설계)", en: "creates, simulates and deploys a workflow (design)" } },
  { a: "cre", b: "bank", kind: "plan", via: "HTTP", what: { ko: "노드마다 신탁 잔액을 읽는다(설계)", en: "each node reads the trust balance (design)" } },
  { a: "cre", b: "apis", kind: "plan", via: "HTTP", what: { ko: "노드마다 바깥 API 에서 결과를 읽는다(설계)", en: "each node reads a result from an outside API (design)" } },
  { a: "cre", b: "sepolia", kind: "plan", via: "log · report", what: { ko: "컨트랙트의 이벤트에 시작하고, 서명된 보고서를 적는다(설계)", en: "starts on a contract's event and writes a signed report (design)" } },
  // JBacked (2026-12-22)
  { a: "rabbit", b: "jbacked", kind: "run", via: "orders · broker", what: { ko: "페이지가 주문을 넣고, Rabbit 안의 증권사가 JYSE의 공식 가격으로 JAYX를 사고판다(로컬)", en: "the page places orders, and the broker inside Rabbit buys and sells JAYX at JYSE's official price (local)" } },
  { a: "jbacked", b: "devnet", kind: "plan", via: "mint · burn · multiplier", what: { ko: "jJAYX, 주식 수 피드, 창구 컨트랙트 — 지금은 로컬 포크에만", en: "the jJAYX token, the share feed and the desk contract; today only on a local fork" } },
  { a: "jbacked", b: "defi", kind: "plan", via: "collateral", what: { ko: "대출 서비스가 jJAYX를 담보로 받는다(Weekend Price, 설계)", en: "a lender takes jJAYX as collateral (Weekend Price, design)" } },
  // 장외거래 (2026-12-22, OTC 탭)
  { a: "institution", b: "otc", kind: "plan", via: "request", what: { ko: "기관이 상대방을 찾아 달라거나 가격을 받아 달라고 한다(기사)", en: "the institution asks for the other side, or for prices (news)" } },
  { a: "otc", b: "dealer", kind: "plan", via: "RFQ", what: { ko: "중개가 요청을 딜러들에게 보내고 가격을 받아 온다(넥스트블록, 기사)", en: "the broker sends the request to dealers and brings back their prices (NextBlock, news)" } },
  { a: "institution", b: "dealer", kind: "plan", via: "direct quote", what: { ko: "법안대로라면 인가받은 한국 딜러가 기관에 바로 가격을 낸다(초안)", en: "under the draft law, a licensed Korean dealer quotes the institution directly (draft)" } },
  { a: "regulator", b: "otc", kind: "plan", via: "filing · licence", what: { ko: "FIU가 KDAC의 중개 신고를 수리했다(2026-12). 법안은 중개업 인가를 새로 만든다", en: "the FIU accepted KDAC's brokering filing (2026-12); the draft law brings in a brokerage licence" } },
  { a: "regulator", b: "dealer", kind: "plan", via: "dealing licence", what: { ko: "법안의 매매업 인가, 자기자본 20억 원 이상(초안)", en: "the draft law's dealing licence, at least 2 billion won of equity (draft)" } },
  // 사람 증명 (2026-12-15)
  { a: "visitors", b: "dep", kind: "plan", via: "human check", what: { ko: "휴대폰이 사람의 사용인지 판정하고, 누구인지 알 수 없는 결과만 체인에 보낸다(설계)", en: "the phone judges whether a person is using it and sends only a non-identifying result to the chain (design)" } },
  { a: "dsrv", b: "dep", kind: "plan", via: "validates", what: { ko: "거래를 검증하고 블록을 만든다 — 최대 24곳 중 하나(2026-12-15 발표)", en: "verifies transactions and produces blocks, as one of up to 24 (announced 2026-12-15)" } },
  { a: "chat", b: "dep", kind: "plan", via: "read result", what: { ko: "Claude 를 부르기 전에 사람 판정 결과를 읽는다(설계)", en: "reads the human-check result before calling Claude (design)" } },
  { a: "devnet", b: "sepolia", kind: "run", via: "fork reads", what: { ko: "고정 블록의 Sepolia 상태를 필요할 때 읽어 온다(EntryPoint, USDC, Chainlink)", en: "lazily reads Sepolia state at the pinned block (EntryPoint, USDC, Chainlink)" } },
  // 운영자 쪽 — 연결만, 내용은 적지 않는다
  { a: "operator", b: "devnet", kind: "ops", via: "seed", what: { ko: "Registry 와 위임 프레임워크 시드", en: "seeds the Registry and the delegation framework" } },
  { a: "gitboard", b: "rabbit", kind: "ops", via: "dev server", what: { ko: "개발 서버 켜기 · 끄기 · 생존 점검(:3100)", en: "starts, stops and health-checks the dev server (:3100)" } },
  { a: "gitboard", b: "facilitator", kind: "ops", via: "dev server", what: { ko: "facilitator 켜기 · 끄기 · 생존 점검(:4402)", en: "starts, stops and health-checks the facilitator (:4402)" } },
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
