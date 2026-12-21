import { type Address, type Hex, type PublicClient } from "viem";
import type { ApiConfig } from "./api.js";
export declare const DEFAULT_DELEGATOR_7702: Address;
export type TradeFrom = "self" | "safe" | "4337";
export declare const TRADE_FROM_MODES: readonly TradeFrom[];
export type TradingKind = "eoa" | "7702" | "safe" | "4337";
export type WalletOwner = {
    kind: "provider";
    rdns: string;
    address: Address;
} | {
    kind: "local";
    address: Address;
};
export type TradingAccount = {
    kind: TradingKind;
    owner: Address;
    address: Address;
    deployed: boolean;
    delegate: Address | null;
};
export type SmartStatus = "none" | "loading" | "plain" | "smart" | "unknown-delegate" | "undeployed" | "error";
export type OrderSignatureType = 0 | 2 | 3;
export declare function signatureTypeFor(kind: TradingKind): OrderSignatureType;
export declare function orderParties(account: TradingAccount): {
    maker: Address;
    signer: Address;
    signatureType: OrderSignatureType;
};
export declare const cancelAddress: (account: TradingAccount) => Address;
export declare function delegateOfCode(code: Hex | string | null | undefined): Address | null;
export declare function selfAccount(owner: WalletOwner, code: Hex | string | null | undefined, expectedDelegator: Address, readFailed?: boolean): {
    account: TradingAccount;
    status: SmartStatus;
};
export type SmartWalletConfig = {
    chainId: number;
    rpcUrl: string | null;
    exchange: Address | null;
    activeExchange: "legacy" | "erc1271";
    safeFactory: Address | null;
    aaAvailable: boolean;
    delegator: Address;
    localWalletAllowed: boolean;
    relayer: {
        address: Address;
        enabled: boolean;
    } | null;
};
export declare function smartWalletConfig(config: ApiConfig | null | undefined): SmartWalletConfig;
export declare const isLiveConfig: (c: ApiConfig | null | undefined) => c is ApiConfig;
export declare function configRetryDelayMs(attempt: number): number;
export type TradeFromAvailability = Record<TradeFrom, boolean>;
export declare function tradeFromAvailability(cfg: SmartWalletConfig, safeAddress: Address | null | undefined): TradeFromAvailability;
export declare const effectiveTradeFrom: (stored: TradeFrom, available: TradeFromAvailability) => TradeFrom;
export declare const TRADE_FROM_STORAGE = "verex-trade-from";
export declare const isTradeFrom: (v: unknown) => v is TradeFrom;
export declare function parseTradeFromMap(raw: string | null | undefined): Record<string, TradeFrom>;
export declare const tradeFromFor: (map: Record<string, TradeFrom>, owner: Address | null | undefined) => TradeFrom;
export declare function withTradeFrom(map: Record<string, TradeFrom>, owner: Address, mode: TradeFrom): Record<string, TradeFrom>;
export declare const ownerWalletKey: (owner: Address, mode: TradeFrom) => string;
export type ChainReads = {
    getCode(address: Address): Promise<Hex | undefined>;
    safeAddress(owner: Address): Promise<Address | null>;
    hybridAddress(owner: Address): Promise<Address>;
};
export type DerivedAccount = {
    mode: TradeFrom;
    account: TradingAccount;
    status: SmartStatus;
    available: TradeFromAvailability;
    safeAddress: Address | null;
};
export declare function deriveTradingAccount(args: {
    owner: WalletOwner;
    stored: TradeFrom;
    cfg: SmartWalletConfig;
    reads: ChainReads | null;
}): Promise<DerivedAccount>;
export declare function verexReadClient(cfg: {
    chainId: number;
    rpcUrl: string;
}): PublicClient;
export declare function hybridAddressFor(owner: Address): Promise<Address>;
export declare function chainReads(cfg: SmartWalletConfig, testClient?: PublicClient): ChainReads | null;
