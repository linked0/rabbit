"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignatureType = exports.Side = void 0;
/// Mirrors Polymarket's `Side` enum (OrderStructs.sol). Encoded as uint8 in
/// EIP-712 typed data and on-chain calls.
var Side;
(function (Side) {
    Side[Side["BUY"] = 0] = "BUY";
    Side[Side["SELL"] = 1] = "SELL";
})(Side || (exports.Side = Side = {}));
/// Mirrors Polymarket's `SignatureType` enum, plus Verex's ERC-1271 type.
///   - EOA (0): maker = signer, ECDSA by the signer (plain or 7702 account).
///   - POLY_PROXY (1): unused by Verex.
///   - POLY_GNOSIS_SAFE (2): maker = the owner's Safe, signer = owner.
///   - POLY_1271 (3): maker = signer = a smart account (ERC-4337
///     HybridDeleGator); the exchange asks `maker.isValidSignature(digest,
///     sig)`. Only the ERC-1271 exchange (`VerexCTFExchange`) accepts it.
var SignatureType;
(function (SignatureType) {
    SignatureType[SignatureType["EOA"] = 0] = "EOA";
    SignatureType[SignatureType["POLY_PROXY"] = 1] = "POLY_PROXY";
    SignatureType[SignatureType["POLY_GNOSIS_SAFE"] = 2] = "POLY_GNOSIS_SAFE";
    SignatureType[SignatureType["POLY_1271"] = 3] = "POLY_1271";
})(SignatureType || (exports.SignatureType = SignatureType = {}));
//# sourceMappingURL=types.js.map