// N2. 가상의 은행 · 신탁 (2026-12-19). 원화 계좌는 데이터베이스의 숫자뿐이고 진짜 돈은 없다. 서명은 진짜다.
import { randomBytes } from "node:crypto";
import type { Address } from "viem";
import { prisma } from "./db";
import { DemoError } from "./demo-local";
import { record } from "./jkrw-audit";
import { BANK, present, signAs } from "./jkrw-chain";
import { statementData } from "./jkrw-rules";
import { WALLETS } from "./jkrw-scenarios";

export const TRUST = "TRUST"; // 발행사의 신탁 계좌
const OPENING = 100_000_000n; // 데모 사용자가 처음 가진 가짜 원화
const HOUR = 3600;

/// 켜짐과 멈춤은 서버 프로세스의 상태다. rabbit 을 다시 켜면 은행도 켜진다.
const server = ((globalThis as { jkrwBank?: { running: boolean } }).jkrwBank ??= { running: true });
export const bankRunning = () => server.running;

/// 모든 계좌의 잔고. 처음 부를 때 계좌를 연다.
export async function bankAccounts(): Promise<Record<string, bigint>> {
  await prisma.jkrwBankAccount.createMany({ data: [{ id: TRUST, balance: 0n }, ...WALLETS.map((w) => ({ id: w.address, balance: OPENING }))], skipDuplicates: true });
  return Object.fromEntries((await prisma.jkrwBankAccount.findMany()).map((a) => [a.id, a.balance]));
}

/// 사용자의 원화 계좌에서 신탁 계좌로. 참조 코드가 붙는다.
export async function takeDeposit(wallet: Address, amount: bigint) {
  if (!server.running) throw new DemoError("bank-stopped", "BankStopped");
  if (((await bankAccounts())[wallet] ?? 0n) < amount) throw new DemoError("no-won", "NotEnoughWon");
  const entry = await move("DEPOSIT", wallet, amount);
  await record("bank", "deposit", { ref: entry.ref, wallet, amount: String(amount) });
  return entry;
}

/// 상환: 신탁 계좌에서 사용자의 원화 계좌로.
export async function payOut(wallet: Address, amount: bigint) {
  const entry = await move("PAYOUT", wallet, amount);
  await record("bank", "payout", { ref: entry.ref, wallet, amount: String(amount) });
}

async function move(kind: "DEPOSIT" | "PAYOUT", wallet: Address, amount: bigint) {
  const toTrust = kind === "DEPOSIT" ? amount : -amount;
  const [entry] = await prisma.$transaction([
    prisma.jkrwBankEntry.create({ data: { ref: `JK-${randomBytes(4).toString("hex").toUpperCase()}`, kind, wallet, amount } }),
    prisma.jkrwBankAccount.update({ where: { id: TRUST }, data: { balance: { increment: toTrust } } }),
    prisma.jkrwBankAccount.update({ where: { id: wallet }, data: { balance: { increment: -toTrust } } }),
  ]);
  return entry;
}

export const lastStatement = () => prisma.jkrwStatement.findFirst({ orderBy: { id: "desc" } });

/// 신탁 잔고에 서명한다. 잔고가 바뀔 때마다, 그리고 10분마다.
export async function signStatement(secondsAgo = 0) {
  const statement = { account: TRUST, balance: (await bankAccounts())[TRUST], asOf: (await present()) - secondsAgo };
  const signature = await signAs(BANK, statementData(statement));
  await prisma.jkrwStatement.create({ data: { ...statement, signature } });
  await record("bank", "statement", { balance: String(statement.balance), asOf: statement.asOf });
}

/// 은행을 멈춘다. 데모는 한 시간을 기다릴 수 없고 체인의 시계도 건드리지 않으므로, 멈추기 전 마지막 확인서의 날짜를 61분 전으로 적는다.
export async function stopBank() {
  if (!server.running) return;
  await signStatement(HOUR + 60);
  server.running = false;
}

export async function startBank() {
  server.running = true;
  await signStatement();
}
