import { type Address, type Hex, type PublicClient } from "viem";
import { type Order, type SafeTx } from "@verex/sdk";
import { type Translate } from "./messages.js";
import type { ReadySigner } from "./wallet-signing.js";
export type SafePurpose = "redeem" | "withdraw" | "cancel" | "approve";
export declare const shortAddress: (a: string) => string;
export declare function safeAddress(pc: PublicClient, args: {
    exchange: Address;
    owner: Address;
    factory?: string | null;
}): Promise<Address | null>;
export declare function isSafeDeployed(pc: PublicClient, safe: Address): Promise<boolean>;
export declare function readSafeNonce(pc: PublicClient, safe: Address): Promise<bigint>;
export declare function buildRedeemSafeTx(args: {
    ctf: Address;
    jusd: Address;
    conditionId: Hex;
    nonce: bigint;
}): SafeTx;
export declare function buildWithdrawSafeTx(args: {
    jusd: Address;
    owner: Address;
    amountE6: bigint;
    nonce: bigint;
}): SafeTx;
export declare function buildCancelSafeTx(args: {
    exchange: Address;
    nonce: bigint;
    order?: Order;
}): SafeTx;
export declare function buildApproveSafeTx(args: {
    jusd: Address;
    ctf: Address;
    exchange: Address;
    nonce: bigint;
    steps?: ("jusd" | "ctf")[];
}): SafeTx;
export type SummaryKey = "safe.summary.approve" | "safe.summary.redeem" | "safe.summary.withdraw" | "safe.summary.cancel";
export type SafeTxLine = {
    key: SummaryKey;
    vars: Record<string, string>;
};
export type SafeTxSummary = {
    safe: Address;
    nonce: bigint;
    purpose: SafePurpose | null;
    lines: SafeTxLine[];
    unknown: string[];
};
export type DescribeContext = {
    safe: Address;
    owner: Address;
    jusd: Address;
    ctf: Address;
    exchanges: readonly string[];
    markets?: Record<string, string>;
};
export declare function describeSafeTx(tx: SafeTx, ctx: DescribeContext): SafeTxSummary;
export declare function safeTxSummaryText(summary: SafeTxSummary, t: Translate, owner?: Address): string;
export type SafeConfirm = (text: string, summary: SafeTxSummary | null) => boolean | Promise<boolean>;
export declare function setSafeConfirm(fn: SafeConfirm | null): void;
export declare function confirmSafeTx(summary: SafeTxSummary, owner: Address, t?: Translate): Promise<void>;
export declare function safeCreateText(args: {
    safe: Address;
    owner: Address;
    exchanges: readonly string[];
}, t: Translate): string;
export declare function confirmSafeCreate(args: {
    safe: Address;
    owner: Address;
    exchanges: readonly string[];
}, t?: Translate): Promise<void>;
export declare function normalizeV(signature: Hex): Hex;
export declare function signCreateProxy(signer: ReadySigner, factory: Address): Promise<Hex>;
export declare function signSafeTx(signer: ReadySigner, safe: Address, tx: SafeTx): Promise<Hex>;
