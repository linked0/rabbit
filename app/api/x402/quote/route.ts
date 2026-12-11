import { NextResponse, type NextRequest } from "next/server";
import { createPublicClient, http, type Address } from "viem";
import { x402ResourceServer, HTTPFacilitatorClient } from "@x402/core/server";
import { x402HTTPResourceServer } from "@x402/core/http";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { DEVNET_RPC, fetchRegistry, fetchStatus } from "@/lib/devnet";

// A service an agent can buy (jay, 2026-12-01: "how about some service that can be bought by agent"): one JYVE/jUSD
// price quote for 0.01 jUSD, paid with x402 on the Jayverse devnet. The price is the devnet Exchange pool itself — a
// self-made token has no oracle, the pool IS the price. Payment flow (x402 v2, scheme "exact"):
//   GET → 402 + PAYMENT-REQUIRED (pay 10000 units of jUSD to the shop on eip155:313370)
//   GET with PAYMENT-SIGNATURE (an EIP-3009 TransferWithAuthorization the buyer signed) → our facilitator (:4402)
//   verifies it → we read the quote → the facilitator settles it on chain → 200 + quote + PAYMENT-RESPONSE (tx hash).
// The facilitator runs only on jay's Mac (facilitator/server.mts), so in the cloud this answers 503.
export const dynamic = "force-dynamic";

const NETWORK = "eip155:313370" as const;
const PRICE_UNITS = "10000"; // 0.01 jUSD (6 decimals)
const FACILITATOR = process.env.X402_FACILITATOR_URL ?? "http://127.0.0.1:4402";
// The shop: account #8 of the public Anvil test mnemonic unless X402_PAY_TO says otherwise. A public address, not a secret.
const PAY_TO = (process.env.X402_PAY_TO ?? "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f") as Address;

