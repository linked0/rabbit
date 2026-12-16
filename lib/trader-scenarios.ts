// Trading Agent 의 여덟 시나리오 (B6, 2026-12-16). 화면(ScenarioPanel)과 scripts/trader-scenarios-e2e.mts 가 같은 값을 쓴다.
// 스펙: alice docs/tasks/plan-rabbit-trading-agent-owner-account/session-key-process.md 12절 B6.
import { pick, type Lang } from "./i18n";

export type Bi = { ko: string; en: string };
/// "값 채우기"가 1~3번 패널에 넣는 값.
export type Preset = { marketSlug: string; capJusd: number; minutes: number; threshold: number; sizeJusd: number; maxBuys: number; intervalSec: number };
export type Helper = "load" | "over" | "under" | "buy" | "sell" | "leave" | "askLeft" | "agentHolds" | "portfolio";
/// 한 단계에서 쓰이는 표준과 프로토콜. ids 가 비면 지갑에도 체인에도 닿지 않는 단계다.
export type Use = { ids: string[]; role: Bi };
export type Step = { do: Bi; expect: Bi; uses: Use[]; helper?: Helper };
export type Scenario = { id: string; title: Bi; proves: Bi; preset: Preset; steps: Step[] };

const bi = (en: string, ko: string): Bi => ({ en, ko });
const use = (ids: string[], en: string, ko: string): Use => ({ ids, role: bi(en, ko) });

/// 마켓은 2027년 말까지 열려 있다.
export const PRESET: Preset = { marketSlug: "ai-imo-gold-2026", capJusd: 6, minutes: 60, threshold: 0.5, sizeJusd: 2, maxBuys: 2, intervalSec: 5 };

export const presetText = (p: Preset, lang: Lang) =>
  pick(
    lang,
    `한도 ${p.capJusd} jUSD, ${p.minutes}분 · YES가 ${p.threshold.toFixed(2)}보다 낮으면 ${p.sizeJusd} jUSD, 최대 ${p.maxBuys}번 · ${p.intervalSec}초마다`,
    `total ${p.capJusd} jUSD, ${p.minutes} min · YES below ${p.threshold.toFixed(2)}, ${p.sizeJusd} jUSD, at most ${p.maxBuys} buys · every ${p.intervalSec}s`,
  );

// ── 표준과 프로토콜 ───────────────────────────────────────────────────────
const NONE = [use([], "Nothing reaches your wallet or the chain.", "지갑에도 체인에도 닿지 않습니다.")];
const READS = [use([], "The agent only reads the price from Verex and your approval from the chain.", "에이전트가 Verex에서 가격을, 체인에서 승인을 읽기만 합니다.")];
const MOVES = [use(["EIP-712", "CTF Exchange"], "A Verex demo wallet buys one side of the market, and the market maker moves its price.", "Verex의 데모 지갑이 마켓의 한쪽을 사고, 그에 맞춰 마켓 메이커가 가격을 옮깁니다.")];
const APPROVES = [
  use(["EIP-6963", "EIP-1193"], "The page finds your wallet and asks it to send.", "페이지가 지갑을 찾아 트랜잭션을 보내 달라고 요청합니다."),
  use(["ERC-20"], "approve lets the exchange take jUSD from your account, up to the total.", "approve로 거래소가 내 계정에서 한도까지 jUSD를 가져갈 수 있게 합니다."),
  use(["Session key"], "setAgent writes the agent's key, the total and the deadline on the exchange. It is Verex's own function, not a standard.", "setAgent가 에이전트의 키와 한도, 기한을 거래소에 적습니다. 표준이 아니라 Verex가 만든 함수입니다."),
];
const BUYS = [
  use(["EIP-712", "ECDSA"], "The agent signs an order that names your account as the buyer. Anyone can check from the signature that the agent made it.", "에이전트가 내 계정을 매수자로 적은 주문에 서명합니다. 서명만 보면 에이전트가 만든 주문인지 누구나 확인할 수 있습니다."),
  use(["CTF Exchange", "Session key"], "The exchange checks the signature, your approval and what is left, then fills the order.", "거래소가 서명과 승인, 남은 한도를 확인한 뒤 체결합니다."),
  use(["ERC-20", "ERC-1155"], "jUSD leaves your account and the YES tokens arrive there.", "내 계정에서 jUSD가 나가고 YES 토큰이 들어옵니다."),
];
const OFFERS = [use(["EIP-712", "ECDSA"], "The agent signs a real order and sends it to Verex.", "에이전트가 진짜 주문에 서명해서 Verex로 보냅니다.")];
const REVOKES = [
  use(["EIP-712"], "The agent signs a cancel, and Verex takes the order off its book.", "에이전트가 취소에 서명하면 Verex가 주문을 호가창에서 뺍니다."),
  use(["EIP-1193", "Session key"], "Your wallet sends setAgent with a total of 0.", "내 지갑이 한도 0으로 setAgent를 보냅니다."),
];

