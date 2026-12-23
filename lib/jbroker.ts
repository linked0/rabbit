// JBroker — 지어낸 증권사 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E1). 처음에는 JBacked 안의 계산이었다
// (lib/jbacked-broker.ts, 2026-12-22). JBacked 의 주문을 받아 JYSE 의 공식 가격으로만, JYSE 가 열려 있을 때만 JAYX 를 사고팔고,
// 산 주식은 JCustody 가 받는다. 진짜 Backed 처럼 미국 시장에 맞춰 평일에는 하루 24시간이고 주말에는 쉰다. 주식은 지어낸 것이다.
// 돈은 jUSD 의 가장 작은 단위(소수 여섯 자리), 주식 수는 소수 열여덟 자리. 나머지는 늘 고객에게 불리하지 않게, 발행이 커지지 않게 버린다.
// 주문과 체결은 서버의 메모리에만 있다. 서버가 다시 켜지면 사라진다. 체인은 부르지 않는다: 체인에 쓰는 일은 JBacked 와 JCustody 가 한다.
import { STOCKS, officialAt, sessionAt, type Session } from "./jyse";

export const JAYX = STOCKS.find((s) => s.symbol === "JAYX")!;
/// 시나리오의 예시 가격(달러). 계획의 숫자(1,000 jUSD → 10주)가 그대로 나오게 한다. 손으로 하는 거래는 지금의 공식 가격을 쓴다.
export const EXAMPLE_PRICE = JAYX.base;

const SHARE = 10n ** 18n;
const USD_TO_JUSD = 10n ** 6n;

export type Quote = { open: boolean; session: Session; price: number; asOf: string };

/// 그 시각에 증권사가 거래할 수 있는지와 JAYX 의 공식 가격.
export function brokerQuote(t: Date = new Date()): Quote {
  const session = sessionAt(t);
  const { price, asOf } = officialAt(JAYX, t);
  return { open: session !== "weekend", session, price, asOf: asOf.toISOString() };
}

/// 증권사가 일하는 시각과 그때 JAYX 의 가격(달러). 시나리오는 정한 평일과 예시 가격을, 손으로 하는 거래는 지금을 쓴다.
export type Market = { at: Date; price: number };
export const live = (): Market => ({ at: new Date(), price: brokerQuote().price });

const cents = (price: number) => BigInt(Math.round(price * 100));

/// jUSD 로 살 수 있는 주식 수. 소수 주식도 산다. 나머지는 버린다.
export function sharesFor(jusd: bigint, price: number): bigint {
  return (jusd * SHARE * 100n) / (cents(price) * USD_TO_JUSD);
}

/// 주식을 팔고 받는 jUSD. 나머지는 버린다.
export function proceedsFor(shares: bigint, price: number): bigint {
  return (shares * cents(price) * USD_TO_JUSD) / (SHARE * 100n);
}

export class BrokerClosed extends Error {
  constructor(public session: Session) { super(`JYSE is closed (${session})`); }
}

/// 사고팔기 전에 부른다. 주말이면 BrokerClosed 를 던지고, 주문은 창구에서 기다린다.
export function mustBeOpen(t: Date = new Date()): Quote {
  const q = brokerQuote(t);
  if (!q.open) throw new BrokerClosed(q.session);
  return q;
}

// ── 주문과 체결 ──────────────────────────────────────────────────────────────

export type Side = "buy" | "sell";
/// 어느 창구의 몇 번 주문인지. 주문 하나에 체결은 하나다.
export type OrderRef = { desk: string; id: number; scenario: boolean };
/// 증권사가 한 거래 하나. JCustody 는 이 번호를 보고 주식을 받거나 내준다.
export type Fill = { id: string; ref: string; scenario: boolean; side: Side; shares: bigint; price: number; jusd: bigint; at: Date };
type Order = { ref: string; scenario: boolean; side: Side; amount: bigint; placedAt: Date; fill?: string };
type Book = { next: number; orders: Order[]; fills: Fill[] };

/// 같은 서버 안의 장부 하나. 개발 서버가 코드를 다시 읽어도 남도록 globalThis 에 둔다 (lib/demo-local.ts 의 oneAtATime 과 같다).
const book = (): Book => ((globalThis as { jbroker?: Book }).jbroker ??= { next: 1, orders: [], fills: [] });
const KEEP = 100;
const refOf = (r: OrderRef) => `${r.desk.toLowerCase()}#${r.id}`;

/// JBacked 가 주문 하나를 낸다. 사면 amount 는 낼 jUSD, 팔면 팔 주식 수다.
/// 열려 있으면 곧바로 체결하고 그 체결을 돌려준다. 닫혀 있으면 기다리는 주문으로 적고 BrokerClosed 를 던진다.
/// 같은 주문을 다시 내면: 기다리던 주문이면 이번에 체결하고, 이미 체결된 주문이면 거절한다. 한 주문으로 두 번 사지 않는다.
export function place(r: OrderRef, side: Side, amount: bigint, m: Market): Fill {
  const b = book();
  const ref = refOf(r);
  let order = b.orders.find((o) => o.ref === ref);
  if (order?.fill) throw new Error(`order ${ref} is already filled`);
  if (!order) {
    order = { ref, scenario: r.scenario, side, amount, placedAt: m.at };
    b.orders.push(order);
    if (b.orders.length > KEEP) b.orders.splice(0, b.orders.length - KEEP);
  }
  mustBeOpen(m.at);
  order.amount = amount; // 기다리는 사이 배당이 있었으면 팔 주식 수가 달라졌다
  const shares = side === "buy" ? sharesFor(amount, m.price) : amount;
  const jusd = side === "buy" ? amount : proceedsFor(amount, m.price);
  const fill: Fill = { id: `F${b.next++}`, ref, scenario: r.scenario, side, shares, price: m.price, jusd, at: m.at };
  order.fill = fill.id;
  b.fills.push(fill);
  if (b.fills.length > KEEP) b.fills.splice(0, b.fills.length - KEEP);
  return fill;
}

/// 체결 하나. 증권사가 모르는 번호면 undefined.
export const fillOf = (id: string): Fill | undefined => book().fills.find((f) => f.id === id);

export type FillView = { id: string; ref: string; scenario: boolean; side: Side; shares: string; price: number; jusd: string; at: string };
export type WaitingView = { ref: string; scenario: boolean; side: Side; amount: string; placedAt: string };
export type BrokerState = { quote: Quote; waiting: WaitingView[]; fills: FillView[] };

/// 페이지가 보는 증권사: 지금 거래하는지, 기다리는 주문, 체결된 주문(새것부터).
export function brokerState(t: Date = new Date()): BrokerState {
  const b = book();
  return {
    quote: brokerQuote(t),
    waiting: b.orders.filter((o) => !o.fill).reverse().map((o) => ({ ref: o.ref, scenario: o.scenario, side: o.side, amount: String(o.amount), placedAt: o.placedAt.toISOString() })),
    fills: [...b.fills].reverse().map((f) => ({ ...f, shares: String(f.shares), jusd: String(f.jusd), at: f.at.toISOString() })),
  };
}
