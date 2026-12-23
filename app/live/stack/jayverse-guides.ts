// 지도의 안내 탭 (jay, 2026-12-21: "CRE 사용법(코드 레벨)하고, Harness and Loop engineering 에 대해서 Scenario table에 추가하고
// 관련 페이지 링크도 붙여줘"). 데모 탭(jayverse-demos.ts)과 달리 **도는 것이 아니라 설계다**. 코드와 긴 설명은 문서 페이지
// (content/docs/cre · harness-loop)에 있고, 여기에는 지도 위의 단계와 링크만 둔다.
import { bi } from "@/lib/demo-scenarios";
import type { JvScenario, JvStep } from "./jayverse-scenarios";
import type { JvId } from "./jayverse";
import type { Txt } from "./std";

export type JvGuide = { id: string; label: string; intro: Txt; links: { text: Txt; href: string }[]; scenarios: JvScenario[] };

const step = (path: JvId[], title: Txt, what: Txt, actor?: Txt): JvStep => ({ path, title, what, actor });
const DEV = bi("Developer", "개발자");
const NODES = bi("Nodes", "노드들");

const CRE: JvGuide = {
  id: "cre", label: "CRE",
  intro: bi(
    "CRE (Chainlink Runtime Environment) runs your code on many Chainlink nodes, which agree on each result. It replaced Chainlink Functions and Automation in 2026. These are designs: no CRE workflow runs in Jayverse yet.",
    "CRE(Chainlink Runtime Environment)는 내 코드를 여러 Chainlink 노드에서 돌리고, 결과마다 노드들이 합의합니다. 2026년에 Chainlink Functions와 Automation을 대신하게 됐습니다. 아래는 설계이고, Jayverse에서 도는 CRE 워크플로는 아직 없습니다."),
  links: [
    { text: bi("How to use it, in code", "코드로 보는 사용법"), href: "/live/docs/cre" },
    { text: bi("jKRW demo", "jKRW 데모"), href: "/live/jkrw" },
    { text: bi("Verex", "Verex"), href: "/live/verex" },
    { text: bi("Chainlink's CRE docs", "Chainlink CRE 문서"), href: "https://docs.chain.link/cre" },
    { text: bi("Limits", "한도"), href: "https://docs.chain.link/cre/service-quotas" },
  ],
  scenarios: [
    {
      id: "cre-first", title: bi("1. From an empty folder to a running workflow", "1. 빈 폴더에서 도는 워크플로까지"),
      summary: bi("A developer writes one TypeScript file, tries it on a testnet, then asks to deploy it.", "개발자가 TypeScript 파일 하나를 쓰고, 테스트넷에서 돌려 본 다음, 배포를 신청합니다."),
      steps: [
        step(["claudecode", "cre"], bi("Create the project", "프로젝트를 만든다"), bi("cre init makes the folder: main.ts for the code, workflow.yaml for the settings and config.staging.json for the values.", "cre init이 폴더를 만듭니다. 코드는 main.ts, 설정은 workflow.yaml, 값은 config.staging.json에 들어갑니다."), DEV),
        step(["claudecode"], bi("Pair a trigger with a function", "트리거와 함수를 잇는다"), bi("handler(cron.trigger({ schedule }), onCron) means: when this time comes, run this function.", "handler(cron.trigger({ schedule }), onCron)은 이 시각이 되면 이 함수를 돌리라는 뜻입니다."), DEV),
        step(["cre", "sepolia"], bi("Simulate it", "시뮬레이션한다"), bi("cre workflow simulate runs it without writing. Adding --broadcast sends the test transaction. No approval is needed.", "cre workflow simulate는 체인에 쓰지 않고 돌려 봅니다. --broadcast를 붙이면 시험 트랜잭션을 보냅니다. 승인은 필요 없습니다."), DEV),
        step(["claudecode", "cre"], bi("Ask, then deploy", "신청하고 배포한다"), bi("cre account access asks Chainlink for permission. After that, cre workflow deploy puts it on the nodes.", "cre account access로 Chainlink에 승인을 신청합니다. 그다음 cre workflow deploy가 노드에 올립니다."), DEV),
      ],
    },
    {
      id: "cre-reserve", title: bi("2. Prove the jKRW reserve every hour", "2. jKRW 준비금을 한 시간마다 증명한다"),
      summary: bi("Today one module of ours writes the bank balance. With CRE, many nodes check it first.", "지금은 우리 모듈 하나가 은행 잔액을 적습니다. CRE를 쓰면 여러 노드가 먼저 확인합니다."),
      steps: [
        step(["cre"], bi("The hour comes", "정각이 된다"), bi("The cron trigger fires and every node starts the same code.", "크론 트리거가 울리고, 모든 노드가 같은 코드를 시작합니다."), NODES),
        step(["cre", "bank"], bi("Each node asks the bank", "노드마다 은행에 묻는다"), bi("HTTPClient.sendRequest runs on every node. Each one gets the trust balance by itself.", "HTTPClient.sendRequest가 노드마다 돕니다. 신탁 잔액을 저마다 따로 받아 옵니다."), NODES),
        step(["cre"], bi("Agree and sign", "합의하고 서명한다"), bi("consensusMedianAggregation picks the middle value. runtime.report turns it into one report that the nodes sign.", "consensusMedianAggregation이 중간값을 고릅니다. runtime.report가 그 값을 노드들이 서명한 보고서 하나로 만듭니다."), NODES),
        step(["cre", "sepolia"], bi("Write it on chain", "체인에 적는다"), bi("evmClient.writeReport sends the report. Chainlink's Forwarder contract checks the signatures, then calls our contract's onReport, which runs our _processReport after its own checks.", "evmClient.writeReport가 보고서를 보냅니다. Chainlink의 Forwarder 컨트랙트가 서명을 확인한 다음 우리 컨트랙트의 onReport를 부르고, onReport는 자체 확인을 마친 뒤 우리가 쓴 _processReport를 실행합니다.")),
      ],
    },
    {
      id: "cre-settle", title: bi("3. Settle a Verex market from a match result", "3. 경기 결과로 Verex 마켓을 정산한다"),
      summary: bi("An event on chain wakes the workflow. The nodes must all read the same winner, or nothing is written.", "체인의 이벤트가 워크플로를 깨웁니다. 노드들이 읽은 승자가 같다고 합의해야만 체인에 적습니다."),
      steps: [
        step(["verex", "sepolia"], bi("Ask for the result", "결과를 요청한다"), bi("The market closes, and its contract emits an event that asks who won.", "마켓이 닫히고, 컨트랙트가 누가 이겼는지 묻는 이벤트를 냅니다.")),
        step(["sepolia", "cre"], bi("The event starts the code", "이벤트가 코드를 시작한다"), bi("evmClient.logTrigger watches that contract. Nobody has to press a button.", "evmClient.logTrigger가 그 컨트랙트를 지켜봅니다. 버튼을 누를 사람이 필요 없습니다."), NODES),
        step(["cre", "apis"], bi("Fetch the winner", "승자를 가져온다"), bi("Each node calls the sports API. consensusIdenticalAggregation is used here, because a winner has no middle value.", "노드마다 스포츠 API를 부릅니다. 승자에는 중간값이 없으므로 consensusIdenticalAggregation을 씁니다."), NODES),
        step(["cre", "sepolia"], bi("Write the answer", "답을 적는다"), bi("The signed report reaches the market's contract, which pays the winning side. If the nodes disagree and the workflow sets no default value, nothing is written, and the workflow alerts a person to look at it.", "서명된 보고서가 마켓 컨트랙트에 닿고, 이긴 쪽에 돈이 갑니다. 노드들의 답이 갈리고 워크플로에 기본값이 없으면 아무것도 적지 않고, 워크플로가 사람에게 알려 확인하게 합니다.")),
      ],
    },
  ],
};

// Harness · Loop 탭은 뺐다 (jay, 2026-12-22: "You can remove Harness/Loop"). 그 문서 페이지(content/docs/harness-loop)는 그대로 있다.
export const GUIDES: JvGuide[] = [CRE];
