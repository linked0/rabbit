"use strict";
// Public surface for @verex/sdk.
//
// Layered design:
//   - Types: Order, Side, SignatureType, OrderDomain, ClientConfig
//   - Chain: account derivation + viem client construction from an explicit
//     `AccountConfig` — no env-var reading here, that's each consumer's own
//     call (see packages/api/src/chain.ts and packages/cli/src/clients.ts).
//   - Flat helpers: `signOrder`, `hashOrder`, `getConditionId`, plus thin
//     wrappers around CTFExchange / IConditionalTokens / JUSD. Useful
//     for one-off calls and tests.
//   - Small clients: `createCTClient`, `createExchangeClient`,
//     `createJusdClient` pre-bind an address + viem clients. Useful when
//     the same address gets passed around (CLI, MM agent).
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.encodeDelegations = exports.hashDelegation = exports.delegationTypedData = exports.isExpectedTemplate = exports.templateMismatch = exports.executionFor = exports.buildTemplate = exports.allowedCalldataCaveat = exports.exactCalldataCaveat = exports.valueLteCaveat = exports.allowedMethodsCaveat = exports.allowedTargetsCaveat = exports.DelegationManagerAbi = exports.DELEGATION_DOMAIN_VERSION = exports.DELEGATION_DOMAIN_NAME = exports.CAVEAT_TYPEHASH = exports.DELEGATION_TYPEHASH = exports.DELEGATION_TYPES = exports.MODE_SINGLE_DEFAULT = exports.ROOT_AUTHORITY = exports.isAllowedEoaCode = exports.delegateOf = exports.designatorFor = exports.DESIGNATOR_PREFIX = exports.MULTISEND_CALL_ONLY_130 = exports.SAFE_FALLBACK_130 = exports.SAFE_L2_130 = exports.ENFORCERS = exports.SIMPLE_FACTORY = exports.HYBRID_IMPL = exports.ENTRY_POINT_07 = exports.DELEGATION_MANAGER = exports.DELEGATOR_7702 = exports.isSameAddress = exports.addressKey = exports.checksumAddressOrNull = exports.checksumAddress = exports.recoverCancelSigner = exports.signCancelOrder = exports.cancelOrderTypedData = exports.CANCEL_DEADLINE_MAX_SEC = exports.CANCEL_ORDER_TYPES = exports.domainOf = exports.ORDER_TYPES = exports.limitAmountsE6 = exports.orderTypedData = exports.recoverOrderSigner = exports.hashOrder = exports.signOrder = exports.getConditionId = void 0;
exports.MockOptimisticOracleV2Abi = exports.UMA_REQUEST_STATES = exports.createUmaOracleClient = exports.UMA_SEPOLIA = exports.UMA_UNRESOLVABLE = exports.UMA_NO = exports.UMA_YES = exports.umaConditionId = exports.umaQuestionId = exports.buildAncillaryData = exports.createUmaAdapterClient = exports.UmaCtfAdapterAbi = exports.JUSDAbi = exports.IConditionalTokensAbi = exports.VerexCTFExchangeAbi = exports.CTFExchangeAbi = exports.createJusdClient = exports.createExchangeClient = exports.createCTClient = exports.jusd = exports.exchange = exports.ct = exports.ExchangeRevertError = exports.encodeMultiSend = exports.encodeMultiSendTransactions = exports.encodeExecTransaction = exports.safeTxTypedData = exports.buildSafeTx = exports.SAFE_DOMAIN_TYPEHASH = exports.SAFE_TX_TYPEHASH = exports.SAFE_TX_TYPES = exports.signatureToVrs = exports.createProxyTypedData = exports.CREATE_PROXY_TYPEHASH = exports.CREATE_PROXY_TYPES = exports.SAFE_FACTORY_DOMAIN_NAME = exports.MultiSendAbi = exports.SafeAbi = exports.VerexSafeFactoryAbi = exports.encodeRedeemDelegations = exports.encodeExecutionSingle = void 0;
__exportStar(require("./types"), exports);
__exportStar(require("./chain"), exports);
// Off-chain primitives
var conditions_1 = require("./conditions");
Object.defineProperty(exports, "getConditionId", { enumerable: true, get: function () { return conditions_1.getConditionId; } });
var orders_1 = require("./orders");
Object.defineProperty(exports, "signOrder", { enumerable: true, get: function () { return orders_1.signOrder; } });
Object.defineProperty(exports, "hashOrder", { enumerable: true, get: function () { return orders_1.hashOrder; } });
Object.defineProperty(exports, "recoverOrderSigner", { enumerable: true, get: function () { return orders_1.recoverOrderSigner; } });
Object.defineProperty(exports, "orderTypedData", { enumerable: true, get: function () { return orders_1.orderTypedData; } });
Object.defineProperty(exports, "limitAmountsE6", { enumerable: true, get: function () { return orders_1.limitAmountsE6; } });
Object.defineProperty(exports, "ORDER_TYPES", { enumerable: true, get: function () { return orders_1.ORDER_TYPES; } });
Object.defineProperty(exports, "domainOf", { enumerable: true, get: function () { return orders_1.domainOf; } });
var cancel_1 = require("./cancel");
Object.defineProperty(exports, "CANCEL_ORDER_TYPES", { enumerable: true, get: function () { return cancel_1.CANCEL_ORDER_TYPES; } });
Object.defineProperty(exports, "CANCEL_DEADLINE_MAX_SEC", { enumerable: true, get: function () { return cancel_1.CANCEL_DEADLINE_MAX_SEC; } });
Object.defineProperty(exports, "cancelOrderTypedData", { enumerable: true, get: function () { return cancel_1.cancelOrderTypedData; } });
Object.defineProperty(exports, "signCancelOrder", { enumerable: true, get: function () { return cancel_1.signCancelOrder; } });
Object.defineProperty(exports, "recoverCancelSigner", { enumerable: true, get: function () { return cancel_1.recoverCancelSigner; } });
// Address hygiene: writers store checksummed, compares ignore case.
var address_1 = require("./address");
Object.defineProperty(exports, "checksumAddress", { enumerable: true, get: function () { return address_1.checksumAddress; } });
Object.defineProperty(exports, "checksumAddressOrNull", { enumerable: true, get: function () { return address_1.checksumAddressOrNull; } });
Object.defineProperty(exports, "addressKey", { enumerable: true, get: function () { return address_1.addressKey; } });
Object.defineProperty(exports, "isSameAddress", { enumerable: true, get: function () { return address_1.isSameAddress; } });
// Smart wallets (design A 7702, B Safe, C 4337): fork contract addresses and
// the 7702 code checks.
var smart_account_1 = require("./smart-account");
Object.defineProperty(exports, "DELEGATOR_7702", { enumerable: true, get: function () { return smart_account_1.DELEGATOR_7702; } });
Object.defineProperty(exports, "DELEGATION_MANAGER", { enumerable: true, get: function () { return smart_account_1.DELEGATION_MANAGER; } });
Object.defineProperty(exports, "ENTRY_POINT_07", { enumerable: true, get: function () { return smart_account_1.ENTRY_POINT_07; } });
Object.defineProperty(exports, "HYBRID_IMPL", { enumerable: true, get: function () { return smart_account_1.HYBRID_IMPL; } });
Object.defineProperty(exports, "SIMPLE_FACTORY", { enumerable: true, get: function () { return smart_account_1.SIMPLE_FACTORY; } });
Object.defineProperty(exports, "ENFORCERS", { enumerable: true, get: function () { return smart_account_1.ENFORCERS; } });
Object.defineProperty(exports, "SAFE_L2_130", { enumerable: true, get: function () { return smart_account_1.SAFE_L2_130; } });
Object.defineProperty(exports, "SAFE_FALLBACK_130", { enumerable: true, get: function () { return smart_account_1.SAFE_FALLBACK_130; } });
Object.defineProperty(exports, "MULTISEND_CALL_ONLY_130", { enumerable: true, get: function () { return smart_account_1.MULTISEND_CALL_ONLY_130; } });
Object.defineProperty(exports, "DESIGNATOR_PREFIX", { enumerable: true, get: function () { return smart_account_1.DESIGNATOR_PREFIX; } });
Object.defineProperty(exports, "designatorFor", { enumerable: true, get: function () { return smart_account_1.designatorFor; } });
Object.defineProperty(exports, "delegateOf", { enumerable: true, get: function () { return smart_account_1.delegateOf; } });
Object.defineProperty(exports, "isAllowedEoaCode", { enumerable: true, get: function () { return smart_account_1.isAllowedEoaCode; } });
// ERC-7710 delegations (hand-encoded; golden-tested against the MetaMask kit).
var delegation_1 = require("./delegation");
Object.defineProperty(exports, "ROOT_AUTHORITY", { enumerable: true, get: function () { return delegation_1.ROOT_AUTHORITY; } });
Object.defineProperty(exports, "MODE_SINGLE_DEFAULT", { enumerable: true, get: function () { return delegation_1.MODE_SINGLE_DEFAULT; } });
Object.defineProperty(exports, "DELEGATION_TYPES", { enumerable: true, get: function () { return delegation_1.DELEGATION_TYPES; } });
Object.defineProperty(exports, "DELEGATION_TYPEHASH", { enumerable: true, get: function () { return delegation_1.DELEGATION_TYPEHASH; } });
Object.defineProperty(exports, "CAVEAT_TYPEHASH", { enumerable: true, get: function () { return delegation_1.CAVEAT_TYPEHASH; } });
Object.defineProperty(exports, "DELEGATION_DOMAIN_NAME", { enumerable: true, get: function () { return delegation_1.DELEGATION_DOMAIN_NAME; } });
Object.defineProperty(exports, "DELEGATION_DOMAIN_VERSION", { enumerable: true, get: function () { return delegation_1.DELEGATION_DOMAIN_VERSION; } });
Object.defineProperty(exports, "DelegationManagerAbi", { enumerable: true, get: function () { return delegation_1.DelegationManagerAbi; } });
Object.defineProperty(exports, "allowedTargetsCaveat", { enumerable: true, get: function () { return delegation_1.allowedTargetsCaveat; } });
Object.defineProperty(exports, "allowedMethodsCaveat", { enumerable: true, get: function () { return delegation_1.allowedMethodsCaveat; } });
Object.defineProperty(exports, "valueLteCaveat", { enumerable: true, get: function () { return delegation_1.valueLteCaveat; } });
Object.defineProperty(exports, "exactCalldataCaveat", { enumerable: true, get: function () { return delegation_1.exactCalldataCaveat; } });
Object.defineProperty(exports, "allowedCalldataCaveat", { enumerable: true, get: function () { return delegation_1.allowedCalldataCaveat; } });
Object.defineProperty(exports, "buildTemplate", { enumerable: true, get: function () { return delegation_1.buildTemplate; } });
Object.defineProperty(exports, "executionFor", { enumerable: true, get: function () { return delegation_1.executionFor; } });
Object.defineProperty(exports, "templateMismatch", { enumerable: true, get: function () { return delegation_1.templateMismatch; } });
Object.defineProperty(exports, "isExpectedTemplate", { enumerable: true, get: function () { return delegation_1.isExpectedTemplate; } });
Object.defineProperty(exports, "delegationTypedData", { enumerable: true, get: function () { return delegation_1.delegationTypedData; } });
Object.defineProperty(exports, "hashDelegation", { enumerable: true, get: function () { return delegation_1.hashDelegation; } });
Object.defineProperty(exports, "encodeDelegations", { enumerable: true, get: function () { return delegation_1.encodeDelegations; } });
Object.defineProperty(exports, "encodeExecutionSingle", { enumerable: true, get: function () { return delegation_1.encodeExecutionSingle; } });
Object.defineProperty(exports, "encodeRedeemDelegations", { enumerable: true, get: function () { return delegation_1.encodeRedeemDelegations; } });
// Polymarket-style Safe (signature type 2).
var safe_1 = require("./safe");
Object.defineProperty(exports, "VerexSafeFactoryAbi", { enumerable: true, get: function () { return safe_1.VerexSafeFactoryAbi; } });
Object.defineProperty(exports, "SafeAbi", { enumerable: true, get: function () { return safe_1.SafeAbi; } });
Object.defineProperty(exports, "MultiSendAbi", { enumerable: true, get: function () { return safe_1.MultiSendAbi; } });
Object.defineProperty(exports, "SAFE_FACTORY_DOMAIN_NAME", { enumerable: true, get: function () { return safe_1.SAFE_FACTORY_DOMAIN_NAME; } });
Object.defineProperty(exports, "CREATE_PROXY_TYPES", { enumerable: true, get: function () { return safe_1.CREATE_PROXY_TYPES; } });
Object.defineProperty(exports, "CREATE_PROXY_TYPEHASH", { enumerable: true, get: function () { return safe_1.CREATE_PROXY_TYPEHASH; } });
Object.defineProperty(exports, "createProxyTypedData", { enumerable: true, get: function () { return safe_1.createProxyTypedData; } });
Object.defineProperty(exports, "signatureToVrs", { enumerable: true, get: function () { return safe_1.signatureToVrs; } });
Object.defineProperty(exports, "SAFE_TX_TYPES", { enumerable: true, get: function () { return safe_1.SAFE_TX_TYPES; } });
Object.defineProperty(exports, "SAFE_TX_TYPEHASH", { enumerable: true, get: function () { return safe_1.SAFE_TX_TYPEHASH; } });
Object.defineProperty(exports, "SAFE_DOMAIN_TYPEHASH", { enumerable: true, get: function () { return safe_1.SAFE_DOMAIN_TYPEHASH; } });
Object.defineProperty(exports, "buildSafeTx", { enumerable: true, get: function () { return safe_1.buildSafeTx; } });
Object.defineProperty(exports, "safeTxTypedData", { enumerable: true, get: function () { return safe_1.safeTxTypedData; } });
Object.defineProperty(exports, "encodeExecTransaction", { enumerable: true, get: function () { return safe_1.encodeExecTransaction; } });
Object.defineProperty(exports, "encodeMultiSendTransactions", { enumerable: true, get: function () { return safe_1.encodeMultiSendTransactions; } });
Object.defineProperty(exports, "encodeMultiSend", { enumerable: true, get: function () { return safe_1.encodeMultiSend; } });
// Contract-call helpers
var exchange_1 = require("./exchange");
Object.defineProperty(exports, "ExchangeRevertError", { enumerable: true, get: function () { return exchange_1.ExchangeRevertError; } });
exports.ct = __importStar(require("./ct"));
exports.exchange = __importStar(require("./exchange"));
exports.jusd = __importStar(require("./jusd"));
// Pre-bound clients
var clients_1 = require("./clients");
Object.defineProperty(exports, "createCTClient", { enumerable: true, get: function () { return clients_1.createCTClient; } });
Object.defineProperty(exports, "createExchangeClient", { enumerable: true, get: function () { return clients_1.createExchangeClient; } });
Object.defineProperty(exports, "createJusdClient", { enumerable: true, get: function () { return clients_1.createJusdClient; } });
// ABIs (escape hatch for callers that need raw contract access)
var abis_1 = require("./abis");
Object.defineProperty(exports, "CTFExchangeAbi", { enumerable: true, get: function () { return abis_1.CTFExchangeAbi; } });
Object.defineProperty(exports, "VerexCTFExchangeAbi", { enumerable: true, get: function () { return abis_1.VerexCTFExchangeAbi; } });
Object.defineProperty(exports, "IConditionalTokensAbi", { enumerable: true, get: function () { return abis_1.IConditionalTokensAbi; } });
Object.defineProperty(exports, "JUSDAbi", { enumerable: true, get: function () { return abis_1.JUSDAbi; } });
Object.defineProperty(exports, "UmaCtfAdapterAbi", { enumerable: true, get: function () { return abis_1.UmaCtfAdapterAbi; } });
// UMA oracle adapter — optional per-market resolver (see src/uma.ts).
var uma_1 = require("./uma");
Object.defineProperty(exports, "createUmaAdapterClient", { enumerable: true, get: function () { return uma_1.createUmaAdapterClient; } });
Object.defineProperty(exports, "buildAncillaryData", { enumerable: true, get: function () { return uma_1.buildAncillaryData; } });
Object.defineProperty(exports, "umaQuestionId", { enumerable: true, get: function () { return uma_1.umaQuestionId; } });
Object.defineProperty(exports, "umaConditionId", { enumerable: true, get: function () { return uma_1.umaConditionId; } });
Object.defineProperty(exports, "UMA_YES", { enumerable: true, get: function () { return uma_1.UMA_YES; } });
Object.defineProperty(exports, "UMA_NO", { enumerable: true, get: function () { return uma_1.UMA_NO; } });
Object.defineProperty(exports, "UMA_UNRESOLVABLE", { enumerable: true, get: function () { return uma_1.UMA_UNRESOLVABLE; } });
Object.defineProperty(exports, "UMA_SEPOLIA", { enumerable: true, get: function () { return uma_1.UMA_SEPOLIA; } });
// Oracle-side lifecycle (propose/dispute, and the mock jury's vote/finalize).
var uma_oracle_1 = require("./uma-oracle");
Object.defineProperty(exports, "createUmaOracleClient", { enumerable: true, get: function () { return uma_oracle_1.createUmaOracleClient; } });
Object.defineProperty(exports, "UMA_REQUEST_STATES", { enumerable: true, get: function () { return uma_oracle_1.UMA_REQUEST_STATES; } });
var abis_2 = require("./abis");
Object.defineProperty(exports, "MockOptimisticOracleV2Abi", { enumerable: true, get: function () { return abis_2.MockOptimisticOracleV2Abi; } });
//# sourceMappingURL=index.js.map