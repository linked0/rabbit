import { bodyOf, demoRoute, oneAtATime } from "@/lib/demo-local";
import { runHookScenario } from "@/lib/hook-run";

// Hook Trap (2026-12-19): 시나리오 하나를 로컬 포크에서 돌린다. 본문은 { id }.
export const dynamic = "force-dynamic";
export const POST = (req: Request) => demoRoute(req, async () => {
  const { id } = await bodyOf(req);
  return oneAtATime("hooks", () => runHookScenario(id));
});
