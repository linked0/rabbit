import { auth, isListedOwner } from "@/auth";
import { addLine, createTopic, generate, resetTopic, setTopicModel, snapshot, translate } from "@/lib/office/engine";
import { ALICE, ALICE_MAX, DEFAULT_AGENTS, JAY_KEY, SAY_MAX, TITLE_MAX, isEffort, isOfficeModel, parseAgentLines } from "@/lib/office/spec";

// 아고라의 API (2026-12-15 에 Agent Office 로 만들었고 2026-12-30 에 아고라가 되었다 — 명세는 lib/office/spec.ts). middleware PUBLIC_PATHS 에 있다: 읽기는 공개, 쓰기는
// 오너만. 백그라운드는 없다. 모델을 부르는 것은 "next"(누른 한 사람의 말)와, 한 언어로만 적힌 말이나 제목을 다른 언어로 처음 볼 때 한 번 하는 번역뿐이다.
//
//   GET  /api/office?topic=<id>&after=<seq>   주제 목록 + 그 주제(없으면 마지막으로 누가 말한 주제)의 참가자·말(after 뒤만) + 급 + 오늘 쓴 돈. 모델을 부르지 않는다.
//   POST /api/office {action:"start", title, useDefault, agentLines, model, effort}   새 주제. 아무도 말하지 않은 채로 만든다.
//   POST /api/office {action:"model", topicId, model?, effort?}        이 주제의 급 · effort 를 바꾼다 (다음 말부터). 목록(spec)에 있는 것만.
//   POST /api/office {action:"next", topicId, after, who}              who(에이전트의 key 나 "alice")가 한 마디 한다.
//   POST /api/office {action:"reset", topicId}                         대화를 비우고 새로 시작한다. 빈 대화에서 한 번 더 부르면 지난 대화로 되돌린다. 답에는 그 대화의 말이 모두 온다.
//   POST /api/office {action:"say", topicId, text, after, as?}         직접 적은 말 한 줄을 대화에: as 가 "alice" 면 앨리스의 말, 아니면 Jay 의 말. 모델을 부르지 않는다.
//   POST /api/office {action:"translate", topicId, seq?, to}           그 말(seq 가 없으면 제목)을 to(ko|en) 로. 답은 { text, reason }.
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

  // 급은 목록에 있는 것만 — 화면이 보낸 아무 이름이나 부르지 않게.
  if (body.model != null && !isOfficeModel(body.model)) return Response.json({ error: "unknown model" }, { status: 400 });
  if (body.effort != null && !isEffort(body.effort)) return Response.json({ error: "unknown effort" }, { status: 400 });
  const model = isOfficeModel(body.model) ? body.model : null;
  const effort = isEffort(body.effort) ? body.effort : null;

  try {
    let topicId = intOf(body.topicId);
    let result: Awaited<ReturnType<typeof generate>> | null = null;
    if (action === "start") {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) return Response.json({ error: "write a topic" }, { status: 400 });
      if (title.length > TITLE_MAX) return Response.json({ error: `topic longer than ${TITLE_MAX} characters` }, { status: 400 });
      let agents = DEFAULT_AGENTS;
      if (body.useDefault === false) {
        const p = parseAgentLines(typeof body.agentLines === "string" ? body.agentLines : "");
        if ("error" in p) return Response.json({ error: p.error }, { status: 400 });
        agents = p.agents;
      }
      topicId = await createTopic(title, agents, model, effort);
    } else if (action === "model") {
      if (topicId == null || (!model && !effort)) return Response.json({ error: "topicId, and model or effort" }, { status: 400 });
      if (!(await setTopicModel(topicId, model, effort))) return Response.json({ error: "no such topic" }, { status: 404 });
    } else if (action === "next") {
      if (topicId == null || typeof body.who !== "string") return Response.json({ error: "topicId and who" }, { status: 400 });
      result = await generate(topicId, intOf(body.after) ?? -1, body.who);
    } else if (action === "reset") {
      if (topicId == null) return Response.json({ error: "topicId" }, { status: 400 });
      result = await resetTopic(topicId);
      return Response.json({ ...(await snapshot(topicId, null)), result });
    } else if (action === "translate") {
      if (topicId == null || (body.to !== "ko" && body.to !== "en")) return Response.json({ error: "topicId, and to (ko or en)" }, { status: 400 });
      return Response.json(await translate(topicId, intOf(body.seq), body.to));
    } else if (action === "say") {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (topicId == null || !text) return Response.json({ error: "topicId and text" }, { status: 400 });
      const as = body.as === ALICE.key ? "alice" : JAY_KEY, max = as === "alice" ? ALICE_MAX : SAY_MAX;
      if (text.length > max) return Response.json({ error: `longer than ${max} characters` }, { status: 400 });
      result = await addLine(topicId, as, text);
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
