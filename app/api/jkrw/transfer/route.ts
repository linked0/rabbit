import { bodyOf } from "@/lib/demo-local";
import { authorizationOf, hexOf } from "@/lib/jkrw-input";
import { transfer } from "@/lib/jkrw-flow";
import { changeRoute } from "@/lib/jkrw-route";

// POST /api/jkrw/transfer {authorization, signature} — 전송 API (N5). 판정과 그 판정을 정한 규칙, 보냈다면 트랜잭션을 돌려준다.
export const dynamic = "force-dynamic";

export const POST = (req: Request) =>
  changeRoute(req, async () => {
    const b = await bodyOf(req);
    const { id, verdict, rule, status, reason, txHash } = await transfer(authorizationOf(b.authorization), hexOf(b.signature));
    return { id, verdict, rule, status, reason, txHash };
  });
