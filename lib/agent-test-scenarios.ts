// lib/agent-test-scenarios.ts — the nine test scenarios of the shopping agent (2026-12-16, Store ST6).
//
// Plan: alice/docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md, section 4. They replace the eight scenarios
// for trading on Verex (2026-12-11). Not lib/agent-scenarios.ts: that name holds the diagrams of /live/aa/scenarios.
//
// One entry per scenario, in English and Korean. Two screens read it: the console's scenario panel, where the buttons
// work, and the panel on the public page /live/agent, which only shows the steps. The same nine run without a browser in
// scripts/store-shop-e2e.mts.

import { pick, type Lang } from "./i18n";

export type Bi = { ko: string; en: string };

/** What "Load values" puts in the fields of panels 1 to 3. */
export type ScenarioPreset = {
  mandate: { capJusd: number; expiresInMin: number };
  rule: { limit: number; quantity: number; maxBuys: number };
  intervalSec: number;
};

/** The buttons that do something on the chain: POST /api/agent/scenario. The two `try…` ones only ask and send nothing. */
export type ScenarioHelper = "startSale" | "endSale" | "sellOut" | "restock" | "tryPurchase" | "tryTransfer";

/** What runs under a step: the standards and protocols by name, and what they do there (jay, 2026-12-15).
 *  An entry with no `ids` is a plain sentence, for a step that reaches no wallet and no chain. */
export type ScenarioUse = { ids: string[]; role: Bi };

export type ScenarioStep = {
  do: Bi;
  expect: Bi;
  uses: ScenarioUse[];
  helper?: "loadValues" | ScenarioHelper;
};

export type TestScenario = {
  id: string;
  title: Bi;
  proves: Bi;
  preset: ScenarioPreset;
  steps: ScenarioStep[];
};

const PRESET: ScenarioPreset = {
  mandate: { capJusd: 20, expiresInMin: 60 },
  rule: { limit: 3, quantity: 1, maxBuys: 2 },
  intervalSec: 15,
};

/** The values in one line, the same on both screens. */
export const presetText = ({ mandate: m, rule: r, intervalSec }: ScenarioPreset, lang: Lang) =>
  pick(
    lang,
    `상한 ${m.capJusd} jUSD, ${m.expiresInMin}분 뒤 만료 · ${r.limit} jUSD 이하면 ${r.quantity}개, 최대 ${r.maxBuys}번 · ${intervalSec}초마다 확인`,
    `cap ${m.capJusd} jUSD, expires in ${m.expiresInMin} min · ${r.quantity} at ${r.limit} jUSD or less, up to ${r.maxBuys} purchases · checks every ${intervalSec} s`,
  );

// ── Standards and protocols, by what they do ──────────────────────────────
//
// Read from the code, not from the specs: MandatePanel (grant, stop), lib/store-pay.ts and lib/delegation.ts (purchase),
// app/api/agent/scenario (helpers). They describe a run with the Jayverse Wallet on the Sepolia fork. The target, the
// function and the deadline are kept by the Delegation Framework's caveat contracts, not by ERC-7710 itself. The budget
// is the token's own allowance.

const none = (en: string, ko: string): ScenarioUse[] => [{ ids: [], role: { en, ko } }];

const GRANT_USES: ScenarioUse[] = [
  {
    ids: ["EIP-6963", "EIP-1193"],
    role: {
      en: "The console finds the wallets in this browser and talks to the one you picked.",
      ko: "콘솔이 이 브라우저에 있는 지갑을 찾고, 고른 지갑과 통신합니다.",
    },
  },
  {
    ids: ["EIP-7702"],
    role: {
      en: "Your own address must already carry smart-account code. The server checks this before it builds anything to sign.",
      ko: "내 주소에 스마트 계정 코드가 이미 붙어 있어야 합니다. 서버가 서명할 내용을 만들기 전에 확인합니다.",
    },
  },
  {
    ids: ["EIP-712", "Delegation Framework"],
    role: {
      en: "You sign a delegation for this agent with three conditions: only this Store, only its buy function, and only until the deadline.",
      ko: "이 에이전트에게 주는 위임에 서명합니다. 이 스토어만, 구매 함수만, 정한 시각까지만이라는 조건 세 개가 들어갑니다.",
    },
  },
  {
    ids: ["ERC-20"],
    role: {
      en: "You approve the Store to take jUSD up to the cap. That allowance is the agent's budget, and the token itself counts it down.",
      ko: "스토어가 상한까지 jUSD를 가져가도록 허용합니다. 이 허용량이 에이전트의 예산이고, 얼마가 남았는지는 토큰이 직접 셉니다.",
    },
  },
];

