// JBacked 데모의 시나리오 여덟 (jay, 2026-12-22: "go ahead with this plan after adding the scenario for that").
// 스펙: alice docs/tasks/plan-rabbit-jbacked.md 4절. 클라이언트에서도 읽는다. 회사도 주식도 가격도 지어낸 것이다.
import { bi, type Bi, type DemoScenario } from "./demo-scenarios";

export const SCENARIOS: DemoScenario[] = [
  {
    id: "1",
    title: bi("Buy", "산다"),
    expect: bi("1,000 jUSD in, JBroker (the broker) buys 10 shares of JAYX at $100, JCustody (the custodian) reports 10, and the client gets 10 jJAYX.", "1,000 jUSD가 들어가고, 증권사인 JBroker가 JAYX 10주를 100달러에 사고, 수탁 기관인 JCustody가 10주를 알리고, 고객이 10 jJAYX를 받습니다."),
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
    expect: bi("The Security Agent sells the shares at $95 and stops the desk, and every holder claims the same $95 a token.", "담보 관리인이 주식을 95달러에 팔고 창구를 멈춥니다. 모든 보유자가 토큰 하나에 똑같이 95달러를 받습니다."),
  },
];

/// 시나리오 7의 대출 서비스. 체인에는 없고 이 계산뿐이다: 600 jUSD 를 빌려 주고, 담보의 값이 빌린 돈의 125% 아래로 내려가면 청산한다.
export const LOAN_JUSD = 600;
export const LIQUIDATE_BELOW_PCT = 125;
/// 시나리오 6의 배당(한 주에 달러)과 시나리오 8에서 담보 관리인이 주식을 파는 가격(달러).
export const DIVIDEND = 1;
export const FIRE_SALE = 95;

export type OrderView = {
  id: number;
  kind: "buy" | "sell";
  status: "open" | "done" | "cancelled";
  /// 낸 jUSD(산다) 또는 받은 jUSD(되판다), jUSD 의 가장 작은 단위.
  jusd: string;
  /// 받은 토큰(산다) 또는 맡긴 토큰(되판다), 소수 열여덟 자리.
  tokens: string;
  openedAt: number;
  cancelableAt: number;
};
export type HolderView = { tokens: string; units: string; claimable: string; approved: boolean };
export type DeskView = {
  desk: string;
  /// 토큰의 총량, 수탁 기관이 마지막으로 알린 주식 수(둘 다 소수 열여덟 자리)와 그 시각(초).
  supply: string;
  shares: string;
  reportedAt: number;
  covered: boolean;
  /// 지금의 배수와 예약된 배수(소수 열여덟 자리, 1e18 이 1.00)와 그 시각.
  multiplier: string;
  nextMultiplier: string;
  nextActiveAt: number;
  /// 주문을 기다리며 창구가 들고 있는 jUSD.
  held: string;
  defaulted: boolean;
  proceeds: string;
  client: HolderView;
  outsider: HolderView;
  orders: OrderView[];
  /// 체인의 마지막 블록 시각(초).
  chainTime: number;
};
export type BrokerView = { open: boolean; session: string; price: number; asOf: string };
/// problem 은 체인이 꺼졌거나 배포가 안 된 때의 DemoError 코드. yours 가 null 이면 페이지의 창구가 아직 없다.
export type JBackedState =
  | { problem: string }
  | { problem?: undefined; yours: DeskView | null; scenario: DeskView | null; broker: BrokerView; custodyLost: boolean };

const fmt = (x: string | bigint, decimals: number, places: number) => {
  const n = Number(BigInt(x)) / 10 ** decimals;
  return n.toLocaleString("en-US", { maximumFractionDigits: places, minimumFractionDigits: 0 });
};
/// 토큰과 주식(소수 열여덟 자리)을 사람이 읽게. 소수 넷째 자리까지.
export const tok = (x: string | bigint) => fmt(x, 18, 4);
/// jUSD(소수 여섯 자리)를 사람이 읽게. 소수 둘째 자리까지.
export const usd = (x: string | bigint) => fmt(x, 6, 2);
/// 배수(1e18 이 1.00)를 사람이 읽게.
export const times = (x: string | bigint) => (Number(BigInt(x)) / 1e18).toFixed(2);

