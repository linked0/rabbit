import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { verex, placeSignedLimitOrder, limitJusdE6 } from "@/lib/verex-client";
import { formatUnits, parseUnits } from "viem";
import { parseStoredMandate, redeemMandate, simulateMandateDraw } from "@/lib/delegation";
import { decideRule } from "@/lib/agent-rule";
import type { AgentTick, TickVerdict } from "@prisma/client";
// 타입만 가져온다 — agent-tick.ts 가 이 파일을 부르므로, 값을 가져오면 실행 시점에 순환이 생긴다.
import type { TickResult, TickSettings } from "@/lib/agent-tick";

// 기준값 전략의 틱 (jay, 2026-12-10). 설계: alice/docs/tasks/plan-rabbit-trading-agent-verex-7702.md S2, spec 4.3·4.4.
// 예: "ETH 6000 마켓의 YES 매도호가가 0.50 아래로 내려가면 5 jUSD 어치를 산다". 뉴스 전략(agent-tick.ts)의 옆길이다.
//
// agent-tick.ts 와 겹치는 줄이 있는데 일부러 나눠 두지 않았다(spec 4.3). 뉴스 전략을 **한 줄도 바꾸지 않는 것**이
// 이 작업의 조건이고(시나리오 7), 겹치는 줄은 그 값이다.
//
// 지키는 것 셋:
//   1. **넘을 때마다 한 번만 산다(D3).** 쿨다운 대신 규칙의 armed 깃발이 "두 번 연달아 불러도 안전"을 맡는다.
//      그 깃발은 돈이 움직이기 **전에** 조건부 update 로 내린다 — 인출 도중 들어온 두 번째 틱은 살 수 없다.
//   2. **인출이 주문보다 먼저고, 인출은 곧바로 센다** — 뉴스 전략과 같다. 주문 금액과 같은 정수만 뽑는다.
//   3. **skip 도 기록하지만 1분에 한 번만.** 15초 간격이면 같은 skip 이 분당 네 줄씩 쌓여 저널이 묻힌다.
//
// 돈이 어디 있는지 아는 코드는 이 파일의 매수 순서(아래 buy)와 중지·반환 라우트 둘뿐이어야 한다(계획서 8.6) —
// 2단계(4337 계정)에서는 인출이 사라지고 이 두 곳만 바뀐다.

/// 같은 (mandate, 규칙)의 skip 은 판정이 바뀌었거나 이만큼 지났을 때만 새 줄을 쓴다.
const SKIP_EVERY_MS = 60_000;

type Row = {
  mandateId: string;
  ruleId: string | null;
  threshold: number | null;
  marketSlug: string;
  outcome: string;
  bestBid: number | null;
  bestAsk: number | null;
  verdict: TickVerdict;
  reason: string;
  verexOrderId?: string | null;
  spentJusd?: number;
  budgetLeftJusd: number | null;
};

const msg = (e: unknown) => String(e instanceof Error ? e.message : e);

function record(r: Row) {
  return prisma.agentTick.create({
    data: {
      mandateId: r.mandateId,
      ruleId: r.ruleId,
      threshold: r.threshold,
      marketSlug: r.marketSlug,
      outcome: r.outcome,
      bestBid: r.bestBid,
      bestAsk: r.bestAsk,
      // 규칙은 추정을 하지 않는다 — p·근거·인용 뉴스는 언제나 비어 있다.
      p: null,
      rationale: null,
      citedNewsIds: [],
      verdict: r.verdict,
      reason: r.reason,
      verexOrderId: r.verexOrderId ?? null,
      spentJusd: r.spentJusd ?? 0,
      budgetLeftJusd: r.budgetLeftJusd,
    },
  });
}

/// skip 줄의 1분 규칙(spec 4.3 step 8). 같은 (mandate, 규칙)의 가장 최근 줄과 판정이 같고 1분이 안 됐으면 쓰지 않는다.
/// 매수의 결과(TRADED, 인출이 거절된 SKIP_BUDGET)는 이 함수를 거치지 않고 언제나 쓴다.
async function recordSkip(r: Row): Promise<AgentTick | null> {
  const last = await prisma.agentTick.findFirst({
    where: { mandateId: r.mandateId, ruleId: r.ruleId },
    orderBy: { createdAt: "desc" },
  });
  if (last && last.verdict === r.verdict && Date.now() - last.createdAt.getTime() < SKIP_EVERY_MS) return null;
  return record(r);
}

