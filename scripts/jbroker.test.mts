// JBroker 의 계산과 여는 시간 (2026-12-22, JBacked 에서 2026-12-23 에 옮겨 옴). npx tsx --test scripts/jbroker.test.mts
// 스펙: alice docs/tasks/plan-rabbit-jbacked.md 4절과 7절(나머지는 늘 발행이 커지지 않게 버린다).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BrokerClosed, brokerQuote, EXAMPLE_PRICE, JAYX, mustBeOpen, proceedsFor, sharesFor } from "../lib/jbroker";

const SHARE = 10n ** 18n;
const jUSD = (n: number) => BigInt(n) * 1_000_000n;

test("the plan's numbers: 1,000 jUSD buys 10 shares at $100, 4 shares sell for 400 jUSD", () => {
  assert.equal(EXAMPLE_PRICE, 100);
  assert.equal(EXAMPLE_PRICE, JAYX.base);
  assert.equal(sharesFor(jUSD(1000), EXAMPLE_PRICE), 10n * SHARE);
  assert.equal(proceedsFor(4n * SHARE, EXAMPLE_PRICE), jUSD(400));
  assert.equal(proceedsFor(10n * SHARE, 95), jUSD(950));
});

test("remainders are dropped: never more shares or more jUSD than paid for", () => {
  // 100 jUSD at $33.33 is 3.0003000300030003… shares
  const shares = sharesFor(jUSD(100), 33.33);
  assert.equal(shares, 3000300030003000300n);
  assert.ok(proceedsFor(shares, 33.33) <= jUSD(100));
  // 1 smallest unit of a share is worth nothing in jUSD's six decimals
  assert.equal(proceedsFor(1n, 100), 0n);
});

test("the broker trades on weekdays and waits over the weekend", () => {
  const wednesday = new Date("2026-12-16T15:00:00Z"); // 10:00 in New York
  const saturday = new Date("2026-12-19T16:00:00Z");
  const fridayNight = new Date("2026-12-19T01:30:00Z"); // Friday 20:30 in New York
  assert.equal(brokerQuote(wednesday).open, true);
  assert.equal(brokerQuote(saturday).open, false);
  assert.equal(brokerQuote(fridayNight).session, "weekend");
  assert.doesNotThrow(() => mustBeOpen(wednesday));
  assert.throws(() => mustBeOpen(saturday), BrokerClosed);
});

test("the quote carries JYSE's official price, which stays near the base", () => {
  const q = brokerQuote(new Date("2026-12-16T15:00:00Z"));
  assert.ok(Math.abs(q.price - JAYX.base) <= JAYX.base * 0.025, String(q.price));
  assert.ok(!Number.isNaN(Date.parse(q.asOf)));
});

// JBroker 의 주문과 체결 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E1).
import { brokerState, fillOf, place } from "../lib/jbroker";

const WEDNESDAY = { at: new Date("2026-12-16T15:00:00Z"), price: 100 };
const SATURDAY = { at: new Date("2026-12-19T16:00:00Z"), price: 100 };
let nextDesk = 0;
const ref = (id = 0) => ({ desk: `0xdesk${++nextDesk}`, id, scenario: true });

test("an order fills at once while JYSE is open, with the same numbers as before", () => {
  const buy = place(ref(), "buy", jUSD(1000), WEDNESDAY);
  assert.equal(buy.shares, 10n * SHARE);
  assert.equal(buy.jusd, jUSD(1000));
  assert.equal(fillOf(buy.id), buy);
  const sell = place(ref(1), "sell", 4n * SHARE, WEDNESDAY);
  assert.equal(sell.jusd, jUSD(400));
  assert.notEqual(sell.id, buy.id);
});

test("on the weekend the order waits, and the same order fills on Monday", () => {
  const r = ref();
  assert.throws(() => place(r, "buy", jUSD(500), SATURDAY), BrokerClosed);
  assert.ok(brokerState().waiting.some((w) => w.ref.startsWith(r.desk)));
  const fill = place(r, "buy", jUSD(500), { at: new Date("2026-12-21T15:00:00Z"), price: 100 });
  assert.equal(fill.shares, 5n * SHARE);
  assert.ok(!brokerState().waiting.some((w) => w.ref.startsWith(r.desk)));
  assert.equal(brokerState().fills[0].id, fill.id);
});

test("one order is filled once: placing it again is refused", () => {
  const r = ref();
  place(r, "buy", jUSD(100), WEDNESDAY);
  assert.throws(() => place(r, "buy", jUSD(100), WEDNESDAY), /already filled/);
});
