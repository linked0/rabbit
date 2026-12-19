import DemoPage from "../_demo/DemoPage";
import { bi } from "@/lib/demo-scenarios";
import { BRIDGE_SCENARIOS } from "@/lib/bridge-scenarios";
import Console from "./Console";

// Bridge & Swap (/live/bridge) — 로컬 체인 두 개 사이에서 jUSD 를 보내고 건너편 Uniswap 에서 바꾸는 데모 (jay, 2026-12-19).
// 컨트랙트의 인터페이스는 체인링크 CCIP 의 것이고, 메시지를 나르는 쪽은 우리가 흉내 낸다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md A부. 컨트랙트는 jayverse-token 의 contracts/src/bridge-demo/.
export const metadata = {
  title: "Bridge & Swap",
  description: "A local demo: send jUSD from one chain with an instruction, and have it swapped on Uniswap on the other.",
};

export default function BridgePage() {
  return (
    <DemoPage
      title={bi("Bridge & Swap", "Bridge & Swap")}
      sub={bi(
        "Send jUSD from one chain with an instruction. On the other chain it is swapped to WETH on Uniswap and paid to you.",
        "한 체인에서 jUSD를 보내면서 할 일을 함께 적습니다. 다른 체인에 도착하면 Uniswap에서 WETH로 바꿔 나에게 줍니다.",
      )}
      how={[
        bi(
          "On chain A you give jUSD to a sender contract, with the least WETH you would accept. It hands both to a router, which locks the jUSD and records a message. A relay carries the message to the router on chain B. That router mints the same amount of jUSD and calls a receiver contract, which swaps it on Uniswap and pays you. If the swap can't reach your minimum, you get the jUSD on chain B instead.",
          "A 체인에서 발신 컨트랙트에 jUSD와 최소로 받을 WETH를 넘깁니다. 발신 컨트랙트는 이를 라우터에 맡기고, 라우터는 jUSD를 잠근 뒤 메시지를 남깁니다. 중계가 그 메시지를 B 체인의 라우터로 나르면, 라우터는 같은 양의 jUSD를 발행하고 수신 컨트랙트를 부릅니다. 수신 컨트랙트는 Uniswap에서 바꿔 나에게 줍니다. 최소로 정한 만큼 받을 수 없으면 바꾸지 않고 jUSD를 B 체인에서 줍니다.",
        ),
        bi(
          "The contracts use the interface of CCIP, Chainlink's service for messages between chains. Chainlink itself has no part in this demo: the routers and the relay are ours, and both chains run locally, on one computer. Uniswap's contracts are the real ones, copied with the rest of the Sepolia test network.",
          "컨트랙트는 체인 사이에서 메시지를 주고받는 체인링크의 서비스 CCIP의 인터페이스를 그대로 씁니다. 다만 체인링크는 이 데모에 참여하지 않습니다. 라우터와 중계는 우리가 만든 것이고, 두 체인도 컴퓨터 한 대에서 로컬로 돕니다. Uniswap 컨트랙트는 진짜이며, Sepolia 테스트넷을 복사할 때 함께 왔습니다.",
        ),
      ]}
      fake={[
        [bi("Sender and receiver", "발신·수신 컨트랙트"), bi("Real. They use Chainlink's own interface files", "진짜. 체인링크의 인터페이스 파일을 그대로 쓴다"), bi("The same contracts, unchanged", "같은 컨트랙트를 고치지 않고 쓴다")],
        [bi("Who carries the message", "메시지를 나르는 쪽"), bi("Our relay: one function, run by a button or a timer", "우리가 만든 중계. 버튼이나 타이머로 도는 함수 하나"), bi("Chainlink's node network", "체인링크의 노드 네트워크")],
        [bi("Who checks that it is true", "사실인지 확인하는 쪽"), bi("Nobody. Router B trusts the relay (scenario 6)", "없다. 라우터 B는 중계를 그대로 믿는다 (시나리오 6)"), bi("Several independent groups of nodes", "서로 독립된 여러 노드 그룹")],
        [bi("Time to arrive", "걸리는 시간"), bi("Seconds, or as long as the relay is off", "몇 초. 중계를 꺼 두면 그동안 계속 기다린다"), bi("Minutes, once the source chain is final", "보낸 체인의 블록이 확정된 뒤 몇 분")],
        [bi("Fee", "수수료"), bi("A fixed 0.001 in the chain's own coin", "체인의 코인으로 고정된 0.001"), bi("LINK or the chain's coin, priced for each route", "LINK나 체인의 코인. 경로마다 값이 다르다")],
        [bi("What can cross", "건널 수 있는 토큰"), bi("Only jUSD. Nothing ties the jUSD minted on B to the jUSD locked on A", "jUSD뿐. B에서 발행한 양과 A에 잠긴 양을 맞춰 보는 곳은 없다"), bi("Only tokens that have a pool on that route", "그 경로에 풀이 있는 토큰만")],
        [bi("The price of WETH", "WETH 가격"), bi("Ours. The pool opened at 3,000 jUSD", "우리가 정했다. 풀을 3,000 jUSD에서 열었다"), bi("Set by the market", "시장이 정한다")],
      ]}
      scenarios={BRIDGE_SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
