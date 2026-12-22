// JBacked 데모가 체인과 말하는 곳 (2026-12-22). 컨트랙트: jayverse-token contracts/src/backed-demo. 스펙: alice docs/tasks/plan-rabbit-jbacked.md JB3.
// 창구는 둘을 본다. 페이지에서 손으로 만지는 창구(PAGE_ISSUER 가 연 것)와 마지막 시나리오가 연 창구(SCENARIO_ISSUER 가 연 것).
// 증권사는 lib/jbacked-broker.ts 의 계산이고, 수탁 기관은 산 주식 수를 피드에 알리는 시험 계정이다. 규칙은 여기서 보지 않고 컨트랙트가 거절하게 둔다.
import { BaseError, ContractFunctionRevertedError, encodeFunctionData, parseAbi, parseEventLogs, zeroAddress, type Abi, type Address, type Hex } from "viem";
import { BrokerClosed, brokerQuote, mustBeOpen, proceedsFor, sharesFor } from "./jbacked-broker";
import type { DeskView, HolderView, JBackedState } from "./jbacked-scenarios";
import { anvilGuard, DemoError, deployed, publicOf, revertName, rpc, tokenJson, write } from "./demo-local";

const FORK = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const CHAIN_ID = 11155111;

// Anvil 이 풀어 둔 시험 계정. 키는 없다. 페이지의 창구는 배포 스크립트(DeployBackedDemo.s.sol)가 같은 역할로 열어 둔다.
export const PAGE_ISSUER: Address = "0x976EA74026E726554dB657fA54763abd0C3a0aa9";
/// 시나리오의 창구는 다른 계정이 연다. 그래야 시나리오가 페이지의 창구를 덮어쓰지 않는다. 담보 관리인은 둘이 서로 맡는다.
export const SCENARIO_ISSUER: Address = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const CUSTODIAN: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";
export const CLIENT: Address = "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955";
/// 창구에 승인되지 않은 지갑. 다른 데모가 돈을 받는 주소이기도 해서, 이 계정의 jUSD 는 움직이지 않는다.
export const OUTSIDER: Address = "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f";
/// 주문을 낸 뒤 고객이 혼자 되돌릴 수 있기까지(초).
const CANCEL_AFTER = 60n;
const ONE = 10n ** 18n;

const factoryAbi = parseAbi([
  "function open(address custodian, address securityAgent, uint256 cancelAfter) returns (address feed, address token, address desk)",
  "function latest(address opener) view returns (address feed, address token, address desk)",
]);
const feedAbi = parseAbi([
  "function report(uint256 shares)",
  "function reportAt(uint256 shares, uint256 reportedAt)",
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "error NotTheCustodian()",
  "error FromTheFuture()",
]);
// 토큰의 에러는 창구를 거쳐 올라오기도 하므로 창구의 ABI 에도 넣는다.
const tokenErrors = [
  "error NotCovered(uint256 supplyAfter, uint256 shares)",
  "error StaleReport(uint256 updatedAt)",
  "error NotEnoughUnits(address account, uint256 units, uint256 needed)",
  "error AddressFrozen(address account)",
  "error EnforcedPause()",
  "error ZeroUnits()",
  "error ZeroMultiplier()",
  "error NotTheDesk()",
  "error NotTheIssuer()",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error ERC20InvalidReceiver(address receiver)",
] as const;
const tokenAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function units(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function multiplier() view returns (uint256)",
  "function nextMultiplier() view returns (uint256)",
  "function nextActiveAt() view returns (uint256)",
  "function covered() view returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
  "function transfer(address to, uint256 value) returns (bool)",
  "function scheduleMultiplier(uint256 newMultiplier, uint256 activeAt)",
  ...tokenErrors,
]);
const deskAbi = parseAbi([
  "struct Request { address client; uint8 kind; uint8 status; uint64 openedAt; uint64 closedAt; uint256 jusd; uint256 tokens; uint256 units; }",
  "function allRequests() view returns (Request[])",
  "function request(uint256 id) view returns (Request)",
  "function requestIssue(uint256 amount) returns (uint256 id)",
  "function requestRedeem(uint256 tokens) returns (uint256 id)",
  "function fill(uint256 id, uint256 shares)",
  "function pay(uint256 id, uint256 amount)",
  "function cancel(uint256 id)",
  "function issueTo(address to, uint256 tokens)",
  "function setWallet(address wallet, bool approved)",
  "function wallets(address) view returns (bool)",
  "function declareDefault(uint256 amount)",
  "function claim() returns (uint256 paid)",
  "function claimable(address holder) view returns (uint256)",
  "function defaulted() view returns (bool)",
  "function proceeds() view returns (uint256)",
  "function securityAgent() view returns (address)",
  "function cancelAfter() view returns (uint256)",
  "event IssueRequested(uint256 indexed id, address indexed client, uint256 jusd)",
  "event RedeemRequested(uint256 indexed id, address indexed client, uint256 tokens)",
  "error DeskStopped()",
  "error NoSuchRequest(uint256 id)",
  "error NotDefaulted()",
  "error NotOpen(uint256 id)",
  "error NotTheSecurityAgent()",
  "error NotYourRequest(uint256 id)",
  "error NothingToClaim()",
  "error TooEarly(uint256 cancelableAt)",
  "error WalletNotApproved(address wallet)",
  "error WrongKind(uint256 id)",
  "error ZeroAmount()",
  ...tokenErrors,
]);
const jusdAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",
]);

