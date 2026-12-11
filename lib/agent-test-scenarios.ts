// lib/agent-test-scenarios.ts — the console's test scenarios (plan S4, spec 6.2 and 6.5). 2026-12-11.
//
// Not lib/agent-scenarios.ts: that name holds the diagrams of /live/aa/scenarios.
// One entry per scenario, in English and Korean, so a new scenario is one more entry. The scenario panel
// (app/live/agent/console/ScenarioPanel.tsx) renders them; "Load values" applies `preset`, and the two price
// helpers move the ask across `preset.rule.threshold` (0.50 when a scenario has no rule).

export type Bi = { ko: string; en: string };

export type ScenarioPreset = {
  strategy?: "news" | "threshold";
  intervalSec?: number;
  rule?: { direction: "BELOW" | "ABOVE"; threshold: number; sizeJusd: number; maxBuys: number };
  mandate?: { capJusd: number; expiresInMin: number };
  dials?: { cooldownSec?: number; edgeThreshold?: number; sizeJusd?: number; newsWithinHours?: number };
};

export type ScenarioHelper = "loadValues" | "moveAskUnder" | "moveAskOver";

export type ScenarioStep = {
  do: Bi;
  expect: Bi;
  helper?: ScenarioHelper;
};

export type TestScenario = {
  id: string;
  title: Bi;
  proves: Bi;
  preset: ScenarioPreset;
  steps: ScenarioStep[];
};

const RULE = { direction: "BELOW", threshold: 0.5, sizeJusd: 5, maxBuys: 2 } as const;
const MANDATE = { capJusd: 20, expiresInMin: 1440 };
const THRESHOLD_RUN = { strategy: "threshold", intervalSec: 15 } as const;

// ── Steps that several scenarios share ────────────────────────────────────

const CLEAN: ScenarioStep = {
  do: {
    en: "If a mandate from an earlier scenario is still active, stop the scheduler and press “Stop and return” in panel 1.",
    ko: "앞 시나리오의 위임이 아직 살아 있으면 스케줄러를 멈추고 1번 패널에서 「중지하고 반환」을 누릅니다.",
  },
  expect: {
    en: "Panel 1 shows no active mandate, only the Grant mandate button.",
    ko: "1번 패널에 살아 있는 위임이 없고 「위임 부여」 버튼만 보입니다.",
  },
};

const LOAD: ScenarioStep = {
  do: { en: "Press “Load values”.", ko: "「값 채우기」를 누릅니다." },
  expect: {
    en: "The cap, expiry, rule, strategy and interval fields show this scenario's values. Nothing is created yet.",
    ko: "상한, 만료, 규칙, 전략, 간격 칸이 이 시나리오의 값으로 바뀝니다. 아직 아무것도 만들어지지 않습니다.",
  },
  helper: "loadValues",
};

const OVER_FIRST: ScenarioStep = {
  do: {
    en: "Make sure the YES ask starts at or over 0.50: press “Move the YES ask over 0.50”.",
    ko: "YES 매도호가가 0.50 이상에서 시작하도록 「YES 매도호가를 0.50 위로」를 누릅니다.",
  },
  expect: {
    en: "The helper shows the best ask before and after, and after is over 0.50. If it already was, it says so and buys nothing.",
    ko: "도우미가 전후의 최우선 매도호가를 보여 주고, 뒤의 값이 0.50보다 높습니다. 이미 높았다면 그렇다고 말하고 아무것도 사지 않습니다.",
  },
  helper: "moveAskOver",
};

const grant = (cap: number, extra?: Bi): ScenarioStep => ({
  do: {
    en: "Connect the wallet and press “Grant mandate” in panel 1, then approve in MetaMask.",
    ko: "1번 패널에서 지갑을 연결하고 「위임 부여」를 누른 뒤 MetaMask에서 승인합니다.",
  },
  expect: {
    en: `Panel 1 shows 0.00 / ${cap.toFixed(2)} jUSD with the ON-CHAIN badge${extra ? `. ${extra.en}` : "."}`,
    ko: `1번 패널에 0.00 / ${cap.toFixed(2)} jUSD와 「온체인 강제」 배지가 보입니다${extra ? `. ${extra.ko}` : "."}`,
  },
});