// ── 되풀이되는 단계 ───────────────────────────────────────────────────────
const LOAD: Step = {
  do: bi("Connect your wallet and fill in the values. If an approval is already live, revoke it first.", "지갑을 연결하고 값을 채웁니다. 이미 살아 있는 승인이 있으면 먼저 해제합니다."),
  expect: bi("Panels 1 and 3 show the values. Panel 2 shows them once the agent is approved.", "1번과 3번 패널에 값이 들어갑니다. 2번 패널에는 에이전트를 승인하면 나타납니다."),
  uses: NONE, helper: "load",
};
const RAISE: Step = {
  do: bi("Raise the YES price.", "YES 가격을 올립니다."),
  expect: bi("The cheapest YES costs more than 0.50.", "가장 싼 YES가 0.50보다 비싸집니다."),
  uses: MOVES, helper: "over",
};
const APPROVE: Step = {
  do: bi("Press “Approve the agent” in panel 1 and confirm in your wallet.", "1번 패널에서 「에이전트 승인」을 누르고 지갑에서 확인합니다."),
  expect: bi("“Left to spend” shows the whole total, and the clock starts.", "「남은 한도」에 한도 전부가 보이고 시간이 줄기 시작합니다."),
  uses: APPROVES,
};
const START: Step = {
  do: bi("Press “Add rule” in panel 2, then “Start” in panel 3.", "2번 패널에서 「규칙 추가」를, 3번 패널에서 「시작」을 누릅니다."),
  expect: bi("The journal says “Not below your price” at each check.", "확인할 때마다 저널에 「아직 비쌈」이 남습니다."),
  uses: READS,
};
const DROP: Step = {
  do: bi("Lower the YES price.", "YES 가격을 내립니다."),
  expect: bi("“Bought” appears in the journal once, within a few seconds.", "몇 초 안에 저널에 「매수」가 한 번 나타납니다."),
  uses: [...MOVES, ...BUYS], helper: "under",
};
const SETUP = [LOAD, RAISE, APPROVE, START];
const AGENT = (expect: Bi): Step => ({
  do: bi("Look at the agent's own account.", "에이전트 자신의 계정을 봅니다."), expect, helper: "agentHolds",
  uses: [use(["ERC-20", "ERC-1155"], "Verex reads the agent's balances from the chain.", "Verex가 에이전트의 잔고를 체인에서 읽습니다.")],
});
const ANYWAY = (en: string, ko: string): Step => ({
  do: bi("Make the agent send an order anyway.", "그래도 에이전트에게 주문을 내게 합니다."), expect: bi(en, ko), uses: OFFERS, helper: "buy",
});

