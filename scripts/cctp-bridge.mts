// Bridge testnet USDC from Ethereum Sepolia to Base Sepolia with Circle's CCTP V2, one step at a time (jay,
// 2026-12-04: "send it through CCTP … for educational purposes"). CCTP is burn-and-mint: the USDC is destroyed on the
// source chain and the same amount of native USDC is created on the destination. No pool, no wrapped copy. What makes
// the mint trustworthy is Circle's attestation service (Iris), which signs the burn message once the burn is final.
//
//   1. approve         (Sepolia)       USDC lets TokenMessengerV2 take the amount
//   2. depositForBurn  (Sepolia)       burns it and emits a message addressed to domain 6 (Base Sepolia)
//   3. attestation     (off-chain)     poll Iris until it has signed that message
//   4. receiveMessage  (Base Sepolia)  the message + signature mint the USDC to the recipient
//
//   pnpm cctp:bridge --dry                        # read-only: balances, allowance, fee, and what would be sent
//   CCTP_KEY_FILE=~/keys/burner.key pnpm cctp:bridge
//   pnpm cctp:bridge --resume <burn tx hash>      # pick up at step 3 (the wait was interrupted, or relay someone's burn)
//
// Env:
//   CCTP_KEY_FILE / CCTP_KEY   the sender's private key: a file holding it, or the value. Testnet-only keys.
//   CCTP_ADDRESS               with --dry and no key: the address to read.
//   CCTP_AMOUNT                USDC to send (default 20).
//   CCTP_RECIPIENT             who receives on Base Sepolia (default: the sender).
//   CCTP_FAST=1                Fast Transfer: attested in seconds for a small fee, instead of free after finality.
//   CCTP_SRC_RPC / CCTP_DST_RPC  RPC URLs (defaults: public Sepolia and Base Sepolia nodes).
//
// The RPC names are deliberately not SEPOLIA_RPC: that one can point at a local Anvil fork of Sepolia, which answers
// with chain id 11155111 too. A burn sent there is burned nowhere and Iris never sees it, so a local RPC is refused.
//
// The sender needs ETH on both chains (it sends step 4 too) unless the burn is relayed by someone else: with
// destinationCaller = 0, anyone holding the message and the attestation may call receiveMessage.
//
// Addresses and ABIs: developers.circle.com/cctp (contract addresses; "Transfer USDC … " quickstart), checked on chain
// 2026-12-04: each TokenMessengerV2 lists the other as its remote messenger, localDomain() is 0 and 6.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { createPublicClient, createWalletClient, formatEther, formatUnits, http, isAddress, pad, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia, sepolia } from "viem/chains";

const USDC_SRC: Address = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"; // Ethereum Sepolia
const USDC_DST: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; // Base Sepolia
// CCTP V2 uses the same addresses on every EVM testnet.
const TOKEN_MESSENGER: Address = "0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA";
const MESSAGE_TRANSMITTER: Address = "0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275";
// CCTP's own chain numbers. They are not chain ids: Ethereum is 0, Base is 6, on mainnet and testnet alike.
const SRC_DOMAIN = 0;
const DST_DOMAIN = 6;
const IRIS = "https://iris-api-sandbox.circle.com";
// How final the burn must be before Iris signs: 2000 = finalized (free, about 15-20 minutes from Sepolia),
// 1000 = confirmed ("Fast Transfer", seconds, costs a fee because Circle fronts the reorg risk).
const STANDARD = 2000;
const FAST = 1000;
const ZERO32: Hex = `0x${"00".repeat(32)}`;