const BUY_USES: ScenarioUse[] = [
  {
    ids: ["ERC-7710", "Delegation Framework"],
    role: {
      en: "The agent sends your delegation to the DelegationManager contract, which checks the Store, the function and the deadline.",
      ko: "에이전트가 내 위임을 DelegationManager 컨트랙트로 보내고, 이 컨트랙트가 스토어와 함수와 기한을 검사합니다.",
    },
  },
  {
    ids: ["EIP-7702", "ERC-1271"],
    role: {
      en: "The code on your address confirms that you signed the delegation, and then your account itself calls buy.",
      ko: "내 주소에 붙은 코드가 내가 서명한 위임인지 확인하고, 내 계정이 직접 구매 함수를 부릅니다.",
    },
  },
  {
    ids: ["ERC-20"],
    role: {
      en: "The Store takes the price from your account, out of the allowance.",
      ko: "스토어가 허용량 안에서 내 계정의 jUSD를 가져갑니다.",
    },
  },
  {
    ids: ["ERC-1155"],
    role: { en: "The Golden Carrot is created in your account.", ko: "황금 당근이 내 계정에 발행됩니다." },
  },
];

const STOP_USES: ScenarioUse[] = [
  {
    ids: ["EIP-1193", "Delegation Framework"],
    role: {
      en: "Your wallet sends disableDelegation, and the chain refuses this delegation from then on.",
      ko: "내 지갑이 disableDelegation을 보내면 그때부터 체인이 이 위임을 거절합니다.",
    },
  },
  {
    ids: ["ERC-20"],
    role: { en: "Your wallet sets the Store's allowance back to 0.", ko: "내 지갑이 스토어의 허용량을 0으로 되돌립니다." },
  },
];

const KEEPER_USES = none(
  "The Store's owner account changes its own item with an ordinary transaction. Your mandate isn't involved.",
  "스토어 주인 계정이 자기 상품을 바꾸는 평범한 트랜잭션입니다. 위임과는 상관없습니다.",
);

const TRY_USES: ScenarioUse[] = [
  {
    ids: ["ERC-7710", "Delegation Framework"],
    role: {
      en: "The agent's call is only simulated on the chain, so the answer is real but no transaction is sent.",
      ko: "에이전트의 호출을 체인에서 모의로만 실행합니다. 답은 진짜이고 트랜잭션은 보내지 않습니다.",
    },
  },
];

// ── Steps that several scenarios share ────────────────────────────────────

const CLEAN: ScenarioStep = {
  do: {
    en: "If a mandate from an earlier run is still there, press “Stop and switch off” in panel 1.",
    ko: "앞에서 준 위임이 남아 있으면 1번 패널에서 「중지하고 위임 끄기」를 누릅니다.",
  },
  expect: {
    en: "Panel 1 shows no mandate, only the “Grant mandate” button.",
    ko: "1번 패널에 위임이 없고 「위임 부여」 버튼만 보입니다.",
  },
  uses: STOP_USES,
};

const LOAD: ScenarioStep = {
  do: { en: "Press “Load values”.", ko: "「값 채우기」를 누릅니다." },
  expect: {
    en: "The fields in panels 1, 2 and 3 now hold this scenario's values. Nothing is created yet. Panel 2 shows its fields once there is a mandate.",
    ko: "1, 2, 3번 패널의 입력 칸에 이 시나리오의 값이 들어갑니다. 아직 만들어진 것은 없습니다. 2번 패널의 칸은 위임을 준 뒤에 보입니다.",
  },
  uses: none("It only fills in the form.", "입력 칸만 채웁니다."),
  helper: "loadValues",
};

