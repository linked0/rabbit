import type { Lang } from "@/lib/i18n";

// Tokenization Stack (jay, 2026-12-14: "you can merge after the new stack for Ondo and Hanwha", "add new stack item after
// Payment stack"). Protocol Stacks 의 둘째 장. 출발점은 jay 가 붙여 준 한화자산운용 × 온도 파이낸스 MOU 기사(2026-12-14)이고,
// 기사가 함께 언급한 한화 × 시큐리타이즈(12-07)와, 온도의 다른 한국 파트너인 미래에셋(2026-06)을 곁들였다.
// 그리는 것: 한국 운용사의 ETF 가 해외 토큰화 플랫폼을 거쳐 해외 투자자에게 가는 길, 그리고 국내에서는 아직 법을 기다리는 자리.
//
// 사실은 모두 공개 기사 기준(2026-12-14 확인)이고, 관계마다 날짜와 출처를 RELATIONS 에 둔다. 숫자나 날짜가 바뀌면 이 파일만 고친다.
// - 온도 스톡스의 "460종 이상 · 기초증권과 결제 대기 현금으로 전액 담보 · 자격을 갖추면 24시간 이전 · TVL 10억 달러"는
//   파이낸셜뉴스 2026-12-14. 2026-06 미래에셋 기사(헤럴드경제)는 "온도 글로벌 마켓, 260개 이상"으로 적었다 — 시점이 다르다.
// - 한화 × 시큐리타이즈의 "미국 상장 ETF 토큰은 해외로 한정, 국내는 원화 MMF · 국내 상장 ETF 검토"는 머니투데이 · 이투데이 2026-12-07.
// - 두 한화 기사 모두 체인 이름은 없다. 그래서 그림에 시큐리타이즈 쪽 체인 칸은 없다.
// - 토큰증권 법 시행일 2027-02-04 는 블록미디어 2026-09-01.
// **공개 페이지다** — jayverse.ts 머리말이 금하는 것은 여기도 넣지 않는다.
//
// 선: 실선은 오늘 돌아가는 것(온도 스톡스), 점선은 업무협약 · 검토 단계.
//
// **둘째 부분: 토큰이 된 다음** (jay, 같은 날: 슈카월드의 주식 온체인화 편을 정리한 업계 글을 붙이며 "add this stack also. you
// can add it to Tokenization stack if it's more proper"). 같은 토큰화의 다음 층이라 새 장 대신 이 페이지의 2부로 넣었다.
// 글의 진단: 주식 토큰이 24시간 거래되고 밤에도 담보가 되려면 (1) 밤에 그 토큰을 사 줄 유동성, (2) 맡긴 사람을 읽는 신용평가가
// 필요한데 한국에는 둘 다 부족하다. 사실은 원문으로 다시 확인했다(2026-12-14):
// - 나스닥 시범 승인 2026-03-18(The Block), SEC 5년 면제 2026-09-17(SiliconANGLE — Axios 는 403), 윈터뮤트 × 알파카 24시간
//   발행 · 상환 2026-12-03(알파카 블로그), 바이낸스 SKHYB 배당 재투자 2026-11-27 공지(블록미디어 11-29), 국내 1단계 범위(뉴스프리존 2026-09-04).
// - 글의 "보유자 12만 → 510만"은 확인하지 못해 뺐다(RWA.xyz 는 11-08 에 476만 주소 — 사람 수가 아니라 주소 수).
// - 글이 이름을 든 넥스트블록 · 하이브노믹은 넣지 않았다. 회사 소개성 주장이고, 날짜 있는 1차 출처를 찾지 못했다.
// - 온도 스톡스는 알파카 Broker API 위에 만들어졌다(알파카 블로그 2026-07-28) — 1부와 2부가 만나는 자리.

const BH = 40; // 칸 높이
const R = { a: 6, b: 96, c: 176, d: 256 } as const; // 줄 위쪽: 운용사 | 토큰화 | 체인 | 투자자

