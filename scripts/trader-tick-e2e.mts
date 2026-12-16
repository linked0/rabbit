// Trading Agent B5 (2026-12-16): a rule buys on Verex for the owner, with the agent's signature only. Real fills on the fork.
// How to run it, and the safety rules it keeps: scripts/trader-fork.mts.
//   npx tsx scripts/trader-tick-e2e.mts [market-slug]
import { parseUnits } from "viem";
import { c, check, finish, holds as holdsOf, newOwner, pub, refused, until } from "./trader-fork.mts";
import type { Address } from "viem";

const { exchange: ex } = await import("@verex/sdk");
const { recordApproval } = await import("../lib/trader-approval.ts");
const { addRule, readDesk, removeRule, startDesk } = await import("../lib/trader-desk.ts");
const { postOrder, signAgentBuy, waitingOrders } = await import("../lib/trader-order.ts");
const { buyTerms } = await import("../lib/trader-rule.ts");
const { runTraderTick } = await import("../lib/trader-tick.ts");
const { stopTrader, traderRun } = await import("../lib/trader-scheduler.ts");
const { verex } = await import("../lib/verex-client.ts");
const { prisma } = await import("../lib/db.ts");

const MARKET = process.argv[2] ?? "humanoid-robot-100k-units-2026";
const { agent, exchange } = c;
const yes = (await verex.market(MARKET)).outcomes.find((o) => o.label === "Yes")!;
const askNow = async () => (await verex.book(MARKET, "Yes")).asks[0]!.price;
const cents = (x: number) => Number(x.toFixed(2));
const owner = await newOwner();
const { setAgent, allow, left } = owner;
const holds = (who: Address) => holdsOf(who, yes.tokenId);
const rule = (id: string) => prisma.traderRule.findUniqueOrThrow({ where: { id } });
/// An order of the agent's own, at a price nobody sells at, so that it waits.
const leaveWaiting = async (jusdAmount: number, price = 0.05) => {
  const nonce = await ex.nonces(pub, exchange, owner.address);
  return postOrder(await signAgentBuy({ owner: owner.address, tokenId: yes.tokenId, ...buyTerms(jusdAmount, price), nonce, chainId: c.chainId, exchange }), { slug: MARKET, outcome: "Yes", price });
};
/// Break one kind of request for the length of `work`.
const realFetch = globalThis.fetch;
async function breaking<T>(hit: (url: string, method: string) => boolean, work: () => Promise<T>): Promise<T> {
  globalThis.fetch = (async (u: RequestInfo | URL, i?: RequestInit) => {
    if (hit(String(u), i?.method ?? "GET")) throw new Error("the line went dead");
    return realFetch(u, i);
  }) as typeof fetch;
  return work().finally(() => { globalThis.fetch = realFetch; });
}

