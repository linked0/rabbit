"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DelegationManagerAbi = exports.DELEGATION_DOMAIN_VERSION = exports.DELEGATION_DOMAIN_NAME = exports.CAVEAT_TYPEHASH = exports.DELEGATION_TYPEHASH = exports.DELEGATION_TYPES = exports.MODE_SINGLE_DEFAULT = exports.ROOT_AUTHORITY = void 0;
exports.allowedTargetsCaveat = allowedTargetsCaveat;
exports.allowedMethodsCaveat = allowedMethodsCaveat;
exports.valueLteCaveat = valueLteCaveat;
exports.exactCalldataCaveat = exactCalldataCaveat;
exports.allowedCalldataCaveat = allowedCalldataCaveat;
exports.executionFor = executionFor;
exports.buildTemplate = buildTemplate;
exports.templateMismatch = templateMismatch;
exports.isExpectedTemplate = isExpectedTemplate;
exports.delegationTypedData = delegationTypedData;
exports.hashDelegation = hashDelegation;
exports.encodeDelegations = encodeDelegations;
exports.encodeExecutionSingle = encodeExecutionSingle;
exports.encodeRedeemDelegations = encodeRedeemDelegations;
const viem_1 = require("viem");
const address_1 = require("./address");
const smart_account_1 = require("./smart-account");
// ─────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────
/// `authority` of a root delegation (no parent).
exports.ROOT_AUTHORITY = "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";
/// ERC-7579 mode: single call, revert on failure. The only mode Verex uses.
exports.MODE_SINGLE_DEFAULT = viem_1.zeroHash;
/// EIP-712 types of a delegation, as the DelegationManager hashes them.
/// `args` and `signature` are not part of the signed struct.
exports.DELEGATION_TYPES = {
    Delegation: [
        { name: "delegate", type: "address" },
        { name: "delegator", type: "address" },
        { name: "authority", type: "bytes32" },
        { name: "caveats", type: "Caveat[]" },
        { name: "salt", type: "uint256" },
    ],
    Caveat: [
        { name: "enforcer", type: "address" },
        { name: "terms", type: "bytes" },
    ],
};
exports.DELEGATION_TYPEHASH = (0, viem_1.keccak256)((0, viem_1.toHex)("Delegation(address delegate,address delegator,bytes32 authority,Caveat[] caveats,uint256 salt)" +
    "Caveat(address enforcer,bytes terms)"));
