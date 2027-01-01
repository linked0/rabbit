import { test } from "node:test";
import assert from "node:assert/strict";
import { createWalletClient, custom, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

// 폴리마켓 간판이 걸린 홀의 거래 창구 (jay, 2027-01-01: "진짜 거래가 가능하도록 해줘"). 앞쪽은 숫자를 정하는 셈이고, 뒤쪽은 단추 하나가 하는 일의 차례다.
// 체인도 Verex 도 부르지 않는다: 지갑은 그때그때 만든 키이고, 체인과 Verex 의 답은 이 파일이 지어낸다.
// 실행: NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/town-desk.test.mts
const { MAX_STAKE, MIN_STAKE, STAKES, deskMarkets, deskState, jyveFor, planBuy, planSell, slipped, titleOf, withSlack } = await import("../lib/town-desk.ts");
const { DeskError, LIMIT, buy, redeem, saidNo, sell } = await import("../lib/town-verex.ts");
const { DEVNET_ID } = await import("../lib/devnet-public.ts");

const raw = (slug: string, more: object = {}) => ({ slug, title: slug, description: "rule", category: "Crypto", status: "OPEN", closesAt: "2027-06-01T00:00:00Z", outcomes: [{ label: "Yes", price: "0.6", tokenId: "11" }, { label: "No", price: "0.4", tokenId: "22" }], ...more });
const NOW = Date.parse("2027-01-01T00:00:00Z");

test("the list has every market: open ones first, the soonest to close at the top, then the closed ones", () => {
  const l = deskMarkets([raw("late", { closesAt: "2028-01-01T00:00:00Z" }), raw("over", { closesAt: "2026-12-31T00:00:00Z" }), raw("done", { status: "RESOLVED" }), raw("never", { closesAt: null }), raw("soon", { closesAt: "2027-01-02T00:00:00Z" }), raw("one-sided", { outcomes: [{ label: "Yes", price: "1", tokenId: "1" }] }), raw("no-token", { outcomes: [{ label: "Yes", price: "1" }, { label: "No", price: "0" }] })], NOW);
  assert.deepEqual(l.map((m) => [m.slug, m.open]), [["soon", true], ["late", true], ["never", true], ["done", false], ["over", false]]);
  assert.deepEqual(l[0].sides, { Yes: { price: 0.6, token: "11" }, No: { price: 0.4, token: "22" } });
});
test("Verex's own markets read in Korean too, and one we have no words for stays as it is", () => {
  const ours = ["eth-above-10k-2026", "fed-rate-below-3-dec-2027", "ai-imo-gold-2027", "kr-world-cup-quarterfinals-2030", "btc-dominance-below-40-2026", "us-federal-stablecoin-law-2026", "humanoid-robot-100k-units-2026", "hottest-year-record-2026", "kpop-headliner-coachella-2027", "kr-constitutional-referendum-2027"];
  for (const m of deskMarkets(ours.map((s) => raw(s)), NOW)) { assert.match(m.title.ko, /[가-힣].*\?$/, m.slug); assert.match(m.rule.ko, /예’예요\.$/, m.slug); assert.equal(m.title.en, m.slug); assert.equal(m.topic.ko, "암호화폐"); }
  assert.equal(titleOf("brand-new", "Will it rain?").ko, "Will it rain?");
});

const asks = [{ price: 0.5, size: 40 }, { price: 0.52, size: 60 }, { price: 0.6, size: 1000 }];
test("a stake buys the most shares it can, and never costs more than the stake", () => {
  assert.deepEqual(planBuy(asks, 10), { shares: 20, price: 0.5, cost: 10, most: 10, thin: false });
  for (const stake of [MIN_STAKE, ...STAKES, 37.77, 333, MAX_STAKE]) { const p = planBuy(asks, stake)!; assert.ok(p.most <= stake + 1e-9 && p.cost <= p.most + 1e-9, `${stake}: ${JSON.stringify(p)}`); assert.ok(p.shares > 0 && Math.abs(p.shares * 100 - Math.round(p.shares * 100)) < 1e-6); }
  const two = planBuy(asks, 50)!; assert.equal(two.price, 0.52); assert.equal(two.shares, 96.15);
  assert.equal(planBuy([], 50), null); assert.equal(planBuy(asks, 0), null); assert.equal(planBuy(asks, NaN), null);
});
test("when too little is on sale, it says so", () => {
  const p = planBuy(asks.slice(0, 1), 50)!; assert.deepEqual([p.shares, p.cost, p.thin], [40, 20, true]);
  const q = planSell([{ price: 0.4, size: 10 }], 25)!; assert.deepEqual([q.shares, q.cost, q.thin], [10, 4, true]);
});
test("selling reaches down only as far as it must", () => {
  const bids = [{ price: 0.48, size: 30 }, { price: 0.45, size: 100 }];
  assert.deepEqual(planSell(bids, 20), { shares: 20, price: 0.48, cost: 9.6, most: 9.6, thin: false });
  const p = planSell(bids, 50)!; assert.equal(p.price, 0.45); assert.ok(Math.abs(p.cost - (30 * 0.48 + 20 * 0.45)) < 1e-9);
  assert.equal(planSell(bids, 0.001), null); assert.equal(planSell([], 5), null);
});
test("three cents is as far as the price may move on its own", () => { assert.equal(slipped(0.5, 0.53), false); assert.equal(slipped(0.5, 0.54), true); assert.equal(slipped(0.5, 0.46), true); });

const E6 = 10n ** 6n, E18 = 10n ** 18n, pool = { jyve: 1_000_000n * E18, jusd: 250_000n * E6 };
const gives = (jyve: bigint, p = pool) => (p.jusd * jyve * 997n) / (p.jyve * 1000n + jyve * 997n); // the pool's own sum
test("the JYVE worked out for a swap is enough, and hardly more than enough", () => {
  for (const out of [1n, 5n * E6, 49_996_800n, 1000n * E6, 100_000n * E6]) { const x = jyveFor(out, pool)!; assert.ok(gives(x) >= out, `${out}`); assert.ok(gives(x - x / 1000n) < out || out < 1000n, `${out}`); assert.ok(withSlack(x) > x); }
  assert.equal(jyveFor(0n, pool), 0n); assert.equal(jyveFor(pool.jusd, pool), null); assert.equal(jyveFor(1n, { jyve: 0n, jusd: 0n }), null);
});

const at = (n: number) => `0x${String(n).repeat(40)}` as Hex, config = { chainId: DEVNET_ID, tradingEnabled: true, exchange: at(1), ctf: at(2), jusd: at(3) };
test("the desk opens only where Verex trades on the devnet in the pool's own jUSD", () => {
  assert.equal(deskState(config, { jusd: at(3) }, DEVNET_ID), "on");
  assert.equal(deskState(null, null, DEVNET_ID), "off"); assert.equal(deskState({ ...config, chainId: 11155111 }, { jusd: at(3) }, DEVNET_ID), "elsewhere");
  assert.equal(deskState({ ...config, tradingEnabled: false }, { jusd: at(3) }, DEVNET_ID), "paused"); assert.equal(deskState({ ...config, exchange: null }, { jusd: at(3) }, DEVNET_ID), "paused");
  assert.equal(deskState(config, { jusd: at(4) }, DEVNET_ID), "off"); assert.equal(deskState(config, null, DEVNET_ID), "off");
});

/** A made-up chain and a made-up Verex: what Alice has, what she sent, and what she was told. */
function world(o: { jyve?: bigint; jusd?: bigint; open?: bigint; eth?: bigint; gift?: bigint; asks?: typeof asks; bids?: typeof asks; order?: [number, object]; jobs?: object[]; no?: string; lent?: boolean; paid?: bigint } = {}) {
  const account = privateKeyToAccount(generatePrivateKey()), has = { jyve: o.jyve ?? 0n, jusd: o.jusd ?? 0n, open: o.open ?? 0n, lent: 0n, eth: o.eth ?? E18, all: !!o.lent }, sent: { fn: string; args: readonly unknown[] }[] = [], asked: { method: string; path: string; body?: any }[] = [], steps: string[] = [];
  const wallet = createWalletClient({ account, transport: custom({ request: async () => { throw new Error("nothing is sent in this test"); } }) });
  const refuse = () => { throw Object.assign(new Error("no"), { cause: { code: 4001 } }); };
  Object.assign(wallet, { writeContract: async (c: { functionName: string; args: any[]; address: Hex }) => { if (o.no === c.functionName) refuse(); sent.push({ fn: c.functionName, args: c.args }); if (c.functionName === "approve") { if (c.address === at(3)) has.open = c.args[1]; else has.lent = c.args[1]; } if (c.functionName === "swapJyveForJusd") { has.jyve -= c.args[0]; has.jusd += gives(c.args[0]); } if (c.functionName === "setApprovalForAll") has.all = true; return `0x${"ab".repeat(32)}`; } });
  if (o.no === "sign") Object.assign(wallet, { signTypedData: refuse }), Object.assign(wallet.account, { signTypedData: refuse });
  const value: Record<string, (c: any) => unknown> = { balanceOf: (c) => (c.address === at(5) ? has.jyve : c.address === at(3) ? has.jusd : 0n), allowance: (c) => (c.address === at(3) ? has.open : has.lent), jyveReserve: () => pool.jyve, jusdReserve: () => pool.jusd, nonces: () => 0n, isApprovedForAll: () => has.all, payoutDenominator: () => o.paid ?? 0n };
  const read = { getBalance: async () => has.eth, readContract: async (c: any) => { if (!value[c.functionName]) throw new Error(`no ${c.functionName}`); return value[c.functionName](c); }, simulateContract: async (c: any) => ({ request: c }), waitForTransactionReceipt: async () => ({ status: "success" }) };
  const api = async (method: string, path: string, body?: object) => { asked.push({ method, path, body }); const jobs = o.jobs ?? [{ status: "PENDING" }, { status: "CONFIRMED", result: { txHashes: [`0x${"cd".repeat(32)}`] } }];
    if (path.includes("/book")) return { status: 200, json: { asks: o.asks ?? asks, bids: o.bids ?? [{ price: 0.48, size: 500 }] } };
    if (method === "POST" && path === "/orders") { const [status, json] = o.order ?? [200, { orderId: "o1", totalTokens: (body as any).amount, totalJusd: (body as any).amount * (body as any).price, restingSize: 0, jobId: "j1" }]; return { status, json }; }
    if (path.startsWith("/jobs/")) { const i = asked.filter((x) => x.path === path).length - 1; return { status: 200, json: jobs[Math.min(i, jobs.length - 1)] }; }
    if (path === "/markets/m") return { status: 200, json: { conditionId: `0x${"11".repeat(32)}`, yesTokenId: "11", noTokenId: "22" } };
    return { status: 200, json: {} }; };
  let gifts = 0; const desk = { config, pool: at(4), jyve: at(5), me: account.address, wallet, read, api, gift: async () => { gifts++; has.jyve += o.gift ?? 0n; has.eth = E18; return !!o.gift; }, wait: async () => {} };
  const say = (step: string, state: string) => { steps.push(`${step}:${state}`); }, m = { slug: "m", sides: { Yes: { price: 0.5, token: "11" }, No: { price: 0.5, token: "22" } } };
  return { desk: desk as never, m: m as never, say: say as never, has, sent, asked, steps, gifts: () => gifts, orders: () => asked.filter((x) => x.path === "/orders") };
}
const why = (w: string) => (e: unknown) => e instanceof DeskError && e.why === w;

test("one press from an empty wallet: gift, swap, deposit, order, settled", async () => {
  const w = world({ gift: 1000n * E18, eth: 0n }), got = await buy(w.desk, w.m, "Yes", 10, 0.5, w.say);
  assert.deepEqual(w.steps, ["gift:doing", "gift:done", "swap:doing", "swap:done", "deposit:doing", "deposit:done", "order:doing", "order:done", "settle:doing", "settle:done"]);
  assert.deepEqual(w.sent.map((s) => s.fn), ["approve", "swapJyveForJusd", "approve"]); assert.deepEqual([got.shares, got.jusd, got.cut], [20, 10, undefined]);
  const o = w.orders()[0].body; assert.deepEqual([o.side, o.outcome, o.amount, o.price, o.signedOrder.tokenId, o.signedOrder.makerAmount, o.signedOrder.takerAmount], ["BUY", "Yes", 20, 0.5, "11", "10000000", "20000000"]);
});
test("Verex may never spend more than the limit, unless one order needs more", async () => {
  assert.equal(LIMIT, 1000n * E6);
  const w = world({ jusd: 5000n * E6 }); await buy(w.desk, w.m, "Yes", 10, 0.5, w.say); assert.deepEqual(w.sent, [{ fn: "approve", args: [at(1), LIMIT] }]);
  const v = world({ jusd: 5000n * E6, open: 20n * E6 }); await buy(v.desk, v.m, "Yes", 10, 0.5, v.say); assert.deepEqual(v.sent, []); assert.deepEqual(v.steps.slice(0, 3), ["gift:skip", "swap:skip", "deposit:skip"]); assert.equal(v.gifts(), 0);
});
test("only the jUSD she lacks is swapped for, and the pool is allowed no more than that", async () => {
  const w = world({ jyve: 500n * E18, jusd: 6n * E6 }); await buy(w.desk, w.m, "Yes", 10, 0.5, w.say);
  const [lend, swap] = w.sent, pay = withSlack(jyveFor(4n * E6, pool)!); assert.deepEqual(lend.args, [at(4), pay]); assert.deepEqual(swap.args, [pay, 4n * E6]);
});
test("short of JYVE even after the gift, nothing is sent", async () => {
  const w = world({ gift: E18 }); await assert.rejects(buy(w.desk, w.m, "Yes", 50, 0.52, w.say), why("short")); assert.deepEqual([w.sent, w.orders()], [[], []]);
});
test("a price she hasn't seen, or nobody on the other side, stops it before anything is sent", async () => {
  for (const [o, shown, reason] of [[{}, 0.4, "moved"], [{ asks: [] }, 0.5, "thin"]] as const) { const w = world({ jyve: 500n * E18, ...o } as never); await assert.rejects(buy(w.desk, w.m, "Yes", 10, shown, w.say), why(reason)); assert.deepEqual([w.sent, w.orders(), w.steps], [[], [], []]); }
  const w = world({ bids: [] }); await assert.rejects(sell(w.desk, w.m, "Yes", 5, 0.48, w.say), why("thin"));
});
test("when the wallet says no, that is what she is told, and no order goes out", async () => {
  for (const no of ["approve", "swapJyveForJusd", "sign"]) { const w = world({ jyve: 500n * E18, no }); await assert.rejects(buy(w.desk, w.m, "Yes", 10, 0.5, w.say), why("refused"), no); assert.equal(w.orders().length, 0, no); }
  assert.equal(saidNo({ name: "x", cause: { name: "UserRejectedRequestError" } }), true); assert.equal(saidNo(new Error("no")), false);
});
test("what doesn't fill at once is cancelled, so nothing is bought later behind her back", async () => {
  const part = world({ jusd: 50n * E6, open: LIMIT, order: [200, { orderId: "o1", totalTokens: 5, totalJusd: 2.5, restingSize: 15, jobId: "j1" }] }), got = await buy(part.desk, part.m, "Yes", 10, 0.5, part.say);
  const gone = part.asked.find((x) => x.method === "DELETE")!; assert.equal(gone.path, "/orders/o1"); assert.match(gone.body.signature, /^0x[0-9a-f]{130}$/); assert.deepEqual([got.shares, got.jusd, got.cut], [5, 2.5, true]);
  const none = world({ jusd: 50n * E6, open: LIMIT, order: [200, { orderId: "o2", totalTokens: 0, totalJusd: 0, restingSize: 20, jobId: null }] }); await assert.rejects(buy(none.desk, none.m, "Yes", 10, 0.5, none.say), why("moved")); assert.ok(none.asked.some((x) => x.method === "DELETE"));
});
test("Verex's answers are told apart: too many orders, closed, refused, not settled, failed on the chain", async () => {
  const rich = { jusd: 50n * E6, open: LIMIT };
  for (const [o, reason] of [[{ order: [429, {}] }, "busy"], [{ order: [400, { error: "market closed for trading" }] }, "closed"], [{ order: [503, { error: "trading is disabled" }] }, "closed"], [{ order: [400, { error: "bad" }] }, "failed"], [{ jobs: [{ status: "PENDING" }] }, "unsettled"], [{ jobs: [{ status: "FAILED" }] }, "failed"]] as const) { const w = world({ ...rich, ...o } as never); await assert.rejects(buy(w.desk, w.m, "Yes", 10, 0.5, w.say), why(reason), reason); }
});
test("selling lets Verex move the shares once, then asks for the price she was shown", async () => {
  const w = world(); const got = await sell(w.desk, w.m, "No", 20, 0.48, w.say), o = w.orders()[0].body;
  assert.deepEqual(w.sent, [{ fn: "setApprovalForAll", args: [at(1), true] }]); assert.deepEqual([o.side, o.outcome, o.amount, o.price, o.signedOrder.tokenId], ["SELL", "No", 20, 0.48, "22"]); assert.equal(got.shares, 20);
  const again = world({ lent: true }); await sell(again.desk, again.m, "No", 20, 0.48, again.say); assert.deepEqual(again.sent, []);
});
test("nothing is collected before the result is on the chain, or with no shares", async () => {
  const early = world(); await assert.rejects(redeem(early.desk, "m", early.say), why("closed")); const empty = world({ paid: 1n }); await assert.rejects(redeem(empty.desk, "m", empty.say), why("nothing")); assert.deepEqual([early.steps, empty.steps], [[], []]);
});
