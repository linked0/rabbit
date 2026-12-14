import Link from "next/link";
import type { Lang } from "@/lib/i18n";
import { COMPARE2, FLOWS } from "../../stack/jayverse-scenarios";

// Payment Stack (jay, 2026-12-14: "can you add diagram in the tab named like what you think is proper").
// 에이전트 결제 프로토콜이 어느 층에 있고 어떻게 이어지는지 한 장으로. 그림은 jay 가 그린 판(UCP → AP2 → x402 → 체인,
// MPP → Tempo · Stripe, ACP → Stripe)에 에이전트를 얹은 것이다. 연결은 공개 문서 기준(2026-12-14): UCP 안의 AP2 는 Google
// UCP FAQ, AP2 의 x402 확장은 Coinbase 발표, Stripe 의 x402 · MPP 는 Stripe machine payments 문서, Stripe 의 AP2 지원은
// 찾지 못했다. **공개 페이지다** — jayverse.ts 머리말이 금하는 것은 여기도 넣지 않는다.
//
// 처음에는 Jayverse 지도 패널의 탭이었다. 같은 날 레일의 새 섹션 **Protocol Stacks** 로 옮겼다 (jay: "I want the Payment
// stack moved to some new title after Jayverse that will have other stack related this but having a broader concept and
// relations of relevant entities and protocol" → "I want more technical title because universe is so abstract").
// Jayverse 지도가 jay 의 시스템이라면 Protocol Stacks 는 그 바깥 — 프로토콜과 그 뒤의 회사들 — 이라서. 지도 탭이던
// x402 Combos · MPP Data · ACP Checkout 은 jay 의 칸을 켜는 흐름이라 지도에 남고, 여기서는 ?tab= 링크로 연다.
//
// 그림은 원래 패널 폭(440px, 안쪽 약 410px)에 맞춘 viewBox 410 이다. 페이지에서는 .pstack 이 폭을 잡는다. 색은 CSS 변수라 밝은 ·
// 어두운 테마를 따른다. 에이전트가 직접 부르는 선은 --jv-call(파랑) — --accent 는 이 테마에서 글자색과 같아 프로토콜 사이 선과
// 구별되지 않는다.

const BW = 92; // 칸 너비
const BH = 40; // 칸 높이
const COL = [55, 155, 258, 360]; // 칸 가운데: x402 · 체인 | UCP · AP2 | MPP | ACP
const ROW = { agent: 6, checkout: 70, proof: 140, pay: 210, money: 280 } as const; // 칸 위쪽

type Box = { x: number; y: number; w?: number; title: [string, string]; sub: [string, string] };

// Jayverse 지도에서 이어 볼 탭 — 이름은 지도 탭과 같은 곳(jayverse-scenarios.ts)에서 가져온다.
const MAP_TABS = [
  { id: "compare2", label: COMPARE2.tabLabel },
  ...FLOWS.filter((f) => f.id === "flow-mpp" || f.id === "flow-acp").map((f) => ({ id: f.id, label: f.tabLabel ?? f.id })),
];

