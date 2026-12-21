import type { TradingAccount, WalletOwner } from "../trading-account.js";
import { type Eip1193Provider } from "../wallets.js";
import type { KindAdapter, KindCapabilities, KindContext } from "./types.js";
export * from "./types.js";
export { eoaAdapter, readApprovals } from "./eoa.js";
export { probeAtomic } from "./k7702.js";
export declare function adapterFor(account: TradingAccount, caps: KindCapabilities): KindAdapter;
export declare function kindContext(args: {
    owner: WalletOwner;
    provider: Eip1193Provider | null;
    tradingAccount: TradingAccount;
}): Promise<KindContext>;
