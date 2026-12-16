import type { Prisma, TraderRule, TraderTick, TraderTickVerdict } from "@prisma/client";
import { getAddress } from "viem";
import { exchange as exchangeReads } from "@verex/sdk";
import { decideRule } from "./agent-rule";
import { prisma } from "./db";
import { openTrader } from "./trader-approval";
import { postOrder, signAgentBuy, waitingOrders, within } from "./trader-order";
import { approvalOver, budgetE6, buyTerms, jusdOf } from "./trader-rule";
import { verex } from "./verex-client";

// Trading Agent 의 틱 (B5, 2026-12-16). 스케줄러만 부른다.
// 스펙: alice docs/tasks/plan-rabbit-trading-agent-owner-account/session-key-process.md 12절 B5.
//
// 지키는 것 셋:
//   1. **한 번 내려올 때 한 번만 산다.** 주문을 내기 전에 규칙을 잡는다: armed 를 내리고 매수 횟수를 올리는 조건부 update 하나.
//      동시에 온 두 번째 틱은 잡지 못한다. Verex 가 거절했을 때만 되돌린다. 답이 없으면 되돌리지 않는다(주문이 들어갔을 수 있다).
//   2. **한도는 체인에서 읽는다.** rabbit 은 쓴 돈을 세지 않는다. 남은 한도와 만료를 지키는 것은 거래소다.
//   3. **규칙마다 한 줄.** 사지 않은 틱도 적는다.

/// over: 더 볼 것이 없는 이유. 스케줄러는 이것을 받으면 스스로 멈춘다.
export type TickDone = { ticks: TraderTick[]; over: "rules" | "approval" | null };

const said = (e: unknown) => String((e as { shortMessage?: string })?.shortMessage ?? (e instanceof Error ? e.message : e)).slice(0, 200);

