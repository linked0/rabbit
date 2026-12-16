// Tests for lib/trader-rule.ts and the order lib/trader-order.ts signs (Trading Agent B5, 2026-12-16).
//   npx tsx --test scripts/trader-rule.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUnits } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { recoverOrderSigner } from "@verex/sdk";
import { approvalOver, budgetE6, buyTerms, waitingE6 } from "../lib/trader-rule.ts";

const NOW = 1_800_000_000;
const limit = (remaining: string, expiry: number) => ({ remaining: parseUnits(remaining, 6), expiry: BigInt(expiry) });

test("a live approval isn't over, and its last second still counts", () => {
  assert.equal(approvalOver(limit("5", NOW + 60), NOW + 60, NOW), null);
  assert.equal(approvalOver(limit("5", NOW), NOW, NOW), null);
});

test("revoked, replaced, expired and spent each say so", () => {
  const over = (l: ReturnType<typeof limit>, recorded: number) => approvalOver(l, recorded, NOW);
  assert.match(over(limit("0", 0), NOW + 60)!.reason, /revoked/);
  assert.match(over(limit("5", NOW + 90), NOW + 60)!.reason, /replaced/);
  assert.match(over(limit("5", NOW - 1), NOW - 1)!.reason, /expired/);
  assert.equal(over(limit("5", NOW - 1), NOW - 1)!.verdict, "SKIP_EXPIRED");
  assert.equal(over(limit("0", NOW + 60), NOW + 60)!.verdict, "SKIP_EXHAUSTED");
});

test("a waiting order holds only its unfilled part, rounded up", () => {
  assert.equal(waitingE6({ price: "0.5", size: "10", sizeFilled: "4" }), 3_000_000n);
  assert.equal(waitingE6({ price: "0.33", size: "0.000001", sizeFilled: "0" }), 1n);
  assert.equal(waitingE6({ price: "0.5", size: "10", sizeFilled: "10" }), 0n);
});

test("the budget is what is left of the cap minus the waiting orders, and never below 0", () => {
  const o = { price: "0.5", size: "10", sizeFilled: "0" };
  assert.equal(budgetE6(parseUnits("12", 6), [o, o]), 2_000_000n);
  assert.equal(budgetE6(parseUnits("8", 6), [o, o]), 0n);
  assert.equal(budgetE6(parseUnits("8", 6), []), 8_000_000n);
});

test("at every price, a buy never costs more than the rule's size", () => {
  for (const size of [0.01, 1, 2.5, 5, 9.999999])
    for (let cents = 1; cents <= 99; cents++) {
      const { tokensE6, jusdE6 } = buyTerms(size, cents / 100);
      const max = parseUnits(size.toFixed(6), 6);
      assert.ok(tokensE6 > 0n && jusdE6 <= max && max - jusdE6 <= 1n, `${size} at ${cents}: ${jusdE6}`);
    }
});

test("the signed order names the owner as maker and the agent as signer: type 4, a buy", async () => {
  process.env.AGENT_PRIVATE_KEY = generatePrivateKey();
  const agent = privateKeyToAccount(process.env.AGENT_PRIVATE_KEY as `0x${string}`).address;
  const owner = privateKeyToAccount(generatePrivateKey()).address;
  const exchange = privateKeyToAccount(generatePrivateKey()).address;
  const { orderBody, signAgentBuy } = await import("../lib/trader-order.ts");
  const body = JSON.parse(orderBody(await signAgentBuy({ owner, tokenId: "7", ...buyTerms(5, 0.49), nonce: 3n, chainId: 11155111, exchange }), { slug: "m", outcome: "Yes", price: 0.49 }));
  const o = body.signedOrder;
  assert.deepEqual([body.side, body.type, body.price, body.accountIndex], ["BUY", "limit", 0.49, undefined]);
  assert.deepEqual([o.maker, o.signer, o.signatureType, o.side, o.nonce], [owner, agent, 4, 0, "3"]);
  assert.equal(parseUnits(body.amount.toFixed(6), 6).toString(), o.takerAmount);
  const back = { ...o, ...Object.fromEntries(["salt", "tokenId", "makerAmount", "takerAmount", "expiration", "nonce", "feeRateBps"].map((k) => [k, BigInt(o[k])])) };
  assert.equal(await recoverOrderSigner(back, { chainId: 11155111, verifyingContract: exchange }), agent);
});
