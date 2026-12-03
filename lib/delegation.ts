import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, publicActions, http, defineChain, erc20Abi, parseUnits, encodeFunctionData, getAddress, recoverTypedDataAddress, type Address, type Hex } from "viem";
import {
  createDelegation,
  createExecution,
  toMetaMaskSmartAccount,
  Implementation,
  ScopeType,
  CaveatType,
  ExecutionMode,
  getSmartAccountsEnvironment,
  type Delegation,
} from "@metamask/smart-accounts-kit";
import {
  decodeDelegations,
  encodeDelegations,
  encodeExecutionCalldatas,
  hashDelegation,
  overrideDeployedEnvironment,
  SIGNABLE_DELEGATION_TYPED_DATA,
  toDelegationStruct,
} from "@metamask/smart-accounts-kit/utils";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import { erc7710WalletActions } from "@metamask/smart-accounts-kit/actions";
import { agentAccount, agentAddress } from "./agent-wallet";

// J2 / R-A — mandate 를 **체인이 강제하게** 만드는 부분.
//
// 2026-08-26 결정(jay, 옵션 c): 서버가 상한과 만료를 지키는 척하는 대신,
// MetaMask delegation framework 를 로컬 anvil 에 배포하고 두 개의 caveat enforcer 가
// 온체인에서 강제하게 한다 — `ERC20TransferAmountEnforcer`(상한) 와
// `TimestampEnforcer`(만료). 데모의 핵심 문장인 "안전이 신뢰가 아니라 산수"가
// 이 파일에서 비로소 참이 된다.
//
// 위임자는 지갑과 체인에 따라 셋 중 하나다 (2026-12-02 갱신, P4):
//
//   • 31337 (표준 배포 없음): 소유자 EOA 가 주인인 **Hybrid 스마트 계정**(새 주소)이
//     위임자다. 서버가 구조체를 만들고 브라우저가 `eth_signTypedData_v4` 로 서명한다.
//   • 11155111 포크처럼 MetaMask 표준 배포가 있는 체인 + MetaMask: ERC-7715
//     (`wallet_requestExecutionPermissions`). 지갑이 구조체를 만들고 서명해 불투명한
//     `context` 만 돌려준다. 위임자는 MetaMask 가 7702 로 업그레이드한 소유자 주소 U 다.
//   • 같은 체인 + 그 밖의 주입 지갑(Jayverse Wallet 등): U 가 이미
//     `EIP7702StatelessDeleGator` 로 업그레이드돼 있으면 **U 자신이 위임자**다. 새 주소도,
//     배포도 없다. 구조체는 여전히 서버가 만들고 U 가 직접 서명한다.
//
// 앞의 둘과 셋째를 가르는 값이 `DelegatorKind`("hybrid" | "7702")이고, 스키마를 바꾸지
// 않으려고 `mandate.delegation` JSON 안에 같이 저장한다(T18).

/// 배포 산출물. `scripts/deploy-delegation.mjs` 가 쓴다.
const DEPLOYMENT_FILE = process.env.DELEGATION_DEPLOYMENT ?? ".delegation-anvil.json";
const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

type Env = Awaited<ReturnType<typeof loadEnv>>["environment"];

let cached: { chainId: number; environment: ReturnType<typeof identity> } | null = null;
function identity<T>(v: T): T {
  return v;
}

