// P4 e2e (verex smart wallets WP7, 2026-12-02): the rabbit agent draws jUSD from a
// 7702-upgraded owner U, inside the cap the chain enforces, and stops once U disables
// the delegation on-chain.
//
// Run from the rabbit root, against the local Sepolia fork on :8545:
//   /Users/jay/work/verex/packages/api/node_modules/.bin/tsx scripts/p4-7702-e2e.mts
//
// Safety rules this script keeps:
//   - Fork guard first: loopback RPC, eth_chainId 0xaa36a7, web3_clientVersion "anvil/…".
//   - Only fresh in-memory keys (U and the agent) sign anything; both get ETH from
//     anvil_setBalance. jUSD comes from U calling the token's permissionless mint itself,
//     so no operator key signs on the fork. It never reads .env.
//   - No evm_increaseTime / evm_mine; the expiry is block time + 1 h and never reached.
//   - .delegation-anvil.json is never read: DELEGATION_DEPLOYMENT points at a missing
//     file, and the DelegationManager must be the canonical v1.3.0 one.
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  formatUnits,
  http,
  maxUint256,
  parseAbi,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const RPC = "http://127.0.0.1:8545";
const VEREX_API = "http://127.0.0.1:4000";
const CANONICAL_DM = "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3";
const DELEGATOR_7702 = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";

let checks = 0;
let failures = 0;
function check(ok: boolean, label: string, detail = "") {
  checks++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

async function rpc<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = (await res.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result as T;
}

// ── 0. Fork guard (T16). Nothing is sent before all three hold.
{
  const host = new URL(RPC).hostname;
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(host)) throw new Error(`fork guard: ${RPC} is not loopback`);
  const chainId = await rpc<string>("eth_chainId");
  if (chainId !== "0xaa36a7") throw new Error(`fork guard: eth_chainId ${chainId}, expected 0xaa36a7`);
  const client = await rpc<string>("web3_clientVersion");
  if (!client.startsWith("anvil/")) throw new Error(`fork guard: web3_clientVersion ${client} is not anvil`);
  console.log(`fork guard ok: ${RPC} · ${chainId} · ${client}`);
}

// lib/delegation and lib/agent-wallet read these when first used, so set them before
// importing. The agent is a fresh key too: rabbit's real AGENT_PRIVATE_KEY stays out of this.
process.env.ANVIL_RPC_URL = RPC;
process.env.DELEGATION_DEPLOYMENT = "/nonexistent/p4-e2e-must-not-read-delegation-anvil.json";
process.env.AGENT_PRIVATE_KEY = generatePrivateKey();

const D = await import("../lib/delegation.ts");
const { agentAddress } = await import("../lib/agent-wallet.ts");

const cfg = (await (await fetch(`${VEREX_API}/config`)).json()) as {
  chainId: number;
  jusd: Address;
  ctf: Address;
  exchange: Address;
};
if (cfg.chainId !== 11155111 || !cfg.jusd || !cfg.ctf || !cfg.exchange) {
  throw new Error(`verex /config is not the 11155111 fork: ${JSON.stringify(cfg)}`);
}

const env = await D.loadEnv();
const dm = (env.environment as { DelegationManager: Address }).DelegationManager;
check(env.chainId === 11155111 && dm === CANONICAL_DM, "delegation env is the canonical v1.3.0 set", `DM ${dm}`);

