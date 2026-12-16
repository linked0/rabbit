// Trading Agent B6 (2026-12-16): the eight scenarios of lib/trader-scenarios.ts, run on the fork with a fresh owner each.
// How to run it, and the safety rules it keeps: scripts/trader-fork.mts.
//   npx tsx scripts/trader-scenarios-e2e.mts [scenario id …]
import { c, check, finish, holds, newOwner, until } from "./trader-fork.mts";

const { moveAsk, verexMoveOps } = await import("../lib/agent-move-ask.ts");
const { recordApproval } = await import("../lib/trader-approval.ts");
const { addRule, readDesk, startDesk } = await import("../lib/trader-desk.ts");
const { waitingOrders } = await import("../lib/trader-order.ts");
const { SCENARIOS } = await import("../lib/trader-scenarios.ts");
const { stopTrader, traderRun } = await import("../lib/trader-scheduler.ts");
const { tryScenario } = await import("../lib/trader-try.ts");
const { verex } = await import("../lib/verex-client.ts");
const { prisma } = await import("../lib/db.ts");

/// One owner through one scenario. The steps have the names of the buttons that do them on the page.
async function cast(id: string) {
  const { preset: p } = SCENARIOS.find((s) => s.id === id)!;
  const yes = (await verex.market(p.marketSlug)).outcomes.find((o) => o.label === "Yes")!;
  const owner = await newOwner();
  let approvalId = "";
  const move = async (side: "over" | "under") => {
    const r = await moveAsk(verexMoveOps("http://127.0.0.1:4000"), { slug: p.marketSlug, outcome: "Yes", side, price: p.threshold });
    if (!r.ok) throw new Error(r.message);
  };
  const journal = async () => (await readDesk(owner.address)).journal; // newest first
  const bought = async () => (await journal()).filter((x) => x.verdict === "TRADED").length;
  const approve = async () => { approvalId = (await recordApproval(await owner.setAgent(String(p.capJusd), p.minutes))).id; };
  return {
    p, owner, move, journal, bought, approve,
    start: async () => {
      await addRule({ ...p, approvalId });
      await startDesk({ approvalId, intervalSec: p.intervalSec });
      await until("the first check", async () => (await journal()).length > 0);
    },
    checks: async (n: number) => { const from = traderRun().runs; await until(`${n} more checks`, () => traderRun().runs >= from + n); },
    ended: () => until("the agent to stop itself", () => !traderRun().running, 90_000),
    tries: (what: string) => tryScenario(what, owner.address, p.marketSlug),
    mine: () => holds(owner.address, yes.tokenId),
    agents: () => holds(c.agent, yes.tokenId),
  };
}
type Cast = Awaited<ReturnType<typeof cast>>;
const setUp = async (s: Cast) => { await s.move("over"); await s.approve(); await s.start(); };
const JUSD = 1_000_000n;

