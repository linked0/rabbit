// Combo Vault 의 여섯 시나리오 (2026-12-19). 저마다 새 볼트에서 시작하고, 체인에서 읽은 값으로만 확인한다. 글은 combo-scenarios.ts.
import { buy, look, open, quote, refusedBuy, resolve, SCENARIO_OPERATOR, setChance, settle, jusdOf, type Desk } from "./combo-chain";
import { pct, usd } from "./combo-scenarios";
import { DemoError, revertName } from "./demo-local";
import { bi, resultOf, type Check, type ScenarioResult } from "./demo-scenarios";

const [RAIN, FIREWORKS, BLUE, MAYOR, LANDER] = [0, 1, 2, 3, 4];
/// 50% × 60% × 40% = 12%
const COMBO = [RAIN, BLUE, MAYOR];
const jUSD = (n: number) => BigInt(n) * 1_000_000n;
const ONE = 10n ** 18n;

/// 거절된 이유의 이름. 거절되지 않았으면 null. 되돌림이 아닌 실패는 그대로 던진다.
const refusal = (work: Promise<unknown>) => work.then(() => null, (e) => { const why = revertName(e); if (why) return why; throw e; });

/// 거절을 세 가지로 본다: 이유의 이름, 블록에서 되돌려졌는지, 돈이 그대로인지.
function refusedOnChain(r: Awaited<ReturnType<typeof refusedBuy>>, why: string): Check[] {
  return [
    { ok: r.why === why && r.reverted, label: bi("The purchase reverts on chain for that reason", "구매도 체인에서 같은 이유로 되돌려집니다"), detail: r.why ?? "not refused" },
    { ok: r.nothingPaid, label: bi("The bettor keeps the stake", "베팅하는 사람의 돈은 그대로입니다") },
  ];
}