const END_SALE: ScenarioStep = {
  do: { en: "Press “End the sale”.", ko: "「할인 끝」을 누릅니다." },
  expect: {
    en: "The Golden Carrot costs 5.00 jUSD, which is over the rule's limit of 3.00.",
    ko: "황금 당근이 5.00 jUSD가 되어 규칙의 한도 3.00보다 비쌉니다.",
  },
  uses: KEEPER_USES,
  helper: "endSale",
};

const grant = (capJusd = PRESET.mandate.capJusd, expect?: Bi): ScenarioStep => ({
  do: {
    en: "In panel 1, connect the Jayverse Wallet and press “Grant mandate”. If Preflight asks for a smart account or jUSD, do that first.",
    ko: "1번 패널에서 Jayverse Wallet을 연결하고 「위임 부여」를 누릅니다. 프리플라이트가 스마트 계정이나 jUSD를 요구하면 그것부터 합니다.",
  },
  expect: {
    en: `Panel 1 shows ${capJusd.toFixed(2)} left of ${capJusd.toFixed(2)} jUSD with the ON-CHAIN badge.${expect ? ` ${expect.en}` : ""}`,
    ko: `1번 패널에 남은 예산 ${capJusd.toFixed(2)} / ${capJusd.toFixed(2)} jUSD와 「온체인 강제」 배지가 보입니다.${expect ? ` ${expect.ko}` : ""}`,
  },
  uses: GRANT_USES,
});

const ADD_RULE: ScenarioStep = {
  do: { en: "In panel 2, press “Add rule”.", ko: "2번 패널에서 「규칙 추가」를 누릅니다." },
  expect: {
    en: "One rule: 1 at 3.00 jUSD or less, 0 of 2 purchases, waiting for a sale.",
    ko: "규칙이 하나 생깁니다. 3.00 jUSD 이하면 1개, 2번 중 0번 구매, 할인을 기다리는 중입니다.",
  },
  uses: none("The rule is a row in rabbit's database, not on the chain.", "규칙은 체인이 아니라 rabbit의 DB에 저장됩니다."),
};

const START: ScenarioStep = {
  do: { en: "In panel 3, press “Start”.", ko: "3번 패널에서 「시작」을 누릅니다." },
  expect: { en: "The panel says it is running every 15 s.", ko: "패널에 15초마다 실행 중이라고 나옵니다." },
  uses: none(
    "A timer starts on the rabbit server. Starting it calls no wallet and sends nothing.",
    "rabbit 서버의 타이머가 켜질 뿐입니다. 지갑을 부르지도, 무언가를 보내지도 않습니다.",
  ),
};

const saleBuys = (left: string, buys: 1 | 2): ScenarioStep => ({
  do: { en: "Press “Start a sale”.", ko: "「할인 시작」을 누릅니다." },
  expect: {
    en:
      `The price drops to 3.00. Within about 15 s the journal has a BOUGHT row with a transaction, panel 1 shows ${left} left, and the rule says ${buys} of 2 purchases` +
      (buys === 1 ? ", already bought in this sale." : ", all purchases made. The scheduler then reports that no active rule is left, because this one is finished."),
    ko:
      `가격이 3.00으로 내려갑니다. 15초쯤 안에 저널에 트랜잭션이 붙은 「구매함」 줄이 생기고, 1번 패널의 남은 예산이 ${left}이 되며, 규칙에 2번 중 ${buys}번 구매라고 나옵니다. ` +
      (buys === 1 ? "규칙 옆에는 이번 할인에서 이미 샀다고 적힙니다." : "정한 횟수를 다 샀으므로, 그다음부터 스케줄러는 쓸 규칙이 없다고 알립니다."),
  },
  uses: [...KEEPER_USES, ...BUY_USES],
  helper: "startSale",
});

