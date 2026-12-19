import { demoRoute } from "@/lib/demo-local";
import { hookState } from "@/lib/hook-run";

// Hook Trap (2026-12-19): 풀 네 개의 견적, 거래자의 잔고, 차단 목록. 읽기만 한다.
export const dynamic = "force-dynamic";
export const GET = (req: Request) => demoRoute(req, hookState);
