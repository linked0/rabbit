export declare const DEVNET_FAUCET: {
    readonly chainId: 313370;
    readonly url: "https://devnet.jaylabs.xyz/faucet";
    readonly explorer: "https://devnet.jaylabs.xyz/explorer";
};
export declare const LOW_NATIVE_WEI: bigint;
export declare const devnetFaucetOffered: (chainId: number | null | undefined, walletKind: "demo" | "external" | "local") => boolean;
export declare const isLowNative: (wei: bigint | null | undefined) => boolean;
export type DevnetFaucetResult = {
    ok: true;
    txHash: string | null;
    amountEth: string | null;
} | {
    ok: false;
    error: string;
    status?: number;
};
type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export declare function requestDevnetEth(address: string, fetchImpl?: FetchLike): Promise<DevnetFaucetResult>;
export declare const devnetTxUrl: (txHash: string) => string;
export {};
