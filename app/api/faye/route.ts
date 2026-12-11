import { snapshot, start, tick } from "@/lib/faye/engine";
import { TOPICS } from "@/lib/faye/spec";

// Agent Office 의 API (jay, 2026-12-01). 공개 — middleware PUBLIC_PATHS 에 있다. 돈이 드는 길(POST)은 네 겹으로 막힌다:
// 주제를 고른 뒤 10분 창(2026-12-02), 묶음 사이 최소 간격(모두 합쳐 45초), DB 잠금(동시에 하나), 장부의 하루 상한(faye:day:<KST>).
//
//   GET  /api/faye?after=<id>    그 뒤의 턴(없으면 최근 30개) + 지금 주제 + 그 주제의 최신 회의록 + 10분 창 + 오늘 쓴 돈.
//                                모델을 부르지 않는다.
//   POST /api/faye {after}       "아직 보고 있어요" — 10분 창 안이고 간격이 지났으면 한 묶음을 만들고, 그 뒤 GET 과 같은 것을 돌려준다.
//   POST /api/faye {after,start} 새 시작 — start 번 주제(0 부터)로 바꾸고 10분 창을 연 뒤 위와 같이 한 묶음을 청한다.
//                                누구나 고를 수 있다 (jay, 2026-12-02). 회의는 하나뿐이라 모두의 주제가 바뀐다.
//                                진행 중인 그 주제를 다시 고르면 연장만. 새 시작은 모두 합쳐 30초에 한 번 — 아니면 429 {waitS}.
export const dynamic = "force-dynamic";

function afterOf(v: unknown): number | null {
  if (v == null || v === "") return null; // Number(null) 은 0 이다 — 그러면 "최근 30개" 대신 가장 오래된 30개가 온다
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function topicOf(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < TOPICS.length ? v : null;
}

export async function GET(req: Request) {
  const after = afterOf(new URL(req.url).searchParams.get("after"));
  try {
    return Response.json(await snapshot(after));
  } catch (e) {
    console.error("faye: GET failed", e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}

export async function POST(req: Request) {
  // 빈 몸통이나 객체가 아닌 JSON(null, 숫자 …)은 "아직 보고 있어요" 로 친다.
  const raw: unknown = await req.json().catch(() => null);
  const body = (raw && typeof raw === "object" ? raw : {}) as { after?: unknown; start?: unknown };
  const startIdx = topicOf(body.start);
  if (body.start !== undefined && startIdx == null) {
    return Response.json({ error: "bad topic" }, { status: 400 });
  }
  try {
    if (startIdx != null) {
      const s = await start(startIdx);
      if (!s.ok) {
        return Response.json({ error: "too-many-starts", waitS: s.waitS }, { status: 429, headers: { "retry-after": String(s.waitS) } });
      }
    }
    const result = await tick();
    const snap = await snapshot(afterOf(body.after));
    return Response.json({ ...snap, tick: result });
  } catch (e) {
    console.error("faye: POST failed", e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
