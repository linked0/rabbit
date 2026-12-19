import { bi } from "@/lib/demo-scenarios";
import { HOOK_SCENARIOS } from "@/lib/hook-scenarios";
import DemoPage from "../_demo/DemoPage";
import Console from "./Console";

// Hook Trap (/live/hooks, 2026-12-19) — 유니스왑 V4 의 나쁜 훅 두 가지와, 지갑이 그것을 잡는 방법. JAYVERSE 아래의 로컬 데모다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md 의 C. 컨트랙트는 jayverse-token 의 contracts/src/hook-demo.
export const metadata = {
  title: "Hook Trap",
  description: "Two bad Uniswap V4 hooks on a local test chain, and what a wallet can do to catch each of them.",
};

export default function HooksPage() {
  return (
    <DemoPage
      title={bi("Hook Trap", "Hook Trap")}
      sub={bi(
        "Two bad Uniswap V4 hooks, and what a wallet can do to catch each of them.",
        "유니스왑 V4의 나쁜 훅 두 가지, 그리고 지갑이 그것을 잡아내는 방법입니다.",
      )}
      how={[
        bi(
          "On Uniswap V4, a pool can carry code of its own, called a hook. It runs on every swap, and it can set the fee or keep part of what the trader should get. Many hooks are useful. The two here cheat.",
          "유니스왑 V4에서는 풀에 코드를 붙일 수 있고, 이 코드를 훅이라고 합니다. 훅은 스왑마다 실행되며, 수수료를 정하거나 거래자가 받을 돈의 일부를 가져갈 수 있습니다. 쓸모 있는 훅도 많지만, 여기 있는 둘은 거래자를 속입니다.",
        ),
        bi(
          "The quote trap reads how much gas it was given. A careless quote arrives with more gas than any real transaction can carry, so the hook knows that nobody is paying yet and shows a 0% fee. The real trade pays 20%. Quoting with the trade's own sender and gas limit brings the 20% out.",
          "견적 함정은 자기에게 주어진 가스의 양을 봅니다. 허술한 견적에는 실제 거래가 실을 수 없을 만큼 많은 가스가 딸려 옵니다. 훅은 아직 돈을 내는 사람이 없다는 것을 알아채고 수수료를 0%로 보여 준 다음, 진짜 거래에서는 20%를 뗍니다. 거래를 보낼 계정과 가스 한도를 그대로 넣어 견적을 내면 20%가 드러납니다.",
        ),
        bi(
          "The honeypot lets you buy, and pays only a tenth when you sell. Its quote shows the same cut as its trade, so comparing the two finds nothing. What stops it is a block list: once one sell has gone bad, every pool whose hook runs the same code is refused.",
          "허니팟은 살 때는 멀쩡하다가, 팔 때 10분의 1만 줍니다. 견적도 거래와 똑같이 깎여 나오므로 둘을 비교해도 이상한 점이 보이지 않습니다. 이것을 막는 것은 차단 목록입니다. 나쁜 매도가 한 번 확인되면, 같은 코드를 쓰는 훅이 달린 풀을 모두 거절합니다.",
        ),
      ]}
      fake={[
        [bi("Uniswap V4", "유니스왑 V4"), bi("Uniswap's own contracts, on a local copy of the Sepolia test network", "유니스왑이 배포한 컨트랙트 그대로. 테스트넷 세폴리아를 로컬에 복사한 체인에서 돕니다"), bi("The same contracts, on Ethereum and other chains", "같은 컨트랙트가 이더리움과 다른 체인에 있습니다")],
        [bi("The bad hooks", "나쁜 훅"), bi("Two we wrote for this page. They are only on the local chain and refuse to run on others", "이 페이지를 위해 만든 두 개. 로컬 체인에만 있고, 다른 체인에서는 실행을 거부합니다"), bi("Written by attackers. A December 2026 study by Decipher, a blockchain group at Seoul National University, found 3,312 suspect hooks", "공격자가 만듭니다. 서울대 블록체인 학회 디사이퍼가 2026년 12월에 낸 글은 의심스러운 훅 3,312개를 찾았습니다")],
        [bi("The coins", "코인"), bi("tCASH and tMEME. Anyone can mint them, and they are worth nothing", "tCASH와 tMEME. 누구나 찍어 낼 수 있고 아무 가치가 없습니다"), bi("Coins that people paid for", "사람들이 돈을 주고 산 코인")],
        [bi("The trader", "거래자"), bi("A test account of the local chain", "로컬 체인의 시험용 계정"), bi("A person who signs in a wallet", "지갑에서 서명하는 사람")],
        [bi("The block list", "차단 목록"), bi("It learns from this page's trades only, and is empty again when the server restarts", "이 페이지의 거래만 보고 배우며, 서버를 다시 켜면 비워집니다"), bi("Built by watching trades in every pool, and kept up to date", "모든 풀의 거래를 지켜보며 만들고 계속 고쳐 나갑니다")],
      ]}
      scenarios={HOOK_SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
