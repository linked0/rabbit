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

/** 지금 읽을 블록. 노드마다 머리가 조금씩 달라 5블록 뒤에서 자른다. */
export async function currentBlock(): Promise<number> {
  const head = await keep(`head:${Math.floor(Date.now() / 15_000)}`, async () => Number(await anyRpc((c) => c.getBlockNumber({ cacheTime: 0 }))));
  return Math.floor((head - 5) / STEP) * STEP;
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
async function blockAt(sec: number, from: { block: number; at: number }): Promise<number> {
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

type ScoutTx = { hash: string; timestamp: string; value: string; status: string | null; to: { hash: string } | null };

async function sentBy(address: string): Promise<Omit<Move, "left">[]> {
  const res = await fetch(`https://eth.blockscout.com/api/v2/addresses/${address}/transactions?filter=from`, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Blockscout HTTP ${res.status}`);
  const { items } = (await res.json()) as { items: ScoutTx[] };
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