export type Desk = { issuer: Address; agent: Address; factory: Address; jusd: Address; feed: Address; token: Address; desk: Address };
/// 증권사가 일하는 시각과 그때 JAYX 의 가격(달러). 시나리오는 정한 평일과 예시 가격을, 손으로 하는 거래는 지금을 쓴다.
export type Market = { at: Date; price: number };
export const live = (): Market => ({ at: new Date(), price: brokerQuote().price });

/// 배포를 확인하고, 이 계정이 마지막으로 연 창구를 찾는다. 연 적이 없으면 주소가 0 이다.
export async function deskOf(issuer: Address): Promise<Desk> {
  await anvilGuard(FORK, CHAIN_ID);
  const { backedDemo: a } = tokenJson<{ backedDemo?: { factory: Address; jusd: Address } }>("addresses.fork.json");
  await deployed(FORK, a?.factory, a?.jusd);
  const c = publicOf(FORK);
  const [feed, token, desk] = await c.readContract({ address: a!.factory, abi: factoryAbi, functionName: "latest", args: [issuer] });
  const agent = desk === zeroAddress ? zeroAddress : await c.readContract({ address: desk, abi: deskAbi, functionName: "securityAgent" });
  return { issuer, agent, factory: a!.factory, jusd: a!.jusd, feed, token, desk };
}

/// 새 피드, 새 토큰, 새 창구를 열고 고객의 지갑을 승인한다.
export async function open(issuer: Address): Promise<Desk> {
  const { factory } = await deskOf(issuer);
  const agent = issuer === PAGE_ISSUER ? SCENARIO_ISSUER : PAGE_ISSUER;
  await write(FORK, { from: issuer, address: factory, abi: factoryAbi, functionName: "open", args: [CUSTODIAN, agent, CANCEL_AFTER] });
  const d = await deskOf(issuer);
  await write(FORK, { from: issuer, address: d.desk, abi: deskAbi, functionName: "setWallet", args: [CLIENT, true] });
  return d;
}

export const jusdOf = (d: Desk, who: Address) => publicOf(FORK).readContract({ address: d.jusd, abi: jusdAbi, functionName: "balanceOf", args: [who] });
export const tokensOf = (d: Desk, who: Address) => publicOf(FORK).readContract({ address: d.token, abi: tokenAbi, functionName: "balanceOf", args: [who] });
export const claimableOf = (d: Desk, who: Address) => publicOf(FORK).readContract({ address: d.desk, abi: deskAbi, functionName: "claimable", args: [who] });
/// 수탁 기관이 마지막으로 알린 주식 수와 그 시각.
export async function sharesOf(d: Desk) {
  const [, answer, , updatedAt] = await publicOf(FORK).readContract({ address: d.feed, abi: feedAbi, functionName: "latestRoundData" });
  return { shares: answer > 0n ? answer : 0n, at: updatedAt };
}
/// 마지막 블록의 시각(초). 포크는 트랜잭션이 올 때만 블록을 만든다.
export const chainTime = async () => (await publicOf(FORK).getBlock()).timestamp;

