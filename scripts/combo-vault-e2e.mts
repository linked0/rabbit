// Combo Vault 데모의 여섯 시나리오를 페이지의 라우트로 돌리고, 그때마다 체인을 직접 읽어 한 번 더 확인한다 (2026-12-19).
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md D부. rabbit 이 떠 있고 배포가 끝나 있어야 한다
// (jayverse-token/contracts 에서 script/combo-demo/deploy.sh).
//   npx tsx scripts/combo-vault-e2e.mts
// 이 스크립트는 트랜잭션을 보내지 않는다. 시나리오는 저마다 새 볼트를 열므로 몇 번이고 다시 돌릴 수 있다.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, http, parseAbi, type Address } from "viem";
import { call, check, finish, runScenario } from "./demo-e2e.mts";

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(RPC).hostname)) throw new Error("guard: the chain must be on this computer");
const dir = process.env.JAYVERSE_TOKEN_DIR ?? path.join(process.cwd(), "..", "jayverse-token");
const { factory, jusd } = (JSON.parse(readFileSync(path.join(dir, "addresses.fork.json"), "utf8")) as { comboDemo: { factory: Address; jusd: Address } }).comboDemo;

const YOURS: Address = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // 페이지의 볼트를 연 계정
const SCENARIO: Address = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"; // 시나리오의 볼트를 여는 계정
const BETTOR: Address = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const ONE = 10n ** 18n;
const jUSD = (n: number) => BigInt(n) * 1_000_000n;

const abi = parseAbi([
  "struct Market { uint16 chance; uint8 group; uint8 outcome; }",
  "struct Quote { uint256 fairChance; uint256 edge; uint256 payout; }",
  "struct Ticket { address bettor; uint8 status; uint256 stake; uint256 fairChance; uint256 edge; uint256 payout; uint256[] legs; }",
  "function latest(address) view returns (address markets, address vault)",
  "function all() view returns (Market[5])",
  "function allTickets() view returns (Ticket[])",
  "function quote(uint256[], uint256) view returns (Quote)",
  "function funds() view returns (uint256)",
  "function owed() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "event Settled(uint256 indexed id, bool won, uint256 fundsBefore, uint256 fundsAfter)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "error LinkedLegs()",
  "error OverLimit()",
]);
const chain = createPublicClient({ transport: http(RPC), cacheTime: 0 }); // 블록 번호를 몇 초씩 기억하면 방금 거절된 구매를 놓친다
if ((await chain.getChainId()) !== 11155111) throw new Error("guard: not the Sepolia fork");

/// 한 계정이 마지막으로 연 볼트의 지금 모습.
async function look(opener: Address, since = 0n) {
  const [markets, vault] = await chain.readContract({ address: factory, abi, functionName: "latest", args: [opener] });
  const at = { address: vault, abi } as const;
  const [funds, owed, tickets, odds, held] = await Promise.all([
    chain.readContract({ ...at, functionName: "funds" }),
    chain.readContract({ ...at, functionName: "owed" }),
    chain.readContract({ ...at, functionName: "allTickets" }),
    chain.readContract({ address: markets, abi, functionName: "all" }),
    chain.readContract({ address: jusd, abi, functionName: "balanceOf", args: [vault] }),
  ]);
  /// 이 볼트로 보냈다가 블록 안에서 되돌려진 구매의 수.
  const reverted = async () => {
    let n = 0;
    const head = await chain.getBlockNumber();
    if (since === 0n || head - since > 300n) throw new Error(`guard: ${head - since} blocks is too many to walk`); // 포크 이전 블록은 바깥 RPC 에서 읽어 온다
    for (let b = since; b <= head; b++)
      for (const tx of (await chain.getBlock({ blockNumber: b, includeTransactions: true })).transactions)
        if (tx.to?.toLowerCase() === vault.toLowerCase() && (await chain.getTransactionReceipt({ hash: tx.hash })).status === "reverted") n++;
    return n;
  };
  const refuses = (legs: bigint[], stake: bigint) => chain.readContract({ ...at, functionName: "quote", args: [legs, stake] }).then(() => "", (e) => String(e.message));
  return { vault, since, funds, owed, tickets, odds, held, reverted, refuses };
}
const same = (a: unknown, b: unknown) => { const s = (x: unknown) => JSON.stringify(x, (_, v) => (typeof v === "bigint" ? String(v) : v)); return s(a) === s(b); };

