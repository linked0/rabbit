// lib/agent-stop.ts — "Stop and return" (plan S5, spec 7.2). 2026-12-11.
//
// Stop ends what the agent holds for its owner: the scheduler stops, the agent's open Verex orders are cancelled,
// the outcome tokens it bought go to the owner, and jUSD that was drawn through the mandate but never spent goes
// back too. Revoking the mandate itself stays where it was (DELETE /api/agent/mandate and the owner's wallet);
// the Mandate panel starts that flow right after this call.
//
// This file and the rule tick's buy sequence are the only places that know where the money sits (plan 8.6).
// In phase 2 (one 4337 account the user owns) there is nothing to return, and this file goes away.
//
// Rules this file keeps:
//   - Every step answers `{ step, ok, txHash?, detail }`. A failed step does not stop the later ones, and nothing
//     is retried silently.
//   - Token amounts come from the chain (`ct.balanceOf1155`), never from Verex's position list. Each transfer is
//     simulated first; a revert is recorded and nothing is sent for that token.
//   - jUSD: only the unfilled part of this mandate's orders that THIS call cancelled (see `unusedJusdE6`), never
//     more than the agent's balance or the mandate's draws. That amount is certain — Verex reports exactly what it
//     cancelled, and no settlement will ever pull it — and it cannot be counted twice, because an order is cancelled
//     only once. This is narrower than spec 7.2 step 5 ("min(balance, drawnJusd)"), which would also send jUSD the
//     agent's filled orders already used (taken from its other funds), or jUSD a fill not yet settled still needs.
//     Draws whose order "failed" are NOT returned automatically: the error may have come after Verex saved a fill
//     (a timeout or a 5xx), and its settlement would then need that jUSD. The step names their total instead.
//     (Security review, 2026-12-11: the first version recounted failed draws on every press.)
//   - Only mandates with an on-chain delegation: a DB-only mandate drew nothing from an owner, and its owner address
//     was never signed for, so nothing is sent to it.
//   - Tokens: only in markets this mandate traded. Known limit: the agent holds one balance per token, so if an
//     older mandate traded the same market and its owner never pressed Stop, those tokens go to this owner too.
//     Granting a mandate revokes the previous one, and every owner is on the ALLOWED_EMAILS list; a per-mandate
//     token ledger would close this (security re-review, 2026-12-11).
//   - The stop waits for a running scheduler tick to finish, and the tick and scheduler-start routes refuse while a
//     stop runs (`stopInProgress`), so no order is placed after the cancel step.
//   - One stop at a time (a flag on globalThis).
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  erc20Abi,
  formatUnits,
  getAddress,
  http,
  parseUnits,
  type Address,
} from "viem";
import { ct } from "@verex/sdk";
import { prisma } from "@/lib/db";
import { agentAccount, agentAddress } from "@/lib/agent-wallet";
import { parseStoredMandate, storedDelegator } from "@/lib/delegation";
import { stopScheduler, schedulerState } from "@/lib/agent-scheduler";
import { agentOpenOrders, cancelAgentOrder, verex } from "@/lib/verex-client";

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

export type StopStep = { step: string; ok: boolean; txHash?: string; detail: string };
export type StopResult = { status: number; owner: string | null; mandateId: string | null; steps: StopStep[] };

const ERC1155_TRANSFER_ABI = [
  {
    name: "safeTransferFrom",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "id", type: "uint256" },
      { name: "amount", type: "uint256" },
      { name: "data", type: "bytes" },
    ],
    outputs: [],
  },
] as const;

const msg = (e: unknown) => {
  const x = e as { shortMessage?: string; message?: string };
  return String(x?.shortMessage ?? x?.message ?? e).slice(0, 240);
};
const short = (h: string) => `${h.slice(0, 10)}…`;
const E6 = 1_000_000;

/// jUSD the agent drew for this mandate and will now never spend, in micro-jUSD: the unfilled remainder of this
/// mandate's BUY orders that this call cancelled (cancelled size × the order's price). A filled order's jUSD is
/// spent, or is about to be pulled by its settlement, so it is never counted.
export function unusedJusdE6(cancelled: { price: number; cancelledSize: number }[]): bigint {
  let total = 0n;
  // Floor each product: round down, so the return can only be short by a micro-jUSD, never over.
  for (const c of cancelled) {
    total += (BigInt(Math.round(c.cancelledSize * E6)) * BigInt(Math.round(c.price * E6))) / BigInt(E6);
  }
  return total;
}

type Store = { busy: boolean };
const store: Store = ((globalThis as Record<string, unknown>).__agentStop as Store) ?? { busy: false };
(globalThis as Record<string, unknown>).__agentStop = store;

/// True while "Stop and return" runs. The tick route and the scheduler's start refuse then.
export function stopInProgress(): boolean {
  return store.busy;
}

/// How long the stop waits for a scheduler tick that is already running (an LLM estimate can take a while).
const TICK_WAIT_MS = 90_000;

