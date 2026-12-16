import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAddress, type Address } from "viem";
import { buildMandate, mandateTypedData, owner7702Status } from "@/lib/delegation";
import { readStore } from "@/lib/store-chain";
import { storeTerms } from "@/lib/store-pay";

export const dynamic = "force-dynamic";

// J2 / R-A — 서명 **직전** 준비. 2026-12-15 부터는 스토어 쇼핑 위임만 만든다(ST4).
//
// 위임 구조체를 브라우저가 아니라 여기서 만든다. 이유는 O1 과 똑같다: 서명 대상이
// 구조체 해시라, 정의가 두 벌이면 한 글자만 어긋나도 *틀린 메시지에 대한 유효한
// 서명*이 나오고 에러는 구조체를 언급하지 않는다. 브라우저는 받은 것에 서명만 한다.
//
// 이 라우트는 체인에 아무것도 보내지 않는다. 위임자는 7702 로 업그레이드된 소유자 주소 자신이라 배포할 계정이 없고,
// 상한은 소유자의 지갑이 직접 보내는 approve 가 정한다.

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { owner?: string; expiresAt?: string } | null;
  if (!body?.owner || !isAddress(body.owner)) {
    return NextResponse.json({ error: "owner must be an address" }, { status: 400 });
  }
  const expiresAt = new Date(body.expiresAt ?? "");
  if (Number.isNaN(expiresAt.getTime())) {
    return NextResponse.json({ error: "expiresAt is not a valid date" }, { status: 400 });
  }
  if (expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "expiresAt is already in the past" }, { status: 400 });
  }
  const owner = body.owner as Address;

  // 여기부터는 체인이다 — 던질 수 있다. 감싸지 않으면 Next 가 **본문 없는 500** 을 보내고, 브라우저에는 그것이
  // `Unexpected end of JSON input` 으로만 도착한다 (2026-08-28, jay 가 여기서 막혔다).
  try {
    const shop = await readStore();
    if (!shop.ok) return NextResponse.json({ error: `the Store can't be read: ${shop.reason}`, storeOff: shop.reason }, { status: 503 });

    const status = await owner7702Status(owner);
    if (!status.upgraded) {
      return NextResponse.json(
        { error: `${owner} is not a 7702 smart account yet: its code is ${status.code ?? "0x"}, expected ${status.expected}`, notUpgraded: true },
        { status: 409 },
      );
    }

    const delegation = await buildMandate(storeTerms(shop.store, owner, expiresAt));
    // `typedData` 는 브라우저가 그대로 `eth_signTypedData_v4` 에 넣는다. `shop` 은 어느 스토어에 허용할지 알려 준다.
    return NextResponse.json({
      shop: { chainId: shop.chainId, store: shop.store, token: shop.token },
      delegation,
      typedData: await mandateTypedData(delegation),
    });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    console.error("[mandate/prepare]", e);
    return NextResponse.json({ error: `mandate prepare failed: ${message}` }, { status: 500 });
  }
}
