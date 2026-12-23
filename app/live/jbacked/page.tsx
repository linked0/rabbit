import DemoPage from "../_demo/DemoPage";
import { bi } from "@/lib/demo-scenarios";
import { SCENARIOS } from "@/lib/jbacked-scenarios";
import Console from "./Console";

// JBacked (/live/jbacked, 2026-12-22): 주식을 토큰으로 바꿔 주는 가상의 발행사. 스펙: alice docs/tasks/plan-rabbit-jbacked.md.
// 컨트랙트: jayverse-token contracts/src/backed-demo. 이름이 실제 회사와 비슷해서(JB-2) 맨 위에 가상이라고 적고 검색에 내보내지 않는다.
export const metadata = {
  title: "JBacked",
  description: "A local demo: a make-believe issuer that turns shares into tokens, one token for each share it holds.",
  robots: { index: false, follow: false },
};

export default function JBackedPage() {
  return (
    <DemoPage
      title={bi("JBacked", "JBacked")}
      sub={bi(
        "Make-believe: an issuer that turns shares into tokens, one jJAYX for each share of JAYX its custodian holds. JBacked, JBroker, JCustody, JYSE, the JAYX shares and the prices are all made up.",
        "가상의 회사입니다. 주식을 토큰으로 바꿔 주는 발행사로, 보관한 JAYX 한 주마다 jJAYX 하나를 발행합니다. JBacked도, JBroker도, JCustody도, JYSE도, JAYX 주식도, 가격도 모두 지어낸 것입니다.",
      )}
      how={[
        bi(
          "An approved client pays jUSD at the desk. JBroker, the broker, buys JAYX on JYSE and hands the shares to JCustody, the custodian, which reports how many it holds. The desk then issues one jJAYX for each share. Selling back works the other way round. JBroker trades only while JYSE is open, so an order placed on the weekend waits. Each of the three has its own page in the top menu.",
          "승인된 고객이 창구에 jUSD를 냅니다. 증권사인 JBroker가 JYSE에서 JAYX를 사서 수탁 기관인 JCustody에 넘기고, JCustody가 가진 주식 수를 알립니다. 그러면 창구가 한 주마다 jJAYX 하나를 발행합니다. 되팔 때는 거꾸로 갑니다. JBroker는 JYSE가 열려 있을 때만 거래해서, 주말에 낸 주문은 기다립니다. 세 회사 모두 상단 메뉴에 제 페이지가 있습니다.",
        ),
        bi(
          "The token keeps the promise in its own code: it refuses to mint more than the custodian's latest report, and a report older than an hour doesn't count. Real issuers leave that promise to the company, the custodian and the law. Code still can't see a real vault: if the report is false, the token is wrong too.",
          "토큰이 약속을 제 코드로 지킵니다. 수탁 기관이 마지막으로 알린 주식보다 많이 발행하지 않고, 한 시간이 지난 보고는 믿지 않습니다. 실제 발행사는 이 약속을 회사, 수탁 기관, 법에 맡깁니다. 그래도 코드는 진짜 금고를 볼 수 없습니다. 보고가 거짓이면 토큰도 틀립니다.",
        ),
        bi(
          "Dividends and splits change a multiplier, so every balance changes at once with nobody sending anything. A change is announced first and takes effect at a set time, so a split and the new multiplier can land at the same moment.",
          "배당과 분할은 배수를 바꿉니다. 그래서 아무도 보내지 않아도 모든 잔고가 한꺼번에 바뀝니다. 바뀔 배수는 먼저 알리고 정한 시각에 적용해서, 분할과 새 배수가 같은 순간에 맞춰질 수 있습니다.",
        ),
        bi(
          "Only approved wallets may use the desk, but anyone can hold and send the token. If the issuer fails, a Security Agent stops the desk, sells the shares and lets every holder claim the same amount per token.",
          "창구는 승인된 지갑만 쓸 수 있지만, 토큰을 갖고 보내는 건 누구나 됩니다. 발행사가 망하면 담보 관리인이 창구를 멈추고 주식을 팔아, 보유자마다 토큰 하나에 똑같은 금액을 받아 가게 합니다.",
        ),
      ]}
      fake={[
        [
          bi("Company", "회사"),
          bi("Made up. JBacked, JCustody, JYSE, JAYX and its prices are ours.", "지어낸 것입니다. JBacked, JCustody, JYSE, JAYX, 그 가격 모두 우리가 만들었습니다."),
          bi("A licensed issuer, often a company of its own that does nothing but issue and redeem.", "인가를 받은 발행사입니다. 발행과 상환만 하는 별도 회사인 경우가 많습니다."),
        ],
        [
          bi("Broker and exchange", "증권사와 거래소"),
          bi("JBroker, a server of its own inside this site, buys and sells at JYSE's official price, only while JYSE is open. The trade is a calculation.", "이 사이트 안에 따로 둔 서버인 JBroker가 JYSE의 공식 가격으로, JYSE가 열려 있을 때만 사고팝니다. 거래는 계산일 뿐입니다."),
          bi("A regulated broker buys real shares on a stock exchange.", "규제를 받는 증권사가 증권 거래소에서 진짜 주식을 삽니다."),
        ],
        [
          bi("Custodian", "수탁 기관"),
          bi("JCustody, a server of its own inside this site, counts the shares from JBroker's fills and is the only one that reports to the feed. There is no vault behind it.", "이 사이트 안에 따로 둔 서버인 JCustody가 JBroker의 체결로 주식을 세고, 피드에 알리는 유일한 곳입니다. 그 뒤에 금고는 없습니다."),
          bi("A regulated custodian holds the shares in an account kept apart for that one product, and is audited.", "규제를 받는 수탁 기관이 그 상품만을 위한 별도 계좌에 주식을 보관하고, 감사를 받습니다."),
        ],
        [
          bi("Token and desk", "토큰과 창구"),
          bi("Real contracts on a local test chain. Every mint, refusal and payment comes from them.", "로컬 시험용 체인에 올린 진짜 컨트랙트입니다. 발행, 거절, 지급이 모두 여기서 나옵니다."),
          bi("The same kind of contracts on a public chain, holding real money.", "같은 종류의 컨트랙트가 공개 체인에서 진짜 돈을 다룹니다."),
        ],
        [
          bi("Money and people", "돈과 사람"),
          bi("Fake. Anyone can mint this jUSD, and the clients, the issuer and the Security Agent are test accounts the page controls.", "가짜입니다. 이 jUSD는 누구나 찍을 수 있고, 고객, 발행사, 담보 관리인은 페이지가 움직이는 시험용 계정입니다."),
          bi("A stablecoin with a value, and people who don't trust each other.", "가치가 있는 스테이블코인을, 서로 믿지 않는 사람들이 씁니다."),
        ],
      ]}
      scenarios={SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
