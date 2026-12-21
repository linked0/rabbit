// 지도의 안내 탭 둘 (jay, 2026-12-21: "CRE 사용법(코드 레벨)하고, Harness and Loop engineering 에 대해서 Scenario table에 추가하고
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
const AGENT = bi("Agent", "에이전트");
const OWNER = bi("Owner", "소유자");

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
        step(["cre", "sepolia"], bi("Write it on chain", "체인에 적는다"), bi("evmClient.writeReport sends the report. Chainlink's Forwarder contract checks the signatures, then calls our contract's _processReport.", "evmClient.writeReport가 보고서를 보냅니다. Chainlink의 Forwarder 컨트랙트가 서명을 확인한 다음 우리 컨트랙트의 _processReport를 부릅니다.")),
      ],
    },
    {
      id: "cre-settle", title: bi("3. Settle a Verex market from a match result", "3. 경기 결과로 Verex 마켓을 정산한다"),
      summary: bi("An event on chain wakes the workflow. The nodes must all read the same winner, or nothing is written.", "체인의 이벤트가 워크플로를 깨웁니다. 노드들이 읽은 승자가 같다고 합의해야만 체인에 적습니다."),
      steps: [
        step(["verex", "sepolia"], bi("Ask for the result", "결과를 요청한다"), bi("The market closes, and its contract emits an event that asks who won.", "마켓이 닫히고, 컨트랙트가 누가 이겼는지 묻는 이벤트를 냅니다.")),
        step(["sepolia", "cre"], bi("The event starts the code", "이벤트가 코드를 시작한다"), bi("evmClient.logTrigger watches that contract. Nobody has to press a button.", "evmClient.logTrigger가 그 컨트랙트를 지켜봅니다. 버튼을 누를 사람이 필요 없습니다."), NODES),
        step(["cre", "apis"], bi("Fetch the winner", "승자를 가져온다"), bi("Each node calls the sports API. consensusIdenticalAggregation is used here, because a winner has no middle value.", "노드마다 스포츠 API를 부릅니다. 승자에는 중간값이 없으므로 consensusIdenticalAggregation을 씁니다."), NODES),
        step(["cre", "sepolia"], bi("Write the answer", "답을 적는다"), bi("The signed report reaches the market's contract, which pays the winning side. If the nodes disagree, nothing is written and a person looks at it.", "서명된 보고서가 마켓 컨트랙트에 닿고, 이긴 쪽에 돈이 갑니다. 노드들의 답이 갈리면 아무것도 적지 않고 사람이 봅니다.")),
      ],
    },
  ],
};

