import { zeroAddress } from "viem";
import { deskOf, open, PAGE_ISSUER } from "@/lib/jbacked-chain";
import { overReport, reportTrue } from "@/lib/jcustody";
import { bodyOf, DemoError, demoRoute, oneAtATime } from "@/lib/demo-local";

// JCustody 의 단추 (2026-12-23). 손으로 하는 창구의 피드에만 쓴다. JBacked 의 일과 겹치지 않게 같은 줄에 선다.
//   over: 가진 것보다 5주 많게 알린다 (보고가 거짓이면 토큰도 틀린다는 한계를 보여 준다)
//   true: 가진 주식 수를 그대로 다시 알린다
//   restart: 장부를 잃었을 때, JBacked 의 새 창구를 연다
export const dynamic = "force-dynamic";

const FIVE = 5n * 10n ** 18n;

export const POST = (req: Request) => demoRoute(req, async () => {
  const b = await bodyOf(req);
  if (b.do !== "over" && b.do !== "true" && b.do !== "restart") throw new DemoError("act", "no such action");
  return oneAtATime("jbacked", async () => {
    if (b.do === "restart") return open(PAGE_ISSUER).then(() => ({ ok: true }));
    const d = await deskOf(PAGE_ISSUER);
    if (d.desk === zeroAddress) throw new DemoError("act", "NoDesk");
    await (b.do === "over" ? overReport(d.feed, FIVE) : reportTrue(d.feed));
    return { ok: true };
  });
});
