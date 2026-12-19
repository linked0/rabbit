import { bridgeState } from "@/lib/bridge-chain";
import { demoRoute } from "@/lib/demo-local";

// GET /api/bridge/state — 두 체인, 메시지, 잔고. 체인이 꺼져 있거나 배포 전이면 그 사실이 답이다.
export const dynamic = "force-dynamic";
export const GET = (req: Request) => demoRoute(req, bridgeState);
