// N6. 서명 전송 릴레이어 (2026-12-19). 전송 API 만 부른다(라우트가 없다). 서명한 내용과 요청이 같은지, 논스가 새것인지, 지금이 유효 시간 안인지
// 확인한 다음 자기 가스로 transferWithAuthorization 을 보낸다. 사용자에게는 ETH 가 필요 없다.
import type { JkrwTransfer } from "@prisma/client";
import { recoverTypedDataAddress, type Address, type Hex } from "viem";
import { prisma } from "./db";
import { publicOf, revertName, write } from "./demo-local";
import { record } from "./jkrw-audit";
import { authorizationData, contracts, JKRW, present, RELAYER, RPC_URL, WON, type Authorization } from "./jkrw-chain";

export async function relay(t: JkrwTransfer): Promise<JkrwTransfer> {
  const { jkrw } = await contracts();
  const a: Authorization = {
    from: t.from as Address, to: t.to as Address, value: t.amount * WON,
    validAfter: BigInt(t.validAfter), validBefore: BigInt(t.validBefore), nonce: t.nonce as Hex,
  };
  const now = BigInt(await present());
  const reason = await refusal(jkrw, a, t.signature as Hex, now);
  if (reason) return refuse(t.id, reason);
  try {
    const { transactionHash: tx } = await write(RPC_URL, {
      from: RELAYER, address: jkrw, abi: JKRW, functionName: "transferWithAuthorization",
      args: [a.from, a.to, a.value, a.validAfter, a.validBefore, a.nonce, t.signature],
    });
    await record("relayer", "sent", { transfer: t.id, tx });
    return prisma.jkrwTransfer.update({ where: { id: t.id }, data: { status: "SENT", txHash: tx } });
  } catch (e) {
    const name = revertName(e); // 잔고 부족이나 그사이의 동결은 컨트랙트가 막는다
    if (!name) throw e;
    return refuse(t.id, name);
  }
}

async function refusal(jkrw: Address, a: Authorization, signature: Hex, now: bigint): Promise<string | null> {
  // 서명은 여섯 값 전부에 걸린다. 금액이나 받는 사람, 유효 시간이 하나라도 다르면 다른 주소가 나온다.
  const signer = await recoverTypedDataAddress({ ...authorizationData(jkrw, a), signature }).catch(() => null);
  if (signer !== a.from) return "SignatureMismatch";
  if (await publicOf(RPC_URL).readContract({ address: jkrw, abi: JKRW, functionName: "authorizationState", args: [a.from, a.nonce] })) return "NonceUsed";
  if (now <= a.validAfter || now >= a.validBefore) return "WindowClosed";
  return null;
}

async function refuse(id: string, reason: string) {
  await record("relayer", "refused", { transfer: id, reason });
  return prisma.jkrwTransfer.update({ where: { id }, data: { status: "REFUSED", reason } });
}
