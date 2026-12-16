import { readFileSync } from "node:fs";
import { BaseError, ContractFunctionRevertedError, HttpRequestError, TimeoutError, createClient, createPublicClient, decodeErrorResult, defineChain, getAddress, publicActions, recoverTypedDataAddress, walletActions, type Address, type Hex, type TransactionReceipt } from "viem";
import {
  createDelegation,
  createExecution,
  ScopeType,
  CaveatType,
  ExecutionMode,
  getSmartAccountsEnvironment,
  type Delegation,
} from "@metamask/smart-accounts-kit";
import {
  decodeDelegations,
  hashDelegation,
  overrideDeployedEnvironment,
  SIGNABLE_DELEGATION_TYPED_DATA,
  toDelegationStruct,
} from "@metamask/smart-accounts-kit/utils";
import { DelegationManager } from "@metamask/smart-accounts-kit/contracts";
import { agentAccount, agentAddress } from "./agent-wallet";
import { STORE_ABI } from "./store-items";
import { freshHttp } from "./store-rpc";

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
//
// 2026-12-15 (스토어 ST4): 새 위임은 이제 **셋째 길 하나뿐이고, 허락하는 일도 바뀌었다.** "jUSD 를 에이전트에게
// N 만큼 보내기"가 아니라 "이 컨트랙트의 이 함수 부르기"다. 돈의 상한은 위임이 아니라 소유자가 스토어에 준 jUSD
// 허용량이 맡는다 — 돈 이야기는 전부 lib/store-pay.ts 에 있고, 이 파일은 위임을 만들고 행사하는 법만 안다.
// 앞의 두 모양은 예전에 저장된 행을 읽고 끄기 위해서만 남아 있다. 그 위임으로 돈을 뽑던 코드는 ST5 에서 없앴다.
// 계획: alice/docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md.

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
  const chainId = await createPublicClient({ transport: freshHttp(RPC) }).getChainId();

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
  return createPublicClient({ chain: chainOf(chainId), transport: freshHttp(RPC) });
}

/// 에이전트로서 체인에 묻고 보내는 손. **msg.sender 가 에이전트여야** enforcer 가 진짜 이유로 거절한다 —
/// 계정을 붙이지 않으면 "위임 대상이 아님"으로 먼저 튕겨 만료를 확인할 수 없다.
///
/// `pending` 으로 묻는 이유 (2026-12-15, ST5): 만료는 블록의 시각으로 따지는데, 로컬 포크는 트랜잭션이 있을 때만 블록을
/// 만든다. 마지막 블록에 물으면 그 시각이 10분 넘게 묵어 있어 "아직 유효하다"는 답이 온다. 실제 구매는 다음 블록에 들어간다.
///
/// 보낼 때는 다시 시도하지 않는다. 첫 번째가 들어갔는데 답만 늦은 경우, 두 번째는 "이미 쓴 번호"로 거절돼 사지 않은 것처럼 보인다.
function agentClientFor(chainId: number, config: { retryCount?: number } = {}) {
  return createClient({ account: agentAccount(), chain: chainOf(chainId), transport: freshHttp(RPC, config), experimental_blockTag: "pending" })
    .extend(publicActions)
    .extend(walletActions);
}

/// 위임자가 무엇인가. `"hybrid"` = 소유자가 주인인 새 주소의 스마트 계정(31337),
/// `"7702"` = `EIP7702StatelessDeleGator` 로 업그레이드된 소유자 주소 자신.
export type DelegatorKind = "7702" | "hybrid";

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

