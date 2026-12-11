import { signCancelOrder, signOrder, Side, SignatureType, type Order as SignedOrder } from "@verex/sdk";
import { parseUnits } from "viem";
import { randomBytes } from "node:crypto";
import { agentAccount, agentAddress } from "./agent-wallet";

// J2 / R-B — verex 클라이언트.
//
// O1 의 답(2026-08-25): `@verex/sdk` 를 `file:` 링크로 가져온다. 복사하지 않는
// 이유는 서명 대상이 12개 필드 + 도메인에 대한 EIP-712 해시이고, 사본이 한 글자만
// 어긋나도 **틀린 메시지에 대한 유효한 서명**이 나오기 때문이다. 그 실패는 에러가
// 구조체를 언급하지 않아 원인을 가리키지 않는다. 배포 전에 퍼블리시로 바꾼다.

const BASE = process.env.VEREX_API_URL ?? "http://127.0.0.1:4000";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(json?.error ?? `verex ${path} → ${res.status}`);
  return json as T;
}

export type VerexConfig = {
  chainId: number;
  /// EIP-712 verifyingContract. 로컬 `reset.sh` 마다 바뀌므로 **읽어야 하고**
  /// 절대 하드코딩하면 안 된다 — 낡은 주소는 유효하지만 틀린 서명을 만든다.
  exchange: `0x${string}` | null;
  ctf: `0x${string}` | null;
  jusd: `0x${string}` | null;
  /// verex 배포자·MM·faucet 서명자. 참여자 패널이 잔고를 보여주는 데 쓴다.
  operator: `0x${string}` | null;
  tradingEnabled: boolean;
};

export type VerexMarket = {
  slug: string;
  title: string;
  status: string;
  conditionId: string;
  closesAt: string | null;
  outcomes: { id: string; label: string; price: number; tokenId: string }[];
};

export type VerexBook = {
  outcome: string;
  bids: { price: number; size: number }[];
  asks: { price: number; size: number }[];
  mid: number | null;
};

export type VerexWallet = {
  accountIndex: number | null;
  address: string;
  jusd: number;
  positions: {
    slug: string;
    outcome: string;
    tokens: number;
    price: number;
    value: number;
    costBasis: number;
    pnl: number;
    marketStatus: string;
    won: boolean | null;
  }[];
};

export const verex = {
  config: () => call<VerexConfig>("/config"),
  markets: () => call<{ markets: VerexMarket[] }>("/markets").then((r) => r.markets),
  market: (slug: string) => call<VerexMarket>(`/markets/${slug}`),
  book: (slug: string, outcome: string) =>
    call<VerexBook>(`/markets/${slug}/book?outcome=${encodeURIComponent(outcome)}`),
  wallet: (address = agentAddress()) => call<VerexWallet>(`/wallet/${address}`),
  faucet: (address = agentAddress()) =>
    call<{ address: string; jusd: number }>("/faucet", {
      method: "POST",
      body: JSON.stringify({ address }),
    }),
  /// V-D: 에이전트가 스스로 redeem 한 뒤 그 사실을 보고한다. verex 는 영수증을
  /// 검증한 뒤에야 기록한다 — 말을 믿고 쓰는 것이 아니다.
  reportRedeem: (slug: string, txHash: string, address = agentAddress()) =>
    call<{ slug: string; jusdReceived: number; recorded: boolean }>("/redeem", {
      method: "POST",
      body: JSON.stringify({ slug, address, txHash }),
    }),
};

// ── 중지와 반환 (plan S5, spec 7.2 step 3, 2026-12-11) ────────────────────────
//
// 에이전트의 미체결 주문을 찾아 취소한다. 취소 서명의 EIP-712 정의는 SDK 의 것을 그대로 쓴다(`signCancelOrder`) —
// rabbit 에서 다시 적으면 한 글자만 어긋나도 *틀린 메시지에 대한 유효한 서명*이 나온다(O1 과 같은 이유).

/// `GET /orders?address=` 의 한 줄. Prisma Decimal 은 문자열로 온다.
export type VerexOpenOrder = {
  id: string;
  side: "BUY" | "SELL";
  price: string | number;
  size: string | number;
  sizeFilled: string | number;
  status: string;
  /// 주문이 서명된 거래소. 예전 줄은 비어 있고, 그때는 활성 거래소다.
  exchange: string | null;
  market: { slug: string };
  outcome: { label: string };
};

