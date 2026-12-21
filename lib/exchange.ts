// JYVE 거래소 (/live/exchange, 2026-12-20). jayverse-token 의 화면에서 옮겨 왔다.
//
// 체인에 올라간 컨트랙트는 스테이블 쪽을 아직 "Usdc" 로 부르던 소스로 만들었다. 그래서 여기 이름은 소스가 아니라
// 체인에 있는 이름이다. jUSD 라는 이름으로 부르면 없는 함수라 되돌려진다.
import { parseAbi } from "viem";

export const JYVE_DECIMALS = 18;
export const JUSD_DECIMALS = 6;

export const exchangeAbi = parseAbi([
  "function getPrice() view returns (uint256)", // JYVE 하나(1e18)의 jUSD 값, 소수 6자리
  "function jyveReserve() view returns (uint256)",
  "function usdcReserve() view returns (uint256)",
  "function swapUsdcForJyve(uint256 jusdIn, uint256 minJyveOut) returns (uint256)",
  "function swapJyveForUsdc(uint256 jyveIn, uint256 minJusdOut) returns (uint256)",
]);
export const tokenAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
]);

/// 받을 양. 들어온 것의 0.30%는 풀에 남고, 나머지로 두 준비금의 곱을 지킨다(컨트랙트의 getAmountOut 과 같은 식).
export function amountOut(amountIn: bigint, reserveIn: bigint, reserveOut: bigint): bigint {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) return 0n;
  const kept = amountIn * 997n;
  return (kept * reserveOut) / (reserveIn * 1000n + kept);
}
/// 서명하는 사이 값이 움직여도 이보다 적게 받지는 않는다. 견적에서 1%를 뺀 값.
export const atLeast = (quote: bigint) => (quote * 99n) / 100n;