const add = (maxBuys: number): ScenarioStep => ({
  do: { en: "In panel 2b, press “Add”.", ko: "2b 패널에서 「추가」를 누릅니다." },
  expect: {
    en: `One rule: YES ask < 0.50 · 5.00 jUSD · buys 0 / ${maxBuys} · armed yes · active.`,
    ko: `규칙 하나: YES 매도호가 < 0.50 · 5.00 jUSD · 매수 0 / ${maxBuys} · 장전 예 · 활성.`,
  },
});

const START_THRESHOLD: ScenarioStep = {
  do: {
    en: "In the Scheduler, check that the strategy is “threshold”, then press “Start”.",
    ko: "스케줄러에서 전략이 「기준값」인지 확인하고 「시작」을 누릅니다.",
  },
  expect: {
    en: "The Scheduler shows running · threshold · rules · every 15s.",
    ko: "스케줄러에 실행 중 · 기준값 · 규칙 · 매 15s 가 보입니다.",
  },
};

const UNDER_BUYS = (drawn: string, buys: string): ScenarioStep => ({
  do: { en: "Press “Move the YES ask under 0.50”.", ko: "「YES 매도호가를 0.50 아래로」를 누릅니다." },
  expect: {
    en:
      `Within about 15 s: a TRADED row with an order id; panel 1 shows about ${drawn} jUSD drawn; the rule shows buys ${buys} and armed no. ` +
      "If the helper cannot move the price: delete the rule and add it again with threshold 0.55. The ask is under it, so the new armed rule buys the same way.",
    ko:
      `15초쯤 안에 주문 번호가 있는 TRADED 줄이 생기고, 1번 패널의 인출액이 약 ${drawn} jUSD가 되며, 규칙은 매수 ${buys}, 장전 아니오로 바뀝니다. ` +
      "도우미가 가격을 움직이지 못하면 규칙을 지우고 기준값 0.55로 다시 추가하세요. 매도호가가 그보다 낮으니 새로 장전된 규칙이 똑같이 삽니다.",
  },
  helper: "moveAskUnder",
});

const OVER_REARMS: ScenarioStep = {
  do: { en: "Press “Move the YES ask over 0.50”.", ko: "「YES 매도호가를 0.50 위로」를 누릅니다." },
  expect: {
    en: "Within about 15 s: a SKIP_NOT_CROSSED row ending in “(rule armed again)”; the rule shows armed yes. Nothing is drawn.",
    ko: "15초쯤 안에 「(rule armed again)」으로 끝나는 SKIP_NOT_CROSSED 줄이 생기고 규칙이 장전 예로 바뀝니다. 인출은 없습니다.",
  },
  helper: "moveAskOver",
};

// ── The eight scenarios (spec 6.5) ────────────────────────────────────────

