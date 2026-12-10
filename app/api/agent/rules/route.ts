import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { verex } from "@/lib/verex-client";

export const dynamic = "force-dynamic";

// 기준값 전략의 규칙 — 목록과 만들기 (jay, 2026-12-10). 설계: alice/docs/tasks/plan-rabbit-trading-agent-verex-7702.md
// S1, spec 3.2. 고치기·지우기는 rules/[id].
//
// 규칙은 **활성 mandate** 에 속한다(D6). 그래서 목록도 활성 mandate 의 규칙만 돌려준다 — mandate 를 취소하거나 바꾸면
// 그 규칙들은 DB 에 남지만 여기에도, 틱에도 다시 나오지 않는다.
//
// 껍데기는 tick 라우트와 같다: 관측·조회는 던질 수 있고, 감싸지 않으면 Next 가 본문 없는 500 을 보내 브라우저에는
// `Unexpected end of JSON input` 으로만 도착한다.

const err = (e: unknown) => String(e instanceof Error ? e.message : e);

/// agent-tick.ts 와 같은 조회 — 에이전트 주소로 위임된, 취소되지 않은 가장 최근 mandate.
function activeMandate() {
  return prisma.mandate.findFirst({
    where: { agent: agentAddress(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
}

// GET /api/agent/rules — 활성 mandate 의 규칙, 오래된 것부터. mandate 가 없으면 빈 목록이지 에러가 아니다:
// 패널은 그 상태를 "먼저 mandate 를 주세요"로 보여 줘야 한다.
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const mandate = await activeMandate();
    if (!mandate) return NextResponse.json({ mandateId: null, rules: [] });
    const rules = await prisma.agentRule.findMany({
      where: { mandateId: mandate.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ mandateId: mandate.id, rules });
  } catch (e) {
    console.error("[agent/rules GET]", e);
    return NextResponse.json({ error: `rules failed: ${err(e)}` }, { status: 500 });
  }
}

// POST /api/agent/rules — 규칙 하나를 만든다. 검사 순서는 spec 3.2 그대로다: mandate → 숫자 → 마켓.
// 마켓을 마지막에 보는 이유는 그것만 verex 를 부르기 때문이다 — 싼 검사로 먼저 거른다.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    marketSlug?: unknown;
    outcome?: unknown;
    direction?: unknown;
    threshold?: unknown;
    sizeJusd?: unknown;
    maxBuys?: unknown;
  } | null;
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

  try {
    // 1. 활성 mandate. 규칙은 예산을 나눠 쓰는 것이라 예산 없이는 만들 수 없다.
    const mandate = await activeMandate();
    if (!mandate) return bad("no active mandate — grant one first");

    // 2. 숫자. 문자열 "0.5" 를 조용히 숫자로 바꾸지 않는다 — 패널은 숫자를 보낸다.
    const { threshold, sizeJusd } = body ?? {};
    if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0.01 || threshold > 0.99) {
      return bad("threshold must be a number from 0.01 to 0.99");
    }
    const cap = Number(mandate.capJusd);
    if (typeof sizeJusd !== "number" || !Number.isFinite(sizeJusd) || sizeJusd <= 0) {
      return bad("sizeJusd must be a number greater than 0");
    }
    if (sizeJusd > cap) return bad(`sizeJusd ${sizeJusd} is over the mandate's cap of ${cap} jUSD`);
    const maxBuys = body?.maxBuys ?? 1;
    if (typeof maxBuys !== "number" || !Number.isInteger(maxBuys) || maxBuys < 1 || maxBuys > 100) {
      return bad("maxBuys must be a whole number from 1 to 100");
    }
    const direction = body?.direction ?? "BELOW";
    if (direction !== "BELOW" && direction !== "ABOVE") return bad('direction must be "BELOW" or "ABOVE"');

    // 3. 마켓. verex 가 답하고, 열려 있고, 그 이름의 outcome 이 있어야 한다.
    const { marketSlug, outcome } = body ?? {};
    if (typeof marketSlug !== "string" || !marketSlug) return bad("marketSlug is required");
    if (typeof outcome !== "string" || !outcome) return bad("outcome is required");
    let market: Awaited<ReturnType<typeof verex.market>>;
    try {
      market = await verex.market(marketSlug);
    } catch (e) {
      return bad(`verex did not return market ${marketSlug}: ${err(e)}`);
    }
    if (market.status !== "OPEN") return bad(`market ${marketSlug} is ${market.status}, not OPEN`);
    if (!market.outcomes.some((o) => o.label === outcome)) {
      return bad(`market ${marketSlug} has no outcome "${outcome}" (it has ${market.outcomes.map((o) => o.label).join(", ")})`);
    }

    const rule = await prisma.agentRule.create({
      data: { mandateId: mandate.id, marketSlug, outcome, direction, threshold, sizeJusd, maxBuys },
    });
    return NextResponse.json(rule, { status: 201 });
  } catch (e) {
    console.error("[agent/rules POST]", e);
    return NextResponse.json({ error: `rule create failed: ${err(e)}` }, { status: 500 });
  }
}
