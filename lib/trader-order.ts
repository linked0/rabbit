import { randomBytes } from "node:crypto";
import { formatUnits, zeroAddress, type Address } from "viem";
import { Side, SignatureType, isSameAddress, signOrder, type Order } from "@verex/sdk";
import { agentAccount, agentAddress } from "./agent-wallet";
import { agentOpenOrders, cancelAgentOrder, type VerexOpenOrder } from "./verex-client";

// Trading Agent 의 주문 (B5, 2026-12-16). 서버 전용.
// maker 는 소유자의 계정이고 서명은 에이전트 키로 한다(타입 4). 이 파일이 만들 수 있는 주문은 매수뿐이고,
// 에이전트는 트랜잭션을 보내지 않는다. 체결은 Verex 의 오퍼레이터가 한다.

const BASE = process.env.VEREX_API_URL ?? "http://127.0.0.1:4000";

/// 답이 오지 않는 Verex 때문에 틱이나 중지가 끝없이 기다리지 않게 한다.
export async function within<T>(work: Promise<T>, what: string, ms = 10_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`${what}: no answer in ${ms / 1000}s`)), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/// 어느 호가창에 어떤 값으로 올리나. 서명된 주문에는 금액만 있고 이것은 없다.
export type Spot = { slug: string; outcome: string; price: number };
export type AgentBuy = {
  owner: Address;
  tokenId: string;
  tokensE6: bigint;
  jusdE6: bigint;
  /// 거래소에 있는 소유자의 지금 nonce. 에이전트의 것이 아니다.
  nonce: bigint;
  chainId: number;
  exchange: Address;
};

/// 서명만 한다. 아직 아무 데도 보내지 않는다.
export function signAgentBuy(b: AgentBuy): Promise<Order> {
  const agent = agentAccount();
  return signOrder(
    {
      salt: BigInt(`0x${randomBytes(8).toString("hex")}`),
      maker: b.owner,
      signer: agent.address,
      taker: zeroAddress,
      tokenId: BigInt(b.tokenId),
      makerAmount: b.jusdE6,
      takerAmount: b.tokensE6,
      expiration: 0n,
      nonce: b.nonce,
      feeRateBps: 0n,
      side: Side.BUY,
      signatureType: SignatureType.AGENT,
      signature: "0x",
    },
    { chainId: b.chainId, verifyingContract: b.exchange },
    agent,
  );
}

export const orderBody = (o: Order, at: Spot): string =>
  JSON.stringify(
    {
      ...at,
      side: o.side === Side.BUY ? "BUY" : "SELL",
      type: "limit",
      amount: Number(formatUnits(o.side === Side.BUY ? o.takerAmount : o.makerAmount, 6)),
      signedOrder: o,
    },
    (_, v) => (typeof v === "bigint" ? v.toString() : v),
  );

export type Placed =
  | { ok: true; orderId: string; tokens: number; jusd: number }
  /// refused: Verex 가 거절했다(4xx). 주문은 없다. 아니면 답을 받지 못한 것이라 주문이 들어갔는지 알 수 없다.
  | { ok: false; refused: boolean; why: string };

/// 던지지 않는다. 거절과 무응답은 뒤처리가 다르므로 나눠서 돌려준다.
export async function postOrder(o: Order, at: Spot): Promise<Placed> {
  try {
    const r = await fetch(`${BASE}/orders`, {
      method: "POST", headers: { "content-type": "application/json" }, body: orderBody(o, at), cache: "no-store", signal: AbortSignal.timeout(30_000),
    });
    const j = (await r.json().catch(() => ({}))) as { error?: string; orderId?: string; totalTokens?: number; totalJusd?: number };
    if (r.ok && j.orderId) return { ok: true, orderId: j.orderId, tokens: j.totalTokens ?? 0, jusd: j.totalJusd ?? 0 };
    return { ok: false, refused: r.status >= 400 && r.status < 500, why: j.error ?? `HTTP ${r.status}` };
  } catch (e) {
    return { ok: false, refused: false, why: String(e instanceof Error ? e.message : e) };
  }
}

type Signed = VerexOpenOrder & { signatureType: number; signer: string | null };

/// 이 소유자의 주문 가운데 에이전트가 서명한 미체결 주문. 소유자가 직접 낸 주문은 빠진다.
export async function waitingOrders(owner: Address): Promise<Signed[]> {
  const all = (await within(agentOpenOrders(owner), "Verex's open orders")) as Signed[];
  return all.filter((o) => o.signatureType === SignatureType.AGENT && isSameAddress(o.signer, agentAddress()));
}

/// 에이전트의 미체결 주문을 모두 취소한다. 409 는 그사이 체결됐거나 이미 닫힌 주문이라 할 일이 없다.
/// 남겨 두면 안 되는 이유: 같은 에이전트를 다시 승인하면, 취소하지 않은 예전 주문이 다시 유효해진다.
export async function cancelWaiting(owner: Address): Promise<{ cancelled: number; failed: number }> {
  let cancelled = 0;
  let failed = 0;
  for (const o of await waitingOrders(owner)) {
    const status = await within(cancelAgentOrder(o), "Verex's cancel").then((a) => a.httpStatus, () => 0);
    if (status === 200) cancelled++;
    else if (status !== 409) failed++;
  }
  return { cancelled, failed };
}
