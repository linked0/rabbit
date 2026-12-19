// Combo Vault 데모가 체인과 말하는 곳 (2026-12-19). 컨트랙트: jayverse-token contracts/src/combo-demo.
// 볼트는 둘을 본다. 페이지에서 손으로 만지는 볼트(OPERATOR 가 연 것)와 마지막 시나리오가 연 볼트(SCENARIO_OPERATOR 가 연 것).
// 마켓은 한 번 결과가 나오면 끝이고 열린 티켓은 뒤의 가격을 바꾼다. 그래서 시나리오는 늘 새 볼트와 새 마켓에서 시작한다.
import { encodeFunctionData, parseAbi, parseEventLogs, zeroAddress, type Address, type Hex } from "viem";
import type { ComboState, QuoteView, VaultView } from "./combo-scenarios";
import { anvilGuard, DemoError, deployed, publicOf, revertName, rpc, tokenJson, write } from "./demo-local";

const FORK = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const CHAIN_ID = 11155111;

// Anvil 이 풀어 둔 시험 계정. 키는 없다.
export const OPERATOR: Address = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
export const SCENARIO_OPERATOR: Address = "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65";
const LP: Address = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const BETTOR: Address = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
/// 새 볼트에 LP 가 처음 넣는 돈, 1,000 jUSD. 한도는 500 이 된다.
const SEED = 1_000_000_000n;

const factoryAbi = parseAbi([
  "function open() returns (address markets, address vault)",
  "function latest(address opener) view returns (address markets, address vault)",
]);
const marketsAbi = parseAbi([
  "struct Market { uint16 chance; uint8 group; uint8 outcome; }",
  "function all() view returns (Market[5])",
  "function setChance(uint256 id, uint16 chance)",
  "function resolve(uint256 id, bool yes)",
  "error OnlyOperator()",
  "error MarketResolved()",
  "error ChanceOutOfRange()",
]);
const vaultAbi = parseAbi([
  "struct Quote { uint256 fairChance; uint256 edge; uint256 payout; }",
  "struct Ticket { address bettor; uint8 status; uint256 stake; uint256 fairChance; uint256 edge; uint256 payout; uint256[] legs; }",
  "function quote(uint256[] legs, uint256 stake) view returns (Quote)",
  "function buy(uint256[] legs, uint256 stake, uint256 minPayout) returns (uint256 id)",
  "function settle(uint256 id)",
  "function deposit(uint256 amount) returns (uint256 minted)",
  "function withdraw(uint256 burned) returns (uint256 amount)",
  "function funds() view returns (uint256)",
  "function stakes() view returns (uint256)",
  "function owed() view returns (uint256)",
  "function limit() view returns (uint256)",
  "function shares(address lp) view returns (uint256)",
  "function worth(uint256 amount) view returns (uint256)",
  "function allTickets() view returns (Ticket[])",
  "event Bought(uint256 indexed id, address indexed bettor, uint256 stake, uint256 payout)",
  "event Settled(uint256 indexed id, bool won, uint256 fundsBefore, uint256 fundsAfter)",
  "error WrongLegCount()",
  "error OverLimit()",
  "error LinkedLegs()",
  "error MarketResolved()",
  "error PayoutTooLow()",
  "error NotResolved()",
  "error AlreadySettled()",
  "error ZeroAmount()",
  "error NotEnoughShares()",
  "error FundsInUse()",
]);
const jusdAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",
]);

export type Desk = { operator: Address; factory: Address; jusd: Address; markets: Address; vault: Address; since: bigint };

/// 배포를 확인하고, 이 계정이 마지막으로 연 볼트를 찾는다. 연 적이 없으면 주소가 0 이다.
export async function deskOf(operator: Address): Promise<Desk> {
  await anvilGuard(FORK, CHAIN_ID);
  const { comboDemo: a } = tokenJson<{ comboDemo?: { factory: Address; jusd: Address; deploymentBlock: string } }>("addresses.fork.json");
  await deployed(FORK, a?.factory, a?.jusd);
  const [markets, vault] = await publicOf(FORK).readContract({ address: a!.factory, abi: factoryAbi, functionName: "latest", args: [operator] });
  // 이벤트는 배포한 블록부터 찾는다. 이 번호는 노드가 말한 것이다. 컨트랙트 안의 block.number 는 상태 파일로 되살린 포크에서 노드의 번호와 어긋난다.
  return { operator, factory: a!.factory, jusd: a!.jusd, markets, vault, since: BigInt(a!.deploymentBlock) };
}

/// 새 볼트와 새 마켓 다섯 개를 열고, LP 가 1,000 jUSD 를 넣는다.
export async function open(operator: Address): Promise<Desk> {
  const { factory } = await deskOf(operator);
  await write(FORK, { from: operator, address: factory, abi: factoryAbi, functionName: "open" });
  const desk = await deskOf(operator);
  await deposit(desk, SEED);
  return desk;
}

export const jusdOf = (d: Desk, who: Address = BETTOR) => publicOf(FORK).readContract({ address: d.jusd, abi: jusdAbi, functionName: "balanceOf", args: [who] });

/// 볼트에 낼 jUSD 를 채워 둔다. 가짜 돈이라 모자라면 찍는다.
async function fund(d: Desk, who: Address, amount: bigint) {
  const jusd = { from: who, address: d.jusd, abi: jusdAbi } as const;
  const missing = amount - (await jusdOf(d, who));
  if (missing > 0n) await write(FORK, { ...jusd, functionName: "mint", args: [who, missing] });
  const allowed = await publicOf(FORK).readContract({ address: d.jusd, abi: jusdAbi, functionName: "allowance", args: [who, d.vault] });
  if (allowed < amount) await write(FORK, { ...jusd, functionName: "approve", args: [d.vault, 2n ** 256n - 1n] });
}

