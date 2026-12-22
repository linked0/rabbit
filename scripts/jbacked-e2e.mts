// JBacked 데모의 여덟 시나리오를 페이지의 라우트로 돌리고, 그때마다 체인을 직접 읽어 한 번 더 확인한다 (2026-12-22).
// 스펙: alice docs/tasks/plan-rabbit-jbacked.md 4절. rabbit 이 떠 있고 배포가 끝나 있어야 한다
// (jayverse-token/contracts 에서 script/backed-demo/deploy.sh).
//   DEMO_BASE=http://localhost:3100 npx tsx scripts/jbacked-e2e.mts
// 이 스크립트는 트랜잭션을 보내지 않는다. 시나리오는 저마다 새 창구를 열므로 몇 번이고 다시 돌릴 수 있다.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, http, parseAbi, type Address } from "viem";
import { check, finish, runScenario } from "./demo-e2e.mts";

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(RPC).hostname)) throw new Error("guard: the chain must be on this computer");
const dir = process.env.JAYVERSE_TOKEN_DIR ?? path.join(process.cwd(), "..", "jayverse-token");
const { factory, issuer, securityAgent, client, outsider } = (JSON.parse(readFileSync(path.join(dir, "addresses.fork.json"), "utf8")) as {
  backedDemo: { factory: Address; issuer: Address; securityAgent: Address; client: Address; outsider: Address };
}).backedDemo;
const PAGE = issuer; // 페이지의 창구를 연 계정
const SCENARIO = securityAgent; // 시나리오의 창구를 여는 계정 (페이지 창구의 담보 관리인과 같은 시험 계정)

const abi = parseAbi([
  "function latest(address) view returns (address feed, address token, address desk)",
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function totalSupply() view returns (uint256)",
  "function multiplier() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function defaulted() view returns (bool)",
  "function claimable(address) view returns (uint256)",
]);
const chain = createPublicClient({ transport: http(RPC), cacheTime: 0 });
if ((await chain.getChainId()) !== 11155111) throw new Error("guard: not the Sepolia fork");

const T = (n: number) => BigInt(Math.round(n * 1000)) * 10n ** 15n;
const jUSD = (n: number) => BigInt(n) * 1_000_000n;

/// 한 계정이 마지막으로 연 창구를 체인에서 직접 읽는다.
async function look(opener: Address) {
  const [feed, token, desk] = await chain.readContract({ address: factory, abi, functionName: "latest", args: [opener] });
  const r = (address: Address, functionName: "totalSupply" | "multiplier" | "defaulted") => chain.readContract({ address, abi, functionName } as never) as Promise<bigint | boolean>;
  const [round, supply, multiplier, defaulted, mine, theirs, theirClaim] = await Promise.all([
    chain.readContract({ address: feed, abi, functionName: "latestRoundData" }),
    r(token, "totalSupply"), r(token, "multiplier"), r(desk, "defaulted"),
    chain.readContract({ address: token, abi, functionName: "balanceOf", args: [client] }),
    chain.readContract({ address: token, abi, functionName: "balanceOf", args: [outsider] }),
    chain.readContract({ address: desk, abi, functionName: "claimable", args: [outsider] }),
  ]);
  return { desk, shares: round[1], supply: supply as bigint, multiplier: multiplier as bigint, defaulted: defaulted as boolean, mine, theirs, theirClaim };
}

/// 시나리오가 끝난 창구에서 직접 본 값이 계획의 숫자와 맞는지.
const expected: Record<string, (v: Awaited<ReturnType<typeof look>>) => [boolean, string]> = {
  1: (v) => [v.mine === T(10) && v.supply === T(10) && v.shares === T(10), "client 10, supply 10, shares 10"],
  2: (v) => [v.supply === T(10), "supply still 10"],
  3: (v) => [v.mine === T(8) && v.theirs === T(2), "client 8, other wallet 2"],
  4: (v) => [v.supply === T(6) && v.shares === T(6), "supply 6, shares 6"],
  5: (v) => [v.mine === T(12) && v.theirs === T(3) && v.shares === T(15), "client 12, other wallet 3, shares 15"],
  6: (v) => [v.multiplier === T(1.01) && v.mine === T(10.1), "multiplier 1.01, client 10.1"],
  7: (v) => [v.multiplier === T(2) && v.mine === T(20) && v.shares === T(20), "multiplier 2, client 20, shares 20"],
  8: (v) => [v.defaulted && v.mine === 0n && v.theirClaim === jUSD(285), "stopped, client claimed, other wallet may claim 285"],
};

const page = await look(PAGE);
for (const id of Object.keys(expected)) {
  const before = (await look(SCENARIO)).desk;
  if (!(await runScenario("/api/jbacked", id))) continue;
  const v = await look(SCENARIO);
  check(v.desk !== before, `${id}. the scenario ran on a new desk`, v.desk);
  const [ok, what] = expected[id](v);
  check(ok, `${id}. read from the chain: ${what}`);
}
const after = await look(PAGE);
check(after.desk === page.desk && after.supply === page.supply && after.mine === page.mine, "the page's own desk is untouched", page.desk);
finish();
