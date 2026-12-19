import { parseUnits } from "viem";
import { bridge, fund, send } from "@/lib/bridge-chain";
import { bodyOf, DemoError, demoRoute, oneAtATime } from "@/lib/demo-local";

// POST /api/bridge/send {jusd, minWeth} — A 에서 보낸다. 중계는 하지 않는다. 한 번에 1,000 jUSD 까지다: 더 크면 풀의 가격이 많이 밀린다.
export const dynamic = "force-dynamic";
export const POST = (req: Request) =>
  demoRoute(req, async () => {
    const b = await bodyOf(req);
    const amount = units(b.jusd, 6);
    const min = units(b.minWeth, 18);
    if (amount === null || amount === 0n || amount > 1_000_000_000n) throw new DemoError("amount", "send between 0 and 1,000 jUSD");
    if (min === null) throw new DemoError("minimum", "the minimum WETH isn't a number");
    return oneAtATime("bridge", async () => {
      const d = await bridge();
      await fund(d, amount);
      return { id: await send(d, amount, min) };
    });
  });

const units = (x: unknown, decimals: number) => (typeof x === "string" && /^\d{1,9}(\.\d+)?$/.test(x) ? parseUnits(x, decimals) : null);