export async function agentOpenOrders(address = agentAddress()): Promise<VerexOpenOrder[]> {
  const r = await call<{ orders: VerexOpenOrder[] }>(`/orders?address=${address}`);
  return r.orders;
}

/// 취소의 답. 200 은 취소됨, 409 는 남은 것이 없음(이미 체결·취소·만료) — 둘 다 "더 할 일 없음"이다.
/// `httpStatus` 는 HTTP 상태, `status` 는 verex 가 적은 주문의 상태("CANCELLED", "FILLED" …)다 — 이름이 같아서
/// 한 칸에 펼치면 주문 상태가 HTTP 상태를 덮어쓴다(2026-12-11 포크 확인에서 잡힘).
export type CancelAnswer = {
  httpStatus: number;
  status?: string;
  error?: string;
  orderId?: string;
  size?: number;
  sizeFilled?: number;
  cancelledSize?: number;
  settlementPending?: boolean;
};

/// 에이전트 키로 `CancelOrder{orderId, deadline}` 에 서명해 `DELETE /orders/:id` 로 보낸다.
/// deadline 은 지금부터 300초 — verex 는 600초보다 먼 것을 거절한다.
export async function cancelAgentOrder(order: { id: string; exchange: string | null }): Promise<CancelAnswer> {
  const cfg = await verex.config();
  const exchange = (order.exchange ?? cfg.exchange) as `0x${string}` | null;
  if (!exchange) throw new Error("verex has no exchange address configured — is it seeded?");
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);
  const signature = await signCancelOrder(
    { orderId: order.id, deadline },
    { chainId: cfg.chainId, verifyingContract: exchange },
    agentAccount(),
  );
  const res = await fetch(`${BASE}/orders/${encodeURIComponent(order.id)}`, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ address: agentAddress(), signature, deadline: deadline.toString() }),
  });
  const text = await res.text();
  const json = (text ? JSON.parse(text) : {}) as Omit<CancelAnswer, "httpStatus">;
  return { ...json, httpStatus: res.status };
}

function randomSalt(): bigint {
  return BigInt("0x" + randomBytes(8).toString("hex"));
}

/// 지정가 주문이 묶는 jUSD(6자리 정수). verex 의 `limitAmountsE6` 와 **같은 반올림**이어야
/// 한다. BUY 는 올림, SELL 은 내림 — 어긋나면 서명은 유효한데 서버의 금액 검사에서 400 이
/// 난다. 에이전트는 이 값으로 mandate 에서 **정확히** 그만큼을 인출한다.
export function limitJusdE6(side: "BUY" | "SELL", sizeE6: bigint, priceE6: bigint): bigint {
  return side === "BUY" ? (sizeE6 * priceE6 + 999_999n) / 1_000_000n : (sizeE6 * priceE6) / 1_000_000n;
}

/// 에이전트 키로 CTF 지정가 주문에 서명한다.
///
/// **지정가 전용인 이유**(2026-08-25 결정): 시장가는 클라이언트가 최악 조건에
/// 서명해야 하고, 그 경계를 고르는 것은 슬리피지 정책 — 서버가 아니라 이쪽의
/// 몫이다. 에이전트는 어차피 `p` 와 호가를 비교해 경계 있는 주문을 낸다.
export async function signLimitOrder(args: {
  tokenId: string;
  side: "BUY" | "SELL";
  /// outcome tokens, human units
  size: number;
  /// jUSD per share, 0.01..0.99
  price: number;
  chainId: number;
  exchange: `0x${string}`;
}): Promise<SignedOrder> {
  const account = agentAccount();
  const sizeE6 = parseUnits(args.size.toFixed(6), 6);
  const priceE6 = parseUnits(args.price.toFixed(6), 6);
  const jusdE6 = limitJusdE6(args.side, sizeE6, priceE6);

  const order: SignedOrder = {
    salt: randomSalt(),
    maker: account.address,
    signer: account.address,
    taker: "0x0000000000000000000000000000000000000000",
    tokenId: BigInt(args.tokenId),
    makerAmount: args.side === "BUY" ? jusdE6 : sizeE6,
    takerAmount: args.side === "BUY" ? sizeE6 : jusdE6,
    expiration: 0n,
    nonce: 0n,
    feeRateBps: 0n,
    side: args.side === "BUY" ? Side.BUY : Side.SELL,
    signatureType: SignatureType.EOA,
    signature: "0x",
  };
  return signOrder(order, { chainId: args.chainId, verifyingContract: args.exchange }, account);
}