export default function PaymentStack({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const L = (p: [string, string]) => (lang === "ko" ? p[0] : p[1]);

  const boxes: Box[] = [
    { x: COL[1], y: ROW.checkout, title: ["UCP", "UCP"], sub: ["체크아웃", "Checkout"] },
    { x: COL[3], y: ROW.checkout, title: ["ACP", "ACP"], sub: ["체크아웃", "Checkout"] },
    { x: COL[1], y: ROW.proof, title: ["AP2", "AP2"], sub: ["승인 증명", "Approval proof"] },
    { x: COL[0], y: ROW.pay, title: ["x402", "x402"], sub: ["402 결제", "402 payment"] },
    { x: COL[2], y: ROW.pay, title: ["MPP", "MPP"], sub: ["402 결제", "402 payment"] },
    { x: COL[0], y: ROW.money, title: ["체인", "Chain"], sub: ["USDC · jUSD", "USDC · jUSD"] },
    { x: 180, y: ROW.money, w: 90, title: ["Tempo", "Tempo"], sub: ["USDC", "USDC"] },
    { x: 330, y: ROW.money, w: 150, title: ["Stripe → 카드망", "Stripe → cards"], sub: ["카드 토큰 청구", "charges the card token"] },
  ];
  const bottom = (r: keyof typeof ROW) => ROW[r] + BH;

  return (
    <>
      <p>
        {t(
          "에이전트가 무언가를 살 때 쓰는 프로토콜은 층마다 하는 일이 달라요. 위에서 무엇을 살지 정하고, 가운데서 사용자가 승인했다는 걸 증명하고, 아래에서 돈을 옮겨요. 위 두 층은 고를 수 있는 층이라, 쓸 때마다 내는 요청은 에이전트가 x402나 MPP를 바로 불러요.",
          "The protocols an agent uses to buy something each do a different job, layer by layer. The top decides what to buy, the middle proves the user approved it, and the bottom moves the money. The top two layers are optional: for pay-per-use requests the agent calls x402 or MPP directly.",
        )}
      </p>

      <svg viewBox="0 0 410 326" className="jv-stack-svg" role="img"
        aria-label={t(
          "에이전트 결제 층: 에이전트가 UCP와 ACP로 쇼핑하고, x402와 MPP를 바로 부른다. UCP는 AP2를 거쳐 x402로, x402는 체인으로, MPP는 Tempo와 Stripe 카드망으로, ACP는 Stripe 카드망으로 바로 간다.",
          "Agent payment layers: the agent shops through UCP and ACP and calls x402 and MPP directly. UCP goes through AP2 to x402, x402 settles on chain, MPP goes to Tempo and to Stripe's card networks, and ACP goes straight to Stripe's card networks.",
        )}>
        {/* 에이전트가 직접 부르는 선 (강조색) */}
        <g stroke="var(--jv-call)" strokeWidth={1.8} fill="none">
          <line x1={COL[1]} y1={bottom("agent")} x2={COL[1]} y2={ROW.checkout} />
          <line x1={COL[3]} y1={bottom("agent")} x2={COL[3]} y2={ROW.checkout} />
          <line x1={30} y1={bottom("agent")} x2={30} y2={ROW.pay} />
          <line x1={280} y1={bottom("agent")} x2={280} y2={ROW.pay} />
        </g>
        <g fontSize={10} fontWeight={600} fill="var(--jv-call)">
          <text x={COL[1] + 6} y={61}>{t("쇼핑", "shop")}</text>
          <text x={COL[3] + 6} y={61}>{t("쇼핑", "shop")}</text>
          <text x={36} y={162}>{t("쓸 때마다", "pay per")}</text>
          <text x={36} y={175}>{t("결제", "use")}</text>
          <text x={274} y={162} textAnchor="end">{t("쓸 때마다", "pay per")}</text>
          <text x={274} y={175} textAnchor="end">{t("결제", "use")}</text>
        </g>

        {/* 프로토콜 사이의 연결 */}
        <g stroke="var(--text)" strokeWidth={1.6} fill="none">
          <line x1={COL[1]} y1={bottom("checkout")} x2={COL[1]} y2={ROW.proof} />
          <line x1={125} y1={bottom("proof")} x2={75} y2={ROW.pay} />
          <line x1={190} y1={bottom("proof")} x2={235} y2={ROW.pay} strokeDasharray="5 4" />
          <line x1={COL[0]} y1={bottom("pay")} x2={COL[0]} y2={ROW.money} />
          <line x1={230} y1={bottom("pay")} x2={190} y2={ROW.money} />
          <line x1={290} y1={bottom("pay")} x2={300} y2={ROW.money} />
          <line x1={COL[3]} y1={bottom("checkout")} x2={COL[3]} y2={ROW.money} />
        </g>
        <g fontSize={10} fill="var(--muted)">
          {/* UCP 안의 AP2 는 결제 핸들러가 아니라 체크아웃 확장이다(ucp.dev "AP2 Mandates" extension) — 그래서 "AP2 확장" */}
          <text x={COL[1] + 6} y={122}>{t("AP2 확장", "AP2 extension")}</text>
          <text x={COL[1] + 6} y={134}>{t("(선택)", "(optional)")}</text>
          <text x={110} y={204}>{t("공식 확장", "official")}</text>
          <text x={226} y={194}>{t("이론상", "on paper")}</text>
          <text x={354} y={158} textAnchor="end">{t("AP2 · MPP를", "skips AP2")}</text>
          <text x={354} y={171} textAnchor="end">{t("거치지 않음", "and MPP")}</text>
          <text x={205} y={268} textAnchor="end">USDC</text>
          <text x={306} y={268}>{t("카드", "card")}</text>
        </g>

        {/* 에이전트 */}
        <rect x={9} y={ROW.agent} width={397} height={38} rx={9} fill="var(--panel)" stroke="var(--jv-call)" strokeWidth={1.8} />
        <text x={205} y={ROW.agent + 16} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="var(--text)">{t("에이전트", "Agent")}</text>
        <text x={205} y={ROW.agent + 30} textAnchor="middle" fontSize={10} fill="var(--muted)">{t("사용자 대신 사고 값을 내요", "shops and pays for the user")}</text>

        {boxes.map((b) => {
          const w = b.w ?? BW;
          return (
            <g key={`${b.x}-${b.y}`}>
              <rect x={b.x - w / 2} y={b.y} width={w} height={BH} rx={8} fill="var(--panel)" stroke="var(--border)" strokeWidth={1.4} />
              <text x={b.x} y={b.y + 16} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="var(--text)">{L(b.title)}</text>
              <text x={b.x} y={b.y + 31} textAnchor="middle" fontSize={10} fill="var(--muted)">{L(b.sub)}</text>
            </g>
          );
        })}
      </svg>

      <div className="jv-legend" style={{ marginTop: 4 }}>
        <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--jv-call)" strokeWidth="1.8" /></svg>{t("에이전트가 직접 부름", "the agent calls it")}</span>
        <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--text)" strokeWidth="1.6" /></svg>{t("공식 연결", "official link")}</span>
        <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--text)" strokeWidth="1.6" strokeDasharray="5 4" /></svg>{t("이론상 가능, 아직 표준 없음", "possible on paper, no standard yet")}</span>
      </div>

      <table className="jv-table jv-stack-table">
        <thead><tr><th>{t("층", "Layer")}</th><th>{t("답하는 질문", "Question it answers")}</th><th>{t("프로토콜", "Protocols")}</th></tr></thead>
        <tbody>
          <tr>
            <td><strong>{t("체크아웃", "Checkout")}</strong></td>
            <td>{t("무엇을, 얼마에, 어디로 보내 사나?", "What are we buying, at what price, sent where?")}</td>
            <td>{t("UCP(Google + Shopify), ACP(OpenAI + Stripe)", "UCP (Google + Shopify), ACP (OpenAI + Stripe)")}</td>
          </tr>
          <tr>
            <td><strong>{t("승인 증명", "Approval proof")}</strong></td>
            <td>{t("사용자가 정말 승인했나?", "Did the user really approve this?")}</td>
            <td>{t("AP2: 사용자가 서명한 mandate", "AP2: a mandate the user signed")}</td>
          </tr>
          <tr>
            <td><strong>{t("권한", "Permission")}</strong></td>
            <td>{t("에이전트가 얼마까지 가져갈 수 있나?", "How much may the agent take?")}</td>
            <td>{t("체인에서는 ERC-7715 · 7710(그림에는 없고 x402 Combos 에 있어요). 카드 쪽에는 표준이 없어요", "On chain, ERC-7715 and 7710 (not drawn here; see x402 Combos). No standard on the card side")}</td>
          </tr>
          <tr>
            <td><strong>{t("결제", "Payment")}</strong></td>
            <td>{t("돈이 어떻게 움직이나?", "How does the money move?")}</td>
            <td>{t("x402(체인의 스테이블코인), MPP(카드, 또는 Tempo 의 USDC)", "x402 (stablecoins on chain), MPP (card, or USDC on Tempo)")}</td>
          </tr>
        </tbody>
      </table>

      <ul className="jv-combo-lead">
        <li>{t("402는 HTTP 상태 코드예요. x402와 MPP는 그 위에 따로 만든 형제 프로토콜이고, 헤더로 구별해요(x402는 PAYMENT-REQUIRED, MPP는 WWW-Authenticate: Payment). 결제 한 건에는 둘 중 하나만 써요.", "402 is an HTTP status code. x402 and MPP are sibling protocols built on it, told apart by their headers (PAYMENT-REQUIRED for x402, WWW-Authenticate: Payment for MPP). A single payment uses one or the other.")}</li>
        <li>{t("ACP는 AP2도 MPP도 거치지 않아요. complete 호출에 담은 Shared Payment Token을 Stripe가 바로 청구해요. MPP의 카드 수단과 같은 토큰이지만 402 단계는 없어요.", "ACP goes through neither AP2 nor MPP. Stripe charges the Shared Payment Token sent in the complete call. It's the same token MPP's card method uses, but with no 402 step.")}</li>
        <li>{t("UCP는 결제 수단을 결제 핸들러로 끼워 써요. Stripe(카드 · Apple Pay), Google Pay처럼 제공자마다 핸들러를 따로 내놓고, 이걸 쓰면 AP2 없이 카드로 내요(그림에는 없어요). AP2는 핸들러가 아니라 체크아웃에 사용자가 서명한 mandate를 붙이는 UCP 확장이에요. ACP에는 이런 자리가 없고, 결제는 늘 Shared Payment Token이에요.", "UCP plugs payment methods in as payment handlers. Each provider, such as Stripe (cards, Apple Pay) or Google Pay, publishes its own handler, and using one pays by card without AP2 (not drawn here). AP2 isn't a handler: it's a UCP extension that attaches a mandate the user signed to the checkout. ACP has no such slot; it always pays with a Shared Payment Token.")}</li>
        <li>{t("Stripe의 AP2 지원은 공개 자료에서 찾지 못했어요. 카드 쪽의 안전장치는 토큰의 한도(판매자 · 금액 · 만료), 사용자의 확인, Stripe의 검사예요.", "We found no public sign that Stripe supports AP2. On the card side the safeguards are the token's limits (seller, amount, expiry), the user's confirmation and Stripe's own checks.")}</li>
      </ul>

      <p style={{ fontSize: 12 }}>
        {t("Jayverse 지도에서 이어 보기: ", "Continue on the Jayverse map: ")}
        {MAP_TABS.map((m, i) => (
          <span key={m.id}>
            {i > 0 && " · "}
            <Link href={`/live/stack?s=jayverse&tab=${m.id}`} className="jv-link">→ {m.label}</Link>
          </span>
        ))}
      </p>
      <p className="sub" style={{ fontSize: 12 }}>
        {t("2026-12-14 기준 공개 문서: ", "Public docs as of 2026-12-14: ")}
        <a href="https://developers.google.com/merchant/ucp/faq" target="_blank" rel="noopener noreferrer">UCP FAQ</a>
        {" · "}
        <a href="https://ucp.dev/latest/specification/ap2-mandates" target="_blank" rel="noopener noreferrer">{t("UCP AP2 확장", "UCP AP2 extension")}</a>
        {" · "}
        <a href="https://ap2-protocol.org/" target="_blank" rel="noopener noreferrer">AP2</a>
        {" · "}
        <a href="https://www.agenticcommerce.dev/docs/reference/checkout" target="_blank" rel="noopener noreferrer">ACP</a>
        {" · "}
        <a href="https://docs.stripe.com/payments/machine" target="_blank" rel="noopener noreferrer">{t("Stripe machine payments(MPP · x402)", "Stripe machine payments (MPP, x402)")}</a>
      </p>
    </>
  );
}