const runs: Record<string, (d: Desk) => Promise<Check[]>> = {
  async 1(d) {
    const stake = jUSD(10);
    const q = await quote(d, COMBO, stake);
    const id = await buy(d, COMBO, stake, q.payout);
    const v = await look(d);
    const t = v.tickets[id];
    // 계획의 표를 여기서 따로 계산한다. 엣지는 티켓의 한가운데까지 줄 돈으로 매긴다 (이 볼트는 비어 있었으므로 당첨금의 절반).
    const chances = COMBO.map((leg) => BigInt(v.markets[leg].chance));
    const edge = 15n * 10n ** 15n + (175n * 10n ** 15n * q.payout) / (2n * BigInt(v.limit));
    const payout = (stake * ONE * ONE) / (q.fairChance * (ONE + q.edge));
    return [
      { ok: q.fairChance === chances.reduce((a, b) => a * b) * 10n ** 6n, label: bi("The fair chance is the legs' chances multiplied", "공정 확률은 레그의 확률을 곱한 값입니다"), detail: `${chances.map((c) => `${Number(c) / 100}%`).join(" × ")} = ${pct(String(q.fairChance))}` },
      { ok: q.edge - edge <= 1n && q.edge >= edge, label: bi("The edge follows the published line", "엣지는 공개된 직선 위에 있습니다"), detail: `1.5% + 17.5% × (0 + ${usd(t.payout)} ÷ 2) ÷ ${usd(v.limit)} = ${pct(String(q.edge))}` },
      { ok: payout - q.payout <= 1n && payout >= q.payout, label: bi("The payout is the stake ÷ (fair chance × (1 + edge))", "당첨금은 건 돈 ÷ (공정 확률 × (1 + 엣지))입니다"), detail: `${usd(t.payout)} jUSD` },
      { ok: t.fairChance === String(q.fairChance) && t.edge === String(q.edge) && t.payout === String(q.payout), label: bi("The ticket sold is the ticket quoted", "산 티켓의 숫자가 견적과 같습니다") },
      { ok: v.owed === t.payout && v.funds === String(jUSD(1000)), label: bi("The vault may now owe the payout, and the LP's funds haven't changed", "볼트가 줄 수도 있는 돈이 당첨금만큼 생기고, LP의 자금은 그대로입니다"), detail: `${usd(v.owed)} / ${usd(v.limit)}` },
    ];
  },

  async 2(d) {
    for (let i = 0; i < 13; i++) await buy(d, COMBO, jUSD(5), 0n);
    const v = await look(d);
    const edges = v.tickets.map((t) => Number(t.edge) / 1e16);
    const payouts = v.tickets.map((t) => BigInt(t.payout));
    const last = edges.length - 1;
    return [
      { ok: last === 12 && edges.every((e, i) => i === 0 || e > edges[i - 1]), label: bi("Every edge is higher than the one before", "엣지가 살 때마다 올라갑니다"), detail: edges.map((e) => `${e.toFixed(1)}%`).join(" → ") },
      { ok: edges[0] < 2.5 && edges[last] > 18 && edges[last] <= 19, label: bi("It starts near 1.5% and ends near 19%", "1.5% 가까이에서 시작해 19% 가까이에서 끝납니다"), detail: `${edges[0].toFixed(2)}%, ${edges[last].toFixed(2)}%` },
      { ok: payouts.every((p, i) => i === 0 || p < payouts[i - 1]), label: bi("The same 5 jUSD buys a smaller payout each time", "같은 5 jUSD로 받는 당첨금은 점점 줄어듭니다"), detail: `${usd(String(payouts[0]))} → ${usd(String(payouts[last]))} jUSD` },
      { ok: BigInt(v.owed) <= BigInt(v.limit), label: bi("What the vault may owe is still within its limit", "볼트가 줄 수도 있는 돈은 아직 한도 안입니다"), detail: `${usd(v.owed)} / ${usd(v.limit)}` },
    ];
  },

  async 3(d) {
    const why = await refusal(quote(d, COMBO, jUSD(67)));
    const r = await refusedBuy(d, COMBO, jUSD(67), 0n);
    const refused = await look(d);
    await buy(d, COMBO, jUSD(66), 0n);
    const v = await look(d);
    return [
      { ok: why === "OverLimit", label: bi("The vault gives no price for 67 jUSD", "67 jUSD에는 견적이 나오지 않습니다"), detail: why ?? "not refused" },
      ...refusedOnChain(r, "OverLimit"),
      { ok: refused.tickets.length === 0 && refused.owed === "0", label: bi("No ticket was sold and the vault owes nothing", "팔린 티켓도, 볼트가 줄 돈도 없습니다") },
      { ok: v.tickets.length === 1 && BigInt(v.owed) <= BigInt(v.limit), label: bi("66 jUSD fits under the limit", "66 jUSD는 한도 안에 들어갑니다"), detail: `${usd(v.owed)} / ${usd(v.limit)}` },
    ];
  },

  async 4(d) {
    const linked = [RAIN, FIREWORKS];
    const why = await refusal(quote(d, linked, jUSD(10)));
    const r = await refusedBuy(d, linked, jUSD(10), 0n);
    const v = await look(d);
    const other = await quote(d, [RAIN, BLUE], jUSD(10));
    return [
      { ok: v.markets[RAIN].group === v.markets[FIREWORKS].group, label: bi("Both legs are in one group on chain", "두 레그는 체인에서 같은 그룹입니다") },
      { ok: why === "LinkedLegs", label: bi("The vault refuses to price them", "볼트가 값을 매기지 않습니다"), detail: why ?? "not refused" },
      ...refusedOnChain(r, "LinkedLegs"),
      { ok: v.tickets.length === 0 && other.payout > 0n, label: bi("Rain with a leg from another group does get a price", "비를 다른 그룹의 레그와 묶으면 값이 나옵니다"), detail: `${pct(String(other.fairChance))}, ${usd(String(other.payout))} jUSD` },
    ];
  },

  async 5(d) {
    const stake = jUSD(10);
    const quoted = await quote(d, COMBO, stake);
    await setChance(d, RAIN, 5500);
    const now = await quote(d, COMBO, stake);
    const r = await refusedBuy(d, COMBO, stake, quoted.payout);
    const refused = await look(d);
    const id = await buy(d, COMBO, stake, now.payout);
    const v = await look(d);
    return [
      { ok: refused.markets[RAIN].chance === 5500 && now.payout < quoted.payout, label: bi("The chance of rain moved, and the same stake now pays less", "비 올 확률이 바뀌어 같은 돈의 당첨금이 줄었습니다"), detail: `${usd(String(quoted.payout))} → ${usd(String(now.payout))} jUSD` },
      ...refusedOnChain(r, "PayoutTooLow"),
      { ok: refused.tickets.length === 0, label: bi("No ticket was sold at the moved odds", "바뀐 확률로 팔린 티켓은 없습니다") },
      { ok: v.tickets[id].payout === String(now.payout), label: bi("With a new quote the purchase goes through", "견적을 다시 받으면 살 수 있습니다"), detail: `${usd(v.tickets[id].payout)} jUSD` },
    ];
  },

  async 6(d) {
    const wins = await buy(d, COMBO, jUSD(10), 0n);
    const loses = await buy(d, [BLUE, LANDER], jUSD(20), 0n);
    for (const leg of COMBO) await resolve(d, leg, true);
    await resolve(d, LANDER, false);
    const at0 = await jusdOf(d);
    await settle(d, wins);
    const at1 = await jusdOf(d);
    await settle(d, loses);
    const at2 = await jusdOf(d);
    const v = await look(d);
    const [won, lost] = [v.tickets[wins], v.tickets[loses]];
    const moved = (t: typeof won) => (t.funds ? `${usd(t.funds.before)} → ${usd(t.funds.after)} jUSD` : "not settled");
    const change = (t: typeof won) => (t.funds ? BigInt(t.funds.after) - BigInt(t.funds.before) : null);
    return [
      { ok: won.status === "won" && at1 - at0 === BigInt(won.payout), label: bi("Every leg won, and the bettor was paid", "레그가 모두 맞아 당첨금을 받았습니다"), detail: `+${usd(String(at1 - at0))} jUSD` },
      { ok: change(won) === BigInt(won.stake) - BigInt(won.payout), label: bi("The LP's funds paid for it, less the stake", "건 돈을 뺀 나머지는 LP의 자금에서 나갔습니다"), detail: moved(won) },
      { ok: lost.status === "lost" && at2 === at1, label: bi("One leg lost, and the bettor got nothing", "레그 하나가 틀려서 받은 돈이 없습니다") },
      { ok: change(lost) === BigInt(lost.stake), label: bi("That stake went to the LP's funds", "건 돈은 LP의 자금이 되었습니다"), detail: moved(lost) },
      { ok: v.owed === "0" && v.stakes === "0", label: bi("The vault owes nothing more", "볼트가 더 줄 돈은 없습니다") },
    ];
  },
};

export async function runScenario(id: unknown): Promise<ScenarioResult> {
  if (typeof id !== "string" || !Object.hasOwn(runs, id)) throw new DemoError("scenario", "no such scenario");
  return resultOf(await runs[id](await open(SCENARIO_OPERATOR)));
}