const yours = await look(YOURS);
const run = async (id: string) => {
  const since = (await chain.getBlockNumber()) + 1n;
  return (await runScenario("/api/combo", id)) ? look(SCENARIO, since) : null;
};

const s1 = await run("1");
if (s1) {
  const [t] = s1.tickets;
  check(s1.tickets.length === 1 && t.fairChance === (12n * ONE) / 100n && t.payout === 80_971398n && s1.owed === t.payout, "1. chain: 10 jUSD at a 12% chance is worth 80.971398 jUSD, as in the contract's worked example", t.payout);
  check(t.payout * t.fairChance < t.stake * ONE, "1. chain: the payout is below stake ÷ fair chance");
}
const s2 = await run("2");
if (s2) {
  const edges = s2.tickets.map((t) => Number(t.edge) / 1e16);
  check(edges.length > 5 && edges.every((e, i) => i === 0 || e > edges[i - 1]) && edges.at(-1)! > 18 && edges.at(-1)! <= 19, "2. chain: every edge is higher than the one before, and the last is near 19%", edges.map((e) => e.toFixed(1)).join(" "));
}
const s3 = await run("3");
if (s3) {
  check(s3.tickets.length === 1 && s3.owed * 2n <= s3.funds && s3.funds === jUSD(1000), "3. chain: only the ticket that fits was sold, and the vault owes no more than half", `${s3.owed} of ${s3.funds / 2n}`);
  check((await s3.reverted()) === 1, "3. chain: one purchase was refused in a block");
  check((await s3.refuses([0n, 2n, 3n], jUSD(10))).includes("OverLimit"), "3. chain: the vault is full now, and says so");
}
const s4 = await run("4");
if (s4) {
  check(s4.tickets.length === 0 && (await s4.reverted()) === 1 && (await s4.refuses([0n, 1n], jUSD(10))).includes("LinkedLegs"), "4. chain: no ticket was sold, and the same two legs are still refused");
}
const s5 = await run("5");
if (s5) {
  check(s5.odds[0].chance === 5500 && (await s5.reverted()) === 1, "5. chain: rain is at 55%, and one purchase was refused in a block");
  check(s5.tickets.length === 1 && s5.tickets[0].payout < 80_971398n, "5. chain: the only ticket was sold at the new, lower payout", s5.tickets[0]?.payout);
}
const s6 = await run("6");
if (s6) {
  const [won, lost] = s6.tickets;
  check(won.status === 1 && lost.status === 2 && s6.owed === 0n, "6. chain: one ticket won, one lost, and nothing is owed");
  check(s6.funds === jUSD(1000) + won.stake - won.payout + lost.stake && s6.held === s6.funds, "6. chain: the vault holds what it had, plus both stakes, less one payout", s6.funds);
  const logs = { abi, fromBlock: s6.since } as const;
  const paid = await chain.getContractEvents({ ...logs, address: jusd, eventName: "Transfer", args: { from: s6.vault, to: BETTOR } });
  check(paid.length === 1 && paid[0].args.value === won.payout, "6. chain: the vault paid the bettor once, the winning payout", won.payout);
  const settled = await chain.getContractEvents({ ...logs, address: s6.vault, eventName: "Settled" });
  check(settled.length === 2 && settled[0].args.fundsAfter === settled[1].args.fundsBefore && settled[1].args.fundsAfter === s6.funds, "6. chain: the two settlements account for the change in the funds");
}

const state = (await call("/api/combo/state")).json;
check(Boolean(s6) && same(state.scenario?.funds, s6?.funds) && same(state.scenario?.tickets?.map((t: { payout: string }) => t.payout), s6?.tickets.map((t) => t.payout)), "state: the page reads the same vault as this script");
const after = await look(YOURS);
check(same([yours.vault, yours.funds, yours.owed, yours.tickets, yours.odds], [after.vault, after.funds, after.owed, after.tickets, after.odds]), "the page's own vault was not touched by the scenarios");
check((await call("/api/combo/scenario", { id: "7" })).status === 400, "an unknown scenario is refused");
finish();
