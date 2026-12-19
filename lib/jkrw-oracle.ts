// N3. 준비금 오라클 (2026-12-19). 은행이 서명한 마지막 확인서를 읽고, 서명을 확인하고, 피드 컨트랙트에 올린다.
// 피드의 updatedAt 은 올린 시각이 아니라 은행이 서명한 시각이다. 그래서 은행이 멈추면 피드는 저절로 오래된 값이 된다.
import type { Hex } from "viem";
import { DemoError, write } from "./demo-local";
import { record } from "./jkrw-audit";
import { lastStatement } from "./jkrw-bank";
import { BANK, contracts, FEED, RPC_URL, WON } from "./jkrw-chain";
import { checkStatement } from "./jkrw-rules";

export async function postReserve() {
  const s = await lastStatement();
  if (!s || !(await checkStatement(s, s.signature as Hex, BANK))) throw new DemoError("bad-statement", "the bank's statement isn't signed by the bank");
  const { reserveFeed } = await contracts();
  const r = await write(RPC_URL, { from: BANK, address: reserveFeed, abi: FEED, functionName: "post", args: [s.balance * WON, BigInt(s.asOf)] });
  await record("oracle", "reserve", { balance: String(s.balance), asOf: s.asOf, tx: r.transactionHash });
}
