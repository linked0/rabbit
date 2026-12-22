import { readState } from "@/lib/jbacked-chain";
import { demoRoute } from "@/lib/demo-local";

// JBacked 데모의 상태: 손으로 만지는 창구와 마지막 시나리오의 창구, 그리고 증권사가 지금 거래할 수 있는지.
export const dynamic = "force-dynamic";

export const GET = (req: Request) => demoRoute(req, readState);
