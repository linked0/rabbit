// The trading account (spec dec-02 §2.2): who signs, and which address
// trades.
//
//   tradingAccount = {kind: 'eoa'|'7702'|'safe'|'4337', owner, address, …}
//
// Every signature comes from `owner` (the connected or Verex wallet). Orders,
// portfolio, open orders, faucet and redeem all key on `address`:
//
//   trade from │ kind      │ address                 │ order maker │ signer │ type
//   self       │ eoa, 7702 │ the owner               │ owner       │ owner  │ 0
//   safe       │ safe      │ exchange.getSafeAddress │ the Safe    │ owner  │ 2
//   4337       │ 4337      │ Hybrid counterfactual   │ the account │ account│ 3
//
// The pure part (kinds, parties, availability, the stored choice) is tested
// in test/trading-account.test.ts. The chain reads are injected
// (`ChainReads`), so the derivation is tested with fakes too.
//
// Loaded by WalletProvider on every page: viem only, never @verex/sdk
// statically. lib/smart-account-4337.ts (with the sdk and the kit's `/utils`
// entry, never its tracked main entry) comes in only through a dynamic
// import, in 4337 mode.
import { createPublicClient, defineChain, getAddress, http, isAddress, parseAbi, zeroAddress, } from "viem";
/// MetaMask `EIP7702StatelessDeleGator` v1.3.0, the one 7702 delegate Verex
/// accepts. The same value as @verex/sdk's DELEGATOR_7702 (the test checks),
/// copied because the sdk stays out of the every-page bundle. `/config`'s
/// `smartAccount.delegator` wins when the API sends it.
export const DEFAULT_DELEGATOR_7702 = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";
const DESIGNATOR_PREFIX = "0xef0100";
export const TRADE_FROM_MODES = ["self", "safe", "4337"];
export function signatureTypeFor(kind) {
    switch (kind) {
        case "eoa":
        case "7702":
            return 0; // EOA: maker = signer, plain ECDSA (a 7702 account signs as itself)
        case "safe":
            return 2; // POLY_GNOSIS_SAFE: maker = the Safe, signer = its owner
        case "4337":
            return 3; // POLY_1271: maker = signer = the account, checked with isValidSignature
    }
}
/// The order's maker and signer fields and its signature type. The signature
/// itself always comes from `account.owner`; for type 3 the account then
/// vouches for it through ERC-1271.
export function orderParties(account) {
    const signatureType = signatureTypeFor(account.kind);
    switch (account.kind) {
        case "safe":
            return { maker: account.address, signer: account.owner, signatureType };
        case "4337":
            return { maker: account.address, signer: account.address, signatureType };
        default:
            return { maker: account.owner, signer: account.owner, signatureType };
    }
}
/// Who signs a cancel, and the `address` DELETE /orders/:id carries: always
/// the owner (spec §2.6: it must equal `order.owner`).
export const cancelAddress = (account) => account.owner;
/// The 7702 delegate in `code`, or null when the code is empty or isn't a
/// delegation designator (`0xef0100 ‖ address`, 23 bytes).
export function delegateOfCode(code) {
    if (typeof code !== "string")
        return null;
    const lower = code.toLowerCase();
    if (lower.length !== 2 + 23 * 2 || !lower.startsWith(DESIGNATOR_PREFIX))
        return null;
    const tail = `0x${lower.slice(2 + 3 * 2)}`;
    return isAddress(tail) ? getAddress(tail) : null;
}
const isEmptyCode = (code) => code === undefined || code === null || code === "" || code === "0x";
const sameAddress = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
/// The account an owner trades as itself, from the owner's code.
/// `code === undefined` means "not read" (status `loading`); pass
/// `readFailed` when the read threw (status `error`).
///
/// A provider wallet is `eoa` until it is upgraded to the expected delegator,
/// then `7702`. The Verex wallet is always `7702` — that is its design (P2) —
/// with `deployed` saying whether the upgrade has happened.
export function selfAccount(owner, code, expectedDelegator, readFailed = false) {
    const base = { owner: owner.address, address: owner.address };
    const local = owner.kind === "local";
    if (readFailed || code === undefined) {
        return {
            account: { ...base, kind: local ? "7702" : "eoa", deployed: !local, delegate: null },
            status: readFailed ? "error" : "loading",
        };
    }
    if (isEmptyCode(code)) {
        return { account: { ...base, kind: local ? "7702" : "eoa", deployed: !local, delegate: null }, status: "plain" };
    }
    const delegate = delegateOfCode(code);
    if (delegate && sameAddress(delegate, expectedDelegator)) {
        return { account: { ...base, kind: "7702", deployed: true, delegate }, status: "smart" };
    }
    // A foreign delegate (anvil #0 and #6–#9 carry one) or contract code: still
    // usable to sell and to read, but the API refuses its BUY orders (§8 item 14).
    return { account: { ...base, kind: "eoa", deployed: true, delegate }, status: "unknown-delegate" };
}
const addressOrNull = (v) => typeof v === "string" && isAddress(v) && !sameAddress(v, zeroAddress) ? getAddress(v) : null;
export function smartWalletConfig(config) {
    const c = (config ?? {});
    const activeExchange = c.activeExchange === "erc1271" ? "erc1271" : "legacy";
    const aa = c.aa && typeof c.aa === "object" ? c.aa : null;
    const relayerAddress = addressOrNull(c.relayer?.address);
    return {
        chainId: typeof c.chainId === "number" ? c.chainId : 0,
        rpcUrl: typeof c.rpcUrl === "string" && /^https?:\/\//.test(c.rpcUrl) ? c.rpcUrl : null,
        exchange: addressOrNull(c.exchange),
        activeExchange,
        safeFactory: addressOrNull(c.safeFactory),
        aaAvailable: activeExchange === "erc1271" && aa !== null,
        delegator: addressOrNull(c.smartAccount?.delegator) ?? DEFAULT_DELEGATOR_7702,
        localWalletAllowed: c.localWalletAllowed === true,
        relayer: relayerAddress ? { address: relayerAddress, enabled: c.relayer?.enabled === true } : null,
    };
}
/// A `/config` answer the web may act on. A failed fetch (getConfig's
/// browse-only fallback) and the API's own fallback (no ChainConfig row, a DB
/// blip) both say chainId 0 and offer nothing. Neither may replace a good
/// config: it would hide the Verex wallet, Safe and 4337 options and step an
/// active Verex wallet off to a demo wallet (wave 2 review).
export const isLiveConfig = (c) => !!c && typeof c.chainId === "number" && Number.isInteger(c.chainId) && c.chainId > 0;
/// How long to wait before fetching `/config` again after a failed answer:
/// 1 s, 2 s, 4 s, 8 s, 16 s, then every 30 s until one succeeds.
export function configRetryDelayMs(attempt) {
    const n = Number.isFinite(attempt) ? Math.min(Math.max(0, Math.floor(attempt)), 5) : 5;
    return Math.min(30000, 1000 * 2 ** n);
}
/// Which "Trade from" options exist. Safe: a factory is set, and the
/// exchange's `getSafeAddress(owner)` didn't revert (`safeAddress` null);
/// `undefined` = not read yet, which counts as available so a saved Safe
/// choice doesn't flicker to "self" while it is read. 4337: only on the
/// ERC-1271 exchange with an AA block.
export function tradeFromAvailability(cfg, safeAddress) {
    return {
        self: true,
        safe: cfg.safeFactory !== null && safeAddress !== null,
        "4337": cfg.aaAvailable,
    };
}
/// The saved choice when it is still on offer, else "self". The saved choice
/// itself is kept, so it comes back when the option does (e.g. after the
/// exchange flips back).
export const effectiveTradeFrom = (stored, available) => available[stored] ? stored : "self";
// ── The saved "Trade from" choice, per owner (localStorage `verex-trade-from`) ──
export const TRADE_FROM_STORAGE = "verex-trade-from";
export const isTradeFrom = (v) => v === "self" || v === "safe" || v === "4337";
/// `{ <owner lowercase>: mode }`. Anything unreadable is ignored.
export function parseTradeFromMap(raw) {
    const out = {};
    try {
        const parsed = JSON.parse(raw ?? "null");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
            return out;
        for (const [k, v] of Object.entries(parsed)) {
            if (isAddress(k, { strict: false }) && isTradeFrom(v))
                out[k.toLowerCase()] = v;
        }
    }
    catch {
        // Unreadable: no saved choices.
    }
    return out;
}
export const tradeFromFor = (map, owner) => (owner && map[owner.toLowerCase()]) || "self";
export function withTradeFrom(map, owner, mode) {
    const next = { ...map };
    if (mode === "self")
        delete next[owner.toLowerCase()];
    else
        next[owner.toLowerCase()] = mode;
    return next;
}
/// The summary cache key (spec: `ext:${owner}:${mode}`), so one account's
/// balance never shows under another.
export const ownerWalletKey = (owner, mode) => `ext:${getAddress(owner)}:${mode}`;
/// The trading account for `owner` trading as `stored`, read from the chain.
/// Never throws: a failed read degrades to "self" (Safe / 4337 address
/// unknown) or to status `error` (code unknown). `reads` null = no RPC to
/// read from: self only, status `error`.
export async function deriveTradingAccount(args) {
    const { owner, cfg, reads } = args;
    let safeAddress = null;
    if (cfg.safeFactory && reads) {
        safeAddress = await reads.safeAddress(owner.address).catch(() => null);
    }
    const available = tradeFromAvailability(cfg, safeAddress);
    let mode = effectiveTradeFrom(args.stored, available);
    if (mode === "safe" && safeAddress && reads) {
        let code;
        let failed = false;
        try {
            code = await reads.getCode(safeAddress);
        }
        catch {
            failed = true;
        }
        const deployed = !failed && !isEmptyCode(code);
        return {
            mode,
            account: { kind: "safe", owner: owner.address, address: safeAddress, deployed, delegate: null },
            status: failed ? "error" : deployed ? "smart" : "undeployed",
            available,
            safeAddress,
        };
    }
    if (mode === "4337" && reads) {
        try {
            const address = await reads.hybridAddress(owner.address);
            let code;
            let failed = false;
            try {
                code = await reads.getCode(address);
            }
            catch {
                failed = true;
            }
            const deployed = !failed && !isEmptyCode(code);
            return {
                mode,
                account: { kind: "4337", owner: owner.address, address, deployed, delegate: null },
                status: failed ? "error" : deployed ? "smart" : "undeployed",
                available,
                safeAddress,
            };
        }
        catch {
            // The kit couldn't derive the account (no environment for this chain,
            // or it failed to load): 4337 isn't usable here.
            available["4337"] = false;
        }
    }
    mode = "self";
    if (!reads)
        return { mode, ...selfAccount(owner, null, cfg.delegator, true), available, safeAddress };
    try {
        const code = await reads.getCode(owner.address);
        return { mode, ...selfAccount(owner, code ?? "0x", cfg.delegator), available, safeAddress };
    }
    catch {
        return { mode, ...selfAccount(owner, null, cfg.delegator, true), available, safeAddress };
    }
}
const SAFE_READ_ABI = parseAbi([
    "function getSafeFactory() view returns (address)",
    "function getSafeAddress(address _addr) view returns (address)",
]);
/// A read-only client on Verex's chain: `http(config.rpcUrl)`, **never** the
/// chain's default RPC (viem's Sepolia default is public Sepolia — web map
/// fact 16), and no retries, so an unreachable RPC fails fast.
export function verexReadClient(cfg) {
    const chain = defineChain({
        id: cfg.chainId,
        name: `Chain ${cfg.chainId}`,
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: { default: { http: [cfg.rpcUrl] } },
    });
    return createPublicClient({ chain, transport: http(cfg.rpcUrl, { retryCount: 0 }) });
}
/// The HybridDeleGator account `owner` gets on SimpleFactory (spec T12:
/// deployParams [owner,[],[],[]], deploySalt "0x"), with the SDK's fork
/// contracts — the same derivation the API's intake checks (aa-account.ts).
/// Pure CREATE2 math, offline. It goes through lib/smart-account-4337.ts,
/// which uses only the kit's `/utils` entry: the kit's main entry
/// (`toMetaMaskSmartAccount`) posts usage analytics to MetaMask from the
/// browser, so it is never loaded. Imported on demand, only in 4337 mode.
export async function hybridAddressFor(owner) {
    const { counterfactualHybrid } = await import("./smart-account-4337.js");
    return (await counterfactualHybrid(getAddress(owner))).address;
}
/// The real reads, over `verexReadClient` (`testClient` replaces it in tests).
/// Every read first checks once that the RPC is on `cfg.chainId`. Null when
/// `/config` has no chain or RPC.
///
/// Safe is offered only when the exchange's own factory is non-zero AND is
/// the one `/config.safeFactory` advertises: a stale or mismatched config
/// (a `--redeploy-b`, a config mistake) would otherwise derive the Safe from
/// one factory while the API checks orders against another.
export function chainReads(cfg, testClient) {
    if (!cfg.chainId || !cfg.rpcUrl)
        return null;
    const client = testClient ?? verexReadClient({ chainId: cfg.chainId, rpcUrl: cfg.rpcUrl });
    let checked = null;
    const onChain = () => (checked ?? (checked = client.getChainId().then((id) => {
        if (id !== cfg.chainId)
            throw new Error(`the RPC is on chain ${id}, not ${cfg.chainId}`);
    })));
    return {
        async getCode(address) {
            await onChain();
            return client.getCode({ address });
        },
        async safeAddress(owner) {
            const exchange = cfg.exchange;
            if (!exchange || !cfg.safeFactory)
                return null;
            await onChain();
            try {
                const factory = await client.readContract({ address: exchange, abi: SAFE_READ_ABI, functionName: "getSafeFactory" });
                if (sameAddress(factory, zeroAddress) || !sameAddress(factory, cfg.safeFactory))
                    return null;
                const safe = await client.readContract({
                    address: exchange,
                    abi: SAFE_READ_ABI,
                    functionName: "getSafeAddress",
                    args: [owner],
                });
                return addressOrNull(safe);
            }
            catch {
                return null; // reverts while the factory is unset: no Safe option
            }
        },
        async hybridAddress(owner) {
            await onChain();
            return hybridAddressFor(owner);
        },
    };
}
