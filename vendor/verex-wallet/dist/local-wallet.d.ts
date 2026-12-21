import type { Address, Hex, PrivateKeyAccount } from "viem";
export declare const LOCAL_KEY_STORAGE = "verex-local-key";
export declare const LOCAL_DELEGATIONS_PREFIX = "verex-local-delegations:";
export declare function parsePrivateKey(input: string): Hex | null;
export declare function readLocalKey(): Hex | null;
export declare const hasLocalKey: () => boolean;
export declare function localAccount(): Promise<PrivateKeyAccount | null>;
export declare function localAddress(): Promise<Address | null>;
export declare function createLocalWallet(): Promise<Address>;
export declare class LocalKeyError extends Error {
    constructor(message?: string);
}
export declare function importLocalKey(input: string): Promise<Address>;
export declare function forgetLocalKey(): Promise<void>;
export declare const revealLocalKey: () => Hex | null;
export declare function copyLocalKey(): Promise<boolean>;
export declare function keyFileText(address: Address, key: Hex): string;
export declare function downloadLocalKey(): Promise<boolean>;