type P = [string, string]; // [ko, en]
type Box = { x: number; y: number; w: number; title: P; sub?: P; plan?: boolean };

// 누가 누구와 — 그림의 점선 하나하나. 날짜는 발표일.
const RELATIONS: { date: string; who: P; what: P; src: { name: P; url: string } }[] = [
  {
    date: "2026-12-14",
    who: ["한화자산운용 × 온도 파이낸스", "Hanwha Asset Management × Ondo Finance"],
    what: [
      "PLUS ETF 등 금융상품을 토큰화해 미국 외 지역의 적격 투자자에게 내놓는 방안을 검토해요. 발행과 유통은 해외 시장 대상이고, 인허가와 최종 계약이 전제예요. 국내 발행과 유통은 관련 법령과 금융당국 절차에 따라 따로 검토해요.",
      "Review tokenizing PLUS ETFs and other products for qualified investors outside the US. Issuance and distribution target overseas markets, subject to licenses and a final contract; issuing and selling in Korea is reviewed separately under Korean law and regulator procedures.",
    ],
    src: { name: ["파이낸셜뉴스", "Financial News"], url: "https://www.fnnews.com/news/202612141319175714" },
  },
  {
    date: "2026-12-07",
    who: ["한화자산운용 × 시큐리타이즈", "Hanwha Asset Management × Securitize"],
    what: [
      "한화가 스폰서 · 자문 · 운용을 맡은 미국 상장 ETF를 토큰화해요. 이 토큰의 발행과 유통은 해외로 한정돼요. 국내에서는 원화 MMF와 국내 상장 ETF의 토큰화를 검토해요. 시큐리타이즈는 기술 · 검증 파트너예요.",
      "Tokenize US-listed ETFs that Hanwha sponsors, advises or manages; those tokens are issued and sold overseas only. In Korea, a KRW money market fund and domestic ETFs are under review. Securitize is the technology and verification partner.",
    ],
    src: { name: ["머니투데이 (서플)", "Money Today (via Supple)"], url: "https://supple.kr/news/cmxckcqqos5uidgw0ac0fibjv" },
  },
  {
    date: "2026-06",
    who: ["미래에셋자산운용 × 온도 파이낸스", "Mirae Asset × Ondo Finance"],
    what: [
      "상장 ETF를 토큰화해요. 미국 상장 ETF부터 시작해 캐나다, 유럽, 호주, 일본, 홍콩 등으로 넓혀요. 토큰은 기존 ETF로 전액 담보돼요.",
      "Tokenize its listed ETFs, starting with US-listed ones and widening to Canada, Europe, Australia, Japan, Hong Kong and more. Each token is fully backed by the existing ETF.",
    ],
    src: { name: ["헤럴드경제", "Herald Economy"], url: "https://www.heraldk.com/article/2026061516580975760" },
  },
];

