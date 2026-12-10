import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { agentAddress, agentAddressOrNull, agentKeyIsPersistent } from "@/lib/agent-wallet";
import { verex } from "@/lib/verex-client";
import type { Address } from "viem";
import {
  delegationEnvOrNull,
  deriveDelegatorKind,
  disableDelegationCall,
  isDelegationDisabled,
  parseStoredMandate,
  recoverMandateSigner,
  storedDelegator,
} from "@/lib/delegation";

export const dynamic = "force-dynamic";

/// secp256k1n/2 — OpenZeppelin ECDSA 가 받는 s 의 상한(이보다 크면 ECDSAInvalidSignatureS).
const SECP256K1_HALF_N = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n;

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

// J2 / R-A — mandate: grant · fund · revoke.
//
// 서명은 브라우저에서 일어난다(지갑이 EIP-712 Delegation 에 서명하거나, MetaMask 가
// ERC-7715 로 권한을 발급한다). 이 라우트는 **기록**한다 — 체인이 진실이고 이 행은
// 거울이다. 서버가 소유자 대신 서명할 수 있었다면 데모의 주장 자체가 없어진다.
// 지갑별로 어느 경로를 타는지는 `lib/delegation.ts` 상단에 있다.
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
  // ERC-7715 권한은 **어느 토큰**에 대한 상한인지 지갑에 알려줘야 한다. 그 주소의
  // 출처는 언제나 verex 다 — 여기서 굳이 한 번 더 정의하면 두 정의가 갈라진다.
  const cfg = await verex.config().catch(() => null);

  return NextResponse.json({
    jusd: cfg?.jusd ?? null,
    chainId: cfg?.chainId ?? env?.chainId ?? null,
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
          remainingJusd: Number(mandate.capJusd) - Number(mandate.drawnJusd),
          expiresAt: mandate.expiresAt.toISOString(),
          // 만료와 소진은 **다른 상태**다. 하나로 뭉치면 화면에서 구별할 수 없다.
          expired: mandate.expiresAt.getTime() <= Date.now(),
          exhausted: Number(mandate.drawnJusd) >= Number(mandate.capJusd),
          createdAt: mandate.createdAt.toISOString(),
          /// 위임이 온체인 강제를 받는가. false 면 이 mandate 는 DB 행일 뿐이고,
          /// 화면은 그렇게 말해야 한다 — "체인이 막는다"를 근거 없이 주장하면
          /// 이 데모가 증명하려는 바로 그 지점이 거짓이 된다.
          onChain: mandate.delegation !== null,
          delegator: storedDelegator(mandate.delegation),
        }
      : null,
  });
}