const exchangeAbi = [
  { type: "function", name: "getPrice", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "jyveReserve", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "jusdReserve", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const jusdAbi = [
  { type: "function", name: "authorizationState", stateMutability: "view", inputs: [{ type: "address" }, { type: "bytes32" }], outputs: [{ type: "bool" }] },
] as const;

const chain = createPublicClient({ transport: http(DEVNET_RPC, { timeout: 5000, retryCount: 0 }) });

type Shop = { http: x402HTTPResourceServer; jusd: Address; exchange: Address; at: number };
let shop: Promise<Shop> | null = null;

// Built once and kept for five minutes: the jUSD and Exchange addresses come from the devnet Registry, which a chain
// reset can change, and initialize() asks the facilitator what it supports.
function getShop(): Promise<Shop> {
  if (shop) {
    const s = shop;
    return s.then((v) => (Date.now() - v.at < 300_000 ? v : ((shop = null), getShop())));
  }
  shop = (async () => {
    const reg = (await fetchStatus()).registry?.registry as Address | undefined;
    if (!reg) throw new Error("the devnet status names no Registry");
    const { book } = await fetchRegistry(reg, ["JUSD", "Exchange"]);
    if (!book.JUSD || !book.Exchange) throw new Error("JUSD or Exchange is missing from the devnet Registry");
    const resource = new x402ResourceServer(new HTTPFacilitatorClient({ url: FACILITATOR })).register(NETWORK, new ExactEvmScheme());
    const httpServer = new x402HTTPResourceServer(resource, {
      "GET /api/x402/quote": {
        accepts: {
          scheme: "exact",
          network: NETWORK,
          payTo: PAY_TO,
          // jUSD's EIP-712 domain, so the buyer signs exactly what jUSD.transferWithAuthorization checks.
          price: { amount: PRICE_UNITS, asset: book.JUSD, extra: { name: "Jayverse USD", version: "1" } },
        },
        description: "One JYVE/jUSD price quote from the Jayverse devnet Exchange pool",
        mimeType: "application/json",
      },
    });
    await httpServer.initialize();
    return { http: httpServer, jusd: book.JUSD, exchange: book.Exchange, at: Date.now() };
  })().catch((e) => {
    shop = null;
    throw e;
  });
  return shop;
}

function reply(r: { status: number; headers: Record<string, string>; body?: unknown; isHtml?: boolean }) {
  const body = r.body === undefined ? null : r.isHtml || typeof r.body === "string" ? (r.body as string) : JSON.stringify(r.body);
  return new NextResponse(body, {
    status: r.status,
    // the library's headers may already carry content-type; add ours only when they do not (no duplicate header)
    headers: Object.keys(r.headers).some((k) => k.toLowerCase() === "content-type") || r.isHtml
      ? r.headers
      : { "content-type": "application/json", ...r.headers },
  });
}

export async function GET(req: NextRequest) {
  let s: Shop;
  try {
    s = await getShop();
  } catch (e) {
    return NextResponse.json({ error: "x402 shop unavailable", why: (e as Error).message, facilitator: FACILITATOR }, { status: 503 });
  }
  const url = new URL(req.url);
  const adapter = {
    getHeader: (n: string) => req.headers.get(n) ?? undefined,
    getMethod: () => req.method,
    getPath: () => url.pathname,
    getUrl: () => req.url,
    getAcceptHeader: () => req.headers.get("accept") ?? "",
    getUserAgent: () => req.headers.get("user-agent") ?? "",
  };
  const result = await s.http.processHTTPRequest({
    adapter,
    path: url.pathname,
    method: req.method,
    paymentHeader: req.headers.get("payment-signature") ?? req.headers.get("x-payment") ?? undefined,
  });
  if (result.type === "payment-error") return reply(result.response);
  if (result.type === "no-payment-required") return NextResponse.json({ error: "route not configured" }, { status: 500 });

  // One payment buys one quote. The library answered a replayed PAYMENT-SIGNATURE with "verified" again without asking
  // the facilitator (seen 2026-12-01: the same header got a second free quote), so the chain decides: an EIP-3009 nonce
  // that jUSD already marks as used means this payment was spent.
  const auth = (result.paymentPayload.payload as { authorization?: { from?: Address; nonce?: `0x${string}` } }).authorization;
  if (!auth?.from || !auth.nonce) return NextResponse.json({ error: "payment has no EIP-3009 authorization" }, { status: 402 });
  const used = await chain.readContract({ address: s.jusd, abi: jusdAbi, functionName: "authorizationState", args: [auth.from, auth.nonce] });
  if (used) return NextResponse.json({ error: "this payment was already used", nonce: auth.nonce }, { status: 402 });

  // Paid and verified: read the goods, then settle. The order matters — if the read fails we have not taken the money.
  const [block, price, jyve, jusd] = await Promise.all([
    chain.getBlockNumber(),
    chain.readContract({ address: s.exchange, abi: exchangeAbi, functionName: "getPrice" }),
    chain.readContract({ address: s.exchange, abi: exchangeAbi, functionName: "jyveReserve" }),
    chain.readContract({ address: s.exchange, abi: exchangeAbi, functionName: "jusdReserve" }),
  ]);
  const settled = await s.http.processSettlement(result.paymentPayload, result.paymentRequirements, result.declaredExtensions);
  if (!settled.success) return reply(settled.response);
  return NextResponse.json(
    {
      pair: "JYVE/jUSD",
      price: Number(price) / 1e6, // jUSD per JYVE (6 decimals)
      reserves: { JYVE: (jyve / 10n ** 18n).toString(), jUSD: (jusd / 10n ** 6n).toString() },
      source: { chainId: 313370, exchange: s.exchange, block: block.toString() },
      paid: { amount: "0.01 jUSD", token: s.jusd, payTo: PAY_TO, tx: settled.transaction, payer: settled.payer },
      quotedAt: new Date().toISOString(),
    },
    { headers: settled.headers },
  );
}
