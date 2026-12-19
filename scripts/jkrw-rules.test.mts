// Tests for lib/jkrw-rules.ts: the screening rules, the bank statement's signature and the audit chain (2026-12-19).
// No chain, no database.   npx tsx --test scripts/jkrw-rules.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { zeroHash } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { auditHash, canonical, checkStatement, screen, statementData, verifyLog, type AuditRecord } from "../lib/jkrw-rules.ts";

const HOUR = 3_600_000;
const calm = { amount: 50_000n, sanctioned: false, frozen: false, ageMs: 400 * 24 * HOUR, sentLately: 0 };

test("an ordinary transfer is allowed", () => {
  assert.deepEqual(screen(calm), { verdict: "ALLOW", rule: "none" });
});

test("a listed or frozen address is denied, whatever the amount", () => {
  assert.deepEqual(screen({ ...calm, amount: 1n, sanctioned: true }), { verdict: "DENY", rule: "sanctioned" });
  assert.deepEqual(screen({ ...calm, amount: 10_000_000n, frozen: true }), { verdict: "DENY", rule: "frozen" });
});

test("10,000,000 won is reviewed, one won less is not", () => {
  assert.deepEqual(screen({ ...calm, amount: 10_000_000n }), { verdict: "REVIEW", rule: "large" });
  assert.equal(screen({ ...calm, amount: 9_999_999n }).verdict, "ALLOW");
});

test("the sixth transfer in ten minutes is reviewed, but only from an address less than a day old", () => {
  const young = { ...calm, ageMs: 24 * HOUR - 1 };
  assert.equal(screen({ ...young, sentLately: 4 }).verdict, "ALLOW"); // the fifth
  assert.deepEqual(screen({ ...young, sentLately: 5 }), { verdict: "REVIEW", rule: "new-and-busy" });
  assert.equal(screen({ ...young, ageMs: 24 * HOUR, sentLately: 5 }).verdict, "ALLOW");
});

test("the oracle takes only what the bank signed", async () => {
  const [bank, other] = [privateKeyToAccount(generatePrivateKey()), privateKeyToAccount(generatePrivateKey())];
  const statement = { account: "TRUST", balance: 50_000n, asOf: 1_800_000_000 };
  const signature = await bank.signTypedData(statementData(statement));
  assert.equal(await checkStatement(statement, signature, bank.address), true);
  assert.equal(await checkStatement({ ...statement, balance: 50_001n }, signature, bank.address), false);
  assert.equal(await checkStatement({ ...statement, asOf: statement.asOf + 1 }, signature, bank.address), false);
  assert.equal(await checkStatement(statement, await other.signTypedData(statementData(statement)), bank.address), false);
  assert.equal(await checkStatement(statement, "0x1234", bank.address), false);
});

test("the canonical form doesn't depend on key order", () => {
  const a = canonical({ b: "2", a: { d: [1, "x"], c: null } });
  assert.equal(a, '{"a":{"c":null,"d":[1,"x"]},"b":"2"}');
  assert.equal(a, canonical({ a: { c: null, d: [1, "x"] }, b: "2" }));
  assert.equal(canonical("₩\"\n"), JSON.stringify("₩\"\n"));
});

function log(n: number): AuditRecord[] {
  const records: AuditRecord[] = [];
  for (let seq = 1; seq <= n; seq++) {
    const r = { seq, at: new Date(1_800_000_000_000 + seq), actor: "bank", action: "deposit", payload: { ref: `D-${seq}`, amount: "50000" }, prevHash: records.at(-1)?.hash ?? zeroHash };
    records.push({ ...r, hash: auditHash(r) });
  }
  return records;
}

test("a changed record breaks the chain at that record, and putting it back mends it", () => {
  const records = log(6);
  const anchor = { seq: 5, hash: records[4].hash };
  assert.deepEqual(verifyLog(records, anchor), { ok: true });
  for (const r of records) {
    const original = r.payload;
    r.payload = { ...(original as object), amount: "999999999" };
    assert.deepEqual(verifyLog(records, anchor), { ok: false, at: r.seq, why: "changed" });
    r.payload = original;
    assert.deepEqual(verifyLog(records, anchor), { ok: true });
  }
});

test("every field is covered: number, time, actor, action and the link to the record before", () => {
  const changes: Partial<AuditRecord>[] = [{ at: new Date(0) }, { actor: "issuer" }, { action: "payout" }, { prevHash: `0x${"11".repeat(32)}` }];
  for (const change of changes) {
    const records = log(4);
    Object.assign(records[2], change);
    assert.deepEqual(verifyLog(records), { ok: false, at: 3, why: "changed" });
  }
});

test("a deleted record is named by its number", () => {
  const records = log(4);
  records.splice(1, 1);
  assert.deepEqual(verifyLog(records), { ok: false, at: 2, why: "missing" });
});

test("recomputing every hash after the change still doesn't match the anchor", () => {
  const records = log(4);
  const anchor = { seq: 4, hash: records[3].hash };
  records[1].payload = { amount: "999999999" };
  records.forEach((r, i) => { r.prevHash = records[i - 1]?.hash ?? zeroHash; r.hash = auditHash(r); });
  assert.deepEqual(verifyLog(records), { ok: true });
  assert.deepEqual(verifyLog(records, anchor), { ok: false, at: 4, why: "anchor" });
});

test("cutting the end of the log off doesn't match the anchor either", () => {
  const records = log(4);
  const anchor = { seq: 4, hash: records[3].hash };
  assert.deepEqual(verifyLog(records.slice(0, 3), anchor), { ok: false, at: 4, why: "anchor" });
});
