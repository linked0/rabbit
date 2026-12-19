import { bodyOf } from "@/lib/demo-local";
import { addressOf } from "@/lib/jkrw-input";
import { wonOf } from "@/lib/jkrw-chain";
import { signTransfer } from "@/lib/jkrw-flow";
import { changeRoute } from "@/lib/jkrw-route";

// POST /api/jkrw/sign {from, to, amount} — 데모 사용자의 지갑이 EIP-3009 전송에 서명한다. 아무것도 보내지 않는다.
export const dynamic = "force-dynamic";

export const POST = (req: Request) =>
  changeRoute(req, async () => {
    const b = await bodyOf(req);
    const { authorization: a, signature } = await signTransfer(addressOf(b.from), addressOf(b.to), wonOf(b.amount));
    return { authorization: { ...a, value: String(a.value), validAfter: String(a.validAfter), validBefore: String(a.validBefore) }, signature };
  });