/// 낼 jUSD 를 채워 둔다. 가짜 돈이라 모자라면 찍는다.
async function fund(d: Desk, who: Address, amount: bigint) {
  const jusd = { from: who, address: d.jusd, abi: jusdAbi } as const;
  const missing = amount - (await jusdOf(d, who));
  if (missing > 0n) await write(FORK, { ...jusd, functionName: "mint", args: [who, missing] });
  const allowed = await publicOf(FORK).readContract({ address: d.jusd, abi: jusdAbi, functionName: "allowance", args: [who, d.desk] });
  if (allowed < amount) await write(FORK, { ...jusd, functionName: "approve", args: [d.desk, 2n ** 256n - 1n] });
}

/// 수탁 기관이 지금 가진 주식 수를 알린다.
export const report = (d: Desk, shares: bigint) => write(FORK, { from: CUSTODIAN, address: d.feed, abi: feedAbi, functionName: "report", args: [shares] });
/// 같은 보고를 지난 시각으로. 이미 오래된 보고가 된다.
export const reportAt = (d: Desk, shares: bigint, at: bigint) => write(FORK, { from: CUSTODIAN, address: d.feed, abi: feedAbi, functionName: "reportAt", args: [shares, at] });
/// 발행사가 배수를 예약한다. at 이 지났거나 0 이면 곧바로 바뀐다.
export const schedule = (d: Desk, multiplier: bigint, at: bigint) => write(FORK, { from: d.issuer, address: d.token, abi: tokenAbi, functionName: "scheduleMultiplier", args: [multiplier, at] });
const multiplierOf = (d: Desk) => publicOf(FORK).readContract({ address: d.token, abi: tokenAbi, functionName: "multiplier" });

/// 증권사가 주문 하나를 처리한다. JYSE 가 닫혀 있으면 BrokerClosed 를 던지고 주문은 창구에서 기다린다.
/// 산다: JAYX 를 사고, 수탁 기관이 늘어난 주식을 알리고, 발행사가 그만큼 발행한다.
/// 되판다: JAYX 를 팔고, 발행사가 판 돈을 주며 토큰을 태우고, 수탁 기관이 줄어든 주식을 알린다. 거꾸로 하면 그 사이에 주식이 토큰보다 적다.
export async function work(d: Desk, id: number, m: Market) {
  mustBeOpen(m.at);
  const r = await publicOf(FORK).readContract({ address: d.desk, abi: deskAbi, functionName: "request", args: [BigInt(id)] });
  if (r.kind === 0) {
    const bought = sharesFor(r.jusd, m.price);
    await report(d, (await sharesOf(d)).shares + bought);
    await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "fill", args: [BigInt(id), bought] });
    return;
  }
  const sold = (r.units * (await multiplierOf(d))) / ONE; // 창구가 태울 토큰, 곧 판 주식
  const amount = proceedsFor(sold, m.price);
  await fund(d, d.issuer, amount);
  await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "pay", args: [BigInt(id), amount] });
  await report(d, (await sharesOf(d)).shares - sold);
}

/// 처리하거나, 닫혀 있으면 기다린다고 답한다. 다른 실패는 그대로 던진다.
async function workOrWait(d: Desk, id: number, m: Market) {
  try {
    await work(d, id, m);
    return { id, waiting: false };
  } catch (e) {
    if (!(e instanceof BrokerClosed)) throw e;
    return { id, waiting: true };
  }
}

/// 고객이 jUSD 를 내고 산다. 증권사가 열려 있으면 곧바로 처리된다.
export async function buy(d: Desk, jusd: bigint, m: Market) {
  await fund(d, CLIENT, jusd);
  const r = await write(FORK, { from: CLIENT, address: d.desk, abi: deskAbi, functionName: "requestIssue", args: [jusd] });
  return workOrWait(d, Number(parseEventLogs({ abi: deskAbi, eventName: "IssueRequested", logs: r.logs })[0].args.id), m);
}

