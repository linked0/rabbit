import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { agentAddress } from "@/lib/agent-wallet";
import { limitFault } from "@/lib/store-items";

export const dynamic = "force-dynamic";

// 쇼핑 규칙 하나 — 일시정지·재개·한도 바꾸기, 지우기 (jay, 2026-12-10, 스토어용으로 2026-12-15).
//
// 활성 mandate 의 규칙이 아니면 404 다. 취소된 mandate 의 규칙은 "없는 것"으로 다룬다 — 목록에 안 나오는 행을
// id 로만 고칠 수 있으면, 화면에 보이는 것과 서버가 하는 일이 갈라진다.

const err = (e: unknown) => String(e instanceof Error ? e.message : e);

/// 활성 mandate 에 속한 규칙. 없으면 null.
async function findRule(id: string) {
  const mandate = await prisma.mandate.findFirst({
    where: { agent: agentAddress(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!mandate) return null;
  return prisma.agentRule.findFirst({ where: { id, mandateId: mandate.id } });
}

// PATCH /api/agent/rules/:id — { status?: "ACTIVE" | "PAUSED", limit? }
//
// 한도를 바꾸면 armed 를 true 로 되돌린다. 새 한도로는 아직 한 번도 사지 않았기 때문이다.
// DONE 은 maxBuys 를 다 채운 규칙이라 고칠 수 없다 — 다시 사려면 새 규칙을 만든다.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { status?: unknown; limit?: unknown } | null;
  const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

  try {
    const rule = await findRule(params.id);
    if (!rule) return NextResponse.json({ error: "no such rule on the active mandate" }, { status: 404 });
    if (rule.status === "DONE") return bad("this rule is DONE (all its buys are used) — it can no longer be changed");

    const data: { status?: "ACTIVE" | "PAUSED"; threshold?: number; armed?: boolean } = {};
    if (body?.status !== undefined) {
      if (body.status !== "ACTIVE" && body.status !== "PAUSED") return bad('status must be "ACTIVE" or "PAUSED"');
      data.status = body.status;
    }
    if (body?.limit !== undefined) {
      const fault = limitFault(body.limit);
      if (fault) return bad(fault);
      data.threshold = body.limit as number;
      data.armed = true;
    }
    if (Object.keys(data).length === 0) return bad("nothing to change — send status and/or limit");

    const updated = await prisma.agentRule.update({ where: { id: rule.id }, data });
    return NextResponse.json(updated);
  } catch (e) {
    console.error("[agent/rules PATCH]", e);
    return NextResponse.json({ error: `rule update failed: ${err(e)}` }, { status: 500 });
  }
}

// DELETE /api/agent/rules/:id — 규칙을 지운다. 그 규칙이 남긴 저널 행은 남고 ruleId 만 null 이 된다
// (AgentTick.rule 의 onDelete: SetNull). 지운 규칙의 판단 기록이 사라지면 저널이 감사할 수 없게 된다.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const rule = await findRule(params.id);
    if (!rule) return NextResponse.json({ error: "no such rule on the active mandate" }, { status: 404 });
    await prisma.agentRule.delete({ where: { id: rule.id } });
    return NextResponse.json({ deleted: true });
  } catch (e) {
    console.error("[agent/rules DELETE]", e);
    return NextResponse.json({ error: `rule delete failed: ${err(e)}` }, { status: 500 });
  }
}
