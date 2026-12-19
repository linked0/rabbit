// jKRW 데모의 여덟 시나리오를 실제로 돌리는 곳 (2026-12-19, 계획의 B8). 승인과 심사는 운영자 몫을 서버가 대신한다.
// 검사는 모두 체인이나 데이터베이스에서 읽은 전후 값을 비교한다. 거절은 기대한 이유일 때만 통과다.
// 시나리오마다 필요한 잔고를 스스로 마련하고, 멈춘 은행과 고친 기록은 되돌려 놓는다. 그래서 순서도 횟수도 상관없다.
import type { JkrwTransfer } from "@prisma/client";
import { getAddress, keccak256, slice, stringToHex, type Address, type Hex } from "viem";
import { prisma } from "./db";
import { DemoError, publicOf, revertName } from "./demo-local";
import { bi, resultOf, type Check, type ScenarioResult } from "./demo-scenarios";
import { editRecord, lastAnchor, restoreRecords, verifyAudit } from "./jkrw-audit";
import { bankAccounts, lastStatement, TRUST } from "./jkrw-bank";
import { BANK, contracts, FEED, JKRW, RELAYER, RPC_URL, WON, type Authorization } from "./jkrw-chain";
import { approve, decide, deposit, signTransfer, start, stop, transfer } from "./jkrw-flow";
import { checkStatement } from "./jkrw-rules";
import { WALLETS } from "./jkrw-scenarios";
import { listAddress } from "./jkrw-screening";

const [MINJI, JUNHO] = WALLETS.map((w) => w.address);
const AMOUNT = 50_000n;
const LARGE = 10_000_000n;
/// 가상의 제재 대상. 글자를 해시해 만든 주소라 주인이 없다.
const LISTED = getAddress(slice(keccak256(stringToHex("jKRW demo: imaginary sanctioned address")), 12));

const won = (n: bigint | number) => `₩${n.toLocaleString("en-US")}`;
const check = (ok: boolean, en: string, ko: string, detail?: string): Check => ({ ok, label: bi(en, ko), detail });

/// 체인의 잔고, 발행량, 트랜잭션 수.
async function look() {
  const { jkrw, reserveFeed } = await contracts();
  const c = publicOf(RPC_URL);
  const balance = (a: Address) => c.readContract({ address: jkrw, abi: JKRW, functionName: "balanceOf", args: [a] });
  const [supply, minji, junho, listed, round, eth, userTxs, relayerTxs, block] = await Promise.all([
    c.readContract({ address: jkrw, abi: JKRW, functionName: "totalSupply" }), balance(MINJI), balance(JUNHO), balance(LISTED),
    c.readContract({ address: reserveFeed, abi: FEED, functionName: "latestRoundData" }),
    c.getBalance({ address: MINJI }), c.getTransactionCount({ address: MINJI }), c.getTransactionCount({ address: RELAYER }), c.getBlock(),
  ]);
  return { supply: supply / WON, minji: minji / WON, junho: junho / WON, listed: listed / WON, reserve: round[1] / WON, updatedAt: Number(round[3]), eth, userTxs, relayerTxs, now: Number(block.timestamp) };
}

const nonceUsed = async (a: Authorization) =>
  publicOf(RPC_URL).readContract({ address: (await contracts()).jkrw, abi: JKRW, functionName: "authorizationState", args: [a.from, a.nonce] });

/// 민지의 지갑에 amount 가 없으면 입금하고 발행해 둔다. 원화 계좌가 비면 가짜 원화를 채운다.
async function fund(amount: bigint) {
  if ((await look()).minji < amount) await approve(await enoughWonAndDeposit(amount));
}
async function enoughWonAndDeposit(amount: bigint): Promise<string> {
  if ((await bankAccounts())[MINJI] < amount) await prisma.jkrwBankAccount.update({ where: { id: MINJI }, data: { balance: { increment: 100_000_000n } } });
  return deposit(MINJI, amount);
}

const was = (t: JkrwTransfer) => [t.verdict, t.status, t.reason].filter(Boolean).join(" · ");

export async function runJkrw(id: string): Promise<ScenarioResult> {
  const scenario = SCENARIOS[id];
  if (!scenario) throw new DemoError("scenario", "no such scenario", 404);
  await restoreRecords();
  await start(); // 은행이 켜져 있고 피드가 새것인 데서 시작한다
  return resultOf(await scenario());
}