export async function runRuleTick(_input: TickSettings): Promise<TickResult> {
  // ── 1. mandate. agent-tick.ts 와 같은 조회.
  const mandate = await prisma.mandate.findFirst({
    where: { agent: agentAddress(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!mandate) return { error: "no active mandate — grant one first", status: 400 };

  // ── 2. 규칙. 오래된 것부터 — 예산이 모자라면 먼저 만든 규칙이 먼저 쓴다.
  const rules = await prisma.agentRule.findMany({
    where: { mandateId: mandate.id, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
  });
  if (!rules.length) return { error: "no active rule — add one first", status: 400 };

  // ── 3. 예산. budgetLeft 는 이 틱 안에서 매수마다 줄어든다 — 뒤의 규칙이 앞의 규칙이 쓴 돈을 다시 세지 않게.
  const cap = Number(mandate.capJusd);
  const drawn = Number(mandate.drawnJusd);
  let budgetLeft = Number((cap - drawn).toFixed(6));
  const stored = parseStoredMandate(mandate.delegation);

  let lastWritten: AgentTick | null = null;
  let lastTraded: { tick: AgentTick; placed: unknown } | null = null;
  const note = (t: AgentTick | null) => {
    if (t) lastWritten = t;
  };

  // 게이트 줄은 규칙 하나가 아니라 틱 전체의 것이다: ruleId 는 null, 시장과 기준값은 첫 규칙의 것(규칙 전략의 줄로 읽히게).
  const first = rules[0];
  const gate = {
    mandateId: mandate.id,
    ruleId: null,
    threshold: Number(first.threshold),
    marketSlug: first.marketSlug,
    outcome: first.outcome,
    bestBid: null,
    bestAsk: null,
  };

  // ── 4. 만료. 문장과 온체인 확인은 뉴스 전략(agent-tick.ts 95–117)과 같다. 확인 금액만 첫 규칙의 크기다.
  if (mandate.expiresAt.getTime() <= Date.now()) {
    let reason = `mandate expired at ${mandate.expiresAt.toISOString()} — recorded from the DB mirror (no on-chain delegation to ask)`;
    if (stored) {
      const cfg = await verex.config().catch(() => null);
      if (cfg?.jusd) {
        const probe = await simulateMandateDraw({
          mandate: stored,
          jusd: cfg.jusd,
          amountJusd: Math.min(Number(first.sizeJusd), Math.max(budgetLeft, 0.000001)),
        });
        reason = probe.ok
          ? `mandate expired at ${mandate.expiresAt.toISOString()} but the chain still allows a draw — block time trails the wall clock`
          : `mandate expired at ${mandate.expiresAt.toISOString()} → chain refused the draw: ${probe.reason}`;
      }
    }
    note(await recordSkip({ ...gate, verdict: "SKIP_EXPIRED", reason, budgetLeftJusd: budgetLeft }));
    return finish();
  }

  // ── 5. 예산 소진. 만료와 다른 경계이고, 문장도 뉴스 전략과 같다.
  if (budgetLeft <= 0) {
    note(await recordSkip({
      ...gate,
      verdict: "SKIP_EXHAUSTED",
      reason: `budget fully drawn (${drawn.toFixed(2)} / ${cap.toFixed(2)} jUSD) → no action`,
      budgetLeftJusd: 0,
    }));
    return finish();
  }

  // ── 6. 쿨다운은 없다. 뉴스 전략의 mandate 단위 쿨다운 자리를 규칙마다의 armed 깃발이 맡는다.

  // ── 7. 규칙마다. 한 규칙이 던져도 나머지는 돈다.
  const errors: string[] = [];
  for (const rule of rules) {
    try {
      const base = {
        mandateId: mandate.id,
        ruleId: rule.id,
        threshold: Number(rule.threshold),
        marketSlug: rule.marketSlug,
        outcome: rule.outcome,
      };

      const market = await verex.market(rule.marketSlug);
      if (market.status !== "OPEN") {
        // 닫힌 시장의 규칙은 멈춘다 — 다시 켜는 것은 사람의 몫이다.
        await prisma.agentRule.update({ where: { id: rule.id }, data: { status: "PAUSED" } });
        note(await recordSkip({
          ...base, bestBid: null, bestAsk: null,
          verdict: "SKIP_EDGE",
          reason: `market is ${market.status} → rule paused`,
          budgetLeftJusd: budgetLeft,
        }));
        continue;
      }

      const book = await verex.book(rule.marketSlug, rule.outcome);
      const bestBid = book.bids[0]?.price ?? null;
      const bestAsk = book.asks[0]?.price ?? null;
      const d = decideRule(
        {
          direction: rule.direction,
          threshold: Number(rule.threshold),
          sizeJusd: Number(rule.sizeJusd),
          maxBuys: rule.maxBuys,
          buys: rule.buys,
          armed: rule.armed,
        },
        bestAsk,
        budgetLeft,
      );

      if (d.action === "SKIP") {
        if (d.rearm || d.done) {
          await prisma.agentRule.update({
            where: { id: rule.id },
            data: { ...(d.rearm ? { armed: true } : {}), ...(d.done ? { status: "DONE" as const } : {}) },
          });
        }
        note(await recordSkip({ ...base, bestBid, bestAsk, verdict: d.verdict, reason: d.reason, budgetLeftJusd: budgetLeft }));
        continue;
      }

      // ── BUY: spec 4.4. 이 순서가 안전 논증이다.
      //
      // 돈이 움직이기 전의 읽기(outcome 의 tokenId, 인출에 쓸 jUSD 주소)는 깃발을 내리기 **전에** 한다. 여기서 실패하면
      // 아무것도 바뀌지 않은 채 아래 catch 로 간다 — 깃발만 내려가고 줄은 없는 규칙이 생기지 않게.
      const target = market.outcomes.find((o) => o.label === rule.outcome);
      if (!target) throw new Error(`outcome ${rule.outcome} not found in market ${rule.marketSlug}`);
      const jusd = stored ? (await verex.config()).jusd : null;
      if (stored && !jusd) throw new Error("verex has no jUSD address");

      // 1. 규칙을 잡는다. armed 가 true 이고 ACTIVE 일 때만 false 로 바꾼다 — 그 한 줄이 원자적이라, 동시에 온 두 번째
      //    틱(스케줄러 + 손으로 누른 틱)은 count 0 을 받고 아무것도 하지 않는다.
      const claimed = await prisma.agentRule.updateMany({
        where: { id: rule.id, armed: true, status: "ACTIVE" },
        data: { armed: false, lastFiredAt: new Date() },
      });
      if (claimed.count !== 1) continue;

      // 2. 수량과 금액. agent-tick.ts 239–245 와 같은 산술: 수량을 내림으로 정해 주문 금액이 size 를 넘지 않게 하고,
      //    그 금액(BUY 는 올림)을 그대로 뽑고 그대로 센다. 가격은 매도호가 그대로이고, 판정이 기준값 안쪽에서만 BUY 를
      //    내므로 기준값보다 비싸게 사는 일은 없다.
      const price = d.price;
      const notional = Number(rule.sizeJusd);
      const priceE6 = parseUnits(price.toFixed(6), 6);
      const sizeE6 = (parseUnits(notional.toFixed(6), 6) * 1_000_000n) / priceE6;
      const size = Number(formatUnits(sizeE6, 6));
      const orderJusd = Number(formatUnits(limitJusdE6("BUY", sizeE6, priceE6), 6));
      const row = { ...base, bestBid, bestAsk };

      // 인출(또는 DB 전용 mandate 의 주문)이 끝난 뒤 한 번만 센다: mandate 의 누계, 규칙의 매수 횟수, 이 틱의 남은 예산.
      const count = async () => {
        await prisma.mandate.update({ where: { id: mandate.id }, data: { drawnJusd: { increment: orderJusd } } });
        const after = await prisma.agentRule.update({ where: { id: rule.id }, data: { buys: { increment: 1 } } });
        if (after.buys >= after.maxBuys) {
          await prisma.agentRule.update({ where: { id: rule.id }, data: { status: "DONE" } });
        }
        budgetLeft = Number((budgetLeft - orderJusd).toFixed(6));
      };

      // 3. 인출. 체인이 거절하면 그것이 결과다 — 저널에 남기고, 깃발은 내려 둔 채 다음 규칙으로 간다(정상 경로로 다시 장전된다).
      let drawTxHash: string | null = null;
      if (stored && jusd) {
        try {
          drawTxHash = await redeemMandate({ mandate: stored, jusd, amountJusd: orderJusd });
        } catch (e) {
          lastWritten = await record({
            ...row,
            verdict: "SKIP_BUDGET",
            reason: `draw of ${orderJusd.toFixed(6)} refused on-chain: ${msg(e).slice(0, 180)}`,
            budgetLeftJusd: budgetLeft,
          });
          continue;
        }
        // 인출은 체인에서 이미 일어났다 — 주문이 실패하든 말든 **지금** 센다(뉴스 전략과 같은 이유).
        await count();
      }

      // 4. 주문. 지정가 BUY, 가격은 매도호가.
      let placed: Awaited<ReturnType<typeof placeSignedLimitOrder>>;
      try {
        placed = await placeSignedLimitOrder({
          slug: rule.marketSlug, outcome: rule.outcome, tokenId: target.tokenId, side: "BUY", size, price,
        });
      } catch (e) {
        if (drawTxHash) {
          // 뽑은 뒤 주문이 실패했다. 돈은 이미 에이전트에게 있으므로 **행동**으로 남긴다(뉴스 전략 287–289 와 같은 문장).
          lastWritten = await record({
            ...row,
            verdict: "TRADED",
            reason:
              `drew exactly ${orderJusd.toFixed(6)} jUSD on-chain (${drawTxHash.slice(0, 10)}…) for BUY ${size.toFixed(2)} ${rule.outcome}, ` +
              `but the verex order failed: ${msg(e).slice(0, 180)} — the jUSD stays with the agent`,
            verexOrderId: null,
            spentJusd: orderJusd,
            budgetLeftJusd: budgetLeft,
          });
          continue;
        }
        // 뽑은 것이 없으면 아무 일도 없었던 것이다 — 깃발을 되돌려 다음 틱이 다시 시도하게 한다.
        await prisma.agentRule.update({ where: { id: rule.id }, data: { armed: true } });
        note(await recordSkip({
          ...row,
          verdict: "SKIP_EDGE",
          reason: `verex order failed: ${msg(e).slice(0, 180)} (nothing was drawn)`,
          budgetLeftJusd: budgetLeft,
        }));
        continue;
      }
      // 온체인 위임이 없는 DB 전용 mandate — 주문이 들어간 뒤에만 센다.
      if (!drawTxHash) await count();

      // 5. 기록.
      const tick = await record({
        ...row,
        verdict: "TRADED",
        reason:
          `${d.reason} → BUY ${size.toFixed(2)} ${rule.outcome}` +
          (drawTxHash
            ? ` (drew exactly ${orderJusd.toFixed(6)} jUSD on-chain ${drawTxHash.slice(0, 10)}…)`
            : " (no on-chain delegation — DB budget only)"),
        verexOrderId: placed.orderId,
        spentJusd: orderJusd,
        budgetLeftJusd: budgetLeft,
      });
      lastWritten = tick;
      lastTraded = { tick, placed };
    } catch (e) {
      // 한 규칙의 실패가 나머지를 막지 않는다. 줄은 쓰지 않고(무엇이 일어났는지 모르므로) 서버 로그에 남긴다.
      errors.push(msg(e));
      console.error(`[agent-rule-tick] rule ${rule.id}:`, e);
    }
  }
  if (errors.length === rules.length) return { error: errors[0], status: 502 };
  return finish();

  // ── 9. 돌려주는 것. 스케줄러는 판정 하나만 보여 준다: 이번 틱의 마지막 TRADED, 없으면 이번에 쓴 마지막 줄,
  //    그것도 없으면(1분 규칙으로 건너뛰었으면) 이 mandate 의 가장 최근 줄.
  async function finish(): Promise<TickResult> {
    if (lastTraded) return lastTraded;
    if (lastWritten) return { tick: lastWritten };
    const newest = await prisma.agentTick.findFirst({ where: { mandateId: mandate!.id }, orderBy: { createdAt: "desc" } });
    return newest ? { tick: newest } : { error: "no tick was recorded", status: 500 };
  }
}
