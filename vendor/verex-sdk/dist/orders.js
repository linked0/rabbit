"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ORDER_TYPES = void 0;
exports.limitAmountsE6 = limitAmountsE6;
exports.domainOf = domainOf;
exports.orderTypedData = orderTypedData;
exports.hashOrder = hashOrder;
exports.signOrder = signOrder;
exports.recoverOrderSigner = recoverOrderSigner;
const viem_1 = require("viem");
const accounts_1 = require("viem/accounts");
const E6 = 1000000n;
const ceilDiv = (a, b) => (a + b - 1n) / b;
/// The maker/taker amounts a limit order at (`side`, `sizeE6`, `price`) must
/// carry. One formula, used by verex to build its own orders, by the API to
/// check a client's, and by an external wallet's client to build the order it
/// signs — so a mismatch means the client signed *different terms* than the
/// ones it is asking the book to record ("amounts do not match").
///
/// `sizeE6` is the share count in E6 fixed point. The API derives it from the
/// request's `amount` as `parseUnits(amount.toFixed(6), 6)`; a client must do
/// the same. A BUY rounds its jUSD up (it never under-pays at its own price),
/// a SELL rounds down (it never asks for more than its price).
function limitAmountsE6(side, sizeE6, price) {
    const priceE6 = (0, viem_1.parseUnits)(price.toFixed(6), 6);
    const jusdE6 = side === "BUY" ? ceilDiv(sizeE6 * priceE6, E6) : (sizeE6 * priceE6) / E6;
    return {
        jusdE6,
        makerAmount: side === "BUY" ? jusdE6 : sizeE6,
        takerAmount: side === "BUY" ? sizeE6 : jusdE6,
    };
}
/// EIP-712 domain values fixed by Polymarket's CTFExchange constructor.
/// `Hashing("Polymarket CTF Exchange", "1")` in CTFExchange.sol.
const DOMAIN_NAME = "Polymarket CTF Exchange";
const DOMAIN_VERSION = "1";
/// The Order struct used in the EIP-712 typed-data hash. Mirrors
/// ORDER_TYPEHASH in Polymarket's OrderStructs.sol — fields 1..12 of the
/// solidity struct (the `signature` field is not part of the hash).
exports.ORDER_TYPES = {
    Order: [
        { name: "salt", type: "uint256" },
        { name: "maker", type: "address" },
        { name: "signer", type: "address" },
        { name: "taker", type: "address" },
        { name: "tokenId", type: "uint256" },
        { name: "makerAmount", type: "uint256" },
        { name: "takerAmount", type: "uint256" },
        { name: "expiration", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "feeRateBps", type: "uint256" },
        { name: "side", type: "uint8" },
        { name: "signatureType", type: "uint8" },
    ],
};
/// Verex's EIP-712 domain. Also the domain of the off-chain CancelOrder
/// message (cancel.ts), so a wallet shows one familiar domain for both.
function domainOf(domain) {
    return {
        name: DOMAIN_NAME,
        version: DOMAIN_VERSION,
        chainId: domain.chainId,
        verifyingContract: domain.verifyingContract,
    };
}
function messageOf(order) {
    // signatureType + side ride as numeric enums; viem accepts number for uint8.
    return {
        salt: order.salt,
        maker: order.maker,
        signer: order.signer,
        taker: order.taker,
        tokenId: order.tokenId,
        makerAmount: order.makerAmount,
        takerAmount: order.takerAmount,
        expiration: order.expiration,
        nonce: order.nonce,
        feeRateBps: order.feeRateBps,
        side: order.side,
        signatureType: order.signatureType,
    };
}
/// The full EIP-712 typed data for an Order — what a browser wallet signs.
/// Hand it to viem's `walletClient.signTypedData({ account, ...typed })`;
/// over an EIP-1193 provider (MetaMask, Jayverse Wallet) viem sends it as
/// `eth_signTypedData_v4`. Built from the same ORDER_TYPES and domain as
/// `hashOrder` / `recoverOrderSigner`, so the client cannot sign a drifted copy.
function orderTypedData(order, domain) {
    return {
        domain: domainOf(domain),
        types: exports.ORDER_TYPES,
        primaryType: "Order",
        message: messageOf(order),
    };
}
/// Compute the EIP-712 digest for an Order off-chain. Identical to
/// `CTFExchange.hashOrder(order)` on-chain. Used as input for signing and
/// for sanity-checking that the SDK's domain reconstruction matches the
/// contract.
function hashOrder(order, domain) {
    return (0, viem_1.hashTypedData)({
        domain: domainOf(domain),
        types: exports.ORDER_TYPES,
        primaryType: "Order",
        message: messageOf(order),
    });
}
/// Sign an order with the given account (or raw private key) and return a
/// new Order with the signature field populated. Signature is `r||s||v` —
/// same layout as `abi.encodePacked(r, s, v)` in the Foundry test's
/// `_sign` helper.
async function signOrder(order, domain, signer) {
    const account = "privateKey" in signer
        ? (0, accounts_1.privateKeyToAccount)(signer.privateKey)
        : "account" in signer && signer.account
            ? signer.account
            : signer;
    if (!account.signTypedData) {
        // A JSON-RPC account — a browser wallet (MetaMask, Jayverse Wallet) behind
        // an EIP-1193 provider — holds no key here. Let its WalletClient ask the
        // wallet; viem sends `eth_signTypedData_v4`. Local accounts (every demo
        // wallet) never reach this branch.
        if ("request" in signer) {
            const signature = await signer.signTypedData({ account, ...orderTypedData(order, domain) });
            return { ...order, signature };
        }
        throw new Error("signOrder: account does not support signTypedData");
    }
    const signature = await account.signTypedData({
        domain: domainOf(domain),
        types: exports.ORDER_TYPES,
        primaryType: "Order",
        message: messageOf(order),
    });
    return { ...order, signature };
}
/// Recover the address that signed an order. The counterpart to `signOrder`:
/// the server verifying a client-supplied order has the signature but not the
/// key, so it re-derives the signer from the same typed data and compares.
///
/// A mismatch means the order was signed over *different* terms than the ones
/// presented — the failure mode that a second, drifted copy of ORDER_TYPES
/// produces, and the reason this lives here rather than being re-implemented
/// per consumer.
async function recoverOrderSigner(order, domain) {
    if (!order.signature || order.signature === "0x") {
        throw new Error("recoverOrderSigner: order has no signature");
    }
    return (0, viem_1.recoverTypedDataAddress)({
        domain: domainOf(domain),
        types: exports.ORDER_TYPES,
        primaryType: "Order",
        message: messageOf(order),
        signature: order.signature,
    });
}
//# sourceMappingURL=orders.js.map