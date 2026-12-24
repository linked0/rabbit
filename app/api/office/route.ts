import { auth, isListedOwner } from "@/auth";
import { addJayTurn, createTopic, generate, resumeTopic, setTopicModel, snapshot, stopTopic, translate } from "@/lib/office/engine";
import { DEFAULT_AGENTS, SAY_MAX, TITLE_MAX, isEffort, parseAgentLines } from "@/lib/office/spec";
import { pickOfficeModel } from "@/lib/office/local-model";

// Agent Office 의 API (2026-12-15 새로 — 명세는 lib/office/spec.ts). middleware PUBLIC_PATHS 에 있다: 읽기는 공개, 쓰기는 오너만.
// 백그라운드는 없다 (jay, 같은 날: "proceeding with the next button is enough") — 의견을 만드는 길은 Start 와 ▶ 둘뿐이다.
// 그 밖에 모델을 부르는 것은 번역 하나다: 한 언어로만 적힌 Jay 의 말과 제목을, 다른 언어로 처음 볼 때 한 번 (2026-12-24, 한영 전환).
//
//   GET  /api/office?topic=<id>&after=<seq>   주제 목록 + 그 주제(없으면 running, 그것도 없으면 최근)의 참가자·말(after 뒤만)
//                                             + 모델 + 오늘 쓴 돈. 모델을 부르지 않는다.
//   POST /api/office {action:"start", title, useDefault, agentLines, model, effort}   새 대화 — 다른 주제는 멈추고 첫 차례 한 명이 바로 연다.
//   POST /api/office {action:"start", topicId}                         멈춘 대화를 다시 (의견은 만들지 않는다 — 이어 가기는 ▶).
//   POST /api/office {action:"stop", topicId}                          대화를 멈춤.
//   POST /api/office {action:"model", topicId, model?, effort?}        이 주제의 모델 · effort 를 바꾼다 (다음 ▶ 부터). 목록(spec)에 있는 것만,
//                                                                      그리고 로컬 모델 jayi 는 이 서버에 있을 때만 (2026-12-18, Cloud Run 에는 없다).
//   POST /api/office {action:"next", topicId, after, resume?}          맨 끝의 ▶ — 다음 차례 한 명의 의견. resume 이면 멈춘 주제를 먼저 다시 시작한다
//                                                                      (J-Town 의 방에는 Start 가 없다. 다른 주제는 멈춘다).
//   POST /api/office {action:"translate", topicId, seq?, to}           그 말(seq 가 없으면 제목)을 to(ko|en) 로. 답은 { text, reason }.
//   POST /api/office {action:"say", topicId, text, after}              Jay 의 말 한 줄을 대화에. 모델을 부르지 않는다.
// POST 는 모두 오너만 (jay, 2026-12-15: 방문자는 지난 대화 보기만 — 토큰비 때문에. ALLOWED_EMAILS 가 비면 아무도 못 한다). 답은 그 주제의 GET 과 같은 스냅숏 + { result }.
export const dynamic = "force-dynamic";

const intOf = (v: unknown): number | null => {
  if (v == null || v === "") return null; // Number(null) 은 0 이다
  const n = Number(v);
  return Number.isInteger(n) && n >= -1 ? n : null;
};

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  try {
    return Response.json(await snapshot(intOf(q.get("topic")), intOf(q.get("after"))));
  } catch (e) {
    console.error("office: GET failed", e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}

export async function POST(req: Request) {
  const raw: unknown = await req.json().catch(() => null);
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const action = body.action;

  const session = await auth();
  if (!session?.user?.email) return Response.json({ error: "sign in as the owner" }, { status: 401 });
  if (!isListedOwner(session.user.email)) return Response.json({ error: "owner only" }, { status: 403 });

  // 모델은 목록에 있는 것만 — 화면이 보낸 아무 이름이나 부르지 않게. jayi 는 오픈 모델이 있는 서버(오너의 Mac)에서만.
  const picked = pickOfficeModel(body.model);
  if (!picked.ok) return Response.json({ error: picked.error }, { status: 400 });
  if (body.effort != null && !isEffort(body.effort)) return Response.json({ error: "unknown effort" }, { status: 400 });
  const model = picked.model;
  const effort = isEffort(body.effort) ? body.effort : null;

  try {
    let topicId = intOf(body.topicId);
    let result: Awaited<ReturnType<typeof generate>> | null = null;
    if (action === "start") {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (title) {
        if (title.length > TITLE_MAX) return Response.json({ error: `topic longer than ${TITLE_MAX} characters` }, { status: 400 });
        let agents = DEFAULT_AGENTS;
        if (body.useDefault === false) {
          const p = parseAgentLines(typeof body.agentLines === "string" ? body.agentLines : "");
          if ("error" in p) return Response.json({ error: p.error }, { status: 400 });
          agents = p.agents;
        }
        topicId = await createTopic(title, agents, model, effort);
        result = await generate(topicId, null, "start"); // 첫 차례 한 명이 바로 연다 — 그 뒤는 ▶ 로
      } else if (topicId != null) {
        if (!(await resumeTopic(topicId))) return Response.json({ error: "no such topic" }, { status: 404 });
      } else {
        return Response.json({ error: "write a topic, or pick one from the list" }, { status: 400 });
      }
    } else if (action === "stop") {
      if (topicId == null) return Response.json({ error: "topicId" }, { status: 400 });
      await stopTopic(topicId);
    } else if (action === "model") {
      if (topicId == null || (!model && !effort)) return Response.json({ error: "topicId, and model or effort" }, { status: 400 });
      if (!(await setTopicModel(topicId, model, effort))) return Response.json({ error: "no such topic" }, { status: 404 });
    } else if (action === "next") {
      if (topicId == null) return Response.json({ error: "topicId" }, { status: 400 });
      if (body.resume === true && !(await resumeTopic(topicId))) return Response.json({ error: "no such topic" }, { status: 404 });
      result = await generate(topicId, intOf(body.after) ?? -1, "next");
    } else if (action === "translate") {
      if (topicId == null || (body.to !== "ko" && body.to !== "en")) return Response.json({ error: "topicId, and to (ko or en)" }, { status: 400 });
      return Response.json(await translate(topicId, intOf(body.seq), body.to));
    } else if (action === "say") {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (topicId == null || !text) return Response.json({ error: "topicId and text" }, { status: 400 });
      if (text.length > SAY_MAX) return Response.json({ error: `longer than ${SAY_MAX} characters` }, { status: 400 });
      result = await addJayTurn(topicId, text);
    } else {
      return Response.json({ error: "unknown action" }, { status: 400 });
    }
    const snap = await snapshot(topicId, intOf(body.after));
    return Response.json({ ...snap, result });
  } catch (e) {
    console.error("office: POST failed", e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
