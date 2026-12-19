import { bi } from "@/lib/demo-scenarios";
import { WEEKEND_SCENARIOS } from "@/lib/weekend-scenarios";
import DemoPage from "../_demo/DemoPage";
import Console from "./Console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Weekend Price" };

// 주말에 주식 토큰의 값을 무엇으로 볼까 (2026-12-19). 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md E부.
export default function WeekendPage() {
  return (
    <DemoPage
      title={bi("Weekend Price", "Weekend Price")}
      sub={bi("Five ways to price a stock token while the stock market is closed, on the same loan. All prices are made up.", "주식 시장이 닫힌 주말에 주식 토큰의 값을 정하는 다섯 가지 규칙을 같은 대출에 돌려 봅니다. 가격은 모두 지어낸 것입니다.")}
      how={[
        bi("A stock token trades all weekend, but the stock’s official price stops on Friday at 20:00 in New York and comes back on Sunday at 20:00. A lender that holds the token as collateral has to choose a price for those 48 hours.", "주식 토큰은 주말에도 거래되지만, 주식의 공식 가격은 뉴욕 시간 금요일 20시에 멈췄다가 일요일 20시에 돌아옵니다. 토큰을 담보로 잡은 대출 기관은 그 48시간 동안 쓸 가격을 골라야 합니다."),
        bi("Here one loan goes through four weekends under five rules. It is liquidated when the collateral price falls 5% under Friday’s close. Then the official price comes back and shows whether that was right. A token price can liquidate only after the token has traded $1M that weekend. Until then it only warns.", "이 데모에서는 대출 하나가 다섯 규칙 아래에서 네 번의 주말을 지냅니다. 담보 가격이 금요일 종가보다 5% 낮아지면 청산되고, 공식 가격이 돌아오면 그 청산이 맞았는지 드러납니다. 토큰 가격으로 청산하려면 그 주말에 토큰이 100만 달러어치 거래되어야 하고, 그 전에는 경고만 합니다."),
      ]}
      fake={[
        [bi("The stock", "주식"), bi("JAYX, an imaginary stock that closes at $100", "종가가 100달러인 가상의 주식 JAYX"), bi("Stock tokens such as SPYx and NVDAx", "SPYx, NVDAx 같은 주식 토큰")],
        [bi("The prices", "가격"), bi("Typed in by hand, shaped after real cases. The official one is published by JYSE, our make-believe exchange", "실제 사례의 모양을 본떠 손으로 적은 숫자. 공식 가격은 지어낸 거래소 JYSE가 냄"), bi("An official feed, token trades and stock futures", "공식 가격 피드, 토큰 거래, 주식 선물")],
        [bi("The lender", "대출 기관"), bi("A short calculation in this site. No contract and no money", "이 사이트 안의 짧은 계산. 컨트랙트도 돈도 없음"), bi("Lending contracts such as Aave", "Aave 같은 대출 컨트랙트")],
        [bi("The results", "결과"), bi("They show how the rules differ, not how often each one is right", "규칙이 서로 어떻게 다른지를 보여 줄 뿐, 얼마나 자주 맞는지는 알 수 없음"), bi("Needs many real weekends", "실제 주말 여러 번의 기록이 필요함")],
      ]}
      scenarios={WEEKEND_SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
