// JBacked 의 증권사 (2026-12-22, alice docs/tasks/plan-rabbit-jbacked.md JB3). JYSE 의 공식 가격으로만, JYSE 가 열려 있을 때만
// JAYX 를 사고판다. 진짜 Backed 처럼 미국 시장에 맞춰 평일에는 하루 24시간이고 주말에는 쉰다. 주식은 지어낸 것이고, 거래도 이 함수 안의 계산뿐이다.
// 돈은 jUSD 의 가장 작은 단위(소수 여섯 자리), 주식 수는 소수 열여덟 자리. 나머지는 늘 고객에게 불리하지 않게, 발행이 커지지 않게 버린다.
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
