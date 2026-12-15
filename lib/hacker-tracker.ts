import { createPublicClient, http, parseAbi, type Address, type ContractFunctionParameters } from "viem";
import { mainnet } from "viem/chains";
import { FBI_WALLETS, SPLIT_WALLETS } from "./hacker-wallets";

// 바이낸스 해커 지갑의 잔액과 거래를 읽는 서버 쪽 코드 — /live/universe/binance-hacker (jay, 2026-12-15:
// "market의 sub item으로 이 주소의 변화량이나 트랜잭션을 추적하는 페이지를 하나 만들어줘").
//
// 키도 DB 도 쓰지 않는다. 과거 잔액을 주는 공개 RPC 가 있어서 "24시간 전"을 저장해 둘 필요가 없고, 같은 블록의 값은
// 바뀌지 않으므로 블록 번호를 열쇠로 메모리에 두면 그만이다. 블록을 25개(약 5분) 단위로 맞춰 방문자가 많아도
// 5분에 한 번만 읽는다.

/** Multicall3 — 주소 650개의 잔액을 eth_call 한 번으로 읽는다. */
const MULTICALL: Address = "0xcA11bde05977b3631167028862bE2a173976CA11";
const ABI = parseAbi([
  "function getEthBalance(address) view returns (uint256)",
  "function getCurrentBlockTimestamp() view returns (uint256)",
]);
// 과거 상태까지 답하는 곳만 (2026-12-15 확인, 30일 전 블록). 앞이 실패하면 다음으로 넘어간다.
const CLIENTS = ["https://eth.drpc.org", "https://rpc.mevblocker.io", "https://eth-mainnet.public.blastapi.io"].map((url) =>
  createPublicClient({ chain: mainnet, transport: http(url, { timeout: 12_000, retryCount: 0 }) }),
);
type Client = (typeof CLIENTS)[number];

