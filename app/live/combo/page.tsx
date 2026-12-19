import DemoPage from "../_demo/DemoPage";
import { bi } from "@/lib/demo-scenarios";
import { SCENARIOS } from "@/lib/combo-scenarios";
import Console from "./Console";

// Combo Vault (/live/combo, 2026-12-19): 여러 결과를 묶은 베팅에 공개된 공식으로 값을 매기는 볼트.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md D부. 컨트랙트: jayverse-token contracts/src/combo-demo.
export const metadata = {
  title: "Combo Vault",
  description: "A local demo: a vault that prices multi-leg bets by published math and shows its edge on every ticket.",
};

export default function ComboPage() {
  return (
    <DemoPage
      title={bi("Combo Vault", "콤보 볼트")}
      sub={bi(
        "A vault that sells bets on several outcomes at once. It prices them by published math and shows its edge on every ticket.",
        "여러 결과를 한꺼번에 맞히는 베팅을 파는 볼트입니다. 공개된 공식으로 값을 매기고, 티켓마다 엣지를 보여 줍니다.",
      )}
      how={[
        bi(
          "An LP puts jUSD into the vault. A bettor picks two to four legs and a stake, and the ticket pays only if every leg ends in yes. The contract alone sets the price, and anyone can read the same numbers before buying.",
          "LP가 볼트에 jUSD를 넣습니다. 베팅하는 사람은 레그를 두 개에서 네 개까지 고르고 돈을 겁니다. 레그가 모두 맞아야 당첨금을 받습니다. 값은 컨트랙트만 정하고, 누구나 사기 전에 같은 숫자를 읽을 수 있습니다.",
        ),
        bi(
          "Fair chance = the legs' chances multiplied. Payout = stake ÷ (fair chance × (1 + edge)). The edge is 1.5% in an empty vault and rises in a straight line with what the vault would owe if every open ticket won, up to 19% at the limit. The limit is half of the LP's funds, and a ticket that would pass it is refused.",
          "공정 확률은 레그의 확률을 곱한 값이고, 당첨금은 건 돈 ÷ (공정 확률 × (1 + 엣지))입니다. 엣지는 볼트가 비어 있을 때 1.5%이고, 열린 티켓이 모두 당첨되면 줘야 할 돈에 비례해 올라 한도에서 19%가 됩니다. 한도는 LP 자금의 절반이며, 한도를 넘기는 티켓은 거절합니다.",
        ),
        bi(
          "A ticket adds to what the vault owes while it is being priced. So the edge is charged along the way, and the ticket shows the average, which is the edge at the middle of the ticket. One large ticket pays the same as ten small ones, so splitting a bet gains nothing. The payout is rounded down, in the vault's favour.",
          "티켓을 파는 동안에도 볼트가 줄 돈은 늘어납니다. 그래서 엣지를 늘어나는 만큼 조금씩 올려 매기고, 티켓에는 그 평균인 티켓 한가운데의 엣지를 적습니다. 크게 한 장을 사나 작게 열 장으로 나눠 사나 당첨금이 같아서, 쪼개 사도 이득이 없습니다. 당첨금의 끝자리는 볼트에 유리하게 버립니다.",
        ),
        bi(
          "The 1.5% and the 19% come from an article's example, and the straight line between them is ours. An LP can lose money here, as in the real thing.",
          "1.5%와 19%는 어느 글에 나온 예시이고, 그 사이의 직선은 우리가 정했습니다. 실제와 마찬가지로 LP는 돈을 잃을 수 있습니다.",
        ),
      ]}
      fake={[
        [
          bi("Markets", "마켓"),
          bi("Fake. Five made-up questions in our own contract. We move the chances and decide the results.", "가짜입니다. 우리 컨트랙트에 지어낸 질문 다섯 개가 있고, 확률과 결과도 우리가 정합니다."),
          bi("A prediction market with its own traders, and an oracle that reports the results.", "사람들이 거래하는 예측 시장이 확률을 정하고, 오라클이 결과를 알려 줍니다."),
        ],
        [
          bi("Vault", "볼트"),
          bi("A real contract on a local test chain. Every price, refusal and payment comes from it.", "로컬 시험용 체인에 올린 진짜 컨트랙트입니다. 값과 거절과 지급이 모두 여기서 나옵니다."),
          bi("The same kind of contract, after an audit, with other people's money in it.", "같은 종류의 컨트랙트에 감사를 거친 뒤 다른 사람들의 돈을 맡습니다."),
        ],
        [
          bi("Money and people", "돈과 사람"),
          bi("Fake. Anyone can mint this jUSD, and the LP and the bettor are test accounts that the page controls.", "가짜입니다. 이 jUSD는 누구나 찍을 수 있고, LP와 베팅하는 사람은 페이지가 움직이는 시험용 계정입니다."),
          bi("A stablecoin with a value, and people who don't trust each other.", "가치가 있는 스테이블코인을, 서로 믿지 않는 사람들이 씁니다."),
        ],
        [
          bi("Linked outcomes", "얽힌 결과"),
          bi("Each market has a group number, and the vault never combines two from one group.", "마켓마다 그룹 번호가 있고, 같은 그룹에서는 하나만 고를 수 있습니다."),
          bi("Outcomes are rarely fully independent, and judging how they are linked is the hard part.", "완전히 독립인 결과는 드물고, 얼마나 얽혀 있는지 판단하는 일이 가장 어렵습니다."),
        ],
      ]}
      scenarios={SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
