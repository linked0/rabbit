import { type KindAdapter, type KindReadContext } from "./types.js";
export declare function readApprovals(ctx: KindReadContext): Promise<{
    allowance: bigint;
    ctfApproved: boolean;
    eth: bigint;
}>;
export declare const eoaAdapter: KindAdapter;
