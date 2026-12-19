// Combo Vault 데모의 글과 모양 (2026-12-19). 클라이언트에서도 읽는다. 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md D부.
import { formatUnits } from "viem";
import { bi, type Bi, type DemoScenario } from "./demo-scenarios";

/// FakeMarkets.sol 의 다섯 마켓. 순서가 체인의 id 다. 처음 확률과 그룹은 체인이 정하고, 여기에는 이름만 있다.
export const MARKETS: Bi[] = [
  bi("It rains in Seoul on Saturday", "토요일 서울에 비가 온다"),
  bi("Saturday's Han River fireworks are called off", "토요일 한강 불꽃축제가 취소된다"),
  bi("The Blue Team wins the cup final", "블루팀이 컵 결승에서 이긴다"),
  bi("Candidate A becomes mayor", "A 후보가 시장에 당선된다"),
  bi("The lander touches down on the Moon", "착륙선이 달에 내려앉는다"),
];
export const GROUPS: Bi[] = [bi("Saturday's weather", "토요일 날씨"), bi("Football", "축구"), bi("Election", "선거"), bi("Space", "우주")];

// 금액은 jUSD 의 가장 작은 단위(소수 여섯 자리), 확률과 엣지는 1e18 = 100%. BigInt 는 JSON 에 실리지 않아 글자로 보낸다.
export type QuoteView = { fairChance: string; edge: string; payout: string };
export type TicketView = QuoteView & {
  id: number;
  legs: number[];
  stake: string;
  status: "open" | "won" | "lost";
  /// 정산한 티켓만: 정산 앞뒤의 LP 자금.
  funds: { before: string; after: string } | null;
};
export type VaultView = {
  vault: string;
  funds: string;
  stakes: string;
  owed: string;
  limit: string;
  lpShares: string;
  /// 지금 전부 빼면 받는 돈.
  lpWorth: string;
  bettorJusd: string;
  markets: { chance: number; group: number; outcome: "open" | "yes" | "no" }[];
  tickets: TicketView[];
};
/// problem 은 체인이 꺼졌거나 배포가 안 된 때의 DemoError 코드.
export type ComboState = { problem: string } | { problem?: undefined; yours: VaultView; scenario: VaultView | null };

/// 두 자리 아래는 버린다. 받을 돈을 실제보다 크게 보이지 않는다.
export const usd = (raw: string) => {
  const [whole, rest = ""] = formatUnits(BigInt(raw), 6).split(".");
  return `${Number(whole).toLocaleString("en-US")}.${rest.padEnd(2, "0").slice(0, 2)}`;
};
export const pct = (raw: string) => `${+(Number(raw) / 1e16).toFixed(2)}%`;

/// 컨트랙트가 거절한 이유. 키는 컨트랙트의 에러 이름이다.
export const WHY: Record<string, Bi> = {
  OverLimit: bi("Refused: with this ticket the vault would owe more than half of the LP's funds.", "거절: 이 티켓을 팔면 볼트가 줄 돈이 LP 자금의 절반을 넘습니다."),
  LinkedLegs: bi("Refused: two of the legs belong to the same group, so they can't be priced as independent.", "거절: 같은 그룹의 레그가 둘 있습니다. 서로 얽혀 있어서 확률을 곱할 수 없습니다."),
  PayoutTooLow: bi("Refused: the odds moved after your quote, and the payout would be lower than you were shown. Get a new quote.", "거절: 견적을 받은 뒤 확률이 바뀌어서, 지금 사면 그때 본 금액보다 적게 받습니다. 견적을 다시 받아 주세요."),
  WrongLegCount: bi("Refused: a ticket needs two to four legs.", "거절: 티켓에는 레그가 두 개에서 네 개까지 들어갑니다."),
  MarketResolved: bi("Refused: that market already has a result.", "거절: 이미 결과가 나온 마켓입니다."),
  NotResolved: bi("Not yet: a leg is still waiting for its result.", "아직 정산할 수 없습니다. 결과가 나오지 않은 레그가 있습니다."),
  AlreadySettled: bi("This ticket is already settled.", "이미 정산한 티켓입니다."),
  FundsInUse: bi("Refused: the open tickets may need that money. At least twice what the vault could owe has to stay.", "거절: 열린 티켓에 줄 돈이 모자랄 수 있습니다. 볼트가 줄 수도 있는 돈의 두 배는 남아 있어야 합니다."),
  NotEnoughShares: bi("Refused: the LP doesn't have that many shares.", "거절: LP의 지분이 그만큼 없습니다."),
  ZeroAmount: bi("Enter an amount above zero.", "0보다 큰 금액을 넣어 주세요."),
  ChanceOutOfRange: bi("A chance stays between 10% and 90%.", "확률은 10%에서 90% 사이에서만 움직입니다."),
  BadAmount: bi("Enter a number up to 1,000,000 with at most six decimals.", "1,000,000 이하의 숫자를 소수점 아래 여섯 자리까지 넣어 주세요."),
};

export const SCENARIOS: DemoScenario[] = [
  {
    id: "1",
    title: bi("A fair ticket", "공정한 티켓"),
    expect: bi("Three legs, 10 jUSD. The ticket shows the fair chance, the edge and the payout, and the three numbers add up.", "레그 세 개에 10 jUSD를 겁니다. 티켓에 공정 확률, 엣지, 당첨금이 나란히 나오고 세 숫자가 서로 맞아떨어집니다."),
  },
  {
    id: "2",
    title: bi("The edge grows", "커지는 엣지"),
    expect: bi("The same 5 jUSD combo is bought 13 times. Each ticket has a higher edge than the last, up to nearly 19%.", "같은 조합을 5 jUSD씩 열세 번 삽니다. 살 때마다 엣지가 올라 19% 가까이 갑니다."),
  },
  {
    id: "3",
    title: bi("The limit", "한도"),
    expect: bi("A 67 jUSD ticket would take the vault past its limit, and the contract refuses it. A 66 jUSD ticket still fits.", "67 jUSD짜리 티켓은 볼트의 한도를 넘어서 컨트랙트가 거절합니다. 66 jUSD는 아직 살 수 있습니다."),
  },
  {
    id: "4",
    title: bi("Linked legs", "얽힌 레그"),
    expect: bi("Rain and the cancelled fireworks are in one group. The vault refuses to price them together.", "비와 불꽃축제 취소는 같은 그룹입니다. 볼트는 둘을 묶은 티켓에 값을 매기지 않습니다."),
  },
  {
    id: "5",
    title: bi("Odds moved", "바뀐 확률"),
    expect: bi("The chance of rain goes from 50% to 55% between the quote and the purchase. The purchase reverts on its minimum payout.", "견적을 받고 사기 전에 비 올 확률이 50%에서 55%로 오릅니다. 최소 당첨금에 못 미쳐 구매가 되돌려집니다."),
  },
  {
    id: "6",
    title: bi("Settle", "정산"),
    expect: bi("All legs of one ticket win and the bettor is paid. One leg of another loses and its stake stays in the vault.", "한 티켓은 레그가 모두 맞아 당첨금이 나갑니다. 다른 티켓은 하나가 틀려서 건 돈이 볼트에 남습니다."),
  },
];