const ids = (legs: number[]) => legs.map(BigInt);

/// 사람이 읽는 견적. buy 가 컨트랙트 안에서 부르는 바로 그 함수다.
export async function quote(d: Desk, legs: number[], stake: bigint) {
  try {
    return await publicOf(FORK).readContract({ address: d.vault, abi: vaultAbi, functionName: "quote", args: [ids(legs), stake] });
  } catch (e) {
    const why = revertName(e);
    if (why) throw new DemoError("reverted", why);
    throw e;
  }
}

/// 산 티켓의 번호를 돌려준다.
export async function buy(d: Desk, legs: number[], stake: bigint, minPayout: bigint): Promise<number> {
  await fund(d, BETTOR, stake);
  const r = await write(FORK, { from: BETTOR, address: d.vault, abi: vaultAbi, functionName: "buy", args: [ids(legs), stake, minPayout] });
  return Number(parseEventLogs({ abi: vaultAbi, eventName: "Bought", logs: r.logs })[0].args.id);
}

/// 거절될 구매를 블록에 싣는다. write 는 미리 돌려 보고 거절되면 보내지 않으므로, 여기서는 가스를 정해 곧바로 보낸다.
/// 거절된 이유와, 블록에서 정말 되돌려졌는지를 돌려준다.
export async function refusedBuy(d: Desk, legs: number[], stake: bigint, minPayout: bigint) {
  await fund(d, BETTOR, stake);
  const before = await jusdOf(d);
  const args = [ids(legs), stake, minPayout] as const;
  const why = await publicOf(FORK).simulateContract({ account: BETTOR, address: d.vault, abi: vaultAbi, functionName: "buy", args }).then(() => null, revertName);
  const hash = await rpc<Hex>(FORK, "eth_sendTransaction", [{ from: BETTOR, to: d.vault, gas: "0x1e8480", data: encodeFunctionData({ abi: vaultAbi, functionName: "buy", args }) }]);
  const { status } = await publicOf(FORK).waitForTransactionReceipt({ hash });
  return { why, reverted: status === "reverted", nothingPaid: (await jusdOf(d)) === before };
}

export const settle = (d: Desk, id: number) => write(FORK, { from: BETTOR, address: d.vault, abi: vaultAbi, functionName: "settle", args: [BigInt(id)] });
export const setChance = (d: Desk, id: number, chance: number) => write(FORK, { from: d.operator, address: d.markets, abi: marketsAbi, functionName: "setChance", args: [BigInt(id), chance] });
export const resolve = (d: Desk, id: number, yes: boolean) => write(FORK, { from: d.operator, address: d.markets, abi: marketsAbi, functionName: "resolve", args: [BigInt(id), yes] });
export const withdraw = (d: Desk, shares: bigint) => write(FORK, { from: LP, address: d.vault, abi: vaultAbi, functionName: "withdraw", args: [shares] });
export async function deposit(d: Desk, amount: bigint) {
  await fund(d, LP, amount);
  return write(FORK, { from: LP, address: d.vault, abi: vaultAbi, functionName: "deposit", args: [amount] });
}

export const quoteView = (q: { fairChance: bigint; edge: bigint; payout: bigint }): QuoteView => ({ fairChance: String(q.fairChance), edge: String(q.edge), payout: String(q.payout) });

/// 볼트 하나의 지금 모습.
export async function look(d: Desk): Promise<VaultView> {
  const c = publicOf(FORK);
  const vault = { address: d.vault, abi: vaultAbi } as const;
  const [funds, stakes, owed, limit, lpShares, tickets, markets, bettorJusd, settled] = await Promise.all([
    c.readContract({ ...vault, functionName: "funds" }),
    c.readContract({ ...vault, functionName: "stakes" }),
    c.readContract({ ...vault, functionName: "owed" }),
    c.readContract({ ...vault, functionName: "limit" }),
    c.readContract({ ...vault, functionName: "shares", args: [LP] }),
    c.readContract({ ...vault, functionName: "allTickets" }),
    c.readContract({ address: d.markets, abi: marketsAbi, functionName: "all" }),
    jusdOf(d),
    c.getContractEvents({ ...vault, eventName: "Settled", fromBlock: d.since }),
  ]);
  const lpWorth = await c.readContract({ ...vault, functionName: "worth", args: [lpShares] });
  const fundsOf = new Map(settled.map(({ args }) => [Number(args.id), { before: String(args.fundsBefore), after: String(args.fundsAfter) }]));
  return {
    vault: d.vault,
    funds: String(funds), stakes: String(stakes), owed: String(owed), limit: String(limit),
    lpShares: String(lpShares), lpWorth: String(lpWorth), bettorJusd: String(bettorJusd),
    markets: markets.map((m) => ({ chance: m.chance, group: m.group, outcome: (["open", "yes", "no"] as const)[m.outcome] })),
    tickets: tickets.map((t, id) => ({
      id, ...quoteView(t), legs: t.legs.map(Number), stake: String(t.stake),
      status: (["open", "won", "lost"] as const)[t.status], funds: fundsOf.get(id) ?? null,
    })),
  };
}

/// 페이지의 상태. 체인이 꺼졌거나 배포가 안 됐으면 그 이유를 담는다.
export async function readState(): Promise<ComboState> {
  try {
    const [yours, scenario] = [await deskOf(OPERATOR), await deskOf(SCENARIO_OPERATOR)];
    return { yours: await look(yours), scenario: scenario.vault !== zeroAddress ? await look(scenario) : null };
  } catch (e) {
    if (e instanceof DemoError) return { problem: e.code };
    throw e;
  }
}
