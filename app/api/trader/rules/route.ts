import { NextRequest } from "next/server";
import { addRule } from "@/lib/trader-desk";
import { bodyOf, ownerOnly } from "@/lib/trader-route";

// POST /api/trader/rules {approvalId, marketSlug, threshold, sizeJusd, maxBuys}
export const dynamic = "force-dynamic";
export const POST = (req: NextRequest) => ownerOnly(async () => addRule(await bodyOf(req)));
