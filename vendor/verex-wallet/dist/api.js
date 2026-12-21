// Fetch helpers for the Verex API (packages/api). Prices/volumes arrive as strings
// (Prisma Decimal serializes to string) — callers convert with Number().
// Where the API is. Each app that uses this package has its own door to it:
//  · on the server, the API's own address (the Verex website: API_URL);
//  · in the browser, a path on the app's own site whose route forwards to the
//    API: `/backend` on the Verex website, `/api/verex` on the Jayverse site.
//    A browser never learns the API's address.
export const BROWSER_API = "/backend";
let browserApi = BROWSER_API;
let serverApi = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
/// Call once at load, before the first request.
export function configureApi(to) {
    if (to.browser !== undefined)
        browserApi = to.browser.replace(/\/+$/, "");
    if (to.server !== undefined)
        serverApi = to.server.replace(/\/+$/, "");
}
/// The browser-side base in use.
export const browserApiBase = () => browserApi;
export async function getMarkets(category, q) {
    const params = new URLSearchParams();
    if (category && category !== "All")
        params.set("category", category);
    if (q)
        params.set("q", q);
    const qs = params.toString();
    try {
        const res = await fetch(`${serverApi}/markets${qs ? `?${qs}` : ""}`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.markets ?? [];
    }
    catch {
        return [];
    }
}
export async function getMarket(slug) {
    try {
        const res = await fetch(`${serverApi}/markets/${slug}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
export async function getGroups(category, q) {
    const params = new URLSearchParams();
    if (category && category !== "All")
        params.set("category", category);
    if (q)
        params.set("q", q);
    const qs = params.toString();
    try {
        const res = await fetch(`${serverApi}/market-groups${qs ? `?${qs}` : ""}`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.groups ?? [];
    }
    catch {
        return [];
    }
}
export async function getGroup(slug) {
    try {
        const res = await fetch(`${serverApi}/market-groups/${slug}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        const group = (await res.json());
        group.volume = group.markets.reduce((a, m) => a + Number(m.volume), 0);
        return group;
    }
    catch {
        return null;
    }
}
export async function getGroupHistory(slug) {
    try {
        const res = await fetch(`${serverApi}/market-groups/${slug}/history`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.series ?? [];
    }
    catch {
        return [];
    }
}
export async function getCategories() {
    try {
        const res = await fetch(`${serverApi}/categories`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.categories ?? [];
    }
    catch {
        return [];
    }
}
export async function getHistory(slug) {
    try {
        const res = await fetch(`${serverApi}/markets/${slug}/history`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.points ?? [];
    }
    catch {
        return [];
    }
}
export async function getTrades(slug) {
    try {
        const res = await fetch(`${serverApi}/markets/${slug}/trades`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.trades ?? [];
    }
    catch {
        return [];
    }
}
// ── Browser-side calls (client components) ──────────────────────────
export async function postTrade(body) {
    const res = await fetch(`${browserApi}/trade`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "trade failed");
    return data;
}
/// Market detail from the browser (client components) — same shape as
/// getMarket, but through the /backend proxy.
export async function getMarketBrowser(slug) {
    try {
        const res = await fetch(`${browserApi}/markets/${slug}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/// Edit a market's display fields. Operator (#0) only — the API rejects
/// every other accountIndex.
export async function patchMarket(body) {
    const { slug, ...fields } = body;
    const res = await fetch(`${browserApi}/markets/${slug}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "update failed");
    return data;
}
/// Group detail from the browser — same shape as getGroup, through the proxy.
export async function getGroupBrowser(slug) {
    try {
        const res = await fetch(`${browserApi}/market-groups/${slug}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/// Edit a group's display fields. Operator (#0) only, like patchMarket.
export async function patchGroup(body) {
    const { slug, ...fields } = body;
    const res = await fetch(`${browserApi}/market-groups/${slug}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "update failed");
    return data;
}
export async function getWallet(target) {
    try {
        const res = await fetch(`${browserApi}/wallet/${target}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
export async function getWalletHistory(target) {
    try {
        const res = await fetch(`${browserApi}/wallet/${target}/history`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.history ?? [];
    }
    catch {
        return [];
    }
}
export async function postResolve(body) {
    const res = await fetch(`${browserApi}/markets/${body.slug}/resolve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ outcome: body.outcome, accountIndex: body.accountIndex }),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "resolve failed");
    return data;
}
/// In-flight redemptions for a wallet — slug → jobId. Used to restore the
/// portfolio's "Redeeming…" chips after a page revisit.
export async function getPendingRedeems(index) {
    try {
        const res = await fetch(`${browserApi}/wallet/${index}/redeems`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.redeems ?? [];
    }
    catch {
        return [];
    }
}
/// What an external wallet's redeem needs about a market, through the browser proxy (lib/external-redeem.ts): the CTF
/// condition and the two position ids, to check there is something to redeem before sending.
export async function getMarketRedeemInfo(slug) {
    try {
        const res = await fetch(`${browserApi}/markets/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        const m = (await res.json());
        if (!m.conditionId || !/^0x[0-9a-fA-F]{64}$/.test(m.conditionId))
            return null;
        if (!m.yesTokenId || !m.noTokenId || !/^\d+$/.test(m.yesTokenId) || !/^\d+$/.test(m.noTokenId))
            return null;
        return { conditionId: m.conditionId, yesTokenId: BigInt(m.yesTokenId), noTokenId: BigInt(m.noTokenId) };
    }
    catch {
        return null;
    }
}
/// Report a redeem an external wallet already sent; the API verifies the receipt before recording it.
export async function postExternalRedeem(body) {
    const res = await fetch(`${browserApi}/redeem`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
        throw Object.assign(new Error(data?.error ?? "redeem report failed"), { status: res.status });
    return data;
}
export async function postRedeem(body) {
    const res = await fetch(`${browserApi}/redeem`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "redeem failed");
    return data;
}
export async function postGroupResolve(body) {
    const res = await fetch(`${browserApi}/market-groups/${body.groupSlug}/resolve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ winnerSlug: body.winnerSlug, accountIndex: body.accountIndex }),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "resolve failed");
    return data;
}
/// A limit order the wallet already signed. Only limit orders: the API
/// refuses an external market order, whose worst-case terms the wallet would
/// have to sign.
export async function postSignedOrder(body) {
    const res = await fetch(`${browserApi}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, type: "limit" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok)
        throw new Error(data?.error ?? `order failed (HTTP ${res.status})`);
    return data;
}
async function getOpenOrders(qs) {
    try {
        const res = await fetch(`${browserApi}/orders?${qs}`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.orders ?? [];
    }
    catch {
        return [];
    }
}
/// Orders whose maker is `address` (a trading account: the wallet, its Safe or its smart account).
export async function getOpenOrdersByAddress(address, slug) {
    const qs = new URLSearchParams({ address });
    if (slug)
        qs.set("slug", slug);
    return getOpenOrders(qs);
}
/// Orders controlled by the EOA `owner`, across every trading account it signs for (`GET /orders?owner=`).
export async function getOpenOrdersByOwner(owner, slug) {
    const qs = new URLSearchParams({ owner });
    if (slug)
        qs.set("slug", slug);
    return getOpenOrders(qs);
}
/// Cancel by signature: the order's **owner** signs CancelOrder{orderId,
/// deadline} over the domain of the order's own exchange, and the body's
/// `address` is that owner (spec §2.6: `address` must equal `order.owner`).
/// For a plain or 7702 wallet the owner is the maker; for a Safe or a 4337
/// account it is the EOA behind it, never the account. Pass `{owner}` to say
/// so explicitly; `{address}` is the same field under its wire name.
/// A refusal (409: nothing left to cancel) throws with `orderStatus` set to
/// the status that refused it, e.g. FILLED when a fill won the race, and
/// `settlementPending` when that fill is still settling.
export async function cancelOrderSigned(orderId, body) {
    const address = "owner" in body ? body.owner : body.address;
    const res = await fetch(`${browserApi}/orders/${encodeURIComponent(orderId)}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address, signature: body.signature, deadline: body.deadline }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
        throw Object.assign(new Error(data?.error ?? `cancel failed (HTTP ${res.status})`), {
            orderStatus: typeof data?.status === "string" ? data.status : undefined,
            settlementPending: data?.settlementPending === true,
        });
    }
    return data;
}
/// Order-book depth for one outcome (browser-side, polled by BookPanel).
export async function getBookSnapshot(slug, outcome) {
    try {
        const res = await fetch(`${browserApi}/markets/${slug}/book?outcome=${encodeURIComponent(outcome)}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
export async function postCreateGroup(body) {
    const res = await fetch(`${browserApi}/market-groups`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "creation failed");
    return data;
}
export async function getConfig() {
    try {
        const res = await fetch(`${browserApi}/config`, { cache: "no-store" });
        if (!res.ok)
            throw new Error("config unavailable");
        return await res.json();
    }
    catch {
        // An unreachable API is not a reason to offer an oracle we can't verify.
        return {
            chainId: 0,
            exchange: null,
            ctf: null,
            tradingEnabled: false,
            umaAvailable: false,
            umaAdapter: null,
            umaOracleMock: false,
            umaVoters: [],
            jusd: null,
            activeExchange: null,
            exchanges: null,
            safeFactory: null,
            smartAccount: null,
            aa: null,
            relayer: null,
            localWalletAllowed: false,
            preflight: null,
        };
    }
}
/// A relay request that didn't go through. `kind` picks the message:
/// `relayErrorKey(kind)`; `relay.rejected` and `relay.failed` take `{reason}`
/// (= `message`).
export class RelayError extends Error {
    constructor(kind, message, status) {
        super(message);
        this.kind = kind;
        this.status = status;
        this.name = "RelayError";
    }
}
export function relayErrorKey(kind) {
    return `relay.${kind}`;
}
/// JSON with every bigint as a decimal string (SafeTx fields, wei amounts).
export function toWireJson(value) {
    return JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v));
}
/// 400 / 429 / 503 → the RelayError kind. A 503 is "budget used up" or
/// "relayer off"; the API may say which in `code`, else the message decides.
/// Any other 5xx (a crashed relay route, the /backend proxy unable to reach
/// the API) is the server failing, not a refusal of the request: `failed`.
export function relayErrorKind(status, body) {
    if (status >= 500 && status !== 503)
        return "failed";
    const code = typeof body?.code === "string" ? body.code : "";
    if (code === "rejected" || code === "rateLimited" || code === "budgetExhausted" || code === "disabled")
        return code;
    if (status === 429)
        return "rateLimited";
    if (status === 503)
        return /budget/i.test(String(body?.error ?? "")) ? "budgetExhausted" : "disabled";
    return "rejected";
}
async function postRelay(path, body) {
    const res = await fetch(`${browserApi}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: toWireJson(body),
    });
    const data = (await res.json().catch(() => null));
    if (!res.ok) {
        const message = typeof data?.error === "string" ? data.error : `relay failed (HTTP ${res.status})`;
        throw new RelayError(relayErrorKind(res.status, data), message, res.status);
    }
    if (typeof data?.jobId !== "string")
        throw new RelayError("failed", "the relayer answered without a job id", res.status);
    return { jobId: data.jobId };
}
/// Design A, Verex wallet: the 7702 authorization (absent once U is already
/// delegated to the expected DeleGator) and the two signed approval
/// delegations (`jusdApprove`, `ctfApprove`). Delegation salts stay hex
/// strings ("0x00"), as the sdk builds them.
export const relay7702Setup = (body) => postRelay("/relayer/7702/setup", body);
/// Design A, Verex wallet: redeem `slug` through the stored, signed redeem delegation.
export const relay7702Redeem = (body) => postRelay("/relayer/7702/redeem", body);
/// Design B: create the owner's Safe from its CreateProxy signature.
export const relaySafeCreate = (body) => postRelay("/relayer/safe/create", body);
/// Design B: execute a SafeTx the owner signed. `tx` may carry bigints; they go as decimal strings.
export const relaySafeExec = (body) => postRelay("/relayer/safe/exec", body);
export async function getRelayerStatus() {
    try {
        const res = await fetch(`${browserApi}/relayer/status`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/// Poll GET /jobs/:id until the job settles. Resolves with the job's txHash
/// (null if the job recorded none) and its full result; throws a RelayError
/// `failed` (FAILED, with the job's error) or `timeout`. A transient fetch
/// failure keeps polling.
export async function waitForJob(jobId, opts = {}) {
    const timeoutMs = opts.timeoutMs ?? 120000;
    const intervalMs = opts.intervalMs ?? 1000;
    const until = Date.now() + timeoutMs;
    for (;;) {
        const job = await getJob(jobId);
        if (job) {
            opts.onStatus?.(job);
            if (job.status === "CONFIRMED") {
                const txHash = typeof job.result?.txHash === "string" ? job.result.txHash : null;
                return { txHash, result: job.result };
            }
            if (job.status === "FAILED") {
                throw new RelayError("failed", typeof job.result?.error === "string" ? job.result.error : "the job failed");
            }
        }
        if (Date.now() >= until)
            throw new RelayError("timeout", `job ${jobId} not settled after ${timeoutMs} ms`);
        await new Promise((r) => setTimeout(r, intervalMs));
    }
}
/// In-flight redeems for a trading account by address (`GET /redeems/pending`): slug → jobId, like the
/// demo-wallet form `getPendingRedeems(index)`.
export async function getPendingRedeemsByAddress(address) {
    try {
        const res = await fetch(`${browserApi}/redeems/pending?${new URLSearchParams({ address })}`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = await res.json();
        return data.redeems ?? [];
    }
    catch {
        return [];
    }
}
export async function getUmaLifecycle(slug) {
    const res = await fetch(`${browserApi}/markets/${slug}/uma`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "uma state failed");
    return data;
}
async function postUma(slug, action, body) {
    const res = await fetch(`${browserApi}/markets/${slug}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? `${action} failed`);
    return data;
}
// Every oracle write names the wallet acting — propose, dispute and vote are
// separate parties in UMA's design, so the panel acts as the selected wallet.
export const postUmaPropose = (slug, answer, accountIndex) => postUma(slug, "uma-propose", { answer, accountIndex });
export const postUmaDispute = (slug, accountIndex) => postUma(slug, "uma-dispute", { accountIndex });
export const postUmaVote = (slug, accountIndex, answer) => postUma(slug, "uma-vote", { accountIndex, answer });
export const postUmaFinalize = (slug, accountIndex) => postUma(slug, "uma-finalize", { accountIndex });
export const postUmaResolve = (slug) => postUma(slug, "uma-resolve");
export async function getJob(jobId) {
    try {
        const res = await fetch(`${browserApi}/jobs/${jobId}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/// Returns the server's message on failure instead of null. The faucet is the
/// one button whose failures are always environmental — wrong operator key, no
/// gas, no chain — and a silent no-op turns a one-line diagnosis into an
/// afternoon (2026-08-27).
export async function postFaucet(target) {
    try {
        const res = await fetch(`${browserApi}/faucet`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(target),
        });
        const body = (await res.json().catch(() => null));
        if (!res.ok)
            return { error: body?.error ?? `faucet failed (HTTP ${res.status})` };
        return { address: body?.address ?? "", jusd: Number(body?.jusd ?? 0) };
    }
    catch (e) {
        return { error: e instanceof Error ? e.message : "faucet is unreachable" };
    }
}
export async function getFundingBalance(index) {
    try {
        const res = await fetch(`${browserApi}/funding/balance/${index}`, { cache: "no-store" });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
export async function getFundingLedger(index) {
    try {
        const res = await fetch(`${browserApi}/funding/ledger/${index}`, { cache: "no-store" });
        if (!res.ok)
            return [];
        const data = (await res.json());
        return data.entries ?? [];
    }
    catch {
        return [];
    }
}
/// Create a Stripe Checkout Session (test mode) — the caller redirects the
/// browser to the returned URL. The balance is credited by the webhook, not
/// by anything the browser does.
export async function postFundingCheckout(body) {
    const res = await fetch(`${browserApi}/funding/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "checkout failed");
    return data;
}
export async function getMmStatus(accountIndex) {
    try {
        const res = await fetch(`${browserApi}/admin/mm?accountIndex=${accountIndex}`, {
            cache: "no-store",
        });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/// Apply one MM config write (operator #0 only). Returns the fresh status so
/// the page repaints from what the server actually did.
export async function postMmConfig(body) {
    const res = await fetch(`${browserApi}/admin/mm/config`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
        throw new Error(data?.error ?? "config write failed");
    return data;
}
export const pct = (price) => Math.round(Number(price) * 100);
export const usd = (v) => `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
export const cents = (price) => `${Math.round(Number(price) * 100)}¢`;
// Free, seeded per market so the same market always gets the same photo — no API key,
// no storage/upload flow needed.
export const marketThumbnail = (slug) => `https://picsum.photos/seed/${slug}/96/96`;
