// The kind adapters (spec dec-02 §2.6, WP10b): one object per trading-account
// kind that knows how that kind sets up, signs an order, signs a cancel and
// redeems. The trade panel, open orders and the portfolio call the adapter
// and never branch on the kind themselves.
//
//   kind   │ module      │ type │ gasless │ owner
//   eoa    │ eoa.ts      │ 0    │ no      │ a provider wallet trading as itself (today's flow)
//   7702   │ k7702.ts    │ 0    │ local   │ a wallet upgraded to Verex's 7702 delegator, or the Verex wallet (WP11)
//   safe   │ safe.ts     │ 2    │ yes     │ the owner's Polymarket-style Safe (WP12)
//   4337   │ aa4337.ts   │ 3    │ yes     │ the owner's HybridDeleGator account on exchange B (WP13)
//
// This file holds the shared types and the small pure helpers. It imports
// nothing heavy (no @verex/sdk at runtime), so a page can use the helpers
// without pulling the signing code into its bundle.
import { getAddress, parseUnits } from "viem";
import { RelayError, relayErrorKey } from "../api.js";
import { walletErrorText } from "../wallets.js";
/// The allowance the plain wallet's approve step grants by default — the
/// same figure the API approves for a demo wallet (book.ts ensureFunds).
export const APPROVE_JUSD_E6 = parseUnits("1000000000", 6);
/// An adapter (or one path of it) that a later work package fills in.
export class KindNotImplementedError extends Error {
    constructor(what) {
        super(`${what} is not implemented yet`);
        this.what = what;
        this.name = "KindNotImplementedError";
    }
}
/// An adapter whose every step rejects with KindNotImplementedError.
export function notImplementedAdapter(kind, signatureType, gasless, what) {
    const fail = async () => {
        throw new KindNotImplementedError(what);
    };
    return { kind, signatureType, gasless, needsSetup: fail, setup: fail, signOrder: fail, signCancel: fail, redeem: fail };
}
// ── Pure helpers ────────────────────────────────────────────────────────────
export function capabilitiesFor(owner, atomic) {
    return atomic ? { owner: owner.kind, atomic } : { owner: owner.kind };
}
/// True when this owner can sign right now: the Verex wallet always (its key
/// is read at signing), a provider wallet once its provider is confirmed.
export const canSignFor = (owner, provider) => owner?.kind === "local" || (owner?.kind === "provider" && provider !== null);
/// A trading account as a string, for memo and effect keys: WalletProvider
/// builds a fresh account object on some renders, and a dependency on the
/// object itself would re-run a read on every one of them.
export const accountKey = (a) => a ? [a.kind, a.address, a.owner, a.deployed, a.delegate ?? ""].join("|") : "";
/// `/config` as an adapter needs it, or null while the chain or one of the
/// three contracts is missing (the panel then says `wallet.noChain`).
/// Throws on a malformed address, like the reads it replaces.
export function kindConfig(config) {
    if (!config.chainId || !config.exchange || !config.ctf || !config.jusd)
        return null;
    return {
        ...config,
        exchange: getAddress(config.exchange),
        ctf: getAddress(config.ctf),
        jusd: getAddress(config.jusd),
    };
}
/// The setup button's label. A plain wallet keeps today's "Approve for
/// trading"; a provider wallet that can batch gets "Approve in one step";
/// gasless kinds say what their setup does.
export function setupButtonKey(adapter, caps, state) {
    if (adapter.gasless) {
        if (!state.deployed && adapter.kind === "safe")
            return "setup.safeCreate";
        if (!state.deployed && adapter.kind === "4337")
            return "setup.aaEnable";
        return "setup.gasless";
    }
    if (caps.atomic === "ready" || caps.atomic === "supported")
        return "setup.oneClick";
    return "approve.button";
}
/// The kind's short label for the portfolio's balance card. Null for a plain
/// wallet, whose card keeps today's "Wallet balance" alone.
export function kindLabelKey(account) {
    switch (account?.kind) {
        case "7702":
            // Not upgraded yet: only the Verex wallet is a 7702 account before its setup.
            return account.deployed ? "wallet.badge7702" : "nav.verexWalletShort";
        case "safe":
            return "wallet.badgeSafe";
        case "4337":
            return "wallet.badge4337";
        default:
            return null;
    }
}
/// One line for the UI: a relayer refusal in its own words (429, 503, …),
/// everything else as `walletErrorText` says it.
export function actionErrorText(e, t) {
    if (e instanceof RelayError)
        return t(relayErrorKey(e.kind), { reason: e.message });
    return walletErrorText(e, t);
}
