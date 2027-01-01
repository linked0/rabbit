import { clientIp, foreignOrigin, ipPrefix } from "@/lib/client-ip";
import { TICKET_COOKIE, ticketsConfigured, verifyTicket } from "@/lib/jay-chat-ticket";
import { newsOf, questionsFor, refill } from "@/lib/town-questions";

// 카페의 네 사람과 순례자들의 물음판 뒤 두 칸에 오는 새 질문 (jay, 2026-12-31 · 2027-01-01, lib/town-questions.ts). 로그인 없이 누구나 부른다: 이 사이트의 페이지에서 온 요청이고 채팅 입장권이 있어야 한다.
//
//   POST { npc, n }  → 첫 줄에 { questions: [{ ko, en }] }. 그 뒤로는 다음에 올 사람의 질문을 짓는 동안 연결만 열려 있다가 끝난다.
//
// 모델에 쓰는 돈은 town-questions.ts 의 DAY_CAP 이 막는다. 아래의 횟수 제한은 한 사람이 아직 아무도 못 본 질문을 다 꺼내 가지 못하게 하는 것이다.
export const dynamic = "force-dynamic";

const MOST = 2, PER_IP_HOUR = 60;
const byIp = new Map<string, number[]>();

export async function POST(req: Request) {
  if (foreignOrigin(req)) return Response.json({ error: "wrong origin" }, { status: 403 });
  if (ticketsConfigured() && !verifyTicket(req.headers.get("cookie")?.match(new RegExp(`${TICKET_COOKIE}=([^;]+)`))?.[1])) return Response.json({ error: "reload the page" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { npc?: unknown; n?: unknown } | null, npc = newsOf(body?.npc), n = Number(body?.n ?? MOST);
  if (!npc || !Number.isInteger(n) || n < 1 || n > MOST) return Response.json({ error: `npc: one of the café's guests or a pilgrim, and n: 1 to ${MOST}` }, { status: 400 });

  const now = Date.now(), ip = ipPrefix(clientIp(req)), recent = (byIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_IP_HOUR) return Response.json({ error: "too_often" }, { status: 429 });
  recent.push(now); byIp.set(ip, recent);

  try {
    const questions = await questionsFor(npc, n), line = new TextEncoder().encode(`${JSON.stringify({ questions })}\n`);
    return new Response(new ReadableStream({
      async start(c) {
        c.enqueue(line);
        await refill(npc).catch((e) => console.error("town-questions: refill failed", e instanceof Error ? e.message.slice(0, 200) : e));
        try { c.close(); } catch { /* 방문자가 먼저 나갔다 */ }
      },
    }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("town-questions: failed", e instanceof Error ? e.message.slice(0, 200) : e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
