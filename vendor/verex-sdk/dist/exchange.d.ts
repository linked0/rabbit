import type { PublicClient, WalletClient } from "viem";
import type { Address, AgentLimit, Hex, Order } from "./types";
export declare function hashOrderViaContract(publicClient: PublicClient, exchange: Address, order: Order): Promise<Hex>;
export declare function getDomainSeparator(publicClient: PublicClient, exchange: Address): Promise<Hex>;
export declare function nonces(publicClient: PublicClient, exchange: Address, account: Address): Promise<bigint>;
export declare function isValidNonce(publicClient: PublicClient, exchange: Address, account: Address, nonce: bigint): Promise<boolean>;
export declare function getSafeFactory(publicClient: PublicClient, exchange: Address): Promise<Address>;
export declare function getSafeAddress(publicClient: PublicClient, exchange: Address, owner: Address): Promise<Address>;
export declare function agentLimits(publicClient: PublicClient, exchange: Address, maker: Address, agent: Address): Promise<AgentLimit>;
export declare class ExchangeRevertError extends Error {
    readonly errorName: string;
    readonly args: readonly unknown[];
    constructor(fn: string, errorName: string, args: readonly unknown[], cause: unknown);
}
export declare function validateOrder(publicClient: PublicClient, exchange: Address, order: Order): Promise<void>;
export declare function registerToken(publicClient: PublicClient, walletClient: WalletClient, exchange: Address, yesTokenId: bigint, noTokenId: bigint, conditionId: Hex): Promise<Hex>;
export declare function addOperator(publicClient: PublicClient, walletClient: WalletClient, exchange: Address, operator: Address): Promise<Hex>;
export declare function fillOrder(publicClient: PublicClient, walletClient: WalletClient, exchange: Address, order: Order, fillAmount: bigint): Promise<Hex>;
export declare function matchOrders(publicClient: PublicClient, walletClient: WalletClient, exchange: Address, takerOrder: Order, makerOrders: Order[], takerFillAmount: bigint, makerFillAmounts: bigint[]): Promise<Hex>;
export declare function cancelOrder(publicClient: PublicClient, walletClient: WalletClient, exchange: Address, order: Order): Promise<Hex>;
export declare function encodeSetAgent(args: {
    agent: Address;
    cap: bigint;
    expiry: bigint;
}): Hex;
//# sourceMappingURL=exchange.d.ts.map