const SCENARIOS: Record<string, () => Promise<Check[]>> = {
  async "1"() {
    const [before, trustBefore] = [await look(), (await bankAccounts())[TRUST]];
    const ref = await enoughWonAndDeposit(AMOUNT);
    const [paid, trust, statement] = [await look(), (await bankAccounts())[TRUST], (await lastStatement())!];
    await approve(ref);
    const [after, anchor] = [await look(), await lastAnchor()];
    const minted = await prisma.jkrwAudit.findFirst({ where: { action: "minted" }, orderBy: { seq: "desc" } });
    return [
      check(trust - trustBefore === AMOUNT, "The trust account grew by the deposit", "신탁 계좌가 입금만큼 늘었다", `${won(trustBefore)} → ${won(trust)}`),
      check(statement.balance === trust && (await checkStatement(statement, statement.signature as Hex, BANK)), "The bank signed a statement of that balance", "은행이 그 잔고에 서명했다", won(statement.balance)),
      check(paid.reserve === trust && paid.updatedAt === statement.asOf, "The oracle posted the same balance to the feed", "오라클이 같은 잔고를 피드에 올렸다", won(paid.reserve)),
      check(paid.supply === before.supply, "Nothing was minted before the approval", "승인 전에는 아무것도 발행되지 않았다", won(paid.supply)),
      check(after.minji - before.minji === AMOUNT && after.supply - before.supply === AMOUNT, "After the approval the wallet has 50,000 more jKRW", "승인한 뒤 지갑에 50,000 jKRW가 늘었다", `${won(before.minji)} → ${won(after.minji)}`),
      check(anchor.seq === minted?.seq && anchor.hash === minted.hash, "The audit log's last hash is on the chain", "감사 기록의 마지막 해시가 체인에 올라갔다", `#${anchor.seq}`),
    ];
  },

  async "2"() {
    await fund(AMOUNT);
    const ref = await enoughWonAndDeposit(AMOUNT);
    const before = await look();
    let stopped: Awaited<ReturnType<typeof look>>, reason: string | null = null, sent: JkrwTransfer, after: typeof before;
    try {
      await stop();
      await approve(ref).catch((e) => { reason = revertName(e); if (!reason) throw e; });
      stopped = await look();
      const s = await signTransfer(MINJI, JUNHO, AMOUNT);
      sent = await transfer(s.authorization, s.signature);
      after = await look();
    } finally {
      await start();
    }
    if (reason) await approve(ref);
    const again = await look();
    const age = Math.floor((stopped.now - stopped.updatedAt) / 60);
    return [
      check(stopped.now - stopped.updatedAt > 3600, "The feed's answer is more than an hour old", "피드의 값이 한 시간보다 오래됐다", `${age} min`),
      check(reason === "StaleReserve" && stopped.supply === before.supply, "The contract refused to mint", "컨트랙트가 발행을 거절했다", reason ?? "minted"),
      check(sent.status === "SENT" && after.junho - before.junho === AMOUNT, "A transfer still went through", "전송은 그대로 됐다", `${won(before.junho)} → ${won(after.junho)}`),
      check(again.supply - before.supply === AMOUNT, "The bank started again and the same request was minted", "은행을 다시 켜자 같은 요청이 발행됐다", `${won(before.supply)} → ${won(again.supply)}`),
    ];
  },

  async "3"() {
    await fund(AMOUNT);
    const before = await look();
    const { authorization, signature } = await signTransfer(MINJI, JUNHO, AMOUNT);
    const t = await transfer(authorization, signature);
    const after = await look();
    const tx = t.txHash ? await publicOf(RPC_URL).getTransaction({ hash: t.txHash as Hex }) : null;
    return [
      check(t.verdict === "ALLOW" && t.status === "SENT", "The screening allowed it", "심사를 통과했다", was(t)),
      check(after.minji === before.minji - AMOUNT && after.junho === before.junho + AMOUNT, "₩50,000 moved from Minji to Junho", "민지에게서 준호에게 ₩50,000이 옮겨졌다", `${won(before.junho)} → ${won(after.junho)}`),
      check(!!tx && getAddress(tx.from) === RELAYER, "The relayer sent the transaction", "트랜잭션은 릴레이어가 보냈다", t.txHash ?? "none"),
      check(after.eth === before.eth && after.userTxs === before.userTxs, "Minji paid no gas and sent no transaction", "민지는 가스를 내지 않았고 트랜잭션도 보내지 않았다"),
    ];
  },

  async "4"() {
    await fund(AMOUNT * 10n);
    const before = await look();
    const { authorization, signature } = await signTransfer(MINJI, JUNHO, AMOUNT);
    const t = await transfer({ ...authorization, value: authorization.value * 10n }, signature);
    const after = await look();
    return [
      check(t.status === "REFUSED" && t.reason === "SignatureMismatch", "Signed for ₩50,000, asked for ₩500,000: the relayer refused", "₩50,000에 서명하고 ₩500,000을 요청하자 릴레이어가 거절했다", was(t)),
      ...nothingMoved(before, after),
      check(!(await nonceUsed(authorization)), "The signed request's nonce is still unused", "서명한 요청의 논스는 아직 쓰이지 않았다"),
    ];
  },

  async "5"() {
    await fund(AMOUNT);
    await listAddress(LISTED);
    const before = await look();
    const { authorization, signature } = await signTransfer(MINJI, LISTED, AMOUNT);
    const t = await transfer(authorization, signature);
    const after = await look();
    const called = await prisma.jkrwAudit.count({ where: { actor: "relayer", payload: { path: ["transfer"], equals: t.id } } });
    return [
      check(t.verdict === "DENY" && t.rule === "sanctioned", "The screening denied it: the address is on the list", "명단에 있는 주소라 심사가 막았다", was(t)),
      check(called === 0, "The relayer was never called", "릴레이어는 불리지 않았다", `${called}`),
      ...nothingMoved(before, after),
    ];
  },

  async "6"() {
    await fund(LARGE);
    const before = await look();
    const { authorization, signature } = await signTransfer(MINJI, JUNHO, LARGE);
    const t = await transfer(authorization, signature);
    const waiting = await look();
    if (t.status === "WAITING") await decide(t.id, true);
    const after = await look();
    const done = await prisma.jkrwTransfer.findUniqueOrThrow({ where: { id: t.id } });
    return [
      check(t.verdict === "REVIEW" && t.rule === "large" && t.status === "WAITING", "The screening held it for review", "심사가 검토로 넘겼다", was(t)),
      check(waiting.junho === before.junho && waiting.relayerTxs === before.relayerTxs, "Nothing moved while it waited", "기다리는 동안 아무것도 옮겨지지 않았다", won(waiting.junho)),
      check(done.status === "SENT" && after.junho - before.junho === LARGE, "The operator allowed it and it was sent", "운영자가 허용하자 전송됐다", `${won(before.junho)} → ${won(after.junho)}`),
    ];
  },

  async "7"() {
    await fund(AMOUNT * 2n);
    const before = await look();
    const { authorization, signature } = await signTransfer(MINJI, JUNHO, AMOUNT);
    const first = await transfer(authorization, signature);
    const once = await look();
    const second = await transfer(authorization, signature);
    const after = await look();
    return [
      check(first.status === "SENT" && once.junho - before.junho === AMOUNT, "The first request was sent", "첫 요청은 전송됐다", was(first)),
      check(second.status === "REFUSED" && second.reason === "NonceUsed", "The second one was refused: its nonce is used", "두 번째는 이미 쓴 논스라 거절됐다", was(second)),
      ...nothingMoved(once, after),
    ];
  },

  async "8"() {
    if (!(await prisma.jkrwAudit.count({ where: { action: "minted" } }))) await approve(await enoughWonAndDeposit(AMOUNT));
    const target = await prisma.jkrwAudit.findFirstOrThrow({ where: { action: "minted" }, orderBy: { seq: "desc" } });
    const before = await verifyAudit();
    let edited: typeof before;
    try {
      await editRecord(target.seq);
      edited = await verifyAudit();
    } finally {
      await restoreRecords();
    }
    const after = await verifyAudit();
    return [
      check(before.ok, "Verify passed before the edit", "고치기 전에는 검증이 통과했다", `#1 … #${before.records}`),
      check(!edited.ok && edited.at === target.seq && edited.why === "changed", `Record #${target.seq} was edited and Verify failed at #${target.seq}`, `기록 #${target.seq}을 고치자 검증이 #${target.seq}에서 실패했다`, edited.ok ? "passed" : `#${edited.at} ${edited.why}`),
      check(after.ok, "The record was put back and Verify passes again", "기록을 되돌리자 검증이 다시 통과한다", `#1 … #${after.records}`),
    ];
  },
};

type Look = Awaited<ReturnType<typeof look>>;
const nothingMoved = (a: Look, b: Look): Check[] => [
  check(a.minji === b.minji && a.junho === b.junho && a.listed === b.listed, "No balance changed", "잔고는 그대로다", won(b.minji)),
  check(a.relayerTxs === b.relayerTxs, "The relayer sent no transaction", "릴레이어가 보낸 트랜잭션이 없다", `${b.relayerTxs - a.relayerTxs}`),
];