export async function stopAndReturn(): Promise<StopResult> {
  if (store.busy) {
    return { status: 409, owner: null, mandateId: null, steps: [{ step: "stop", ok: false, detail: "a stop is already running — wait for it" }] };
  }
  store.busy = true;
  try {
    return await run();
  } finally {
    store.busy = false;
  }
}

async function run(): Promise<StopResult> {
  const steps: StopStep[] = [];
  const agent = agentAddress();

  // ── 1. Stop the scheduler.
  const wasRunning = schedulerState().running;
  stopScheduler();
  // A tick already running may still draw and place an order; wait for it, so step 3 sees that order.
  const waitUntil = Date.now() + TICK_WAIT_MS;
  while (schedulerState().busy && Date.now() < waitUntil) await new Promise((r) => setTimeout(r, 250));
  if (schedulerState().busy) {
    steps.push({
      step: "scheduler",
      ok: false,
      detail: `stopped, but a tick is still running after ${TICK_WAIT_MS / 1000} s — nothing else was done; press again when it ends`,
    });
    return { status: 409, owner: null, mandateId: null, steps };
  }
  steps.push({ step: "scheduler", ok: true, detail: wasRunning ? "stopped" : "was not running" });

  // ── 2. The mandate and the owner. The active mandate; after a revoke, the newest one, so the button can be
  //       pressed again for tokens of a fill that settled late (spec 7.2, last paragraph).
  const active = await prisma.mandate.findFirst({ where: { agent, revokedAt: null }, orderBy: { createdAt: "desc" } });
  const mandate = active ?? (await prisma.mandate.findFirst({ where: { agent }, orderBy: { createdAt: "desc" } }));
  if (!mandate) {
    steps.push({ step: "owner", ok: false, detail: "no mandate for this agent — nothing to return to" });
    return { status: 404, owner: null, mandateId: null, steps };
  }
  let owner: Address;
  try {
    owner = getAddress(storedDelegator(mandate.delegation) ?? mandate.owner);
  } catch {
    steps.push({ step: "owner", ok: false, detail: `the mandate's owner is not an address: ${mandate.owner}` });
    return { status: 500, owner: null, mandateId: mandate.id, steps };
  }
  const onChain = parseStoredMandate(mandate.delegation) !== null;
  steps.push({
    step: "owner",
    ok: true,
    detail: onChain
      ? `returning to ${owner} (${active ? "active mandate" : "mandate already revoked"})`
      : "DB-only mandate — nothing was drawn from an owner's account, so nothing will be sent; open orders are still cancelled",
  });

  // ── 3. Cancel the agent's open orders.
  const traded = await prisma.agentTick.findMany({
    where: { mandateId: mandate.id, verdict: "TRADED" },
    select: { verexOrderId: true, marketSlug: true, spentJusd: true },
  });
  const ownOrderIds = new Set(traded.filter((t) => t.verexOrderId).map((t) => t.verexOrderId!));
  const tradedMarkets = new Set(traded.map((t) => t.marketSlug));
  const cancelled: { price: number; cancelledSize: number }[] = [];
  try {
    const open = await agentOpenOrders(agent);
    if (!open.length) steps.push({ step: "cancel", ok: true, detail: "no open orders" });
    for (const o of open) {
      const label = `${o.side} ${Number(o.size).toFixed(2)} ${o.outcome.label} @ ${Number(o.price).toFixed(2)} · ${o.market.slug}`;
      try {
        const r = await cancelAgentOrder(o);
        if (r.httpStatus === 200) {
          // Never trust Verex for more than the order could have left: size − filled, from the listing above.
          const left = Math.max(0, Number(o.size) - Number(o.sizeFilled));
          const size = Math.min(Math.max(0, Number(r.cancelledSize ?? 0)), left);
          if (o.side === "BUY" && ownOrderIds.has(o.id)) cancelled.push({ price: Number(o.price), cancelledSize: size });
          steps.push({ step: "cancel", ok: true, detail: `cancelled ${label} (${size.toFixed(2)} unfilled)` });
        } else if (r.httpStatus === 409) {
          steps.push({ step: "cancel", ok: true, detail: `${label}: nothing left to cancel (${r.status ?? r.error ?? "closed"})` });
        } else {
          steps.push({ step: "cancel", ok: false, detail: `${label}: verex answered ${r.httpStatus} ${r.error ?? ""}`.trim() });
        }
      } catch (e) {
        steps.push({ step: "cancel", ok: false, detail: `${label}: ${msg(e)}` });
      }
    }
  } catch (e) {
    steps.push({ step: "cancel", ok: false, detail: `could not list open orders: ${msg(e)}` });
  }

  if (!onChain) return { status: 200, owner: null, mandateId: mandate.id, steps };

  // Chain clients, built as app/api/agent/approve/route.ts builds them. A failure here fails steps 4 and 5 only.
  let pub: ReturnType<typeof createPublicClient> | null = null;
  let wallet: ReturnType<typeof createWalletClient> | null = null;
  let cfg: Awaited<ReturnType<typeof verex.config>> | null = null;
  try {
    const probe = createPublicClient({ transport: http(RPC) });
    const chainId = await probe.getChainId();
    const chain = defineChain({
      id: chainId,
      name: `local-${chainId}`,
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [RPC] } },
    });
    pub = createPublicClient({ chain, transport: http(RPC) });
    wallet = createWalletClient({ account: agentAccount(), chain, transport: http(RPC) });
    cfg = await verex.config();
    if (!cfg.ctf || !cfg.jusd) throw new Error("verex /config has no ctf/jusd — is it seeded?");
  } catch (e) {
    steps.push({ step: "chain", ok: false, detail: `cannot reach the chain or verex: ${msg(e)}` });
    return { status: 502, owner, mandateId: mandate.id, steps };
  }

  // ── 4. Return the outcome tokens the agent holds on chain, in the markets this mandate traded.
  try {
    const positions = (await verex.wallet(agent)).positions.filter((p) => tradedMarkets.has(p.slug));
    const seen = new Set<string>();
    let sent = 0;
    for (const p of positions) {
      const key = `${p.slug}/${p.outcome}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = `${p.outcome} · ${p.slug}`;
      try {
        const market = await verex.market(p.slug);
        const tokenId = market.outcomes.find((o) => o.label === p.outcome)?.tokenId;
        if (!tokenId) throw new Error("outcome not found in the market");
        // The SDK types its client without an account; this one is the same client, so only the type is narrowed.
        const amount = await ct.balanceOf1155(pub as Parameters<typeof ct.balanceOf1155>[0], cfg.ctf!, agent, BigInt(tokenId));
        if (amount === 0n) continue; // nothing on chain yet (a fill not settled) or already returned
        const args = [agent, owner, BigInt(tokenId), amount, "0x"] as const;
        try {
          await pub.simulateContract({ account: agentAccount(), address: cfg.ctf!, abi: ERC1155_TRANSFER_ABI, functionName: "safeTransferFrom", args });
        } catch (e) {
          steps.push({ step: "tokens", ok: false, detail: `${formatUnits(amount, 6)} ${label}: simulation reverted, nothing sent — ${msg(e)}` });
          continue;
        }
        const hash = await wallet.writeContract({
          account: agentAccount(), chain: wallet.chain, address: cfg.ctf!, abi: ERC1155_TRANSFER_ABI, functionName: "safeTransferFrom", args,
        });
        const rc = await pub.waitForTransactionReceipt({ hash });
        const ok = rc.status === "success";
        if (ok) sent += 1;
        steps.push({ step: "tokens", ok, txHash: hash, detail: `${ok ? "sent" : "reverted:"} ${formatUnits(amount, 6)} ${label} (${short(hash)})` });
      } catch (e) {
        steps.push({ step: "tokens", ok: false, detail: `${label}: ${msg(e)}` });
      }
    }
    if (sent === 0 && !steps.some((s) => s.step === "tokens")) {
      steps.push({
        step: "tokens",
        ok: true,
        detail: tradedMarkets.size
          ? "the agent holds no outcome tokens of this mandate's markets on chain — nothing to send"
          : "this mandate made no trades — nothing to send",
      });
    }
  } catch (e) {
    steps.push({ step: "tokens", ok: false, detail: `could not read the agent's positions: ${msg(e)}` });
  }

  // ── 5. Return the unused jUSD: the unfilled part of this mandate's orders cancelled in step 3.
  const failedDraws = traded.filter((t) => !t.verexOrderId).reduce((a, t) => a + Number(t.spentJusd), 0);
  const failedNote =
    failedDraws > 0
      ? ` ${failedDraws.toFixed(2)} jUSD from draws whose order failed stays with the agent: Verex may have filled such an order before the error, so it is not returned automatically.`
      : "";
  try {
    const unused = unusedJusdE6(cancelled);
    const balance = await pub.readContract({ address: cfg.jusd!, abi: erc20Abi, functionName: "balanceOf", args: [agent] });
    const drawnCap = parseUnits(Number(mandate.drawnJusd).toFixed(6), 6);
    let amount = unused < balance ? unused : balance;
    if (amount > drawnCap) amount = drawnCap;
    if (amount === 0n) {
      steps.push({ step: "jusd", ok: true, detail: `no cancelled remainder to return.${failedNote}` });
    } else {
      const hash = await wallet.writeContract({
        account: agentAccount(), chain: wallet.chain, address: cfg.jusd!, abi: erc20Abi, functionName: "transfer", args: [owner, amount],
      });
      const rc = await pub.waitForTransactionReceipt({ hash });
      const ok = rc.status === "success";
      steps.push({
        step: "jusd",
        ok,
        txHash: hash,
        detail: `${ok ? "sent" : "reverted:"} ${formatUnits(amount, 6)} jUSD, the unfilled part of the cancelled orders (${short(hash)}).${failedNote}`,
      });
    }
  } catch (e) {
    steps.push({
      step: "jusd",
      ok: false,
      detail: `${msg(e)} — ${formatUnits(unusedJusdE6(cancelled), 6)} jUSD of cancelled remainder is left with the agent.${failedNote}`,
    });
  }

  return { status: 200, owner, mandateId: mandate.id, steps };
}
