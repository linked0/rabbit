"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CANCEL_DEADLINE_MAX_SEC = exports.CANCEL_ORDER_TYPES = void 0;
exports.cancelOrderTypedData = cancelOrderTypedData;
exports.signCancelOrder = signCancelOrder;
exports.recoverCancelSigner = recoverCancelSigner;
const viem_1 = require("viem");
const accounts_1 = require("viem/accounts");
const orders_1 = require("./orders");
// Cancel by signature (2026-12-01, phase 1 of the MetaMask wallet).
//
// A demo wallet cancels by `accountIndex`, because verex holds its key and the
// index is all the proof there is. An external maker has no index, so it proves
// ownership instead: it signs `CancelOrder{orderId, deadline}` and the API
// checks that the signature recovers to the order's maker. The cancel itself
// stays DB-only — the operator is the only settler, so a cancelled row never
// reaches the chain and no on-chain `cancelOrder` (which would cost gas) is
// needed.
//
// The typed data lives here, beside ORDER_TYPES, for the same reason
// `recoverOrderSigner` does: the web signs and the API verifies the one
// definition, never two copies that can drift.
/// EIP-712 type for the cancel message. `orderId` is the API's order id (a
/// cuid string), `deadline` a unix time in seconds.
exports.CANCEL_ORDER_TYPES = {
    CancelOrder: [
        { name: "orderId", type: "string" },
        { name: "deadline", type: "uint256" },
    ],
};
/// How far ahead a cancel's `deadline` may be. The API rejects a deadline
/// that has passed or that lies further out than this — the replay window for
/// a leaked signature. A client should pick something comfortably inside it
/// (`now + 300`) to absorb clock skew.
exports.CANCEL_DEADLINE_MAX_SEC = 600;
/// The full EIP-712 typed data for a cancel — Verex's order domain (name,
/// version, chainId, verifyingContract = the exchange from `/config`) with the
/// CancelOrder type. Pass it to `walletClient.signTypedData({ account, ...typed })`.
function cancelOrderTypedData(cancel, domain) {
    return {
        domain: (0, orders_1.domainOf)(domain),
        types: exports.CANCEL_ORDER_TYPES,
        primaryType: "CancelOrder",
        message: { orderId: cancel.orderId, deadline: cancel.deadline },
    };
}
/// Sign a cancel. Accepts a viem local account, a raw private key, or a
/// WalletClient — including one over an EIP-1193 provider, where viem sends
/// `eth_signTypedData_v4` to the wallet.
async function signCancelOrder(cancel, domain, signer) {
    const typed = cancelOrderTypedData(cancel, domain);
    if ("privateKey" in signer) {
        return (0, accounts_1.privateKeyToAccount)(signer.privateKey).signTypedData(typed);
    }
    if ("request" in signer) {
        // A WalletClient. Its own `signTypedData` handles both a local account
        // (signs in-process) and a JSON-RPC one (asks the wallet).
        if (!signer.account)
            throw new Error("signCancelOrder: wallet client has no account");
        return signer.signTypedData({ account: signer.account, ...typed });
    }
    if (!signer.signTypedData) {
        throw new Error("signCancelOrder: account does not support signTypedData");
    }
    return signer.signTypedData(typed);
}
/// Recover the address that signed a cancel. The API compares it with the
/// claimed address and the stored order's maker.
async function recoverCancelSigner(cancel, domain, signature) {
    return (0, viem_1.recoverTypedDataAddress)({ ...cancelOrderTypedData(cancel, domain), signature });
}
//# sourceMappingURL=cancel.js.map