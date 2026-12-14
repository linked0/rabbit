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
        <li>
          <span className="pstack-date">2027-02-04</span> <strong>{t("국내 토큰증권 법 시행", "Korea's token-securities law takes effect")}</strong>
          <br />
          {t("개정 전자증권법과 자본시장법이 이날 시행돼요.", "The revised Electronic Securities Act and Capital Markets Act take effect.")}{" "}
          <a href="https://www.blockmedia.co.kr/archives/1134616" target="_blank" rel="noopener noreferrer">{t("블록미디어", "Blockmedia")}</a>
        </li>
      </ul>
      <p className="sub" style={{ fontSize: 12 }}>
        {t("2026-12-14 기준 공개 기사예요.", "Public news as of 2026-12-14; sources are Korean-language outlets.")}
      </p>
    </>
  );
}
