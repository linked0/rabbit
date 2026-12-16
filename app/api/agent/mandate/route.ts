import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { agentAddress, agentAddressOrNull, agentKeyIsPersistent } from "@/lib/agent-wallet";
import { isAddress, type Address } from "viem";
import {
  delegationEnvOrNull,
  disableDelegationCall,
  isDelegationDisabled,
  mandateFault,
  owner7702Status,
  parseStoredMandate,
} from "@/lib/delegation";
import { readStore } from "@/lib/store-chain";
import { budgetOf, storeTerms, toJusd } from "@/lib/store-pay";

export const dynamic = "force-dynamic";

/// 에러 메시지를 UI 로 안전하게 내보낸다. 번들/직렬화 과정에서 Prisma 에러의 프로토타입이
/// 뭉개져 `instanceof Error` 가 false 가 되면, 예전 코드의 String(e) 는 화면에
/// "[object Object]" 만 남겼다 (jay, 2026-09-08). instanceof 에 기대지 말고 .message /
/// .code 를 직접 파내, 진짜 원인(예: 연결 실패, 테이블 없음)이 그대로 보이게 한다.
function errText(e: unknown): string {
  if (e instanceof Error && e.message) return e.message.split("\n")[0];
  if (e && typeof e === "object") {
    const o = e as { message?: unknown; code?: unknown };
    if (typeof o.message === "string" && o.message) return o.message.split("\n")[0];
    if (typeof o.code === "string") return `code ${o.code}`;
    try {
      return JSON.stringify(e);
    } catch {
      /* fall through to String() */
    }
  }
  return String(e);
}

// J2 / R-A — mandate: grant · fund · stop.
//
// 서명은 브라우저에서 일어난다(소유자의 지갑이 EIP-712 Delegation 에 서명한다). 이 라우트는
// **기록**한다 — 체인이 진실이고 이 행은 거울이다. 서버가 소유자 대신 서명할 수 있었다면
// 데모의 주장 자체가 없어진다.
//
// 2026-12-15 (ST4): 새 mandate 는 "스토어에서 사기"만 허락한다. 상한은 소유자가 스토어에 준 jUSD 허용량이고 만료는
// 위임이 강제한다. 남은 예산은 세지 않고 **체인에서 읽는다**. `store` 가 null 인 행은 예전 방식(에이전트 지갑으로 인출)이다.
//
// 상한과 만료 **둘 다**를 받는 이유: 상한만으로는 "언제까지"가 없고, 계획서가
// money shot 이라 부르는 것은 만료 쪽이다 — 마감이 지나면 아무도 취소하지
// 않아도 체인이 계속 거절한다.

