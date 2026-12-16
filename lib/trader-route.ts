import { NextResponse } from "next/server";
import { auth, isOwnerEmail } from "@/auth";
import { TraderError } from "./trader-approval";

/// /api/trader/* 의 공통 틀: 소유자만 쓰고, TraderError 는 그 상태 코드로, 나머지는 이유를 숨긴 500 으로 답한다.
export async function ownerOnly(work: () => Promise<unknown>): Promise<NextResponse> {
  if (!isOwnerEmail((await auth())?.user?.email)) return NextResponse.json({ error: "unauthorized — sign in as the owner at /login" }, { status: 401 });
  try {
    return NextResponse.json(await work());
  } catch (e) {
    if (e instanceof TraderError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[trader]", e instanceof Error ? e.name : e);
    return NextResponse.json({ error: "the server couldn't do this" }, { status: 500 });
  }
}

export const bodyOf = async (req: Request) => ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