/// 이 프로세스가 쓰는 delegation 환경. **체인 id 는 RPC 에 물어본다.**
///
/// 순서:
///   1. RPC 가 보고하는 chainId 를 SDK 표(`DELEGATOR_CONTRACTS`)에서 찾는다.
///      Sepolia·메인넷·Base 처럼 MetaMask 가 CREATE2 로 배포해 둔 체인이면 그것이
///      정답이고, 지갑이 ERC-7715 응답으로 알려 주는 주소와도 **같은 값**이다.
///      그래서 그런 체인에서는 우리가 배포할 것도, 등록할 것도 없다.
///   2. 표에 없으면(로컬 anvil 31337) 예전처럼 우리 배포 산출물을 읽고 등록한다.
///
/// chainId 를 별도 env 로 받지 않는 이유: 설정과 현실이 갈라질 수 있는 값을 하나 더
/// 만드는 셈이 된다(verex 가 VEREX_CHAIN_ID 로 정확히 그 사고를 겪었다). RPC 에
/// 물어보면 갈라질 수가 없다.
export async function loadEnv() {
  if (cached) return cached;
  const chainId = await createPublicClient({ transport: http(RPC) }).getChainId();

  try {
    const environment = getSmartAccountsEnvironment(chainId) as unknown;
    cached = { chainId, environment: environment as never };
    return cached;
  } catch {
    // SDK 가 모르는 체인 — 아래로 내려가 우리 배포를 쓴다.
  }

  let raw: string;
  try {
    raw = readFileSync(DEPLOYMENT_FILE, "utf8");
  } catch {
    throw new Error(
      `chain ${chainId} has no canonical delegation framework and ${DEPLOYMENT_FILE} is missing. ` +
        `Run: node scripts/deploy-delegation.mjs`,
    );
  }
  const parsed = JSON.parse(raw) as { chainId: number; environment: unknown };
  // 산출물이 **다른 체인** 것이면 주소가 이 체인에 존재하지 않는다. 그대로 쓰면
  // "코드 없는 주소에 서명"이 되고, 에러는 그 사실을 말해 주지 않는다.
  if (parsed.chainId !== chainId) {
    throw new Error(
      `${DEPLOYMENT_FILE} was written for chain ${parsed.chainId}, but ${RPC} reports ${chainId}. ` +
        `Re-run node scripts/deploy-delegation.mjs, or point ANVIL_RPC_URL back at chain ${parsed.chainId}.`,
    );
  }
  overrideDeployedEnvironment(parsed.chainId, "1.3.0", parsed.environment as never);
  cached = { chainId: parsed.chainId, environment: parsed.environment as never };
  return cached;
}

/// 배포 여부만 알고 싶을 때(프리플라이트). 던지지 않는다.
export async function delegationEnvOrNull() {
  try {
    return await loadEnv();
  } catch {
    return null;
  }
}

function chainOf(chainId: number) {
  return defineChain({
    id: chainId,
    name: `local-${chainId}`,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [RPC] } },
  });
}

export function publicClientFor(chainId: number) {
  return createPublicClient({ chain: chainOf(chainId), transport: http(RPC) });
}

/// 시뮬레이션 전용. **msg.sender 가 에이전트여야** enforcer 가 진짜 이유로 거절한다 —
/// 계정을 붙이지 않으면 "위임 대상이 아님"으로 먼저 튕겨 만료를 확인할 수 없다.
function agentClientFor(chainId: number) {
  return createWalletClient({ account: agentAccount(), chain: chainOf(chainId), transport: http(RPC) }).extend(publicActions);
}

/// 소유자의 **Hybrid 스마트 계정** 주소 — `"hybrid"` 위임자(31337 경로)와 그
/// 프리플라이트에서만 쓴다. 소유자 EOA 가 그 계정의 주인이다.
///
/// `redeemDelegations` 는 위임자의 컨텍스트에서 실행되므로 위임자에게 DeleGator 코드가
/// 있어야 한다. 7702 를 지원하는 체인(11155111 포크)에서는 EOA 자신이 그 코드를 갖게
/// 되므로(`"7702"` 위임자, `owner7702Status` 참고) 이 계정이 필요 없다. 31337 에는
/// 표준 배포가 없어서 새 주소의 Hybrid 계정이 같은 역할을 한다.
///
/// 서명자를 넘기지 않는 이유: 여기서는 주소와 팩토리 인자만 필요하고, 실제
/// 서명은 브라우저의 지갑이 한다(스마트 계정이 ERC-1271 로 검증한다).
export async function ownerSmartAccount(ownerEoa: Address) {
  const { chainId } = await loadEnv();
  const client = publicClientFor(chainId);
  return toMetaMaskSmartAccount({
    client,
    implementation: Implementation.Hybrid,
    deployParams: [ownerEoa, [], [], []],
    // 소유자당 하나면 충분하다. 소금을 바꾸면 같은 EOA 로 계정이 여럿 생기고
    // "내 jUSD 가 어디 있지"가 즉시 헷갈린다.
    deploySalt: "0x",
  });
}

