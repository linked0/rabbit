import { type Address } from "viem";
import type { AtomicStatus, KindAdapter, KindCapabilities } from "./types.js";
import { type Eip1193Provider } from "../wallets.js";
export declare function k7702Adapter(caps: KindCapabilities): KindAdapter;
export declare function probeAtomic(provider: Eip1193Provider, owner: Address, chainId: number): Promise<AtomicStatus | undefined>;
