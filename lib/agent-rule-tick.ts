import type { AgentRule, AgentTick, Mandate, TickVerdict } from "@prisma/client";
import type { Delegation } from "@metamask/smart-accounts-kit";
import { parseUnits, type Address } from "viem";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { brief, parseStoredMandate } from "@/lib/delegation";
import { readStore } from "@/lib/store-chain";
import { CARROT, JUSD_DECIMALS, showJusd } from "@/lib/store-items";
import { budgetOf, purchase, simulatePurchase, toJusd } from "@/lib/store-pay";
import { decidePurchase } from "@/lib/store-rule";

// 쇼핑 에이전트의 틱 (2026-12-15, ST5). 스케줄러와 /api/agent/tick 이 같은 이 함수를 부른다.
// 계획: alice/docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md.
// 예: "황금 당근이 3 jUSD 이하가 되면 한 개 산다, 두 번까지".
//
// 판단은 lib/store-rule.ts 가 한다(그 안은 그대로 lib/agent-rule.ts 의 decideRule). 가격은 스토어에서, 예산은 체인에서 읽은
// 남은 허용량과 소유자 잔고 중 작은 쪽이다.
//
// 지키는 것 셋:
//   1. **할인 한 번에 한 번만 산다.** 사기 전에 규칙의 armed 를 조건부 update 로 내린다. 그래서 동시에 온 두 번째 틱은
//      사지 못하고, 가격이 한도 위로 돌아가야 다시 살 수 있다.
//   2. **한도는 체인이 지킨다.** 예산이 모자라거나 기한이 지났다고 여기서 판단해도, 체인에 물어 그 거절 이유를 적는다.
//   3. **규칙마다 저널 한 줄.** 사지 않은 틱도 적는다 — 하지 않은 일은 체인에 없다.

export type TickResult = { tick: AgentTick } | { error: string; status: number };

/// 체인이 댄 이유를 저널의 판정으로 옮긴다. 나머지(품절, 값이 오름, 판매 중지)는 스토어가 거절한 것이다.
const verdictOf = (reason: string): TickVerdict =>
  /InsufficientAllowance|InsufficientBalance/.test(reason) ? "SKIP_BUDGET"
  : /TimestampEnforcer|DisabledDelegation/.test(reason) ? "SKIP_EXPIRED"
  : "SKIP_EDGE";