// POST /api/agent/mandate — 브라우저가 서명한 위임을 기록.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    owner?: string;
    capJusd?: number;
    expiresAt?: string;
    /// 두 가지 중 하나가 온다:
    ///   • `/prepare` 가 만든 구조체 + 브라우저 서명 (+ 브라우저의 `delegatorKind`, 참고용)
    ///   • MetaMask 가 ERC-7715 로 발급한 `{ kind, context, delegationManager, delegatorKind }`
    /// 저장되는 `delegatorKind` 는 아래에서 서버가 정한 값이다.
    /// 없으면 mandate 는 DB 행일 뿐이고 GET 의 `onChain` 이 false 가 된다.
    delegation?: Record<string, unknown>;
  } | null;

  if (!body?.owner || typeof body.capJusd !== "number" || !body.expiresAt) {
    return NextResponse.json({ error: "owner, capJusd and expiresAt are required" }, { status: 400 });
  }
  if (!(body.capJusd > 0)) {
    return NextResponse.json({ error: "capJusd must be > 0" }, { status: 400 });
  }
  const expiresAt = new Date(body.expiresAt);
  if (Number.isNaN(expiresAt.getTime())) {
    return NextResponse.json({ error: "expiresAt is not a valid date" }, { status: 400 });
  }
  if (expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "expiresAt is already in the past" }, { status: 400 });
  }
  // 온체인 강제가 없는데 있는 것처럼 저장하지 않는다. 두 모양 각각에 대해
  // "이게 정말 체인에서 강제되는가"를 만족하는 최소 조건을 확인한다.
  if (body.delegation) {
    const d = body.delegation;
    const isErc7715 = typeof d.context === "string" && typeof d.delegationManager === "string";
    if (!isErc7715 && !d.signature) {
      return NextResponse.json({ error: "delegation has no signature" }, { status: 400 });
    }
    // 위임자 종류는 **서버가 정한다** (wave 1F, 2026-12-02). 브라우저가 보낸 `delegatorKind`
    // 는 무시하고 덮어쓴다: 위임자가 소유자 자신이면 7702 이고 `getCode(owner)` 가 그것을
    // 뒷받침해야 하며, 다른 주소면 소유자의 Hybrid 계정이어야 한다. 예전에는 클라이언트가
    // "hybrid" 라고만 하면(또는 아무 말도 안 하면) 7702 위임이 검사 없이 hybrid 로 저장됐고,
    // 취소 때 온체인 끄기도 제안되지 않았다.
    //
    // 7702 위임자는 소유자 EOA 자신이라 서버가 확인할 수 있는 것이 많다. 여기서 막지
    // 않으면 각각이 첫 인출의 revert 로만 드러나고, 그때는 이미 "부여됨"이 저장된 뒤다.
    const stored = parseStoredMandate(d);
    // 두 모양 어디에도 맞지 않으면 거절한다 (wave 3F, 2026-12-02). 예전에는 `{signature:"0x…"}`
    // 처럼 delegate/delegator(또는 context) 가 문자열이 아닌 본문이 위의 서명 유무 검사만 지나
    // 201 로 저장됐다 — 서명자·위임받는 이·위임자 검사를 하나도 거치지 않았고, GET 은
    // `onChain: true` 라고 말했지만 에이전트 틱은 그 행을 DB 전용으로 읽었다.
    if (!stored) {
      return NextResponse.json(
        {
          error:
            "delegation is neither a signed Delegation (delegate, delegator, signature) nor an ERC-7715 grant " +
            "(context, delegationManager)",
        },
        { status: 400 },
      );
    }
    if (stored.kind === "erc7715") d.delegatorKind = "7702";
    if (stored.kind === "signed-delegation") {
      const owner = body.owner as Address;
      const { delegation } = stored;
      if (delegation.delegate.toLowerCase() !== agentAddress().toLowerCase()) {
        return NextResponse.json({ error: `delegation is for ${delegation.delegate}, not this agent` }, { status: 400 });
      }
      try {
        const derived = await deriveDelegatorKind(owner, delegation.delegator);
        // 누가 서명했는가 — **두 종류 모두** 소유자 EOA 여야 한다 (wave 2F, 2026-12-02).
        // DelegationManager 는 위임자의 `isValidSignature(hash, sig)` 를 부르는데,
        // EIP7702StatelessDeleGator 는 서명자가 자기 주소(= 소유자 U)인지, HybridDeleGator 는
        // ([owner,[],[],[]] 로 만든 계정이라 65바이트 ECDSA 만 받으므로) 서명자가 그 계정의
        // owner 인지를 같은 EIP-712 다이제스트에서 본다. 그러니 서명자 복원이 소유자가 아니면
        // 체인도 거절하고, 첫 인출이 `InvalidSignature` 로 되돌아간다. 예전에는 Hybrid 쪽이
        // 이 검사를 건너뛰어, 남의 키로 서명된 위임이 "부여됨"(201)으로 저장됐다.
        //
        // 복원 자체가 던지면(곡선 밖의 r 등. 길이·v·s 의 모양은 아래에서 먼저 거른다) 서명이 틀린 것이다 — 503 이 아니라
        // 400 이다. `loadEnv` 는 바로 위 `deriveDelegatorKind` 가 이미 성공시켜 캐시돼 있으므로,
        // 여기서 나는 에러가 RPC 장애일 수는 없다.
        //
        // 복원 **전에** 서명의 모양을 체인과 같은 기준으로 본다 (wave 3F, 2026-12-02). viem 의
        // 복원은 체인이 거절하는 두 형태도 받아 준다 — v 가 0/1 인 것, 그리고 s 를 n−s 로 바꾼
        // high-s 서명. 두 DeleGator 의 OpenZeppelin ECDSA.recover 는 정확히 65바이트, v ∈ {27,28},
        // s ≤ secp256k1n/2 만 받고 나머지는 revert 한다(ECDSAInvalidSignature /
        // ECDSAInvalidSignatureS). 여기서 막지 않으면 그런 위임이 "부여됨"(201)으로 저장되고
        // 이전 mandate 까지 닫은 뒤, 모든 인출이 revert 한다.
        const rawSig = String(delegation.signature);
        if (!/^0x[0-9a-fA-F]{130}$/.test(rawSig)) {
          return NextResponse.json({ error: "delegation signature must be exactly 65 bytes (r, s, v)" }, { status: 400 });
        }
        const sigS = BigInt("0x" + rawSig.slice(66, 130));
        const sigV = parseInt(rawSig.slice(130), 16);
        if ((sigV !== 27 && sigV !== 28) || sigS > SECP256K1_HALF_N) {
          return NextResponse.json(
            {
              error:
                "delegation signature is not canonical (v must be 27 or 28 and s <= secp256k1n/2), " +
                "so the DeleGator's ECDSA would revert every draw",
            },
            { status: 400 },
          );
        }
        let signer: Address;
        try {
          signer = await recoverMandateSigner(delegation);
        } catch (e) {
          return NextResponse.json({ error: `delegation signature is not a valid owner signature: ${errText(e)}` }, { status: 400 });
        }
        if (signer.toLowerCase() !== owner.toLowerCase()) {
          return NextResponse.json({ error: `delegation was signed by ${signer}, not the owner ${owner}` }, { status: 400 });
        }
        if (derived.kind === "7702") {
          if (!derived.upgraded) {
            return NextResponse.json(
              { error: `${owner} is not a 7702 smart account (code ${derived.code ?? "0x"}) — the chain would refuse every draw` },
              { status: 409 },
            );
          }
        } else {
          // 클라이언트가 7702 라고 했는데 위임자가 소유자가 아니면, 그 말과 구조체 중
          // 하나가 틀렸다. 어느 쪽인지 추측하지 않고 예전처럼 거절한다.
          if (d.delegatorKind === "7702") {
            return NextResponse.json({ error: `a 7702 delegation's delegator must be the owner ${owner}` }, { status: 400 });
          }
          if (derived.hybridAddress.toLowerCase() !== delegation.delegator.toLowerCase()) {
            return NextResponse.json(
              {
                error:
                  `delegator ${delegation.delegator} is neither the owner ${owner} nor the owner's Hybrid smart account ` +
                  `${derived.hybridAddress} — the chain would refuse every draw`,
              },
              { status: 400 },
            );
          }
        }
        d.delegatorKind = derived.kind;
      } catch (e) {
        return NextResponse.json({ error: `could not check the delegation: ${errText(e)}` }, { status: 503 });
      }
    }
  }

  // 새 mandate 를 부여하면 이전 것은 닫는다. 두 개가 동시에 살아 있으면
  // "남은 예산"이 어느 쪽 것인지 말할 수 없고, 저널의 숫자가 의미를 잃는다.
  await prisma.mandate.updateMany({
    where: { agent: agentAddress(), revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const mandate = await prisma.mandate.create({
    data: {
      owner: body.owner,
      agent: agentAddress(),
      capJusd: body.capJusd,
      expiresAt,
      delegation: (body.delegation ?? undefined) as never,
    },
  });
  return NextResponse.json({ id: mandate.id }, { status: 201 });
}

// DELETE /api/agent/mandate — 취소.
//
// 취소는 만료와 **다른 사건**이다. 사람이 껐다는 사실이 저널에 남아야, 만료
// 실행(R-H)에서 "아무도 취소하지 않았는데 체인이 거절했다"는 주장이 성립한다.
//
// 두 단계다 (2026-12-02, P4):
//   1. `DELETE` — DB 행을 닫는다. 에이전트는 닫힌 mandate 를 쓰지 않으므로 지금 멈춘다.
//      온체인 위임이 있으면 `DelegationManager.disableDelegation(delegation)` calldata 도
//      돌려준다. 그 함수는 위임자만 부를 수 있어서(`msg.sender == delegator`) 서버가 대신
//      보낼 수 없다 — 브라우저의 지갑이 U 로서 보낸다.
//   2. `DELETE ?confirm=<mandateId>` — `disabledDelegations(hash)` 를 읽어 그 취소가 체인에
//      닿았는지 답한다. 행은 지우지 않는다. 체인이 진실이고 행은 거울이다.
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const confirmId = req.nextUrl.searchParams.get("confirm");
  if (confirmId) {
    const row = await prisma.mandate.findUnique({ where: { id: confirmId } });
    if (!row || row.agent !== agentAddress()) return NextResponse.json({ error: "no such mandate" }, { status: 404 });
    const stored = parseStoredMandate(row.delegation);
    if (!stored) return NextResponse.json({ error: "this mandate has no on-chain delegation" }, { status: 400 });
    try {
      const call = await disableDelegationCall(stored, row.owner as Address);
      if (!call) {
        return NextResponse.json({ error: "a Hybrid-account delegation can't be disabled from the wallet" }, { status: 400 });
      }
      const disabled = await isDelegationDisabled(call.to, call.delegationHash);
      return NextResponse.json({ id: row.id, delegationHash: call.delegationHash, disabledOnChain: disabled });
    } catch (e) {
      return NextResponse.json({ error: `could not read the delegation state: ${errText(e)}` }, { status: 503 });
    }
  }

  // 닫기 전에 읽는다 — calldata 는 지금 닫는 바로 그 행의 위임으로 만든다.
  const active = await prisma.mandate.findFirst({
    where: { agent: agentAddress(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const revoked = await prisma.mandate.updateMany({
    where: { agent: agentAddress(), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (revoked.count === 0) return NextResponse.json({ error: "no active mandate" }, { status: 404 });

  let onChain: { mandateId: string; to: string; data: string; from: string; delegationHash: string } | null = null;
  let onChainNote: string | null = null;
  const stored = active ? parseStoredMandate(active.delegation) : null;
  if (!active || !stored) {
    onChainNote = "DB-only mandate — there is no on-chain delegation to disable.";
  } else {
    try {
      const call = await disableDelegationCall(stored, active.owner as Address);
      if (call) onChain = { mandateId: active.id, ...call };
      else {
        onChainNote =
          "The delegator is a Hybrid smart account, which the wallet can't call directly — the DB row is closed, " +
          "and the delegation stays valid on-chain until it expires.";
      }
    } catch (e) {
      onChainNote = `DB row closed, but the disableDelegation call could not be built: ${errText(e)}`;
    }
  }
  return NextResponse.json({ revoked: revoked.count, onChain, onChainNote });
}