export const SCENARIOS: Scenario[] = [
  {
    id: "above", title: bi("1 Price above", "1 가격이 위에 있음"), preset: PRESET,
    proves: bi("The agent does nothing while YES costs as much as your price or more.", "YES가 정한 가격 이상이면 에이전트는 아무것도 하지 않습니다."),
    steps: [...SETUP, {
      do: bi("Wait for a few more checks.", "몇 번 더 확인할 때까지 기다립니다."),
      expect: bi("The same line counts up. “Left to spend” is still 6.", "같은 줄의 횟수만 늘어납니다. 「남은 한도」는 그대로 6입니다."), uses: READS,
    }],
  },
  {
    id: "crossing", title: bi("2 One crossing", "2 한 번 내려옴"), preset: PRESET,
    proves: bi("One drop makes one buy, and the tokens go to you, not to the agent.", "한 번 내려오면 한 번만 사고, 토큰은 에이전트가 아니라 나에게 옵니다."),
    steps: [...SETUP, AGENT(bi("Note the two numbers.", "두 숫자를 봐 둡니다.")), DROP,
      { do: bi("Look at panels 1 and 5.", "1번과 5번 패널을 봅니다."), expect: bi("“Left to spend” went from 6 to 4, and the YES tokens are in your account.", "「남은 한도」가 6에서 4로 줄고, YES 토큰이 내 계정에 있습니다."), uses: BUYS.slice(1) },
      AGENT(bi("The same two numbers as before.", "아까와 같은 숫자입니다.")),
    ],
  },
  {
    id: "rearm", title: bi("3 Re-arm", "3 다시 준비"), preset: PRESET,
    proves: bi("A second buy needs a second drop.", "두 번째로 사려면 가격이 다시 내려와야 합니다."),
    steps: [...SETUP, DROP,
      { do: bi("Wait for a few more checks.", "몇 번 더 확인할 때까지 기다립니다."), expect: bi("“No second buy”, although YES is still cheap.", "YES가 아직 싼데도 「다시 사지 않음」이 남습니다."), uses: READS },
      { ...RAISE, expect: bi("The journal says “Not below your price” again. The rule is ready for the next drop.", "저널에 다시 「아직 비쌈」이 남습니다. 규칙이 다음 하락을 기다립니다.") },
      { ...DROP, expect: bi("A second “Bought”. Then the rule is finished, and the agent stops by itself.", "두 번째 「매수」가 남습니다. 그다음 규칙이 끝나서 에이전트가 스스로 멈춥니다.") },
    ],
  },
  {
    id: "cap", title: bi("4 Cap used up", "4 한도를 다 씀"), preset: { ...PRESET, capJusd: 2 },
    proves: bi("Once the total is spent, no order of the agent gets in.", "한도를 다 쓰면 에이전트의 주문은 더 들어가지 않습니다."),
    steps: [...SETUP, { ...DROP, expect: bi("One “Bought” uses the whole total. The agent then stops by itself.", "「매수」 한 번으로 한도를 다 씁니다. 그러면 에이전트가 스스로 멈춥니다.") },
      ANYWAY("Verex refuses: the total is used up.", "Verex가 거절합니다. 한도를 다 썼기 때문입니다.")],
  },
  {
    id: "expiry", title: bi("5 Expiry", "5 기한이 지남"), preset: { ...PRESET, minutes: 1 },
    proves: bi("After the deadline, the approval is worth nothing.", "기한이 지나면 승인은 아무 힘이 없습니다."),
    steps: [...SETUP, {
      do: bi("Wait until the clock in panel 1 reaches zero.", "1번 패널의 시간이 0이 될 때까지 기다립니다."),
      expect: bi("“Approval ended”, and the agent stops by itself.", "「승인이 끝남」이 남고 에이전트가 스스로 멈춥니다."), uses: READS,
    }, ANYWAY("Verex refuses: the approval has expired.", "Verex가 거절합니다. 승인의 기한이 지났기 때문입니다.")],
  },
  {
    id: "stop", title: bi("6 Stop", "6 멈추기"), preset: PRESET,
    proves: bi("Revoking also kills an order the agent left waiting.", "해제하면 에이전트가 남겨 둔 주문도 힘을 잃습니다."),
    steps: [...SETUP,
      { do: bi("Make the agent leave an order waiting, at 0.01.", "에이전트에게 0.01짜리 주문을 하나 남겨 두게 합니다."), expect: bi("It appears under “Waiting orders” in panel 3.", "3번 패널의 「대기 중인 주문」에 나타납니다."), uses: OFFERS, helper: "leave" },
      { do: bi("Press “Revoke” in panel 1 and confirm in your wallet.", "1번 패널에서 「해제」를 누르고 지갑에서 확인합니다."), expect: bi("The agent stops, the waiting order disappears and the approval is gone.", "에이전트가 멈추고, 대기 중인 주문과 승인이 사라집니다."), uses: REVOKES },
      { do: bi("Ask the exchange about that order.", "거래소에 그 주문이 아직 유효한지 묻습니다."), expect: bi("The exchange refuses it too. Even if Verex had kept the order, it couldn't fill.", "거래소도 거절합니다. Verex가 주문을 지우지 않았더라도 체결되지 않습니다."), uses: [use(["CTF Exchange", "Session key"], "The exchange checks the same signed order and no longer finds an approval for it.", "거래소가 같은 서명을 다시 확인하고, 이제 승인이 없음을 알아냅니다.")], helper: "askLeft" },
    ],
  },
  {
    id: "portfolio", title: bi("7 Portfolio", "7 포트폴리오"), preset: PRESET,
    proves: bi("On Verex, the tokens look like any you bought yourself.", "Verex에서는 내가 직접 산 토큰과 똑같이 보입니다."),
    steps: [...SETUP, DROP, {
      do: bi("Open Verex's Portfolio and connect the same wallet.", "Verex의 포트폴리오를 열고 같은 지갑을 연결합니다."),
      expect: bi("The YES tokens are listed, with a cost of 2 jUSD.", "YES 토큰이 2 jUSD의 비용과 함께 보입니다."),
      uses: [use(["Conditional Tokens Framework", "ERC-1155"], "The tokens are ordinary outcome tokens in your account.", "내 계정에 있는 보통의 결과 토큰입니다.")], helper: "portfolio",
    }],
  },
  {
    id: "sell", title: bi("8 Sell refused", "8 매도 거절"), preset: PRESET,
    proves: bi("The approval lets the agent buy and nothing else.", "승인으로 할 수 있는 일은 매수뿐입니다."),
    steps: [LOAD, APPROVE, {
      do: bi("Make the agent try to sell one YES.", "에이전트에게 YES 한 개를 팔아 보게 합니다."),
      expect: bi("Verex refuses the order, and the exchange refuses to fill it.", "Verex가 주문을 거절하고, 거래소도 체결을 거절합니다."),
      uses: [...OFFERS, use(["CTF Exchange", "Session key"], "The exchange is asked directly, without sending anything. It allows only buys for an agent's order.", "아무것도 보내지 않고 거래소에 직접 묻습니다. 거래소는 에이전트의 주문이면 매수만 받습니다.")], helper: "sell",
    }],
  },
];
