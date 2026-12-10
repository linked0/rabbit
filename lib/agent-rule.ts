// lib/agent-rule.ts — the threshold strategy's decision. Pure: no I/O, no imports.
//
// A rule fires ONCE PER CROSSING (plan D3). It buys one fixed size when the best ask is on
// the trigger side of the threshold, and it arms again only after the ask has been back on
// the other side (at or beyond the threshold). The armed flag, not a cooldown, is what makes
// two ticks in a row safe.

export type RuleDirection = "BELOW" | "ABOVE";

export type RuleInput = {
  direction: RuleDirection;
  /** jUSD per share, 0.01..0.99 */
  threshold: number;
  /** jUSD to spend on one buy, > 0 */
  sizeJusd: number;
  maxBuys: number;
  buys: number;
  armed: boolean;
};

export type RuleSkipVerdict = "SKIP_NOT_CROSSED" | "SKIP_NOT_ARMED" | "SKIP_EDGE" | "SKIP_BUDGET";

export type RuleDecision =
  | { action: "BUY"; price: number; reason: string }
  | { action: "SKIP"; verdict: RuleSkipVerdict; rearm: boolean; done: boolean; reason: string };

// Prices and amounts have at most 6 decimals. Compare as integers so 0.5 is never "under" 0.5.
const e6 = (x: number) => Math.round(x * 1_000_000);

/** True when the ask is on the trigger side: strictly under (BELOW) or strictly over (ABOVE). */
export function isCrossed(direction: RuleDirection, ask: number, threshold: number): boolean {
  return direction === "BELOW" ? e6(ask) < e6(threshold) : e6(ask) > e6(threshold);
}

export function decideRule(rule: RuleInput, bestAsk: number | null, budgetLeftJusd: number): RuleDecision {
  const sign = rule.direction === "BELOW" ? "<" : ">";
  const thr = rule.threshold.toFixed(2);
  const skip = (verdict: RuleSkipVerdict, reason: string, rearm = false, done = false): RuleDecision => ({
    action: "SKIP", verdict, rearm, done, reason,
  });

  if (rule.buys >= rule.maxBuys) {
    return skip("SKIP_NOT_ARMED", `rule finished (${rule.buys}/${rule.maxBuys} buys) → no action`, false, true);
  }
  if (bestAsk === null) {
    return skip("SKIP_EDGE", "no ask to buy from → no action");
  }
  const ask = bestAsk.toFixed(2);
  if (!isCrossed(rule.direction, bestAsk, rule.threshold)) {
    return skip(
      "SKIP_NOT_CROSSED",
      `ask ${ask} is not ${sign} ${thr} → no action` + (rule.armed ? "" : " (rule armed again)"),
      !rule.armed,
    );
  }
  if (!rule.armed) {
    return skip("SKIP_NOT_ARMED", `ask ${ask} ${sign} ${thr}, but the rule already fired on this crossing → waiting for the ask to go back`);
  }
  if (e6(rule.sizeJusd) > e6(budgetLeftJusd)) {
    return skip("SKIP_BUDGET", `size ${rule.sizeJusd.toFixed(2)} > ${budgetLeftJusd.toFixed(2)} remaining → no action`);
  }
  return { action: "BUY", price: bestAsk, reason: `ask ${ask} ${sign} ${thr} → BUY for ${rule.sizeJusd.toFixed(2)} jUSD` };
}
