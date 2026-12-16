import { removeRule } from "@/lib/trader-desk";
import { ownerOnly } from "@/lib/trader-route";

// DELETE /api/trader/rules/:id — 저널은 남는다.
export const dynamic = "force-dynamic";
export const DELETE = (_req: Request, { params }: { params: { id: string } }) =>
  ownerOnly(async () => {
    await removeRule(params.id);
    return { ok: true };
  });
