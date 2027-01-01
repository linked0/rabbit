import { auth } from "@/auth";
import { clientIp, foreignOrigin, ipPrefix } from "@/lib/client-ip";
import { burstLimited } from "@/lib/jay-chat";
import { TICKET_COOKIE, ticketsConfigured, verifyTicket } from "@/lib/jay-chat-ticket";
import { isOwn } from "@/lib/own-device";
import { notifyVisit } from "@/lib/visitor-notify";

// 원더랜드가 열렸다고 화면이 알려 오는 곳 (app/live/town/came.ts). 밖에서 온 사람이면 jay 에게 텔레그램으로 알린다 (lib/visitor-notify.ts notifyVisit).
// jay 의 기기와 집, 사무실은 뺀다 (lib/own-device.ts). 막히는 문은 /api/jay-chat/started 와 같다: 같은 출처, 분당 횟수, 입장권.
//
//   POST { lang, again }  → 언제나 204. 알렸는지는 말하지 않는다.
export const dynamic = "force-dynamic";

const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|python|axios|node/i; // 검색 로봇과 점검 프로그램은 사람이 아니다

export async function POST(req: Request) {
  const ip = clientIp(req), nothing = () => new Response(null, { status: 204 });
  if (foreignOrigin(req)) return new Response(null, { status: 403 });
  if (burstLimited(ip)) return new Response(null, { status: 429 });
  const ticket = verifyTicket(req.headers.get("cookie")?.match(new RegExp(`${TICKET_COOKIE}=([^;]+)`))?.[1]);
  if (ticketsConfigured() && !ticket) return new Response(null, { status: 403 });
  const ua = req.headers.get("user-agent") ?? "", body = (await req.json().catch(() => null)) as { lang?: unknown; again?: unknown } | null;
  if (!ua || ROBOT.test(ua) || await isOwn(req, Boolean((await auth())?.user))) return nothing();
  await notifyVisit({ who: ticket?.id ?? ipPrefix(ip), ua, lang: body?.lang === "en" ? "en" : "ko", again: body?.again === true }); // Cloud Run 은 응답이 끝나면 CPU 를 거둬 가므로 기다린다
  return nothing();
}