const erc20 = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "owner", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
] as const;
const tokenMessenger = [
  {
    type: "function", name: "depositForBurn", stateMutability: "nonpayable", outputs: [],
    inputs: [
      { name: "amount", type: "uint256" },
      { name: "destinationDomain", type: "uint32" },
      { name: "mintRecipient", type: "bytes32" }, // bytes32, not address: CCTP also reaches non-EVM chains
      { name: "burnToken", type: "address" },
      { name: "destinationCaller", type: "bytes32" }, // 0 = anyone may deliver the message
      { name: "maxFee", type: "uint256" }, // the most Circle may keep, in USDC units
      { name: "minFinalityThreshold", type: "uint32" },
    ],
  },
] as const;
const messageTransmitter = [
  { type: "function", name: "receiveMessage", stateMutability: "nonpayable", inputs: [{ name: "message", type: "bytes" }, { name: "attestation", type: "bytes" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "localDomain", stateMutability: "view", inputs: [], outputs: [{ type: "uint32" }] },
  { type: "function", name: "usedNonces", stateMutability: "view", inputs: [{ name: "nonce", type: "bytes32" }], outputs: [{ type: "uint256" }] },
] as const;

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

// ── arguments and config ────────────────────────────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const dry = argv.includes("--dry");
const resumeAt = argv.indexOf("--resume");
const resumeTx = resumeAt >= 0 ? (argv[resumeAt + 1] as Hex | undefined) : undefined;
if (resumeAt >= 0 && !/^0x[0-9a-fA-F]{64}$/.test(resumeTx ?? "")) fail("--resume needs the burn transaction hash (0x + 64 hex)");

const SRC_RPC = process.env.CCTP_SRC_RPC ?? "https://ethereum-sepolia-rpc.publicnode.com";
const DST_RPC = process.env.CCTP_DST_RPC ?? "https://sepolia.base.org";
for (const url of [SRC_RPC, DST_RPC]) {
  if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(url)) fail(`${url} is a local node. CCTP needs the real testnets: a fork's burn is never attested.`);
}

function loadKey(): Hex | undefined {
  const file = process.env.CCTP_KEY_FILE;
  const raw = file ? readFileSync(file.replace(/^~(?=\/)/, homedir()), "utf8") : process.env.CCTP_KEY;
  if (!raw) return undefined;
  const key = raw.trim();
  if (!/^(0x)?[0-9a-fA-F]{64}$/.test(key)) fail("the key must be 32 bytes of hex"); // never echo the value
  return (key.startsWith("0x") ? key : `0x${key}`) as Hex;
}
const key = loadKey();
const account = key ? privateKeyToAccount(key) : undefined;
const sender = (account?.address ?? process.env.CCTP_ADDRESS) as Address | undefined;
if (!dry && !account) fail("set CCTP_KEY_FILE or CCTP_KEY (or pass --dry to only read)");
if (!sender || !isAddress(sender)) fail("no address to read: set CCTP_ADDRESS, or a key");
const recipient = (process.env.CCTP_RECIPIENT ?? sender) as Address;
if (!isAddress(recipient)) fail("CCTP_RECIPIENT is not an address");
const amount = parseUnits(process.env.CCTP_AMOUNT ?? "20", 6);
if (amount <= 0n) fail("CCTP_AMOUNT must be more than 0");
const threshold = process.env.CCTP_FAST === "1" ? FAST : STANDARD;

const src = createPublicClient({ chain: sepolia, transport: http(SRC_RPC) });
const dst = createPublicClient({ chain: baseSepolia, transport: http(DST_RPC) });
const srcWallet = account && createWalletClient({ account, chain: sepolia, transport: http(SRC_RPC) });
const dstWallet = account && createWalletClient({ account, chain: baseSepolia, transport: http(DST_RPC) });
const usdc = (v: bigint) => formatUnits(v, 6);
const srcTx = (h: string) => `https://sepolia.etherscan.io/tx/${h}`;
const dstTx = (h: string) => `https://sepolia.basescan.org/tx/${h}`;

// ── the wiring, read from the chains rather than trusted ────────────────────────────────────────────────────────────
const [srcId, dstId, srcDomain, dstDomain] = await Promise.all([
  src.getChainId(),
  dst.getChainId(),
  src.readContract({ address: MESSAGE_TRANSMITTER, abi: messageTransmitter, functionName: "localDomain" }),
  dst.readContract({ address: MESSAGE_TRANSMITTER, abi: messageTransmitter, functionName: "localDomain" }),
]);
if (srcId !== sepolia.id || dstId !== baseSepolia.id) fail(`wrong chains: source ${srcId}, destination ${dstId}`);
if (srcDomain !== SRC_DOMAIN || dstDomain !== DST_DOMAIN) fail(`unexpected CCTP domains: ${srcDomain} → ${dstDomain}`);

async function balances(label: string) {
  const [srcEth, dstEth, srcUsdc, dstUsdc] = await Promise.all([
    src.getBalance({ address: sender! }),
    dst.getBalance({ address: sender! }),
    src.readContract({ address: USDC_SRC, abi: erc20, functionName: "balanceOf", args: [sender!] }),
    dst.readContract({ address: USDC_DST, abi: erc20, functionName: "balanceOf", args: [recipient] }),
  ]);
  console.log(`${label}`);
  console.log(`  Sepolia       ${usdc(srcUsdc)} USDC · ${formatEther(srcEth)} ETH   (sender ${sender})`);
  console.log(`  Base Sepolia  ${usdc(dstUsdc)} USDC   (recipient ${recipient}) · sender has ${formatEther(dstEth)} ETH for step 4`);
  return { srcEth, dstEth, srcUsdc, dstUsdc };
}

type IrisMessage = {
  status: string;
  message: Hex;
  attestation: Hex | "PENDING";
  eventNonce?: Hex;
  delayReason?: string | null;
  decodedMessage?: {
    sourceDomain: string; destinationDomain: string; nonce: Hex; minFinalityThreshold: string; finalityThresholdExecuted: string;
    decodedMessageBody?: { mintRecipient: string; amount: string; maxFee: string; feeExecuted: string };
  } | null;
};

/// Step 3. Iris answers 404 until it has indexed the burn, then "pending_confirmations", then "complete".
async function waitForAttestation(burnTx: Hex): Promise<IrisMessage> {
  const url = `${IRIS}/v2/messages/${SRC_DOMAIN}?transactionHash=${burnTx}`;
  const started = Date.now();
  const limitMs = 45 * 60_000;
  let last = "";
  for (;;) {
    let state = "not indexed yet";
    try {
      const res = await fetch(url);
      if (res.ok) {
        const m = ((await res.json()) as { messages?: IrisMessage[] }).messages?.[0];
        if (m?.status === "complete" && m.attestation !== "PENDING") return m;
        if (m) state = m.status + (m.delayReason ? ` (${m.delayReason})` : "");
      } else if (res.status !== 404) state = `Iris HTTP ${res.status}`;
    } catch (e) {
      state = `Iris unreachable: ${(e as Error).message}`;
    }
    const mins = ((Date.now() - started) / 60_000).toFixed(1);
    if (state !== last) console.log(`  ${mins} min · ${state}`);
    else process.stdout.write(`  ${mins} min · ${state}\r`);
    last = state;
    if (Date.now() - started > limitMs) fail(`no attestation after 45 minutes. Nothing is lost: rerun with --resume ${burnTx}`);
    await new Promise((r) => setTimeout(r, threshold === FAST ? 3_000 : 15_000));
  }
}

/// Step 4. Hand the message and Circle's signature to Base Sepolia's MessageTransmitterV2, which checks the signature
/// and the nonce, then has TokenMessengerV2 mint to the recipient written inside the message.
async function mint(m: IrisMessage) {
  const body = m.decodedMessage?.decodedMessageBody;
  const nonce = m.decodedMessage?.nonce ?? m.eventNonce;
  if (m.decodedMessage) {
    console.log(`  message: domain ${m.decodedMessage.sourceDomain} → ${m.decodedMessage.destinationDomain}, finality ${m.decodedMessage.finalityThresholdExecuted}, nonce ${nonce}`);
    if (body) console.log(`           mint ${usdc(BigInt(body.amount) - BigInt(body.feeExecuted))} USDC to ${body.mintRecipient} (fee ${usdc(BigInt(body.feeExecuted))})`);
    if (m.decodedMessage.destinationDomain !== String(DST_DOMAIN)) fail(`this burn goes to domain ${m.decodedMessage.destinationDomain}, not Base Sepolia`);
  }
  // A message can be delivered once: the nonce is the replay protection.
  if (nonce) {
    const used = await dst.readContract({ address: MESSAGE_TRANSMITTER, abi: messageTransmitter, functionName: "usedNonces", args: [nonce] });
    if (used !== 0n) return console.log("✓ already delivered on Base Sepolia (the nonce is used). Nothing to send.");
  }
  if (dry || !dstWallet) {
    await dst.simulateContract({ address: MESSAGE_TRANSMITTER, abi: messageTransmitter, functionName: "receiveMessage", args: [m.message, m.attestation as Hex], account: sender });
    return console.log("  dry run: receiveMessage simulates fine, not sent.");
  }
  console.log("4/4 receiveMessage on Base Sepolia");
  const hash = await dstWallet.writeContract({ address: MESSAGE_TRANSMITTER, abi: messageTransmitter, functionName: "receiveMessage", args: [m.message, m.attestation as Hex] });
  const receipt = await dst.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") fail(`receiveMessage reverted: ${dstTx(hash)}`);
  console.log(`  ✓ ${dstTx(hash)}`);
}

// ── resume: steps 3 and 4 only ──────────────────────────────────────────────────────────────────────────────────────
if (resumeTx) {
  console.log(`resuming burn ${resumeTx}\n3/4 waiting for Circle's attestation`);
  await mint(await waitForAttestation(resumeTx));
  if (!dry) await balances("after");
  process.exit(0);
}

// ── the fee, from Circle: basis points of the amount per finality threshold (standard is 0) ─────────────────────────
const fees = (await (await fetch(`${IRIS}/v2/burn/USDC/fees/${SRC_DOMAIN}/${DST_DOMAIN}`)).json()) as { finalityThreshold: number; minimumFee: number }[];
const bps = fees.find((f) => f.finalityThreshold === threshold)?.minimumFee;
if (bps === undefined) fail(`Circle lists no fee for threshold ${threshold}: ${JSON.stringify(fees)}`);
// minimumFee can be a fraction of a basis point, so work in millionths and round up.
const maxFee = (amount * BigInt(Math.ceil(bps * 100)) + 999_999n) / 1_000_000n;

console.log(`CCTP V2 · Ethereum Sepolia (domain ${SRC_DOMAIN}) → Base Sepolia (domain ${DST_DOMAIN})`);
console.log(`send ${usdc(amount)} USDC · ${threshold === FAST ? "fast" : "standard"} transfer (threshold ${threshold}) · fee ${bps} bps → maxFee ${usdc(maxFee)} USDC\n`);
const before = await balances("before");
// In a dry run these are reported and the plan is still printed.
const need = (ok: boolean, msg: string) => {
  if (ok) return;
  if (!dry) fail(msg);
  console.log(`  ✗ a real run would stop here: ${msg}`);
};
need(before.srcUsdc >= amount, `the sender holds ${usdc(before.srcUsdc)} USDC on Sepolia, less than ${usdc(amount)}. Faucet: https://faucet.circle.com (Ethereum Sepolia)`);
need(before.srcEth > 0n, "the sender has no ETH on Sepolia for gas");
// Checked before the burn, not after: a burn with nobody able to deliver it just sits there.
need(before.dstEth > 0n, "the sender has no ETH on Base Sepolia to send step 4");

const allowance = await src.readContract({ address: USDC_SRC, abi: erc20, functionName: "allowance", args: [sender, TOKEN_MESSENGER] });
const burnArgs = [amount, DST_DOMAIN, pad(recipient), USDC_SRC, ZERO32, maxFee, threshold] as const;

if (dry || !srcWallet) {
  console.log(`\ndry run, nothing sent. Would do:`);
  console.log(`  1. ${allowance >= amount ? `skip approve (allowance is ${usdc(allowance)})` : `USDC.approve(${TOKEN_MESSENGER}, ${amount})`}`);
  console.log(`  2. TokenMessengerV2.depositForBurn(${burnArgs.join(", ")})`);
  console.log(`  3. poll ${IRIS}/v2/messages/${SRC_DOMAIN}?transactionHash=<burn tx>`);
  console.log(`  4. MessageTransmitterV2.receiveMessage(message, attestation) on Base Sepolia`);
  process.exit(0);
}

// ── 1. approve ──────────────────────────────────────────────────────────────────────────────────────────────────────
// TokenMessengerV2 pulls the USDC with transferFrom before burning it, so it needs an allowance. Exactly the amount.
if (allowance >= amount) console.log(`\n1/4 approve: skipped, allowance is already ${usdc(allowance)}`);
else {
  console.log(`\n1/4 approve ${usdc(amount)} USDC to TokenMessengerV2`);
  const hash = await srcWallet.writeContract({ address: USDC_SRC, abi: erc20, functionName: "approve", args: [TOKEN_MESSENGER, amount] });
  const receipt = await src.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") fail(`approve reverted: ${srcTx(hash)}`);
  console.log(`  ✓ ${srcTx(hash)}`);
}

// ── 2. depositForBurn ───────────────────────────────────────────────────────────────────────────────────────────────
console.log(`2/4 depositForBurn: burn on Sepolia, addressed to ${recipient} on domain ${DST_DOMAIN}`);
const { request } = await src.simulateContract({ address: TOKEN_MESSENGER, abi: tokenMessenger, functionName: "depositForBurn", args: burnArgs, account: account! });
const burnTx = await srcWallet.writeContract(request);
// Printed before waiting: from here the USDC is gone from Sepolia, and this hash is what gets it out the other side.
console.log(`  sent ${srcTx(burnTx)}\n  if anything below is interrupted: pnpm cctp:bridge --resume ${burnTx}`);
const burnReceipt = await src.waitForTransactionReceipt({ hash: burnTx });
if (burnReceipt.status !== "success") fail(`depositForBurn reverted: ${srcTx(burnTx)}`);
console.log(`  ✓ mined in block ${burnReceipt.blockNumber}`);

// ── 3. attestation ──────────────────────────────────────────────────────────────────────────────────────────────────
console.log(`3/4 waiting for Circle's attestation${threshold === STANDARD ? " (the burn's block has to finalize first: about 15-20 minutes)" : ""}`);
const attested = await waitForAttestation(burnTx);
console.log(`  ✓ attested`);

// ── 4. receiveMessage ───────────────────────────────────────────────────────────────────────────────────────────────
await mint(attested);
const after = await balances("\nafter");
console.log(`\nSepolia ${usdc(before.srcUsdc)} → ${usdc(after.srcUsdc)} USDC · Base Sepolia ${usdc(before.dstUsdc)} → ${usdc(after.dstUsdc)} USDC`);
