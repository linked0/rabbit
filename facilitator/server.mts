// Jayverse x402 facilitator (jay, 2026-12-01: "implement the Facilitator as your discretion in the Rabbit repo that
// have its own port" → option B: jUSD with EIP-3009 on the devnet).
//
// Why our own: x402.org's public facilitator serves Base Sepolia and a few other public testnets, not the Jayverse
// devnet (313370) and not jUSD (checked 2026-10-28). A facilitator only does two things, both with the official
// x402 library (@x402/evm/exact/facilitator, the same code x402.org runs):
//   POST /verify  — is this signed payment (an EIP-3009 TransferWithAuthorization) valid for these requirements?
//   POST /settle  — submit it on chain: jUSD.transferWithAuthorization(...). The facilitator pays the gas; the payer
//                   pays only the jUSD it signed for, straight to the seller. The facilitator never holds the money.
//   GET  /supported, GET /healthz
//
//   pnpm facilitator          → http://127.0.0.1:4402
//
// Env: FACILITATOR_PORT (4402), FACILITATOR_HOST (127.0.0.1 — local only on purpose: /settle spends the signer's gas),
// FACILITATOR_RPC_URL (the devnet), FACILITATOR_KEY (the gas payer). Without a key it uses account #7 of the public
// Anvil test mnemonic — fine for a devnet whose ETH is worthless, never for a real chain.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createWalletClient, defineChain, http, publicActions } from "viem";
import { mnemonicToAccount, privateKeyToAccount } from "viem/accounts";
import { x402Facilitator } from "@x402/core/facilitator";
import { ExactEvmScheme } from "@x402/evm/exact/facilitator";
import { toFacilitatorEvmSigner } from "@x402/evm";

const PORT = Number(process.env.FACILITATOR_PORT ?? 4402);
const HOST = process.env.FACILITATOR_HOST ?? "127.0.0.1";
const RPC = process.env.FACILITATOR_RPC_URL ?? "https://devnet.jaylabs.xyz/rpc";
const NETWORK = "eip155:313370" as const;

const devnet = defineChain({
  id: 313370,
  name: "Jayverse Devnet",
  nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

const account = process.env.FACILITATOR_KEY
  ? privateKeyToAccount(process.env.FACILITATOR_KEY as `0x${string}`)
  : mnemonicToAccount("test test test test test test test test test test test junk", { addressIndex: 7 });

const client = createWalletClient({ account, chain: devnet, transport: http(RPC) }).extend(publicActions);
const signer = toFacilitatorEvmSigner(Object.assign(client, { address: account.address }) as never);

// Only the devnet. registerExactEvmScheme() would also advertise v1 "exact" on every EVM chain it knows (mainnet
// included), which this signer — connected to the devnet RPC alone — cannot settle.
const facilitator = new x402Facilitator().register(NETWORK, new ExactEvmScheme(signer));
facilitator.onAfterSettle(async (ctx) => {
  const r = ctx.result as { transaction?: string; payer?: string };
  log(`settled  ${r.payer ?? "?"} → tx ${r.transaction ?? "?"}`);
});

const log = (msg: string) => console.log(`${new Date().toISOString()}  ${msg}`);

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}

async function readJson(req: IncomingMessage): Promise<any> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 64_000) throw new Error("body too large");
  }
  return JSON.parse(raw || "{}");
}

createServer(async (req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  try {
    if (req.method === "GET" && path === "/healthz") return send(res, 200, { ok: true });
    if (req.method === "GET" && (path === "/supported" || path === "/")) {
      return send(res, 200, { ...facilitator.getSupported(), signer: account.address, network: NETWORK, rpc: RPC });
    }
    if (req.method === "POST" && (path === "/verify" || path === "/settle")) {
      const { paymentPayload, paymentRequirements } = await readJson(req);
      if (!paymentPayload || !paymentRequirements) return send(res, 400, { error: "paymentPayload and paymentRequirements are required" });
      if (path === "/verify") {
        const r = await facilitator.verify(paymentPayload, paymentRequirements);
        log(`verify   ${r.isValid ? "valid" : `invalid (${(r as { invalidReason?: string }).invalidReason ?? "?"})`}`);
        return send(res, 200, r);
      }
      const r = await facilitator.settle(paymentPayload, paymentRequirements);
      if (!r.success) log(`settle   failed (${(r as { errorReason?: string }).errorReason ?? "?"})`);
      return send(res, 200, r);
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    log(`error    ${path}: ${(e as Error).message}`);
    send(res, 500, { error: (e as Error).message });
  }
}).listen(PORT, HOST, () => {
  log(`Jayverse x402 facilitator on http://${HOST}:${PORT} · ${NETWORK} via ${RPC} · gas payer ${account.address}`);
});