/// bigint 는 JSON 을 건널 수 없다. verex 는 같은 리더로 되읽는다.
function wire(o: SignedOrder) {
  return {
    salt: o.salt.toString(),
    maker: o.maker,
    signer: o.signer,
    taker: o.taker,
    tokenId: o.tokenId.toString(),
    makerAmount: o.makerAmount.toString(),
    takerAmount: o.takerAmount.toString(),
    expiration: o.expiration.toString(),
    nonce: o.nonce.toString(),
    feeRateBps: o.feeRateBps.toString(),
    side: o.side,
    signatureType: o.signatureType,
    signature: o.signature,
  };
}

export type PlaceResult = {
  orderId: string;
  status: string;
  totalTokens: number;
  totalJusd: number;
  avgPrice: number | null;
  jobId: string | null;
};

/// 서명 + 제출을 한 번에. 서명은 여기서, 체결은 verex 에서.
export async function placeSignedLimitOrder(args: {
  slug: string;
  outcome: string;
  tokenId: string;
  side: "BUY" | "SELL";
  size: number;
  price: number;
}): Promise<PlaceResult> {
  const cfg = await verex.config();
  if (!cfg.exchange) throw new Error("verex has no exchange address configured — is it seeded?");
  const signed = await signLimitOrder({ ...args, chainId: cfg.chainId, exchange: cfg.exchange });
  return call<PlaceResult>("/orders", {
    method: "POST",
    body: JSON.stringify({
      slug: args.slug,
      outcome: args.outcome,
      side: args.side,
      type: "limit",
      amount: args.size,
      price: args.price,
      signedOrder: wire(signed),
    }),
  });
}

// ── Jayverse AA (docs/features/jayverse-rabbit.md §6) — /markets 의 견적 ──
//
// 문서의 lib/verex.ts 항목이 여기 있는 이유: "이미 동등한 클라이언트가 있으면 확장"
// — 이 파일이 콘솔이 쓰는 verex REST 클라이언트라서 목록/호가는 위의 `verex` 를
// 그대로 쓰고, 아래는 /markets 전용의 견적 계산만 더한다.
// (lib/verex.ts 는 verexUrl() 링크 헬퍼라 이름만 겹치는 다른 파일이다.)
//
// 예전의 `encodeBetCalls`(approve + `fillOrder` 배치)는 지웠다 (2026-12-02). `fillOrder` 는
// 오퍼레이터만 부를 수 있어서 그 UserOp 는 언제나 되돌아갔다. verex 의 베팅은 서명된
// EIP-712 주문(`POST /orders`)으로만 들어가고, 체결은 오퍼레이터의 `matchOrders` 가 한다.

export type VerexQuote = {
  slug: string;
  outcome: string;
  tokenId: string;
  /// jUSD per share, 시장가 스냅샷 (book mid 우선, 없으면 outcome price)
  price: number;
  /// 사용자가 태우는 jUSD (human units)
  jusd: number;
  /// jusd / price — 받게 될 outcome tokens (human units)
  shares: number;
};

/// 베팅 견적 — 마켓의 outcome 가격(호가 mid 우선)으로 jUSD → shares 를 계산한다.
/// v1 은 스냅샷 견적이다: 체결 시점의 슬리피지 경계는 open question 3 과 함께 온다.
export async function quoteBet(slug: string, outcome: string, jusd: number): Promise<VerexQuote> {
  const market = await verex.market(slug);
  const o = market.outcomes.find((x) => x.label.toLowerCase() === outcome.toLowerCase());
  if (!o) throw new Error(`market ${slug} has no outcome "${outcome}"`);
  let price = o.price;
  try {
    const book = await verex.book(slug, o.label);
    if (book.mid != null && book.mid > 0) price = book.mid;
  } catch {
    // 호가가 없으면 outcome price 로 견적 — 견적 실패가 베팅 자체를 막을 이유는 없다.
  }
  if (!(price > 0 && price < 1)) throw new Error(`no usable price for ${slug}/${outcome}`);
  return { slug, outcome: o.label, tokenId: o.tokenId, price, jusd, shares: jusd / price };
}
