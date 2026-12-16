import { traderMarkets } from "@/lib/trader-desk";
import { ownerOnly } from "@/lib/trader-route";

// GET /api/trader/markets — 지금 거래할 수 있고 YES 가 있는 마켓.
export const dynamic = "force-dynamic";
export const GET = () => ownerOnly(traderMarkets);
