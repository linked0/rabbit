import { demoRoute } from "@/lib/demo-local";
import { WEEKENDS } from "@/lib/weekend-data";
import { RULES, replay } from "@/lib/weekend-rules";

export const dynamic = "force-dynamic";

/// 지어낸 주말 넷과, 주말마다 규칙 다섯 개의 결과.
export const GET = (req: Request) =>
  demoRoute(req, async () => ({ weekends: WEEKENDS.map((w) => ({ ...w, results: RULES.map((r) => replay(r.id, w)) })) }));
