// /live/exchange · /live/defi · /live/wallet 오른쪽의 시나리오 판 (2026-12-20). 지갑 창을 사람이 눌러야 하므로 단추는 없다.
import { bi, type DemoScenario } from "./demo-scenarios";

export const SEPOLIA_NOTE = bi(
  "Try these by hand, because the wallet asks you, not the page. Everything runs on Sepolia with tokens that have no value.",
  "지갑이 묻는 일이라 손으로 해 봅니다. 모두 시험망 Sepolia에서 값이 없는 토큰으로 움직입니다.",
);
const WRONG_NODE: DemoScenario = {
  id: "5", title: bi("Use a wallet whose Sepolia is a private copy", "Sepolia가 개인 복사본을 가리키는 지갑 쓰기"),
  expect: bi("Nothing is sent, and the page says which RPC address to use.", "아무것도 보내지 않고, 어느 RPC 주소를 써야 하는지 알려 줍니다."),
};

export const EXCHANGE_SCENARIOS: DemoScenario[] = [
  { id: "1", title: bi("Look without a wallet", "지갑 없이 보기"), expect: bi("The price and both piles show, and typing an amount gives a quote.", "가격과 두 준비금이 보이고, 금액을 쓰면 견적이 나옵니다.") },
  { id: "2", title: bi("Get 1,000 test jUSD", "시험용 jUSD 1,000 받기"), expect: bi("The wallet asks once, and your jUSD goes up by 1,000.", "지갑이 한 번 묻고, 내 jUSD가 1,000 늘어납니다.") },
  { id: "3", title: bi("Buy JYVE", "JYVE 사기"), expect: bi("The wallet asks twice: to allow the amount, then to swap. Your JYVE goes up, and the price rises a little.", "지갑이 두 번 묻습니다. 금액을 허용하고, 그다음 교환합니다. 내 JYVE가 늘고 가격이 조금 오릅니다.") },
  { id: "4", title: bi("Run the simulation ① ② ④, then ① ② ③ ④", "시뮬레이션 ① ② ④, 그다음 ① ② ③ ④"), expect: bi("The first time the reserve falls below zero. The second time step ③ halts the bridge.", "첫 번째는 준비금이 0 아래로 내려가고, 두 번째는 ③에서 브리지가 멈춥니다.") },
  WRONG_NODE,
];
export const DEFI_SCENARIOS: DemoScenario[] = [
  { id: "1", title: bi("Press the practice buttons", "연습용 단추 눌러 보기"), expect: bi("A reward raises the value of a share, a loss lowers it, and a deposit leaves it alone.", "보상은 지분의 값을 올리고, 손실은 내리고, 입금은 그대로 둡니다.") },
  { id: "2", title: bi("Deposit 0.01 ETH", "0.01 ETH 맡기기"), expect: bi("You hold 0.01 jeETH, and the pool grows by the same amount.", "jeETH 0.01을 갖게 되고, 풀이 그만큼 늘어납니다.") },
  { id: "3", title: bi("Wrap, then unwrap", "감쌌다가 풀기"), expect: bi("jeETH becomes jweETH and comes back. The worth in ETH stays the same.", "jeETH가 jweETH가 됐다가 돌아옵니다. ETH로 친 값은 그대로입니다.") },
  { id: "4", title: bi("Request to withdraw", "출금 신청하기"), expect: bi("A line shows the time you can collect, 24 hours later. There is no button before that.", "24시간 뒤의 받을 수 있는 시각이 줄로 보입니다. 그전에는 받는 단추가 없습니다.") },
  WRONG_NODE,
];
export const WALLET_SCENARIOS: DemoScenario[] = [
  { id: "1", title: bi("Press the three examples", "예시 셋 눌러 보기"), expect: bi("One shows what leaves, one warns about an unlimited approval, and one says it would fail.", "하나는 나가는 양을, 하나는 한도 없는 허용을, 하나는 실패할 것을 알려 줍니다.") },
  { id: "2", title: bi("Preview a transfer", "보내기 전에 미리 보기"), expect: bi("The page shows what leaves and the gas. The wallet has not asked you anything yet.", "나가는 양과 가스가 보입니다. 지갑은 아직 아무것도 묻지 않았습니다.") },
  { id: "3", title: bi("Sign and send", "서명하고 보내기"), expect: bi("It works only after you tick the box. The balance drops by the amount and the gas.", "확인 칸을 눌러야 보낼 수 있습니다. 잔고가 금액과 가스만큼 줄어듭니다.") },
  { id: "4", title: bi("Change the amount after a preview", "미리 본 뒤 금액 고치기"), expect: bi("The old result disappears, and you have to preview again before you can send.", "앞의 결과가 사라지고, 다시 미리 봐야 보낼 수 있습니다.") },
  WRONG_NODE,
];
