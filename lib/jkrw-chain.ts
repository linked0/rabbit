// jKRW 데모가 체인과 이야기하는 곳 (2026-12-19): 주소, 역할, ABI, EIP-3009 서명의 모양. 개인 키는 없고 Anvil 이 풀어 둔 계정을 쓴다.
import { createWalletClient, parseAbi, type Address, type Hex, type TypedDataDefinition } from "viem";
import { anvilGuard, deployed, DemoError, publicOf, rpc, tokenJson } from "./demo-local";
import { freshHttp } from "./store-rpc";

export const RPC_URL = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const CHAIN_ID = 11155111;

/// 발행사: jKRW 의 관리자 · 발행 · 동결 권한, 상환을 받는 주소, 감사 앵커를 쓰는 계정.
export const ISSUER: Address = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65";
/// 은행의 서명 계정이자 오라클의 게시 계정.
export const BANK: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
/// 가스를 내는 릴레이어.
export const RELAYER: Address = "0xa0Ee7A142d267C1f36714E4a8F75612F20a79720";

/// 1 jKRW = 1원, 18자리.
export const WON = 10n ** 18n;

export const JKRW = parseAbi([
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function frozen(address) view returns (bool)",
  "function mintLimit(address) view returns (uint256)",
  "function authorizationState(address authorizer, bytes32 nonce) view returns (bool)",
  "function mint(address to, uint256 amount)",
  "function burn(uint256 amount)",
  "function freeze(address account)",
  "function unfreeze(address account)",
  "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, bytes signature)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "error MintLimitExceeded(uint256 left)",
  "error StaleReserve(uint256 updatedAt)",
  "error ReserveTooLow(uint256 reserve)",
  "error AddressFrozen(address account)",
  "error AuthorizationNotYetValid()",
  "error AuthorizationExpired()",
  "error AuthorizationUsedOrCanceled()",
  "error InvalidSignature()",
  "error EnforcedPause()",
  "error AccessControlUnauthorizedAccount(address account, bytes32 neededRole)",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
]);
export const FEED = parseAbi([
  "function post(uint256 reserve, uint256 updatedAt)",
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "event AnswerUpdated(int256 indexed current, uint256 indexed roundId, uint256 updatedAt)",
  "error NotTheOracle()",
  "error FromTheFuture()",
]);
export const ANCHOR = parseAbi([
  "function anchor(uint256 seq, bytes32 hash)",
  "function last() view returns (uint256 seq, bytes32 hash, uint256 at)",
  "error NotTheWriter()",
  "error NotAfterTheLast()",
]);

export type Contracts = { jkrw: Address; reserveFeed: Address; auditAnchor: Address };

/// 데모의 컨트랙트 주소. 이 컴퓨터의 포크가 맞는지, 컨트랙트가 정말 거기 있는지까지 본 다음에 준다.
export async function contracts(): Promise<Contracts> {
  await anvilGuard(RPC_URL, CHAIN_ID);
  const a = tokenJson<{ jkrwDemo?: Contracts }>("addresses.fork.json").jkrwDemo;
  await deployed(RPC_URL, a?.jkrw, a?.reserveFeed, a?.auditAnchor);
  return a!;
}

/// 체인의 지금 시각(초). 포크의 시계는 포크를 뜬 때부터 따로 가서 벽시계와 며칠씩 다를 수 있다. 데모의 시각은 모두 이 시계를 따른다.
export const chainNow = async () => Number((await publicOf(RPC_URL).getBlock({ blockTag: "pending" })).timestamp);

/// 블록을 하나 만들고 그 시각을 준다. 포크는 트랜잭션이 올 때만 블록을 만들어서, 오래 쉬었으면 eth_call 은 옛 시각을 본다.
/// 그러면 보내기 전의 모의 실행과 실제 실행이 다른 시각으로 판단한다.
export async function present(): Promise<number> {
  await rpc(RPC_URL, "evm_mine");
  return Number((await publicOf(RPC_URL).getBlock()).timestamp);
}

/// 풀린 계정이 eth_signTypedData_v4 로 서명한다.
export const signAs = (account: Address, data: TypedDataDefinition): Promise<Hex> =>
  createWalletClient({ account, transport: freshHttp(RPC_URL, { timeout: 8000, retryCount: 0 }) }).signTypedData(data as never);

/// EIP-3009 의 TransferWithAuthorization. 사용자가 서명하는 것은 이 여섯 값뿐이다.
export type Authorization = { from: Address; to: Address; value: bigint; validAfter: bigint; validBefore: bigint; nonce: Hex };

export const authorizationData = (jkrw: Address, message: Authorization) => ({
  domain: { name: "Jayverse KRW", version: "1", chainId: CHAIN_ID, verifyingContract: jkrw },
  types: {
    TransferWithAuthorization: [
      { name: "from", type: "address" }, { name: "to", type: "address" }, { name: "value", type: "uint256" },
      { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" },
    ],
  },
  primaryType: "TransferWithAuthorization" as const,
  message,
});

/// 사람이 적은 금액: 원 단위 정수, 1조 원 미만.
export function wonOf(v: unknown): bigint {
  if (!/^[1-9]\d{0,11}$/.test(String(v))) throw new DemoError("amount", "WholeWonOnly");
  return BigInt(String(v));
}
