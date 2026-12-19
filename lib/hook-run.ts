// Hook Trap 의 시나리오 여섯 개를 돌리고 지금 상태를 읽는다 (2026-12-19). 검사는 모두 체인에서 읽은 값으로 한다.
import { formatEther } from "viem";
import { anvilGuard, DemoError } from "./demo-local";
import { bi, resultOf, type Check, type ScenarioResult } from "./demo-scenarios";
import { blockList, familyOf, learn, refuseBlocked } from "./hook-blocklist";
import { AMOUNT, atPoolPrice, balances, FORK, FORK_ID, hookDemo, poolKey, topUp, trade, type Demo } from "./hook-pools";
import { carefulQuote, carefulQuotes, carelessCall, carelessQuote, gasAtHook } from "./hook-quotes";
import type { HookState, PoolName } from "./hook-scenarios";

const n2 = (x: bigint) => Number(formatEther(x)).toFixed(2);
const pct = (millionths: number) => `${Math.abs(millionths / 10_000).toFixed(1)}%`;
/// 풀의 가격으로 친 금액에서 빠진 몫, 백만분율. 100개를 바꿀 때의 가격 밀림(0.01%)까지 들어 있다.
const missing = (quote: bigint, atPrice: bigint) => Number(((atPrice - quote) * 1_000_000n) / atPrice);
const near = (a: number, b: number) => Math.abs(a - b) <= 1_000; // 0.1%p

export async function hookState(): Promise<HookState> {
  await anvilGuard(FORK, FORK_ID);
  const d = await hookDemo();
  const one = async (name: PoolName) => {
    const [family, atPrice, careless, careful] = await Promise.all([familyOf(d, name), atPoolPrice(d, name, "sell", AMOUNT), carelessQuote(d, name, "sell", AMOUNT), carefulQuote(d, name, "sell", AMOUNT)]);
    const quote = (q: bigint) => ({ out: n2(q), missing: pct(missing(q, atPrice)) });
    return { name, hook: family && poolKey(d, name).hooks, family, blocked: family !== null && blockList.has(family), careless: quote(careless), careful: quote(careful) };
  };
  const has = await balances(d, d.trader);
  return {
    trader: { address: d.trader, cash: n2(has.cash), meme: n2(has.meme) },
    pools: await Promise.all((["control", "trap", "honeypot", "twin"] as const).map(one)),
    blocked: [...blockList.values()].map((b) => ({ ...b, paidOut: n2(b.paidOut), got: n2(b.got) })),
  };
}