/// 규칙 하나를 한 번 본다. 사든 안 사든 한 줄을 남긴다.
async function shopOnce(mandate: Mandate, delegation: Delegation, rule: AgentRule): Promise<AgentTick> {
  const owner = mandate.owner as Address;
  const quantity = rule.quantity ?? 1;
  const limit = Number(rule.threshold);
  const view = await readStore(owner);
  const here = view.ok && view.buyer && view.store.toLowerCase() === mandate.store?.toLowerCase() ? { ...view, buyer: view.buyer } : null;
  const price = here && toJusd(here.price);
  const budget = here && toJusd(budgetOf(here.buyer));

  const write = (verdict: TickVerdict, reason: string, more: { spentJusd?: number; txHash?: string; budgetLeftJusd?: number | null } = {}) =>
    prisma.agentTick.create({
      data: {
        mandateId: mandate.id, ruleId: rule.id, threshold: rule.threshold, itemId: rule.itemId,
        marketSlug: rule.marketSlug, outcome: rule.outcome, bestAsk: price, budgetLeftJusd: budget, verdict, reason, ...more,
      },
    });

  if (!here || price === null || budget === null) {
    return write("SKIP_EDGE", view.ok ? "this mandate is for an earlier Store → revoke it and grant a new one" : `the Store can't be read (${view.reason}) → no purchase`);
  }

  // maxPrice 가 곧 규칙의 한도다. 보는 동안 값이 올라 한도를 넘으면 스토어가 거절한다.
  const order = { mandate: delegation, store: here.store, itemId: CARROT.id, quantity, maxPrice: parseUnits(limit.toFixed(JUSD_DECIMALS), JUSD_DECIMALS) };

  if (mandate.expiresAt.getTime() <= Date.now()) {
    // 체인의 시계가 이 기계보다 몇 초 늦으면 체인에서는 아직 기한 전이다. 그때 다른 이유(한도보다 비쌈, 품절)로 거절되면
    // 그 말이 기한 때문인 것처럼 읽히므로, 기한을 이유로 댄 거절만 옮겨 적는다 (2026-12-16, ST6).
    const asked = await simulatePurchase(order);
    return write("SKIP_EXPIRED", `the mandate ended at ${mandate.expiresAt.toISOString()} → ` +
      (!asked.ok && verdictOf(asked.reason) === "SKIP_EXPIRED" ? `refused on chain: ${asked.reason}` : "no purchase (the chain's clock is a little behind, so it hasn't ended there yet)"));
  }

  const cost = price * quantity;
  const d = decidePurchase({ limit, quantity, maxBuys: rule.maxBuys, buys: rule.buys, armed: rule.armed }, price, budget);

  if (d.action === "SKIP") {
    if (d.rearm || d.done) {
      await prisma.agentRule.update({ where: { id: rule.id }, data: { ...(d.rearm && { armed: true }), ...(d.done && { status: "DONE" as const }) } });
    }
    if (d.done) return write(d.verdict, `the rule has used its ${rule.maxBuys} purchase(s) → no purchase`);
    if (d.verdict === "SKIP_NOT_CROSSED") {
      return write(d.verdict, `price ${showJusd(price)} is over the limit ${showJusd(limit)} → no purchase${d.rearm ? " (the rule can buy again at the next sale)" : ""}`);
    }
    if (d.verdict === "SKIP_NOT_ARMED") {
      return write(d.verdict, `price ${showJusd(price)} is within the limit ${showJusd(limit)}, but the rule already bought in this sale → it waits until the price goes back over the limit`);
    }
    const asked = await simulatePurchase(order);
    return write(here.buyer.allowance === "0" ? "SKIP_EXHAUSTED" : "SKIP_BUDGET", `${quantity} for ${showJusd(cost)} jUSD, but only ${showJusd(budget)} is left → ` +
      (asked.ok ? "no purchase (the budget changed while the agent looked, so it tries again next time)" : `refused on chain: ${asked.reason}`));
  }

  const want = `price ${showJusd(price)} is within the limit ${showJusd(limit)} → buying ${quantity}`;
  const asked = await simulatePurchase(order);
  if (!asked.ok) return write(verdictOf(asked.reason), `${want} → refused on chain: ${asked.reason}`);

  // 규칙을 잡는다. armed 이고 ACTIVE 일 때만 내려가므로, 두 틱이 겹쳐도 하나만 지나간다.
  const claimed = await prisma.agentRule.updateMany({ where: { id: rule.id, armed: true, status: "ACTIVE" }, data: { armed: false, lastFiredAt: new Date() } });
  if (claimed.count !== 1) return write("SKIP_NOT_ARMED", "another tick is already buying for this rule → no purchase");

  const r = await purchase(order);
  if (r.state === "refused") {
    // 한 푼도 나가지 않았다. 깃발을 되돌려 다음 틱이 다시 보게 한다.
    await prisma.agentRule.update({ where: { id: rule.id }, data: { armed: true } });
    return write(verdictOf(r.reason), `${want} → refused on chain: ${r.reason}`);
  }

  // 답을 못 들은 구매도 한 번으로 센다. 샀을 수 있으므로, 세지 않으면 정해 둔 횟수를 넘길 수 있다.
  const after = await prisma.agentRule.update({ where: { id: rule.id }, data: { buys: { increment: 1 } } });
  if (after.buys >= after.maxBuys) await prisma.agentRule.update({ where: { id: rule.id }, data: { status: "DONE" } });
  const now = await readStore(owner);
  const budgetLeftJusd = now.ok && now.buyer ? toJusd(budgetOf(now.buyer)) : null;
  return r.state === "bought"
    ? write("TRADED", `${want} → bought for ${showJusd(toJusd(r.paid))} jUSD`, { spentJusd: toJusd(r.paid), txHash: r.hash, budgetLeftJusd })
    : write("TRADED", `${want} → sent, but no answer came back, so it may or may not have gone through: ${r.reason}`, { txHash: r.hash, budgetLeftJusd });
}

/// 틱 하나: 활성 mandate 의 규칙을 오래된 것부터 차례로 본다. 앞의 구매가 예산과 재고를 바꾸므로 동시에 돌리지 않는다.
export async function runRuleTick(): Promise<TickResult> {
  const mandate = await prisma.mandate.findFirst({ where: { agent: agentAddress(), revokedAt: null }, orderBy: { createdAt: "desc" } });
  if (!mandate) return { error: "no active mandate — grant one first", status: 400 };
  const stored = parseStoredMandate(mandate.delegation);
  if (!mandate.store || stored?.kind !== "signed-delegation") {
    return { error: "this mandate is from before the Store, and the agent no longer uses it — stop it and grant a new one", status: 400 };
  }
  const rules = await prisma.agentRule.findMany({ where: { mandateId: mandate.id, status: "ACTIVE", itemId: CARROT.id }, orderBy: { createdAt: "asc" } });
  if (!rules.length) return { error: "no active rule — add one first", status: 400 };

  const ticks: AgentTick[] = [];
  for (const rule of rules) {
    try {
      ticks.push(await shopOnce(mandate, stored.delegation, rule));
    } catch (e) {
      // 한 규칙의 실패가 나머지를 막지 않고, 실패도 저널에 남는다.
      console.error(`[agent-rule-tick] rule ${rule.id}:`, brief(e));
      ticks.push(await prisma.agentTick.create({
        data: { mandateId: mandate.id, ruleId: rule.id, threshold: rule.threshold, itemId: rule.itemId, marketSlug: rule.marketSlug, outcome: rule.outcome, verdict: "SKIP_EDGE", reason: `this tick failed: ${brief(e)}` },
      }));
    }
  }
  // 스케줄러는 판정 하나만 보여 준다: 산 것이 있으면 그것, 없으면 마지막 줄.
  return { tick: ticks.filter((t) => t.verdict === "TRADED").at(-1) ?? ticks[ticks.length - 1] };
}
