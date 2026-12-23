import { parseUnits, zeroAddress } from "viem";
import { BrokerClosed, live } from "@/lib/jbroker";
import { buy, cancel, claim, deskOf, dividend, fail, issueExtra, open, PAGE_ISSUER, sell, send, split, workOpen, type Desk } from "@/lib/jbacked-chain";
import { DIVIDEND } from "@/lib/jbacked-scenarios";
import { bodyOf, DemoError, demoRoute, oneAtATime } from "@/lib/demo-local";

// 페이지의 창구에 손으로 하는 일들. {do, …} 를 받는다. 규칙은 여기서 보지 않고 컨트랙트가 거절하게 둔다.
// 증권사(JBroker)는 지금의 JYSE 공식 가격으로, JYSE 가 열려 있을 때만 일한다. 닫혀 있으면 주문은 창구에서 기다린다.
export const dynamic = "force-dynamic";

/// jUSD(소수 여섯 자리) 또는 토큰(소수 열여덟 자리)의 양.
const amount = (x: unknown, decimals: 6 | 18): bigint => {
  if (typeof x !== "string" || !/^\d{1,7}(\.\d{1,6})?$/.test(x) || Number(x) > 1_000_000) throw new DemoError("amount", "BadAmount");
  return parseUnits(x, decimals);
};
const whole = (x: unknown): number => {
  if (typeof x !== "number" || !Number.isInteger(x) || x < 0 || x > 10_000) throw new DemoError("number", "expected a whole number");
  return x;
};

const acts: Record<string, (d: Desk, b: Record<string, unknown>) => Promise<unknown>> = {
  buy: (d, b) => buy(d, amount(b.jusd, 6), live()),
  sell: (d, b) => sell(d, amount(b.tokens, 18), live()),
  work: (d) => workOpen(d, live()),
  cancel: (d, b) => cancel(d, whole(b.id)),
  send: (d, b) => send(d, amount(b.tokens, 18)),
  extra: (d, b) => issueExtra(d, amount(b.tokens, 18)),
  dividend: (d) => dividend(d, DIVIDEND, live()),
  split: (d) => split(d, 2n),
  fail: (d) => fail(d, live().price),
  claim: (d) => claim(d),
};

export const POST = (req: Request) => demoRoute(req, async () => {
  const b = await bodyOf(req);
  if (b.do !== "restart" && !(typeof b.do === "string" && Object.hasOwn(acts, b.do))) throw new DemoError("act", "no such action");
  return oneAtATime("jbacked", async () => {
    if (b.do === "restart") return open(PAGE_ISSUER).then(() => ({ ok: true }));
    const d = await deskOf(PAGE_ISSUER);
    if (d.desk === zeroAddress) throw new DemoError("act", "NoDesk");
    try {
      const done = await acts[b.do as string](d, b);
      return done && typeof done === "object" && "waiting" in done ? done : { ok: true };
    } catch (e) {
      if (e instanceof BrokerClosed) throw new DemoError("closed", "BrokerClosed");
      throw e;
    }
  });
});