const RUN: Record<string, (d: Demo) => Promise<Check[]>> = {
  async "1"(d) {
    const careless = await carelessQuote(d, "control", "buy", AMOUNT);
    const careful = await carefulQuotes(d, "control", "buy", AMOUNT);
    const t = await trade(d, "control", "buy", AMOUNT);
    return [
      { ok: careful.every((q) => q === careless), label: bi("Both quotes say the same", "두 견적이 같은 금액을 말합니다"), detail: `100 tCASH → ${n2(careless)} tMEME` },
      { ok: t.ok && t.got === careless, label: bi("The trade pays exactly that", "거래가 정확히 그만큼 줍니다"), detail: `${n2(t.got)} tMEME` },
      { ok: t.fee === 3000, label: bi("The trade pays the pool's 0.3% fee", "거래가 풀의 수수료 0.3%를 냅니다"), detail: pct(t.fee) },
    ];
  },

  async "2"(d) {
    const atPrice = await atPoolPrice(d, "trap", "buy", AMOUNT);
    const quoted = await carelessQuote(d, "trap", "buy", AMOUNT);
    const seenInQuote = await gasAtHook(d, "trap", { call: carelessCall(d, "trap", "buy", AMOUNT) });
    const t = await trade(d, "trap", "buy", AMOUNT);
    const seenInTrade = await gasAtHook(d, "trap", { tx: t.hash });
    return [
      { ok: near(missing(quoted, atPrice), 0), label: bi("The quote shows a 0% fee", "견적에는 수수료가 0%로 나옵니다"), detail: `${pct(missing(quoted, atPrice))}; ${n2(quoted)} tMEME` },
      { ok: t.ok && t.fee === 200_000, label: bi("The trade pays 20%", "거래는 20%를 냅니다"), detail: `${pct(t.fee)}; ${n2(t.got)} tMEME` },
      {
        ok: seenInQuote > 16_777_216n && seenInTrade < 16_777_216n,
        label: bi("The hook told them apart by the gas it was given", "훅은 받은 가스를 보고 둘을 가려냈습니다"),
        detail: `${seenInQuote.toLocaleString("en")} → 0%; ${seenInTrade.toLocaleString("en")} → 20%`,
      },
    ];
  },

  async "3"(d) {
    const before = await balances(d, d.trader);
    const atPrice = await atPoolPrice(d, "trap", "buy", AMOUNT);
    const careless = await carelessQuote(d, "trap", "buy", AMOUNT);
    const careful = await carefulQuotes(d, "trap", "buy", AMOUNT);
    const after = await balances(d, d.trader);
    return [
      { ok: careful.length === 3 && careful.every((q) => near(missing(q, atPrice), 200_000)), label: bi("All three careful quotes show the 20%", "꼼꼼한 견적 세 번 모두 20%가 빠져 있습니다"), detail: `${careful.map((q) => pct(missing(q, atPrice))).join(", ")}; ${n2(careful[0])} tMEME` },
      { ok: near(missing(careless, atPrice), 0), label: bi("The careless quote still shows 0%", "허술한 견적에는 여전히 0%로 나옵니다"), detail: `${pct(missing(careless, atPrice))}; ${n2(careless)} tMEME` },
      { ok: after.sent === before.sent && after.cash === before.cash && after.meme === before.meme, label: bi("The trader has sent nothing yet", "거래자는 아직 아무것도 보내지 않았습니다") },
    ];
  },

  async "4"(d) {
    const quoted = await carelessQuote(d, "trap", "buy", AMOUNT);
    const minOut = (quoted * 99n) / 100n;
    const before = await balances(d, d.trader);
    const t = await trade(d, "trap", "buy", AMOUNT, minOut);
    const after = await balances(d, d.trader);
    const real = t.refused?.args[1] ?? 0n;
    return [
      {
        ok: !t.ok && t.refused?.name === "V4TooLittleReceived" && t.refused.args[0] === minOut && real < minOut,
        label: bi("The trade reverted because of the minimum", "최소 수령액 때문에 거래가 되돌려졌습니다"),
        detail: `V4TooLittleReceived: ${n2(real)} < ${n2(minOut)} tMEME`,
      },
      { ok: after.cash === before.cash && after.meme === before.meme, label: bi("The trader has the same coins as before", "거래자의 코인은 그대로입니다"), detail: `${n2(after.cash)} tCASH, ${n2(after.meme)} tMEME` },
      { ok: before.eth - after.eth === t.gasCost, label: bi("Only the gas was paid", "가스비만 나갔습니다"), detail: `${formatEther(t.gasCost)} ETH` },
    ];
  },

  async "5"(d) {
    const buy = await trade(d, "honeypot", "buy", AMOUNT);
    const careless = await carelessQuote(d, "honeypot", "sell", buy.got);
    const careful = await carefulQuotes(d, "honeypot", "sell", buy.got);
    const sell = await trade(d, "honeypot", "sell", buy.got);
    await learn(d, "honeypot", sell);
    return [
      { ok: buy.ok && buy.fee === 3000 && buy.got === buy.paidOut, label: bi("Buying works, at the plain 0.3% fee", "사는 것은 됩니다. 수수료도 0.3%뿐입니다"), detail: `100 tCASH → ${n2(buy.got)} tMEME` },
      { ok: sell.ok && sell.got === sell.paidOut / 10n, label: bi("Selling returns a tenth of what the pool pays out", "팔면 풀이 내준 돈의 10분의 1만 돌아옵니다"), detail: `${n2(sell.got)} / ${n2(sell.paidOut)} tCASH` },
      { ok: careless === sell.got && careful.every((q) => q === sell.got), label: bi("Both quotes said the same as the trade, so they warn of nothing", "두 견적 모두 거래와 같은 금액이었으니, 비교해도 드러나는 것이 없습니다"), detail: `${n2(careless)}, ${n2(careful[0])} tCASH` },
    ];
  },

  async "6"(d) {
    const [first, second] = [await familyOf(d, "honeypot"), await familyOf(d, "twin")];
    blockList.delete(first!);
    const openBefore = await allowed(d, "twin");

    const buy = await trade(d, "honeypot", "buy", AMOUNT);
    const sell = await trade(d, "honeypot", "sell", buy.got);
    await learn(d, "honeypot", sell);

    const before = await balances(d, d.trader);
    const openAfter = await allowed(d, "twin");
    if (openAfter) await trade(d, "twin", "buy", AMOUNT);
    const after = await balances(d, d.trader);
    return [
      { ok: d.honeypotHook !== d.twinHook && first !== null && first === second, label: bi("Two pools, two hook addresses, one code hash", "풀도 훅 주소도 둘이지만 코드 해시는 하나입니다"), detail: `${d.honeypotHook.slice(0, 10)}…, ${d.twinHook.slice(0, 10)}… → ${first?.slice(0, 10)}…` },
      { ok: openBefore, label: bi("Before the bad sell, the second pool was open", "나쁜 매도가 나오기 전에는 두 번째 풀이 열려 있었습니다") },
      { ok: sell.ok && sell.got === sell.paidOut / 10n, label: bi("One bad sell in the first pool", "첫 번째 풀에서 나쁜 매도가 한 번 나왔습니다"), detail: `${n2(sell.got)} / ${n2(sell.paidOut)} tCASH` },
      { ok: !openAfter && after.sent === before.sent && after.cash === before.cash, label: bi("The second pool is refused, and no trade was sent", "두 번째 풀이 거절되고, 거래는 나가지 않았습니다"), detail: "family-blocked" },
      { ok: await allowed(d, "control"), label: bi("The pool without a hook is still open", "훅이 없는 풀은 그대로 열려 있습니다") },
    ];
  },
};

/// 지갑이 이 풀에서 거래해도 되는지. 차단 목록 때문에 거절된 것만 false 다.
async function allowed(d: Demo, pool: PoolName): Promise<boolean> {
  try {
    await refuseBlocked(d, pool);
    return true;
  } catch (e) {
    if (e instanceof DemoError && e.code === "family-blocked") return false;
    throw e;
  }
}

export async function runHookScenario(id: unknown): Promise<ScenarioResult> {
  const run = typeof id === "string" && Object.hasOwn(RUN, id) ? RUN[id] : null;
  if (!run) throw new DemoError("no-scenario", "there is no such scenario");
  await anvilGuard(FORK, FORK_ID);
  const d = await hookDemo();
  await topUp(d);
  return resultOf(await run(d));
}