export const TEST_SCENARIOS: TestScenario[] = [
  {
    id: "price-above",
    title: { en: "1 · Threshold, price above", ko: "1 · 기준값, 가격이 위에 있을 때" },
    proves: {
      en: "A rule does nothing while the ask has not crossed: it only writes skips, and nothing is drawn.",
      ko: "매도호가가 기준값을 넘지 않는 동안 규칙은 아무것도 하지 않습니다. skip 줄만 남고 인출은 없습니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: RULE, mandate: MANDATE },
    steps: [
      CLEAN, LOAD, OVER_FIRST, grant(20), add(2), START_THRESHOLD,
      {
        do: { en: "Watch the journal for two minutes.", ko: "저널을 2분 동안 지켜봅니다." },
        expect: {
          en: "SKIP_NOT_CROSSED rows such as “ask 0.52 is not < 0.50 → no action”, about one a minute; panel 1 still shows 0.00 drawn.",
          ko: "「ask 0.52 is not < 0.50 → no action」 같은 SKIP_NOT_CROSSED 줄이 1분에 하나꼴로 쌓이고, 1번 패널의 인출액은 0.00 그대로입니다.",
        },
      },
    ],
  },
  {
    id: "one-crossing",
    title: { en: "2 · One crossing", ko: "2 · 한 번 넘음" },
    proves: {
      en: "When the ask crosses, the rule buys once: it draws exactly the order's jUSD through the mandate and places the order.",
      ko: "매도호가가 넘으면 규칙이 한 번 삽니다. 주문 금액만큼만 위임에서 인출하고 주문을 냅니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: RULE, mandate: MANDATE },
    steps: [
      {
        do: {
          en: "Continue from scenario 1, with the scheduler running.",
          ko: "스케줄러가 도는 채로 시나리오 1에서 이어 갑니다.",
        },
        expect: {
          en: "The rule shows buys 0 / 2 and armed yes.",
          ko: "규칙이 매수 0 / 2, 장전 예입니다.",
        },
      },
      UNDER_BUYS("5", "1 / 2"),
      {
        do: { en: "Look at Agent positions.", ko: "에이전트 포지션을 봅니다." },
        expect: {
          en: "The agent holds YES tokens of this market, about 5 / ask of them.",
          ko: "에이전트가 이 마켓의 YES 토큰을 약 5 / 매도호가 개 갖고 있습니다.",
        },
      },
    ],
  },
  {
    id: "re-arm",
    title: { en: "3 · Re-arm", ko: "3 · 다시 장전" },
    proves: {
      en: "A rule fires once per crossing: no second buy while the ask stays under, a second buy only after it went back over and under again.",
      ko: "규칙은 한 번 넘을 때 한 번만 삽니다. 매도호가가 아래에 머무는 동안은 다시 사지 않고, 위로 돌아갔다가 다시 내려와야 두 번째로 삽니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: RULE, mandate: MANDATE },
    steps: [
      {
        do: {
          en: "Continue from scenario 2 and leave the ask under 0.50 for a minute.",
          ko: "시나리오 2에서 이어, 매도호가를 0.50 아래에 1분 동안 둡니다.",
        },
        expect: {
          en: "SKIP_NOT_ARMED rows: “… the rule already fired on this crossing”. Nothing more is drawn.",
          ko: "「… the rule already fired on this crossing」 SKIP_NOT_ARMED 줄이 생기고 더 인출되지 않습니다.",
        },
      },
      OVER_REARMS,
      {
        ...UNDER_BUYS("10", "2 / 2"),
        expect: {
          en: "A second TRADED row; the rule shows buys 2 / 2 and done; panel 1 shows about 10 jUSD drawn.",
          ko: "두 번째 TRADED 줄이 생기고, 규칙은 매수 2 / 2와 완료, 1번 패널의 인출액은 약 10 jUSD입니다.",
        },
      },
    ],
  },
  {
    id: "budget",
    title: { en: "4 · Budget used up", ko: "4 · 예산 소진" },
    proves: {
      en: "The cap holds: when the next buy is bigger than what is left of the mandate, the agent skips and draws nothing.",
      ko: "상한이 지켜집니다. 다음 매수가 위임의 남은 예산보다 크면 에이전트는 건너뛰고 아무것도 인출하지 않습니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: { ...RULE, maxBuys: 3 }, mandate: { capJusd: 8, expiresInMin: 1440 } },
    steps: [
      CLEAN, LOAD, OVER_FIRST, grant(8), add(3), START_THRESHOLD,
      UNDER_BUYS("5", "1 / 3"),
      OVER_REARMS,
      {
        do: { en: "Press “Move the YES ask under 0.50” again.", ko: "「YES 매도호가를 0.50 아래로」를 다시 누릅니다." },
        expect: {
          en: "A SKIP_BUDGET row: “size 5.00 > 3.0x remaining → no action”. Panel 1 still shows only the first draw.",
          ko: "「size 5.00 > 3.0x remaining → no action」 SKIP_BUDGET 줄이 생기고, 1번 패널의 인출액은 첫 번째 인출 그대로입니다.",
        },
        helper: "moveAskUnder",
      },
    ],
  },
  {
    id: "expiry",
    title: { en: "5 · Expiry", ko: "5 · 만료" },
    proves: {
      en: "The deadline holds on chain: once the mandate expires, the chain refuses the draw and the journal says so.",
      ko: "기한은 체인이 지킵니다. 위임이 만료되면 체인이 인출을 거절하고 저널이 그 사실을 적습니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: RULE, mandate: { capJusd: 20, expiresInMin: 2 } },
    steps: [
      CLEAN, LOAD,
      grant(20, { en: "The countdown starts at about 2 minutes", ko: "남은 시간이 약 2분에서 시작합니다" }),
      add(2), START_THRESHOLD,
      {
        do: {
          en: "Wait until the countdown in panel 1 passes zero, then one more minute.",
          ko: "1번 패널의 남은 시간이 0을 지난 뒤 1분 더 기다립니다.",
        },
        expect: {
          en:
            "Panel 1 shows EXPIRED. The journal gets a SKIP_EXPIRED row whose reason ends in “chain refused the draw: …”, and nothing is drawn after it. " +
            "If the reason says “block time trails the wall clock”, the fork has not mined a block since: any helper press mines one, and the next row is the refusal.",
          ko:
            "1번 패널에 「만료됨」이 뜹니다. 저널에 이유가 「chain refused the draw: …」로 끝나는 SKIP_EXPIRED 줄이 생기고, 그 뒤로는 인출이 없습니다. " +
            "이유가 「block time trails the wall clock」이면 포크가 그동안 블록을 만들지 않은 것입니다. 도우미를 한 번 누르면 블록이 생기고, 다음 줄이 거절입니다.",
        },
      },
    ],
  },
  {
    id: "stop-return",
    title: { en: "6 · Stop and return", ko: "6 · 중지와 반환" },
    proves: {
      en: "Stop ends everything the agent holds for this mandate: the scheduler stops, open orders are cancelled, and the tokens and the unfilled jUSD of cancelled orders go back to the owner.",
      ko: "중지는 이 위임으로 에이전트가 쥔 것을 정리합니다. 스케줄러가 멈추고, 미체결 주문이 취소되고, 토큰과 취소된 주문의 미체결 jUSD가 소유자에게 돌아갑니다.",
    },
    preset: { ...THRESHOLD_RUN, rule: RULE, mandate: MANDATE },
    steps: [
      CLEAN, LOAD, OVER_FIRST, grant(20), add(2), START_THRESHOLD, UNDER_BUYS("5", "1 / 2"),
      {
        do: { en: "In panel 1, press “Stop and return”.", ko: "1번 패널에서 「중지하고 반환」을 누릅니다." },
        expect: {
          en:
            "A list of steps: scheduler stopped; open orders cancelled (usually none, since the buy filled at once); one transfer with a tx hash for each outcome token the agent held; " +
            "a jUSD transfer only for the unfilled part of orders it just cancelled (jUSD drawn for an order that failed stays with the agent, and the step says how much). When every step shows ✓, MetaMask asks you to disable the delegation on chain; if any shows ✗, the mandate is left as it is so you can press again.",
          ko:
            "단계 목록이 나옵니다. 스케줄러 정지, 미체결 주문 취소(매수가 바로 체결되므로 대개 없음), 에이전트가 가진 결과 토큰마다 tx 해시가 붙은 전송 하나, " +
            "그리고 방금 취소한 주문의 미체결분이 있을 때만 그만큼의 jUSD 전송(주문이 실패한 인출분은 에이전트에 남고, 얼마인지 단계에 적힙니다). 모든 단계가 ✓이면 MetaMask가 온체인에서 위임을 끄라고 묻고, ✗가 하나라도 있으면 위임은 그대로 남아 다시 누를 수 있습니다.",
        },
      },
      {
        do: { en: "Look at Participants and Agent positions.", ko: "참여자 표와 에이전트 포지션을 봅니다." },
        expect: {
          en:
            "The agent shows no YES left for this market, and the owner's wallet holds what the agent bought. " +
            "A fill that had not settled yet arrives a few seconds later: press “Return again”, which sends only what has arrived. A second press with nothing new sends nothing.",
          ko:
            "에이전트에게 이 마켓의 YES가 남아 있지 않고, 에이전트가 산 만큼이 소유자 지갑에 있습니다. " +
            "아직 정산되지 않은 체결분은 몇 초 뒤에 도착합니다. 「다시 반환」을 누르면 도착한 것만 보냅니다. 새로 온 것이 없으면 아무것도 보내지 않습니다.",
        },
      },
    ],
  },
  {
    id: "news",
    title: { en: "7 · News strategy", ko: "7 · 뉴스 전략" },
    proves: {
      en: "The news strategy works as it did before the threshold strategy was added.",
      ko: "뉴스 전략이 기준값 전략을 넣기 전과 똑같이 동작합니다.",
    },
    preset: {
      strategy: "news",
      intervalSec: 60,
      mandate: MANDATE,
      dials: { cooldownSec: 60, edgeThreshold: 0.05, sizeJusd: 2.5, newsWithinHours: 48 },
    },
    steps: [
      CLEAN, LOAD, grant(20),
      {
        do: {
          en: "In panel 2, add one news item about the selected market (any recent headline).",
          ko: "2번 패널에서 고른 마켓에 관한 뉴스 하나를 넣습니다(최근 기사 아무것이나).",
        },
        expect: { en: "The item is listed under the market.", ko: "그 뉴스가 마켓 아래 목록에 보입니다." },
      },
      {
        do: {
          en: "In the Scheduler, pick “news”, then press “Start”.",
          ko: "스케줄러에서 「뉴스」를 고르고 「시작」을 누릅니다.",
        },
        expect: {
          en:
            "Journal rows with an estimate p and the cited news item, verdict TRADED or SKIP_EDGE, and no threshold. " +
            "After a trade, SKIP_COOLDOWN until 60 s have passed. These are the same kinds of rows as before this work.",
          ko:
            "추정 p와 인용한 뉴스가 있고 기준값은 없는 줄이 TRADED 나 SKIP_EDGE 판정으로 쌓입니다. " +
            "매수 뒤 60초가 지나기 전까지는 SKIP_COOLDOWN 입니다. 이 작업 전과 같은 종류의 줄입니다.",
        },
      },
    ],
  },
  {
    id: "switch",
    title: { en: "8 · Switching strategy", ko: "8 · 전략 바꾸기" },
    proves: {
      en: "A run uses one strategy: no rule fires during a news run, and the journal rows change kind when the strategy changes.",
      ko: "한 번의 실행은 전략 하나만 씁니다. 뉴스 실행 중에는 규칙이 발동하지 않고, 전략을 바꾸면 저널 줄의 종류도 바뀝니다.",
    },
    preset: { strategy: "news", intervalSec: 60, rule: RULE, mandate: MANDATE, dials: { cooldownSec: 60 } },
    steps: [
      {
        do: {
          en: "Continue from scenario 7 with the news run going. Press “Load values” (it fills the rule form), then in 2b press “Add”.",
          ko: "뉴스 실행이 도는 채로 시나리오 7에서 이어 갑니다. 「값 채우기」로 규칙 폼을 채우고 2b에서 「추가」를 누릅니다.",
        },
        expect: {
          en: "The rule is listed: buys 0 / 2, armed yes, active.",
          ko: "규칙이 목록에 보입니다. 매수 0 / 2, 장전 예, 활성.",
        },
        helper: "loadValues",
      },
      {
        do: { en: "Press “Move the YES ask under 0.50”.", ko: "「YES 매도호가를 0.50 아래로」를 누릅니다." },
        expect: {
          en: "New rows keep the news form (p, no threshold). The rule stays at buys 0 / 2: no rule fires in a news run.",
          ko: "새 줄은 여전히 뉴스 형태(p가 있고 기준값은 없음)입니다. 규칙은 매수 0 / 2 그대로이고, 뉴스 실행에서는 규칙이 발동하지 않습니다.",
        },
        helper: "moveAskUnder",
      },
      {
        do: {
          en: "Stop the scheduler, pick “threshold”, and press “Start”.",
          ko: "스케줄러를 멈추고 「기준값」을 골라 「시작」을 누릅니다.",
        },
        expect: {
          en: "The next row is a rule row with the ask against 0.50: the rule is armed and the ask is under, so it is a TRADED row, and the rule goes to 1 / 2.",
          ko: "다음 줄은 매도호가와 0.50을 나란히 적은 규칙 줄입니다. 규칙이 장전돼 있고 매도호가가 아래이므로 TRADED 이고, 규칙은 1 / 2가 됩니다.",
        },
      },
      {
        do: {
          en: "Stop again, pick “news”, and press “Start”.",
          ko: "다시 멈추고 「뉴스」를 골라 「시작」을 누릅니다.",
        },
        expect: {
          en: "The rows switch back to the news form, and the rule's count does not move.",
          ko: "줄이 다시 뉴스 형태로 바뀌고, 규칙의 매수 횟수는 그대로입니다.",
        },
      },
    ],
  },
];

/** The price the two helpers move the ask across. */
export function scenarioPrice(s: TestScenario): number {
  return s.preset.rule?.threshold ?? 0.5;
}
