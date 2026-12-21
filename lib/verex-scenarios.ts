// /live/verex 오른쪽의 시나리오 판: 사람이 손으로 해 보는 열 가지 (2026-12-20). 지갑 창을 사람이 눌러야 하므로 단추는 없다.
import { bi, type DemoScenario } from "./demo-scenarios";

export const VEREX_SCENARIOS: DemoScenario[] = [
  { id: "1", title: bi("Open Verex from the menu", "메뉴에서 Verex 열기"), expect: bi("The market list opens, and the address bar stays on this site.", "마켓 목록이 열리고, 주소창은 이 사이트 그대로입니다.") },
  { id: "2", title: bi("Open a market", "마켓 하나 열기"), expect: bi("The chart, the order book and the recent trades all show.", "차트, 호가창, 최근 거래가 모두 보입니다.") },
  { id: "3", title: bi("Connect MetaMask", "MetaMask 연결하기"), expect: bi("MetaMask asks once, and your address shows at the top.", "MetaMask가 한 번 묻고, 위쪽에 내 주소가 보입니다.") },
  { id: "4", title: bi("Get test jUSD", "시험용 jUSD 받기"), expect: bi("Your balance goes up by $1,000.", "잔고가 1,000달러 늘어납니다.") },
  { id: "5", title: bi("Place a limit buy below the price", "지금 값보다 낮게 지정가 매수"), expect: bi("The wallet asks for a signature, and the order appears under your open orders.", "지갑이 서명을 묻고, 주문이 내 미체결 주문에 나타납니다.") },
  { id: "6", title: bi("Cancel that order", "그 주문 취소하기"), expect: bi("The wallet asks for a signature again, and the order is gone.", "지갑이 다시 서명을 묻고, 주문이 사라집니다.") },
  { id: "7", title: bi("Buy at the price that fills now", "바로 체결되는 가격에 매수"), expect: bi("It fills at once, and Portfolio shows the position.", "바로 체결되고, 포트폴리오에 포지션이 보입니다.") },
  { id: "8", title: bi("Open this page while Verex is stopped", "Verex가 멈춘 동안 열기"), expect: bi("One message says Verex is not answering. The rest of the site works.", "Verex가 답하지 않는다는 안내 한 장이 보이고, 사이트의 나머지는 그대로 움직입니다.") },
  { id: "9", title: bi("Open every service from Home, Projects and the map", "홈, 프로젝트, 지도에서 서비스 모두 열기"), expect: bi("Each one opens on this site. None sends you to another address.", "모두 이 사이트 안에서 열립니다. 다른 주소로 보내는 것은 없습니다.") },
  { id: "10", title: bi("Open an old Verex address", "예전 Verex 주소 열기"), expect: bi("After the forward is turned on, it lands on the same screen here.", "넘겨 주기를 켠 뒤에는 이 사이트의 같은 화면으로 옵니다.") },
];
export const VEREX_SCENARIO_NOTE = bi(
  "Try these by hand, because the wallet asks you, not the page. Everything uses test tokens.",
  "지갑이 묻는 일이라 손으로 해 봅니다. 쓰는 돈은 모두 시험용 토큰입니다.",
);
