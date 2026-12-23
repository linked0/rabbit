// JBacked 의 여덟 시나리오 (2026-12-22). 저마다 새 창구에서 시작하고, 체인에서 읽은 값으로만 확인한다. 글은 jbacked-scenarios.ts.
// 숫자는 계획(alice docs/tasks/plan-rabbit-jbacked.md 4절)의 것이지만 여기서 다시 계산한다. JAYX 는 예시 가격 100달러, 증권사는 정한 평일에 일한다.
import { brokerQuote, EXAMPLE_PRICE, proceedsFor, sharesFor, type Market } from "./jbroker";
import {
  buy, chainTime, claim, claimableOf, CLIENT, fail, jusdOf, look, open, OUTSIDER, schedule,
  SCENARIO_ISSUER, sell, send, tokensOf, tryIssueExtra, tryOrder, dividend, workOpen, type Desk,
} from "./jbacked-chain";
import { misreport, reportTrue, split } from "./jcustody";
import { DIVIDEND, FIRE_SALE, LIQUIDATE_BELOW_PCT, LOAN_JUSD, times, tok, usd } from "./jbacked-scenarios";
import { DemoError } from "./demo-local";
import { bi, resultOf, type Check, type ScenarioResult } from "./demo-scenarios";

/// 증권사가 일하는 평일과 주말. 뉴욕 시각으로 수요일 오전 10시, 토요일 오전 11시, 월요일 오전 10시.
const WEEKDAY: Market = { at: new Date("2026-12-16T15:00:00Z"), price: EXAMPLE_PRICE };
const SATURDAY: Market = { at: new Date("2026-12-19T16:00:00Z"), price: EXAMPLE_PRICE };
const MONDAY: Market = { at: new Date("2026-12-21T15:00:00Z"), price: EXAMPLE_PRICE };
const jUSD = (n: number) => BigInt(Math.round(n * 100)) * 10_000n;
const TOKENS = (n: number) => BigInt(Math.round(n * 1000)) * 10n ** 15n;
const s = (x: bigint) => String(x);

/// 모든 시나리오의 첫걸음: 고객이 1,000 jUSD 로 10주어치를 산다.
const buyTen = (d: Desk) => buy(d, jUSD(1000), WEEKDAY);

/// 거절이 체인에서 일어났는지를 하나의 확인으로.
const refusedOnChain = (r: { why: string | null; reverted: boolean }, why: string, label: ReturnType<typeof bi>): Check =>
  ({ ok: r.why === why && r.reverted, label, detail: r.why ?? "not refused" });

/// 대출 서비스가 보는 담보의 값(jUSD)과, 청산하지 않는지.
const collateral = (tokens: bigint, price: number) => proceedsFor(tokens, price);
const healthy = (value: bigint) => value * 100n >= jUSD(LOAN_JUSD) * BigInt(LIQUIDATE_BELOW_PCT);
const NEEDED = (LOAN_JUSD * LIQUIDATE_BELOW_PCT) / 100;

