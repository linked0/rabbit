import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { erc20Abi, type Address } from "viem";
import { agentAddress, agentAddressOrNull, agentKeyIsPersistent } from "@/lib/agent-wallet";
import {
  delegationEnvOrNull,
  publicClientFor,
  ownerSmartAccount,
  owner7702Status,
  defaultDelegatorKind,
  type DelegatorKind,
} from "@/lib/delegation";
import { verex } from "@/lib/verex-client";

export const dynamic = "force-dynamic";

// J2 — 콘솔 상단의 프리플라이트.
//
// 이 화면이 있는 이유는 하나다: **가장 유력한 실패가 낡은 exchange 주소**이기
// 때문이다. verex 의 `reset.sh` 는 매번 새 주소로 배포하는데, 캐시된
// `verifyingContract` 로 서명하면 *틀린 메시지에 대한 완벽히 유효한 서명*이 나오고
// 에러 어디에도 구조체 이야기가 없다. 화면에 띄워 두면 40분짜리 추적이 한 번의
// 눈길로 끝난다. delegation framework 주소도 같은 이유로 같이 띄운다.

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const owner = new URL(req.url).searchParams.get("owner") as Address | null;

  // 로컬 전용 콘솔을 배포 사이트에서 연 경우: 에이전트 키가 없어 agentAddress() 가
  // throw 한다. 그걸 500(빈 바디)으로 흘리지 않고, "이 페이지는 로컬 전용"이라는
  // 사실을 패널이 읽을 수 있는 JSON 으로 돌려준다 (jay, 2026-09-04).
  const agentAddr = agentAddressOrNull();
  if (!agentAddr) {
    return NextResponse.json({
      localOnly: true,
      agent: { address: null, keyIsPersistent: false, jusd: null, allowanceJusd: null, ctfApproved: null },
      verex: { reachable: false, error: "this console is local-only — no agent key on the deployed site" },
      delegation: { deployed: false, hint: "run the console locally: anvil + verex API + node scripts/deploy-delegation.mjs" },
      ownerAccount: null,
    });
  }

  // verex 와 delegation 은 **서로 독립적으로** 실패할 수 있고, 각각이 무엇을
  // 막는지 다르다. 하나의 "준비됨" 불빛으로 합치면 무엇을 고쳐야 하는지 사라진다.
  const verexResult = await verex
    .config()
    .then((config) => ({ ok: true as const, config }))
    .catch((e: unknown) => ({ ok: false as const, error: String(e instanceof Error ? e.message : e) }));

  const env = await delegationEnvOrNull();
  /// 위임자 계정. `kind: "7702"` 면 주소는 소유자 자신이고 `deployed` 는 "그 주소가
  /// EIP7702StatelessDeleGator 로 업그레이드돼 있다"는 뜻이다(2026-12-02, P4).
  let ownerAccount: { kind: DelegatorKind; address: string; deployed: boolean; jusd: number | null } | null = null;
  let agentJusd: number | null = null;
  // 승인 두 개의 상태 (jay, 2026-09-02). 가장 흔한 400 두 가지("allowance 부족",
  // "CTF operator 아님")를 실패한 주문이 아니라 이 패널이 먼저 말하게 한다.
  let allowanceJusd: number | null = null;
  let ctfApproved: boolean | null = null;

  if (env && verexResult.ok && verexResult.config.jusd) {
    const client = publicClientFor(env.chainId);
    const jusdAddr = verexResult.config.jusd;
    const read = (who: Address) =>
      client
        .readContract({ address: jusdAddr, abi: erc20Abi, functionName: "balanceOf", args: [who] })
        .then((v) => Number(v) / 1e6)
        .catch(() => null);

    agentJusd = await read(agentAddr);

    if (verexResult.config.exchange) {
      const exchange = verexResult.config.exchange as Address;
      allowanceJusd = await client
        .readContract({ address: jusdAddr, abi: erc20Abi, functionName: "allowance", args: [agentAddr, exchange] })
        .then((v) => Number(v) / 1e6)
        .catch(() => null);
      if (verexResult.config.ctf) {
        ctfApproved = await client
          .readContract({
            address: verexResult.config.ctf as Address,
            abi: [{ name: "isApprovedForAll", type: "function", stateMutability: "view",
              inputs: [{ name: "account", type: "address" }, { name: "operator", type: "address" }],
              outputs: [{ type: "bool" }] }] as const,
            functionName: "isApprovedForAll",
            args: [agentAddr, exchange],
          })
          .catch(() => null);
      }
    }

    if (owner) {
      // 31337 은 새 주소의 Hybrid 계정, 그 밖의 체인은 업그레이드된 소유자 주소 자신이
      // 위임자다. 프리플라이트가 엉뚱한 주소의 잔고를 보이면 "충전했는데 0" 이 된다.
      if (defaultDelegatorKind(env.chainId) === "7702") {
        const status = await owner7702Status(owner).catch(() => null);
        ownerAccount = { kind: "7702", address: owner, deployed: Boolean(status?.upgraded), jusd: await read(owner) };
      } else {
        const sa = await ownerSmartAccount(owner);
        const code = await client.getCode({ address: sa.address }).catch(() => undefined);
        ownerAccount = {
          kind: "hybrid",
          address: sa.address,
          deployed: Boolean(code && code !== "0x"),
          jusd: await read(sa.address),
        };
      }
    }
  }

  return NextResponse.json({
    agent: {
      address: agentAddr,
      // 키가 휘발성이면 이미 부여된 mandate 가 재시작과 함께 고아가 된다.
      // 숨기면 데모가 조용히 거짓말을 하므로 화면이 이걸 봐야 한다.
      keyIsPersistent: agentKeyIsPersistent(),
      jusd: agentJusd,
      allowanceJusd,
      ctfApproved,
    },
    verex: verexResult.ok
      ? {
          reachable: true,
          chainId: verexResult.config.chainId,
          exchange: verexResult.config.exchange,
          jusd: verexResult.config.jusd,
          ctf: verexResult.config.ctf,
          tradingEnabled: verexResult.config.tradingEnabled,
        }
      : { reachable: false, error: verexResult.error },
    delegation: env
      ? {
          deployed: true,
          chainId: env.chainId,
          delegationManager: (env.environment as { DelegationManager: string }).DelegationManager,
          // R-A 가 실제로 기대는 두 컨트랙트. 상한과 만료는 여기서 강제된다.
          erc20TransferAmountEnforcer: (env.environment as { caveatEnforcers: Record<string, string> })
            .caveatEnforcers.ERC20TransferAmountEnforcer,
          timestampEnforcer: (env.environment as { caveatEnforcers: Record<string, string> })
            .caveatEnforcers.TimestampEnforcer,
          // **체인이 다르면 mandate 는 verex 거래를 강제하지 않는다.** 상한이 A 체인
          // 토큰을 지키고 거래가 B 체인에서 일어나면 데모의 주장이 거짓이 된다.
          matchesVerexChain: verexResult.ok ? verexResult.config.chainId === env.chainId : null,
        }
      : { deployed: false, hint: "node scripts/deploy-delegation.mjs" },
    ownerAccount,
  });
}