// GET /api/agent/mandate — 현재 상태 (+ 에이전트 주소).
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // 이 라우트는 **읽기** 경로다 — 패널을 처음 채운다. `agentAddress()` 는 키가 없으면
  // (키 없는 배포, 재시작 직후) 던지는데, 여기서 던지면 응답이 통째로 500 이 되고 패널은
  // 주소까지 잃어 "not loaded yet" 만 남는다 — 프리플라이트·참여자가 던지지 않는
  // `agentAddressOrNull()` 을 쓰는 바로 그 이유다 (jay, 2026-09-08). 읽기 경로도 통일한다:
  // 주소가 없으면 500 대신 그 사실을 그대로 내보내고, 왜 없는지는 아래 note 로 말한다.
  const agent = agentAddressOrNull();

  // DB 가 죽어도 라우트 전체를 500 으로 만들지 않는다 (jay, 2026-09-07). 예전에는 이
  // 호출이 던지면 응답이 통째로 사라져서, 패널은 에이전트 주소까지 잃고 "agent address
  // is not loaded yet" 만 남았다 — 참여자 표(다른 라우트)는 멀쩡한데. 주소·jUSD 는
  // env/verex 소관이므로 그대로 주고, 무엇이 빠졌는지는 mandateError 로 말한다.
  let mandate: Awaited<ReturnType<typeof prisma.mandate.findFirst>> = null;
  let mandateError: string | null = null;
  if (agent) {
    try {
      mandate = await prisma.mandate.findFirst({
        where: { agent, revokedAt: null },
        orderBy: { createdAt: "desc" },
      });
    } catch (e) {
      // 삼켜진 원인을 Cloud Run/터미널 로그에서도 볼 수 있게 남긴다.
      console.error("[/api/agent/mandate GET] mandate query failed:", e);
      mandateError = `mandate DB unavailable — ${errText(e)}`;
    }
  }

  const env = await delegationEnvOrNull();
  const shop = await readStore(mandate?.store ? (mandate.owner as Address) : undefined);
  // 포크를 초기화하고 스토어를 다시 배포하면 이 위임은 없어진 스토어를 가리킨다. 새 스토어의 허용량을 이 위임의
  // 예산인 것처럼 보여 주지 않는다.
  const purse = shop.ok && shop.buyer && shop.store.toLowerCase() === mandate?.store?.toLowerCase() ? shop.buyer : null;

  return NextResponse.json({
    /// 스토어의 주소와 체인, 또는 읽지 못한 이유. 패널이 지갑을 같은 체인에 맞추는 데 쓴다.
    shop: shop.ok ? { ok: true, chainId: shop.chainId, store: shop.store, token: shop.token } : shop,
    // 브라우저에 나가는 유일한 것. 개인키는 서버에 있고, 페이지는 이 사실을
    // "testnet-grade"로 표시해야 한다 — 숨기면 데모가 정직하지 않다.
    agentAddress: agent,
    agentKeyIsPersistent: agentKeyIsPersistent(),
    delegationDeployed: Boolean(env),
    // 키가 없으면 그 사실을 loadErr 자리로 보내, 패널이 "왜 비었는지"를 말하게 한다.
    mandateError:
      mandateError ??
      (agent
        ? null
        : "AGENT_PRIVATE_KEY is not set on the server — the console has no agent address to grant to."),
    mandate: mandate
      ? {
          id: mandate.id,
          owner: mandate.owner,
          capJusd: Number(mandate.capJusd),
          drawnJusd: Number(mandate.drawnJusd),
          store: mandate.store,
          /// 스토어 mandate 의 돈. 셋 다 지금 체인에서 읽은 값이고, 못 읽었으면 null 이다.
          /// allowance = 스토어가 더 가져갈 수 있는 금액, budget = 그중 소유자가 실제로 가진 만큼.
          allowanceJusd: purse && toJusd(purse.allowance),
          ownerJusd: purse && toJusd(purse.jusd),
          budgetJusd: purse && toJusd(budgetOf(purse)),
          expiresAt: mandate.expiresAt.toISOString(),
          // 만료와 소진은 **다른 상태**다. 하나로 뭉치면 화면에서 구별할 수 없다.
          expired: mandate.expiresAt.getTime() <= Date.now(),
          exhausted: mandate.store ? purse?.allowance === "0" : Number(mandate.drawnJusd) >= Number(mandate.capJusd),
          createdAt: mandate.createdAt.toISOString(),
          /// 위임이 온체인 강제를 받는가. false 면 이 mandate 는 DB 행일 뿐이고,
          /// 화면은 그렇게 말해야 한다 — "체인이 막는다"를 근거 없이 주장하면
          /// 이 데모가 증명하려는 바로 그 지점이 거짓이 된다.
          onChain: mandate.delegation !== null,
        }
      : null,
  });
}