exports.CAVEAT_TYPEHASH = (0, viem_1.keccak256)((0, viem_1.toHex)("Caveat(address enforcer,bytes terms)"));
/// The DelegationManager's EIP-712 domain name and version.
exports.DELEGATION_DOMAIN_NAME = "DelegationManager";
exports.DELEGATION_DOMAIN_VERSION = "1";
/// The DelegationManager calls Verex makes or simulates.
exports.DelegationManagerAbi = (0, viem_1.parseAbi)([
    "struct Caveat { address enforcer; bytes terms; bytes args; }",
    "struct Delegation { address delegate; address delegator; bytes32 authority; Caveat[] caveats; uint256 salt; bytes signature; }",
    "function redeemDelegations(bytes[] _permissionContexts, bytes32[] _modes, bytes[] _executionCallDatas)",
    "function disableDelegation(Delegation _delegation)",
    "function disabledDelegations(bytes32 _delegationHash) view returns (bool)",
    "function getDelegationHash(Delegation _input) pure returns (bytes32)",
    "function getDomainHash() view returns (bytes32)",
]);
const ERC20_APPROVE = "approve(address,uint256)";
const ERC1155_SET_APPROVAL_FOR_ALL = "setApprovalForAll(address,bool)";
const CTF_REDEEM_POSITIONS = "redeemPositions(address,bytes32,bytes32,uint256[])";
const tokenAbi = (0, viem_1.parseAbi)([
    "function approve(address spender, uint256 amount) returns (bool)",
    "function setApprovalForAll(address operator, bool approved)",
    "function redeemPositions(address collateralToken, bytes32 parentCollectionId, bytes32 conditionId, uint256[] indexSets)",
]);
/// Binary markets redeem both outcome slots.
const BINARY_INDEX_SETS = [1n, 2n];
/// Caveat args, as the kit sets them.
const CAVEAT_ARGS = "0x00";
const lower = (h) => h.toLowerCase();
// ─────────────────────────────────────────────────────────────────────
// Caveat terms (v1.3.0 enforcers)
// ─────────────────────────────────────────────────────────────────────
/// AllowedTargets: the packed 20-byte targets.
function allowedTargetsCaveat(targets) {
    if (targets.length === 0)
        throw new Error("allowedTargets: at least one target");
    return {
        enforcer: smart_account_1.ENFORCERS.AllowedTargetsEnforcer,
        terms: lower((0, viem_1.concat)(targets.map((t) => (0, viem_1.getAddress)(t)))),
        args: CAVEAT_ARGS,
    };
}
/// AllowedMethods: the packed 4-byte selectors. Accepts selectors or
/// signatures such as "approve(address,uint256)".
function allowedMethodsCaveat(methods) {
    if (methods.length === 0)
        throw new Error("allowedMethods: at least one method");
    const selectors = methods.map((m) => ((0, viem_1.isHex)(m) && m.length === 10 ? m : (0, viem_1.toFunctionSelector)(m)));
    return { enforcer: smart_account_1.ENFORCERS.AllowedMethodsEnforcer, terms: lower((0, viem_1.concat)(selectors)), args: CAVEAT_ARGS };
}
/// ValueLte: a uint256 cap on the execution's native value.
function valueLteCaveat(maxValue) {
    return { enforcer: smart_account_1.ENFORCERS.ValueLteEnforcer, terms: (0, viem_1.numberToHex)(maxValue, { size: 32 }), args: CAVEAT_ARGS };
}
/// ExactCalldata: the raw calldata the execution must carry.
function exactCalldataCaveat(calldata) {
    return { enforcer: smart_account_1.ENFORCERS.ExactCalldataEnforcer, terms: lower(calldata), args: CAVEAT_ARGS };
}
/// AllowedCalldata: a uint256 start index followed by the bytes that must sit
/// at that offset of the calldata.
function allowedCalldataCaveat(startIndex, value) {
    if (!Number.isInteger(startIndex) || startIndex < 0)
        throw new Error("allowedCalldata: bad startIndex");
    return {
        enforcer: smart_account_1.ENFORCERS.AllowedCalldataEnforcer,
        terms: lower((0, viem_1.concat)([(0, viem_1.numberToHex)(startIndex, { size: 32 }), value])),
        args: CAVEAT_ARGS,
    };
}
// ─────────────────────────────────────────────────────────────────────
// Templates
// ─────────────────────────────────────────────────────────────────────
/// The execution a template allows, ready for `encodeRedeemDelegations`.
/// `redeem` needs `conditionId`; the approvals need `exchange`.
function executionFor(kind, params) {
    const jusd = (0, viem_1.getAddress)(params.jusd);
    const ctf = (0, viem_1.getAddress)(params.ctf);
    switch (kind) {
        case "jusdApprove":
            return {
                target: jusd,
                value: 0n,
                callData: (0, viem_1.encodeFunctionData)({
                    abi: tokenAbi,
                    functionName: "approve",
                    args: [(0, viem_1.getAddress)(requireParam(params.exchange, "exchange")), viem_1.maxUint256],
                }),
            };
        case "ctfApprove":
            return {
                target: ctf,
                value: 0n,
                callData: (0, viem_1.encodeFunctionData)({
                    abi: tokenAbi,
                    functionName: "setApprovalForAll",
                    args: [(0, viem_1.getAddress)(requireParam(params.exchange, "exchange")), true],
                }),
            };
        case "redeem":
            return {
                target: ctf,
                value: 0n,
                callData: (0, viem_1.encodeFunctionData)({
                    abi: tokenAbi,
                    functionName: "redeemPositions",
                    args: [jusd, viem_1.zeroHash, requireParam(params.conditionId, "conditionId"), [...BINARY_INDEX_SETS]],
                }),
            };
        default:
            throw new Error(`unknown delegation template: ${String(kind)}`);
    }
}
function requireParam(value, name) {
    if (value === undefined || value === null)
        throw new Error(`executionFor: ${name} required`);
    return value;
}
function templateCaveats(kind, p) {
    switch (kind) {
        case "jusdApprove":
            return [
                allowedTargetsCaveat([p.jusd]),
                allowedMethodsCaveat([ERC20_APPROVE]),
                valueLteCaveat(0n),
                exactCalldataCaveat(executionFor("jusdApprove", p).callData),
            ];
        case "ctfApprove":
            return [
                allowedTargetsCaveat([p.ctf]),
                allowedMethodsCaveat([ERC1155_SET_APPROVAL_FOR_ALL]),
                valueLteCaveat(0n),
                exactCalldataCaveat(executionFor("ctfApprove", p).callData),
            ];
        case "redeem":
            return [
                allowedTargetsCaveat([p.ctf]),
                allowedMethodsCaveat([CTF_REDEEM_POSITIONS]),
                valueLteCaveat(0n),
                // collateralToken (first argument) must be jUSD
                allowedCalldataCaveat(4, (0, viem_1.pad)((0, viem_1.getAddress)(p.jusd), { size: 32 })),
                // parentCollectionId (second argument) must be 0
                allowedCalldataCaveat(36, viem_1.zeroHash),
            ];
        default:
            throw new Error(`unknown delegation template: ${String(kind)}`);
    }
}
/// One of Verex's three pinned delegations (T11): root authority, salt 0,
/// `delegate` = the relayer. Deterministic, so the API can rebuild it byte for
/// byte and compare. Unsigned (`signature` = "0x").
function buildTemplate(kind, params) {
    return {
        delegate: (0, viem_1.getAddress)(params.delegate),
        delegator: (0, viem_1.getAddress)(params.delegator),
        authority: exports.ROOT_AUTHORITY,
        caveats: templateCaveats(kind, params),
        salt: "0x00",
        signature: "0x",
    };
}
/// Hex that viem can encode, for untrusted input: a lowercase "0x" prefix and
/// whole bytes. A case-insensitive compare alone would let "0X…" through, and
/// viem treats that as non-hex (padHex keeps the "X"), so encodeDelegations
/// would emit broken calldata or throw a raw error instead of a 400.
function isStrictHexBytes(v) {
    return typeof v === "string" && /^0x(?:[0-9a-fA-F]{2})*$/.test(v);
}
/// Why `d` is not exactly `buildTemplate(kind, params)` (ignoring the
/// signature and address letter case), or null when it is. Never throws, so
/// it is safe on an untrusted JSON body; the API can return the reason in a
/// 400. Every hex field it accepts (authority, terms, args) is strict
/// lowercase-"0x" even-length hex, so encodeRedeemDelegations can encode it.
function templateMismatch(d, kind, params) {
    let expected;
    try {
        expected = buildTemplate(kind, params);
    }
    catch (e) {
        return `cannot build ${String(kind)} template: ${e.message}`;
    }
    if (!d || typeof d !== "object")
        return "delegation missing";
    const got = d;
    if (!(0, address_1.isSameAddress)(got.delegate, expected.delegate))
        return "unexpected delegate";
    if (!(0, address_1.isSameAddress)(got.delegator, expected.delegator))
        return "unexpected delegator";
    if (!isStrictHexBytes(got.authority) || got.authority.toLowerCase() !== exports.ROOT_AUTHORITY) {
        return "authority must be ROOT";
    }
    let salt = null;
    try {
        if (typeof got.salt === "string" || typeof got.salt === "bigint")
            salt = saltOf(got.salt);
    }
    catch {
        salt = null;
    }
    if (salt !== 0n)
        return "salt must be 0";
    if (!Array.isArray(got.caveats) || got.caveats.length !== expected.caveats.length) {
        return `expected ${expected.caveats.length} caveats`;
    }
    for (let i = 0; i < expected.caveats.length; i++) {
        const c = got.caveats[i];
        const want = expected.caveats[i];
        if (!c || !(0, address_1.isSameAddress)(c.enforcer, want.enforcer))
            return `caveat ${i}: unexpected enforcer`;
        if (!isStrictHexBytes(c.terms) || c.terms.toLowerCase() !== want.terms)
            return `caveat ${i}: unexpected terms`;
        // args must be present (encodeDelegations reads it), and empty as in the
        // template: exactly "0x" or "0x00" (lowercase x; the zeros have no case).
        if (c.args !== "0x" && c.args !== "0x00") {
            return `caveat ${i}: unexpected args`;
        }
    }
    return null;
}
/// True when `d` is exactly the `kind` template for `params` (any signature,
/// any address letter case). The web refuses to sign, and the API refuses to
/// relay, anything else.
function isExpectedTemplate(d, kind, params) {
    return templateMismatch(d, kind, params) === null;
}
// ─────────────────────────────────────────────────────────────────────
// Hashing and signing
// ─────────────────────────────────────────────────────────────────────
/// The delegation's salt as a uint256 ("0x" counts as 0, as in the kit).
function saltOf(salt) {
    if (typeof salt === "bigint")
        return salt;
    return salt === "0x" ? 0n : BigInt(salt);
}
/// EIP-712 typed data the delegator signs. Hand it to
/// `account.signTypedData(...)` or a WalletClient's `signTypedData`.
/// `delegationManager` defaults to the v1.3.0 DelegationManager.
function delegationTypedData(d, chainId, delegationManager = smart_account_1.DELEGATION_MANAGER) {
    return {
        domain: {
            name: exports.DELEGATION_DOMAIN_NAME,
            version: exports.DELEGATION_DOMAIN_VERSION,
            chainId,
            verifyingContract: (0, viem_1.getAddress)(delegationManager),
        },
        types: exports.DELEGATION_TYPES,
        primaryType: "Delegation",
        message: {
            delegate: (0, viem_1.getAddress)(d.delegate),
            delegator: (0, viem_1.getAddress)(d.delegator),
            authority: d.authority,
            caveats: d.caveats.map((c) => ({ enforcer: (0, viem_1.getAddress)(c.enforcer), terms: c.terms })),
            salt: saltOf(d.salt),
        },
    };
}
function caveatHash(c) {
    return (0, viem_1.keccak256)((0, viem_1.encodeAbiParameters)([{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], [exports.CAVEAT_TYPEHASH, (0, viem_1.getAddress)(c.enforcer), (0, viem_1.keccak256)(c.terms)]));
}
/// The EIP-712 struct hash of a delegation (no domain). This is the key the
/// DelegationManager uses for `disabledDelegations(hash)` and for a child's
/// `authority`.
function hashDelegation(d) {
    const caveatsHash = (0, viem_1.keccak256)(d.caveats.length === 0 ? "0x" : (0, viem_1.concat)(d.caveats.map(caveatHash)));
    return (0, viem_1.keccak256)((0, viem_1.encodeAbiParameters)([
        { type: "bytes32" },
        { type: "address" },
        { type: "address" },
        { type: "bytes32" },
        { type: "bytes32" },
        { type: "uint256" },
    ], [exports.DELEGATION_TYPEHASH, (0, viem_1.getAddress)(d.delegate), (0, viem_1.getAddress)(d.delegator), d.authority, caveatsHash, saltOf(d.salt)]));
}
// ─────────────────────────────────────────────────────────────────────
// Redemption
// ─────────────────────────────────────────────────────────────────────
const DELEGATION_ARRAY_PARAM = [
    {
        type: "tuple[]",
        components: [
            { name: "delegate", type: "address" },
            { name: "delegator", type: "address" },
            { name: "authority", type: "bytes32" },
            {
                name: "caveats",
                type: "tuple[]",
                components: [
                    { name: "enforcer", type: "address" },
                    { name: "terms", type: "bytes" },
                    { name: "args", type: "bytes" },
                ],
            },
            { name: "salt", type: "uint256" },
            { name: "signature", type: "bytes" },
        ],
    },
];
/// A permission context: `abi.encode(Delegation[])`, leaf first.
function encodeDelegations(delegations) {
    return (0, viem_1.encodeAbiParameters)(DELEGATION_ARRAY_PARAM, [
        delegations.map((d) => ({
            delegate: (0, viem_1.getAddress)(d.delegate),
            delegator: (0, viem_1.getAddress)(d.delegator),
            authority: d.authority,
            caveats: d.caveats.map((c) => ({ enforcer: (0, viem_1.getAddress)(c.enforcer), terms: c.terms, args: c.args })),
            salt: saltOf(d.salt),
            signature: d.signature,
        })),
    ]);
}
/// ERC-7579 single-mode execution calldata: `target ‖ value ‖ callData`.
function encodeExecutionSingle(exec) {
    return (0, viem_1.encodePacked)(["address", "uint256", "bytes"], [(0, viem_1.getAddress)(exec.target), exec.value, exec.callData]);
}
/// Calldata for `DelegationManager.redeemDelegations(bytes[],bytes32[],bytes[])`,
/// one SingleDefault entry per element. Several entries ride in one
/// transaction (P2 setup sends both approvals at once).
function encodeRedeemDelegations(entries) {
    if (entries.length === 0)
        throw new Error("encodeRedeemDelegations: no entries");
    return (0, viem_1.encodeFunctionData)({
        abi: exports.DelegationManagerAbi,
        functionName: "redeemDelegations",
        args: [
            entries.map((e) => encodeDelegations(e.delegations)),
            entries.map(() => exports.MODE_SINGLE_DEFAULT),
            entries.map((e) => encodeExecutionSingle(e.execution)),
        ],
    });
}
//# sourceMappingURL=delegation.js.map