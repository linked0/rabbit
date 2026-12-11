import { NextResponse } from "next/server";
import { auth, isOwnerEmail } from "@/auth";
import { stopAndReturn } from "@/lib/agent-stop";

export const dynamic = "force-dynamic";

// POST /api/agent/stop — "Stop and return" (plan S5, spec 7.2). 2026-12-11. Owner-only, like every agent route.
// Stops the scheduler, cancels the agent's open orders, and sends its outcome tokens and unused jUSD back to the
// owner. The answer lists one entry per step: { step, ok, txHash?, detail }. The steps are in lib/agent-stop.ts.
// Revoking the mandate is not done here: the Mandate panel runs the existing revoke flow right after.

export async function POST() {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isOwnerEmail(session.user.email)) return NextResponse.json({ error: "owner only" }, { status: 403 });
  try {
    const r = await stopAndReturn();
    return NextResponse.json(r, { status: r.status });
  } catch (e) {
    console.error("[agent/stop]", e);
    return NextResponse.json({ error: `stop failed: ${String(e instanceof Error ? e.message : e)}` }, { status: 500 });
  }
}
