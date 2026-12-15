import { auth, isOwnerEmail } from "@/auth";
import { createTopic, generate, resumeTopic, snapshot, stopTopic, tickDue } from "@/lib/office/engine";
import { DEFAULT_AGENTS, TITLE_MAX, parseAgentLines } from "@/lib/office/spec";

// Agent Office 의 API (2026-12-15 새로 — 명세는 lib/office/spec.ts). middleware PUBLIC_PATHS 에 있다: 읽기는 공개, 쓰기는 여기서 막는다.
//
//   GET  /api/office?topic=<id>&after=<seq>   주제 목록 + 그 주제(없으면 running, 그것도 없으면 최근)의 참가자·의견(after 뒤만)
//                                             + 다음 라운드까지 남은 시간 + 오늘 쓴 돈. 그 전에 10분 라운드가 밀렸으면 한 바퀴를
//                                             만든다(tickDue) — 로컬에는 스케줄러가 없어서 열린 페이지의 폴링이 깨운다. 누가 두드려도
//                                             running 주제 하나에 10분에 한 번, DB 잠금과 하루 상한을 지난다.
//   POST /api/office {action:"start", title, useDefault, agentLines}   새 주제 (오너). 다른 주제는 멈추고 첫 바퀴를 바로 만든다.
//   POST /api/office {action:"start", topicId}                         멈춘 주제를 다시 (오너).
//   POST /api/office {action:"stop", topicId?}                         멈춤 (오너).
//   POST /api/office {action:"next", topicId, after}                   맨 끝의 "다음" — 다음 차례 한 명의 의견 (오너).
//   POST /api/office {action:"tick"} + X-Health-Secret                 Cloud Scheduler 의 10분 깨움 (deploy.sh). 오너 세션이어도 된다.
// POST 의 답은 그 주제의 GET 과 같은 스냅숏 + { result }.
export const dynamic = "force-dynamic";

const intOf = (v: unknown): number | null => {
  if (v == null || v === "") return null; // Number(null) 은 0 이다
  const n = Number(v);
  return Number.isInteger(n) && n >= -1 ? n : null;
};

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  try {
    await tickDue().catch((e) => console.error("office: tick on GET failed", e));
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

  const secret = process.env.HEALTH_CHECK_SECRET;
  const bySecret = !!secret && req.headers.get("x-health-secret") === secret;
  if (!bySecret) {
    const session = await auth();
    if (!session?.user?.email) return Response.json({ error: "sign in as the owner" }, { status: 401 });
    if (!isOwnerEmail(session.user.email)) return Response.json({ error: "owner only" }, { status: 403 });
  }

  try {
    if (action === "tick") {
      const result = await tickDue();
      return Response.json({ result }, { status: result.reason === "error" ? 502 : 200 });
    }
    if (bySecret) return Response.json({ error: "the secret only runs tick" }, { status: 403 });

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
        topicId = await createTopic(title, agents);
      } else if (topicId != null) {
        if (!(await resumeTopic(topicId))) return Response.json({ error: "no such topic" }, { status: 404 });
      } else {
        return Response.json({ error: "write a topic, or pick one from the list" }, { status: 400 });
      }
      result = await generate(topicId, "round"); // 아직 10분이 안 된 주제를 다시 켠 것이면 "not-due" — 다음 깨움에 돈다
    } else if (action === "stop") {
      await stopTopic(topicId);
    } else if (action === "next") {
      if (topicId == null) return Response.json({ error: "topicId" }, { status: 400 });
      result = await generate(topicId, "next", intOf(body.after) ?? -1);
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
