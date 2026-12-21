export type Outcome = {
    id: string;
    label: string;
    price: string;
    tokenId: string;
    sortOrder: number;
};
export type Market = {
    id: string;
    slug: string;
    title: string;
    description?: string | null;
    category: string;
    imageUrl?: string | null;
    status: string;
    volume: string;
    closesAt?: string | null;
    conditionId: string;
    outcomes: Outcome[];
    groupId?: string | null;
    groupLabel?: string | null;
    quoteCenter?: string;
    group?: {
        slug: string;
        title: string;
    } | null;
    oracleType?: OracleType;
    resolutionCriteria?: string | null;
};
export type MarketGroup = {
    id: string;
    slug: string;
    title: string;
    description?: string | null;
    category: string;
    imageUrl?: string | null;
    status: "CREATING" | "OPEN" | "RESOLVED" | "CANCELLED";
    closesAt?: string | null;
    resolvedMarketId?: string | null;
    creator?: string | null;
    volume: number;
    markets: Market[];
};
export type GroupSeries = {
    slug: string;
    label: string;
    points: PricePoint[];
};
export type BookLevel = {
    price: number;
    size: number;
    mm?: boolean;
};
export type BookSnapshot = {
    outcome: string;
    bids: BookLevel[];
    asks: BookLevel[];
    mid: number | null;
};
export type PricePoint = {
    price: string;
    at: string;
};
export type Trade = {
    id: string;
    user: string;
    side: "BUY" | "SELL" | "REDEEM";
    jusdAmount: string;
    tokenAmount: string;
    price: string;
    txHash: string | null;
    settlement?: "PENDING" | "CONFIRMED" | "FAILED";
    createdAt: string;
    outcome: {
        label: string;
    };
};
export type HistoryRow = {
    id: string;
    side: "BUY" | "SELL" | "REDEEM";
    marketSlug: string;
    marketTitle: string;
    outcome: string;
    jusdAmount: number;
    tokenAmount: number;
    price: number;
    txHash: string | null;
    settlement?: "PENDING" | "CONFIRMED" | "FAILED";
    createdAt: string;
    realizedPnl?: number;
};
export type TradeResult = {
    txHash: string | null;
    jobId: string | null;
    settlement: "PENDING" | "NONE";
    side: "BUY" | "SELL";
    outcome: "Yes" | "No";
    jusdAmount: number;
    tokenAmount: number;
    price: number;
    newYesPrice: number;
    faucetMinted: boolean;
};
export type Position = {
    slug: string;
    title: string;
    outcome: string;
    tokens: number;
    price: number;
    value: number;
    costBasis: number;
    pnl: number;
    marketStatus: string;
    won: boolean | null;
};
export type WalletSummary = {
    accountIndex: number;
    address: string;
    jusd: number;
    positions: Position[];
};
export declare const BROWSER_API = "/backend";
export declare function configureApi(to: {
    browser?: string;
    server?: string;
}): void;
export declare const browserApiBase: () => string;
export declare function getMarkets(category?: string, q?: string): Promise<Market[]>;
export declare function getMarket(slug: string): Promise<Market | null>;
export declare function getGroups(category?: string, q?: string): Promise<MarketGroup[]>;
export declare function getGroup(slug: string): Promise<MarketGroup | null>;
export declare function getGroupHistory(slug: string): Promise<GroupSeries[]>;
export declare function getCategories(): Promise<string[]>;
export declare function getHistory(slug: string): Promise<PricePoint[]>;
export declare function getTrades(slug: string): Promise<Trade[]>;
export declare function postTrade(body: {
    slug: string;
    outcome: "Yes" | "No";
    side: "BUY" | "SELL";
    amount: number;
    accountIndex: number;
}): Promise<TradeResult>;
export declare function getMarketBrowser(slug: string): Promise<Market | null>;
export declare function patchMarket(body: {
    slug: string;
    accountIndex: number;
    imageUrl?: string;
    description?: string;
    category?: string;
}): Promise<Market>;
export declare function getGroupBrowser(slug: string): Promise<MarketGroup | null>;
export declare function patchGroup(body: {
    slug: string;
    accountIndex: number;
    imageUrl?: string;
    description?: string;
    category?: string;
}): Promise<MarketGroup>;
export type WalletTarget = number | string;
export declare function getWallet(target: WalletTarget): Promise<WalletSummary | null>;
export declare function getWalletHistory(target: WalletTarget): Promise<HistoryRow[]>;
export declare function postResolve(body: {
    slug: string;
    outcome: "Yes" | "No";
    accountIndex: number;
}): Promise<{
    jobId: string;
    resolvedOutcome: "Yes" | "No";
}>;
export declare function getPendingRedeems(index: number): Promise<{
    jobId: string;
    slug: string;
}[]>;
export declare function getMarketRedeemInfo(slug: string): Promise<{
    conditionId: `0x${string}`;
    yesTokenId: bigint;
    noTokenId: bigint;
} | null>;
export declare function postExternalRedeem(body: {
    slug: string;
    address: string;
    txHash: string;
}): Promise<{
    slug: string;
    jusdReceived: number;
    txHash: string;
    recorded: boolean;
}>;
export declare function postRedeem(body: {
    slug: string;
    accountIndex: number;
}): Promise<{
    jobId: string;
    expectedJusd: number;
}>;
export declare function postGroupResolve(body: {
    groupSlug: string;
    winnerSlug: string;
    accountIndex: number;
}): Promise<{
    jobId: string;
    winnerSlug: string;
    winnerLabel: string | null;
}>;
export type PlaceOrderResult = {
    orderId: string;
    status: string;
    side: "BUY" | "SELL";
    outcome: string;
    totalTokens: number;
    totalJusd: number;
    avgPrice: number | null;
    restingSize: number;
    jobId: string | null;
    settlement: "PENDING" | "NONE";
};
export declare function postSignedOrder(body: {
    slug: string;
    outcome: "Yes" | "No";
    side: "BUY" | "SELL";
    amount: number;
    price: number;
    signedOrder: Record<string, string | number>;
    owner?: string;
}): Promise<PlaceOrderResult>;
export type OpenOrder = {
    id: string;
    side: "BUY" | "SELL";
    price: string;
    size: string;
    sizeFilled: string;
    status: string;
    createdAt: string;
    market: {
        slug: string;
        title: string;
    };
    outcome: {
        label: string;
    };
    maker?: string;
    owner?: string | null;
    exchange?: string | null;
    signatureType?: number;
    cancelReason?: string | null;
    parked?: boolean;
};
export declare function getOpenOrdersByAddress(address: string, slug?: string): Promise<OpenOrder[]>;
export declare function getOpenOrdersByOwner(owner: string, slug?: string): Promise<OpenOrder[]>;
export type CancelResult = {
    orderId: string;
    status: string;
    size: number;
    sizeFilled: number;
    cancelledSize: number;
    settlementPending?: boolean;
};
export declare function cancelOrderSigned(orderId: string, body: {
    address: string;
    signature: string;
    deadline: string;
} | {
    owner: string;
    signature: string;
    deadline: string;
}): Promise<CancelResult>;
export declare function getBookSnapshot(slug: string, outcome: string): Promise<BookSnapshot | null>;
export type OracleType = "OPERATOR" | "UMA";
export type CreateGroupBody = {
    title: string;
    category: string;
    description?: string;
    imageUrl?: string;
    outcomes: {
        label: string;
    }[];
    liquidityPerOutcome: number;
    closesAt: string;
    creatorIndex: number;
    oracleType?: OracleType;
    resolutionCriteria?: string;
};
export declare function postCreateGroup(body: CreateGroupBody): Promise<{
    jobId: string;
    kind: "group" | "binary";
    slug: string;
}>;
export type ApiConfig = {
    chainId: number;
    exchange?: string | null;
    ctf?: string | null;
    chainName?: string | null;
    rpcUrl?: string | null;
    nativeSymbol?: string | null;
    tradingEnabled: boolean;
    umaAvailable: boolean;
    umaAdapter: string | null;
    umaOracleMock?: boolean;
    umaVoters?: number[];
    jusd?: string | null;
    activeExchange?: "legacy" | "erc1271" | null;
    exchanges?: {
        legacy: string;
        erc1271: string | null;
    } | null;
    safeFactory?: string | null;
    smartAccount?: {
        delegator: string;
        delegationManager: string;
        entryPoint: string;
        hybridImpl: string;
        simpleFactory: string;
        enforcers: Record<string, string>;
    } | null;
    aa?: {
        mode: "bundler" | "self-relay";
        bundlerPath: string;
        paymasterPath: string;
        paymaster: string | null;
    } | null;
    relayer?: {
        address: string;
        enabled: boolean;
        dailyBudgetLeftWei: string;
    } | null;
    localWalletAllowed?: boolean;
    preflight?: {
        ok: boolean;
        missing: {
            name: string;
            address: string;
        }[];
        error?: string;
    } | null;
};
export declare function getConfig(): Promise<ApiConfig>;
export type RelayErrorKind = "rejected" | "rateLimited" | "budgetExhausted" | "disabled" | "failed" | "timeout";
export declare class RelayError extends Error {
    readonly kind: RelayErrorKind;
    readonly status?: number | undefined;
    constructor(kind: RelayErrorKind, message: string, status?: number | undefined);
}
export declare function relayErrorKey(kind: RelayErrorKind): "relay.rejected" | "relay.rateLimited" | "relay.budgetExhausted" | "relay.disabled" | "relay.failed" | "relay.timeout";
export declare function toWireJson(value: unknown): string;
export declare function relayErrorKind(status: number, body: {
    error?: unknown;
    code?: unknown;
} | null): RelayErrorKind;
export declare const relay7702Setup: (body: {
    user: string;
    authorization?: unknown;
    delegations: unknown[];
}) => Promise<{
    jobId: string;
}>;
export declare const relay7702Redeem: (body: {
    user: string;
    delegation: unknown;
    slug: string;
}) => Promise<{
    jobId: string;
}>;
export declare const relaySafeCreate: (body: {
    owner: string;
    signature: string;
}) => Promise<{
    jobId: string;
}>;
export declare const relaySafeExec: (body: {
    safe: string;
    tx: unknown;
    signature: string;
    purpose: "redeem" | "withdraw" | "cancel" | "approve";
    slug?: string;
}) => Promise<{
    jobId: string;
}>;
export type RelayerStatus = {
    enabled: boolean;
    address?: string | null;
    dailyBudgetLeftWei?: string | null;
} & Record<string, unknown>;
export declare function getRelayerStatus(): Promise<RelayerStatus | null>;
export declare function waitForJob(jobId: string, opts?: {
    timeoutMs?: number;
    intervalMs?: number;
    onStatus?: (job: JobInfo) => void;
}): Promise<{
    txHash: string | null;
    result: JobInfo["result"];
}>;
export declare function getPendingRedeemsByAddress(address: string): Promise<{
    jobId: string;
    slug: string;
}[]>;
export type UmaAnswer = "Yes" | "No" | "Unresolvable";
export type UmaRequestState = "Invalid" | "Requested" | "Proposed" | "Expired" | "Disputed" | "Resolved" | "Settled";
export type UmaLifecycle = {
    slug: string;
    oracle: {
        address: string | null;
        mock: boolean;
        state: UmaRequestState;
        proposer: string | null;
        proposerIndex: number | null;
        disputer: string | null;
        disputerIndex: number | null;
        proposedAnswer: UmaAnswer | null;
        verdict: UmaAnswer | null;
        bond: number;
        bondCurrency: string;
        expirationTime: number;
        settled: boolean;
        ballots: {
            voter: string;
            voterIndex: number | null;
            answer: UmaAnswer | null;
        }[];
        voters?: {
            index: number;
            address: string;
            uma: number | null;
        }[];
    };
};
export declare function getUmaLifecycle(slug: string): Promise<UmaLifecycle>;
export declare const postUmaPropose: (slug: string, answer: UmaAnswer, accountIndex: number) => Promise<any>;
export declare const postUmaDispute: (slug: string, accountIndex: number) => Promise<any>;
export declare const postUmaVote: (slug: string, accountIndex: number, answer: UmaAnswer) => Promise<any>;
export declare const postUmaFinalize: (slug: string, accountIndex: number) => Promise<any>;
export declare const postUmaResolve: (slug: string) => Promise<any>;
export type JobInfo = {
    id: string;
    type: string;
    status: "PENDING" | "RUNNING" | "CONFIRMED" | "FAILED";
    result?: {
        progress?: {
            done: number;
            total: number;
            stage: string;
        };
        error?: string;
    } & Record<string, unknown>;
};
export declare function getJob(jobId: string): Promise<JobInfo | null>;
export type FaucetTarget = {
    accountIndex: number;
} | {
    address: string;
};
export type FaucetResult = {
    address: string;
    jusd: number;
} | {
    error: string;
};
export declare function postFaucet(target: FaucetTarget): Promise<FaucetResult>;
export type FundingBalance = {
    userId: string;
    currency: string;
    amount: number;
    pending: number;
    funded: boolean;
};
export type LedgerRow = {
    id: string;
    amount: number;
    sessionId: string;
    txHash: string | null;
    settledAt: string | null;
    createdAt: string;
};
export declare function getFundingBalance(index: number): Promise<FundingBalance | null>;
export declare function getFundingLedger(index: number): Promise<LedgerRow[]>;
export declare function postFundingCheckout(body: {
    accountIndex: number;
    amount: number;
}): Promise<{
    url: string;
}>;
export type MmMarketStatus = {
    slug: string;
    title: string;
    groupSlug: string | null;
    groupLabel: string | null;
    b: number;
    mmPaused: boolean;
    quoting: boolean;
    centerYes: number;
    inventory: {
        yes: number;
        no: number;
    };
    netSold: {
        yes: number;
        no: number;
    };
    quotes: {
        bid: number | null;
        ask: number | null;
    };
    maxLossCapUsd: number;
    worstLossUsd: number;
    headroomUsd: number;
    pnlUsd: number;
};
export type MmStatus = {
    config: {
        paused: boolean;
        spreadBps: number;
        maxSpreadBps: number;
    };
    global: {
        operator: string;
        treasuryUsd: number;
        committedUsd: number;
        pnlUsd: number;
    };
    markets: MmMarketStatus[];
};
export declare function getMmStatus(accountIndex: number): Promise<MmStatus | null>;
export type MmConfigAction = {
    action: "pause";
} | {
    action: "resume";
} | {
    action: "market-pause";
    slug: string;
} | {
    action: "market-resume";
    slug: string;
} | {
    action: "spread";
    spreadBps: number;
};
export declare function postMmConfig(body: MmConfigAction & {
    accountIndex: number;
}): Promise<MmStatus>;
export declare const pct: (price: string | number) => number;
export declare const usd: (v: string | number) => string;
export declare const cents: (price: string | number) => string;
export declare const marketThumbnail: (slug: string) => string;