const HARNESS: JvGuide = {
  id: "harness-loop", label: "Harness · Loop",
  intro: bi(
    "How a coding agent finishes a job. The harness is what surrounds it: rules, tools, memory and checks. The loop repeats the work until a command proves it is done. This is a written policy, not yet tried on a full build.",
    "코딩 에이전트가 일을 끝까지 해내는 방법입니다. 하네스는 에이전트를 둘러싼 규칙, 도구, 기억, 검사이고, 루프는 끝났다는 것을 명령이 증명할 때까지 일을 되풀이합니다. 글로 정한 정책이고, 빌드 하나를 통째로 해 본 적은 아직 없습니다."),
  links: [
    { text: bi("The full guide", "자세한 안내"), href: "/live/docs/harness-loop" },
    { text: bi("Agent Office", "Agent Office"), href: "/office" },
    { text: bi("Trading Agent", "Trading Agent"), href: "/live/trader" },
    { text: bi("Principles of Loop Engineering", "Principles of Loop Engineering (영어)"), href: "https://jonathannen.com/principles-of-loop-engineering/" },
  ],
  scenarios: [
    {
      id: "harness-step", title: bi("1. One step, proved by a command", "1. 명령이 증명하는 단계 하나"),
      summary: bi("The agent never says it is done. The check does.", "끝났다는 말은 에이전트가 아니라 검사가 합니다."),
      steps: [
        step(["claudecode"], bi("Agree on the step", "단계를 정한다"), bi("One goal, the files this step owns, and done_when lines that are commands.", "목표 하나, 이 단계가 맡은 파일, 그리고 명령으로 적은 done_when 줄을 정합니다."), OWNER),
        step(["claudecode"], bi("See the check fail", "검사가 실패하는 것을 본다"), bi("The new test runs before any change and must be red. A check that never failed proves nothing.", "고치기 전에 새 테스트를 돌려 빨간불을 봅니다. 실패한 적 없는 검사는 아무것도 증명하지 못합니다."), AGENT),
        step(["claudecode", "llm"], bi("Build", "만든다"), bi("The model writes the change, inside the step's own files only.", "모델이 코드를 고칩니다. 이 단계가 맡은 파일 안에서만 고칩니다."), AGENT),
        step(["claudecode"], bi("Run the check again", "검사를 다시 돌린다"), bi("The same command is now green. Its output goes in the report as proof.", "같은 명령이 이제 초록불입니다. 그 출력을 증명으로 보고서에 붙입니다."), AGENT),
        step(["claudecode", "github"], bi("A person merges", "사람이 머지한다"), bi("A merge is hard to undo, so the owner signs it.", "머지는 되돌리기 어려우므로 소유자가 허락합니다."), OWNER),
      ],
    },
    {
      id: "harness-stop", title: bi("2. The loop knows when to stop", "2. 멈출 때를 아는 루프"),
      summary: bi("The same failure twice, or three attempts, and the agent asks for help instead of burning money.", "같은 실패가 두 번 나오거나 세 번 시도하면, 돈을 더 쓰지 않고 도움을 청합니다."),
      steps: [
        step(["claudecode", "llm"], bi("First attempt", "첫 시도"), bi("The change is made, and the check fails.", "코드를 고쳤지만 검사가 실패합니다."), AGENT),
        step(["claudecode", "llm"], bi("Second attempt, same failure", "두 번째 시도, 같은 실패"), bi("The output is the same as before. Trying again would only repeat it.", "출력이 앞과 똑같습니다. 다시 해도 되풀이될 뿐입니다."), AGENT),
        step(["claudecode"], bi("Don't loosen the check", "검사를 느슨하게 만들지 않는다"), bi("No skipped test, no added retry, no longer timeout. Only the owner may change a check.", "테스트를 건너뛰거나, 재시도를 넣거나, 시간 제한을 늘리지 않습니다. 검사는 소유자만 바꿀 수 있습니다."), AGENT),
        step(["claudecode"], bi("Stop and report", "멈추고 보고한다"), bi("The report says what was expected, what happened, where, and what was tried.", "무엇을 기대했고, 무엇이 나왔고, 어디서였고, 무엇을 해 봤는지 보고합니다."), AGENT),
      ],
    },
    {
      id: "harness-learn", title: bi("3. A real failure becomes a check", "3. 실제 실패가 검사가 된다"),
      summary: bi("The harness gets better each time something breaks.", "무언가 깨질 때마다 하네스가 좋아집니다."),
      steps: [
        step(["cloud", "rabbit"], bi("Something breaks", "무언가 깨진다"), bi("A page that passed every check fails on the live site.", "검사를 모두 통과한 페이지가 실제 사이트에서 깨집니다.")),
        step(["claudecode"], bi("Find the missing part", "빠진 것을 찾는다"), bi("Was it a rule, a permission, a memory or a check? Here no check ever opened the page on a phone.", "규칙, 권한, 기억, 검사 가운데 무엇이 없었나? 여기서는 그 페이지를 폰 크기로 열어 보는 검사가 없었습니다."), OWNER),
        step(["claudecode", "github"], bi("Add the check first", "검사부터 넣는다"), bi("The new check fails on the broken page, then passes after the fix. Both go in together.", "새 검사가 깨진 페이지에서 실패하고, 고친 뒤에 통과합니다. 둘을 함께 넣습니다."), AGENT),
        step(["github", "cloud"], bi("It can't come back unseen", "몰래 돌아오지 못한다"), bi("Every later change runs the same check before it ships.", "그 뒤의 모든 변경은 나가기 전에 같은 검사를 거칩니다.")),
      ],
    },
  ],
};

export const GUIDES: JvGuide[] = [CRE, HARNESS];
