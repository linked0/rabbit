import { parseUnits } from "viem";
import { buy, deposit, deskOf, open, OPERATOR, quote, quoteView, resolve, setChance, settle, withdraw, type Desk } from "@/lib/combo-chain";
import { bodyOf, DemoError, demoRoute, oneAtATime } from "@/lib/demo-local";

// 페이지의 볼트에 손으로 하는 일들. {do, …} 를 받는다. 규칙은 여기서 보지 않고 컨트랙트가 거절하게 둔다.
export const dynamic = "force-dynamic";

const amount = (x: unknown): bigint => {
  if (typeof x !== "string" || !/^\d{1,7}(\.\d{1,6})?$/.test(x) || Number(x) > 1_000_000) throw new DemoError("amount", "BadAmount");
  return parseUnits(x, 6);
};
const whole = (x: unknown): number => {
  if (typeof x !== "number" || !Number.isInteger(x) || x < 0 || x > 10_000) throw new DemoError("number", "expected a whole number");
  return x;
};
const market = (x: unknown): number => {
  if (whole(x) > 4) throw new DemoError("number", "there are five markets");
  return x as number;
};
/// 견적에 적힌 당첨금, jUSD 의 가장 작은 단위. 잘못된 값을 0 으로 읽으면 최소 당첨금이 사라지므로 거절한다.
const units = (x: unknown): bigint => {
  if (typeof x !== "string" || !/^\d{1,30}$/.test(x)) throw new DemoError("amount", "BadAmount");
  return BigInt(x);
};
const legs = (x: unknown): number[] => (Array.isArray(x) ? x.map(market) : []);

const acts: Record<string, (d: Desk, b: Record<string, unknown>) => Promise<unknown>> = {
  quote: async (d, b) => quoteView(await quote(d, legs(b.legs), amount(b.stake))),
  buy: async (d, b) => ({ id: await buy(d, legs(b.legs), amount(b.stake), units(b.minPayout)) }),
  settle: (d, b) => settle(d, whole(b.id)),
  chance: (d, b) => setChance(d, market(b.market), whole(b.chance)),
  resolve: (d, b) => resolve(d, market(b.market), b.yes === true),
  deposit: (d, b) => deposit(d, amount(b.amount)),
  withdraw: (d, b) => withdraw(d, amount(b.amount)),
  restart: () => open(OPERATOR),
};

export const POST = (req: Request) => demoRoute(req, async () => {
  const b = await bodyOf(req);
  const act = typeof b.do === "string" && Object.hasOwn(acts, b.do) ? acts[b.do] : null;
  if (!act) throw new DemoError("act", "no such action");
  return oneAtATime("combo", async () => {
    const done = await act(await deskOf(OPERATOR), b);
    return b.do === "quote" || b.do === "buy" ? done : { ok: true };
  });
});