/// 스마트 계정이 아직 배포되지 않았다면 배포한다.
///
/// 배포는 permissionless 라 누가 가스를 내도 된다 — anvil 에서는 에이전트가 낸다.
/// 반드시 **redeem 이전에** 되어 있어야 한다: 배포되지 않은 계정에는 실행할 코드가
/// 없어서 `redeemDelegations` 가 되돌아간다.
export async function ensureOwnerDeployed(ownerEoa: Address): Promise<{ address: Address; deployed: boolean; txHash: Hex | null }> {
  const { chainId } = await loadEnv();
  const account = await ownerSmartAccount(ownerEoa);
  const client = publicClientFor(chainId);
  const code = await client.getCode({ address: account.address });
  if (code && code !== "0x") return { address: account.address, deployed: true, txHash: null };

  const { factory, factoryData } = await account.getFactoryArgs();
  if (!factory || !factoryData) throw new Error("smart account has no factory args — cannot deploy");

  const wallet = createWalletClient({ account: agentAccount(), chain: chainOf(chainId), transport: http(RPC) });
  const txHash = await wallet.sendTransaction({ to: factory, data: factoryData });
  await client.waitForTransactionReceipt({ hash: txHash });
  return { address: account.address, deployed: false, txHash };
}

/// 위임자가 무엇인가. `"hybrid"` = 소유자가 주인인 새 주소의 스마트 계정(31337),
/// `"7702"` = `EIP7702StatelessDeleGator` 로 업그레이드된 소유자 주소 자신.
export type DelegatorKind = "7702" | "hybrid";

/// 지갑이 따로 말하지 않을 때의 기본값. 31337 에는 표준 배포가 없어 Hybrid 가 남고,
/// 나머지(11155111 포크 등)에서는 소유자 자신이 위임자다.
export function defaultDelegatorKind(chainId: number): DelegatorKind {
  return chainId === 31337 ? "hybrid" : "7702";
}

/// 소유자 주소의 코드가 `0xef0100 ‖ EIP7702StatelessDeleGatorImpl` 인가.
///
/// **다른** 위임 대상(`0xef0100 ‖ 다른 주소`)도 업그레이드는 업그레이드지만 여기서는
/// 거절한다: 그 코드가 `redeemDelegations` 의 실행과 ERC-1271 서명 검증을 어떻게
/// 처리할지 우리가 모르고, 실패하면 enforcer 이름 대신 엉뚱한 revert 가 나온다.
export async function owner7702Status(owner: Address): Promise<{ upgraded: boolean; code: Hex | null; expected: Hex }> {
  const { chainId, environment } = await loadEnv();
  const impl = (environment as { implementations?: { EIP7702StatelessDeleGatorImpl?: Address } }).implementations
    ?.EIP7702StatelessDeleGatorImpl;
  if (!impl) throw new Error(`the delegation environment for chain ${chainId} has no EIP7702StatelessDeleGatorImpl`);
  const expected = `0xef0100${impl.slice(2).toLowerCase()}` as Hex;
  const code = (await publicClientFor(chainId).getCode({ address: owner })) ?? null;
  return { upgraded: code?.toLowerCase() === expected, code, expected };
}

/// 서명된 위임의 위임자 종류를 **서버가** 정한다 (wave 1F, 2026-12-02). 브라우저가 보낸
/// `delegatorKind` 는 믿지 않는다 — 그 값이 틀리면 7702 검사(서명자 복원, 업그레이드
/// 확인)를 건너뛴 채 저장되고, 취소 때 온체인 끄기도 제안되지 않는다.
///
/// 위임자가 소유자 주소 **자신**이면 `"7702"` 다. EOA 가 위임자가 될 수 있는 길은
/// `EIP7702StatelessDeleGator` 코드를 갖는 것뿐이므로, 그 사실은 `getCode(owner)` 로
/// 확인한다(`upgraded`). 다른 주소면 `"hybrid"` 이고, 그 주소가 정말 소유자의 Hybrid
/// 계정인지 비교할 수 있게 그 계정 주소를 같이 돌려준다. 판정만 하고 거절은 호출부가 한다.
export async function deriveDelegatorKind(
  owner: Address,
  delegator: Address,
): Promise<
  | { kind: "7702"; upgraded: boolean; code: Hex | null; expected: Hex }
  | { kind: "hybrid"; hybridAddress: Address }
