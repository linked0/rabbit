import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { formatEther, isAddress } from "viem";
import { agentAddressOrNull, agentKeyIsPersistent } from "@/lib/agent-wallet";
import { delegationEnvOrNull, owner7702Status, publicClientFor } from "@/lib/delegation";
import { readStore } from "@/lib/store-chain";
import { toJusd } from "@/lib/store-pay";

export const dynamic = "force-dynamic";

// J2 — 콘솔 상단의 프리플라이트. 2026-12-15 (스토어 ST5)부터는 "에이전트가 스토어에서 살 수 있는가"를 본다:
// 소유자의 jUSD, 스토어에 준 허용량, 소유자의 7702 업그레이드, 에이전트의 가스. 넷 다 체인에서 읽는다.
//
// 하나의 "준비됨" 불빛으로 합치지 않는다. 합치면 무엇을 고쳐야 하는지 사라진다.

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // 에이전트 키가 없는 배포 사이트. 500(빈 바디)으로 흘리지 않고 "로컬 전용"이라고 답한다 (jay, 2026-09-04).
  const agent = agentAddressOrNull();
  if (!agent) return NextResponse.json({ localOnly: true });

  const asked = new URL(req.url).searchParams.get("owner");
  const owner = asked && isAddress(asked) ? asked : undefined;

  const shop = await readStore(owner);
  const env = await delegationEnvOrNull();
  const gas = env && (await publicClientFor(env.chainId).getBalance({ address: agent }).catch(() => null));
  const at = env?.environment as { DelegationManager: string; caveatEnforcers: Record<string, string> } | undefined;

  return NextResponse.json({
    shop: shop.ok ? { ok: true, chainId: shop.chainId, store: shop.store } : shop,
    // 키가 휘발성이면 이미 부여된 mandate 가 재시작과 함께 고아가 된다. 화면이 이걸 말해야 한다.
    agent: { address: agent, keyIsPersistent: agentKeyIsPersistent(), eth: typeof gas === "bigint" ? Number(formatEther(gas)) : null },
    // 한도를 실제로 지키는 컨트랙트들: 어느 스토어, 어느 함수, 언제까지.
    delegation: at
      ? { manager: at.DelegationManager, targets: at.caveatEnforcers.AllowedTargetsEnforcer, methods: at.caveatEnforcers.AllowedMethodsEnforcer, timestamp: at.caveatEnforcers.TimestampEnforcer }
      : null,
    owner: owner
      ? {
          address: owner,
          upgraded: env ? await owner7702Status(owner).then((s) => s.upgraded, () => null) : null,
          jusd: shop.ok && shop.buyer ? toJusd(shop.buyer.jusd) : null,
          allowance: shop.ok && shop.buyer ? toJusd(shop.buyer.allowance) : null,
        }
      : null,
  });
}