try {
  // ── 0. The owner: 100 jUSD, 20 of it open to the exchange, and a cap of 6 for the agent.
  const { id: approvalId } = await recordApproval(await setAgent("6", 60));
  const agentBefore = await holds(agent);
  const ownerBefore = await holds(owner.address);

  // ── 1. What a rule can't be.
  const base = { approvalId, marketSlug: MARKET, threshold: 0.5, sizeJusd: 2, maxBuys: 1 };
  check((await refused(addRule({ ...base, threshold: 0.01 }))).startsWith("400"), "a price no ask can be under → 400");
  check((await refused(addRule({ ...base, threshold: "0.5" }))).startsWith("400"), "a price that isn't a number → 400");
  check((await refused(addRule({ ...base, maxBuys: 1.5 }))).startsWith("400"), "one and a half buys → 400");
  check((await refused(addRule({ ...base, marketSlug: "eth-above-10k-2026" }))).startsWith("400"), "a resolved market → 400");
  check((await refused(addRule({ ...base, approvalId: "nope" }))).startsWith("400"), "an approval that doesn't exist → 400");
  check((await refused(startDesk({ approvalId, intervalSec: 15 }))).includes("add a rule first"), "starting without a rule → 400");

  // ── 2. The ask is exactly at the price: nothing happens, and the journal says so.
  const ask = await askNow();
  const high = await addRule({ ...base, threshold: cents(ask) });
  const skip = await runTraderTick(approvalId);
  check(skip.ticks.length === 1 && skip.ticks[0].verdict === "SKIP_NOT_CROSSED", "an ask equal to the price is a skip, with a row", skip.ticks[0]?.reason);
  await removeRule(high.id);

  // ── 3. The crossing, with two ticks at the same moment.
  const r1 = await addRule({ ...base, threshold: cents(ask + 0.05), maxBuys: 2 });
  const both = (await Promise.all([runTraderTick(approvalId), runTraderTick(approvalId)])).flatMap((x) => x.ticks);
  const buys = both.filter((x) => x.verdict === "TRADED");
  check(buys.length === 1 && both.length === 2, "two ticks at once make one buy", both.map((x) => x.verdict).join(", "));
  const spent = parseUnits(String(buys[0].spentJusd), 6);
  check(spent > 1_990_000n && spent <= 2_000_000n, "it spends the rule's size and not more", buys[0].reason);
  check(Number(buys[0].bestAsk) < Number(buys[0].threshold), "at an ask under the threshold", `${buys[0].bestAsk} < ${buys[0].threshold}`);
  await until("the settlement", async () => (await left()) < 6_000_000n);
  const [agentAfter, ownerAfter, capAfter] = [await holds(agent), await holds(owner.address), await left()];
  check(ownerAfter.tokens > ownerBefore.tokens, "the tokens are at the owner's address", `${Number(ownerAfter.tokens) / 1e6} YES`);
  // The exchange takes the order's whole jUSD, then refunds what the fill didn't need: at most one unit, from rounding.
  const paid = ownerBefore.cash - ownerAfter.cash;
  check(paid <= spent && spent - paid <= 1n, "the owner's account paid, never more than the cap lost", `${paid} of ${spent} units`);
  check(6_000_000n - capAfter === spent, "the cap on the exchange went down by the same amount", `${Number(capAfter) / 1e6} left`);
  check(Object.entries(agentBefore).every(([k, v]) => v === agentAfter[k as keyof typeof agentAfter]) && agentAfter.sent === 0, "the agent's jUSD, tokens, ETH and transaction count did not change");
  const under = await runTraderTick(approvalId);
  check(under.ticks[0].verdict === "SKIP_NOT_ARMED", "still under the price: no second buy", under.ticks[0].reason);

  // ── 4. A waiting order takes its part of the budget, and Stop takes it off the book.
  const w = await leaveWaiting(1);
  check(w.ok && (await waitingOrders(owner.address)).length === 1, "an order the agent left waiting is found");
  const r2 = await addRule({ ...base, threshold: cents(ask + 0.05), sizeJusd: 3.5 });
  const short = (await runTraderTick(approvalId)).ticks.find((x) => x.ruleId === r2.id)!;
  check(short.verdict === "SKIP_BUDGET", "4 left, 1 of it waiting: a buy of 3.5 is too big", short.reason);
  await removeRule(r2.id);
  await startDesk({ approvalId, intervalSec: 5 });
  check((await refused(startDesk({ approvalId, intervalSec: 5 }))).startsWith("409"), "starting twice → 409");
  const rowsAtStart = await prisma.traderTick.count({ where: { approvalId } });
  await until("two ticks from the timer", () => traderRun().runs >= 2, 20_000);
  const stop = await stopTrader(owner.address);
  const runs = traderRun().runs;
  check(stop.cancelled === 1 && stop.failed === 0 && (await waitingOrders(owner.address)).length === 0, "Stop cancels the waiting order");
  await new Promise((r) => setTimeout(r, 6000));
  check(!traderRun().running && traderRun().runs === runs, "and the timer no longer runs", `${runs} runs`);
  check((await prisma.traderTick.count({ where: { approvalId } })) >= rowsAtStart + 1, "every run wrote a row");

  // ── 5. Verex refuses: nothing was bought, so the rule stays ready.
  await removeRule(r1.id);
  const r3 = await addRule({ ...base, threshold: cents(ask + 0.1), maxBuys: 1 });
  await allow("0");
  const no = (await runTraderTick(approvalId)).ticks[0];
  const after = await rule(r3.id);
  check(no.verdict === "SKIP_REFUSED" && after.armed && after.buys === 0, "Verex refuses a buy the owner's account can't pay: not counted, tried again", no.reason.slice(0, 120));
  await allow("20");

  // ── 6. Verex is down, then silent.
  const down = await breaking((u) => u.endsWith("/config"), () => runTraderTick(approvalId));
  check(down.ticks[0].verdict === "SKIP_EDGE" && down.over === null, "Verex down: a skip with a row", down.ticks[0].reason);
  const mute = (await breaking((u, m) => m === "POST" && u.endsWith("/orders"), () => runTraderTick(approvalId))).ticks[0];
  const held = await rule(r3.id);
  check(mute.verdict === "TRADED" && !mute.verexOrderId && !held.armed && held.buys === 1, "no answer to an order: counted as a buy, never sent twice", mute.reason);
  const done = await runTraderTick(approvalId);
  check(done.ticks[0].reason.includes("rule finished") && (await rule(r3.id)).status === "DONE", "a rule that used its buys is finished", done.ticks[0].reason);
  check((await runTraderTick(approvalId)).over === "rules", "and with no rule left the agent has nothing to do");

  // ── 7. What the page reads.
  const desk = await readDesk(owner.address, MARKET);
  const mine = desk.positions?.find((p) => p.slug === MARKET && p.outcome === "Yes");
  check(Boolean(mine && Math.abs(mine.tokens - Number(ownerAfter.tokens) / 1e6) < 0.01), "Positions: Verex shows the tokens as the owner's", JSON.stringify(mine));
  check(desk.journal.some((x) => x.verdict === "TRADED" && !x.confirmed) && desk.ask !== null && desk.waiting?.length === 0, "the desk has the journal, the ask and no waiting orders");

  // ── 8. The owner revokes while the agent runs, with an order still waiting.
  await addRule({ ...base, threshold: 0.02 });
  await leaveWaiting(1);
  const revokeTx = await setAgent("0", 0);
  await startDesk({ approvalId, intervalSec: 5 });
  await until("the agent to stop itself", () => !traderRun().running && traderRun().runs > 0, 20_000);
  const last = await prisma.traderTick.findFirstOrThrow({ where: { approvalId }, orderBy: { createdAt: "desc" } });
  check(traderRun().ended === "approval" && last.verdict === "SKIP_EXPIRED", "after a revoke the agent stops itself", last.reason);
  check((await waitingOrders(owner.address)).length === 0, "and takes its waiting order off the book");
  const late = await leaveWaiting(1);
  check(!late.ok && late.refused, "Verex refuses the agent's next order", late.ok ? "" : late.why);
  await recordApproval(revokeTx);
  const closed = await readDesk(owner.address);
  check(closed.rules.length === 0 && closed.journal.length > 0, "the rules are gone from the page, the journal stays");
  const agentEnd = await holds(agent);
  check(agentEnd.sent === 0 && agentEnd.cash === 0n && agentEnd.tokens === 0n && agentEnd.eth === 0n, "to the end, the agent held nothing and sent nothing");
} finally {
  globalThis.fetch = realFetch;
  await stopTrader(owner.address).catch(() => {});
  await prisma.$disconnect();
}
finish();
