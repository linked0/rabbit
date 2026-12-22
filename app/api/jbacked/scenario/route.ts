import { runScenario } from "@/lib/jbacked-run";
import { bodyOf, demoRoute, oneAtATime } from "@/lib/demo-local";

// JBacked 시나리오 하나를 새 창구에서 돌린다.
export const dynamic = "force-dynamic";

export const POST = (req: Request) => demoRoute(req, async () => {
  const { id } = await bodyOf(req);
  return oneAtATime("jbacked", () => runScenario(id));
});
