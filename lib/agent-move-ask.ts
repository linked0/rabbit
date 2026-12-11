// lib/agent-move-ask.ts — the scenario panel's "Move the YES ask" helper (plan S4, D11; spec 6.4). 2026-12-11.
//
// The scenarios need the price to cross a rule's threshold on demand. Verex's operator market maker quotes around
// an LMSR centre that follows how much of each outcome the operator has net-sold (verex packages/api/src/mm.ts):
// a user BUY of Yes pushes the Yes centre up, a BUY of No pushes it down, and the ladder's best ask sits one cent
// above the centre. So the helper buys from one Verex demo wallet in small market orders — the other outcome to push
// the ask under the price, the outcome itself to push it over — and reads the book after every order until the
// best ask has crossed, or the spending limit is reached.
//
// Safe by construction (plan section 7): the route that calls this is owner-only, and `isLoopbackUrl` refuses any
// Verex that is not on this machine. Demo wallets trade with jUSD that Verex's own faucet mints, so nothing here
// touches the agent, its mandate or the owner's money.
//
// Pure apart from the injected `VerexOps`, so the loop and the guard are tested without a network
// (scripts/agent-move-ask.test.mts).

/** Verex demo wallet the helper trades from. #0 is the operator; 1..9 are demo wallets. */
export const MOVE_ASK_WALLET = 9;
/** Hard limit on what one call may spend from the demo wallet (spec 6.4). */
export const MOVE_ASK_MAX_JUSD = 200;
/// "Under" stops one cent further down than strictly needed. The agent's own buy, which follows an under-crossing
/// of a BELOW rule, lifts the ask by about a cent per 5 jUSD; without this room it lifted 0.49 back to 0.50 on the
/// fork (2026-12-11), re-arming the rule by itself, and scenario 3 could never show SKIP_NOT_ARMED.
export const UNDER_ROOM = 0.01;

export type MoveSide = "under" | "over";

export type VerexOps = {
  outcomes(slug: string): Promise<string[]>;
  bestAsk(slug: string, outcome: string): Promise<number | null>;
  /** One market BUY from the demo wallet. Returns the jUSD it spent (0 = nothing filled). */
  buy(slug: string, outcome: string, jusd: number): Promise<number>;
};

export type MoveAskResult = {
  ok: boolean;
  before: number | null;
  after: number | null;
  /** The outcome the demo wallet bought; null when nothing had to be bought. */
  bought: string | null;
  orders: number;
  spentJusd: number;
  message: string;
};

/** True for 127.0.0.1, localhost and ::1. Anything unparsable is not loopback. */
export function isLoopbackUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname;
    return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

const e2 = (x: number) => Math.round(x * 100);

/** Is the best ask already where the caller wants it? Strict on both sides, compared in whole cents. */
export function askIsPast(side: MoveSide, ask: number | null, price: number): boolean {
  if (ask === null) return false;
  return side === "under" ? e2(ask) < e2(price) : e2(ask) > e2(price);
}

/// One order's size. Near 0.5 an LMSR with b = 250 moves about 1 cent per 5 jUSD, so half the estimated need keeps
/// the overshoot small, and the bounds keep a far gap from taking forty tiny orders.
export function chunkJusd(gap: number, leftJusd: number): number {
  const want = Math.min(20, Math.max(2, Math.round(Math.abs(gap) * 250)));
  return Math.min(want, leftJusd);
}

/// The real Verex behind `VerexOps`: the market and book reads, and market BUYs from demo wallet #9.
/// Only the move-ask route and the fork check call this, after `isLoopbackUrl(base)` has passed.
export function verexMoveOps(base: string): VerexOps {
  const get = async <T>(path: string): Promise<T> => {
    const res = await fetch(`${base}${path}`, { cache: "no-store" });
    const j = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(j.error ?? `verex ${path} → ${res.status}`);
    return j;
  };
  return {
    outcomes: async (slug) =>
      (await get<{ outcomes: { label: string }[] }>(`/markets/${encodeURIComponent(slug)}`)).outcomes.map((o) => o.label),
    bestAsk: async (slug, outcome) =>
      (
        await get<{ asks: { price: number }[] }>(
          `/markets/${encodeURIComponent(slug)}/book?outcome=${encodeURIComponent(outcome)}`,
        )
      ).asks[0]?.price ?? null,
    buy: async (slug, outcome, jusd) => {
      const res = await fetch(`${base}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ slug, outcome, side: "BUY", type: "market", amount: jusd, accountIndex: MOVE_ASK_WALLET }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string; totalJusd?: number };
      if (!res.ok) throw new Error(j.error ?? `verex /orders → ${res.status}`);
      return Number(j.totalJusd ?? 0);
    },
  };
}

export async function moveAsk(
  ops: VerexOps,
  args: { slug: string; outcome: string; side: MoveSide; price: number; maxJusd?: number },
): Promise<MoveAskResult> {
  const { slug, outcome, side, price } = args;
  const maxJusd = args.maxJusd ?? MOVE_ASK_MAX_JUSD;
  const target = side === "under" ? "<" : ">";

  const labels = await ops.outcomes(slug);
  if (labels.length !== 2 || !labels.includes(outcome)) {
    return {
      ok: false, before: null, after: null, bought: null, orders: 0, spentJusd: 0,
      message: `market ${slug} is not a two-outcome market with "${outcome}" (outcomes: ${labels.join(", ")})`,
    };
  }
  // Buying the other outcome lowers this one's centre; buying this one raises it.
  const buyOutcome = side === "under" ? labels.find((l) => l !== outcome)! : outcome;

  // Where the loop stops: strictly under `price - UNDER_ROOM`, or strictly over `price`.
  const goal = side === "under" ? Number((price - UNDER_ROOM).toFixed(2)) : price;
  const before = await ops.bestAsk(slug, outcome);
  if (askIsPast(side, before, goal)) {
    return {
      ok: true, before, after: before, bought: null, orders: 0, spentJusd: 0,
      message: `the ${outcome} ask is already ${before?.toFixed(2)} ${target} ${price.toFixed(2)} → nothing bought`,
    };
  }

  let ask = before;
  let spent = 0;
  let orders = 0;
  while (!askIsPast(side, ask, goal) && spent < maxJusd - 0.000001) {
    const gap = ask === null ? 0.05 : ask - goal;
    const jusd = chunkJusd(gap, Number((maxJusd - spent).toFixed(6)));
    const paid = await ops.buy(slug, buyOutcome, jusd);
    orders += 1;
    if (!(paid > 0)) {
      return {
        ok: false, before, after: ask, bought: buyOutcome, orders, spentJusd: spent,
        message: `a ${jusd.toFixed(2)} jUSD BUY of ${buyOutcome} filled nothing — the book has no asks to buy from`,
      };
    }
    spent = Number((spent + paid).toFixed(6));
    ask = await ops.bestAsk(slug, outcome);
  }

  const ok = askIsPast(side, ask, goal);
  const did = `${orders} BUY ${buyOutcome} order${orders === 1 ? "" : "s"} for ${spent.toFixed(2)} jUSD from demo wallet #${MOVE_ASK_WALLET}`;
  return {
    ok, before, after: ask, bought: buyOutcome, orders, spentJusd: spent,
    message: ok
      ? `${outcome} ask ${before?.toFixed(2) ?? "—"} → ${ask?.toFixed(2) ?? "—"} (${target} ${price.toFixed(2)}) after ${did}`
      : `could not get the ${outcome} ask ${target} ${price.toFixed(2)} within ${maxJusd} jUSD: it is ${ask?.toFixed(2) ?? "—"} after ${did}`,
  };
}