/// 고객이 토큰을 맡기고 되판다.
export async function sell(d: Desk, tokens: bigint, m: Market) {
  const allowed = await publicOf(FORK).readContract({ address: d.token, abi: tokenAbi, functionName: "allowance", args: [CLIENT, d.desk] });
  if (allowed < tokens) await write(FORK, { from: CLIENT, address: d.token, abi: tokenAbi, functionName: "approve", args: [d.desk, 2n ** 256n - 1n] });
  const r = await write(FORK, { from: CLIENT, address: d.desk, abi: deskAbi, functionName: "requestRedeem", args: [tokens] });
  return workOrWait(d, Number(parseEventLogs({ abi: deskAbi, eventName: "RedeemRequested", logs: r.logs })[0].args.id), m);
}

/// 기다리던 주문을 모두 처리한다. 닫혀 있으면 BrokerClosed.
export async function workOpen(d: Desk, m: Market) {
  mustBeOpen(m.at);
  const all = await publicOf(FORK).readContract({ address: d.desk, abi: deskAbi, functionName: "allRequests" });
  for (const [id, r] of all.entries()) if (r.status === 0) await work(d, id, m);
}

export const cancel = (d: Desk, id: number) => write(FORK, { from: CLIENT, address: d.desk, abi: deskAbi, functionName: "cancel", args: [BigInt(id)] });
/// 고객이 승인되지 않은 지갑에 토큰을 보낸다. 창구를 거치지 않는다.
export const send = (d: Desk, tokens: bigint) => write(FORK, { from: CLIENT, address: d.token, abi: tokenAbi, functionName: "transfer", args: [OUTSIDER, tokens] });
/// 발행사가 돈도 주식도 없이 자기에게 발행하려 한다.
export const issueExtra = (d: Desk, tokens: bigint) => write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "issueTo", args: [d.issuer, tokens] });
export const claim = (d: Desk) => write(FORK, { from: CLIENT, address: d.desk, abi: deskAbi, functionName: "claim" });

const cents = (dollars: number) => BigInt(Math.round(dollars * 100));

/// 배당을 주식으로 다시 넣는다. 수탁 기관이 먼저 사서 알리고, 그다음 배수가 (1 + 배당 ÷ 가격) 배가 된다.
export async function dividend(d: Desk, perShare: number, m: Market) {
  mustBeOpen(m.at);
  const { shares } = await sharesOf(d);
  await report(d, (shares * (cents(m.price) + cents(perShare))) / cents(m.price));
  await schedule(d, ((await multiplierOf(d)) * (cents(m.price) + cents(perShare))) / cents(m.price), 0n);
}

/// 1주가 ratio 주가 된다. 수탁 기관의 주식이 먼저 늘고, 배수가 곧바로 따라간다.
export async function split(d: Desk, ratio: bigint) {
  await report(d, (await sharesOf(d)).shares * ratio);
  await schedule(d, (await multiplierOf(d)) * ratio, 0n);
}

/// 발행사가 망한다. 담보 관리인이 수탁 기관의 주식을 그 가격에 팔아 번 jUSD 를 창구에 넣고, 창구가 멈춘다.
export async function fail(d: Desk, price: number) {
  const amount = proceedsFor((await sharesOf(d)).shares, price);
  await fund(d, d.agent, amount);
  await write(FORK, { from: d.agent, address: d.desk, abi: deskAbi, functionName: "declareDefault", args: [amount] });
  return amount;
}