export type MandateTerms = {
  /// 위임자. 7702 로 업그레이드된 소유자 주소 자신.
  delegator: Address;
  /// 부를 수 있는 **유일한** 컨트랙트와 그 컨트랙트의 **유일한** 함수. 예: "buy(uint256,uint256,uint256)".
  target: Address;
  method: string;
  /// 만료(unix seconds).
  expiresAtSec: number;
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
    // 이 한 줄이 AllowedTargets·AllowedMethods enforcer 둘이 된다. 키트가 "ETH 는 0" 조건도 스스로 붙인다.
    scope: { type: ScopeType.FunctionCall, targets: [t.target], selectors: [t.method] },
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

/// secp256k1n/2 — OpenZeppelin ECDSA 가 받는 s 의 상한(이보다 크면 ECDSAInvalidSignatureS).
const SECP256K1_HALF_N = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n;

/// 저장하기 전에, 서명돼 돌아온 위임이 **정말 이 조건이고 소유자의 서명인지** 본다. 통과하면 null, 아니면 이유.
///
/// 여기서 놓친 것은 전부 첫 구매의 revert 로만 드러나고, 그때는 이미 "부여됨"이 저장된 뒤다.
///   • 조건: 같은 조건으로 다시 만들어 한도(caveat)를 통째로 비교한다. 화면과 DB 가 말하는 만료·스토어가 체인이
///     강제하는 것과 다를 수 없게 된다.
///   • 서명: 7702 계정은 서명자가 자기 주소인지 본다. 소유자의 서명이 아니면 체인도 거절한다(`InvalidSignature`).
///   • 서명의 모양(wave 3F, 2026-12-02): viem 의 복원은 v 가 0/1 이거나 s 가 큰 서명도 받아 주지만 체인의
///     ECDSA.recover 는 65바이트, v ∈ {27,28}, s ≤ n/2 만 받는다. 먼저 같은 기준으로 거른다.
/// 7702 업그레이드 여부는 체인에 물어야 해서 호출부가 `owner7702Status` 로 본다.
export async function mandateFault(delegation: Delegation, terms: MandateTerms): Promise<string | null> {
  const same = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
  const want = await buildMandate(terms);
  if (!same(delegation.delegate, want.delegate)) return `delegation is for ${delegation.delegate}, not this agent`;
  if (!same(delegation.delegator, want.delegator)) return `delegation is from ${delegation.delegator}, not the owner ${terms.delegator}`;
  const limits = (d: Delegation) => JSON.stringify([d.authority, (d.caveats ?? []).map((c) => [c.enforcer, c.terms])]);
  if (!same(limits(delegation), limits(want))) return "the delegation's limits are not the ones this server builds (target, function, expiry)";

  const sig = String(delegation.signature);
  if (!/^0x[0-9a-fA-F]{130}$/.test(sig)) return "delegation signature must be exactly 65 bytes (r, s, v)";
  const v = parseInt(sig.slice(130), 16);
  if ((v !== 27 && v !== 28) || BigInt("0x" + sig.slice(66, 130)) > SECP256K1_HALF_N) {
    return "delegation signature is not canonical (v must be 27 or 28 and s <= secp256k1n/2), so the chain would refuse it";
  }
  const signer = await recoverMandateSigner(delegation).catch(() => null);
  if (!signer) return "delegation signature is not a valid signature";
  return same(signer, terms.delegator) ? null : `delegation was signed by ${signer}, not the owner ${terms.delegator}`;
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

/// 위임자의 계정이 하게 될 호출 하나.
export type MandateCall = { target: Address; callData: Hex };

/// 체인이 거절한 이유를 짧게. enforcer 나 컨트랙트가 댄 말이 그대로 나온다 — "transaction reverted" 로는 상한에
/// 걸렸는지 만료됐는지 구별할 수 없고, 그 구별이 이 데모의 전부다.
function refusal(e: unknown): string | null {
  const known = DelegationManager.decode.redeemDelegationsError(e)?.message;
  if (known) return known;
  // 키트는 자기 컨트랙트의 에러만 안다. "허용량이 모자람" 같은 토큰의 에러는 우리 ABI 로 읽는다.
  const revert = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  try {
    const { errorName, args } = decodeErrorResult({ abi: STORE_ABI, data: (revert as ContractFunctionRevertedError).raw! });
    return `${errorName}(${(args ?? []).join(", ")})`;
  } catch {
    return null;
  }
}

/// 우리가 모르는 에러의 한 줄. viem 의 긴 메시지에는 RPC 주소가 들어 있고, 이 말은 저널에 남는다.
export const brief = (e: unknown) => (e instanceof BaseError ? e.shortMessage : String(e instanceof Error ? e.message : e)).slice(0, 200);

const redeemArgs = (delegation: Delegation, call: MandateCall, environment: unknown) => ({
  delegationManagerAddress: (environment as { DelegationManager: Address }).DelegationManager,
  delegations: [[delegation]],
  modes: [ExecutionMode.SingleDefault],
  executions: [[createExecution(call)]],
});

/// 보내지 않고 **체인에 물어보기만** 한다. 가스가 들지 않고, 거절되면 enforcer 의 실제 이유가 온다.
export async function simulateMandateCall(
  delegation: Delegation,
  call: MandateCall,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { chainId, environment } = await loadEnv();
  try {
    await DelegationManager.simulate.redeemDelegations({ client: agentClientFor(chainId), ...redeemArgs(delegation, call, environment) });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: refusal(e) ?? brief(e) };
  }
}

/// 행사한 결과는 셋이다. `unknown` 을 `refused` 와 섞으면 안 된다: 답을 못 들었을 뿐 이미 샀을 수 있어서, 거절로 알고
/// 다시 시도하면 두 번 산다.
export type Redeemed =
  | { state: "mined"; receipt: TransactionReceipt }
  | { state: "refused"; reason: string }
  | { state: "unknown"; reason: string; hash?: Hex };

/// 위임을 행사한다 — 위임자의 계정이 이 호출을 하게 한다. 에이전트가 트랜잭션을 보내고 가스를 낸다.
///
/// **여기가 강제 지점이다.** 한도를 벗어나거나 만료 뒤에 부르면 enforcer 가
/// revert 시킨다. 서버 코드가 착해서가 아니라 컨트랙트가 산수를 해서 막는다.
export async function redeemMandateCall(delegation: Delegation, call: MandateCall): Promise<Redeemed> {
  const { chainId, environment } = await loadEnv();
  let hash: Hex | undefined;
  try {
    hash = await DelegationManager.execute.redeemDelegations({ client: agentClientFor(chainId, { retryCount: 0 }), ...redeemArgs(delegation, call, environment) });
    // 돌려 볼 때는 됐어도 블록에 들어갈 때 되돌려질 수 있다(그 사이 값이 오르거나 품절). 영수증을 보지 않으면 그걸 성공으로 센다.
    const receipt = await publicClientFor(chainId).waitForTransactionReceipt({ hash });
    if (receipt.status === "success") return { state: "mined", receipt };
    const why = await simulateMandateCall(delegation, call); // 영수증은 이유를 말해 주지 않는다
    return { state: "refused", reason: `mined but reverted (${hash})${why.ok ? "" : `: ${why.reason}`}` };
  } catch (e) {
    const silent = e instanceof BaseError && e.walk((x) => x instanceof HttpRequestError || x instanceof TimeoutError);
    return hash || silent ? { state: "unknown", reason: brief(e), hash } : { state: "refused", reason: refusal(e) ?? brief(e) };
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
