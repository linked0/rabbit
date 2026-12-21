// jeETH (/live/defi, 2026-12-20). jayverse-defi 의 화면에서 옮겨 왔다. 풀 · 리베이싱 토큰 jeETH · 감싼 토큰 jweETH.
import { parseAbi } from "viem";

export const poolAbi = parseAbi([
  "function deposit() payable returns (uint256)",
  "function requestWithdraw(uint256 shares) returns (uint256)",
  "function claim(uint256 id)",
  "function exchangeRate() view returns (uint256)",
  "function totalPooledETH() view returns (uint256)",
  "function totalShares() view returns (uint256)",
  "function avs() view returns (address)",
  "function WITHDRAW_DELAY() view returns (uint256)",
  "function withdrawQueueLength() view returns (uint256)",
  "function withdrawQueue(uint256) view returns (address user, uint256 ethOwed, uint256 readyAt, bool claimed)",
]);
export const jeEthAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function sharesOf(address) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address, address) view returns (uint256)",
]);
export const jweEthAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function wrap(uint256 jeETHAmount) returns (uint256)",
  "function unwrap(uint256 jweETHAmount) returns (uint256)",
]);

/// 맡긴 ETH 에 주는 지분. 처음 맡기는 사람이 1 ETH = 1 지분으로 눈금을 정하고, 그 뒤로는 맡기기 직전의 비율로 준다(컨트랙트와 같은 식).
export const sharesFor = (eth: bigint, pooled: bigint, shares: bigint) => (shares === 0n ? eth : (eth * shares) / pooled);

// ── 연습용 풀: 체인 없이 숫자만 움직인다. 보상과 손실은 원래 검증인과 AVS 에서 오는 것이라 방문자가 진짜 풀에 일으킬 수 없다. ──
export type Practice = { pooled: number; shares: number; mine: number; last: "start" | "deposit" | "reward" | "slash" };
export type PracticeMove = { type: "deposit" | "reward" | "slash"; eth: number } | { type: "reset" };
export const PRACTICE_START: Practice = { pooled: 10, shares: 10, mine: 0, last: "start" };
export const rateOf = (p: Practice) => p.pooled / p.shares;

export function practice(p: Practice, m: PracticeMove): Practice {
  switch (m.type) {
    case "reset": return PRACTICE_START;
    case "deposit": { const got = m.eth / rateOf(p); return { pooled: p.pooled + m.eth, shares: p.shares + got, mine: p.mine + got, last: "deposit" }; }
    case "reward": return { ...p, pooled: p.pooled + m.eth, last: "reward" };
    case "slash": return p.pooled - m.eth < 1 ? p : { ...p, pooled: p.pooled - m.eth, last: "slash" }; // 풀을 바닥내지 않는다
  }
}
