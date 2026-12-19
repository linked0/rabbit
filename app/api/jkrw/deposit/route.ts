import { bodyOf } from "@/lib/demo-local";
import { addressOf } from "@/lib/jkrw-input";
import { wonOf } from "@/lib/jkrw-chain";
import { deposit } from "@/lib/jkrw-flow";
import { changeRoute } from "@/lib/jkrw-route";

// POST /api/jkrw/deposit {wallet, amount} — 가짜 원화를 신탁 계좌에 넣는다. 발행은 운영자의 승인을 기다린다.
export const dynamic = "force-dynamic";

export const POST = (req: Request) =>
  changeRoute(req, async () => {
    const b = await bodyOf(req);
    return { ref: await deposit(addressOf(b.wallet), wonOf(b.amount)) };
  });