> {
  if (delegator.toLowerCase() === owner.toLowerCase()) {
    return { kind: "7702", ...(await owner7702Status(owner)) };
  }
  const account = await ownerSmartAccount(owner);
  return { kind: "hybrid", hybridAddress: account.address };
}

/// DB 의 `mandate.delegation` 열에 들어가는 두 가지 모양.
///
/// **왜 두 가지인가.** 서명된 구조체는 서버가 만들고 소유자가 `eth_signTypedData_v4`
/// 로 서명한 것이다(31337 의 Hybrid 위임자, 또는 7702 로 업그레이드된 U). MetaMask 의
/// ERC-7715 경로에서는 지갑이 **직접** 만들고 서명해서 불투명한 `context` 와
/// `delegationManager` 주소만 돌려준다 — 우리는 구조체를 보지 못한다.
///
/// 한 열에 둘을 담는 이유: 스키마 마이그레이션 없이 옛 행이 그대로 읽힌다. `kind`
/// 가 없는 행은 서명된 구조체다(2026-08-31 이전에 저장된 것). `delegatorKind` 는
/// 2026-12-02 부터 같은 JSON 에 함께 들어간다. 없는 서명 행은 그 전의 31337 행이므로
/// `"hybrid"` 로 읽고, ERC-7715 는 언제나 지갑이 업그레이드한 U 라 `"7702"` 다.
export type StoredMandate =
  | { kind: "signed-delegation"; delegation: Delegation; delegatorKind: DelegatorKind }
  | { kind: "erc7715"; context: Hex; delegationManager: Address; delegatorKind: "7702" };

/// JSON 한 덩어리를 둘 중 하나로 읽는다. 모양으로 판별하므로 옛 행도 그대로 산다.
export function parseStoredMandate(raw: unknown): StoredMandate | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.context === "string" && typeof o.delegationManager === "string") {
    return {
      kind: "erc7715",
      context: o.context as Hex,
      delegationManager: o.delegationManager as Address,
      delegatorKind: "7702",
    };
  }
  if (typeof o.delegate === "string" && typeof o.delegator === "string") {
    // 구조체 해시에 들어가지 않는 필드는 떼어 낸다 — kit 에 넘기는 것은 위임 그 자체여야 한다.
    const { delegatorKind, ...delegation } = o;
    return {
      kind: "signed-delegation",
      delegation: delegation as unknown as Delegation,
      delegatorKind: delegatorKind === "7702" ? "7702" : "hybrid",
    };
  }
  return null;
}

/// 화면에 "누가 위임했나"를 보여줄 때 쓴다. 7715 는 구조체를 주지 않으므로
/// 위임자 주소를 알 수 없다 — 모른다고 말해야지 지어내면 안 된다.
export function storedDelegator(raw: unknown): string | null {
  const m = parseStoredMandate(raw);
  if (m?.kind === "signed-delegation") return (m.delegation as { delegator?: string }).delegator ?? null;
  return null;
}

export type MandateTerms = {
  /// 위임자. `"hybrid"` 면 소유자의 Hybrid 스마트 계정 주소, `"7702"` 면 소유자 주소 자신.
  delegator: Address;
  /// 상한(jUSD, 사람 단위).
  capJusd: number;
  /// 만료(unix seconds).
  expiresAtSec: number;
  jusd: Address;
};

