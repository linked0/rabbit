import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { startScheduler, stopScheduler, schedulerState } from "@/lib/agent-scheduler";
import type { TickSettings } from "@/lib/agent-tick";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { stopInProgress } from "@/lib/agent-stop";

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

  const body = (await req.json().catch(() => null)) as
    | ({ action?: "start" | "stop"; intervalSec?: number } & Partial<TickSettings>)
    | null;

  if (body?.action === "stop") {
    stopScheduler();
    return NextResponse.json(schedulerState());
  }
  if (body?.action === "start") {
    if (stopInProgress()) return NextResponse.json({ error: "a stop is running — try again when it ends" }, { status: 409 });
    if (body.strategy === "threshold") {
      // 기준값 전략은 시장을 규칙마다 들고 있다 — marketSlug 대신 "돌릴 규칙이 있는가"를 본다(2026-12-10, spec 4.5).
      // 시작부터 막는 이유: 규칙 없이 켜면 타이머가 15초마다 같은 에러만 남긴다.
      const mandate = await prisma.mandate.findFirst({
        where: { agent: agentAddress(), revokedAt: null },
        orderBy: { createdAt: "desc" },
      });
      if (!mandate) return NextResponse.json({ error: "no active mandate — grant one first" }, { status: 400 });
      const active = await prisma.agentRule.count({ where: { mandateId: mandate.id, status: "ACTIVE" } });
      if (!active) return NextResponse.json({ error: "no active rule — add one first" }, { status: 400 });
    } else if (!body.marketSlug) {
      return NextResponse.json({ error: "marketSlug is required" }, { status: 400 });
    }
    const { action: _a, intervalSec, ...settings } = body;
    startScheduler(settings as TickSettings, intervalSec ?? 60);
    return NextResponse.json(schedulerState());
  }
  return NextResponse.json({ error: 'action must be "start" or "stop"' }, { status: 400 });
}
