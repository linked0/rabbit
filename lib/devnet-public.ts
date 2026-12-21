// 데브넷(313370)의 공개 값들 — 서버와 브라우저가 같이 쓴다 (2026-12-20).
export const DEVNET_ID = 313370;
export const DEVNET_PUBLIC_URL = "https://devnet.jaylabs.xyz";
/// 이 사이트 안에서 블록, 트랜잭션, 주소를 보는 화면. /block/<번호>, /tx/<해시>, /address/<주소> 가 붙는다.
export const DEVNET_PAGES = "/live/chains/devnet";

/// 지갑에 데브넷을 추가할 때 건네는 값. 탐색기 주소는 지갑 안에서만 쓰이고, 사이트의 링크는 DEVNET_PAGES 로 간다.
export const DEVNET_FOR_WALLET = {
  chainId: `0x${DEVNET_ID.toString(16)}`,
  chainName: "Jayverse Devnet",
  nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: [`${DEVNET_PUBLIC_URL}/rpc`],
  blockExplorerUrls: ["https://explorer.devnet.jaylabs.xyz"],
};

/// 검색 칸에 넣은 것이 무엇인지에 따라 볼 화면. 알아볼 수 없으면 null.
export function devnetPage(q: string): string | null {
  const v = q.trim();
  if (/^\d{1,15}$/.test(v)) return `${DEVNET_PAGES}/block/${Number(v)}`;
  if (/^0x[0-9a-fA-F]{64}$/.test(v)) return `${DEVNET_PAGES}/tx/${v}`;
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) return `${DEVNET_PAGES}/address/${v}`;
  return null;
}
