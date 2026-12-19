// jKRW 데모의 흐름 (2026-12-19): 가상 서버들을 잇는 선. 은행의 입금 알림, 오라클이 확인서를 읽는 일, 심사가 릴레이어를 부르는 일이 여기 있다.
// 서버 하나하나는 자기 일만 하는 모듈이고(lib/jkrw-bank · oracle · issuer · screening · relayer · audit), 서로를 직접 부르지 않는다.
// 부르는 쪽(라우트)이 한 번에 하나씩만 돌린다.
import type { JkrwTransfer } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { toHex, type Address, type Hex } from "viem";
import { DemoError, publicOf } from "./demo-local";
import { anchorHead, auditHead, lastAnchor } from "./jkrw-audit";
import { bankRunning, lastStatement, payOut, signStatement, startBank, stopBank, takeDeposit } from "./jkrw-bank";
import { authorizationData, chainNow, contracts, FEED, ISSUER, present, RPC_URL, signAs, WON, type Authorization } from "./jkrw-chain";
import { approveMint, burnRedeemed, depositConfirmed, setFrozen } from "./jkrw-issuer";
import { postReserve } from "./jkrw-oracle";
import { relay } from "./jkrw-relayer";
import { MISSING, WALLETS } from "./jkrw-scenarios";
import { decideReview, screenTransfer } from "./jkrw-screening";

/// 데이터베이스와 컨트랙트가 같은 이야기를 하는지. 데이터베이스만 새로 만들면 체인의 앵커가 없는 기록을 가리킨다.
export async function ready() {
  const [anchored, head] = await Promise.all([lastAnchor(), auditHead()]);
  if (anchored.seq > (head?.seq ?? 0)) throw new DemoError("db-reset", `${MISSING["db-reset"].text.en} ${MISSING["db-reset"].command}`, 503);
}

/// 입금 → 은행이 서명한 잔고 → 발행사에 알림 → 오라클이 피드를 올린다. 남은 것은 운영자의 승인이다.
export async function deposit(wallet: Address, amount: bigint): Promise<string> {
  const entry = await takeDeposit(wallet, amount);
  await signStatement();
  await depositConfirmed(entry);
  await postReserve();
  return entry.ref;
}

export async function approve(ref: string) {
  await approveMint(ref);
  await anchorHead();
}

export async function freeze(account: Address, frozen: boolean) {
  await setFrozen(account, frozen);
  await anchorHead();
}

/// 데모 사용자의 지갑이 전송에 서명한다. 한 시간 동안 유효하다.
export async function signTransfer(from: Address, to: Address, amount: bigint): Promise<{ authorization: Authorization; signature: Hex }> {
  if (!WALLETS.some((w) => w.address === from)) throw new DemoError("wallet", "that isn't one of the demo wallets");
  const { jkrw } = await contracts();
  const authorization: Authorization = { from, to, value: amount * WON, validAfter: 0n, validBefore: BigInt((await present()) + 3600), nonce: toHex(randomBytes(32)) };
  return { authorization, signature: await signAs(from, authorizationData(jkrw, authorization)) };
}

/// 서명된 요청 → 심사 → ALLOW 일 때만 릴레이어.
export async function transfer(a: Authorization, signature: Hex): Promise<JkrwTransfer> {
  redeemable(a);
  const t = await screenTransfer(a, signature);
  return t.verdict === "ALLOW" ? forward(t) : t;
}

export async function decide(id: string, allow: boolean) {
  const t = await decideReview(id, allow);
  if (allow) await forward(t);
}

async function forward(t: JkrwTransfer): Promise<JkrwTransfer> {
  const done = await relay(t);
  if (done.status === "SENT" && done.to === ISSUER) {
    // 상환 주소로 들어왔다: 소각하고, 은행이 원화를 내주고, 줄어든 잔고를 다시 올린다.
    await burnRedeemed(done.from, done.amount);
    await payOut(done.from as Address, done.amount);
    await signStatement();
    await postReserve();
  }
  return done;
}

/// 상환은 은행이 원화를 내줄 수 있을 때만 받는다.
function redeemable({ from, to }: { from: string; to: string }) {
  if (to !== ISSUER) return;
  if (!bankRunning()) throw new DemoError("bank-stopped", "BankStopped");
  if (!WALLETS.some((w) => w.address === from)) throw new DemoError("no-account", "that address has no account at the bank");
}

export async function stop() {
  await stopBank();
  await postReserve();
}

export async function start() {
  await startBank();
  await postReserve();
}

/// 때가 된 일: 은행의 10분마다 서명, 하루 한 번의 앵커. 페이지가 열려 있는 동안 상태를 읽을 때마다 불린다.
/// 타이머로 돌리지 않는 이유: 아무도 안 보는 데모가 함께 쓰는 포크에 10분마다 트랜잭션을 보내게 된다.
export async function dueWork() {
  const { reserveFeed } = await contracts();
  const [now, s, round, anchored] = await Promise.all([
    chainNow(), lastStatement(), publicOf(RPC_URL).readContract({ address: reserveFeed, abi: FEED, functionName: "latestRoundData" }), lastAnchor(),
  ]);
  if (bankRunning()) {
    const due = !s || now - s.asOf >= 600;
    if (due) await signStatement();
    if (due || Number(round[3]) !== s.asOf) await postReserve();
  }
  if (now - anchored.at >= 86_400) await anchorHead();
}
