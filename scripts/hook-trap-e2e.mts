// Hook Trap (2026-12-19): runs the page's six scenarios through its routes, then reads the chain itself for the outcome of
// each, so the route is not the only witness. Safe to run again and again.
//
// Needs rabbit running locally, the local Sepolia fork, and the demo deployed there with
// jayverse-token/contracts/script/hook-demo/deploy.sh:
//   npx tsx scripts/hook-trap-e2e.mts
// DEMO_BASE and ANVIL_RPC_URL point it at another port. They must match the running server's.
import { createPublicClient, encodeAbiParameters, http, keccak256, parseAbi, parseAbiItem, parseAbiParameters, parseEther, zeroAddress, type Address } from "viem";
import { anvilGuard, tokenJson } from "../lib/demo-local";
import { HOOK_SCENARIOS } from "../lib/hook-scenarios";
import { call, check, finish, runScenario } from "./demo-e2e.mts";

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
await anvilGuard(RPC, 11155111);

const d = tokenJson<{ hookDemo: Record<string, Address> }>("addresses.fork.json").hookDemo;
const c = createPublicClient({ transport: http(RPC), cacheTime: 0 }); // viem remembers the block number for 4 seconds otherwise
const coin = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const cashOf = (who: Address) => c.readContract({ address: d.cash, abi: coin, functionName: "balanceOf", args: [who] });
const memeOf = (who: Address) => c.readContract({ address: d.meme, abi: coin, functionName: "balanceOf", args: [who] });

const poolId = (fee: number, hooks: Address) =>
  keccak256(encodeAbiParameters(parseAbiParameters("address, address, uint24, int24, address"), [d.cash, d.meme, fee, 60, hooks]));
const POOL = { control: poolId(3000, zeroAddress), trap: poolId(0x800000, d.trapHook), honeypot: poolId(3000, d.honeypotHook), twin: poolId(3000, d.twinHook) };
const swapEvent = parseAbiItem("event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)");

/// What the chain holds for one scenario: the trader's coins before and after, the swaps and the trader's transactions.
async function ran(id: string) {
  const now = async () => ({ cash: await cashOf(d.trader), meme: await memeOf(d.trader), hookCash: await cashOf(d.honeypotHook), sent: await c.getTransactionCount({ address: d.trader }), block: await c.getBlockNumber() });
  const before = await now();
  await runScenario("/api/hooks", id);
  const after = await now();
  const logs = after.block > before.block ? await c.getLogs({ address: d.poolManager, event: swapEvent, fromBlock: before.block + 1n, toBlock: after.block }) : [];
  const swaps = (pool: keyof typeof POOL) => logs.filter((l) => l.args.id === POOL[pool]).map((l) => l.args);
  const statuses: string[] = [];
  for (let n = before.block + 1n; n <= after.block; n++)
    for (const tx of (await c.getBlock({ blockNumber: n, includeTransactions: true })).transactions)
      if (tx.to?.toLowerCase() === d.router.toLowerCase()) statuses.push((await c.getTransactionReceipt({ hash: tx.hash })).status);
  return { before, after, swaps, statuses };
}

const { status, json: state } = await call("/api/hooks/state");
check(status === 200 && state.pools?.length === 4, "state: the route lists four pools", status === 200 ? "" : state.error);
check((await call("/api/hooks/scenario", { id: "constructor" })).json.code === "no-scenario", "an unknown scenario is refused");

for (const s of HOOK_SCENARIOS) {
  const { before, after, swaps, statuses } = await ran(s.id);
  const say = (ok: boolean, label: string, detail: unknown = "") => check(ok, `${s.id}. chain: ${label}`, detail);
  if (s.id === "1") {
    const [x] = swaps("control");
    say(x?.fee === 3000 && x.amount1! > 0n, "one swap in the control pool, fee 3000 millionths", x?.fee);
  }
  if (s.id === "2") {
    const [x] = swaps("trap");
    say(x?.fee === 200_000, "the swap in the trap pool paid 200000 millionths", x?.fee);
  }
  if (s.id === "3") {
    say(after.sent === before.sent && !statuses.length, "no transaction from the trader");
    say(after.block >= before.block + 3n, "three more blocks", after.block - before.block);
  }
  if (s.id === "4") {
    say(statuses.length === 1 && statuses[0] === "reverted" && !swaps("trap").length, "one reverted trade and no swap", statuses);
    say(after.cash === before.cash && after.meme === before.meme, "the trader's coins did not change");
  }
  if (s.id === "5") {
    const [buy, sell] = swaps("honeypot");
    const paidOut = sell?.amount0 ?? 0n;
    say(buy?.amount1! > 0n && paidOut > 0n && after.hookCash - before.hookCash === paidOut - paidOut / 10n, "the hook kept nine tenths of the sell", after.hookCash - before.hookCash);
    say(after.cash === before.cash - parseEther("100") + paidOut / 10n, "the trader got one tenth of it back", paidOut / 10n);
  }
  if (s.id === "6") {
    const [one, two] = [keccak256((await c.getCode({ address: d.honeypotHook }))!), keccak256((await c.getCode({ address: d.twinHook }))!)];
    say(one === two && d.honeypotHook !== d.twinHook && POOL.honeypot !== POOL.twin, "two pools and two hooks share one code hash", one);
    say(swaps("honeypot").length === 2 && !swaps("twin").length, "a buy and a sell in the first pool, nothing in the second");
    const blocked = (await call("/api/hooks/state")).json.pools.filter((p: { blocked: boolean }) => p.blocked).map((p: { name: string }) => p.name);
    say(blocked.join() === "honeypot,twin", "the state shows both honeypot pools blocked", blocked);
  }
}
finish();