export async function runTraderTick(approvalId: string): Promise<TickDone> {
  const approval = await prisma.traderApproval.findUniqueOrThrow({
    where: { id: approvalId },
    include: { rules: { where: { status: "ACTIVE" }, orderBy: { createdAt: "asc" } } }, // 먼저 만든 규칙이 먼저 쓴다
  });
  const { rules } = approval;
  const owner = getAddress(approval.owner);
  const ticks: TraderTick[] = [];
  if (!rules.length) return { ticks, over: "rules" };

  let capLeft: number | null = null;
  type More = Pick<Prisma.TraderTickUncheckedCreateInput, "bestBid" | "bestAsk" | "verexOrderId" | "spentJusd">;
  const write = async (rule: TraderRule, verdict: TraderTickVerdict, reason: string, more: More = {}) => {
    const data = { approvalId, marketSlug: rule.marketSlug, outcome: rule.outcome, threshold: rule.threshold, capLeftJusd: capLeft, verdict, reason, ...more };
    // 틱이 도는 사이에 규칙이 지워졌으면 규칙 없이 남긴다. 저널이 규칙보다 오래 산다.
    ticks.push(await prisma.traderTick.create({ data: { ...data, ruleId: rule.id } }).catch(() => prisma.traderTick.create({ data })));
  };

  // ── 1. 체인과 Verex 를 읽는다. 하나라도 못 읽으면 사지 않는다.
  let seen;
  try {
    const c = await within(openTrader(), "Verex");
    if (!c.ok) throw new Error(`the Trading Agent isn't available (${c.reason})`);
    if (c.exchange !== getAddress(approval.exchange) || c.agent !== getAddress(approval.agent) || c.chainId !== approval.chainId)
      throw new Error("this approval is for another exchange or another agent key");
    const [limit, nonce, waiting] = await Promise.all([
      exchangeReads.agentLimits(c.read, c.exchange, owner, c.agent),
      exchangeReads.nonces(c.read, c.exchange, owner),
      waitingOrders(owner),
    ]);
    seen = { ...c, limit, nonce, waiting };
  } catch (e) {
    for (const rule of rules) await write(rule, "SKIP_EDGE", `couldn't read the approval: ${said(e)}`);
    return { ticks, over: null };
  }

  // ── 2. 승인이 끝났으면 규칙과 상관없이 끝이다.
  capLeft = jusdOf(seen.limit.remaining);
  const over = approvalOver(seen.limit, approval.expiresAt.getTime() / 1000, Math.floor(Date.now() / 1000));
  if (over) {
    for (const rule of rules) await write(rule, over.verdict, over.reason);
    return { ticks, over: "approval" };
  }

  // ── 3. 규칙마다. budget 은 이 틱 안에서 줄어든다. 뒤의 규칙이 앞의 규칙이 쓴 돈을 다시 세지 않게.
  let budget = budgetE6(seen.limit.remaining, seen.waiting);
  for (const rule of rules) {
    let book: More = {};
    try {
      const market = await within(verex.market(rule.marketSlug), "Verex's market");
      if (market.status !== "OPEN" || (market.closesAt && Date.parse(market.closesAt) <= Date.now())) {
        await prisma.traderRule.updateMany({ where: { id: rule.id }, data: { status: "PAUSED" } });
        await write(rule, "SKIP_EDGE", "the market is closed for trading → rule paused");
        continue;
      }
      const { bids, asks } = await within(verex.book(rule.marketSlug, rule.outcome), "Verex's book");
      const ask = asks[0]?.price ?? null;
      book = { bestBid: bids[0]?.price ?? null, bestAsk: ask };

      // 방향은 언제나 BELOW 다. 그래야 "매도호가에 사되 기준값보다 비싸게는 사지 않는다"가 늘 참이다.
      const d = decideRule(
        { direction: "BELOW", threshold: Number(rule.threshold), sizeJusd: Number(rule.sizeJusd), maxBuys: rule.maxBuys, buys: rule.buys, armed: rule.armed },
        ask,
        jusdOf(budget),
      );
      if (d.action === "SKIP") {
        if (d.rearm || d.done)
          await prisma.traderRule.updateMany({ where: { id: rule.id }, data: { ...(d.rearm && { armed: true }), ...(d.done && { status: "DONE" }) } });
        await write(rule, d.verdict, d.reason, book);
        continue;
      }

      // ── 4. 매수. 서명까지 해 두고 → 규칙을 잡고 → 보낸다. 규칙을 잡은 뒤에는 실패할 일이 보내기밖에 없다.
      const target = market.outcomes.find((o) => o.label === rule.outcome);
      if (!target) throw new Error(`the market has no ${rule.outcome} outcome`);
      const terms = buyTerms(Number(rule.sizeJusd), d.price);
      const order = await signAgentBuy({ owner, tokenId: target.tokenId, ...terms, nonce: seen.nonce, chainId: seen.chainId, exchange: seen.exchange });
      const claimed = await prisma.traderRule.updateMany({
        where: { id: rule.id, status: "ACTIVE", armed: true, buys: rule.buys },
        data: { armed: false, buys: { increment: 1 }, lastFiredAt: new Date() },
      });
      if (claimed.count !== 1) {
        await write(rule, "SKIP_NOT_ARMED", "the rule changed while this check was running → no action", book);
        continue;
      }
      const placed = await postOrder(order, { slug: rule.marketSlug, outcome: rule.outcome, price: d.price });
      if (!placed.ok && placed.refused) {
        await prisma.traderRule.updateMany({ where: { id: rule.id }, data: { armed: true, buys: { decrement: 1 } } });
        await write(rule, "SKIP_REFUSED", `${d.reason}, but Verex refused the order: ${placed.why}`.slice(0, 400), book);
        continue;
      }
      budget = budget > terms.jusdE6 ? budget - terms.jusdE6 : 0n;
      if (!placed.ok) {
        await write(rule, "TRADED", `${d.reason}, but Verex didn't confirm it (${placed.why}). The order may be in, so it counts as a buy.`.slice(0, 400), book);
        continue;
      }
      const waits = jusdOf(terms.tokensE6) - placed.tokens;
      await write(
        rule, "TRADED",
        `${d.reason} → ${placed.tokens.toFixed(2)} ${rule.outcome} bought` + (waits > 0.000001 ? `, ${waits.toFixed(2)} waiting at ${d.price.toFixed(2)}` : ""),
        { ...book, verexOrderId: placed.orderId, spentJusd: placed.jusd },
      );
    } catch (e) {
      // 한 규칙의 실패가 나머지를 막지 않는다.
      console.error("[trader] rule", rule.id, said(e));
      await write(rule, "SKIP_EDGE", `couldn't check the price: ${said(e)}`, book);
    }
  }
  return { ticks, over: null };
}
