import { type Address, type Hex, type LocalAccount, type PublicClient, type SignedAuthorization, type WalletClient } from "viem";
import { type Delegation, type DelegationTemplateKind, type DelegationTemplateParams, type SignedDelegation } from "@verex/sdk";
import type { ApiConfig } from "./api.js";
import type { ApprovalStep, AtomicStatus } from "./wallet-kinds/types.js";
import { type Eip1193Provider } from "./wallets.js";
export declare const SEPOLIA_FORK_CHAIN_ID = 11155111;
export declare const SMART_ACCOUNT_CHAIN_IDS: readonly number[];
export declare class DelegationRefusedError extends Error {
    constructor(message: string);
}
export type DelegationState = {
    code: Hex | undefined;
    delegate: Address | null;
    empty: boolean;
    upgraded: boolean;
    foreign: boolean;
};
export declare function readDelegation(publicClient: Pick<PublicClient, "getCode">, address: Address, expected?: Address): Promise<DelegationState>;
export declare function parseAtomicStatus(raw: unknown, chainId: number): AtomicStatus | undefined;
export declare function atomicCapability(provider: Eip1193Provider, owner: Address, chainId: number): Promise<AtomicStatus | undefined>;
export declare function isAtomicUnsupportedError(e: unknown): boolean;
export type BatchCall = {
    to: Address;
    data: Hex;
};
export declare function approvalCalls(config: {
    jusd: Address;
    ctf: Address;
    exchange: Address;
}, steps?: readonly ApprovalStep[]): BatchCall[];
export declare function setupViaSendCalls(args: {
    walletClient: WalletClient;
    calls: readonly BatchCall[];
    onPending?: () => void;
    timeoutMs?: number;
}): Promise<{
    id: string;
    txHash: Hex | null;
}>;
export declare function signUpgradeAuthorization(args: {
    account: Pick<LocalAccount, "address" | "signAuthorization">;
    publicClient: Pick<PublicClient, "getTransactionCount">;
    chainId: number;
    delegator?: Address;
}): Promise<SignedAuthorization>;
export declare function authorizationToWire(a: SignedAuthorization): {
    address: `0x${string}`;
    chainId: number;
    nonce: number;
    r: `0x${string}`;
    s: `0x${string}`;
    yParity: number | undefined;
};
export declare function pinnedTemplateParams(config: ApiConfig, user: Address): DelegationTemplateParams;
export declare function signPinnedDelegation(args: {
    account: Pick<LocalAccount, "address" | "signTypedData">;
    delegation: Delegation;
    kind: DelegationTemplateKind;
    params: DelegationTemplateParams;
    chainId: number;
}): Promise<SignedDelegation>;
export declare const localDelegationKey: (user: Address, exchange: Address) => string;
export declare function readStoredRedeemDelegation(params: DelegationTemplateParams, chainId: number): Promise<SignedDelegation | null>;
export declare function ensureRedeemDelegation(args: {
    account: Pick<LocalAccount, "address" | "signTypedData">;
    params: DelegationTemplateParams;
    chainId: number;
}): Promise<SignedDelegation>;
