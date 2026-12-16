import { encodeFunctionData, formatUnits, parseEventLogs, type Address, type Hex } from "viem";
import type { Delegation } from "@metamask/smart-accounts-kit";
import { JUSD_DECIMALS, STORE_ABI, type Buyer } from "./store-items";
import { redeemMandateCall, simulateMandateCall, type MandateCall, type MandateTerms } from "./delegation";

// 쇼핑 에이전트가 쓰는 돈이 **어디 있고 어떻게 나가는지** 아는 곳은 이 파일 하나다 (서버 전용, 2026-12-15, ST4).
// 계획: alice docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md.
//
// 돈은 소유자의 계정에 그대로 있다. 소유자가 두 가지를 해 두면 에이전트가 산다:
//   1. jUSD.approve(스토어, 상한) — 이 허용량이 곧 예산이다. 토큰이 세고, 스토어만 쓸 수 있다.
//   2. "스토어의 buy 만, 이 시각까지" 라는 위임 하나에 서명.
// 살 때는 소유자의 계정이 buy 를 부른다. jUSD 는 소유자에게서 스토어로 바로 가고 물건은 소유자에게 온다.
// 에이전트의 지갑은 가스만 내고 jUSD 를 만지지 않는다.

/** 위임이 허락하는 유일한 함수. */
const BUY = "buy(uint256,uint256,uint256)";

/** 스토어 쇼핑 위임의 조건. 만들 때와 저장 전에 확인할 때 같은 것을 쓴다. */
export const storeTerms = (store: Address, owner: Address, expiresAt: Date): MandateTerms => ({
  delegator: owner,
  target: store,
  method: BUY,
  expiresAtSec: Math.floor(expiresAt.getTime() / 1000),
});

/** 화면과 DB 가 쓰는 사람 단위 금액. */
export const toJusd = (v: string | bigint) => Number(formatUnits(BigInt(v), JUSD_DECIMALS));

/** 에이전트가 지금 실제로 쓸 수 있는 돈: 남은 허용량과 소유자의 잔고 중 작은 쪽. 둘 다 체인에서 읽은 값이다. */
export function budgetOf(b: Buyer): bigint {
  const [allowed, held] = [BigInt(b.allowance), BigInt(b.jusd)];
  return allowed < held ? allowed : held;
}

/** 한 번의 구매. `maxPrice` 는 한 개 값의 한도(최소 단위) — 그 사이 값이 오르면 스토어가 거절한다. */
export type Purchase = { mandate: Delegation; store: Address; itemId: number; quantity: number; maxPrice: bigint };

const buyCall = (p: Purchase): MandateCall => ({
  target: p.store,
  callData: encodeFunctionData({ abi: STORE_ABI, functionName: "buy", args: [BigInt(p.itemId), BigInt(p.quantity), p.maxPrice] }),
});

/** 사 보기만 한다(가스 없음). 안 되면 체인이 댄 이유가 온다. */
export const simulatePurchase = (p: Purchase) => simulateMandateCall(p.mandate, buyCall(p));

/** `refused` 면 한 푼도 나가지 않았다. `unknown` 이면 보냈는데 답을 못 들었으므로, 이미 샀을 수 있다. */
export type Bought =
  | { state: "bought"; hash: Hex; paid: bigint }
  | { state: "refused"; reason: string }
  | { state: "unknown"; reason: string; hash?: Hex };

/** 소유자의 계정으로 산다. 낸 금액은 우리가 계산하지 않고 스토어가 남긴 영수 기록(`Bought`)에서 읽는다. */
export async function purchase(p: Purchase): Promise<Bought> {
  const r = await redeemMandateCall(p.mandate, buyCall(p));
  if (r.state !== "mined") return r;
  const { transactionHash: hash, logs } = r.receipt;
  const sold = parseEventLogs({ abi: STORE_ABI, eventName: "Bought", logs: logs.filter((l) => l.address.toLowerCase() === p.store.toLowerCase()) });
  return sold.length
    ? { state: "bought", hash, paid: sold[0].args.paid }
    : { state: "refused", reason: `mined, but the Store recorded no sale (${hash})` }; // 그 주소에 스토어가 없으면 호출은 조용히 성공한다
}