// 2부: 규칙과 시장 — 날짜순. 미국은 열고, 한국 주식은 해외에서 먼저 토큰이 됐다.
const TIMELINE: { date: string; where: P; what: P; src: { name: P; url: string } }[] = [
  {
    date: "2026-03-18",
    where: ["미국", "US"],
    what: [
      "SEC가 나스닥의 토큰화 주식 거래 시범을 승인했어요. 토큰 주식은 일반 주식과 같은 호가창에서 거래되고 같은 권리를 가지며, 원하는 참여자는 DTC 시범 프로그램에서 토큰으로 결제해요. 시범 기간은 정해지지 않았어요.",
      "The SEC approved Nasdaq's tokenized-stock trading pilot. Tokenized shares trade on the same order book with the same rights as ordinary shares, and participants who opt in settle in tokenized form through a DTC pilot. No end date was set.",
    ],
    src: { name: ["The Block", "The Block"], url: "https://www.theblock.co/news/regulation/2026-03-18-sec-approves-nasdaq-tokenized-equities-trading-pilot-394238" },
  },
  {
    date: "2026-09-17",
    where: ["미국", "US"],
    what: [
      "SEC가 토큰화 주식을 거래하는 플랫폼에 5년짜리 면제(Innovation Exemption)를 주고, 유동성 공급자에게도 비슷한 5년 면제를 줘 기존 딜러 의무를 덜어 줬어요. 보유자는 주식과 같은 권리를 받아야 하고, 회사는 자기 주식의 토큰에 반대할 수 있어요.",
      "The SEC granted a five-year Innovation Exemption to platforms that trade tokenized stocks, and a similar one to liquidity providers, sparing them traditional dealer obligations. Holders must get the same rights as with the share, and companies can object to tokens of their stock.",
    ],
    src: { name: ["SiliconANGLE", "SiliconANGLE"], url: "https://siliconangle.com/2026/09/17/tokenized-stock-trading-is-about-to-take-off-after-sec-issues-five-year-exemption-from-securities-laws/" },
  },
  {
    date: "2026-11-27",
    where: ["해외 · 한국 주식", "Abroad, Korean stock"],
    what: [
      "바이낸스가 나스닥의 SK하이닉스 ADR을 따라가는 토큰(SKHYB)의 배당을, 세금과 수수료를 뺀 뒤 같은 토큰으로 더 얹어 주기로 했어요. 이 토큰은 주식 그 자체가 아니라서 보유자가 SK하이닉스 주식을 직접 갖지는 않아요.",
      "Binance will pay dividends on SKHYB, a token tracking SK hynix's Nasdaq ADR, as extra tokens after tax and fees. The token isn't the share itself, so holders don't own SK hynix stock directly.",
    ],
    src: { name: ["블록미디어", "Blockmedia"], url: "https://www.blockmedia.co.kr/archives/1171873" },
  },
  {
    date: "2026-12-03",
    where: ["미국", "US"],
    what: [
      "윈터뮤트가 알파카의 Instant Tokenization Network에서 미국 주식 토큰을 24시간 발행 · 상환하기 시작했어요. 토큰은 24시간 거래 · 결제되지만 기초 주식은 장 시간에 거래되고 T+1에 결제돼요. 앞으로 12개월의 목표는 장이 닫혀도 이어지는 양방향 호가예요.",
      "Wintermute began minting and redeeming tokenized US stocks 24/7 on Alpaca's Instant Tokenization Network. Tokens trade and settle 24/7, while the underlying shares trade in market hours and settle T+1. Its 12-month goal is two-sided quotes that hold up when exchanges are closed.",
    ],
    src: { name: ["알파카", "Alpaca"], url: "https://alpaca.markets/blog/wintermute-joins-alpacas-instant-tokenization-network-to-expand-liquidity-for-tokenized-us-equities/" },
  },
  {
    date: "2027-02-04",
    where: ["한국", "Korea"],
    what: [
      "개정 전자증권법이 시행돼 분산원장에 기록한 증권이 제도 안으로 들어와요. 1단계는 기관 전용 사모 MMF와 사모사채, 신탁 수익증권 방식의 비상장주식이에요. 상장주식은 한국거래소를 중심으로 모델 검증과 시범을 함께 하고, 스테이블코인 결제는 그다음 단계예요. 둘 다 날짜는 없어요.",
      "The revised Electronic Securities Act takes effect, bringing securities recorded on a distributed ledger into the system. Phase 1 covers private MMFs and private bonds for institutions, and unlisted shares through trust certificates. Listed shares get a KRX-led model test and pilot in parallel, and stablecoin settlement comes in a later phase; neither has a date.",
    ],
    src: { name: ["뉴스프리존", "Newsfreezone"], url: "https://www.newsfreezone.co.kr/news/articleView.html?idxno=707522" },
  },
];

