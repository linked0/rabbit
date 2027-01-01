import { bi, type Bi } from "./demo-scenarios";

// JLex 규제연구소의 내용 (2026-12-23): 한국과 해외의 토큰증권 · 스테이블코인 법과 법안. /live/jlex 와 원더랜드 타운 홀의 법률 창구(rooms.tsx 의 TownHall)가 읽는다.
// 연구소는 지어냈지만 법과 날짜는 진짜다. 항목마다 출처와 그 출처의 날짜를 달고, 확인한 날을 AS_OF 에 적는다. 법이 바뀌면 여기만 고친다.

/** How far a law has come: in force, passed but not yet in force, a bill before a legislature, a plan or consultation, or a pilot under a regulator. */
export type State = "law" | "passed" | "pending" | "plan" | "pilot";
export const STATE: Record<State, Bi> = {
  law: bi("In force", "시행 중"),
  passed: bi("Passed, not yet in force", "통과, 시행 전"),
  pending: bi("Bill", "법안"),
  plan: bi("Plan or proposal", "계획 · 제안"),
  pilot: bi("Pilot", "시범"),
};
export type Topic = "sto" | "stable" | "market";
export const TOPIC: Record<Topic, Bi> = {
  sto: bi("Token securities", "토큰증권"),
  stable: bi("Stablecoins", "스테이블코인"),
  market: bi("Crypto markets", "가상자산 시장"),
};

export type Law = {
  name: Bi; topic: Topic; state: State;
  /** One line with the dates. */
  status: Bi;
  points: Bi[];
  debate?: Bi;
  src: { title: string; url: string; date: string }[];
};
export type Region = {
  key: string; flag: string; name: Bi;
  /** A few words for the screen in the Wonderland room, and its colour. */
  tag: Bi; tagColor?: string;
  /** The one-line takeaway at the top of the place's section. */
  gist: Bi;
  /** What the desk in the Wonderland room says: one or two short sentences. */
  room: Bi;
  glance: { sto: Bi; stable: Bi };
  laws: Law[];
  watch: Bi;
};

export const AS_OF = "2026-12-23";

const PASSED = "#60a5fa", IN_FORCE = "#4ade80", PLANNED = "#fbbf24";

