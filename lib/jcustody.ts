// JCustody — 지어낸 수탁 기관 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E1). jJAYX 뒤의 JAYX 주식을 보관하고,
// 체인의 주식 피드에 그 수를 쓰는 유일한 곳이다. 처음에는 JBacked 안에서 쓰던 시험 계정이었다 (lib/jbacked-chain.ts, 2026-12-22).
// 주식은 JBroker 의 체결로만 들어오고 나간다. 같은 체결은 한 번만 센다. 배당의 재투자와 분할은 회사가 주는 주식이라 체결 없이 늘어난다.
// 장부는 서버의 메모리에만 있다. 서버가 다시 켜져 장부를 잃었는데 체인에 보고가 남아 있으면, 빈 장부를 참으로 보이지 않고 CustodyLost 로 멈춘다.
import { parseAbi, type Address } from "viem";
import { fillOf, type Fill } from "./jbroker";
import { DemoError, publicOf, write } from "./demo-local";

const FORK = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

/// JCustody 의 지갑. Anvil 이 풀어 둔 시험 계정이고 키는 없다. 피드는 이 주소의 보고만 받는다. JBacked 는 창구를 열 때 이 주소를 수탁 기관으로 적는다.
export const JCUSTODY: Address = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc";

const feedAbi = parseAbi([
  "function report(uint256 shares)",
  "function reportAt(uint256 shares, uint256 reportedAt)",
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "error NotTheCustodian()",
  "error FromTheFuture()",
]);
const tokenAbi = parseAbi(["function totalSupply() view returns (uint256)"]);

export type Entry = { at: number; kind: "in" | "out" | "dividend" | "split" | "over" | "true"; shares: bigint; fill?: string };
/// 피드 하나에 대한 장부: 가진 주식, 이미 센 체결, 최근에 한 일(새것이 뒤).
export type Account = { held: bigint; seen: Set<string>; log: Entry[] };

const accounts = (): Map<string, Account> => ((globalThis as { jcustody?: Map<string, Account> }).jcustody ??= new Map());
const KEEP_ACCOUNTS = 30;
const KEEP_LOG = 20;

/// 체결 하나를 받아들였을 때의 주식 수. 장부는 바꾸지 않는다. 증권사가 모르는 체결, 이미 센 체결, 가진 것보다 많이 내주는 체결은 거절한다.
export function afterFill(a: Account, id: string, fill: Fill | undefined): bigint {
  if (!fill) throw new DemoError("custody", "UnknownFill");
  if (a.seen.has(id)) throw new DemoError("custody", "SameFill");
  if (fill.side === "sell" && fill.shares > a.held) throw new DemoError("custody", "NotHeld");
  return fill.side === "buy" ? a.held + fill.shares : a.held - fill.shares;
}

/// 피드가 마지막으로 받은 보고. 한 번도 받지 않았으면 at 이 0 이다.
export async function reported(feed: Address) {
  const [, answer, , updatedAt] = await publicOf(FORK).readContract({ address: feed, abi: feedAbi, functionName: "latestRoundData" });
  return { shares: answer > 0n ? answer : 0n, at: updatedAt };
}

/// 피드 하나의 장부. 처음 보는 피드는 보고가 없을 때만 0 주로 연다.
async function account(feed: Address): Promise<Account> {
  const key = feed.toLowerCase();
  const known = accounts().get(key);
  if (known) return known;
  if ((await reported(feed)).at !== 0n) throw new DemoError("custody", "CustodyLost", 409);
  const fresh: Account = { held: 0n, seen: new Set(), log: [] };
  const all = accounts();
  all.set(key, fresh);
  if (all.size > KEEP_ACCOUNTS) all.delete(all.keys().next().value!);
  return fresh;
}

const note = (a: Account, e: Omit<Entry, "at">) => {
  a.log.push({ at: Date.now(), ...e });
  if (a.log.length > KEEP_LOG) a.log.splice(0, a.log.length - KEEP_LOG);
};
const report = (feed: Address, shares: bigint) => write(FORK, { from: JCUSTODY, address: feed, abi: feedAbi, functionName: "report", args: [shares] });

