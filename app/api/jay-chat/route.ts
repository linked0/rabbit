import { buildChatSystemMessage } from "@/lib/jay-chat-prompt";
import {
  streamJayChat, acquire, burstLimited, estimateInputTokens, maxOutputTokens,
  anonSpentThisHour, noteAnonSpend, Overloaded, OverBudget, OpenModelUnavailable, ClaudeLimited, type ChatMessage, type Lease,
} from "@/lib/jay-chat";
import { admit, rollHour } from "@/lib/jay-chat-gate";
import { TICKET_COOKIE, verifyTicket, ticketsConfigured } from "@/lib/jay-chat-ticket";
import { worstCaseCost, pickChatModel, openModel } from "@/lib/ai-provider";
import { autoJayi, jayiInstead, type FallbackReason } from "@/lib/jayi-auto";
import { ASK_MAX, BODY_MAX, tailOf } from "@/lib/chat-limits";
import { auth } from "@/auth";
import { npcOf } from "@/app/live/town/npcs";
import { clientIp, foreignOrigin, ipPrefix } from "@/lib/client-ip";
import { isOwn, ownDevice } from "@/lib/own-device";
import { notifyChatStart, type ChatPlace } from "@/lib/visitor-notify";

// Public, keyless chat endpoint — no login required (see middleware.ts PUBLIC_PATHS).
// Jay Chat on the home page and the floating rabbit both call this and get the same answers: one system
// prompt (lib/jay-chat-prompt.ts) with his résumé, the Jayverse docs and everyday questions (2026-12-20).
// The client never supplies the system prompt. A `mode` field from a tab opened before that is ignored.
// Wonderland's characters ask here too (2026-12-26): `npc` names one of them, and the server adds who that is and what it knows
// (lib/npc-scene.ts). Everything else, the limits and the budget included, is the same.
export const dynamic = "force-dynamic";

