import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAddress, type Address } from "viem";
import {
  ensureOwnerDeployed,
  buildMandate,
  mandateTypedData,
  loadEnv,
  owner7702Status,
  defaultDelegatorKind,
  type DelegatorKind,
} from "@/lib/delegation";
import { verex } from "@/lib/verex-client";

export const dynamic = "force-dynamic";

// J2 / R-A — 서명 **직전** 준비.
//
// 위임 구조체를 브라우저가 아니라 여기서 만든다. 이유는 O1 과 똑같다: 서명 대상이
// 구조체 해시라, 정의가 두 벌이면 한 글자만 어긋나도 *틀린 메시지에 대한 유효한
// 서명*이 나오고 에러는 구조체를 언급하지 않는다. 브라우저는 받은 것에 서명만 한다.
//
// 부수적으로 여기서 위임자를 준비하고 자금을 넣어 둔다. 서명 이후에 하면 "위임은
// 유효한데 뽑을 게 없다"는 상태가 되고, 그건 저널에서 만료·소진과 구별되지 않는다.
// 위임자 준비는 종류마다 다르다 (2026-12-02, P4):
//   • "hybrid"(31337): 소유자의 Hybrid 스마트 계정을 배포한다.
//   • "7702": 소유자 주소 자신이 위임자다. 배포할 것이 없고, 대신 그 주소가 정말
//     `EIP7702StatelessDeleGator` 로 업그레이드돼 있는지 확인한다.

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    owner?: string;
    capJusd?: number;
    expiresAt?: string;
    /// 없으면 체인으로 정한다(31337 → hybrid, 그 외 → 7702).
    delegatorKind?: DelegatorKind;
  } | null;

  if (!body?.owner || !isAddress(body.owner)) {
    return NextResponse.json({ error: "owner must be an address" }, { status: 400 });
  }
  if (!(typeof body.capJusd === "number" && body.capJusd > 0)) {
    return NextResponse.json({ error: "capJusd must be > 0" }, { status: 400 });
  }
  const expiresAt = new Date(body.expiresAt ?? "");
  if (Number.isNaN(expiresAt.getTime())) {
    return NextResponse.json({ error: "expiresAt is not a valid date" }, { status: 400 });
  }
  if (expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "expiresAt is already in the past" }, { status: 400 });
  }

  let env: Awaited<ReturnType<typeof loadEnv>>;
  try {
    env = await loadEnv();
  } catch (e) {
    return NextResponse.json({ error: String(e instanceof Error ? e.message : e) }, { status: 503 });
  }

  const config = await verex.config().catch(() => null);
  if (!config?.jusd) {
    return NextResponse.json({ error: "verex is unreachable or unseeded — no jUSD address" }, { status: 503 });
  }
  // 체인이 다르면 상한은 다른 체인의 토큰을 지키고 거래는 여기서 일어난다.
  // 그 조합에서는 "체인이 막는다"가 거짓이므로 아예 시작하지 않는다.
  if (config.chainId !== env.chainId) {
    return NextResponse.json(
      { error: `chain mismatch: verex is on ${config.chainId}, delegation framework on ${env.chainId}` },
      { status: 409 },
    );
  }

  const owner = body.owner as Address;
  if (body.delegatorKind !== undefined && body.delegatorKind !== "7702" && body.delegatorKind !== "hybrid") {
    return NextResponse.json({ error: 'delegatorKind must be "7702" or "hybrid"' }, { status: 400 });
  }
  const delegatorKind: DelegatorKind = body.delegatorKind ?? defaultDelegatorKind(env.chainId);

  // 여기부터는 체인과 네트워크다 — 배포·faucet·구조체 생성 전부 던질 수 있다.
  // 감싸지 않으면 Next 가 **본문 없는 500** 을 보내고, 브라우저에는 그것이
  // `Unexpected end of JSON input` 으로만 도착한다 (2026-08-28, jay 가 여기서
  // 막혔다). verex 의 `/faucet` 과 같은 처방: 진단을 프레임워크가 대신
  // 요약하게 두지 말고, 실패한 이유를 그대로 실어 보낸다.
  try {
    let account: { address: Address; deployed: boolean; txHash: `0x${string}` | null };
    if (delegatorKind === "7702") {
      const status = await owner7702Status(owner);
      if (!status.upgraded) {
        return NextResponse.json(
          {
            error:
              `${owner} is not a 7702 smart account yet: its code is ${status.code ?? "0x"}, ` +
              `expected ${status.expected} (MetaMask's EIP7702StatelessDeleGator). ` +
              `Upgrade it in your wallet first (Jayverse Wallet: "Upgrade to smart account").`,
          },
          { status: 409 },
        );
      }
      account = { address: owner, deployed: true, txHash: null };
    } else {
      account = await ensureOwnerDeployed(owner);
    }

    // V-B 의 주소 지정 faucet 을 그대로 쓴다 — Phase 1 에서 만든 조각이 여기 맞물린다.
    // 금액은 verex 쪽 고정값이다. 상한과 맞추지 않는 이유: 상한은 **뽑을 수 있는**
    // 한도이고 잔고는 **있는** 돈이라 서로 다른 것이며, 둘이 어긋나는 상태
    // ("한도는 남았는데 잔고가 없음")가 실제로 존재한다는 걸 화면이 보여줘야 한다.
    const funded = await verex.faucet(account.address).catch(() => null);

    const delegation = await buildMandate({
      delegator: account.address,
      capJusd: body.capJusd,
      expiresAtSec: Math.floor(expiresAt.getTime() / 1000),
      jusd: config.jusd,
    });

    return NextResponse.json({
      delegatorKind,
      // "7702" 면 소유자 주소 자신(업그레이드된 EOA), "hybrid" 면 새 주소의 스마트 계정.
      smartAccount: {
        address: account.address,
        justDeployed: !account.deployed,
        deployTxHash: account.txHash,
        jusd: funded?.jusd ?? null,
      },
      delegation,
      // 브라우저는 이걸 그대로 `eth_signTypedData_v4` 에 넣는다.
      typedData: await mandateTypedData(delegation),
    });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    console.error("[mandate/prepare]", e);
    return NextResponse.json({ error: `mandate prepare failed: ${message}` }, { status: 500 });
  }
}