// POST /api/agent/mandate — 브라우저가 서명한 위임을 기록.
//
// 상한은 받지 않는다. 지갑이 방금 보낸 approve 가 정했으므로 체인에서 읽어 적는다 — 지갑 화면에서 금액을 고쳤어도
// 이 행은 체인과 같은 말을 한다.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    owner?: string;
    expiresAt?: string;
    /// `/prepare` 가 만든 구조체 + 브라우저의 서명.
    delegation?: Record<string, unknown>;
  } | null;
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

  if (!body?.owner || !isAddress(body.owner) || !body.expiresAt || !body.delegation) {
    return bad("owner, expiresAt and delegation are required");
  }
  const owner = body.owner as Address;
  const expiresAt = new Date(body.expiresAt);
  if (Number.isNaN(expiresAt.getTime())) return bad("expiresAt is not a valid date");
  if (expiresAt.getTime() <= Date.now()) return bad("expiresAt is already in the past");

  try {
    const stored = parseStoredMandate({ ...body.delegation, delegatorKind: "7702" });
    if (stored?.kind !== "signed-delegation") return bad("delegation must be a signed Delegation (delegate, delegator, signature)");

    const shop = await readStore(owner);
    if (!shop.ok || !shop.buyer) return bad(`the Store can't be read: ${shop.ok ? "no owner" : shop.reason}`, 503);

    // 온체인 강제가 없는데 있는 것처럼 저장하지 않는다: 이 스토어의 buy 만·이 만료까지·소유자의 서명인지 확인하고,
    // 소유자의 계정이 정말 7702 로 업그레이드돼 있는지 체인에 묻는다.
    const fault = await mandateFault(stored.delegation, storeTerms(shop.store, owner, expiresAt));
    if (fault) return bad(fault);
    const status = await owner7702Status(owner);
    if (!status.upgraded) return bad(`${owner} is not a 7702 smart account (code ${status.code ?? "0x"}) — the chain would refuse every purchase`, 409);
    if (shop.buyer.allowance === "0") return bad("the Store has no jUSD allowance from this owner — approve it first");

    // 새 mandate 를 부여하면 이전 것은 닫는다. 두 개가 동시에 살아 있으면
    // "남은 예산"이 어느 쪽 것인지 말할 수 없고, 저널의 숫자가 의미를 잃는다.
    const [, mandate] = await prisma.$transaction([
      prisma.mandate.updateMany({
        where: { agent: agentAddress(), revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.mandate.create({
        data: {
          owner,
          agent: agentAddress(),
          store: shop.store,
          capJusd: toJusd(shop.buyer.allowance),
          expiresAt,
          delegation: { ...stored.delegation, delegatorKind: "7702" } as never,
        },
      }),
    ]);
    return NextResponse.json({ id: mandate.id }, { status: 201 });
  } catch (e) {
    console.error("[/api/agent/mandate POST]", e);
    return bad(`could not record the mandate: ${errText(e)}`, 500);
  }
}

// DELETE /api/agent/mandate — 중지.
//
// 취소는 만료와 **다른 사건**이다. 사람이 껐다는 사실이 저널에 남아야, 만료
// 실행(R-H)에서 "아무도 취소하지 않았는데 체인이 거절했다"는 주장이 성립한다.
//
// 두 단계다. 뒤의 둘은 소유자만 할 수 있어서 서버가 대신 보낼 수 없고, 브라우저의 지갑이 보낸다.
//   1. `DELETE` — DB 행을 닫는다. 에이전트는 닫힌 mandate 를 쓰지 않으므로 지금 멈춘다.
//   2. `DELETE ?left=<mandateId>` — 그 mandate 에서 체인에 아직 남은 일을 답한다. 아무것도 바꾸지 않는다.
//        disable   — 위임 끄기(`DelegationManager.disableDelegation`)에 보낼 트랜잭션. 이미 꺼졌거나 만료됐으면 null.
//        allowance — 0 으로 되돌릴 jUSD 허용량. 이미 0 이면 null.
//      지갑이 보낸 뒤에도 이것을 다시 불러, 정말 끝났는지 체인에 묻는다.
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const active = () =>
    prisma.mandate.findFirst({ where: { agent: agentAddress(), revokedAt: null }, orderBy: { createdAt: "desc" } });

  const id = req.nextUrl.searchParams.get("left");
  if (id) {
    const row = await prisma.mandate.findUnique({ where: { id } });
    if (!row || row.agent !== agentAddress()) return NextResponse.json({ error: "no such mandate" }, { status: 404 });
    try {
      const owner = row.owner as Address;
      const stored = parseStoredMandate(row.delegation);
      let disable: Awaited<ReturnType<typeof disableDelegationCall>> = null;
      let note: string | null = null;
      if (stored && row.expiresAt.getTime() > Date.now()) {
        disable = await disableDelegationCall(stored, owner);
        if (!disable) note = "The delegator is a Hybrid smart account, which the wallet can't call directly, so the delegation stays valid on chain until it expires.";
        else if (await isDelegationDisabled(disable.to, disable.delegationHash)) disable = null;
      }
      // 허용량은 주소 둘(소유자, 스토어) 사이에 하나뿐이다. 그새 새로 위임했으면 그 예산이므로 건드리지 않는다.
      const shop = row.store && !(await active()) ? await readStore(owner) : null;
      if (shop && !shop.ok && shop.reason === "unreachable") throw new Error("the Store did not answer"); // 모르는 것을 "끝났다"고 하지 않는다
      const ours = shop?.ok && shop.store.toLowerCase() === row.store?.toLowerCase() && shop.buyer?.allowance !== "0";
      return NextResponse.json({ id, owner, disable, allowance: ours ? { token: shop.token, store: shop.store } : null, note });
    } catch (e) {
      return NextResponse.json({ error: `could not read the chain: ${errText(e)}` }, { status: 503 });
    }
  }

  const row = await active();
  if (!row) return NextResponse.json({ error: "no active mandate" }, { status: 404 });
  await prisma.mandate.updateMany({ where: { agent: agentAddress(), revokedAt: null }, data: { revokedAt: new Date() } });
  return NextResponse.json({ id: row.id, owner: row.owner });
}