async function anyRpc<T>(read: (c: Client) => Promise<T>): Promise<T> {
  let last: unknown;
  for (const c of CLIENTS) {
    try {
      return await read(c);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

// 블록 번호가 열쇠인 작은 캐시. 실패는 남기지 않고, 오래된 것부터 버린다.
const kept = new Map<string, Promise<unknown>>();
function keep<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = kept.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const p = make();
  kept.set(key, p);
  p.catch(() => kept.delete(key));
  if (kept.size > 200) kept.delete(kept.keys().next().value as string);
  return p;
}

export const WALLETS = [...FBI_WALLETS, ...SPLIT_WALLETS.map((s) => s.address)] as Address[];
const TRACKED = new Set(WALLETS.map((a) => a.toLowerCase()));
const SPLIT_FROM = new Map(SPLIT_WALLETS.map((s) => [s.address.toLowerCase(), s.from]));

const eth = (wei: bigint) => Number(wei / 10n ** 12n) / 1e6;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

async function balances(addresses: Address[], block: number): Promise<{ at: number; eth: number[] }> {
  const call = { address: MULTICALL, abi: ABI };
  const contracts: ContractFunctionParameters[] = [
    { ...call, functionName: "getCurrentBlockTimestamp" },
    ...addresses.map((a) => ({ ...call, functionName: "getEthBalance", args: [a] })),
  ];
  const [at, ...rest] = await anyRpc((c) =>
    c.multicall({ multicallAddress: MULTICALL, allowFailure: false, batchSize: 0, blockNumber: BigInt(block), contracts }),
  );
  return { at: Number(at), eth: (rest as bigint[]).map(eth) };
}

/** 추적하는 모든 지갑의 그 블록 잔액 (WALLETS 와 같은 순서). */
export const snapshot = (block: number) => keep(`bal:${block}`, () => balances(WALLETS, block));

const DAY = 7_200; // 하루치 블록 (12초)
const STEP = 25; // 약 5분

const FRESH = 5; // 약 1분 — 업데이트 버튼을 아무리 눌러도 이보다 자주 읽지 않는다
let pulled = 0; // 업데이트 버튼이 앞당겨 잡은 블록

/** 읽어도 되는 가장 새 블록. 노드마다 머리가 조금씩 달라 5블록 뒤에서 자른다. */
const newest = async () =>
  (await keep(`head:${Math.floor(Date.now() / 15_000)}`, async () => Number(await anyRpc((c) => c.getBlockNumber({ cacheTime: 0 }))))) - 5;

/** 지금 읽을 블록 — 5분 단위로 맞추되, 누가 업데이트를 눌러 더 새 블록을 잡아 두었으면 그것. */
export async function currentBlock(): Promise<number> {
  return Math.max(Math.floor((await newest()) / STEP) * STEP, pulled);
}

/** 업데이트 버튼 (jay, 2026-12-15: "업데이트 버튼 추가"). 5분을 기다리지 않고 지금 블록으로 앞당긴다. 이미 1분 안에 읽은 값이면 false. */
export async function pullForward(): Promise<boolean> {
  const block = await newest();
  if (block - (await currentBlock()) < FRESH) return false;
  pulled = block;
  return true;
}

export type WalletRow = { address: string; from?: string; now: number; day: number; week: number };
export type Holdings = {
  at: number;
  total: number;
  /** 24시간 · 7일 동안의 변화 (음수면 줄었다). */
  day: number;
  week: number;
  wallets: WalletRow[];
};

export async function readHoldings(block: number): Promise<Holdings> {
  const [now, day, week] = await Promise.all([snapshot(block), snapshot(block - DAY), snapshot(block - 7 * DAY)]);
  const wallets = WALLETS.map((address, i) => ({
    address,
    from: SPLIT_FROM.get(address.toLowerCase()),
    now: now.eth[i],
    day: now.eth[i] - day.eth[i],
    week: now.eth[i] - week.eth[i],
  }));
  return { at: now.at, total: sum(now.eth), day: sum(now.eth) - sum(day.eth), week: sum(now.eth) - sum(week.eth), wallets };
}

// ── 날짜별 합계 ─────────────────────────────────────────────────────────────
export type DayPoint = { date: string; block: number; eth: number };

const KST = 9 * 3600;
export const kstDate = (sec: number) => new Date((sec + KST) * 1000).toISOString().slice(0, 10);
const kstMidnight = (date: string) => Date.parse(`${date}T00:00:00+09:00`) / 1000;

/** 그 시각 이후의 첫 블록. 빈 슬롯만큼 어긋나므로 실제 시각을 보며 몇 번 고쳐 잡는다. */
export async function blockAt(sec: number, from: { block: number; at: number }): Promise<number> {
  const time = async (b: number) => Number((await anyRpc((c) => c.getBlock({ blockNumber: BigInt(b) }))).timestamp);
  let { block, at } = from;
  for (let i = 0; i < 12 && (at < sec || at - sec >= 12); i++) {
    block += at < sec ? Math.ceil((sec - at) / 12) : -Math.max(1, Math.floor((at - sec) / 12));
    at = await time(block);
    if (at >= sec && at - sec >= 12 && (await time(block - 1)) < sec) break; // 바로 앞 슬롯이 비어 있었다
  }
  return block;
}

/** 한국 시간 자정마다의 합계. `after` 다음 날부터 오늘까지만 읽는다. */
export async function dailyTotals(after: string, head: { block: number; at: number }): Promise<DayPoint[]> {
  const days: string[] = [];
  for (let t = kstMidnight(after) + 86_400; t <= head.at; t += 86_400) days.push(kstDate(t));
  return Promise.all(
    days.map((date) =>
      keep(`day:${date}`, async () => {
        const block = await blockAt(kstMidnight(date), head);
        return { date, block, eth: Math.round(sum((await balances(WALLETS, block)).eth) * 10) / 10 };
      }),
    ),
  );
}

// ── 보낸 거래 ───────────────────────────────────────────────────────────────
export type Move = {
  hash: string;
  at: number;
  from: string;
  to: string;
  eth: number;
  /** 받은 지갑도 추적 대상이면 해커 지갑끼리 옮긴 것이다. */
  inside: boolean;
  /** 받은 지갑에 지금 남은 ETH. */
  left: number;
};

async function scout<T>(path: string): Promise<T> {
  const res = await fetch(`https://eth.blockscout.com/api/v2/addresses/${path}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Blockscout HTTP ${res.status}`);
  return (await res.json()) as T;
}

type ScoutTx = { hash: string; timestamp: string; value: string; status: string | null; to: { hash: string } | null };

async function sentBy(address: string): Promise<Omit<Move, "left">[]> {
  const { items } = await scout<{ items: ScoutTx[] }>(`${address}/transactions?filter=from`);
  // 이 지갑들에는 닮은 주소가 보내는 0원 이체와 가짜 "ETH" 토큰이 쏟아진다(주소 오염). 지갑이 직접 보낸 진짜 ETH 만 남긴다.
  return items
    .filter((t) => t.status === "ok" && t.to && BigInt(t.value) >= 10n ** 18n)
    .map((t) => ({
      hash: t.hash,
      at: Date.parse(t.timestamp) / 1000,
      from: address,
      to: t.to!.hash,
      eth: eth(BigInt(t.value)),
      inside: TRACKED.has(t.to!.hash.toLowerCase()),
    }));
}

/** 최근 7일에 잔액이 줄어든 지갑들이 보낸 거래, 새것부터. */
export const readMoves = (block: number, wallets: WalletRow[], limit = 20) =>
  keep(`moves:${block}`, async (): Promise<Move[]> => {
    const active = wallets.filter((w) => w.week < -1).sort((a, b) => a.week - b.week).slice(0, 12);
    const sent = (await Promise.all(active.map((w) => sentBy(w.address)))).flat();
    const moves = sent.sort((a, b) => b.at - a.at).slice(0, limit);
    const to = Array.from(new Set(moves.map((m) => m.to))) as Address[];
    if (!to.length) return [];
    const left = new Map((await balances(to, block)).eth.map((e, i) => [to[i] as string, e]));
    return moves.map((m) => ({ ...m, left: left.get(m.to) ?? 0 }));
  });

// ── 변화 이력 ───────────────────────────────────────────────────────────────
// jay, 2026-12-15: "상태가 변경되면 새로운 행을 추가하고 시간도 적어줘. 이력을 봐야하니까. 최소 간격은 1시간이 좋겠네. 아무일도 없으면 안 써도 되구."
// 시간마다 적어 두는 프로그램도 DB 도 없다. 잔액이 바뀐 기록은 체인에 시각까지 남아 있으니 그때그때 되살린다 — 아무도 페이지를 열지
// 않은 시간도 빠지지 않는다. 지난 기록은 lib/hacker-changes.ts 에 굳혀 두고 그 뒤만 읽는다.

/** 한 지갑이 한 시간 동안 움직인 것 한 줄. at = 그 시간의 마지막 움직임, left = 그때 남은 ETH. */
export type Change = { at: number; address: string; left: number; delta: number };
/** 이 시각(정시)까지는 굳혀 두었다. block 은 그 시각의 첫 블록. */
export type Mark = { at: number; block: number };

type ScoutBalance = { block_timestamp: string; value: string; delta: string };

/** 그 지갑의 `since` 뒤 변화를 한 시간에 한 줄로 묶는다. 1 ETH 가 안 되는 시간은 버린다 (먼지 입금이 쏟아진다). */
async function changesOf(address: string, since: number): Promise<Change[]> {
  const hours = new Map<number, Change>();
  let next = "";
  for (let page = 0; page < 60; page++) {
    const d = await scout<{ items: ScoutBalance[]; next_page_params: Record<string, string | number> | null }>(`${address}/coin-balance-history${next}`);
    for (const x of d.items) {
      const at = Date.parse(x.block_timestamp) / 1000;
      if (at < since) return done();
      const hour = Math.floor(at / 3600);
      const row = hours.get(hour) ?? { at, address, left: eth(BigInt(x.value)), delta: 0 }; // 새것부터 오므로 처음 본 것이 그 시간의 마지막
      row.delta += Number(BigInt(x.delta)) / 1e18;
      hours.set(hour, row);
    }
    if (!d.next_page_params) return done();
    next = `?${new URLSearchParams(Object.entries(d.next_page_params).map(([k, v]) => [k, String(v)]))}`;
  }
  throw new Error(`${address}: balance history is too long`);

  function done() {
    return Array.from(hours.values()).filter((c) => Math.abs(c.delta) >= 1);
  }
}

/** `since` 뒤에 잔액이 1 ETH 넘게 달라진 지갑들의 이력, 새것부터. `also` 는 달라졌는지 따지지 않고 함께 읽을 지갑. */
export async function readChanges(since: Mark, block: number, also: string[] = []): Promise<Change[]> {
  const [then, now] = await Promise.all([snapshot(since.block), snapshot(block)]);
  const moved = WALLETS.map((address, i) => ({ address, now: now.eth[i], was: then.eth[i] }))
    .filter((w) => Math.abs(w.now - w.was) >= 1 || also.includes(w.address));
  const out: Change[] = [];
  // 잔액이 그대로면 이력도 그대로다 — 잔액을 열쇠에 넣어, 움직인 지갑만 다시 읽는다. 한 번에 다섯씩.
  for (let i = 0; i < moved.length; i += 5) {
    const some = moved.slice(i, i + 5).map((w) => keep(`chg:${w.address}:${since.at}:${w.now}`, () => changesOf(w.address, since.at)));
    out.push(...(await Promise.all(some)).flat());
  }
  return out.sort((a, b) => b.at - a.at);
}

export const ethPrice = (block: number) =>
  keep(`usd:${block}`, async () => {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd", {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const usd = res.ok ? (await res.json())?.ethereum?.usd : null;
    if (typeof usd !== "number") throw new Error(`CoinGecko HTTP ${res.status}`);
    return usd;
  });
