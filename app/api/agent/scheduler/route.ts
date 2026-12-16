import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { startScheduler, stopScheduler, schedulerState } from "@/lib/agent-scheduler";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { CARROT } from "@/lib/store-items";

export const dynamic = "force-dynamic";

// J2 / R-F — 스케줄러 제어. 시작·정지는 소유자만; 상태는 폴링용 GET.

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(schedulerState());
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { action?: "start" | "stop"; intervalSec?: number } | null;

  if (body?.action === "stop") {
    stopScheduler();
    return NextResponse.json(schedulerState());
  }
  if (body?.action === "start") {
    // 시작부터 막는 이유: 돌릴 규칙 없이 켜면 타이머가 같은 에러만 남긴다.
    const mandate = await prisma.mandate.findFirst({
      where: { agent: agentAddress(), revokedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!mandate) return NextResponse.json({ error: "no active mandate — grant one first" }, { status: 400 });
    const active = await prisma.agentRule.count({ where: { mandateId: mandate.id, status: "ACTIVE", itemId: CARROT.id } });
    if (!active) return NextResponse.json({ error: "no active rule — add one first" }, { status: 400 });
    startScheduler(body.intervalSec ?? 15);
    return NextResponse.json(schedulerState());
  }
  return NextResponse.json({ error: 'action must be "start" or "stop"' }, { status: 400 });
}
