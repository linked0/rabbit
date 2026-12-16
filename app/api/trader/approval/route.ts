import { NextRequest } from "next/server";
import { isAddress, isHash, type Address } from "viem";
import { TraderError, readTrader, recordApproval } from "@/lib/trader-approval";
import { bodyOf, ownerOnly } from "@/lib/trader-route";

// Trading Agent 의 승인 (B4). 트랜잭션은 소유자의 지갑이 보내고, 이 라우트는 읽고 기록한다.
export const dynamic = "force-dynamic";

// GET /api/trader/approval?owner=0x… — 거래소, 에이전트 주소, 그리고 그 소유자의 잔고·허용량·남은 한도.
export const GET = (req: NextRequest) =>
  ownerOnly(() => {
    const owner = req.nextUrl.searchParams.get("owner");
    if (owner && !isAddress(owner, { strict: false })) throw new TraderError("owner is not an address", 400);
    return readTrader(owner ? (owner as Address) : undefined);
  });

// POST /api/trader/approval {txHash} — 방금 보낸 setAgent 를 기록한다. 한도 0 이면 해제다.
export const POST = (req: NextRequest) =>
  ownerOnly(async () => {
    const { txHash } = await bodyOf(req);
    if (typeof txHash !== "string" || !isHash(txHash)) throw new TraderError("txHash is required", 400);
    return recordApproval(txHash);
  });
