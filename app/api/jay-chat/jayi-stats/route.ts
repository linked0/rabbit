import { dailyCounts } from "@/lib/jayi-auto";
import { kstDay } from "@/lib/jay-chat-spend";

// 하루 횟수 — jayi 가 쓴 답과, Claude 로 넘어간 답의 까닭별 수 (2026-12-19, lib/jayi-auto.ts). 아침 리포트가 읽는다.
// 헬스 프로브와 같은 비밀(X-Health-Secret)로 막는다. 비밀이 없는 환경에서는 닫힌 채로 답한다.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.HEALTH_CHECK_SECRET;
  if (!secret) return Response.json({ error: "HEALTH_CHECK_SECRET not set" }, { status: 503 });
  if (req.headers.get("x-health-secret") !== secret) return Response.json({ error: "unauthorized" }, { status: 401 });
  const now = Date.now();
  const [today, yesterday] = await Promise.all([dailyCounts(kstDay(now)), dailyCounts(kstDay(now - 24 * 3600 * 1000))]);
  return Response.json({ today, yesterday });
}
