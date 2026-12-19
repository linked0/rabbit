import { bridge } from "@/lib/bridge-chain";
import { runBridgeScenario } from "@/lib/bridge-run";
import { bodyOf, demoRoute, oneAtATime } from "@/lib/demo-local";

// POST /api/bridge/scenario {id} — 시나리오 하나를 돌리고 본 것을 답한다.
export const dynamic = "force-dynamic";
export const POST = (req: Request) =>
  demoRoute(req, async () => {
    const { id } = await bodyOf(req);
    return oneAtATime("bridge", async () => runBridgeScenario(await bridge(), id));
  });
