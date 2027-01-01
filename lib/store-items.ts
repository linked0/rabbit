import { parseAbi } from "viem";

// Jayverse Store — 브라우저와 서버가 같이 쓰는 부분: 상품 설명, 컨트랙트 ABI, 화면이 받는 모양 (2026-12-15, ST3).
// 계획: alice docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md. 컨트랙트: jayverse-token/contracts/src/JayverseStore.sol.
// 체인을 읽는 코드는 lib/store-chain.ts (서버 전용).

/** 파는 물건. 가격과 재고의 정본은 체인이다. 아래 숫자 셋은 체인에 닿지 않을 때의 가격 표시와, 시나리오 패널의
 *  「할인 시작」·「할인 끝」·「다시 채우기」가 쓴다(app/api/agent/scenario). */
export const CARROT = {
  id: 1,
  ko: "황금 당근",
  en: "Golden Carrot",
  aboutKo: "수량이 정해진 수집품입니다. NFT 시장이 할인하면 가격이 내려갑니다.",
  aboutEn: "A collectible in limited supply. The price drops when the NFT Market runs a sale.",
  regularPrice: "5",
  salePrice: "3",
  openingStock: 100,
} as const;

export const STORE_ABI = parseAbi([
  "function token() view returns (address)",
  "function items(uint256 id) view returns (uint128 price, uint64 stock, bool active)",
  "function balanceOf(address account, uint256 id) view returns (uint256)",
  "function buy(uint256 id, uint256 quantity, uint256 maxPrice)",
  "event Bought(address indexed buyer, uint256 indexed id, uint256 quantity, uint256 paid)",
  "error ERC1155InvalidReceiver(address receiver)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
]);

export const JUSD_ABI = parseAbi([
  "function symbol() view returns (string)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
  "function mint(address to, uint256 amount)", // 시험용 토큰이라 누구나 발행할 수 있다
]);

export const JUSD_DECIMALS = 6;

/** 사람이 읽는 금액. 보통은 소수점 아래 둘째 자리까지, 그보다 잘면 전부 보인다 — "3.00 은 한도 3.00 보다 비싸다"가 되지 않게. */
export const showJusd = (x: number) => (Number(x.toFixed(JUSD_DECIMALS)) === Number(x.toFixed(2)) ? x.toFixed(2) : String(Number(x.toFixed(JUSD_DECIMALS))));

/** 규칙의 가격 한도로 쓸 수 없는 값이면 그 이유. 토큰이 소수점 아래 6자리라 그보다 잘게는 정할 수 없다. */
export const limitFault = (x: unknown) =>
  typeof x === "number" && x > 0 && x < 10_000 && Number(x.toFixed(JUSD_DECIMALS)) === x
    ? null
    : "limit must be a number above 0 and under 10000, with at most 6 decimals";

/** 지갑 주인 쪽 숫자. 금액은 전부 토큰 최소 단위의 문자열이다 — JSON 은 bigint 를 싣지 못한다. */
export type Buyer = {
  address: string;
  carrots: string;
  jusd: string;
  /** 스토어가 이 지갑에서 가져가도 되는 금액. 쇼핑 에이전트의 예산도, 손으로 사는 것도 이 하나를 같이 쓴다. */
  allowance: string;
  hasGas: boolean;
};

/** cloud: 배포된 사이트 · unset: 주소가 .env 에 없음 · unreachable: 체인이 답하지 않음 · missing: 그 주소에 스토어가 없음 */
export type StoreOff = "cloud" | "unset" | "unreachable" | "missing";

export type StoreView =
  | {
      ok: true;
      chainId: number;
      store: `0x${string}`;
      token: `0x${string}`;
      /** 토큰이 체인에서 스스로 대는 이름. 포크의 것은 옛 빌드라 "USDC" 라고 답한다. */
      symbol: string;
      price: string;
      stock: string;
      active: boolean;
      buyer: Buyer | null;
    }
  | { ok: false; reason: StoreOff };
