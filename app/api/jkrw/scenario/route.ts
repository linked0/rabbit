import { bodyOf } from "@/lib/demo-local";
import { changeRoute } from "@/lib/jkrw-route";
import { runJkrw } from "@/lib/jkrw-run";

// POST /api/jkrw/scenario {id: "1" … "8"}
export const dynamic = "force-dynamic";

export const POST = (req: Request) => changeRoute(req, async () => runJkrw(String((await bodyOf(req)).id)));