type Call = { from: Address; address: Address; abi: Abi; functionName: string; args?: readonly unknown[] };
/// 거절될 호출을 블록에 싣는다. write 는 미리 돌려 보고 거절되면 보내지 않으므로, 여기서는 가스를 정해 곧바로 보낸다.
/// 거절된 이유와 그 값들, 그리고 블록에서 정말 되돌려졌는지를 돌려준다. 거절되지 않으면 그대로 실행된다.
async function attempt(c: Call) {
  const c0 = publicOf(FORK);
  const err = await c0.simulateContract({ ...c, account: c.from } as never).then(() => null, (e: unknown) => e);
  const r = err instanceof BaseError ? err.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  const args = r instanceof ContractFunctionRevertedError ? (r.data?.args ?? []) : [];
  const data = encodeFunctionData({ abi: c.abi, functionName: c.functionName, args: c.args } as never);
  const hash = await rpc<Hex>(FORK, "eth_sendTransaction", [{ from: c.from, to: c.address, gas: "0x1e8480", data }]);
  const { status } = await c0.waitForTransactionReceipt({ hash });
  return { why: err ? revertName(err) : null, args, reverted: status === "reverted" };
}
export const tryIssueExtra = (d: Desk, tokens: bigint) => attempt({ from: d.issuer, address: d.desk, abi: deskAbi, functionName: "issueTo", args: [d.issuer, tokens] });
export const tryOrder = (d: Desk, from: Address, jusd: bigint) => attempt({ from, address: d.desk, abi: deskAbi, functionName: "requestIssue", args: [jusd] });

async function holder(d: Desk, who: Address): Promise<HolderView> {
  const c = publicOf(FORK);
  const [tokens, units, claimable, approved] = await Promise.all([
    tokensOf(d, who),
    c.readContract({ address: d.token, abi: tokenAbi, functionName: "units", args: [who] }),
    claimableOf(d, who),
    c.readContract({ address: d.desk, abi: deskAbi, functionName: "wallets", args: [who] }),
  ]);
  return { tokens: String(tokens), units: String(units), claimable: String(claimable), approved };
}

/// 창구 하나의 지금 모습.
export async function look(d: Desk): Promise<DeskView> {
  const c = publicOf(FORK);
  const token = { address: d.token, abi: tokenAbi } as const;
  const desk = { address: d.desk, abi: deskAbi } as const;
  const [supply, multiplier, nextMultiplier, nextActiveAt, covered, feed, held, defaulted, proceeds, cancelAfter, requests, client, outsider, block] = await Promise.all([
    c.readContract({ ...token, functionName: "totalSupply" }),
    c.readContract({ ...token, functionName: "multiplier" }),
    c.readContract({ ...token, functionName: "nextMultiplier" }),
    c.readContract({ ...token, functionName: "nextActiveAt" }),
    c.readContract({ ...token, functionName: "covered" }),
    sharesOf(d),
    jusdOf(d, d.desk),
    c.readContract({ ...desk, functionName: "defaulted" }),
    c.readContract({ ...desk, functionName: "proceeds" }),
    c.readContract({ ...desk, functionName: "cancelAfter" }),
    c.readContract({ ...desk, functionName: "allRequests" }),
    holder(d, CLIENT),
    holder(d, OUTSIDER),
    c.getBlock(),
  ]);
  return {
    desk: d.desk,
    supply: String(supply), shares: String(feed.shares), reportedAt: Number(feed.at), covered,
    multiplier: String(multiplier), nextMultiplier: String(nextMultiplier), nextActiveAt: Number(nextActiveAt),
    held: String(held), defaulted, proceeds: String(proceeds), client, outsider,
    orders: requests.map((r, id) => ({
      id, kind: r.kind === 0 ? "buy" : "sell", status: (["open", "done", "cancelled"] as const)[r.status],
      jusd: String(r.jusd), tokens: String(r.tokens), openedAt: Number(r.openedAt), cancelableAt: Number(r.openedAt + cancelAfter),
    })),
    chainTime: Number(block.timestamp),
  };
}

/// 페이지의 상태. 체인이 꺼졌거나 배포가 안 됐으면 그 이유를 담는다.
export async function readState(): Promise<JBackedState> {
  try {
    const [yours, scenario] = [await deskOf(PAGE_ISSUER), await deskOf(SCENARIO_ISSUER)];
    return {
      yours: yours.desk !== zeroAddress ? await look(yours) : null,
      scenario: scenario.desk !== zeroAddress ? await look(scenario) : null,
      broker: brokerQuote(),
    };
  } catch (e) {
    if (e instanceof DemoError) return { problem: e.code };
    throw e;
  }
}
