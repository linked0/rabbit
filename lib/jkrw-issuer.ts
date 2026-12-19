// N4. 발행사의 백오피스 (2026-12-19): 발행 요청과 승인, 상환 소각, 동결. 발행이 되는지는 컨트랙트가 정한다(준비금, 기한, 한도).
import type { Address } from "viem";
import { prisma } from "./db";
import { DemoError, revertName, write } from "./demo-local";
import { record } from "./jkrw-audit";
import { contracts, ISSUER, JKRW, present, RPC_URL, WON } from "./jkrw-chain";

/// 은행의 "입금 확인" 알림. 발행 요청이 생기고 운영자의 승인을 기다린다.
export async function depositConfirmed({ ref, wallet, amount }: { ref: string; wallet: string; amount: bigint }) {
  await prisma.jkrwMintRequest.create({ data: { ref, wallet, amount } });
  await record("issuer", "mint-requested", { ref, wallet, amount: String(amount) });
}

/// 운영자의 승인 → mint. 컨트랙트가 거절하면 요청은 남고, 이유를 기록한 다음 그대로 던진다.
export async function approveMint(ref: string) {
  const request = await prisma.jkrwMintRequest.findUnique({ where: { ref } });
  if (!request || request.txHash) throw new DemoError("no-request", "NothingWaiting", 404);
  await present(); // 피드가 오래됐는지는 지금 시각으로 재야 한다
  const { wallet, amount } = request;
  try {
    const { transactionHash: tx } = await issuerCall("mint", [wallet as Address, amount * WON]);
    await prisma.jkrwMintRequest.update({ where: { ref }, data: { txHash: tx } });
    await record("issuer", "minted", { ref, wallet, amount: String(amount), tx });
  } catch (e) {
    const reason = revertName(e);
    if (reason) await record("issuer", "mint-refused", { ref, amount: String(amount), reason });
    throw e;
  }
}

/// 상환 주소로 들어온 jKRW 를 소각한다.
export async function burnRedeemed(wallet: string, amount: bigint) {
  const { transactionHash: tx } = await issuerCall("burn", [amount * WON]);
  await record("issuer", "burned", { wallet, amount: String(amount), tx });
}

export async function setFrozen(account: Address, frozen: boolean) {
  const { transactionHash: tx } = await issuerCall(frozen ? "freeze" : "unfreeze", [account]);
  await record("issuer", frozen ? "froze" : "unfroze", { account, tx });
}

async function issuerCall(functionName: string, args: unknown[]) {
  const { jkrw } = await contracts();
  return write(RPC_URL, { from: ISSUER, address: jkrw, abi: JKRW, functionName, args });
}
