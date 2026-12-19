// N5. 전송 API 와 AML 심사 (2026-12-19). 서명된 전송 요청을 받아 ALLOW · REVIEW · DENY 로 답한다. 명단과 가입일은 모두 가짜다.
// 서명이 맞는지는 보지 않는다. 그건 릴레이어의 일이다.
import type { Address, Hex } from "viem";
import { prisma } from "./db";
import { DemoError, publicOf } from "./demo-local";
import { record } from "./jkrw-audit";
import { contracts, JKRW, RPC_URL, WON, wonOf, type Authorization } from "./jkrw-chain";
import { BUSY_WINDOW, screen } from "./jkrw-rules";
import { WALLETS } from "./jkrw-scenarios";

const DAY = 24 * 3_600_000;
/// 명단에 없는 주소는 처음 보는 주소다.
export const ageOf = (address: string) => (WALLETS.find((w) => w.address === address)?.knownForDays ?? 0) * DAY;

const isFrozen = async (jkrw: Address, account: Address) => publicOf(RPC_URL).readContract({ address: jkrw, abi: JKRW, functionName: "frozen", args: [account] });

export async function screenTransfer(a: Authorization, signature: Hex) {
  if (a.value % WON) throw new DemoError("amount", "WholeWonOnly");
  const amount = wonOf(a.value / WON);
  const { jkrw } = await contracts();
  const [listed, fromFrozen, toFrozen, sentLately] = await Promise.all([
    prisma.jkrwSanction.count({ where: { address: { in: [a.from, a.to] } } }),
    isFrozen(jkrw, a.from),
    isFrozen(jkrw, a.to),
    prisma.jkrwTransfer.count({ where: { from: a.from, status: "SENT", createdAt: { gt: new Date(Date.now() - BUSY_WINDOW) } } }),
  ]);
  const { verdict, rule } = screen({ amount, sanctioned: listed > 0, frozen: fromFrozen || toFrozen, ageMs: ageOf(a.from), sentLately });
  const transfer = await prisma.jkrwTransfer.create({
    data: {
      from: a.from, to: a.to, amount, validAfter: String(a.validAfter), validBefore: String(a.validBefore), nonce: a.nonce, signature,
      verdict, rule, status: verdict === "DENY" ? "DENIED" : "WAITING",
    },
  });
  await record("screening", verdict, { transfer: transfer.id, from: a.from, to: a.to, amount: String(amount), rule });
  return transfer;
}

/// REVIEW 로 기다리던 요청에 대한 운영자의 답.
export async function decideReview(id: string, allow: boolean) {
  const transfer = await prisma.jkrwTransfer.findFirst({ where: { id, verdict: "REVIEW", status: "WAITING" } });
  if (!transfer) throw new DemoError("no-review", "NothingWaiting", 404);
  if (!allow) await prisma.jkrwTransfer.update({ where: { id }, data: { status: "DENIED" } });
  await record("screening", allow ? "operator-allowed" : "operator-denied", { transfer: id });
  return transfer;
}

export const listAddress = (address: Address) => prisma.jkrwSanction.upsert({ where: { address }, create: { address }, update: {} });
export const unlistAddress = (address: Address) => prisma.jkrwSanction.deleteMany({ where: { address } });
