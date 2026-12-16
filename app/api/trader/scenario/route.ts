import { NextRequest } from "next/server";
import { isAddress, type Address } from "viem";
import { TraderError } from "@/lib/trader-approval";
import { bodyOf, ownerOnly } from "@/lib/trader-route";
import { tryScenario } from "@/lib/trader-try";

// POST /api/trader/scenario {try, owner, marketSlug} — 시나리오 패널의 "그래도 해 보기" 버튼들 (B6).
// 가격을 움직이는 버튼은 여기가 아니라 /api/agent/scenario/move-ask 를 쓴다.
export const dynamic = "force-dynamic";
export const POST = (req: NextRequest) =>
  ownerOnly(async () => {
    const b = await bodyOf(req);
    if (typeof b.owner !== "string" || !isAddress(b.owner, { strict: false })) throw new TraderError("owner is not an address", 400);
    if (typeof b.marketSlug !== "string" || !/^[a-z0-9][a-z0-9-]{0,120}$/.test(b.marketSlug)) throw new TraderError("that is not a market", 400);
    return tryScenario(b.try, b.owner as Address, b.marketSlug);
  });
