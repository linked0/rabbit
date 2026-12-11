// An agent buys one JYVE/jUSD quote with x402 on the Jayverse devnet (jay, 2026-12-01). Machine payment, no human:
//   1. GET /api/x402/quote            → 402 + PAYMENT-REQUIRED (0.01 jUSD to the shop, eip155:313370)
//   2. sign an EIP-3009 TransferWithAuthorization for exactly that (no gas — the facilitator submits it)
//   3. GET again with PAYMENT-SIGNATURE → 200 + the quote + PAYMENT-RESPONSE (the settlement tx)
//
//   pnpm facilitator                  # in another terminal (http://127.0.0.1:4402)
//   pnpm x402:buy                     # against http://localhost:3100
//
// Env: X402_URL (default http://localhost:3100/api/x402/quote), AGENT_KEY (default: a fresh key every run).
// The agent holds no ETH at all — it pays only in jUSD, which is the point of x402 over EIP-3009. If it holds less than
// one quote's price, a funder account mints it 1 jUSD (jUSD's mint is an open demo faucet; FUNDER_KEY, default account
// #7 of the public Anvil test mnemonic).
//
// Why not a public Anvil account as the agent: on the devnet those addresses carry an EIP-7702 delegation inherited
// from real Sepolia (0x386f…, 2026-12-01), so x402 sees "code" at the payer, checks the signature as ERC-1271, and
// rejects a perfectly good EOA signature (invalid_exact_evm_signature).
import { createPublicClient, createWalletClient, defineChain, formatUnits, http, type Address } from "viem";
import { generatePrivateKey, mnemonicToAccount, privateKeyToAccount } from "viem/accounts";
import { x402Client } from "@x402/core/client";
import { x402HTTPClient } from "@x402/core/http";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { toClientEvmSigner } from "@x402/evm";

const URL_ = process.env.X402_URL ?? "http://localhost:3100/api/x402/quote";
const RPC = process.env.DEVNET_RPC_URL ?? "https://devnet.jaylabs.xyz/rpc";
const devnet = defineChain({
  id: 313370, name: "Jayverse Devnet",
  nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const account = privateKeyToAccount((process.env.AGENT_KEY ?? generatePrivateKey()) as `0x${string}`);
const funder = process.env.FUNDER_KEY
  ? privateKeyToAccount(process.env.FUNDER_KEY as `0x${string}`)
  : mnemonicToAccount("test test test test test test test test test test test junk", { addressIndex: 7 });
const pub = createPublicClient({ chain: devnet, transport: http(RPC) });
const wallet = createWalletClient({ account: funder, chain: devnet, transport: http(RPC) });
const erc20 = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [] },
] as const;

const client = new x402HTTPClient(new x402Client().register("eip155:313370", new ExactEvmScheme(toClientEvmSigner(account, pub))));

console.log(`agent ${account.address}\n→ GET ${URL_}`);
const first = await fetch(URL_);
if (first.status !== 402) {
  console.log(`expected 402, got ${first.status}: ${await first.text()}`);
  process.exit(1);
}
const required = client.getPaymentRequiredResponse((n) => first.headers.get(n), await first.json().catch(() => ({})));
const req = required.accepts[0];
console.log(`← 402: pay ${formatUnits(BigInt(req.amount), 6)} of ${req.asset} to ${req.payTo} on ${req.network}`);

const asset = req.asset as Address;
const before = (await pub.readContract({ address: asset, abi: erc20, functionName: "balanceOf", args: [account.address] })) as bigint;
if (before < BigInt(req.amount)) {
  const h = await wallet.writeContract({ address: asset, abi: erc20, functionName: "mint", args: [account.address, 1_000_000n] });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log(`  funder minted 1 jUSD to the agent (faucet), tx ${h} · agent ETH: ${formatUnits(await pub.getBalance({ address: account.address }), 18)}`);
}
const shopBefore = (await pub.readContract({ address: asset, abi: erc20, functionName: "balanceOf", args: [req.payTo as Address] })) as bigint;

const payload = await client.createPaymentPayload(required);
console.log(`  signed an EIP-3009 authorization (no gas spent by the agent)`);
const paid = await fetch(URL_, { headers: client.encodePaymentSignatureHeader(payload) });
const body = await paid.json().catch(() => null);
if (paid.status !== 200) {
  console.log(`← ${paid.status}: ${JSON.stringify(body)}`);
  process.exit(1);
}
const settle = client.getPaymentSettleResponse((n) => paid.headers.get(n));
console.log(`← 200: ${body.pair} = ${body.price} jUSD (block ${body.source.block})`);
console.log(`  settled on chain: tx ${settle.transaction}`);
const after = (await pub.readContract({ address: asset, abi: erc20, functionName: "balanceOf", args: [account.address] })) as bigint;
const shopAfter = (await pub.readContract({ address: asset, abi: erc20, functionName: "balanceOf", args: [req.payTo as Address] })) as bigint;
console.log(`  agent jUSD ${formatUnits(after, 6)} · shop jUSD ${formatUnits(shopBefore, 6)} → ${formatUnits(shopAfter, 6)}`);

// The same signature must not buy twice.
const replay = await fetch(URL_, { headers: client.encodePaymentSignatureHeader(payload) });
const rb = await replay.text();
console.log(`replay of the same payment → ${replay.status} (expected 402) ${rb.slice(0, 160)}`);
