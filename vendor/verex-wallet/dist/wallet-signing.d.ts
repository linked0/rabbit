import { type Address, type PublicClient, type WalletClient } from "viem";
import { Side, type Order, type OrderDomain } from "@verex/sdk";
import { type ApiConfig } from "./api.js";
import { type OrderSignatureType, type TradingAccount, type WalletOwner } from "./trading-account.js";
import { type Eip1193Provider } from "./wallets.js";
export type SignerOwner = {
    kind: "provider";
    provider: Eip1193Provider;
    rdns: string;
    address: Address;
} | {
    kind: "local";
    address: Address;
};
export type ReadySigner = {
    config: ApiConfig & {
        exchange: Address;
        ctf: Address;
        jusd: Address;
    };
    domain: OrderDomain;
    walletClient: WalletClient;
    publicClient: PublicClient;
    owner: WalletOwner;
    tradingAccount: TradingAccount;
};
type LegacySignerArgs = {
    provider: Eip1193Provider;
    rdns: string;
    address: Address;
};
type SignerArgs = {
    owner: SignerOwner;
    tradingAccount?: TradingAccount | null;
};
export declare function readySigner(args: LegacySignerArgs | SignerArgs): Promise<ReadySigner>;
export declare function walletPublicClient(provider: Eip1193Provider, chainId: number): PublicClient;
export declare function domainFor(signer: ReadySigner, exchange?: string | null): OrderDomain;
export declare function readOrderNonce(signer: ReadySigner, maker: Address): Promise<bigint>;
type LimitTerms = {
    tokenId: string;
    side: "BUY" | "SELL";
    amount: number;
    price: number;
};
export declare function buildLimitOrder(args: LimitTerms & ({
    address: Address;
} | {
    maker: Address;
    signer: Address;
    signatureType: OrderSignatureType;
    nonce: bigint;
})): Order;
export declare function buildLimitOrderFor(signer: ReadySigner, terms: LimitTerms): Promise<Order>;
export declare function orderToWire(o: Order): {
    salt: string;
    maker: `0x${string}`;
    signer: `0x${string}`;
    taker: `0x${string}`;
    tokenId: string;
    makerAmount: string;
    takerAmount: string;
    expiration: string;
    nonce: string;
    feeRateBps: string;
    side: Side;
    signatureType: import("@verex/sdk").SignatureType;
    signature: `0x${string}`;
};
export declare function signLimitOrder(signer: ReadySigner, order: Order): Promise<Order>;
export declare function signCancel(signer: ReadySigner, orderId: string, opts?: {
    exchange?: string | null;
}): Promise<{
    signature: `0x${string}`;
    deadline: string;
    address: `0x${string}`;
}>;
export {};
