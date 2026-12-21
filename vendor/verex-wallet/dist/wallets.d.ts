import { type Address } from "viem";
import type { MessageKey, Translate } from "./messages.js";
export type Eip1193Provider = {
    request(args: {
        method: string;
        params?: unknown;
    }): Promise<unknown>;
    on?(event: string, listener: (...args: any[]) => void): void;
    removeListener?(event: string, listener: (...args: any[]) => void): void;
};
export type WalletInfo = {
    uuid: string;
    name: string;
    icon: string;
    rdns: string;
};
export type AnnouncedWallet = {
    info: WalletInfo;
    provider: Eip1193Provider;
};
export declare const METAMASK_RDNS = "io.metamask";
export declare const JAYVERSE_RDNS = "xyz.jaylabs.jayverse.testwallet";
export declare const COINBASE_RDNS = "com.coinbase.wallet";
export declare const KNOWN_WALLETS: {
    rdns: string;
    name: string;
    installUrl?: string;
    addsChain?: boolean;
}[];
export declare const VEREX_LOCAL = "xyz.verex.local";
export declare const VEREX_LOCAL_NAME = "Verex wallet";
export declare const walletName: (rdns: string) => string;
export declare function watchWallets(onChange: (wallets: AnnouncedWallet[]) => void): () => void;
export declare class WalletStepError extends Error {
    readonly key: MessageKey;
    readonly vars?: Record<string, string | number> | undefined;
    constructor(key: MessageKey, vars?: Record<string, string | number> | undefined);
}
export declare function walletErrorCode(e: unknown): number | undefined;
export declare const isUserRejection: (e: unknown) => boolean;
export declare const isMethodUnsupported: (e: unknown) => boolean;
export declare function walletErrorText(e: unknown, t: Translate): string;
export declare function readChainId(provider: Eip1193Provider): Promise<number>;
export declare function readAccounts(provider: Eip1193Provider): Promise<Address[]>;
export type ChainTarget = {
    chainId: number;
    chainName?: string | null;
    rpcUrl?: string | null;
    nativeSymbol?: string | null;
};
export declare function ensureChain(provider: Eip1193Provider, rdns: string, target: ChainTarget): Promise<number>;
export declare const shortAddress: (a: string) => string;
