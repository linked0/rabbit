import CompanyPage from "../_company/CompanyPage";
import { bi } from "@/lib/demo-scenarios";
import Broker from "./Broker";

// JBroker (/jbroker) — 상단 메뉴에 있는 지어낸 증권사 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E2).
// 서버는 lib/jbroker.ts 와 /api/jbroker. JBacked 의 주문을 받아 JYSE 의 공식 가격으로 JAYX 를 사고팔고, 산 주식은 JCustody 에 넘긴다.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "JBroker (make-believe broker)",
  description: "A make-believe stock broker for testing. It buys and sells made-up shares for JBacked.",
  robots: { index: false, follow: false },
};

export default function JBrokerPage() {
  return (
    <CompanyPage
      name="JBroker"
      notice={bi("It trades made-up shares at made-up prices, for a made-up issuer. It has no link to any real broker.", "지어낸 주식을 지어낸 가격으로, 지어낸 발행사를 위해 사고팝니다. 실제 증권사와는 관계가 없습니다.")}
      sub={bi("A stock broker. It buys and sells JAYX on JYSE for JBacked, the issuer of jJAYX.", "증권사입니다. jJAYX의 발행사인 JBacked를 위해 JYSE에서 JAYX를 사고팝니다.")}
      how={[
        bi(
          "When a client pays jUSD at JBacked's desk, JBacked sends the order here. JBroker buys JAYX at JYSE's official price and hands the shares to JCustody, the custodian. Only then does JBacked issue the tokens. Selling back runs the other way: JBroker sells, and JCustody gives the shares up.",
          "고객이 JBacked의 창구에 jUSD를 내면, JBacked가 그 주문을 여기로 보냅니다. JBroker는 JYSE의 공식 가격으로 JAYX를 사서 수탁 기관인 JCustody에 넘기고, 그다음에야 JBacked가 토큰을 발행합니다. 되팔 때는 거꾸로 갑니다. JBroker가 팔고, JCustody가 주식을 내줍니다.",
        ),
        bi(
          "JBroker trades only while JYSE is open: 24 hours on weekdays, never on the weekend. An order placed on the weekend waits here until JYSE opens again. Every fill has a number, and JCustody counts each number only once, so the same purchase can't back tokens twice.",
          "JBroker는 JYSE가 열려 있을 때만 거래합니다. 평일에는 24시간이고 주말에는 쉽니다. 주말에 들어온 주문은 JYSE가 다시 열릴 때까지 여기서 기다립니다. 체결마다 번호가 있고 JCustody는 한 번호를 한 번만 세므로, 같은 매수가 토큰을 두 번 받쳐 줄 수 없습니다.",
        ),
        bi(
          "In the real world a regulated broker buys real shares on a stock exchange and settles them into the custodian's account a day later. Here the trade is a calculation, the orders live in the server's memory, and a restart clears them.",
          "실제로는 규제를 받는 증권사가 증권거래소에서 진짜 주식을 사고, 하루쯤 뒤에 수탁 기관의 계좌로 결제합니다. 여기서는 거래가 계산일 뿐이고, 주문은 서버의 메모리에 있어서 서버가 다시 켜지면 사라집니다.",
        ),
      ]}
      links={[
        { href: "/jyse", label: bi("JYSE, where the share trades", "주식을 사고파는 JYSE") },
        { href: "/jcustody", label: bi("JCustody, which keeps the shares", "주식을 보관하는 JCustody") },
        { href: "/live/jbacked", label: bi("JBacked, which issues the token", "토큰을 발행하는 JBacked") },
      ]}
    >
      <Broker />
    </CompanyPage>
  );
}
