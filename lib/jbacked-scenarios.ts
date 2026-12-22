// JBacked 데모의 시나리오 여덟 (jay, 2026-12-22: "go ahead with this plan after adding the scenario for that").
// 스펙: alice docs/tasks/plan-rabbit-jbacked.md 4절. 클라이언트에서도 읽는다. 회사도 주식도 가격도 지어낸 것이다.
import { bi, type DemoScenario } from "./demo-scenarios";

export const SCENARIOS: DemoScenario[] = [
  {
    id: "1",
    title: bi("Buy", "산다"),
    expect: bi("1,000 jUSD in, the broker buys 10 shares of JAYX at $100, the custodian reports 10, and the client gets 10 jJAYX.", "1,000 jUSD가 들어가고, 증권사가 JAYX 10주를 100달러에 사고, 수탁 기관이 10주를 알리고, 고객이 10 jJAYX를 받습니다."),
  },
  {
    id: "2",
    title: bi("Mint without shares", "주식 없이 발행"),
    expect: bi("The issuer tries to mint 5 more. The token refuses: there would be 15 tokens on 10 shares.", "발행사가 5개를 더 찍으려 합니다. 토큰 15개에 주식은 10주라서 토큰이 거절합니다."),
  },
  {
    id: "3",
    title: bi("Two markets", "두 시장"),
    expect: bi("A wallet that isn't approved is refused at the desk, but receives jJAYX from a holder without trouble.", "승인되지 않은 지갑은 창구에서 거절되지만, 다른 보유자에게서 jJAYX를 받는 데는 문제가 없습니다."),
  },
  {
    id: "4",
    title: bi("Sell back", "되판다"),
    expect: bi("4 jJAYX in, the broker sells 4 shares, 400 jUSD out. Supply and shares both fall to 6.", "4 jJAYX가 들어가고, 증권사가 4주를 팔고, 400 jUSD가 나옵니다. 토큰과 주식이 함께 6으로 줄어듭니다."),
  },
  {
    id: "5",
    title: bi("Weekend", "주말"),
    expect: bi("JYSE is closed, so an order waits at the desk. The token still moves between wallets. This is where Weekend Price begins.", "JYSE가 닫혀 있어 주문이 창구에서 기다립니다. 토큰은 지갑 사이를 계속 오갑니다. Weekend Price가 여기서 시작합니다."),
  },
  {
    id: "6",
    title: bi("Dividend", "배당"),
    expect: bi("$1 a share is reinvested at $100: the custodian buys first, then the multiplier goes from 1.00 to 1.01. 10 tokens become 10.1 with nobody doing anything.", "한 주에 1달러를 100달러짜리 주식에 다시 넣습니다. 수탁 기관이 먼저 사고, 배수가 1.00에서 1.01이 됩니다. 아무도 손대지 않아도 토큰 10개가 10.1개가 됩니다."),
  },
  {
    id: "7",
    title: bi("Split at the wrong moment", "때를 놓친 분할"),
    expect: bi("2-for-1: the price drops to $50. If the multiplier is late, a lender sees half the value and would liquidate a healthy loan. With the change scheduled for the same moment, nothing happens.", "1주가 2주가 되면서 가격이 50달러가 됩니다. 배수가 늦게 바뀌면 대출 서비스에는 담보가 반 토막으로 보여 멀쩡한 대출을 청산하게 됩니다. 같은 순간에 바뀌도록 예약하면 아무 일도 없습니다."),
  },
  {
    id: "8",
    title: bi("The issuer fails", "발행사가 망한다"),
    expect: bi("The Security Agent stops the desk, sells the shares at $95, and every holder claims the same $95 a token.", "담보 관리인이 창구를 멈추고 주식을 95달러에 팝니다. 모든 보유자가 토큰 하나에 똑같이 95달러를 받습니다."),
  },
];
