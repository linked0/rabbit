import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { CARROT, limitFault } from "@/lib/store-items";

export const dynamic = "force-dynamic";

// 쇼핑 규칙 — 목록과 만들기. 2026-12-10 의 기준값 규칙을 2026-12-15 (스토어 ST5)에 스토어용으로 바꿨다:
// "이 물건이 이 값 이하가 되면 이만큼 산다, 최대 몇 번까지". 고치기·지우기는 rules/[id].
//
// 규칙은 **활성 mandate** 에 속한다(D6). 그래서 목록도 활성 mandate 의 규칙만 돌려준다 — mandate 를 취소하거나 바꾸면
// 그 규칙들은 DB 에 남지만 여기에도, 틱에도 다시 나오지 않는다.
//
// 껍데기는 tick 라우트와 같다: 관측·조회는 던질 수 있고, 감싸지 않으면 Next 가 본문 없는 500 을 보내 브라우저에는
// `Unexpected end of JSON input` 으로만 도착한다.

const err = (e: unknown) => String(e instanceof Error ? e.message : e);

/// agent-rule-tick.ts 와 같은 조회 — 에이전트 주소로 위임된, 취소되지 않은 가장 최근 mandate.
function activeMandate() {
  return prisma.mandate.findFirst({
    where: { agent: agentAddress(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
}

// GET /api/agent/rules — 활성 mandate 의 쇼핑 규칙, 오래된 것부터. mandate 가 없으면 빈 목록이지 에러가 아니다:
// 패널은 그 상태를 "먼저 mandate 를 주세요"로 보여 줘야 한다.
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const mandate = await activeMandate();
    if (!mandate) return NextResponse.json({ mandateId: null, rules: [] });
    const rules = await prisma.agentRule.findMany({
      where: { mandateId: mandate.id, itemId: CARROT.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ mandateId: mandate.id, rules });
  } catch (e) {
    console.error("[agent/rules GET]", e);
    return NextResponse.json({ error: `rules failed: ${err(e)}` }, { status: 500 });
  }
}

// POST /api/agent/rules — { itemId, limit, quantity, maxBuys } 로 규칙 하나를 만든다.
//
// 상한보다 비싼 규칙도 막지 않는다. 실제로 내는 값은 그때의 가격이라 한도보다 쌀 수 있고, 예산은 살 때 체인이 지킨다.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { itemId, limit, quantity = 1, maxBuys = 1 } = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const count = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 100;
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

  try {
    const mandate = await activeMandate();
    if (!mandate) return bad("no active mandate — grant one first");
    if (!mandate.store) return bad("this mandate is from before the Store — stop it and grant a new one");

    if (itemId !== CARROT.id) return bad(`the Store has no item ${itemId}`);
    const fault = limitFault(limit);
    if (fault) return bad(fault);
    if (!count(quantity)) return bad("quantity must be a whole number from 1 to 100");
    if (!count(maxBuys)) return bad("maxBuys must be a whole number from 1 to 100");

    const rule = await prisma.agentRule.create({
      data: {
        mandateId: mandate.id, itemId, quantity, maxBuys, threshold: limit as number,
        // 예전 열 셋은 비울 수 없다. sizeJusd 는 한 번에 나갈 수 있는 가장 큰 금액으로 채운다.
        marketSlug: `store:${itemId}`, outcome: CARROT.en, sizeJusd: (limit as number) * quantity,
      },
    });
    return NextResponse.json(rule, { status: 201 });
  } catch (e) {
    console.error("[agent/rules POST]", e);
    return NextResponse.json({ error: `rule create failed: ${err(e)}` }, { status: 500 });
  }
}
