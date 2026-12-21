// 진짜 Sepolia 를 쓰는 화면들(/live/exchange, /live/defi, /live/wallet)이 함께 쓰는 주소와 읽기 (2026-12-20).
// 주소는 공개된 배포 기록이다. 이 체인은 시험용이고 여기 토큰에는 값이 없다.
import { createPublicClient, formatUnits, http } from "viem";
import { sepolia } from "viem/chains";

export const SEPOLIA = sepolia;
export const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
export const SEPOLIA_SCAN = "https://sepolia.etherscan.io";
/// 가스로 낼 시험용 ETH 를 주는 곳. 우리가 운영하지 않는다.
export const SEPOLIA_FAUCET = "https://cloud.google.com/application/web3/faucet/ethereum/sepolia";

/// 지갑 없이도 보이는 값은 모두 이것으로 읽는다. 한 번에 여러 값을 묻는 화면이 많아 묶어서 보낸다.
export const sepoliaRead = createPublicClient({ chain: sepolia, batch: { multicall: true }, transport: http(SEPOLIA_RPC, { timeout: 10_000, retryCount: 1 }) });

/// 거래소의 세 컨트랙트. 이 jUSD 는 Verex 나 스토어가 쓰는 jUSD 와 다른 토큰이다(체인이 다르다).
export const EXCHANGE = "0x4E6998F799C596De11c4C45F80f936e998D472C9";
export const JYVE = "0x93FBd42d6EFb51C82618842672CcdDAbfEedB3C4";
export const JUSD = "0x97312A2C12eaf86acb3263B328E292B226ac30e5";

/// DeFi 의 세 컨트랙트.
export const POOL = "0xf959d7c9287432b73ac5afa0e367a2d3895ef0bc";
export const JEETH = "0x5cdb61bbeb1251637811776dc336df5ae6893ce6";
export const JWEETH = "0x58f7aaecd0375dab40118619592d490011dcc70c";

/// 사람이 읽을 숫자. 작은 값이 0 으로 보이지 않게, 자릿수 아래의 값은 "<0.0001" 처럼 적는다.
export function amountText(v: bigint, decimals: number, digits = 4): string {
  const n = Number(formatUnits(v, decimals));
  const least = 10 ** -digits;
  if (n > 0 && n < least) return `<${least.toFixed(digits)}`;
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}
export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
