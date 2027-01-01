import { auth } from "@/auth";
import { burstLimited } from "@/lib/jay-chat";
import { TICKET_COOKIE, ticketsConfigured, verifyTicket } from "@/lib/jay-chat-ticket";
import { clientIp, foreignOrigin, ipPrefix } from "@/lib/client-ip";
import { isOwn } from "@/lib/own-device";
import { notifyChatStart } from "@/lib/visitor-notify";

// 원더랜드의 Jay 에게는 답이 미리 적혀 있는 질문이 있다 (npcs.ts 의 `ready`, 첫 질문 "당신은 누구인가요?" 가 그렇다). 그 답은 브라우저에서 바로 나와
// /api/jay-chat 을 부르지 않으므로, 그렇게 시작한 대화는 여기로 알려 온다 (jay, 2026-12-30: "제이와 대화를 시작한 경우 텔레그램 메시지를 날려줘").
// 누가 두드려도 하는 일은 알림 하나뿐이고, 횟수는 notifyChatStart 가 묶는다. 막히는 문은 /api/jay-chat 과 같다: 같은 출처, 분당 횟수, 입장권.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = clientIp(req), nothing = () => new Response(null, { status: 204 });
  if (foreignOrigin(req)) return new Response(null, { status: 403 });
  if (burstLimited(ip)) return new Response(null, { status: 429 });
  const body = await req.json().catch(() => null), question = body?.question;
  if (typeof question !== "string" || !question.trim() || question.length > 2000) return new Response(null, { status: 400 });
  const ticket = verifyTicket(req.headers.get("cookie")?.match(new RegExp(`${TICKET_COOKIE}=([^;]+)`))?.[1]);
  if (ticketsConfigured() && !ticket) return new Response(null, { status: 403 });
  if (await isOwn(req, Boolean((await auth())?.user))) return nothing(); // jay 가 물은 것은 알리지 않는다
  await notifyChatStart({ place: "town", who: ticket?.id ?? ipPrefix(ip), question });
  return nothing();
}
