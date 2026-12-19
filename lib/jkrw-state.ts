// jKRW 데모의 세 화면이 읽는 상태 (2026-12-19). 금액은 원 단위 수, 시각은 체인의 초다.
import type { JkrwAudit, JkrwTransfer } from "@prisma/client";
import type { Address } from "viem";
import { prisma } from "./db";
import { publicOf } from "./demo-local";
import { auditHead, lastAnchor } from "./jkrw-audit";
import { bankAccounts, bankRunning, lastStatement, TRUST } from "./jkrw-bank";
import { chainNow, contracts, FEED, ISSUER, JKRW, RELAYER, RPC_URL, WON } from "./jkrw-chain";
import { WALLETS } from "./jkrw-scenarios";

const won = (wei: bigint) => Number(wei / WON);
const WAITING = { verdict: "REVIEW", status: "WAITING" } as const;

const ofJkrw = (jkrw: Address) => ({
  balance: (a: Address) => publicOf(RPC_URL).readContract({ address: jkrw, abi: JKRW, functionName: "balanceOf", args: [a] }),
  frozen: (a: Address) => publicOf(RPC_URL).readContract({ address: jkrw, abi: JKRW, functionName: "frozen", args: [a] }),
});

/// 준비금: 은행의 확인서, 체인의 피드, 발행량, 감사 기록의 앵커. 세 화면이 모두 보여 준다.
async function readReserve() {
  const { jkrw, reserveFeed } = await contracts();
  const c = publicOf(RPC_URL);
  const [now, [, reserve, , updatedAt], supply, accounts, statement, head, anchor] = await Promise.all([
    chainNow(),
    c.readContract({ address: reserveFeed, abi: FEED, functionName: "latestRoundData" }),
    c.readContract({ address: jkrw, abi: JKRW, functionName: "totalSupply" }),
    bankAccounts(), lastStatement(), auditHead(), lastAnchor(),
  ]);
  return {
    jkrw, redemption: ISSUER, now,
    bank: { running: bankRunning(), trust: Number(accounts[TRUST]), asOf: statement?.asOf ?? 0 },
    feed: { reserve: won(reserve), updatedAt: Number(updatedAt), stale: Number(updatedAt) + 3600 < now },
    supply: won(supply),
    audit: { seq: head?.seq ?? 0, hash: head?.hash ?? "", anchor },
  };
}

const transferView = ({ signature: _, nonce: __, ...t }: JkrwTransfer) => ({ ...t, amount: Number(t.amount) });
/// original 은 데모가 일부러 고친 기록에만 있다.
const recordView = ({ original, ...r }: JkrwAudit) => ({ ...r, edited: original !== null });

/// 테스트 페이지와 준비금 공시 페이지.
export async function readState() {
  const reserve = await readReserve();
  const { balance, frozen } = ofJkrw(reserve.jkrw);
  const accounts = await bankAccounts();
  const [wallets, relayerSent, transfers, records, sanctions, mintsWaiting, reviewsWaiting] = await Promise.all([
    Promise.all(WALLETS.map(async ({ address }) => ({ address, jkrw: won(await balance(address)), won: Number(accounts[address]), frozen: await frozen(address) }))),
    publicOf(RPC_URL).getTransactionCount({ address: RELAYER }),
    prisma.jkrwTransfer.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.jkrwAudit.findMany({ orderBy: { seq: "desc" }, take: 12 }),
    prisma.jkrwSanction.findMany(),
    prisma.jkrwMintRequest.count({ where: { txHash: null } }),
    prisma.jkrwTransfer.count({ where: WAITING }),
  ]);
  return {
    ...reserve, wallets, relayerSent, transfers: transfers.map(transferView), records: records.map(recordView),
    sanctions: sanctions.map((s) => s.address), mintsWaiting, reviewsWaiting,
  };
}

/// 운영 콘솔. 소유자만 읽는다.
export async function readConsole() {
  const reserve = await readReserve();
  const [mints, reviews, records, sanctions, froze] = await Promise.all([
    prisma.jkrwMintRequest.findMany({ where: { txHash: null }, orderBy: { createdAt: "asc" } }),
    prisma.jkrwTransfer.findMany({ where: WAITING, orderBy: { createdAt: "asc" } }),
    prisma.jkrwAudit.findMany({ orderBy: { seq: "desc" }, take: 40 }),
    prisma.jkrwSanction.findMany(),
    prisma.jkrwAudit.findMany({ where: { action: "froze" } }),
  ]);
  // 컨트랙트는 동결된 주소의 목록을 주지 않는다. 동결한 적이 있는 주소를 기록에서 찾아, 지금도 묶여 있는지 컨트랙트에 묻는다.
  const once = [...new Set(froze.map((r) => (r.payload as { account: Address }).account))];
  const still = await Promise.all(once.map(ofJkrw(reserve.jkrw).frozen));
  return {
    ...reserve, mints: mints.map((m) => ({ ...m, amount: Number(m.amount) })), reviews: reviews.map(transferView), records: records.map(recordView),
    sanctions: sanctions.map((s) => s.address), frozen: once.filter((_, i) => still[i]),
  };
}

/// 화면이 받는 모양: JSON 을 지나면 날짜는 글자가 된다.
type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
export type JkrwState = Json<Awaited<ReturnType<typeof readState>>>;
export type JkrwConsole = Json<Awaited<ReturnType<typeof readConsole>>>;
