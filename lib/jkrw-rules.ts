// jKRW 데모의 순수한 규칙: AML 심사, 은행 서명 확인, 감사 기록의 해시 사슬 (2026-12-19). 체인도 데이터베이스도 부르지 않는다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md B3. 테스트: scripts/jkrw-rules.test.mts
import { concat, keccak256, recoverTypedDataAddress, stringToHex, zeroHash, type Address, type Hex } from "viem";

// ── AML 심사 ─────────────────────────────────────────────────────────────────
const LARGE = 10_000_000n; // 원
const DAY = 24 * 3_600_000;
export const BUSY_WINDOW = 10 * 60_000;

export type Verdict = "ALLOW" | "REVIEW" | "DENY";
export type Rule = "sanctioned" | "frozen" | "large" | "new-and-busy" | "none";
/// sentLately: 이 주소가 최근 10분에 이미 보낸 건수(지금 요청은 빼고). ageMs: 주소를 안 지 얼마나 됐는지.
export type Facts = { amount: bigint; sanctioned: boolean; frozen: boolean; ageMs: number; sentLately: number };

export function screen(f: Facts): { verdict: Verdict; rule: Rule } {
  if (f.sanctioned) return { verdict: "DENY", rule: "sanctioned" };
  if (f.frozen) return { verdict: "DENY", rule: "frozen" };
  if (f.amount >= LARGE) return { verdict: "REVIEW", rule: "large" };
  if (f.sentLately + 1 > 5 && f.ageMs < DAY) return { verdict: "REVIEW", rule: "new-and-busy" };
  return { verdict: "ALLOW", rule: "none" };
}

// ── 은행의 잔고 확인서 ────────────────────────────────────────────────────────
export type Statement = { account: string; balance: bigint; asOf: number };

export const statementData = (s: Statement) => ({
  domain: { name: "Jayverse imaginary bank", version: "1" },
  types: { BalanceStatement: [{ name: "account", type: "string" }, { name: "balance", type: "uint256" }, { name: "asOf", type: "uint256" }] },
  primaryType: "BalanceStatement" as const,
  message: { account: s.account, balance: s.balance, asOf: BigInt(s.asOf) },
});

/// 은행이 바로 이 내용에 서명했는지.
export const checkStatement = async (s: Statement, signature: Hex, bank: Address) =>
  (await recoverTypedDataAddress({ ...statementData(s), signature }).catch(() => null)) === bank;

// ── 감사 기록 ────────────────────────────────────────────────────────────────
export type AuditRecord = { seq: number; at: Date; actor: string; action: string; payload: unknown; prevHash: string; hash: string };

/// 정규 JSON: 키를 정렬하고 빈칸을 넣지 않는다. 같은 내용이면 데이터베이스가 키 순서를 바꿔도 글자가 같다.
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
  return JSON.stringify(v);
}

/// keccak256(prevHash ‖ 나머지의 정규 JSON)
export const auditHash = ({ seq, at, actor, action, payload, prevHash }: Omit<AuditRecord, "hash">): Hex =>
  keccak256(concat([prevHash as Hex, stringToHex(canonical({ seq, at: at.toISOString(), actor, action, payload }))]));

export type Verified = { ok: true } | { ok: false; at: number; why: "changed" | "missing" | "anchor" };

/// 첫 기록부터 다시 계산해 처음 어긋난 번호를 찾는다. 모든 해시를 새로 계산해 넣은 경우는 체인에 올려 둔 anchor 가 잡는다.
export function verifyLog(records: AuditRecord[], anchor?: { seq: number; hash: string }): Verified {
  let prev = { seq: 0, hash: zeroHash as string };
  for (const r of records) {
    if (r.seq !== prev.seq + 1) return { ok: false, at: prev.seq + 1, why: "missing" };
    if (r.prevHash !== prev.hash || r.hash !== auditHash(r)) return { ok: false, at: r.seq, why: "changed" };
    prev = r;
  }
  if (anchor?.seq && records[anchor.seq - 1]?.hash !== anchor.hash) return { ok: false, at: anchor.seq, why: "anchor" };
  return { ok: true };
}
