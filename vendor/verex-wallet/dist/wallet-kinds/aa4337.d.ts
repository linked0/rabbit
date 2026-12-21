import { type Address } from "viem";
import type { KindAdapter, KindCapabilities, KindConfig } from "./types.js";
type AaReady = {
    exchange: Address;
    bundlerUrl: string;
    paymasterUrl: string;
};
export declare function aaReady(config: KindConfig): AaReady;
export declare function aaError(e: unknown): unknown;
export declare function aa4337Adapter(_caps: KindCapabilities): KindAdapter;
export {};
