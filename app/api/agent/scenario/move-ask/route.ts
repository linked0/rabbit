import { NextRequest, NextResponse } from "next/server";
import { auth, isOwnerEmail } from "@/auth";
import { MOVE_ASK_MAX_JUSD, isLoopbackUrl, moveAsk, verexMoveOps, type MoveSide } from "@/lib/agent-move-ask";

export const dynamic = "force-dynamic";

// POST /api/agent/scenario/move-ask — the scenario panel's "Move the YES ask" (plan S4, D11; spec 6.4). 2026-12-11.
// Body: { slug, outcome, side: "under" | "over", price }. Owner-only, and only against a Verex on this machine:
// it trades from a Verex demo wallet, which anyone can do against a local Verex, but never against a shared one.
// The method is in lib/agent-move-ask.ts.

const BASE = process.env.VEREX_API_URL ?? "http://127.0.0.1:4000";
const SLUG = /^[a-z0-9][a-z0-9-]{0,120}$/;

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isOwnerEmail(session.user.email)) return NextResponse.json({ error: "owner only" }, { status: 403 });
  if (!isLoopbackUrl(BASE)) {
    return NextResponse.json({ error: "this helper only runs against a local Verex" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as
    | { slug?: unknown; outcome?: unknown; side?: unknown; price?: unknown }
    | null;
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const outcome = typeof body?.outcome === "string" ? body.outcome : "";
  const side = body?.side;
  const price = Number(body?.price);
  if (!SLUG.test(slug)) return NextResponse.json({ error: "slug is not a market slug" }, { status: 400 });
  if (outcome !== "Yes" && outcome !== "No") {
    return NextResponse.json({ error: 'outcome must be "Yes" or "No"' }, { status: 400 });
  }
  if (side !== "under" && side !== "over") {
    return NextResponse.json({ error: 'side must be "under" or "over"' }, { status: 400 });
  }
  if (!(price >= 0.01 && price <= 0.99)) {
    return NextResponse.json({ error: "price must be from 0.01 to 0.99" }, { status: 400 });
  }

  try {
    const result = await moveAsk(verexMoveOps(BASE), {
      slug, outcome, side: side as MoveSide, price, maxJusd: MOVE_ASK_MAX_JUSD,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    console.error("[agent/scenario/move-ask]", e);
    return NextResponse.json({ error: `move-ask failed: ${message}` }, { status: 502 });
  }
}