const SALE_OVER: ScenarioStep = {
  do: { en: "Press “End the sale” and wait for the next journal row.", ko: "「할인 끝」을 누르고 저널의 다음 줄을 기다립니다." },
  expect: {
    en: "An OVER THE LIMIT row ending in “(the rule can buy again at the next sale)”. The rule is waiting for a sale again.",
    ko: "「(the rule can buy again at the next sale)」로 끝나는 「한도보다 비쌈」 줄이 생기고, 규칙이 다시 할인을 기다립니다.",
  },
  uses: KEEPER_USES,
  helper: "endSale",
};

const goOn = (en: string, ko: string, expect: Bi): ScenarioStep => ({
  do: { en, ko },
  expect,
  uses: none("It keeps the mandate and the rule you already have.", "이미 있는 위임과 규칙을 그대로 이어 씁니다."),
});

// ── The nine scenarios (plan, section 4) ──────────────────────────────────

export const TEST_SCENARIOS: TestScenario[] = [
  {
    id: "price-above",
    title: { en: "1 · Price above", ko: "1 · 가격이 위에 있을 때" },
    proves: {
      en: "While the Golden Carrot costs more than your limit, the agent buys nothing. It only writes down why.",
      ko: "황금 당근이 한도보다 비싼 동안 에이전트는 아무것도 사지 않고 이유만 적습니다.",
    },
    preset: PRESET,
    steps: [
      CLEAN, LOAD, END_SALE, grant(), ADD_RULE, START,
      {
        do: { en: "Watch the journal for a minute.", ko: "저널을 1분 동안 지켜봅니다." },
        expect: {
          en: "An OVER THE LIMIT row every 15 s, such as “price 5.00 is over the limit 3.00 → no purchase”. The budget left stays at 20.00.",
          ko: "「price 5.00 is over the limit 3.00 → no purchase」 같은 「한도보다 비쌈」 줄이 15초마다 쌓이고, 남은 예산은 20.00 그대로입니다.",
        },
        uses: none(
          "The server reads the price from the Store contract and writes the journal. Nothing is signed or sent.",
          "서버가 스토어 컨트랙트에서 가격을 읽고 저널에 적기만 합니다. 서명도 트랜잭션도 없습니다.",
        ),
      },
    ],
  },
  {
    id: "sale",
    title: { en: "2 · Sale", ko: "2 · 할인" },
    proves: {
      en: "When the price drops to your limit, the agent buys once. The item is in your account, and the jUSD went from you to the Store, never to the agent.",
      ko: "가격이 한도까지 내려오면 에이전트가 한 번 삽니다. 물건은 내 계정에 있고, 돈은 에이전트를 거치지 않고 나에게서 스토어로 갔습니다.",
    },
    preset: PRESET,
    steps: [
      goOn("Continue from scenario 1 with the scheduler running.", "스케줄러를 켜 둔 채로 시나리오 1에서 이어 갑니다.", {
        en: "The rule says 0 of 2 purchases, waiting for a sale.",
        ko: "규칙에 2번 중 0번 구매, 할인을 기다리는 중이라고 나옵니다.",
      }),
      saleBuys("17.00", 1),
      {
        do: { en: "Look at Positions and Participants.", ko: "포지션과 참여자를 봅니다." },
        expect: {
          en: "Positions has one more Golden Carrot. Your jUSD is down by 3, the Store's is up by 3, and the agent still has 0.00.",
          ko: "포지션의 황금 당근이 하나 늘었습니다. 내 jUSD는 3 줄고 스토어는 3 늘었으며, 에이전트는 여전히 0.00입니다.",
        },
        uses: [
          {
            ids: ["ERC-1155", "ERC-20"],
            role: {
              en: "Both panels only read balances from the two contracts.",
              ko: "두 패널 모두 컨트랙트에서 잔고를 읽기만 합니다.",
            },
          },
        ],
      },
    ],
  },
  {
    id: "re-arm",
    title: { en: "3 · Re-arm", ko: "3 · 재장전" },
    proves: {
      en: "The agent buys once per sale. It buys a second time only after the price has gone back up and come down again.",
      ko: "할인 한 번에 한 번만 삽니다. 가격이 다시 올랐다가 내려와야 두 번째로 삽니다.",
    },
    preset: PRESET,
    steps: [
      goOn("Continue from scenario 2 and leave the sale on for a minute.", "시나리오 2에서 이어, 할인을 1분 동안 그대로 둡니다.", {
        en: "ALREADY BOUGHT rows. The price is still low enough, but nothing more is bought.",
        ko: "「이번 할인엔 이미 삼」 줄이 쌓입니다. 가격은 여전히 한도 안이지만 더 사지 않습니다.",
      }),
      SALE_OVER,
      saleBuys("14.00", 2),
    ],
  },
  {
    id: "budget",
    title: { en: "4 · Budget used up", ko: "4 · 예산 소진" },
    proves: {
      en: "The cap holds. Once the allowance is spent, the chain refuses the next purchase.",
      ko: "상한이 지켜집니다. 허용한 금액을 다 쓰면 체인이 다음 구매를 거절합니다.",
    },
    preset: { ...PRESET, mandate: { capJusd: 3, expiresInMin: 60 } },
    steps: [
      CLEAN, LOAD, END_SALE, grant(3), ADD_RULE, START, saleBuys("0.00", 1), SALE_OVER,
      {
        do: { en: "Press “Start a sale” again.", ko: "「할인 시작」을 다시 누릅니다." },
        expect: {
          en: "A BUDGET SPENT row ending in “refused on chain: ERC20InsufficientAllowance(…)”. Panel 1 shows EXHAUSTED, and you have no second carrot.",
          ko: "「refused on chain: ERC20InsufficientAllowance(…)」로 끝나는 「예산 소진」 줄이 생깁니다. 1번 패널에는 「예산 소진」 배지가 보이고, 당근은 더 늘지 않습니다.",
        },
        uses: [
          ...KEEPER_USES,
          {
            ids: ["ERC-20"],
            role: {
              en: "The agent asks the chain anyway, and the token refuses because the allowance is gone.",
              ko: "에이전트가 그래도 체인에 물어보고, 허용량이 없으니 토큰이 거절합니다.",
            },
          },
        ],
        helper: "startSale",
      },
    ],
  },
  {
    id: "expiry",
    title: { en: "5 · Expiry", ko: "5 · 만료" },
    proves: {
      en: "The deadline holds without anyone switching anything off. Once it passes, the chain refuses.",
      ko: "아무도 끄지 않아도 기한이 지켜집니다. 시각이 지나면 체인이 거절합니다.",
    },
    preset: { ...PRESET, mandate: { capJusd: 20, expiresInMin: 2 } },
    steps: [
      CLEAN, LOAD, END_SALE,
      grant(20, { en: "The countdown starts at about 2 minutes.", ko: "남은 시간은 약 2분에서 시작합니다." }),
      ADD_RULE, START,
      {
        do: { en: "Wait until the countdown in panel 1 reaches zero.", ko: "1번 패널의 남은 시간이 0이 될 때까지 기다립니다." },
        expect: {
          en:
            "Panel 1 shows EXPIRED, and the journal switches to MANDATE ENDED rows ending in “refused on chain: TimestampEnforcer:expired-delegation”. " +
            "The very first one may say the chain's clock is a little behind. The next one is the refusal.",
          ko:
            "1번 패널에 「만료됨」이 뜨고, 저널에는 「refused on chain: TimestampEnforcer:expired-delegation」으로 끝나는 「위임 끝남」 줄이 쌓입니다. " +
            "첫 줄에는 체인의 시계가 조금 늦다고 적힐 수 있고, 그러면 그다음 줄이 거절입니다.",
        },
        uses: TRY_USES,
      },
      {
        do: { en: "Press “Start a sale”.", ko: "「할인 시작」을 누릅니다." },
        expect: {
          en: "The price is within the limit now, but the rows stay MANDATE ENDED and nothing is bought.",
          ko: "가격이 한도 안으로 들어왔는데도 「위임 끝남」 줄만 계속 쌓이고 아무것도 사지 않습니다.",
        },
        uses: [...KEEPER_USES, ...TRY_USES],
        helper: "startSale",
      },
    ],
  },
  {
    id: "wrong-shop",
    title: { en: "6 · Wrong shop", ko: "6 · 다른 가게" },
    proves: {
      en: "The mandate works at this Store only. If the agent tries to send your jUSD anywhere else, the delegation refuses.",
      ko: "위임은 이 스토어에서만 통합니다. 에이전트가 내 jUSD를 다른 곳으로 보내려 하면 위임이 거절합니다.",
    },
    preset: PRESET,
    steps: [
      CLEAN, LOAD, grant(),
      {
        do: {
          en: "Press “Try to take 1 jUSD”. It plays a thief who has the agent's key and tries to move your jUSD to the agent's own address.",
          ko: "「1 jUSD 빼내 보기」를 누릅니다. 에이전트의 키를 훔친 사람이 내 jUSD를 에이전트 주소로 옮기려는 상황입니다.",
        },
        expect: {
          en: "The chain refuses with “AllowedTargetsEnforcer:target-address-not-allowed”. In Participants the agent still has 0.00 jUSD.",
          ko: "체인이 「AllowedTargetsEnforcer:target-address-not-allowed」라며 거절합니다. 참여자 표에서 에이전트의 jUSD는 0.00 그대로입니다.",
        },
        uses: TRY_USES,
        helper: "tryTransfer",
      },
    ],
  },
  {
    id: "stop",
    title: { en: "7 · Stop", ko: "7 · 중지" },
    proves: {
      en: "Once you switch the delegation off, the chain refuses the next purchase, and there is nothing to get back.",
      ko: "위임을 끄면 체인이 다음 구매를 거절하고, 돌려받을 것도 없습니다.",
    },
    preset: PRESET,
    steps: [
      CLEAN, LOAD, END_SALE, grant(), ADD_RULE, START, saleBuys("17.00", 1),
      {
        do: {
          en: "In panel 1, press “Stop and switch off”.",
          ko: "1번 패널에서 「중지하고 위임 끄기」를 누릅니다.",
        },
        expect: {
          en: "The scheduler stops, your wallet sends two transactions, and panel 1 says “Switched off.”",
          ko: "스케줄러가 멈추고, 지갑이 트랜잭션 두 개를 보낸 뒤, 1번 패널에 껐다고 나옵니다.",
        },
        uses: STOP_USES,
      },
      {
        do: {
          en: "The sale is still on. Press “Try a purchase” to ask the chain for the purchase the agent made a moment ago.",
          ko: "할인은 아직 진행 중입니다. 「구매 시도해 보기」를 눌러, 조금 전 에이전트가 한 것과 똑같은 구매를 체인에 물어봅니다.",
        },
        expect: {
          en: "The chain refuses with “CannotUseADisabledDelegation()”.",
          ko: "체인이 「CannotUseADisabledDelegation()」이라며 거절합니다.",
        },
        uses: TRY_USES,
        helper: "tryPurchase",
      },
      {
        do: { en: "Look at Positions and Participants.", ko: "포지션과 참여자를 봅니다." },
        expect: {
          en: "The carrot is in your account and the agent has 0.00 jUSD, as it always did. There is nothing to return.",
          ko: "당근은 내 계정에 있고, 에이전트의 jUSD는 처음부터 지금까지 0.00입니다. 돌려받을 것이 없습니다.",
        },
        uses: none("The panels only read balances.", "패널은 잔고를 읽기만 합니다."),
      },
    ],
  },
  {
    id: "price-moved",
    title: { en: "8 · Price moved", ko: "8 · 가격이 움직임" },
    proves: {
      en: "If the price goes up between the decision and the purchase, the Store refuses, because your limit travels with the purchase as maxPrice.",
      ko: "판단과 구매 사이에 가격이 오르면 스토어가 거절합니다. 내 한도가 maxPrice로 구매에 같이 실려 가기 때문입니다.",
    },
    preset: PRESET,
    steps: [
      CLEAN, LOAD,
      {
        do: {
          en: "Press “Start a sale”. Leave the scheduler stopped in this one: the real gap lasts well under a second, so you walk through it by hand.",
          ko: "「할인 시작」을 누릅니다. 이번에는 스케줄러를 켜지 않습니다. 실제로는 1초도 안 되는 틈이라 손으로 천천히 따라갑니다.",
        },
        expect: { en: "The Golden Carrot costs 3.00 jUSD.", ko: "황금 당근이 3.00 jUSD가 됩니다." },
        uses: KEEPER_USES,
        helper: "startSale",
      },
      grant(), ADD_RULE,
      {
        do: { en: "Press “Try a purchase”. This is the moment the agent decides.", ko: "「구매 시도해 보기」를 누릅니다. 에이전트가 사기로 판단하는 순간입니다." },
        expect: {
          en: "The chain would allow the purchase at 3.00. Nothing is sent.",
          ko: "체인이 3.00에 사는 것을 허락하겠다고 답합니다. 보낸 것은 없습니다.",
        },
        uses: TRY_USES,
        helper: "tryPurchase",
      },
      {
        do: { en: "Press “End the sale”, so the price goes up before the purchase is sent.", ko: "「할인 끝」을 눌러, 구매를 보내기 전에 가격을 올립니다." },
        expect: { en: "The Golden Carrot costs 5.00 jUSD.", ko: "황금 당근이 5.00 jUSD가 됩니다." },
        uses: KEEPER_USES,
        helper: "endSale",
      },
      {
        do: { en: "Press “Try a purchase” again. The call is exactly the same as before.", ko: "「구매 시도해 보기」를 다시 누릅니다. 아까와 완전히 같은 호출입니다." },
        expect: {
          en: "The Store refuses with “price above maxPrice”. Without that limit you would have paid 5.00.",
          ko: "스토어가 「price above maxPrice」라며 거절합니다. 이 한도가 없었다면 5.00을 냈을 것입니다.",
        },
        uses: TRY_USES,
        helper: "tryPurchase",
      },
    ],
  },
  {
    id: "sold-out",
    title: { en: "9 · Sold out", ko: "9 · 품절" },
    proves: {
      en: "When the stock is zero, the Store refuses and the journal says why. The rule keeps waiting and buys once there is stock again.",
      ko: "재고가 0이면 스토어가 거절하고, 저널에 이유가 남습니다. 규칙은 계속 기다리다가 물건이 다시 들어오면 삽니다.",
    },
    preset: PRESET,
    steps: [
      CLEAN, LOAD, END_SALE,
      {
        do: { en: "Press “Sell out”.", ko: "「품절시키기」를 누릅니다." },
        expect: { en: "The Store has 0 Golden Carrots.", ko: "스토어의 황금 당근 재고가 0이 됩니다." },
        uses: KEEPER_USES,
        helper: "sellOut",
      },
      grant(), ADD_RULE, START,
      {
        do: { en: "Press “Start a sale”.", ko: "「할인 시작」을 누릅니다." },
        expect: {
          en: "CAN'T BUY rows ending in “refused on chain: not enough stock”. The budget left stays at 20.00, and the rule is still waiting for a sale.",
          ko: "「refused on chain: not enough stock」으로 끝나는 「살 수 없음」 줄이 쌓입니다. 남은 예산은 20.00 그대로이고, 규칙도 계속 기다립니다.",
        },
        uses: [...KEEPER_USES, ...TRY_USES],
        helper: "startSale",
      },
      {
        do: { en: "Press “Restock”. It puts 100 on the shelf.", ko: "「다시 채우기」를 누릅니다. 재고가 100개가 됩니다." },
        expect: {
          en: "Within about 15 s a BOUGHT row appears, and panel 1 shows 17.00 left.",
          ko: "15초쯤 안에 「구매함」 줄이 생기고, 1번 패널의 남은 예산이 17.00이 됩니다.",
        },
        uses: [...KEEPER_USES, ...BUY_USES],
        helper: "restock",
      },
    ],
  },
];
