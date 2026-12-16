import type { Address } from "viem";
import { getAddress } from "viem";
import { agentAddressOrNull } from "./agent-wallet";
import { prisma } from "./db";
import { TraderError, openTrader } from "./trader-approval";
import { waitingOrders, within } from "./trader-order";
import { YES, jusdOf, waitingE6 } from "./trader-rule";
import { startTrader, traderRun, type TraderRun } from "./trader-scheduler";
import { verex, type VerexMarket, type VerexWallet } from "./verex-client";

// Trading Agent 화면이 읽는 것과, 화면이 시키는 일 (B5, 2026-12-16). 서버 전용. 로그인 확인은 라우트가 한다.

export type DeskRule = { id: string; marketSlug: string; threshold: number; sizeJusd: number; maxBuys: number; buys: number; armed: boolean; status: "ACTIVE" | "PAUSED" | "DONE" };
export type DeskTick = { id: string; at: string; ruleId: string | null; marketSlug: string; verdict: string; reason: string; confirmed: boolean; capLeft: number | null };
export type TraderDesk = {
  run: TraderRun;
  rules: DeskRule[];
  journal: DeskTick[];
  /// 고른 마켓의 지금 YES 매도호가. 규칙을 정할 때 보라고 준다.
  ask: number | null;
  /// Verex 가 답하지 않으면 둘 다 null 이다. 빈 목록과는 다르다.
  waiting: { id: string; marketSlug: string; price: number; tokens: number; jusd: number }[] | null;
  positions: VerexWallet["positions"] | null;
};

const tradable = (m: VerexMarket) =>
  m.status === "OPEN" && (!m.closesAt || Date.parse(m.closesAt) > Date.now()) && m.outcomes.some((o) => o.label === YES);

export async function traderMarkets(): Promise<{ slug: string; title: string }[]> {
  return (await within(verex.markets(), "Verex's markets")).filter(tradable).map(({ slug, title }) => ({ slug, title }));
}

/// 저널은 이 소유자의 승인 전부에서 모은다. 해제하거나 다시 승인해도 앞의 기록이 사라지지 않게.
export async function readDesk(ownerIn: Address, marketSlug?: string): Promise<TraderDesk> {
  const owner = getAddress(ownerIn);
  const agent = agentAddressOrNull();
  if (!agent) throw new TraderError("the server has no agent key", 503);
  const [approval, ticks, waiting, wallet, book] = await Promise.all([
    prisma.traderApproval.findFirst({ where: { owner, agent }, orderBy: { createdAt: "desc" }, include: { rules: { orderBy: { createdAt: "asc" } } } }),
    prisma.traderTick.findMany({ where: { approval: { owner, agent } }, orderBy: { createdAt: "desc" }, take: 200 }),
    waitingOrders(owner).catch(() => null),
    within(verex.wallet(owner), "Verex's wallet").catch(() => null),
    marketSlug ? within(verex.book(marketSlug, YES), "Verex's book").catch(() => null) : null,
  ]);
  return {
    run: traderRun(),
    rules: approval && !approval.revokedAt
      ? approval.rules.map((r) => ({ id: r.id, marketSlug: r.marketSlug, threshold: Number(r.threshold), sizeJusd: Number(r.sizeJusd), maxBuys: r.maxBuys, buys: r.buys, armed: r.armed, status: r.status }))
      : [],
    journal: ticks.map((x) => ({
      id: x.id, at: x.createdAt.toISOString(), ruleId: x.ruleId, marketSlug: x.marketSlug, verdict: x.verdict, reason: x.reason,
      confirmed: x.verdict !== "TRADED" || x.verexOrderId !== null, capLeft: x.capLeftJusd === null ? null : Number(x.capLeftJusd),
    })),
    ask: book?.asks[0]?.price ?? null,
    waiting: waiting && waiting.map((o) => ({
      id: o.id, marketSlug: o.market.slug, price: Number(o.price), tokens: Number(o.size) - Number(o.sizeFilled), jusd: jusdOf(waitingE6(o)),
    })),
    positions: wallet?.positions ?? null,
  };
}

async function openApproval(id: unknown) {
  const c = await openTrader();
  if (!c.ok) throw new TraderError(`the Trading Agent isn't available (${c.reason})`, 503);
  const a = typeof id === "string" ? await prisma.traderApproval.findUnique({ where: { id } }) : null;
  if (!a || a.revokedAt || a.agent !== c.agent || a.exchange !== c.exchange) throw new TraderError("there is no such approval; approve the agent first", 400);
  return a;
}

const numberIn = (v: unknown, lo: number, hi: number, what: string) => {
  if (typeof v !== "number" || !(v >= lo && v <= hi)) throw new TraderError(`${what} must be from ${lo} to ${hi}`, 400);
  return v;
};

export async function addRule(b: Record<string, unknown>): Promise<{ id: string }> {
  // 매도호가의 가장 낮은 값이 0.01 이고 "그보다 낮을 때" 사므로, 0.01 은 절대 사지 않는 규칙이 된다.
  const threshold = numberIn(b.threshold, 0.02, 0.99, "the price");
  const sizeJusd = numberIn(b.sizeJusd, 0.01, 1_000_000, "the size");
  const maxBuys = numberIn(b.maxBuys, 1, 100, "the number of buys");
  if (!Number.isInteger(maxBuys)) throw new TraderError("the number of buys must be a whole number", 400);
  const approval = await openApproval(b.approvalId);
  const slug = typeof b.marketSlug === "string" ? b.marketSlug : "";
  const market = /^[a-z0-9][a-z0-9-]{0,120}$/.test(slug) ? await within(verex.market(slug), "Verex's market").catch(() => null) : null;
  if (!market || !tradable(market)) throw new TraderError("this market isn't open for trading", 400);
  const { id } = await prisma.traderRule.create({
    data: { approvalId: approval.id, marketSlug: market.slug, outcome: YES, direction: "BELOW", threshold: threshold.toFixed(6), sizeJusd: sizeJusd.toFixed(6), maxBuys },
  });
  return { id };
}

export async function removeRule(id: string): Promise<void> {
  const { count } = await prisma.traderRule.deleteMany({ where: { id } });
  if (!count) throw new TraderError("there is no such rule", 404);
}

export async function startDesk(b: Record<string, unknown>): Promise<TraderRun> {
  const intervalSec = Math.floor(numberIn(b.intervalSec, 5, 3600, "the interval"));
  const approval = await openApproval(b.approvalId);
  if (!(await prisma.traderRule.count({ where: { approvalId: approval.id, status: "ACTIVE" } }))) throw new TraderError("add a rule first", 400);
  if (!(await startTrader({ approvalId: approval.id, owner: getAddress(approval.owner), intervalSec }))) throw new TraderError("the agent is already running; stop it first", 409);
  return traderRun();
}
