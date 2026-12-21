import { type Address, type Hex, type PublicClient } from "viem";
import type { Order } from "@verex/sdk";
import { type ApiConfig } from "../api.js";
import type { MessageKey, Translate } from "../messages.js";
import type { OrderSignatureType, TradingAccount, TradingKind, WalletOwner } from "../trading-account.js";
import type { ReadySigner } from "../wallet-signing.js";
import { type Eip1193Provider } from "../wallets.js";
export type KindConfig = ReadySigner["config"];
export type KindReadContext = {
    config: KindConfig;
    tradingAccount: TradingAccount;
    publicClient: PublicClient;
};
export type KindContext = KindReadContext & {
    signer: ReadySigner;
};
export type AtomicStatus = "ready" | "supported" | "unsupported";
export type KindCapabilities = {
    owner: WalletOwner["kind"];
    atomic?: AtomicStatus;
};
export type SetupState = {
    deployed: boolean;
    allowance: bigint;
    ctfApproved: boolean;
    noGas: boolean;
};
export type ApprovalStep = "jusd" | "ctf";
export type SetupRequest = {
    steps: ApprovalStep[];
    jusdAmountE6: bigint;
};
export type SetupProgress = {
    phase: "step";
    step: number;
    total: number;
} | {
    phase: "pending";
};
export type SignedOrderBody = {
    order: Order;
    owner?: Address;
};
export type CancelTarget = {
    id: string;
    exchange?: string | null;
};
export type CancelSignature = {
    address: Address;
    signature: Hex;
    deadline: string;
};
export type RedeemRequest = {
    slug: string;
    onSent?: (hash: Hex) => void;
};
export type RedeemResult = {
    txHash: Hex;
    jusdReceived: number;
    recorded: boolean;
};
export interface KindAdapter {
    kind: TradingKind;
    signatureType: OrderSignatureType;
    gasless: boolean;
    needsSetup(ctx: KindReadContext): Promise<SetupState>;
    setup(ctx: KindContext, onStatus: (s: SetupProgress) => void, request?: SetupRequest): Promise<void>;
    signOrder(ctx: KindContext, unsigned: Order): Promise<SignedOrderBody>;
    signCancel(ctx: KindContext, order: CancelTarget): Promise<CancelSignature>;
    redeem(ctx: KindContext, market: RedeemRequest): Promise<RedeemResult>;
    withdraw?(ctx: KindContext, amountE6: bigint): Promise<{
        txHash: Hex | null;
    }>;
}
export declare const APPROVE_JUSD_E6: bigint;
export declare class KindNotImplementedError extends Error {
    readonly what: string;
    constructor(what: string);
}
export declare function notImplementedAdapter(kind: TradingKind, signatureType: OrderSignatureType, gasless: boolean, what: string): KindAdapter;
export declare function capabilitiesFor(owner: WalletOwner, atomic?: AtomicStatus): KindCapabilities;
export declare const canSignFor: (owner: WalletOwner | null, provider: Eip1193Provider | null) => boolean;
export declare const accountKey: (a: TradingAccount | null | undefined) => string;
export declare function kindConfig(config: ApiConfig): KindConfig | null;
export declare function setupButtonKey(adapter: Pick<KindAdapter, "kind" | "gasless">, caps: KindCapabilities, state: Pick<SetupState, "deployed">): MessageKey;
export declare function kindLabelKey(account: TradingAccount | null | undefined): MessageKey | null;
export declare function actionErrorText(e: unknown, t: Translate): string;