/// 위임 구조체를 **서버가 만든다.** 브라우저는 서명만 한다.
///
/// 이유는 O1 과 같다 — 서명 대상이 구조체 해시이므로 정의가 둘이면 한쪽이 어긋난
/// 순간 *틀린 메시지에 대한 유효한 서명*이 나오고, 에러는 구조체를 언급하지 않는다.
/// 그래서 정의는 여기 한 곳에만 둔다.
export async function buildMandate(t: MandateTerms): Promise<Delegation> {
  const { environment } = await loadEnv();
  return createDelegation({
    environment: environment as never,
    from: t.delegator,
    to: agentAddress(),
    // 상한: 이 위임으로 할 수 있는 일은 "이 토큰을 최대 N 만큼 transfer" 하나뿐이다.
    scope: {
      type: ScopeType.Erc20TransferAmount,
      tokenAddress: t.jusd,
      maxAmount: parseUnits(t.capJusd.toFixed(6), 6),
    },
    // 만료: 계획서가 money shot 이라 부르는 것. 아무도 취소하지 않아도 이 시각이
    // 지나면 enforcer 가 계속 거절한다. **블록 시간 기준**이고 벽시계와 다르다.
    caveats: [
      {
        type: CaveatType.Timestamp,
        afterThreshold: 0,
        beforeThreshold: t.expiresAtSec,
      },
    ],
  });
}

/// 브라우저가 MetaMask 로 서명할 EIP-712 페이로드. 서버가 만들어 내려보낸다.
///
/// **salt 를 문자열로 내린다** (2026-08-28). `toDelegationStruct` 는 salt 를
/// `bigint` 로 돌려주는데, JSON 에는 bigint 가 없다 — `NextResponse.json()` 이
/// `TypeError: Do not know how to serialize a BigInt` 을 던지고, Next 는 **본문
/// 없는 500** 을 보낸다. 브라우저에는 그것이 `Unexpected end of JSON input` 으로만
/// 도착해서, 서명 한 번 해 보지도 못한 채 원인이 파서 에러로 위장됐다.
///
/// 문자열이어도 서명은 같다: `eth_signTypedData_v4` 는 uint256 을 10진 문자열로
/// 받고, 해시는 값에 대해 계산되지 표현에 대해 계산되지 않는다.
export async function mandateTypedData(delegation: Delegation) {
  const { chainId, environment } = await loadEnv();
  const struct = toDelegationStruct({ ...delegation, signature: "0x" });
  return {
    domain: {
      chainId,
      name: "DelegationManager",
      version: "1",
      verifyingContract: (environment as { DelegationManager: Address }).DelegationManager,
    },
    types: SIGNABLE_DELEGATION_TYPED_DATA,
    primaryType: "Delegation" as const,
    message: { ...struct, salt: struct.salt.toString() },
  };
}

/// 서명된 위임에서 서명자를 되찾는다. `"7702"` 위임자는 소유자 EOA 자신이라 이 값이
/// 곧 위임자여야 한다 — 저장 전에 확인하면 엉뚱한 도메인·체인에 한 서명이 첫 인출의
/// `InvalidSignature` 가 아니라 기록 시점의 400 으로 드러난다.
export async function recoverMandateSigner(delegation: Delegation): Promise<Address> {
  const typedData = await mandateTypedData(delegation);
  return recoverTypedDataAddress({
    ...typedData,
    message: { ...typedData.message, salt: BigInt(typedData.message.salt) },
    signature: delegation.signature,
  } as never);
}

/// 위임을 행사한다 — 소유자 스마트 계정에서 에이전트로 jUSD 를 옮긴다.
///
/// **여기가 강제 지점이다.** 상한을 넘기거나 만료 뒤에 부르면 enforcer 가
/// revert 시킨다. 서버 코드가 착해서가 아니라 컨트랙트가 산수를 해서 막는다.
/// 실제로 보내지 않고 **체인에 물어보기만** 한다.
///
/// 만료된 mandate 로 틱이 돌 때 쓴다. DB 의 만료 시각만 보고 "체인이 거절했다"고
/// 저널에 적으면 그건 거짓말이다 — 묻지도 않았으니까. 시뮬레이션은 가스도 들지
/// 않고 enforcer 의 실제 거절 사유를 돌려주므로, 저널이 참말을 하게 된다.
/// ERC-7715 경로가 부르는 것과 **똑같은** 함수 시그니처. SDK 의
/// `sendTransactionWithDelegation` 이 내부에서 만드는 calldata 를 그대로 재현하기
/// 위해 최소 ABI 만 여기 둔다 — 시뮬레이션에는 보낼 수 없는 wallet action 대신
/// `eth_call` 이 필요하고, 두 경로가 **같은 바이트**를 태워야 의미가 있다.
const REDEEM_DELEGATIONS_ABI = [
  {
    type: "function",
    name: "redeemDelegations",
    stateMutability: "nonpayable",
    inputs: [
      { name: "permissionContexts", type: "bytes[]" },
      { name: "modes", type: "bytes32[]" },
      { name: "executionCallDatas", type: "bytes[]" },
    ],
    outputs: [],
  },
] as const;

