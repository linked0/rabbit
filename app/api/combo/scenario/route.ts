import { runScenario } from "@/lib/combo-run";
import { bodyOf, demoRoute, oneAtATime } from "@/lib/demo-local";

// Combo Vault 시나리오 하나를 새 볼트에서 돌린다.
export const dynamic = "force-dynamic";

export const POST = (req: Request) => demoRoute(req, async () => {
  const { id } = await bodyOf(req);
  return oneAtATime("combo", () => runScenario(id));
});
