// N7. 해시로 이어진 감사 기록 (2026-12-19). 가상 서버들이 한 일을 하나씩 덧붙이고, 마지막 해시를 체인에 올려 둔다.
import { Prisma } from "@prisma/client";
import { zeroHash, type Hex } from "viem";
import { prisma } from "./db";
import { DemoError, publicOf, write } from "./demo-local";
import { ANCHOR, contracts, ISSUER, RPC_URL } from "./jkrw-chain";
import { auditHash, verifyLog } from "./jkrw-rules";

export type Actor = "bank" | "oracle" | "issuer" | "screening" | "relayer";

export const auditHead = () => prisma.jkrwAudit.findFirst({ orderBy: { seq: "desc" } });

/// 기록 하나를 덧붙인다. 값은 문자열이나 정수만 쓴다: 데이터베이스에 다녀와도 정규 JSON 이 같아야 한다.
export async function record(actor: Actor, action: string, payload: Record<string, string | number>) {
  const last = await auditHead();
  const r = { seq: (last?.seq ?? 0) + 1, at: new Date(), actor, action, payload, prevHash: last?.hash ?? zeroHash };
  await prisma.jkrwAudit.create({ data: { ...r, hash: auditHash(r) } });
}

export async function lastAnchor() {
  const { auditAnchor } = await contracts();
  const [seq, hash, at] = await publicOf(RPC_URL).readContract({ address: auditAnchor, abi: ANCHOR, functionName: "last" });
  return { seq: Number(seq), hash, at: Number(at) };
}

/// 마지막 기록의 해시를 체인에 올린다. 발행과 동결 때마다, 그리고 적어도 하루에 한 번.
export async function anchorHead() {
  const [{ auditAnchor }, last, anchored] = await Promise.all([contracts(), auditHead(), lastAnchor()]);
  if (!last || last.seq === anchored.seq) return;
  // 가스를 적어 준다. 컨트랙트가 시각을 저장하므로, 앞의 앵커와 같은 초에 어림한 가스는 다음 초에 실행되면 모자란다.
  await write(RPC_URL, { from: ISSUER, address: auditAnchor, abi: ANCHOR, functionName: "anchor", args: [BigInt(last.seq), last.hash as Hex], gas: 200_000n });
}

/// 검증: 처음부터 해시를 다시 계산하고, 체인에 올려 둔 해시와 맞춰 본다.
export async function verifyAudit() {
  const [records, anchored] = await Promise.all([prisma.jkrwAudit.findMany({ orderBy: { seq: "asc" } }), lastAnchor()]);
  return { ...verifyLog(records, anchored), records: records.length, anchored: anchored.seq };
}

/// 데모용: 누군가 데이터베이스에서 기록의 금액을 고친 것처럼 만든다. 원본은 옆에 두고 restoreRecords 가 되돌린다.
export async function editRecord(seq: number) {
  const r = await prisma.jkrwAudit.findUnique({ where: { seq } });
  if (!r) throw new DemoError("no-record", `there is no record #${seq}`, 404);
  await prisma.jkrwAudit.update({
    where: { seq },
    data: { payload: { ...(r.payload as object), amount: "999999999" }, original: (r.original ?? r.payload) as Prisma.InputJsonValue },
  });
}

export async function restoreRecords() {
  for (const r of await prisma.jkrwAudit.findMany({ where: { original: { not: Prisma.DbNull } } }))
    await prisma.jkrwAudit.update({ where: { seq: r.seq }, data: { payload: r.original as Prisma.InputJsonValue, original: Prisma.DbNull } });
}