/// 위임이 허락하는 유일한 행동: 이 토큰을 에이전트에게 transfer.
function drawExecution(jusd: Address, amountJusd: number) {
  return createExecution({
    target: jusd,
    callData: encodeFunctionData({
      abi: erc20Abi,
      functionName: "transfer",
      args: [agentAddress(), parseUnits(amountJusd.toFixed(6), 6)],
    }),
  });
}

/// 7715 mandate 의 상환 calldata. SDK 의 wallet action 이 만드는 것과 같은 인자
/// 순서를 쓴다(`encodeDelegations(context)`, SingleDefault, executionCallDatas).
function redeemCalldataFor7715(context: Hex, jusd: Address, amountJusd: number): Hex {
  return encodeFunctionData({
    abi: REDEEM_DELEGATIONS_ABI,
    functionName: "redeemDelegations",
    args: [
      [encodeDelegations(context as never)],
      [ExecutionMode.SingleDefault],
      encodeExecutionCalldatas([[drawExecution(jusd, amountJusd)]]),
    ],
  }) as Hex;
}

export async function simulateMandateDraw(args: {
  mandate: StoredMandate;
  jusd: Address;
  amountJusd: number;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { chainId, environment } = await loadEnv();
  const manager =
    args.mandate.kind === "erc7715"
      ? args.mandate.delegationManager
      : (environment as { DelegationManager: Address }).DelegationManager;

  try {
    if (args.mandate.kind === "erc7715") {
      // 지갑이 준 것은 불투명한 context 뿐이라 SDK 의 타입 있는 simulate 를 쓸 수
      // 없다. 대신 상환과 **같은 calldata** 를 만들어 eth_call 로 태운다 — 시뮬레이션이
      // 실제 상환과 다른 바이트를 보면 "체인이 거절했다"는 주장이 거짓이 된다.
      await publicClientFor(chainId).call({
        account: agentAddress(),
        to: manager,
        data: redeemCalldataFor7715(args.mandate.context, args.jusd, args.amountJusd),
      });
    } else {
      await DelegationManager.simulate.redeemDelegations({
        client: agentClientFor(chainId),
        delegationManagerAddress: manager,
        delegations: [[args.mandate.delegation]],
        modes: [ExecutionMode.SingleDefault],
        executions: [[drawExecution(args.jusd, args.amountJusd)]],
      });
    }
    return { ok: true };
  } catch (e) {
    const decoded = DelegationManager.decode.redeemDelegationsError(e);
    return { ok: false, reason: decoded ? JSON.stringify(decoded) : String(e).slice(0, 200) };
  }
}

export async function redeemMandate(args: {
  mandate: StoredMandate;
  jusd: Address;
  amountJusd: number;
}): Promise<Hex> {
  const { chainId, environment } = await loadEnv();
  const chain = chainOf(chainId);

  try {
    if (args.mandate.kind === "erc7715") {
      // 지갑이 발급한 권한을 그대로 상환한다. **DelegationManager 주소도 지갑이 준
      // 것을 쓴다** — 우리 코드에는 그 주소가 없고, 그것이 이 경로의 요점이다.
      const wallet = createWalletClient({
        account: agentAccount(),
        chain,
        transport: http(RPC),
      }).extend(erc7710WalletActions());
      const txHash = await wallet.sendTransactionWithDelegation({
        account: agentAccount(),
        chain,
        to: args.jusd,
        data: encodeFunctionData({
          abi: erc20Abi,
          functionName: "transfer",
          args: [agentAddress(), parseUnits(args.amountJusd.toFixed(6), 6)],
        }),
        permissionContext: args.mandate.context,
        delegationManager: args.mandate.delegationManager,
      });
      await publicClientFor(chainId).waitForTransactionReceipt({ hash: txHash });
      return txHash;
    }

    const manager = (environment as { DelegationManager: Address }).DelegationManager;
    const wallet = createWalletClient({ account: agentAccount(), chain, transport: http(RPC) });
    const txHash = await DelegationManager.execute.redeemDelegations({
      client: wallet,
      delegationManagerAddress: manager,
      delegations: [[args.mandate.delegation]],
      modes: [ExecutionMode.SingleDefault],
      executions: [[drawExecution(args.jusd, args.amountJusd)]],
    });
    await publicClientFor(chainId).waitForTransactionReceipt({ hash: txHash });
    return txHash;
  } catch (e) {
    // enforcer 가 거절하면 그 **이름**이 나와야 한다. "transaction reverted" 로는
    // 상한에 걸린 건지 만료된 건지 구별할 수 없고, 그 구별이 이 데모의 전부다.
    const decoded = DelegationManager.decode.redeemDelegationsError(e);
    if (decoded) throw new Error(`delegation refused on-chain: ${JSON.stringify(decoded)}`);
    throw e;
  }
}

/// 온체인 취소에 보낼 트랜잭션. `DelegationManager.disableDelegation(delegation)` 은
/// **위임자 자신이** 불러야 하므로(`msg.sender == delegator`) 서버가 보낼 수 없다 —
/// 돌려준 calldata 를 브라우저 지갑이 `from` 주소로 보낸다.
///
/// `null` 이면 지갑이 직접 보낼 길이 없다는 뜻이다: Hybrid 위임자는 EOA 가 아닌
/// 컨트랙트이고, 그 계정의 `execute` 는 EntryPoint 나 자기 자신만 부를 수 있다.
/// 그 경우의 취소는 예전처럼 DB 행(에이전트가 더 이상 쓰지 않음)과 만료가 지킨다.
///
/// 판정은 저장된 `delegatorKind` 가 아니라 **위임자가 소유자 자신인가**로 한다 (wave 1F).
/// 서버가 종류를 정하기 전에 저장된 행은 7702 위임인데도 `"hybrid"` 로 읽힐 수 있고,
/// 지갑이 보낼 수 있는지는 결국 `from` 이 소유자인가 하나로 정해진다.
export async function disableDelegationCall(
  mandate: StoredMandate,
  owner: Address,
): Promise<{ to: Address; data: Hex; from: Address; delegationHash: Hex } | null> {
  if (mandate.kind === "signed-delegation" && mandate.delegation.delegator.toLowerCase() !== owner.toLowerCase()) {
    return null;
  }

  const { environment } = await loadEnv();
  let delegation: Delegation;
  let manager: Address;
  if (mandate.kind === "erc7715") {
    // 지갑이 준 context 는 위임 사슬이다(잎 → 뿌리). 소유자가 위임자인 고리를 끊으면
    // 사슬 전체가 상환되지 않는다. 그런 고리가 없으면 뿌리를 고른다.
    const chain = decodeDelegations(mandate.context);
    const mine = chain.find((d) => d.delegator.toLowerCase() === owner.toLowerCase());
    delegation = mine ?? chain[chain.length - 1];
    manager = mandate.delegationManager;
  } else {
    delegation = mandate.delegation;
    manager = (environment as { DelegationManager: Address }).DelegationManager;
  }
  return {
    to: manager,
    data: DelegationManager.encode.disableDelegation({ delegation }),
    // `decodeDelegations` 는 주소를 소문자로 돌려준다. 화면과 비교가 같은 모양을 보게 맞춘다.
    from: getAddress(delegation.delegator),
    delegationHash: hashDelegation(delegation),
  };
}

/// 취소가 체인에 닿았는가 — `DelegationManager.disabledDelegations(hash)`.
export async function isDelegationDisabled(manager: Address, delegationHash: Hex): Promise<boolean> {
  const { chainId } = await loadEnv();
  return DelegationManager.read.disabledDelegations({
    client: publicClientFor(chainId),
    contractAddress: manager,
    delegationHash,
  });
}

export type { Env };
