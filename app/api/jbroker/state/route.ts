import { brokerState } from "@/lib/jbroker";
import { demoRoute } from "@/lib/demo-local";

// JBroker 의 상태 (2026-12-23): 지금 거래하는지, 기다리는 주문, 체결된 주문. 서버의 메모리만 읽는다.
export const dynamic = "force-dynamic";

export const GET = (req: Request) => demoRoute(req, async () => brokerState());
