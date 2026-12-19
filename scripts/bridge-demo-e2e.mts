// Bridge & Swap (2026-12-19, alice plan-rabbit-ccip-uniswap-bridge-demo.md BS2 and BS4): runs scenarios 1 to 6 through the
// page's routes, then reads both chains itself, so the routes are not the only witness.
//
// Needs rabbit running, chain A and the fork running, and the contracts deployed:
//   anvil --port 8546 --chain-id 31338
//   bash contracts/script/bridge-demo/deploy.sh      (in jayverse-token)
//   npx tsx scripts/bridge-demo-e2e.mts              (DEMO_BASE for a rabbit that isn't on :3100)
// It talks only to Anvil nodes on this computer (the guard below), and can be run again and again.
import { createPublicClient, erc20Abi, http, type Address } from "viem";
import { anvilGuard, tokenJson } from "../lib/demo-local";
import { call, check, finish, runScenario } from "./demo-e2e.mts";

const API = "/api/bridge";
const A = process.env.BRIDGE_CHAIN_A_RPC ?? "http://127.0.0.1:8546";
const B = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
await anvilGuard(A, 31338);
await anvilGuard(B, 11155111);
const a = tokenJson<{ bridgeDemo: Record<"jusd" | "router" | "user", Address> }>("addresses.chain-a.json").bridgeDemo;
const b = tokenJson<{ bridgeDemo: Record<"jusd" | "weth", Address> }>("addresses.fork.json").bridgeDemo;

// What this script sees on the two chains, with nothing taken from lib/bridge-*.
const held = (url: string, token: Address, who: Address) => createPublicClient({ transport: http(url) }).readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] });
const look = async () => ({
  locked: await held(A, a.jusd, a.router),
  minted: await createPublicClient({ transport: http(B) }).readContract({ address: b.jusd, abi: erc20Abi, functionName: "totalSupply" }),
  jusd: await held(B, b.jusd, a.user),
  weth: await held(B, b.weth, a.user),
});
type Seen = Awaited<ReturnType<typeof look>>;

// What each scenario must leave behind: jUSD locked on A, jUSD minted on B, the user's jUSD on B, and whether WETH came.
const MUST: Record<string, [locked: number, minted: number, jusd: number, weth: boolean]> = {
  "1": [100, 100, 0, true],
  "2": [100, 100, 0, true],
  "3": [100, 100, 0, true], // delivered twice, minted once
  "4": [100, 0, 0, false],
  "5": [100, 100, 100, false],
  "6": [0, 100, 0, true], // minted with nothing locked
};
const compare = (id: string, was: Seen, now: Seen) => {
  const [locked, minted, jusd, weth] = MUST[id];
  const diff = (k: keyof Seen) => now[k] - was[k];
  check(diff("locked") === BigInt(locked * 1e6), `${id}. the chain: ${locked} jUSD locked on A`, diff("locked"));
  check(diff("minted") === BigInt(minted * 1e6), `${id}. the chain: ${minted} jUSD minted on B`, diff("minted"));
  check(diff("jusd") === BigInt(jusd * 1e6), `${id}. the chain: ${jusd} jUSD paid to the user on B`, diff("jusd"));
  check(weth ? diff("weth") > 0n : diff("weth") === 0n, `${id}. the chain: ${weth ? "WETH" : "no WETH"} paid to the user`, diff("weth"));
};

const { status, json: state } = await call(`${API}/state`);
check(status === 200 && state.chains?.a.up && state.chains?.b.up && !!state.demo, "the state route sees both chains and the contracts", JSON.stringify(state.chains));
if (!state.demo) finish();

for (const id of Object.keys(MUST)) {
  const was = await look();
  await runScenario(API, id);
  compare(id, was, await look());
}

// The page's list is read from events on both chains: a message that was never sent on A is in it, and marked so.
{
  await runScenario(API, "6");
  const top = (await call(`${API}/state`)).json.demo.messages[0];
  check(top?.forged === true && top.at === null, "the forged message is at the top of the list, marked as never sent", top?.state);
}

// Auto relay is a timer that calls the relay route. Scenario 2 needs its message to wait, so run the two together.
{
  let running = true;
  const timer = (async () => {
    while (running) await call(`${API}/relay`, {});
  })();
  const was = await look();
  await runScenario(API, "2");
  compare("2", was, await look());
  running = false;
  await timer;
}

// The manual panel: send, then two relays at once. One of them carries the message, and it is delivered once.
{
  const was = await look();
  const sent = await call<{ id: string }>(`${API}/send`, { jusd: "25", minWeth: "0.001" });
  check(sent.status === 200, "send: the route answers with a message id", sent.json.id?.slice(0, 10));
  const find = async () => (await call(`${API}/state`)).json.demo.messages.find((m: { id: string }) => m.id === sent.json.id);
  check((await find())?.state === "waiting", "send: the message waits");
  const both = await Promise.all([call<{ carried: string[] }>(`${API}/relay`, {}), call<{ carried: string[] }>(`${API}/relay`, {})]);
  check(both.flatMap((r) => r.json.carried).filter((id) => id === sent.json.id).length === 1, "two relays at once carry it once");
  check((await find())?.state === "swapped", "the message was delivered and swapped");
  const now = await look();
  check(now.minted - was.minted === 25_000_000n && now.weth > was.weth, "the chain: 25 jUSD minted on B, and WETH paid", now.weth - was.weth);
}

// What the routes turn down.
for (const [path, body, want] of [
  ["send", { jusd: "0", minWeth: "0" }, "amount"],
  ["send", { jusd: "1000.1", minWeth: "0" }, "amount"],
  ["send", { jusd: "1", minWeth: "lots" }, "minimum"],
  ["scenario", { id: "7" }, "no-scenario"],
] as const) {
  const r = await call(`${API}/${path}`, body);
  check(r.status === 400 && r.json.code === want, `${path} ${JSON.stringify(body)} is turned down`, r.json.code);
}
finish();
