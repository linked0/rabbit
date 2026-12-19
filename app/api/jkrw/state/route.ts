import { dueWork } from "@/lib/jkrw-flow";
import { changing, readRoute } from "@/lib/jkrw-route";
import { readState } from "@/lib/jkrw-state";

// GET /api/jkrw/state — 테스트 페이지와 준비금 공시 페이지가 읽는다.
export const dynamic = "force-dynamic";

export const GET = (req: Request) =>
  readRoute(req, async () => {
    const state = await readState();
    void changing(dueWork).catch(() => {}); // 결과는 다음에 읽을 때 보이고, 실패하면 그때 다시 한다
    return state;
  });