const chain = defineChain({
  id: 11155111,
  name: "sepolia-fork",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const pub = createPublicClient({ chain, transport: http(RPC) });
const jusdOf = (a: Address) =>
  pub.readContract({ address: cfg.jusd, abi: erc20Abi, functionName: "balanceOf", args: [a] }).then((v) => formatUnits(v, 6));
const fail = (e: unknown) => String(e instanceof Error ? e.message : e);

// ── 1. Fresh U and agent, ETH from anvil_setBalance, jUSD from the faucet mint.
const u = privateKeyToAccount(generatePrivateKey());
const U = u.address;
const agent = agentAddress();
for (const a of [U, agent]) {
  const [nonce, code] = await Promise.all([pub.getTransactionCount({ address: a }), pub.getCode({ address: a })]);
  if (nonce !== 0 || (code && code !== "0x")) throw new Error(`${a} is not fresh`);
  await rpc("anvil_setBalance", [a, "0xde0b6b3a7640000"]); // 1 ETH
}
console.log(`U ${U}\nagent ${agent}`);

const uWallet = createWalletClient({ account: u, chain, transport: http(RPC) });
const mintHash = await uWallet.writeContract({
  address: cfg.jusd,
  abi: parseAbi(["function mint(address to, uint256 amount)"]),
  functionName: "mint",
  args: [U, parseUnits("100", 6)],
});
await pub.waitForTransactionReceipt({ hash: mintHash });
check((await jusdOf(U)) === "100", "U holds 100 jUSD from the faucet mint");

// ── 2. Self-upgrade U: a type-4 transaction to itself, as on rabbit's /live/7702.
{
  const authorization = await uWallet.signAuthorization({ contractAddress: DELEGATOR_7702, executor: "self" });
  const calls = [
    {
      target: cfg.jusd,
      value: 0n,
      callData: encodeFunctionData({
        abi: parseAbi(["function approve(address,uint256)"]),
        functionName: "approve",
        args: [cfg.exchange, maxUint256],
      }),
    },
    {
      target: cfg.ctf,
      value: 0n,
      callData: encodeFunctionData({
        abi: parseAbi(["function setApprovalForAll(address,bool)"]),
        functionName: "setApprovalForAll",
        args: [cfg.exchange, true],
      }),
    },
  ];
  const BATCH = ("0x01" + "00".repeat(31)) as Hex;
  const executionCalldata = encodeAbiParameters(
    [
      {
        type: "tuple[]",
        components: [
          { name: "target", type: "address" },
          { name: "value", type: "uint256" },
          { name: "callData", type: "bytes" },
        ],
      },
    ],
    [calls],
  );
  const data = encodeFunctionData({
    abi: parseAbi(["function execute(bytes32 mode, bytes executionCalldata)"]),
    functionName: "execute",
    args: [BATCH, executionCalldata],
  });
  const hash = await uWallet.sendTransaction({ to: U, data, authorizationList: [authorization] });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  check(receipt.status === "success" && receipt.type === "eip7702", "U self-upgrade is one type-4 tx", `${hash} gas ${receipt.gasUsed}`);
  const status = await D.owner7702Status(U);
  check(status.upgraded, "owner7702Status(U).upgraded", `code ${status.code}`);
}

// ── 3. buildMandate: cap 10, expiry = block time + 1 h (the enforcer reads block time).
const latest = await pub.getBlock({ blockTag: "latest" });
const delegation = await D.buildMandate({
  delegator: U,
  capJusd: 10,
  expiresAtSec: Number(latest.timestamp) + 3600,
  jusd: cfg.jusd,
});
check(delegation.delegator === U && delegation.delegate === agent, "mandate is U → agent", `${delegation.caveats.length} caveats`);

// ── 4. U signs it the way a direct-signing wallet does: eth_signTypedData_v4 on the JSON payload.
const typedData = await D.mandateTypedData(delegation);
const signature = await u.signTypedData(JSON.parse(JSON.stringify(typedData)));
const mandate = D.parseStoredMandate({ ...delegation, signature, delegatorKind: "7702" });
if (!mandate || mandate.kind !== "signed-delegation") throw new Error("stored mandate did not parse as a signed delegation");
check(mandate.delegatorKind === "7702", "stored JSON round-trips delegatorKind 7702");
check((await D.recoverMandateSigner(mandate.delegation)) === U, "signature recovers to U");

// ── 4b. The server derives the delegator kind itself (wave 1F); nothing here is sent.
{
  const mine = await D.deriveDelegatorKind(U, U);
  check(mine.kind === "7702" && mine.upgraded, "deriveDelegatorKind(U, U) is 7702 and upgraded", mine.kind === "7702" ? `code ${mine.code}` : mine.kind);
  const fresh = privateKeyToAccount(generatePrivateKey()).address;
  const bare = await D.deriveDelegatorKind(fresh, fresh);
  check(bare.kind === "7702" && !bare.upgraded, "deriveDelegatorKind(fresh, fresh) is 7702 but not upgraded (POST answers 409)");
  const other = await D.deriveDelegatorKind(U, agent);
  const hybrid = (await D.ownerSmartAccount(U)).address;
  check(other.kind === "hybrid" && other.hybridAddress === hybrid, "deriveDelegatorKind(U, other) is hybrid with U's Hybrid address", hybrid);
  // A row stored before the fix, with no delegatorKind, reads as "hybrid" but is U's own
  // delegation; the on-chain disable is still offered, because it keys on delegator == owner.
  const legacy = D.parseStoredMandate({ ...delegation, signature });
  const legacyCall = legacy ? await D.disableDelegationCall(legacy, U) : null;
  check(legacy?.delegatorKind === "hybrid" && legacyCall?.from === U, "a legacy row labelled hybrid still gets disableDelegation from U");
}

// ── 5. A draw of 5 simulates and redeems.
{
  const sim = await D.simulateMandateDraw({ mandate, jusd: cfg.jusd, amountJusd: 5 });
  check(sim.ok, "simulateMandateDraw(5) ok", sim.ok ? "" : sim.reason);
  // A thrown redeem is a FAIL line, not a crash, so the summary still counts every check.
  const sent = await D.redeemMandate({ mandate, jusd: cfg.jusd, amountJusd: 5 }).then(
    (tx) => ({ ok: true as const, tx }),
    (e: unknown) => ({ ok: false as const, reason: fail(e) }),
  );
  check(sent.ok, "redeemMandate(5) mined", sent.ok ? sent.tx : sent.reason.replace(/\s+/g, " ").slice(0, 160));
  check((await jusdOf(agent)) === "5" && (await jusdOf(U)) === "95", "agent +5, U −5");
}

// ── 6. Six more would reach 11 > 10: the ERC20TransferAmountEnforcer refuses.
{
  const sim = await D.simulateMandateDraw({ mandate, jusd: cfg.jusd, amountJusd: 6 });
  check(!sim.ok && sim.reason.includes("allowance-exceeded"), "simulateMandateDraw(6) refused", sim.ok ? "it passed" : sim.reason.replace(/\s+/g, " ").slice(-90));
  const sent = await D.redeemMandate({ mandate, jusd: cfg.jusd, amountJusd: 6 }).then(
    (tx) => ({ ok: true as const, tx }),
    (e: unknown) => ({ ok: false as const, reason: fail(e) }),
  );
  check(!sent.ok && sent.reason.includes("allowance-exceeded"), "redeemMandate(6) reverts with allowance-exceeded", sent.ok ? `mined ${sent.tx}` : "");
}

// ── 7. U disables the delegation on-chain, from its own address.
{
  const call = await D.disableDelegationCall(mandate, U);
  if (!call) throw new Error("disableDelegationCall returned null for a 7702 mandate");
  check(call.from === U && call.to === CANONICAL_DM, "disable call is from U to the DM");
  const hash = await uWallet.sendTransaction({ to: call.to, data: call.data });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  check(receipt.status === "success", "U sent disableDelegation", hash);
  check(await D.isDelegationDisabled(call.to, call.delegationHash), "DM.disabledDelegations(hash) is true", call.delegationHash);
}

// ── 8. Even a draw well inside the remaining 5 now reverts.
{
  const sim = await D.simulateMandateDraw({ mandate, jusd: cfg.jusd, amountJusd: 1 });
  check(!sim.ok, "simulateMandateDraw(1) refused after disable", sim.ok ? "it passed" : sim.reason.replace(/\s+/g, " ").slice(0, 160));
  const sent = await D.redeemMandate({ mandate, jusd: cfg.jusd, amountJusd: 1 }).then(
    (tx) => ({ ok: true as const, tx }),
    (e: unknown) => ({ ok: false as const, reason: fail(e) }),
  );
  check(!sent.ok, "redeemMandate(1) reverts after disable", sent.ok ? `mined ${sent.tx}` : sent.reason.replace(/\s+/g, " ").slice(0, 160));
  check((await jusdOf(agent)) === "5" && (await jusdOf(U)) === "95", "balances unchanged: agent 5, U 95");
}

console.log(
  failures === 0
    ? `\nP4 7702 e2e: ${checks}/${checks} checks passed`
    : `\nP4 7702 e2e: ${checks - failures}/${checks} passed, ${failures} FAILED`,
);
process.exit(failures === 0 ? 0 : 1);
