import { DemoError, bodyOf, demoRoute } from "@/lib/demo-local";
import { runWeekendScenario } from "@/lib/weekend-scenarios";

export const dynamic = "force-dynamic";

export const POST = (req: Request) =>
  demoRoute(req, async () => {
    const result = runWeekendScenario(String((await bodyOf(req)).id));
    if (!result) throw new DemoError("unknown", "no such scenario");
    return result;
  });