/// 컨트랙트가 거절한 이유를 사람의 말로. 키는 에러 이름이다.
export const WHY: Record<string, Bi> = {
  NotCovered: bi("Refused by the token: the custodian hasn't reported enough shares to cover that many tokens.", "토큰이 거절했습니다. 수탁 기관이 알린 주식이 그만큼의 토큰을 받쳐 주지 못합니다."),
  StaleReport: bi("Refused by the token: the custodian's last report is more than an hour old.", "토큰이 거절했습니다. 수탁 기관의 마지막 보고가 한 시간이 넘었습니다."),
  WalletNotApproved: bi("Refused: only approved wallets may use the desk. Anyone may still hold and send the token.", "거절: 창구는 승인된 지갑만 쓸 수 있습니다. 토큰을 갖고 보내는 건 누구나 됩니다."),
  DeskStopped: bi("Refused: the issuer has failed and the desk is stopped. Holders can only claim now.", "거절: 발행사가 망해서 창구가 멈췄습니다. 이제는 돌려받기만 할 수 있습니다."),
  TooEarly: bi("Not yet: the issuer still has time to answer this order. Try again after the time shown.", "아직입니다. 발행사가 이 주문에 답할 시간이 남았습니다. 적힌 시각 뒤에 다시 해 주세요."),
  NotOpen: bi("That order is already closed.", "이미 끝난 주문입니다."),
  NothingToClaim: bi("This wallet holds no jJAYX, so there is nothing to claim.", "이 지갑에는 jJAYX가 없어서 돌려받을 것이 없습니다."),
  NotDefaulted: bi("Claims open only after the issuer fails.", "돌려받기는 발행사가 망한 뒤에만 열립니다."),
  NotEnoughUnits: bi("Refused: the client doesn't hold that many jJAYX.", "거절: 고객에게 jJAYX가 그만큼 없습니다."),
  ERC20InsufficientAllowance: bi("Refused: the desk wasn't allowed to take that many tokens.", "거절: 창구가 그만큼의 토큰을 가져가도록 허락받지 못했습니다."),
  ZeroUnits: bi("That amount is too small to mint.", "발행하기에는 너무 작은 양입니다."),
  ZeroAmount: bi("Enter an amount above zero.", "0보다 큰 양을 넣어 주세요."),
  EnforcedPause: bi("The token is paused.", "토큰이 멈춰 있습니다."),
  AddressFrozen: bi("That wallet is frozen.", "동결된 지갑입니다."),
  BrokerClosed: bi("JYSE is closed for the weekend, so the broker can't buy or sell now.", "주말이라 JYSE가 닫혀서 증권사가 지금은 사고팔 수 없습니다."),
  NoDesk: bi("Open the desk first.", "먼저 창구를 열어 주세요."),
  CustodyLost: bi("JCustody's server restarted and lost its records, but the chain still shows its last report. Press Start again for a new desk.", "JCustody의 서버가 다시 켜지면서 장부를 잃었는데, 체인에는 마지막 보고가 남아 있습니다. 다시 시작을 눌러 새 창구를 열어 주세요."),
  SameFill: bi("Refused by JCustody: it has already counted the shares of that JBroker fill.", "JCustody가 거절했습니다. 그 JBroker 체결의 주식은 이미 셌습니다."),
  UnknownFill: bi("Refused by JCustody: JBroker has no record of that fill.", "JCustody가 거절했습니다. JBroker에 그런 체결이 없습니다."),
  NotHeld: bi("Refused by JCustody: it doesn't hold that many shares.", "JCustody가 거절했습니다. 그만큼의 주식을 갖고 있지 않습니다."),
  BadAmount: bi("Enter a number up to 1,000,000 with at most six decimals.", "1,000,000 이하의 숫자를 소수점 아래 여섯 자리까지 넣어 주세요."),
};