const runs: Record<string, (d: Desk) => Promise<Check[]>> = {
  async 1(d) {
    const before = await jusdOf(d, d.issuer);
    const { id, waiting } = await buyTen(d);
    const v = await look(d);
    const received = (await jusdOf(d, d.issuer)) - before;
    const bought = sharesFor(jUSD(1000), EXAMPLE_PRICE);
    return [
      { ok: !waiting && bought === TOKENS(10), label: bi("At $100, the broker buys 10 shares of JAYX for 1,000 jUSD", "100달러에 1,000 jUSD로 JAYX 10주를 삽니다"), detail: `${tok(bought)} JAYX` },
      { ok: v.shares === s(bought), label: bi("The custodian reports 10 shares", "수탁 기관이 10주를 알립니다"), detail: tok(v.shares) },
      { ok: v.client.tokens === s(bought) && v.supply === s(bought), label: bi("The client holds 10 jJAYX, and that is the whole supply", "고객이 10 jJAYX를 받았고, 그게 토큰의 전부입니다"), detail: `${tok(v.client.tokens)} / ${tok(v.supply)}` },
      { ok: v.orders[id].jusd === s(jUSD(1000)) && received === jUSD(1000) && v.held === "0", label: bi("The 1,000 jUSD went through the desk to the issuer", "1,000 jUSD는 창구를 거쳐 발행사에게 갔습니다"), detail: `+${usd(received)} jUSD` },
      { ok: v.orders[id].status === "done" && v.covered, label: bi("The order is done, and the shares cover the supply", "주문이 끝났고, 주식이 토큰을 받쳐 줍니다") },
    ];
  },

  async 2(d) {
    await buyTen(d);
    const extra = await tryIssueExtra(d, TOKENS(5));
    // 오래된 보고: JCustody 가 15주가 있다고 거짓으로 알리되, 한 시간하고 1초 전 시각으로.
    await misreport(d.feed, TOKENS(15), (await chainTime()) - 3601n);
    const stale = await tryIssueExtra(d, TOKENS(5));
    const v = await look(d);
    const [after, shares] = extra.args as bigint[];
    return [
      refusedOnChain(extra, "NotCovered", bi("The token refuses to mint 5 more, on chain", "토큰이 5개를 더 찍지 않습니다. 체인에서 되돌려집니다")),
      { ok: after === TOKENS(15) && shares === TOKENS(10), label: bi("Its reason: 15 tokens on 10 shares", "이유: 토큰 15개에 주식은 10주"), detail: after !== undefined ? `NotCovered(${tok(after)}, ${tok(shares)})` : "no numbers" },
      refusedOnChain(stale, "StaleReport", bi("With 15 shares reported, but over an hour ago, it still refuses", "15주를 알렸어도 한 시간이 넘은 보고라서 여전히 거절합니다")),
      { ok: v.supply === s(TOKENS(10)) && (await tokensOf(d, d.issuer)) === 0n, label: bi("The supply is still 10, and the issuer got nothing", "토큰은 여전히 10개이고, 발행사는 아무것도 받지 못했습니다"), detail: tok(v.supply) },
    ];
  },

  async 3(d) {
    await buyTen(d);
    const refused = await tryOrder(d, OUTSIDER, jUSD(100));
    await send(d, TOKENS(2));
    const v = await look(d);
    return [
      { ok: v.client.approved && !v.outsider.approved, label: bi("The client's wallet is on the desk's list, the other isn't", "고객의 지갑은 창구의 명단에 있고, 다른 지갑은 없습니다") },
      refusedOnChain(refused, "WalletNotApproved", bi("The desk refuses an order from the other wallet, on chain", "창구가 다른 지갑의 주문을 거절합니다. 체인에서 되돌려집니다")),
      { ok: v.outsider.tokens === s(TOKENS(2)) && v.client.tokens === s(TOKENS(8)), label: bi("But that wallet receives 2 jJAYX from the client without trouble", "하지만 그 지갑은 고객에게서 2 jJAYX를 문제없이 받습니다"), detail: `${tok(v.client.tokens)} + ${tok(v.outsider.tokens)}` },
      { ok: v.supply === s(TOKENS(10)) && v.covered, label: bi("Nothing new was minted: the supply is still 10", "새로 찍힌 토큰은 없습니다. 여전히 10개입니다") },
    ];
  },

  async 4(d) {
    await buyTen(d);
    const before = await jusdOf(d, CLIENT);
    const { id, waiting } = await sell(d, TOKENS(4), WEEKDAY);
    const v = await look(d);
    const paid = (await jusdOf(d, CLIENT)) - before;
    return [
      { ok: !waiting && paid === proceedsFor(TOKENS(4), EXAMPLE_PRICE) && paid === jUSD(400), label: bi("The broker sells 4 shares at $100, and the client gets 400 jUSD", "증권사가 4주를 100달러에 팔고, 고객이 400 jUSD를 받습니다"), detail: `+${usd(paid)} jUSD` },
      { ok: v.supply === s(TOKENS(6)) && v.shares === s(TOKENS(6)), label: bi("Supply and shares both fall to 6", "토큰과 주식이 함께 6으로 줄어듭니다"), detail: `${tok(v.supply)} / ${tok(v.shares)}` },
      { ok: v.client.tokens === s(TOKENS(6)), label: bi("The 4 jJAYX were burned, and the client keeps 6", "4 jJAYX는 태워졌고, 고객에게 6개가 남습니다"), detail: tok(v.client.tokens) },
      { ok: v.orders[id].status === "done" && v.covered, label: bi("The sale is done, and the shares still cover the supply", "되팔기가 끝났고, 주식이 여전히 토큰을 받쳐 줍니다") },
    ];
  },

  async 5(d) {
    await buyTen(d);
    const sat = brokerQuote(SATURDAY.at);
    const { id, waiting } = await buy(d, jUSD(500), SATURDAY);
    const weekend = await look(d);
    await send(d, TOKENS(3));
    const moved = await look(d);
    await workOpen(d, MONDAY);
    const v = await look(d);
    return [
      { ok: sat.session === "weekend" && !sat.open && waiting, label: bi("On Saturday JYSE is closed, so the broker doesn't trade", "토요일에는 JYSE가 닫혀서 증권사가 거래하지 않습니다"), detail: sat.session },
      { ok: weekend.orders[id].status === "open" && weekend.held === s(jUSD(500)), label: bi("The 500 jUSD order waits at the desk, which holds the money", "500 jUSD 주문은 창구에서 기다리고, 돈은 창구가 들고 있습니다"), detail: `${usd(weekend.held)} jUSD` },
      { ok: moved.outsider.tokens === s(TOKENS(3)) && moved.client.tokens === s(TOKENS(7)), label: bi("Meanwhile jJAYX still moves: the client sends 3 to another wallet", "그 사이에도 jJAYX는 움직입니다. 고객이 다른 지갑에 3개를 보냅니다"), detail: `${tok(moved.client.tokens)} + ${tok(moved.outsider.tokens)}` },
      { ok: v.orders[id].status === "done" && v.client.tokens === s(TOKENS(12)) && v.held === "0", label: bi("On Monday the broker buys 5 shares and the order is filled", "월요일에 증권사가 5주를 사고 주문이 채워집니다"), detail: `7 + 5 = ${tok(v.client.tokens)} jJAYX` },
    ];
  },

  async 6(d) {
    await buyTen(d);
    const before = await look(d);
    await dividend(d, DIVIDEND, WEEKDAY);
    const v = await look(d);
    // 한 주에 1달러, 10주면 10달러. 100달러짜리 주식으로 0.1주.
    const reinvested = sharesFor(proceedsFor(TOKENS(10), DIVIDEND), EXAMPLE_PRICE);
    return [
      { ok: v.shares === s(TOKENS(10) + reinvested) && reinvested === TOKENS(0.1), label: bi("The custodian reinvests $10 at $100 and now holds 10.1 shares", "수탁 기관이 10달러를 100달러짜리 주식에 다시 넣어 10.1주가 됩니다"), detail: tok(v.shares) },
      { ok: before.multiplier === s(10n ** 18n) && v.multiplier === s(TOKENS(1.01)), label: bi("The multiplier goes from 1.00 to 1.01", "배수가 1.00에서 1.01이 됩니다"), detail: `${times(before.multiplier)} → ${times(v.multiplier)}` },
      { ok: v.client.tokens === s(TOKENS(10.1)) && v.client.units === before.client.units, label: bi("The client now holds 10.1 jJAYX, with no transfer: its units didn't change", "고객의 jJAYX가 10.1개가 됩니다. 보낸 사람은 없고, 단위 수도 그대로입니다"), detail: `${tok(before.client.tokens)} → ${tok(v.client.tokens)}` },
      { ok: v.covered, label: bi("The shares still cover the supply", "주식이 여전히 토큰을 받쳐 줍니다"), detail: `${tok(v.supply)} / ${tok(v.shares)}` },
    ];
  },

  async 7(late) {
    const half = EXAMPLE_PRICE / 2;
    // 늦은 경우: 분할은 지금 일어나고(수탁 기관의 주식이 곧바로 두 배), 발행사는 배수를 한 시간 뒤로 잡는다.
    await buyTen(late);
    const worthBefore = collateral(await tokensOf(late, CLIENT), EXAMPLE_PRICE);
    await split(late.feed, 2n);
    await schedule(late, 2n * 10n ** 18n, (await chainTime()) + 3600n);
    const lateView = await look(late);
    const worthLate = collateral(BigInt(lateView.client.tokens), half);

    // 제때인 경우: 새 창구에서, 분할 시각 T 에 배수가 바뀌도록 미리 잡는다. T 가 지나면 수탁 기관이 20주를 알린다.
    const d = await open(SCENARIO_ISSUER);
    await buyTen(d);
    const T = (await chainTime()) + 3n;
    await schedule(d, 2n * 10n ** 18n, T);
    const ahead = await look(d);
    // 분할은 한 번만 한다. 블록의 시각이 아직 T 전이면, 같은 20주를 다시 알려 T 뒤의 보고가 되게 한다.
    let at = 0n;
    let done = false;
    for (let i = 0; i < 10 && at < T; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      if (BigInt(Date.now()) / 1000n < T) continue;
      await (done ? reportTrue(d.feed) : split(d.feed, 2n));
      done = true;
      at = await chainTime();
    }
    const v = await look(d);
    const worthOnTime = collateral(BigInt(v.client.tokens), half);
    return [
      { ok: healthy(worthBefore), label: bi(`Before the split, 10 jJAYX at $100 are worth 1,000 jUSD: the ${LOAN_JUSD} jUSD loan is healthy`, `분할 전에는 10 jJAYX가 100달러씩 1,000 jUSD입니다. ${LOAN_JUSD} jUSD 대출은 멀쩡합니다`), detail: `${usd(worthBefore)} ≥ ${NEEDED}` },
      { ok: lateView.multiplier === s(10n ** 18n) && lateView.client.tokens === s(TOKENS(10)) && lateView.nextActiveAt > lateView.chainTime, label: bi("Late: after the split the token still shows 10, because the new multiplier is an hour away", "늦은 경우: 분할 뒤에도 토큰은 10개로 보입니다. 새 배수는 한 시간 뒤에야 바뀝니다"), detail: `${times(lateView.multiplier)} → ${times(lateView.nextMultiplier)}` },
      { ok: !healthy(worthLate) && worthLate === jUSD(500), label: bi(`At $50 that is 500 jUSD, below the ${NEEDED} the lender needs, so it would liquidate`, `50달러로 치면 500 jUSD라서, 대출 서비스가 요구하는 ${NEEDED}보다 적습니다. 청산하게 됩니다`), detail: `${usd(worthLate)} < ${NEEDED}` },
      { ok: ahead.multiplier === s(10n ** 18n) && at >= T && v.multiplier === s(2n * 10n ** 18n), label: bi("On time: the multiplier turns 2.00 at the moment of the split", "제때인 경우: 분할하는 순간 배수가 2.00이 됩니다"), detail: `${times(ahead.multiplier)} → ${times(v.multiplier)}` },
      { ok: v.client.tokens === s(TOKENS(20)) && healthy(worthOnTime) && worthOnTime === jUSD(1000), label: bi("The client holds 20 jJAYX, still worth 1,000 jUSD at $50: nothing happens", "고객은 20 jJAYX를 갖고, 50달러로도 1,000 jUSD입니다. 아무 일도 없습니다"), detail: `${tok(v.client.tokens)} × $${half} = ${usd(worthOnTime)}` },
      { ok: v.covered && v.shares === s(TOKENS(20)), label: bi("The custodian's 20 shares cover the 20 tokens", "수탁 기관의 20주가 토큰 20개를 받쳐 줍니다") },
    ];
  },

  async 8(d) {
    await buyTen(d);
    await send(d, TOKENS(3));
    const proceeds = await fail(d, FIRE_SALE);
    const stopped = await tryOrder(d, CLIENT, jUSD(100));
    const theirs = await claimableOf(d, OUTSIDER);
    const before = await jusdOf(d, CLIENT);
    await claim(d);
    const got = (await jusdOf(d, CLIENT)) - before;
    const v = await look(d);
    return [
      { ok: v.defaulted && proceeds === proceedsFor(TOKENS(10), FIRE_SALE) && v.proceeds === s(jUSD(950)), label: bi("The Security Agent sells the 10 shares at $95 and brings 950 jUSD to the desk", "담보 관리인이 10주를 95달러에 팔아 950 jUSD를 창구에 넣습니다"), detail: `${usd(v.proceeds)} jUSD` },
      refusedOnChain(stopped, "DeskStopped", bi("The desk is stopped: a new order is refused, on chain", "창구가 멈췄습니다. 새 주문은 체인에서 되돌려집니다")),
      { ok: got === jUSD(7 * FIRE_SALE) && v.client.tokens === "0", label: bi("The client claims for its 7 jJAYX, and they are burned", "고객이 7 jJAYX만큼 돌려받고, 그 토큰은 태워집니다"), detail: `7 × $${FIRE_SALE} = ${usd(got)} jUSD` },
      { ok: theirs === jUSD(3 * FIRE_SALE), label: bi("The wallet that was never approved can claim for its 3 too", "승인받은 적 없는 지갑도 제 3개만큼 돌려받을 수 있습니다"), detail: `3 × $${FIRE_SALE} = ${usd(theirs)} jUSD` },
      { ok: got / 7n === theirs / 3n && theirs / 3n === jUSD(FIRE_SALE), label: bi("Both get the same $95 a token", "둘 다 토큰 하나에 똑같이 95달러입니다") },
    ];
  },
};

export async function runScenario(id: unknown): Promise<ScenarioResult> {
  if (typeof id !== "string" || !Object.hasOwn(runs, id)) throw new DemoError("scenario", "no such scenario");
  return resultOf(await runs[id](await open(SCENARIO_ISSUER)));
}