// Each question adds 2 entries (question + answer), so N questions ⇒ 2N-1 messages. The old
// cap of 20 rejected the 11th question outright with a 400 — a hard wall dressed up as a
// validation error. Cost is bounded by HISTORY_TURNS below (only the tail is sent upstream),
// not by this, so this can be generous: 150 ⇒ ~75 questions.
const MAX_MESSAGES = 150;
// 질문 하나는 20,000자까지, 지난 글은 모두 합쳐 12,000자까지 (lib/chat-limits.ts 에 까닭이 있다). 답에는 길이 제한을 걸지 않고 잘라서 통과시킨다 (2026-08-12): 클라이언트가 지난 답을
// 다시 보내므로, 긴 답 하나가 나오면 그 다음 질문부터 전부 400 으로 거부되던 일이 있었다.

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (foreignOrigin(req)) {
    return Response.json({ error: "요청 출처가 올바르지 않습니다." }, { status: 403 });
  }
  if (burstLimited(ip)) {
    return Response.json({ error: "너무 빠릅니다 — 잠시 후 다시 시도해주세요." }, { status: 429 });
  }

  if (Number(req.headers.get("content-length")) > BODY_MAX) return Response.json({ error: "보낸 글이 너무 큽니다." }, { status: 413 });

  // 검증 실패는 원인별로 다른 메시지를 준다 — 예전엔 전부 "messages 배열이 필요합니다"로
  // 뭉뚱그려서, 길이 위반이 구조 오류로 위장해 디버깅을 막았다 (2026-08-12).
  let messages: ChatMessage[];
  let requestedModel: unknown;
  let npc: unknown;
  let from: unknown;
  try {
    const body = await req.json();
    messages = body?.messages;
    requestedModel = body?.model;
    npc = body?.npc;
    from = body?.from;
  } catch {
    messages = undefined as never;
  }
  // 모델 고르기 (2026-12-18). 모르는 값, 그리고 오픈 모델이 없는 서버(공개 사이트)로 온
  // `jayi` 는 여기서 거절한다 — 라디오 버튼이 없어도 손으로 보낼 수는 있기 때문이다.
  const choice = pickChatModel(requestedModel);
  if (!choice.ok) return Response.json({ error: choice.error }, { status: 400 });
  if (npc !== undefined && !npcOf(npc)) return Response.json({ error: "npc 이름이 올바르지 않습니다." }, { status: 400 });
  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json({ error: "messages 배열이 필요합니다." }, { status: 400 });
  }
  if (messages.length > MAX_MESSAGES) {
    return Response.json(
      { error: "대화가 너무 길어졌습니다 — 새로고침 후 새로 시작해주세요." },
      { status: 400 }
    );
  }
  for (const m of messages) {
    // system 역할은 거부 — outgoing 이 [페르소나 system, ...히스토리] 구조라, 클라이언트가
    // system 메시지를 끼워 넣으면 페르소나 지시를 덮어쓰는 프롬프트 주입 통로가 된다.
    if (typeof m?.content !== "string" || (m.role !== "user" && m.role !== "assistant")) {
      return Response.json({ error: "messages 형식이 올바르지 않습니다." }, { status: 400 });
    }
    if (m.role === "user" && m.content.length > ASK_MAX) {
      return Response.json(
        { error: `질문이 너무 깁니다 — 최대 ${ASK_MAX.toLocaleString("ko-KR")}자입니다.` },
        { status: 400 }
      );
    }
  }

  const [question, previous] = messages.filter((m) => m.role === "user").map((m) => m.content).reverse();

  // Only the tail goes upstream: the question whole, and the last few turns as far as they fit. A client may resend everything it has,
  // and without this the cost of a question grew with the talk (measured 2026-08-02: question 20 cost 8× question 1).
  const bounded = tailOf(messages);
  const system = buildChatSystemMessage(question ?? "", previous, npcOf(npc)?.key);
  const outgoing = [system, ...bounded];

  // ── 입장 판정 (T1 §1.9, §1.10) ────────────────────────────────────────
  // 신원: 쿠키(사람 단위) · IP 대역(돌려 쓰는 주소) · 로그인(jay). 셋이 각자 몫을 갖는다.
  const ticket = verifyTicket(req.headers.get("cookie")?.match(new RegExp(`${TICKET_COOKIE}=([^;]+)`))?.[1]);
  if (ticketsConfigured() && !ticket) {
    // 페이지를 거치지 않고 바로 부른 요청. 사람에게는 새로고침이면 풀린다.
    return Response.json({ error: "페이지를 새로고침한 뒤 다시 시도해주세요." }, { status: 403 });
  }
  // ── 로컬 오픈 모델은 자기 길로 (2026-12-18) ─────────────────────────────
  // 돈이 들지 않으므로 지출 게이트(admit)와 시간 예산(acquire)을 거치지 않는다 — 거치면
  // 모르는 모델을 가장 비싼 값으로 치는 priceOf 때문에 공짜 답이 Claude 몫을 먹는다.
  // 위의 메시지 검사와 분당 제한은 그대로 받았다. 실패하면 조용히 Claude 로 바꾸지 않고
  // 그렇다고 말한다 — 클라이언트가 "Claude 로 다시 묻기"를 보여 준다.
  if (choice.id === "jayi") {
    try {
      const stream = await streamJayChat(outgoing, undefined, { provider: choice.provider, signal: req.signal });
      return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Answered-By": "jayi" } });
    } catch (e) {
      const said = e instanceof OpenModelUnavailable ? e.message : "오픈 모델이 응답하지 않습니다.";
      return Response.json({ error: said, fallback: "claude" }, { status: 502 });
    }
  }

  const session = await auth();
  const owner = Boolean(session?.user);

  // 대화의 첫 질문이면 jay 에게 텔레그램으로 알린다 (lib/visitor-notify.ts). 답을 부르는 동안 함께 보내고, 응답을 돌려주기 전에 끝을 본다:
  // Cloud Run 은 응답이 끝나면 CPU 를 거둬 간다. 실패해도 던지지 않고 3초 안에 끝난다. 한도에 걸려 답하지 못하는 질문도 알린다.
  // jay 의 기기와 집, 사무실에서 물은 것은 로그인하지 않았어도 알리지 않는다 (lib/own-device.ts).
  const place: ChatPlace | null = npc === "jay" ? "town" : npc === undefined && from === "home" ? "home" : null;
  const told = place && !owner && messages.filter((m) => m.role === "user").length === 1
    ? isOwn(req, false).then((own) => own ? undefined : notifyChatStart({ place, who: ticket?.id ?? ipPrefix(ip), question: question ?? "" })) : Promise.resolve();

  // ── 자동: jayi 먼저, 안 되면 Claude (2026-12-19, lib/jayi-auto.ts) ────────────────────
  // 공개 사이트의 기본값(D4). jayi 가 첫 글자를 내면 jayi 의 답을 그대로 보내고, 못 하면 아래의 Claude 길로
  // 그대로 내려간다 — 그 길의 지출 게이트와 시간 예산을 모두 받는다. 어느 쪽이 썼는지는 헤더로 알린다.
  let fellBack: FallbackReason | null = null;
  const viewer = { signedIn: owner, email: session?.user?.email, cookieId: ticket?.id ?? null, ip };
  if (choice.id === "auto") {
    const tried = await autoJayi(outgoing, choice.provider, viewer, { signal: req.signal });
    if (tried.ok) {
      await told;
      return new Response(tried.stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Answered-By": "jayi" } });
    }
    if (req.signal.aborted) return new Response(null, { status: 499 }); // 방문자가 이미 나갔다: Claude 를 부르지 않는다
    fellBack = tried.reason;
  }
  const answeredBy: Record<string, string> = { "X-Answered-By": "claude", ...(fellBack ? { "X-Jayi-Fallback": fellBack } : {}) };

  // ── Claude 의 한도가 찼으면 jayi 가 대신 (jay, 2027-01-01: "소네트 한도가 찻을때, 크웬으로 자동 전환되도록") ────────────
  // 이 사이트의 상한(주 · 하루 · 한 사람 · 한 시간)이든 Anthropic 쪽의 한도든 같다. 막힌 주소(403)와 잠깐 몰린 때는 아니다. 이미 jayi 가 못 한 질문도
  // 다시 청하지 않는다. jayi 도 못 하면 null 이고, 그러면 전처럼 한도에 걸렸다고 말한다.
  const stand = async () => {
    const open = fellBack ? null : openModel();
    const tried = open && (await jayiInstead(outgoing, open, viewer, { signal: req.signal }));
    return tried?.ok ? new Response(tried.stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Answered-By": "jayi", "X-Claude-Fallback": "limit" } }) : null;
  };

  // 한 사람의 하루 몫은 모르는 방문자의 것이다. 로그인하지 않았어도 jay 의 기기이거나 로컬 사이트이면 세지 않는다: 로컬에는 jay 밖에 오지 않는데, 2027-01-01 에 그 몫에 걸려 Qwen 이 대신 답했다.
  // 주와 하루, 한 시간의 상한은 누구에게나 같다.
  const his = owner || !process.env.K_SERVICE || ownDevice(req), estInput = estimateInputTokens(outgoing);
  const gate = await admit(
    { ip, cookieId: ticket?.id ?? null, returning: Boolean(ticket?.returning), owner: his },
    estInput
  );
  if (!gate.ok) {
    const instead = gate.status === 429 ? await stand() : null;
    await told;
    return instead ?? Response.json({ error: gate.message }, { status: gate.status });
  }

  // 시간 상한(인메모리)은 그 안쪽 층이다 — 게이트를 통과한 뒤에 잡는다.
  const estCost = worstCaseCost(gate.model, estInput, gate.maxTokens);
  let hourLease: Lease;
  try {
    hourLease = acquire(estCost);
  } catch (e) {
    await told;
    await gate.settle(0); // 게이트에서 잡은 예약을 돌려준다 — 안 그러면 거절된 요청이 남의 몫을 먹는다
    if (e instanceof Overloaded) {
      return Response.json({ error: "지금 처리 중인 요청이 많습니다 — 잠시 후 다시 시도해주세요." }, { status: 429 });
    }
    if (e instanceof OverBudget) {
      return (await stand()) ?? Response.json({ error: "이번 시간의 채팅 한도에 도달했습니다 — 정각에 다시 열립니다." }, { status: 429 });
    }
    throw e;
  }

  // 한 번의 정산으로 네 층을 모두 닫는다.
  const anonymous = !his && !ticket?.returning;
  const lease: Lease = {
    async settle(actualCost?: number) {
      const cost = actualCost && actualCost > 0 ? actualCost : estCost;
      hourLease.settle(cost);
      if (anonymous) noteAnonSpend(cost);
      rollHour(anonSpentThisHour()); // 시간이 바뀌었으면 공격 모드를 다시 센다
      // **기다린다.** 날려 보내면 Cloud Run 이 CPU 를 거둬 갈 때 쓰기가 유실되고,
      // 예약액(최악 추정)이 장부에 그대로 남아 하루 상한이 몇 배 일찍 닫힌다.
      await gate.settle(cost);
    },
  };

  try {
    const [stream] = await Promise.all([streamJayChat(outgoing, lease, { model: gate.model, maxTokens: gate.maxTokens }), told]);
    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", ...answeredBy },
    });
  } catch (e) {
    await told;
    lease.settle(); // 업스트림이 이미 과금했을 수 있다 — 추정치로 물고 자리를 돌려준다
    const instead = e instanceof ClaudeLimited ? await stand() : null;
    if (instead) return instead;
    return Response.json({ error: String(e) }, { status: 502 });
  }
}