/// 장부를 바꾸는 일 하나: 새 주식 수를 먼저 체인에 알리고, 알린 뒤에야 장부에 적는다. 체인에서 실패하면 장부는 그대로다.
async function hold(feed: Address, a: Account, held: bigint, e: Omit<Entry, "at">) {
  await report(feed, held);
  a.held = held;
  note(a, e);
}

/// JBroker 의 체결 하나로 주식을 받거나(산 것) 내준다(판 것). 그리고 새 주식 수를 피드에 알린다.
export async function settle(feed: Address, fillId: string) {
  const a = await account(feed);
  const fill = fillOf(fillId);
  const held = afterFill(a, fillId, fill);
  await hold(feed, a, held, { kind: fill!.side === "buy" ? "in" : "out", shares: fill!.shares, fill: fillId });
  a.seen.add(fillId);
}

const cents = (dollars: number) => BigInt(Math.round(dollars * 100));

/// 배당을 주식으로 다시 넣는다: 가진 주식이 (1 + 배당 ÷ 가격) 배가 된다. JBacked 가 배수를 같은 비율로 바꾸기 전에 부른다.
export async function reinvest(feed: Address, perShare: number, price: number) {
  const a = await account(feed);
  const held = (a.held * (cents(price) + cents(perShare))) / cents(price);
  await hold(feed, a, held, { kind: "dividend", shares: held - a.held });
}

/// 1주가 ratio 주가 된다.
export async function split(feed: Address, ratio: bigint) {
  const a = await account(feed);
  await hold(feed, a, a.held * ratio, { kind: "split", shares: a.held * (ratio - 1n) });
}

/// 가르치려고 하는 거짓 보고: 가진 것과 다른 수를 알린다. 장부의 주식은 그대로다. at 을 주면 그 지난 시각의 보고가 된다.
export async function misreport(feed: Address, shares: bigint, at?: bigint) {
  const a = await account(feed);
  await (at === undefined
    ? report(feed, shares)
    : write(FORK, { from: JCUSTODY, address: feed, abi: feedAbi, functionName: "reportAt", args: [shares, at] }));
  note(a, { kind: "over", shares: shares - a.held });
}

/// 가진 만큼 더 알리는 거짓 보고 (페이지의 단추).
export const overReport = async (feed: Address, extra: bigint) => misreport(feed, (await account(feed)).held + extra);

/// 가진 주식 수를 그대로 다시 알린다.
export async function reportTrue(feed: Address) {
  const a = await account(feed);
  await hold(feed, a, a.held, { kind: "true", shares: a.held });
}

export type CustodyView = {
  feed: string;
  /// 장부의 주식. 서버가 다시 켜져 장부를 잃었으면 null.
  held: string | null;
  reported: string;
  reportedAt: number;
  supply: string;
  log: { at: number; kind: Entry["kind"]; shares: string; fill?: string }[];
};

/// 피드 하나의 지금 모습. 장부, 피드의 마지막 보고, 그 옆에 토큰의 총량.
export async function custodyView(feed: Address, token: Address): Promise<CustodyView> {
  const [r, supply] = await Promise.all([reported(feed), publicOf(FORK).readContract({ address: token, abi: tokenAbi, functionName: "totalSupply" })]);
  const a = accounts().get(feed.toLowerCase()) ?? (r.at === 0n ? { held: 0n, seen: new Set<string>(), log: [] } : null);
  return {
    feed,
    held: a ? String(a.held) : null,
    reported: String(r.shares),
    reportedAt: Number(r.at),
    supply: String(supply),
    log: [...(a?.log ?? [])].reverse().map((e) => ({ ...e, shares: String(e.shares) })),
  };
}

/// 서버가 장부를 잃은 피드인지. JBacked 의 페이지도 이것을 보고 "다시 시작"을 내민다.
export async function custodyLost(feed: Address): Promise<boolean> {
  return !accounts().has(feed.toLowerCase()) && (await reported(feed)).at !== 0n;
}

/// JCustody 페이지의 상태. problem 은 체인이 꺼졌거나 배포가 안 된 때의 DemoError 코드. 창구가 아직 없으면 null.
export type CustodyState = { problem: string } | { problem?: undefined; yours: CustodyView | null; scenario: CustodyView | null };