export const REGIONS: Region[] = [
  {
    key: "kr", flag: "🇰🇷", name: bi("Korea", "한국"),
    tag: bi("STO law from 2027-02-04", "토큰증권법 2027.2.4 시행"), tagColor: PASSED,
    gist: bi(
      "Token securities become legal on 2027-02-04. The won-stablecoin law is still a bill, stuck on who may issue.",
      "토큰증권은 2027년 2월 4일부터 합법이 됩니다. 원화 스테이블코인 법은 아직 법안이고, 누가 발행할 수 있느냐에서 막혀 있습니다.",
    ),
    room: bi(
      "Token securities become legal on 4 Feb 2027. The won-stablecoin bill is stuck on whether only bank-led groups may issue.",
      "토큰증권은 2027년 2월 4일부터 합법이에요. 원화 스테이블코인 법안은 은행이 주도하는 곳만 발행하게 할지에서 막혀 있어요.",
    ),
    glance: {
      sto: bi("Law passed, in force from 2027-02-04. Two OTC venues hold preliminary licences.", "법이 통과돼 2027년 2월 4일부터 시행됩니다. 장외거래소 두 곳이 예비인가를 받았습니다."),
      stable: bi("Government bill in committee since 2026-11-26: bank-majority issuers first. Stalled for now.", "2026년 11월 26일 정부안이 정무위원회에 올라갔습니다. 은행이 과반인 곳부터 발행하자는 안이고, 지금은 논의가 멈춰 있습니다."),
    },
    laws: [
      {
        name: bi("Token securities: Electronic Securities Act and Capital Markets Act amendments", "토큰증권 법제화: 전자증권법 · 자본시장법 개정"), topic: "sto", state: "passed",
        status: bi("Passed 2026-01-15, promulgated 2026-02-03, in force from 2027-02-04. The draft decree was open for comment until 2026-11-11.", "2026년 1월 15일 국회를 통과해 2월 3일 공포됐고, 2027년 2월 4일 시행됩니다. 시행령안 의견 수렴은 2026년 11월 11일에 끝났습니다."),
        points: [
          bi("A distributed ledger can be the official account book, so securities can be issued as tokens.", "분산원장을 공식 장부로 쓸 수 있어서, 증권을 토큰으로 발행할 수 있습니다."),
          bi("Issuers can keep their own token register as issuer account managers. The draft decree asks for KRW 4bn in capital.", "발행인이 발행인계좌관리기관이 되어 장부를 직접 관리할 수 있습니다. 시행령안은 자기자본 40억 원을 요구합니다."),
          bi("Investment contract securities can trade through brokers, and licensed OTC venues can trade fractional investments. NXT and KDX got preliminary licences on 2026-02-13.", "투자계약증권도 증권사를 거쳐 사고팔 수 있고, 인가받은 장외거래소가 조각투자 상품을 거래합니다. 넥스트레이드 컨소시엄과 KDX가 2026년 2월 13일 예비인가를 받았습니다."),
          bi("In the draft decree, a retail buyer may buy up to KRW 100m net a year on each OTC venue.", "시행령안에서 일반투자자는 장외거래소마다 1년에 순매수 1억 원까지 살 수 있습니다."),
        ],
        debate: bi("Industry wants higher retail limits and lower capital rules. A bill to allow non-money trust certificates more widely is still in committee, so venues may open with few products.", "업계는 투자 한도를 높이고 자본 요건을 낮춰 달라고 합니다. 비금전신탁수익증권을 넓게 허용하는 법안은 아직 정무위원회에 있어서, 거래소가 문을 열어도 상품이 적을 수 있습니다."),
        src: [
          { title: "FSC", url: "https://www.fsc.go.kr/po010101/86064", date: "2026-01-15" },
          { title: "FSC, OTC venues", url: "https://www.fsc.go.kr/po010101/86295", date: "2026-02-13" },
          { title: "BKL", url: "https://www.bkl.co.kr/law/insight/newsletter/6791", date: "2026-10-07" },
          { title: "Lawtimes", url: "https://www.lawtimes.co.kr/news/articleView.html?idxno=227814", date: "2026-10-15" },
        ],
      },
      {
        name: bi("Digital Asset Industry Innovation and User Protection Act (government bill)", "디지털자산업의 혁신과 이용자 보호에 관한 법률안 (정부안)"), topic: "stable", state: "pending",
        status: bi("Introduced 2026-11-26 by the committee chair for the government; heard with 12 other bills on 2026-12-03; not yet on the subcommittee's agenda. It would take effect a year after it passes.", "2026년 11월 26일 정무위원장이 정부를 대신해 대표발의했고, 12월 3일 다른 법안 12개와 함께 공청회를 열었습니다. 아직 소위원회 안건에 오르지 않았습니다. 통과하면 1년 뒤 시행됩니다."),
        points: [
          bi("A won stablecoin needs an FSC licence, at least KRW 5bn in equity, reserves of 100% kept apart, and redemption at face value.", "원화 스테이블코인을 내려면 금융위원회 인가와 자기자본 50억 원 이상이 필요하고, 준비금을 100% 따로 맡기고 언제든 액면가로 돌려줘야 합니다."),
          bi("At first only groups in which banks together hold a majority may issue. Fintech and tech firms can join, even as the largest shareholder.", "처음에는 은행들이 합쳐 과반 지분을 가진 컨소시엄만 발행할 수 있습니다. 핀테크와 기술 기업도 참여할 수 있고, 최대주주가 될 수도 있습니다."),
          bi("No interest for simply holding a stablecoin. Foreign issuers need an office in Korea and must register.", "스테이블코인을 들고만 있는데 이자를 주면 안 됩니다. 해외 발행사는 국내에 사무소를 두고 등록해야 합니다."),
          bi("It would also allow ICOs with a white paper, cap an exchange's major shareholder at 20%, and replace the Virtual Asset User Protection Act.", "백서를 내면 ICO도 허용하고, 거래소 대주주 지분을 20%로 묶고, 가상자산이용자보호법을 흡수해 대신합니다."),
        ],
        debate: bi("Bank-led issuance (the Bank of Korea and the FSC back it; industry and the opposition want non-banks too), the 20% exchange cap, and how much is left to decrees.", "은행 주도 발행(한국은행과 금융위원회는 찬성하고, 업계와 야당은 은행 밖에도 열자고 합니다), 거래소 지분 20% 제한, 그리고 시행령에 맡긴 부분이 너무 많다는 점입니다."),
        src: [
          { title: "BizWatch", url: "https://news.bizwatch.co.kr/article/finance/2026/11/26/0038", date: "2026-11-27" },
          { title: "Lawtimes", url: "https://www.lawtimes.co.kr/news/articleView.html?idxno=230553", date: "2026-12-03" },
          { title: "Blockmedia", url: "https://www.blockmedia.co.kr/archives/1180444", date: "2026-12-17" },
        ],
      },
      {
        name: bi("Digital Asset Basic Act and other member bills", "디지털자산기본법과 다른 의원 법안들"), topic: "stable", state: "pending",
        status: bi("The Digital Asset Basic Act was introduced on 2025-06-10. It and six other member bills are in committee and are expected to be merged with the government bill.", "디지털자산기본법은 2025년 6월 10일 발의됐습니다. 다른 의원 법안 여섯 개와 함께 정무위원회에 있고, 정부안과 합쳐 다룰 것으로 보입니다."),
        points: [
          bi("Lets non-banks issue stablecoins with far less capital (KRW 0.5bn in the bill as filed).", "은행이 아니어도 훨씬 적은 자본으로 스테이블코인을 낼 수 있게 합니다(발의안은 5억 원)."),
          bi("Also allows ICOs and sets up a self-regulatory body. None of the member bills has the bank-majority rule or an exchange ownership cap.", "ICO를 허용하고 자율규제기구를 둡니다. 의원 법안에는 은행 과반 요건도, 거래소 지분 제한도 없습니다."),
        ],
        src: [
          { title: "Kyunghyang via Daum", url: "https://v.daum.net/v/20250610174803980", date: "2025-06-10" },
          { title: "BizWatch", url: "https://news.bizwatch.co.kr/article/finance/2026/11/26/0038", date: "2026-11-27" },
        ],
      },
      {
        name: bi("Virtual Asset User Protection Act", "가상자산이용자보호법"), topic: "market", state: "law",
        status: bi("In force since 2024-07-19. The government bill above would absorb and repeal it.", "2024년 7월 19일부터 시행 중입니다. 위의 정부안이 통과되면 그 안으로 흡수되고 이 법은 없어집니다."),
        points: [
          bi("Exchanges must keep customers' money and coins apart from their own.", "거래소는 고객의 돈과 코인을 자기 것과 나눠 보관해야 합니다."),
          bi("Market manipulation and other unfair trading in crypto are crimes.", "시세 조종 같은 가상자산 불공정거래는 처벌합니다."),
        ],
        src: [
          { title: "law.go.kr", url: "https://www.law.go.kr/법령/가상자산이용자보호등에관한법률", date: "2024-07-19" },
          { title: "Lawtimes", url: "https://www.lawtimes.co.kr/news/articleView.html?idxno=230553", date: "2026-12-03" },
        ],
      },
    ],
    watch: bi(
      "The token-securities law starts on 2027-02-04 and the two OTC venues aim to open then. Once committee work resumes (expected around 2027-01-08), lawmakers must settle bank-led won stablecoins and the 20% exchange cap.",
      "2027년 2월 4일 토큰증권법이 시행되고, 장외거래소 두 곳도 그 무렵 문을 열려고 합니다. 정무위원회가 다시 열리면(2027년 1월 8일 무렵 예상) 은행 주도 원화 스테이블코인과 거래소 지분 20% 제한을 정해야 합니다.",
    ),
  },
  {
    key: "us", flag: "🇺🇸", name: bi("United States", "미국"),
    tag: bi("GENIUS from 2027-01-18", "GENIUS 2027.1.18 시행"), tagColor: PASSED,
    gist: bi(
      "The stablecoin law (GENIUS) takes effect on 2027-01-18. The market-structure bill (CLARITY) failed in the Senate and must start again.",
      "스테이블코인 법(GENIUS)이 2027년 1월 18일 시행됩니다. 시장 구조 법안(CLARITY)은 상원에서 막혀 처음부터 다시 해야 합니다.",
    ),
    room: bi(
      "The GENIUS stablecoin law takes effect on 18 Jan 2027. The CLARITY market bill failed in the Senate in September and must start over.",
      "GENIUS 스테이블코인 법은 2027년 1월 18일 시행돼요. CLARITY 시장 법안은 9월에 상원에서 막혀 다시 시작해야 해요.",
    ),
    glance: {
      sto: bi("No new law. Since 2026-09-17 an SEC exemption lets tokenized stocks trade on-chain.", "새 법은 없습니다. 2026년 9월 17일부터 SEC의 면제로 토큰화된 주식을 체인에서 거래할 수 있습니다."),
      stable: bi("GENIUS Act signed 2025-07-18, in force from 2027-01-18. Some final rules are still due.", "GENIUS법이 2025년 7월 18일 서명돼 2027년 1월 18일 시행됩니다. 세부 규칙 일부는 아직 확정 전입니다."),
    },
    laws: [
      {
        name: bi("GENIUS Act", "GENIUS법"), topic: "stable", state: "passed",
        status: bi("Signed 2025-07-18, takes effect 2027-01-18. The OCC's final rule came on 2026-10-21 and the FDIC's in December 2026; the Fed proposed its rule on 2026-09-24.", "2025년 7월 18일 서명됐고 2027년 1월 18일 시행됩니다. 통화감독청(OCC) 최종 규칙은 2026년 10월 21일, 연방예금보험공사(FDIC) 규칙은 12월에 나왔고, 연준은 9월 24일 규칙안을 냈습니다."),
        points: [
          bi("A payment stablecoin needs a federal or state licence, full reserves and redemption.", "결제용 스테이블코인은 연방이나 주의 인가를 받고, 준비금을 다 갖추고, 돌려줄 수 있어야 합니다."),
          bi("Issuers may not pay interest. Rewards paid by platforms are judged case by case.", "발행사는 이자를 줄 수 없습니다. 플랫폼이 주는 보상은 하나하나 따져 봅니다."),
          bi("Bank deposits that back a coin are not insured for the coin's holders (FDIC rule).", "코인을 뒷받침하는 은행 예금은 코인 보유자 몫으로 예금보험이 되지 않습니다(FDIC 규칙)."),
        ],
        debate: bi("Whether exchanges may pay rewards on stablecoins. Banks say it pulls deposits away.", "거래소가 스테이블코인에 보상을 줘도 되는지입니다. 은행들은 예금이 빠져나간다고 봅니다."),
        src: [
          { title: "The Block, OCC", url: "https://www.theblock.co/news/regulation/2026-10-21-occ-final-rule-implementing-trump-signed-genius-act-421470", date: "2026-10-21" },
          { title: "The Block, FDIC", url: "https://theblock.co/news/regulation/2026-12-11-fdic-board-approves-final-rule-genius-act-454693", date: "2026-12-11" },
          { title: "Federal Reserve", url: "https://federalreserve.gov/newsevents/pressreleases/bcreg20260924a.htm", date: "2026-09-24" },
        ],
      },
      {
        name: bi("CLARITY Act (market structure)", "CLARITY법 (시장 구조)"), topic: "market", state: "pending",
        status: bi("Passed the House 2025-07-17. The Senate vote to take it up failed 49–50 on 2026-09-15. It lapses when this Congress ends and has to be filed again in 2027.", "2025년 7월 17일 하원을 통과했습니다. 2026년 9월 15일 상원에서 심의를 시작하자는 표결이 49 대 50으로 부결됐습니다. 이번 의회가 끝나면 폐기되고, 2027년에 다시 내야 합니다."),
        points: [
          bi("It would split oversight: the CFTC for digital commodities and spot markets, the SEC for securities.", "감독을 나눕니다. 디지털 상품과 현물 시장은 CFTC가, 증권은 SEC가 맡습니다."),
          bi("Democrats voted no over the lack of ethics rules on officials' crypto holdings.", "민주당은 공직자의 코인 보유를 막는 윤리 조항이 부족하다며 반대했습니다."),
        ],
        debate: bi("Ethics and conflicts of interest, illicit finance, stablecoin yield, and what states may still do.", "윤리와 이해충돌, 불법 자금, 스테이블코인 수익, 주 정부에 남길 권한입니다."),
        src: [
          { title: "The Block", url: "https://www.theblock.co/news/regulation/2026-09-15-clarity-act-preliminary-vote-falls-short-in-senate-amid-ethics-fight-over-trumps-crypto-wealth-415010", date: "2026-09-15" },
          { title: "DLA Piper", url: "https://www.dlapiper.com/en/insights/publications/2026/09/senate-fails-to-advance-the-clarity-act", date: "2026-09-22" },
        ],
      },
      {
        name: bi("SEC innovation exemption for tokenized stocks", "토큰화 주식에 대한 SEC 혁신 면제"), topic: "sto", state: "law",
        status: bi("Exemptive order of 2026-09-17, in effect until 2031-09-17.", "2026년 9월 17일 면제 명령이 나왔고, 2031년 9월 17일까지 유효합니다."),
        points: [
          bi("Tokenized stocks may trade on-chain through permissioned pools without the pool counting as an exchange.", "허가된 풀에서 토큰화된 주식을 체인 위에서 거래해도 그 풀을 거래소로 보지 않습니다."),
          bi("Some liquidity providers needn't register as dealers. Order-book protocols aren't covered.", "일부 유동성 공급자는 딜러로 등록하지 않아도 됩니다. 호가창 방식의 프로토콜은 빠집니다."),
          bi("SEC staff also let DTC record some stocks, ETFs and Treasuries on a ledger in a three-year pilot (letter of 2025-12-11).", "SEC 실무진은 DTC가 일부 주식, ETF, 국채를 원장에 기록하는 3년짜리 시범도 허용했습니다(2025년 12월 11일 서한)."),
        ],
        src: [
          { title: "SEC", url: "https://www.sec.gov/newsroom/speeches-statements/uyeda-statement-innovation-exemption-091726", date: "2026-09-17" },
          { title: "Skadden", url: "https://www.skadden.com/insights/publications/2026/09/sec-innovation-exemption-establishes", date: "2026-09" },
          { title: "SEC, DTC letter", url: "https://www.sec.gov/files/tm/no-action/dtc-nal-121125.pdf", date: "2025-12-11" },
        ],
      },
      {
        name: bi("SEC Regulation Crypto Assets (proposal)", "SEC 가상자산 규정 (제안)"), topic: "sto", state: "plan",
        status: bi("Proposed 2026-08-18; comments closed 2026-10-20; not final.", "2026년 8월 18일 제안됐고 의견 수렴은 10월 20일에 끝났습니다. 아직 확정되지 않았습니다."),
        points: [
          bi("A safe harbor so that selling a token isn't automatically an investment contract.", "토큰을 판다고 해서 곧바로 투자계약이 되지 않도록 하는 안전항입니다."),
          bi("Small raises: up to $5m over four years, or up to $75m a year with a Reg A-style filing.", "작은 모금은 4년간 500만 달러까지, Reg A 같은 신고를 하면 1년에 7,500만 달러까지입니다."),
        ],
        src: [{ title: "SEC", url: "https://www.sec.gov/rules-regulations/2026/08/s7-2026-27", date: "2026-08-18" }],
      },
    ],
    watch: bi(
      "GENIUS starts on 2027-01-18, with the Fed's and Treasury's final rules still to come. The new Congress has to restart market structure, and the SEC may finalize Regulation Crypto Assets.",
      "2027년 1월 18일 GENIUS법이 시행되고, 연준과 재무부의 최종 규칙이 남아 있습니다. 새 의회는 시장 구조 법안을 다시 시작해야 하고, SEC는 가상자산 규정을 확정할 수 있습니다.",
    ),
  },
  {
    key: "eu", flag: "🇪🇺", name: bi("European Union", "유럽연합"),
    tag: bi("MiCA in force, review next", "MiCA 시행 중, 재검토"), tagColor: IN_FORCE,
    gist: bi(
      "MiCA has applied in full since 2024-12-30 and its grace period ended on 2026-07-01. Next: direct ESMA supervision of big firms, and a MiCA review.",
      "MiCA는 2024년 12월 30일부터 전부 시행 중이고, 유예 기간은 2026년 7월 1일에 끝났습니다. 다음은 큰 회사를 ESMA가 직접 감독하는 일과 MiCA 재검토입니다.",
    ),
    room: bi(
      "MiCA has covered crypto and stablecoins since 2024, and its grace period ended in July 2026. Next come ESMA supervision and a review.",
      "MiCA가 2024년부터 가상자산과 스테이블코인을 다루고, 유예 기간은 2026년 7월에 끝났어요. 다음은 ESMA 감독과 재검토예요.",
    ),
    glance: {
      sto: bi("DLT Pilot Regime since 2023; the market-integration package would widen it (trilogue next).", "2023년부터 DLT 시범 제도가 있고, 시장 통합 패키지가 이를 넓히려 합니다(3자 협상 앞둠)."),
      stable: bi("MiCA since 2024-06-30: issuers must be e-money or credit institutions.", "2024년 6월 30일부터 MiCA 적용. 발행사는 전자화폐기관이나 신용기관이어야 합니다."),
    },
    laws: [
      {
        name: bi("MiCA (Markets in Crypto-Assets Regulation)", "MiCA (가상자산시장법)"), topic: "stable", state: "law",
        status: bi("Stablecoin rules since 2024-06-30, everything since 2024-12-30; the transition for existing firms ended 2026-07-01. The Commission's review report is due by 2027-06-30.", "스테이블코인 규정은 2024년 6월 30일, 나머지는 2024년 12월 30일부터 적용됐고, 기존 업체의 유예는 2026년 7월 1일에 끝났습니다. 집행위원회의 재검토 보고서는 2027년 6월 30일까지 나옵니다."),
        points: [
          bi("Stablecoin issuers must be e-money or credit institutions, with reserves and redemption at face value.", "스테이블코인 발행사는 전자화폐기관이나 신용기관이어야 하고, 준비금을 갖추고 액면가로 돌려줘야 합니다."),
          bi("Since 2026-07-01 a crypto firm needs a MiCA licence to serve the EU. About 213 were licensed by late June 2026.", "2026년 7월 1일부터는 MiCA 인가가 있어야 EU에서 영업할 수 있습니다. 6월 말까지 약 213곳이 인가를 받았습니다."),
        ],
        debate: bi("Coins issued both inside and outside the EU (the ECB and EBA want limits), and how DeFi and staking should be treated in a 'MiCA 2'.", "EU 안팎에서 함께 발행하는 코인(유럽중앙은행과 유럽은행감독청은 제한을 원합니다), 그리고 'MiCA 2'에서 디파이와 스테이킹을 어떻게 다룰지입니다."),
        src: [
          { title: "ESMA", url: "https://www.esma.europa.eu/sites/default/files/2026-06/ESMA75-113276571-1710_Public_Statement_MiCA_transitional_period_ends.pdf", date: "2026-06" },
          { title: "EBA", url: "https://www.eba.europa.eu/publications-and-media/press-releases/eba-identifies-priorities-review-mica", date: "2026-09" },
        ],
      },
      {
        name: bi("Market Integration and Supervision Package", "시장 통합 · 감독 패키지"), topic: "sto", state: "pending",
        status: bi("Commission proposal 2025-12-04; Council position 2026-10-09; Parliament's ECON committee 2026-12-07. Trilogue talks come next.", "2025년 12월 4일 집행위원회가 제안했고, 2026년 10월 9일 이사회, 12월 7일 유럽의회 경제통화위원회가 입장을 정했습니다. 다음은 3자 협상입니다."),
        points: [
          bi("ESMA would supervise the biggest crypto firms directly. The Commission proposed all of them; the Council and ECON want only significant ones.", "ESMA가 큰 가상자산 회사를 직접 감독합니다. 집행위원회는 전부를 제안했고, 이사회와 의회 위원회는 중요한 곳만 하자고 합니다."),
          bi("The DLT Pilot Regime for tokenized securities would allow much bigger markets; the ECON text sets a €300bn threshold.", "토큰화 증권의 DLT 시범 제도가 훨씬 큰 시장을 허용합니다. 의회 위원회 안은 한도를 3,000억 유로로 둡니다."),
        ],
        debate: bi("Where 'significant' starts, and how much power national supervisors keep.", "어디부터 '중요한' 회사로 볼지, 각 나라 감독기관에 권한을 얼마나 남길지입니다."),
        src: [
          { title: "Regulation Tomorrow", url: "https://www.regulationtomorrow.com/2026/10/council-adopts-key-elements-of-negotiating-position-on-misp/", date: "2026-10-09" },
          { title: "The TRADE", url: "https://www.thetradenews.com/econ-backs-key-misp-reforms-as-industry-scrutiny-turns-to-market-competitiveness/", date: "2026-12" },
        ],
      },
    ],
    watch: bi(
      "Trilogue talks on the package, and the MiCA review report by 2027-06-30, which may lead to a 'MiCA 2' proposal.",
      "패키지를 두고 열릴 3자 협상, 그리고 2027년 6월 30일까지 나올 MiCA 재검토 보고서입니다. 'MiCA 2' 제안으로 이어질 수 있습니다.",
    ),
  },
  {
    key: "jp", flag: "🇯🇵", name: bi("Japan", "일본"),
    tag: bi("Crypto into securities law", "가상자산을 증권법으로"), tagColor: PASSED,
    gist: bi(
      "Security tokens have been legal since 2020 and yen stablecoins since 2023. In July 2026 the Diet moved crypto under securities law, from fiscal 2027.",
      "증권형 토큰은 2020년, 엔화 스테이블코인은 2023년부터 합법입니다. 2026년 7월 국회가 가상자산을 증권법 아래로 옮겼고, 2027 회계연도부터 적용됩니다.",
    ),
    room: bi(
      "Japan allowed security tokens in 2020 and yen stablecoins in 2023. A 2026 law moves crypto under securities law from fiscal 2027.",
      "일본은 2020년에 증권형 토큰을, 2023년에 엔화 스테이블코인을 허용했어요. 2026년 법으로 가상자산도 2027 회계연도부터 증권법을 따라요.",
    ),
    glance: {
      sto: bi("Legal since 2020 under the FIEA; the ODX START market has traded them since 2023-12-25.", "2020년부터 금융상품거래법상 합법이고, 오사카디지털거래소의 START 시장에서 2023년 12월 25일부터 거래됩니다."),
      stable: bi("Payment Services Act since 2023-06. JPYC launched in October 2025; three megabanks plan one by March 2027.", "2023년 6월부터 자금결제법이 적용됩니다. JPYC가 2025년 10월 나왔고, 3대 은행이 2027년 3월까지 하나를 낼 계획입니다."),
    },
    laws: [
      {
        name: bi("FIEA amendment: crypto assets under securities law", "금융상품거래법 개정: 가상자산을 증권법 아래로"), topic: "market", state: "passed",
        status: bi("Passed the Diet 2026-07-15. It takes effect within a year of promulgation (fiscal 2027).", "2026년 7월 15일 국회를 통과했습니다. 공포 후 1년 안에 시행됩니다(2027 회계연도)."),
        points: [
          bi("Crypto moves out of the Payment Services Act into securities law, as its own kind of financial product.", "가상자산이 자금결제법을 떠나 증권법 안의 별도 금융상품이 됩니다."),
          bi("Insider trading is banned, and issuers of some tokens must disclose every year.", "내부자 거래를 금지하고, 일부 토큰 발행사는 해마다 공시해야 합니다."),
          bi("It prepares the ground for spot crypto ETFs.", "현물 가상자산 ETF를 위한 바탕을 마련합니다."),
        ],
        debate: bi("A flat 20% tax on crypto gains (now up to 55%) is planned from 2028, but it needs its own tax law.", "가상자산 이익에 20% 단일 세율(지금은 최대 55%)을 2028년부터 매기려 하지만, 따로 세법 개정이 필요합니다."),
        src: [{ title: "The Block", url: "https://www.theblock.co/news/regulation/2026-07-15-japan-passes-key-bill-408361", date: "2026-07-15" }],
      },
      {
        name: bi("Stablecoins under the Payment Services Act", "자금결제법의 스테이블코인"), topic: "stable", state: "law",
        status: bi("In force since 2023-06, amended again on 2025-06-06.", "2023년 6월부터 시행 중이고, 2025년 6월 6일 다시 개정됐습니다."),
        points: [
          bi("Only banks, fund-transfer firms and trust companies may issue yen stablecoins.", "엔화 스테이블코인은 은행, 자금이동업자, 신탁회사만 낼 수 있습니다."),
          bi("JPYC, the first licensed one, launched in October 2025. MUFG, SMBC and Mizuho plan a joint coin by March 2027.", "첫 인가 코인인 JPYC가 2025년 10월 나왔습니다. 미쓰비시UFJ, 미쓰이스미토모, 미즈호가 2027년 3월까지 함께 하나를 낼 계획입니다."),
        ],
        src: [
          { title: "BUSINESS LAWYERS", url: "https://www.businesslawyers.jp/articles/1476", date: "2025" },
          { title: "The Block", url: "https://www.theblock.co/news/business/2026-06-10-japans-three-megabanks-stablecoin-march-2027-404212", date: "2026-06-10" },
        ],
      },
      {
        name: bi("Security tokens under the FIEA", "금융상품거래법의 증권형 토큰"), topic: "sto", state: "law",
        status: bi("Legal since 2020 as electronically recorded transferable rights.", "2020년부터 '전자기록이전권리'로 합법입니다."),
        points: [
          bi("JPY 165bn of security tokens were issued in fiscal 2025, JPY 333bn in total.", "2025 회계연도에 1,650억 엔어치가 발행됐고, 누적으로는 3,330억 엔입니다."),
          bi("Osaka Digital Exchange's START market has traded them since 2023-12-25.", "오사카디지털거래소의 START 시장에서 2023년 12월 25일부터 거래됩니다."),
        ],
        src: [{ title: "Nomura", url: "https://www.nomuraholdings.com/en/news/nr/bstr20260402.html", date: "2026-04-02" }],
      },
    ],
    watch: bi(
      "The new crypto rules take effect, perhaps with the first spot crypto ETFs; the megabanks' yen coin goes live; and the 20% tax needs its law.",
      "새 가상자산 규정이 시행되고 첫 현물 가상자산 ETF가 나올 수 있습니다. 3대 은행의 엔화 코인이 나오고, 20% 세율은 법이 필요합니다.",
    ),
  },
  {
    key: "hk", flag: "🇭🇰", name: bi("Hong Kong", "홍콩"),
    tag: bi("First 2 stablecoin licences", "스테이블코인 첫 인가 2곳"), tagColor: IN_FORCE,
    gist: bi(
      "Hong Kong's stablecoin law has applied since 2025-08-01, and the first two licences came in April 2026.",
      "홍콩의 스테이블코인 법은 2025년 8월 1일부터 시행 중이고, 첫 인가 두 건이 2026년 4월에 나왔습니다.",
    ),
    room: bi(
      "Hong Kong licensed its first two stablecoin issuers in April 2026: HSBC and a group led by Standard Chartered.",
      "홍콩은 2026년 4월 첫 스테이블코인 발행사 두 곳을 인가했어요. HSBC와 스탠다드차타드가 이끄는 컨소시엄이에요.",
    ),
    glance: {
      sto: bi("The SFC lets retail investors trade tokenized authorised funds on licensed platforms (circular of 2026-04-20).", "증권선물위원회가 인가된 펀드의 토큰을 인가 플랫폼에서 일반투자자도 거래하게 했습니다(2026년 4월 20일 지침)."),
      stable: bi("Stablecoins Ordinance since 2025-08-01; HSBC and Anchorpoint licensed on 2026-04-10.", "2025년 8월 1일부터 스테이블코인 조례가 시행 중이고, 2026년 4월 10일 HSBC와 앵커포인트가 인가를 받았습니다."),
    },
    laws: [
      {
        name: bi("Stablecoins Ordinance", "스테이블코인 조례"), topic: "stable", state: "law",
        status: bi("In force since 2025-08-01. The first licences went to HSBC and Anchorpoint (Standard Chartered, Animoca and HKT) on 2026-04-10, out of 36 applicants.", "2025년 8월 1일부터 시행 중입니다. 신청 36곳 가운데 HSBC와 앵커포인트(스탠다드차타드, 애니모카, HKT)가 2026년 4월 10일 첫 인가를 받았습니다."),
        points: [
          bi("Issuing a fiat stablecoin in Hong Kong, or one tied to the Hong Kong dollar, needs an HKMA licence.", "홍콩에서 법정화폐 스테이블코인을 내거나 홍콩달러에 묶인 코인을 내려면 홍콩금융관리국 인가가 필요합니다."),
          bi("Full reserves, redemption at face value, and a public register.", "준비금을 다 갖추고, 액면가로 돌려주고, 공개 명부에 올라야 합니다."),
          bi("HSBC's Hong Kong dollar coin began a phased rollout on PayMe on 2026-10-23. The HKMA says further licences will be few.", "HSBC의 홍콩달러 코인이 2026년 10월 23일부터 페이미에서 차례로 풀리고 있습니다. 금융관리국은 추가 인가를 적게 내겠다고 합니다."),
        ],
        src: [
          { title: "HKMA", url: "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/04/20260410-4/", date: "2026-04-10" },
          { title: "The Standard", url: "https://thestandard.com.hk/finance/article/346297/HSBC-launches-HSBC-RedCoin-stablecoin-on-PayMe-plans-wallet-rollout-by-year-end", date: "2026-10" },
        ],
      },
      {
        name: bi("SFC rules on tokenized products", "증권선물위원회의 토큰화 상품 규정"), topic: "sto", state: "law",
        status: bi("Circular of 2026-04-20. The first secondary trading of tokenized money-market funds on a licensed platform was approved around 2026-10-26.", "2026년 4월 20일 지침이 나왔고, 10월 26일 무렵 인가 플랫폼에서 토큰화 머니마켓펀드의 첫 유통 거래가 승인됐습니다."),
        points: [bi("Retail investors may trade tokenized authorised funds on licensed platforms, with safeguards on pricing and liquidity.", "일반투자자도 인가 플랫폼에서 인가된 펀드의 토큰을 거래할 수 있고, 가격과 유동성에 대한 보호 장치가 붙습니다.")],
        src: [
          { title: "Sumsub", url: "https://sumsub.com/media/news/new-hong-kong-framework-secondary-trading-of-tokenized-products/", date: "2026-04-21" },
          { title: "Mondo Visione", url: "https://mondovisione.com/news/hong-kong-securities-and-futures-commission-approves-first-ever-secondary-tradin-20261026/", date: "2026-10-26" },
        ],
      },
    ],
    watch: bi("Whether the HKMA grants more stablecoin licences, and Anchorpoint's first coin.", "금융관리국이 스테이블코인 인가를 더 내줄지, 앵커포인트가 첫 코인을 언제 낼지입니다."),
  },
  {
    key: "sg", flag: "🇸🇬", name: bi("Singapore", "싱가포르"),
    tag: bi("Stablecoin law consulted", "스테이블코인 법 의견수렴"), tagColor: PLANNED,
    gist: bi(
      "Singapore is turning its 2023 stablecoin framework into law. The consultation closed in October 2026; there is no bill yet.",
      "싱가포르는 2023년의 스테이블코인 틀을 법으로 만드는 중입니다. 의견 수렴은 2026년 10월에 끝났고, 아직 법안은 없습니다.",
    ),
    room: bi("Singapore is writing its stablecoin framework into law. The consultation closed in October 2026.", "싱가포르는 스테이블코인 틀을 법으로 옮기는 중이에요. 의견 수렴은 2026년 10월에 끝났어요."),
    glance: {
      sto: bi("Project Guardian pilots; S$100m of tokenized MAS bills issued on 2026-11-06.", "프로젝트 가디언 시범을 하고 있고, 2026년 11월 6일 토큰화 통화안정증권 1억 싱가포르달러를 발행했습니다."),
      stable: bi("Draft Payment Services Act changes consulted September–October 2026; no bill yet.", "지급서비스법 개정안을 2026년 9~10월 의견 수렴했고, 아직 법안은 없습니다."),
    },
    laws: [
      {
        name: bi("Stablecoin framework (Payment Services Act changes)", "스테이블코인 틀 (지급서비스법 개정)"), topic: "stable", state: "plan",
        status: bi("MAS consulted from 2026-09-01 to 2026-10-16. No bill has gone to Parliament yet.", "통화청이 2026년 9월 1일부터 10월 16일까지 의견을 받았습니다. 아직 의회에 법안이 가지 않았습니다."),
        points: [
          bi("A new licence for stablecoin issuers. Only they may use the 'MAS-regulated stablecoin' label.", "스테이블코인 발행사용 인가를 새로 만듭니다. 인가받은 곳만 'MAS 규제 스테이블코인'이라는 이름을 쓸 수 있습니다."),
          bi("Reserves must be in the coin's own currency. MAS could restrict large foreign coins that don't comply.", "준비금은 코인과 같은 통화로 들고 있어야 합니다. 규칙을 따르지 않는 큰 해외 코인은 통화청이 제한할 수 있습니다."),
        ],
        src: [{ title: "MAS", url: "https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework", date: "2026-09-01" }],
      },
      {
        name: bi("Tokenized MAS bills (Project Guardian)", "토큰화 통화안정증권 (프로젝트 가디언)"), topic: "sto", state: "pilot",
        status: bi("S$100m issued on 2026-11-06, settled in wholesale central bank money on a test network.", "2026년 11월 6일 1억 싱가포르달러를 발행했고, 시험망에서 기관용 중앙은행 화폐로 결제했습니다."),
        points: [bi("MAS plans larger issues and using the bills as collateral.", "통화청은 발행을 늘리고 담보로도 쓰게 할 계획입니다.")],
        src: [{ title: "MAS", url: "https://www.mas.gov.sg/news/media-releases/2026/mas-announces-successful-issuance-of-tokenised-mas-bills-on-the-singapore-dollar-test-network", date: "2026-11" }],
      },
    ],
    watch: bi("The stablecoin bill going to Parliament, and more tokenized bill issues.", "스테이블코인 법안이 의회로 가는지, 그리고 토큰화 증권 발행이 늘어나는지입니다."),
  },
  {
    key: "uk", flag: "🇬🇧", name: bi("United Kingdom", "영국"),
    tag: bi("Crypto regime from 2027-10-25", "가상자산 제도 2027.10.25"), tagColor: PASSED,
    gist: bi(
      "The rules are final: the FCA's crypto and stablecoin regime starts on 2027-10-25, and the Bank of England has set rules for systemic sterling stablecoins.",
      "규칙은 확정됐습니다. 금융행위감독청(FCA)의 가상자산 · 스테이블코인 제도가 2027년 10월 25일 시작되고, 영란은행은 시스템적으로 중요한 파운드 스테이블코인의 규칙을 정했습니다.",
    ),
    room: bi("The UK's crypto and stablecoin rules are final and start on 25 Oct 2027. Digital securities are tried in a sandbox.", "영국의 가상자산 · 스테이블코인 규칙은 확정됐고 2027년 10월 25일 시작돼요. 디지털 증권은 샌드박스에서 시험해요."),
    glance: {
      sto: bi("Digital Securities Sandbox is live; HSBC Orion was the first to go live, on 2026-07-13.", "디지털 증권 샌드박스가 돌아가고 있고, 2026년 7월 13일 HSBC 오리온이 처음으로 실제 운영에 들어갔습니다."),
      stable: bi("FCA regime from 2027-10-25; the Bank of England's systemic rules were finalised on 2026-12-15.", "FCA 제도는 2027년 10월 25일부터이고, 영란은행의 시스템 코인 규칙은 2026년 12월 15일 확정됐습니다."),
    },
    laws: [
      {
        name: bi("Cryptoasset regime under FSMA", "금융서비스시장법의 가상자산 제도"), topic: "market", state: "passed",
        status: bi("Regulations made 2026-02-04; FCA final rules 2026-06-30; applications from 2026-09-30 to 2027-02-28; starts 2027-10-25.", "2026년 2월 4일 시행규칙이 만들어졌고, 6월 30일 FCA 최종 규칙이 나왔습니다. 신청은 2026년 9월 30일부터 2027년 2월 28일까지이고, 2027년 10월 25일 시작합니다."),
        points: [
          bi("Trading platforms, dealing, custody and staking need FCA authorisation.", "거래 플랫폼, 매매, 수탁, 스테이킹은 FCA 인가가 필요합니다."),
          bi("UK stablecoin issuers need authorisation, and the backing assets are held on trust for holders.", "영국 스테이블코인 발행사도 인가가 필요하고, 뒷받침하는 자산은 보유자를 위해 신탁으로 맡깁니다."),
          bi("Disclosure rules for listing tokens, and a market-abuse regime for crypto.", "토큰을 상장할 때의 공시 규칙과 가상자산 시장질서 교란 규제가 있습니다."),
        ],
        src: [{ title: "FCA", url: "https://www.fca.org.uk/publications/policy-statements/cryptoasset-regime", date: "2026-06-30" }],
      },
      {
        name: bi("Bank of England rules for systemic sterling stablecoins", "시스템적으로 중요한 파운드 스테이블코인에 대한 영란은행 규칙"), topic: "stable", state: "passed",
        status: bi("Final policy and code of practice published 2026-12-15. They apply once the Treasury names a coin systemic.", "2026년 12월 15일 최종 정책과 실무 규범이 나왔습니다. 재무부가 어떤 코인을 시스템적으로 중요하다고 지정하면 적용됩니다."),
        points: [
          bi("The proposed limits on how much one person may hold were dropped. Instead there is a temporary £40bn cap per coin.", "한 사람이 들 수 있는 양을 묶자는 안은 빠졌습니다. 대신 코인마다 400억 파운드의 임시 발행 한도를 둡니다."),
          bi("Up to 70% of reserves may be short-term gilts; at least 30% must be deposits at the Bank.", "준비금의 70%까지는 단기 국채로 둘 수 있고, 30% 이상은 영란은행에 예치해야 합니다."),
          bi("No interest for simply holding the coin.", "코인을 들고만 있는데 이자를 주면 안 됩니다."),
        ],
        src: [{ title: "Bank of England", url: "https://www.bankofengland.co.uk/paper/2026/ps/final-sterling-denominated-systemic-stablecoins-ps-and-code-of-practice", date: "2026-12-15" }],
      },
      {
        name: bi("Digital Securities Sandbox", "디지털 증권 샌드박스"), topic: "sto", state: "pilot",
        status: bi("Live, and set to run until January 2032 (FCA page, updated 2026-12-21).", "운영 중이고, 2032년 1월까지 이어집니다(FCA 페이지, 2026년 12월 21일 갱신)."),
        points: [
          bi("Firms can issue, trade and settle digital securities under adjusted rules.", "회사들이 조정된 규칙 아래에서 디지털 증권을 발행하고 거래하고 결제할 수 있습니다."),
          bi("HSBC Orion was the first cleared to go live, on 2026-07-13. A digital gilt pilot (DIGIT) is expected in 2027.", "HSBC 오리온이 2026년 7월 13일 처음으로 실제 운영 승인을 받았습니다. 디지털 국채 시범(DIGIT)은 2027년에 나올 예정입니다."),
        ],
        src: [
          { title: "FCA", url: "https://fca.org.uk/firms/innovation/digital-securities-sandbox", date: "2026-12-21" },
          { title: "HSBC", url: "https://www.business.hsbc.com/en-gb/insights/hsbc-approved-for-digital-securities-sandbox", date: "2026-07" },
        ],
      },
    ],
    watch: bi(
      "Applications close on 2027-02-28 and the regime starts on 2027-10-25. The first DIGIT gilt issue is also due.",
      "2027년 2월 28일 신청이 마감되고 10월 25일 제도가 시작됩니다. 첫 DIGIT 국채 발행도 예정돼 있습니다.",
    ),
  },
];
