import { NextRequest } from "next/server";
import { isAddress, type Address } from "viem";
import { TraderError } from "@/lib/trader-approval";
import { readDesk, startDesk } from "@/lib/trader-desk";
import { bodyOf, ownerOnly } from "@/lib/trader-route";
import { stopTrader } from "@/lib/trader-scheduler";

// Trading Agent 의 실행 (B5). 규칙, 저널, 미체결 주문, 포지션을 한 번에 읽고, 시작하고 멈춘다.
export const dynamic = "force-dynamic";

const ownerOf = (v: unknown): Address => {
  if (typeof v !== "string" || !isAddress(v, { strict: false })) throw new TraderError("owner is not an address", 400);
  return v as Address;
};

// GET /api/trader/agent?owner=0x…&market=slug
export const GET = (req: NextRequest) =>
  ownerOnly(() => readDesk(ownerOf(req.nextUrl.searchParams.get("owner")), req.nextUrl.searchParams.get("market") || undefined));

// POST {action: "start", approvalId, intervalSec} | {action: "stop", owner}
// stop 은 타이머를 멈추고 그 소유자의 미체결 주문을 취소한다. 승인은 소유자의 지갑만 해제할 수 있다.
export const POST = (req: NextRequest) =>
  ownerOnly(async () => {
    const b = await bodyOf(req);
    if (b.action === "start") return startDesk(b);
    if (b.action === "stop") return stopTrader(ownerOf(b.owner));
    throw new TraderError('action must be "start" or "stop"', 400);
  });