export default function TokenizationStack({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const L = (p: P) => (lang === "ko" ? p[0] : p[1]);

  const boxes: Box[] = [
    { x: 100, y: R.a, w: 130, title: ["미래에셋자산운용", "Mirae Asset"], sub: ["미국 상장 ETF부터", "US-listed ETFs first"] },
    { x: 330, y: R.a, w: 180, title: ["한화자산운용", "Hanwha Asset Management"], sub: ["PLUS ETF · 미국 상장 ETF", "PLUS ETFs · US-listed ETFs"] },
    { x: 140, y: R.b, w: 150, title: ["온도 파이낸스", "Ondo Finance"], sub: ["온도 스톡스 · 460종+", "Ondo Stocks · 460+"] },
    { x: 380, y: R.b, w: 150, title: ["시큐리타이즈", "Securitize"], sub: ["토큰화 · 검증", "tokenization, verification"] },
    { x: 140, y: R.c, w: 150, title: ["온체인", "On chain"], sub: ["자격 갖추면 24시간 이전", "moves 24/7 if eligible"] },
    { x: 140, y: R.d, w: 220, title: ["해외 적격 투자자", "Qualified investors abroad"], sub: ["온도: 미국 외 지역", "Ondo: outside the US"] },
    { x: 390, y: R.d, w: 160, title: ["국내 투자자", "Investors in Korea"], sub: ["국내 법 절차 뒤", "after Korean law"], plan: true },
  ];

  return (
    <>
      <h2 className="pstack-h">{t("1. ETF가 토큰이 되기까지", "1. How an ETF becomes a token")}</h2>
      <p>
        {t(
          "운용사는 상품을 맡기고, 온도 파이낸스나 시큐리타이즈 같은 플랫폼이 토큰을 만들어 담보를 지키고, 토큰은 체인 위에서 해외 투자자에게 가요. 한화자산운용은 두 플랫폼과 모두 손을 잡았지만, 발행은 둘 다 해외에 두었어요. 국내 발행은 국내 법 절차를 기다려요. 오늘 돌아가는 것은 온도 스톡스뿐이고, 한화와 미래에셋의 상품은 업무협약 단계예요.",
          "An asset manager brings the product, a platform such as Ondo Finance or Securitize makes the token and keeps it backed, and the token reaches investors abroad on chain. Hanwha Asset Management has signed with both platforms, and both deals keep issuance overseas; issuing in Korea waits on Korean law. Only Ondo Stocks is running today; Hanwha's and Mirae Asset's products are at the MOU stage.",
        )}
      </p>

      <svg viewBox="0 0 480 302" className="jv-stack-svg" role="img"
        aria-label={t(
          "ETF 토큰화의 길: 미래에셋자산운용과 한화자산운용은 온도 파이낸스로, 한화자산운용은 시큐리타이즈로도 간다. 온도 스톡스는 체인 위에서 해외 적격 투자자에게 가고, 시큐리타이즈의 미국 상장 ETF 토큰도 해외로만 간다. 국내 투자자에게 가는 길은 국내 법 절차를 기다린다.",
          "Paths to ETF tokenization: Mirae Asset and Hanwha Asset Management go to Ondo Finance, and Hanwha also goes to Securitize. Ondo Stocks reaches qualified investors abroad on chain, and Securitize's US-listed ETF tokens go overseas only. The path to investors in Korea waits on Korean law.",
        )}>
        {/* 업무협약 · 검토 (점선) */}
        <g stroke="var(--text)" strokeWidth={1.5} fill="none" strokeDasharray="5 4">
          <line x1={100} y1={R.a + BH} x2={115} y2={R.b} />
          <line x1={290} y1={R.a + BH} x2={185} y2={R.b} />
          <line x1={360} y1={R.a + BH} x2={380} y2={R.b} />
          <line x1={350} y1={R.b + BH} x2={225} y2={R.d} />
          <line x1={420} y1={R.b + BH} x2={420} y2={R.d} />
        </g>
        {/* 오늘 돌아가는 것 (실선) — 온도 스톡스 */}
        <g stroke="var(--text)" strokeWidth={1.8} fill="none">
          <line x1={140} y1={R.b + BH} x2={140} y2={R.c} />
          <line x1={140} y1={R.c + BH} x2={140} y2={R.d} />
        </g>
        {/* 협약 발표일(2026) */}
        <g fontSize={10} fontWeight={600} fill="var(--jv-call)">
          <text x={102} y={76} textAnchor="end">{t("6월", "Jun")}</text>
          <text x={228} y={70} textAnchor="end">{t("12/14", "Dec 14")}</text>
          <text x={378} y={76}>{t("12/7", "Dec 7")}</text>
        </g>
        <g fontSize={10} fill="var(--muted)">
          <text x={146} y={240}>{t("온도 스톡스", "Ondo Stocks")}</text>
          <text x={296} y={205}>{t("미국 ETF 토큰", "US ETF tokens")}</text>
          <text x={296} y={218}>{t("해외로만", "overseas only")}</text>
          <text x={414} y={160} textAnchor="end">{t("원화 MMF ·", "KRW MMF,")}</text>
          <text x={414} y={173} textAnchor="end">{t("국내 ETF 검토", "domestic ETFs")}</text>
        </g>

        {boxes.map((b) => (
          <g key={`${b.x}-${b.y}`}>
            <rect x={b.x - b.w / 2} y={b.y} width={b.w} height={BH} rx={8} fill="var(--panel)" stroke="var(--border)" strokeWidth={1.4}
              strokeDasharray={b.plan ? "5 4" : undefined} />
            <text x={b.x} y={b.y + (b.sub ? 16 : 25)} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--text)">{L(b.title)}</text>
            {b.sub && <text x={b.x} y={b.y + 31} textAnchor="middle" fontSize={10} fill="var(--muted)">{L(b.sub)}</text>}
          </g>
        ))}
      </svg>

      <div className="jv-legend" style={{ marginTop: 4 }}>
        <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--text)" strokeWidth="1.8" /></svg>{t("오늘 돌아감", "running today")}</span>
        <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--text)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>{t("업무협약 · 검토", "MOU or under review")}</span>
        <span style={{ color: "var(--jv-call)", fontWeight: 600 }}>{t("날짜는 2026년 발표일", "dates: 2026 announcements")}</span>
      </div>

      <table className="jv-table jv-stack-table">
        <thead><tr><th>{t("층", "Layer")}</th><th>{t("답하는 질문", "Question it answers")}</th><th>{t("지금 여기 있는 것", "Who's here now")}</th></tr></thead>
        <tbody>
          <tr>
            <td><strong>{t("상품", "Product")}</strong></td>
            <td>{t("무엇이 토큰이 되나?", "What becomes a token?")}</td>
            <td>{t("한화의 PLUS ETF 등(온도), 한화가 스폰서 · 자문 · 운용하는 미국 상장 ETF(시큐리타이즈), 미래에셋의 상장 ETF(온도, 미국부터)", "Hanwha's PLUS ETFs and more (Ondo), US-listed ETFs Hanwha sponsors, advises or manages (Securitize), Mirae Asset's listed ETFs (Ondo, US first)")}</td>
          </tr>
          <tr>
            <td><strong>{t("토큰화", "Tokenization")}</strong></td>
            <td>{t("누가 토큰을 만들고 담보를 지키나?", "Who makes the token and keeps it backed?")}</td>
            <td>{t("온도 파이낸스: 온도 스톡스의 토큰마다 기초증권과 결제 대기 현금으로 전액 담보. 시큐리타이즈: 기술 · 검증 파트너", "Ondo Finance: each Ondo Stocks token is fully backed by the underlying security and cash awaiting settlement. Securitize: technology and verification partner")}</td>
          </tr>
          <tr>
            <td><strong>{t("체인", "Chain")}</strong></td>
            <td>{t("토큰은 어디서 움직이나?", "Where does the token move?")}</td>
            <td>{t("온도 스톡스는 투자자 자격과 나라별 규제를 갖추면 24시간 온체인으로 이전. 한화 기사들은 체인 이름을 적지 않았어요", "Ondo Stocks moves on chain 24/7 for investors who meet eligibility and country rules. The Hanwha articles name no chain")}</td>
          </tr>
          <tr>
            <td><strong>{t("투자자 · 규칙", "Investors and rules")}</strong></td>
            <td>{t("누가, 어떤 규칙으로 사나?", "Who may buy, under which rules?")}</td>
            <td>{t("미국 외 지역의 적격 투자자(온도), 해외 투자자만(시큐리타이즈의 미국 ETF 토큰). 국내는 따로 검토 중이고, 토큰증권 법은 2027-02-04 시행", "Qualified investors outside the US (Ondo), investors abroad only (Securitize's US ETF tokens). Korea is reviewed separately; the token-securities law takes effect 2027-02-04")}</td>
          </tr>
        </tbody>
      </table>

      <ul className="jv-combo-lead">
        <li>{t("한화의 두 협약은 모두 발행을 해외에 두어요. 국내 법이 시행되기 전에도 걸을 수 있는 길이라서예요. 국내 법을 기다리는 것은 원화 MMF와 국내 상장 ETF 쪽이에요.", "Both Hanwha deals keep issuance overseas: that road is open before Korea's law takes effect. The KRW MMF and domestic ETFs are the part that waits for Korea.")}</li>
        <li>{t("온도의 한국 운용사 파트너는 이제 둘이에요. 6월 미래에셋 기사는 온도 글로벌 마켓의 토큰화 증권을 260개 이상으로, 12월 14일 한화 기사는 온도 스톡스의 토큰화 주식 · ETF를 460종 이상으로 적었어요.", "Ondo now has two Korean asset-manager partners. Mirae Asset's June article counted 260+ tokenized securities on Ondo Global Markets; Hanwha's December 14 article counts 460+ tokenized stocks and ETFs on Ondo Stocks.")}</li>
        <li>{t("온도는 온도 스톡스가 토큰화 주식 플랫폼 가운데 처음으로 예치금(TVL) 10억 달러를 넘었다고 해요(회사 측 발표).", "Ondo says Ondo Stocks is the first tokenized-stock platform to pass $1B in total value locked (company figure).")}</li>
      </ul>

      <div className="stack-bubble-h" style={{ marginTop: 14 }}>{t("누가 누구와", "Who signed with whom")}</div>
      <ul className="pstack-rel">
        {RELATIONS.map((r) => (
          <li key={`${r.date}-${r.who[1]}`}>
            <span className="pstack-date">{r.date}</span> <strong>{L(r.who)}</strong>
            <br />
            {L(r.what)}{" "}
            <a href={r.src.url} target="_blank" rel="noopener noreferrer">{L(r.src.name)}</a>
          </li>
        ))}
      </ul>

      <h2 className="pstack-h">{t("2. 토큰이 된 다음: 밤에도 사고팔고, 맡기고 빌리기", "2. After the token: trading at night, borrowing against it")}</h2>
      <p>
        {t(
          "주식이 체인 위의 토큰이 되면 24시간 거래되고, 거래소가 닫힌 밤에도 담보로 쓸 수 있어요. 그런데 이게 제대로 돌려면 두 가지가 더 있어야 해요. 새벽에 주가가 떨어져 담보를 팔아야 할 때 그 토큰을 사 줄 유동성, 그리고 토큰을 맡긴 사람을 읽어 내는 신용평가예요. 같은 주식을 맡겨도 언제 샀는지, 얼마나 오래 들고 있었는지, 빌린 돈으로 샀는지가 체인에 남으니 사람마다 위험을 따로 볼 수 있어요. 슈카월드의 주식 온체인화 편을 정리한 업계 글은 한국에 이 둘이 아직 부족하다고 봐요.",
          "Once a stock is a token on chain, it trades 24/7 and can back a loan at night, when the exchange is closed. That needs two more things: liquidity to buy the token when a 3 a.m. price drop forces the collateral to be sold, and credit scoring that reads who pledged it. The chain records when the token was bought, how long it was held and whether borrowed money paid for it, so the same stock can carry a different risk for each holder. A Korean industry post on Shuka World's stock-tokenization episode argues Korea has neither yet.",
        )}
      </p>

      <svg viewBox="0 0 480 242" className="jv-stack-svg" role="img"
        aria-label={t(
          "토큰이 된 다음: 주식은 24시간 발행 · 상환으로 체인 위의 토큰이 되고, 토큰은 밤에도 담보대출에 쓰인다. 밤의 유동성(마켓메이커)이 토큰을 사고팔고 새벽 청산 물량을 받아 주며, 온체인 신용평가가 담보를 맡긴 사람마다 위험을 따진다. 한국에는 이 두 칸이 부족하다.",
          "After the token: a share becomes a token on chain through 24/7 minting and redemption, and the token backs a loan at night. Night liquidity (market makers) buys and sells the token and absorbs 3 a.m. liquidations; on-chain credit prices the risk of each holder. Korea lacks these two boxes.",
        )}>
        <g stroke="var(--text)" strokeWidth={1.6} fill="none">
          <line x1={115} y1={46} x2={115} y2={100} />
          <line x1={115} y1={140} x2={115} y2={194} />
          <line x1={205} y1={120} x2={290} y2={120} />
          <line x1={205} y1={200} x2={295} y2={140} />
          <line x1={290} y1={214} x2={205} y2={214} />
        </g>
        <g fontSize={10} fill="var(--muted)">
          <text x={123} y={68} fontWeight={600} fill="var(--jv-call)">{t("24시간 발행 · 상환", "mint and redeem 24/7")}</text>
          <text x={123} y={81}>{t("윈터뮤트 × 알파카 (12/3)", "Wintermute × Alpaca (Dec 3)")}</text>
          <text x={123} y={171}>{t("밤에도 담보로", "pledged at night")}</text>
          <text x={247.5} y={114} textAnchor="middle">{t("밤에 사고팖", "buys at night")}</text>
          <text x={258} y={174}>{t("새벽 청산엔", "a 3 a.m. liquidation")}</text>
          <text x={258} y={187}>{t("살 사람이 필요", "needs a buyer")}</text>
          <text x={247.5} y={208} textAnchor="middle">{t("사람마다 위험", "risk per holder")}</text>
        </g>
        {([
          { x: 115, y: 6, title: ["주식", "Share"], sub: ["장 시간 거래 · T+1 결제", "market hours · settles T+1"] },
          { x: 115, y: 100, title: ["체인 위의 토큰", "Token on chain"], sub: ["24시간 거래 · 결제", "trades and settles 24/7"] },
          { x: 115, y: 194, title: ["담보대출", "Collateral loan"], sub: ["토큰을 맡기고 빌림", "borrow against the token"] },
          { x: 380, y: 100, title: ["밤의 유동성", "Night liquidity"], sub: ["마켓메이커의 양방향 호가", "quotes from market makers"], gap: true },
          { x: 380, y: 194, title: ["온체인 신용평가", "On-chain credit"], sub: ["언제 · 얼마나 · 빚으로 샀나", "reads each holder's history"], gap: true },
        ] as (Box & { gap?: boolean })[]).map((b) => (
          <g key={`${b.x}-${b.y}`}>
            <rect x={b.x - 90} y={b.y} width={180} height={BH} rx={8} fill="var(--panel)"
              stroke={b.gap ? "var(--jv-warn)" : "var(--border)"} strokeWidth={b.gap ? 1.8 : 1.4} strokeDasharray={b.gap ? "5 4" : undefined} />
            <text x={b.x} y={b.y + 16} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--text)">{L(b.title)}</text>
            <text x={b.x} y={b.y + 31} textAnchor="middle" fontSize={10} fill="var(--muted)">{L(b.sub!)}</text>
          </g>
        ))}
      </svg>

      <div className="jv-legend" style={{ marginTop: 4 }}>
        <span><svg width="26" height="10" aria-hidden><rect x="1" y="1" width="24" height="8" rx="2" fill="none" stroke="var(--jv-warn)" strokeWidth="1.6" strokeDasharray="4 3" /></svg>{t("한국에 아직 부족한 두 칸(업계 글의 진단)", "the two pieces Korea still lacks (the post's view)")}</span>
      </div>

      <table className="jv-table jv-stack-table">
        <thead><tr><th>{t("날짜", "Date")}</th><th>{t("어디", "Where")}</th><th>{t("무슨 일", "What happened")}</th></tr></thead>
        <tbody>
          {TIMELINE.map((e) => (
            <tr key={e.date}>
              <td><span className="pstack-date">{e.date}</span></td>
              <td><strong>{L(e.where)}</strong></td>
              <td>{L(e.what)} <a href={e.src.url} target="_blank" rel="noopener noreferrer">{L(e.src.name)}</a></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="jv-combo-lead">
        <li>{t("주식 토큰이라고 다 주식은 아니에요. 나스닥 시범과 SEC 면제는 토큰에 주식과 같은 권리를 요구하지만, 바이낸스의 SKHYB는 ADR을 따라가는 상품이라 보유자가 주식을 갖지 않고, 알파카도 토큰은 대개 경제적 노출만 준다고 적어요. 담보로 받을 때는 이 차이부터 봐야 해요.", "Not every stock token is a share. The Nasdaq pilot and the SEC exemption require the same rights as the share, but Binance's SKHYB tracks an ADR and gives no ownership, and Alpaca's own disclaimer says tokens generally give economic exposure only. A lender has to check this first.")}</li>
        <li>{t("1부와 2부는 알파카에서 만나요. 온도 스톡스는 알파카의 Broker API 위에 만들어졌고(2026-07-28), 윈터뮤트가 24시간 발행 · 상환에 쓰는 것도 알파카의 네트워크예요.", "Parts 1 and 2 meet at Alpaca: Ondo Stocks is built on Alpaca's Broker API (2026-07-28), and Wintermute's 24/7 minting runs on Alpaca's network too.")}</li>
        <li>{t("한국 상장주식의 토큰은 아직 날짜가 없는데, 한국 주식의 토큰은 이미 해외에서 거래되고 있어요. 업계 글은 국내 제도가 열릴 때까지 기다리면 한국 주식의 24시간 거래와 담보대출을 해외 사업자가 먼저 가져갈 수 있다고 경고해요.", "Korean listed-share tokens have no date yet, but tokens on Korean stocks already trade abroad. The post warns that if Korea waits for its rules, overseas operators may take 24/7 trading and lending on Korean stocks first.")}</li>
      </ul>
      <p className="sub" style={{ fontSize: 12 }}>
        {t("2026-12-14 기준 공개 자료예요. 출처 링크는 각 항목 끝에 있어요. ", "Public sources as of 2026-12-14, linked at the end of each entry. ")}
        <a href="https://alpaca.markets/blog/how-ondo-stocks-is-bringing-institutional-grade-tokenized-us-equities-to-global-investors-with-alpaca/" target="_blank" rel="noopener noreferrer">{t("알파카 × 온도 스톡스", "Alpaca × Ondo Stocks")}</a>
      </p>
    </>
  );
}