const runs: Record<string, (s: Cast) => Promise<void>> = {
  async above(s) {
    await setUp(s);
    await s.checks(2);
    const rows = await s.journal();
    check(rows.length >= 3 && rows.every((x) => x.verdict === "SKIP_NOT_CROSSED"), "1 only skips while YES is not below the price", `${rows.length} rows`);
    check((await s.owner.left()) === 6n * JUSD && (await s.mine()).cash === 100n * JUSD, "1 nothing was spent");
  },
  async crossing(s) {
    const agent = await s.agents();
    await setUp(s);
    const shown = (await s.tries("agentHolds")).agent!;
    await s.move("under");
    await until("the buy", async () => (await s.bought()) > 0);
    await until("the settlement", async () => (await s.owner.left()) < 6n * JUSD);
    await s.checks(2);
    const [me, after] = [await s.mine(), await s.agents()];
    check((await s.bought()) === 1, "2 one drop, one buy");
    check(me.tokens > 4n * JUSD && (await s.owner.left()) === 4n * JUSD, "2 the tokens are at the owner's address and the cap went from 6 to 4", `${Number(me.tokens) / 1e6} YES`);
    check(Object.entries(agent).every(([k, v]) => v === after[k as keyof typeof after]), "2 the agent's jUSD, tokens, ETH and transaction count did not change");
    const again = (await s.tries("agentHolds")).agent!;
    check(shown.jusd === again.jusd && shown.yes === again.yes, "2 and the page's button says the same", JSON.stringify(again));
  },
  async rearm(s) {
    await setUp(s);
    await s.move("under");
    await until("the first buy", async () => (await s.bought()) === 1);
    await s.checks(2);
    check((await s.bought()) === 1 && (await s.journal())[0].verdict === "SKIP_NOT_ARMED", "3 no second buy while YES stays cheap");
    await s.move("over");
    await until("the rule to be ready again", async () => (await s.journal())[0].verdict === "SKIP_NOT_CROSSED");
    await s.move("under");
    await until("the second buy", async () => (await s.bought()) === 2);
    await s.ended();
    check(traderRun().ended === "rules", "3 a second drop makes the second buy, and then the agent has nothing left to do");
  },
  async cap(s) {
    await setUp(s);
    await s.move("under");
    await s.ended();
    const before = await s.mine();
    check((await s.bought()) === 1 && (await s.journal())[0].verdict === "SKIP_EXHAUSTED" && (await s.owner.left()) === 0n, "4 one buy uses the whole cap, and the agent stops itself");
    const no = (await s.tries("buy")).verex;
    check(/used up/.test(no ?? ""), "4 Verex refuses the next order", no);
    const after = await s.mine();
    check(before.tokens === after.tokens && before.cash === after.cash, "4 and nothing settles");
  },
  async expiry(s) {
    await setUp(s);
    await s.ended();
    check(traderRun().ended === "approval" && (await s.journal())[0].verdict === "SKIP_EXPIRED", "5 at the deadline the agent stops itself", (await s.journal())[0].reason);
    const no = (await s.tries("buy")).verex;
    check(/expired/.test(no ?? ""), "5 Verex refuses the next order", no);
  },
  async stop(s) {
    await setUp(s);
    check((await s.tries("leave")).verex === null && (await waitingOrders(s.owner.address)).length === 1, "6 the agent leaves an order waiting");
    check((await s.tries("askLeft")).exchange === null, "6 before the revoke, the exchange accepts that order");
    const { cancelled } = await stopTrader(s.owner.address);
    await recordApproval(await s.owner.setAgent("0", 0));
    check(cancelled === 1 && !traderRun().running, "6 the agent stopped and its order is off the book");
    const no = (await s.tries("askLeft")).exchange;
    check(no === "InvalidSignature", "6 after the revoke, the exchange no longer accepts it", no);
  },
  async portfolio(s) {
    await setUp(s);
    await s.move("under");
    await until("the settlement", async () => (await s.owner.left()) < 6n * JUSD);
    const p = (await verex.wallet(s.owner.address)).positions.find((x) => x.slug === s.p.marketSlug && x.outcome === "Yes");
    check(Boolean(p && Math.abs(p.costBasis - 2) < 0.00001 && p.tokens > 4), "7 Verex shows the tokens with their cost", `${p?.tokens} YES for ${p?.costBasis} jUSD`);
  },
  async sell(s) {
    await s.approve();
    const no = await s.tries("sell");
    check(/may not sell/.test(no.verex ?? ""), "8 Verex refuses the sell", no.verex);
    check(no.exchange === "AgentOrderNotBuy", "8 and so does the exchange", no.exchange);
    check((await s.tries("buy")).verex === null && (await waitingOrders(s.owner.address)).length === 0, "8 a buy under the same approval is accepted, and the button cancels it at once");
  },
};

const only = process.argv.slice(2);
check(SCENARIOS.every((s) => s.id in runs) && SCENARIOS.length === 8, "every scenario on the page has a run here");
for (const { id } of SCENARIOS.filter((s) => !only.length || only.includes(s.id))) {
  const s = await cast(id);
  try {
    await runs[id](s);
  } catch (e) {
    check(false, `${id} broke off`, e instanceof Error ? e.message : e);
  }
  await stopTrader(s.owner.address).catch(() => {});
}
await prisma.$disconnect();
finish();
