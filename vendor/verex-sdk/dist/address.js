"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checksumAddress = checksumAddress;
exports.checksumAddressOrNull = checksumAddressOrNull;
exports.addressKey = addressKey;
exports.isSameAddress = isSameAddress;
const viem_1 = require("viem");
// Address hygiene for writers and comparers.
//
// The same account reaches the API in three spellings: checksummed (viem,
// forge stdout), lowercase (JSON bodies, older DB rows) and whatever a wallet
// echoes back. A text compare between two of them silently fails, so:
//   - every writer stores `checksumAddress(x)`;
//   - every JS compare uses `isSameAddress(a, b)`;
//   - every SQL compare uses `lower(col) = addressKey(x)`.
/// The EIP-55 checksummed form of `value`. Accepts any letter case; throws on
/// anything that isn't a 20-byte hex address, so a bad value never reaches a
/// row. Use this for every address a writer stores.
function checksumAddress(value) {
    if (typeof value !== "string" || !(0, viem_1.isAddress)(value, { strict: false })) {
        throw new Error(`invalid address: ${String(value)}`);
    }
    return (0, viem_1.getAddress)(value);
}
/// `checksumAddress` for optional columns: null/undefined/"" → null.
function checksumAddressOrNull(value) {
    if (value === null || value === undefined || value === "")
        return null;
    return checksumAddress(value);
}
/// Lowercase key for maps, sets and `lower(col) = $1` SQL compares. Throws on
/// a malformed address, like `checksumAddress`.
function addressKey(value) {
    return checksumAddress(value).toLowerCase();
}
/// Case-insensitive address equality. False when either side is missing or
/// is not a well-formed address (never throws), so it is safe on untrusted
/// input.
function isSameAddress(a, b) {
    if (!a || !b)
        return false;
    if (!(0, viem_1.isAddress)(a, { strict: false }) || !(0, viem_1.isAddress)(b, { strict: false }))
        return false;
    return a.toLowerCase() === b.toLowerCase();
}
//# sourceMappingURL=address.js.map