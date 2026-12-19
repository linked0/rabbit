// The bridge demo's routes do nothing on the deployed site (2026-12-19, alice plan-rabbit-ccip-uniswap-bridge-demo.md BS3).
//   npx tsx --test scripts/bridge-routes.test.mts
// No chain is needed: the chains' addresses point at a port where nothing listens, so a route that got past the guard
// would answer 503, not 403.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.ANVIL_RPC_URL = "http://127.0.0.1:1";
process.env.BRIDGE_CHAIN_A_RPC = "http://127.0.0.1:1";

const state = await import("../app/api/bridge/state/route.ts");
const scenario = await import("../app/api/bridge/scenario/route.ts");
const send = await import("../app/api/bridge/send/route.ts");
const relay = await import("../app/api/bridge/relay/route.ts");

const post = (type = "application/json") => new Request("http://localhost/api/bridge/x", { method: "POST", headers: { "content-type": type }, body: JSON.stringify({ id: "1", jusd: "1", minWeth: "0" }) });
const all = () => [state.GET(new Request("http://localhost/api/bridge/state")), scenario.POST(post()), send.POST(post()), relay.POST(post())];

beforeEach(() => {
  delete process.env.K_SERVICE;
  process.env.APP_MODE = "local";
});

test("with the cloud flag set, every route answers 403 local only", async () => {
  process.env.APP_MODE = "cloud";
  for (const r of await Promise.all(all())) {
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error, "local only");
  }
});

test("on Cloud Run they refuse even when APP_MODE says local", async () => {
  process.env.K_SERVICE = "rabbit";
  for (const r of await Promise.all(all())) assert.equal(r.status, 403);
});

test("locally, with both chains down, the state says so and nothing else runs", async () => {
  const [s, ...writes] = await Promise.all(all());
  assert.equal(s.status, 200);
  const j = await s.json();
  assert.deepEqual([j.chains.a.up, j.chains.b.up, j.demo], [false, false, undefined]);
  for (const r of writes) {
    assert.equal(r.status, 503);
    assert.equal((await r.json()).code, "chain-down");
  }
});

test("a form on another site can't press the buttons", async () => {
  for (const r of await Promise.all([scenario, send, relay].map((x) => x.POST(post("text/plain"))))) assert.equal(r.status, 415);
});
