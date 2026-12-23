"use client";

import { useEffect, useState } from "react";

// 건물 안의 화면이 보여 주는 진짜 값. 모두 그 서비스의 화면이 쓰는 것과 같은 공개된 읽기다. 읽지 못하면 "off" 이고,
// 그때 화면은 지어낸 값 대신 "지금은 답이 없다"고 적는다. 체인을 읽는 코드(viem)는 그 방에 들어갈 때만 내려받는다.

export type Live<T> = T | "off" | null; // null 은 아직 읽는 중

/** Read once on coming in, and again every `every` ms while the tab is in view. */
function useLive<T>(read: () => Promise<T>, every = 0): Live<T> {
  const [v, set] = useState<Live<T>>(null);
  useEffect(() => {
    let on = true;
    const go = () => read().then((x) => { if (on) set(x); }, () => { if (on) set((old) => (old === null ? "off" : old)); });
    void go();
    const id = every ? setInterval(() => { if (document.visibilityState === "visible") void go(); }, every) : undefined;
    return () => { on = false; clearInterval(id); };
    // read 는 아래의 모듈 함수라 바뀌지 않는다
  }, [read, every]);
  return v;
}

const json = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

/* Verex: 지금 열려 있는 시장. 거래량은 만든 숫자라 보여 주지 않고, 받은 순서만 따른다. */
type Market = { title: string; status: string; closesAt: string; outcomes: { label: string; price: string }[] };
const readMarkets = async () => {
  const { markets } = await json<{ markets: Market[] }>("/api/verex/markets");
  const open = markets.filter((m) => m.status === "OPEN" && Date.parse(m.closesAt) > Date.now());
  if (!open.length) throw new Error("no open market");
  return open.map((m) => ({ title: m.title, yes: Number(m.outcomes.find((o) => o.label.toLowerCase() === "yes")?.price ?? m.outcomes[0]?.price) }));
};
export const useMarkets = () => useLive(readMarkets, 30_000);

/* 스토어: 가격(소수 6자리)과 남은 수 */
const readShop = async () => {
  const s = await json<{ ok: boolean; price: string; stock: string }>("/api/store");
  if (!s.ok) throw new Error("closed");
  return { price: Number(s.price) / 1e6, stock: Number(s.stock) };
};
export const useShop = () => useLive(readShop, 30_000);

/* jKRW: 은행이 서명한 금액과 체인의 발행량. 데모가 꺼져 있으면 { missing } 이 온다. */
const readReserve = async () => {
  const s = await json<{ missing?: string; bank: { trust: number }; supply: number }>("/api/jkrw/state");
  if (s.missing || !s.bank) throw new Error("off");
  return { bank: s.bank.trust, supply: s.supply };
};
export const useReserve = () => useLive(readReserve, 30_000);

/* 증권사와 수탁기관 (2026-12-23): 로컬 데모에서만 답한다. 배포된 사이트는 403 이라 "off" 가 되고, 방은 그렇다고 적는다 */
type Fill = { side: "buy" | "sell"; shares: string; price: number; at: string };
const readBroker = async () => { const s = await json<{ waiting: unknown[]; fills: Fill[] }>("/api/jbroker/state"); return { waiting: s.waiting.length, fills: s.fills }; };
export const useBroker = () => useLive(readBroker, 15_000);
/** JBacked's own desk at JCustody: shares held (null when the server lost its records), last reported, and the token's supply. `null` until a desk exists. */
type Account = { held: string | null; reported: string; supply: string };
const readCustody = async () => { const s = await json<{ problem?: string; yours?: Account | null }>("/api/jcustody/state"); if (s.problem) throw new Error(s.problem); return s.yours ?? null; };
export const useCustody = () => useLive(readCustody, 15_000);

/* Sepolia 에서 바로 읽는 값들 */
const readPool = async () => {
  const [{ sepoliaRead, EXCHANGE, amountText }, { exchangeAbi, JUSD_DECIMALS, JYVE_DECIMALS }] = await Promise.all([import("@/lib/sepolia"), import("@/lib/exchange")]);
  const at = { address: EXCHANGE, abi: exchangeAbi } as const;
  const [price, jyve, jusd] = await Promise.all([
    sepoliaRead.readContract({ ...at, functionName: "getPrice" }), sepoliaRead.readContract({ ...at, functionName: "jyveReserve" }), sepoliaRead.readContract({ ...at, functionName: "usdcReserve" }),
  ]);
  return { price: amountText(price, JUSD_DECIMALS), jyve: amountText(jyve, JYVE_DECIMALS, 2), jusd: amountText(jusd, JUSD_DECIMALS, 2) };
};
export const usePool = () => useLive(readPool, 15_000);

const readVault = async () => {
  const [{ sepoliaRead, POOL, amountText }, { poolAbi }] = await Promise.all([import("@/lib/sepolia"), import("@/lib/defi")]);
  const at = { address: POOL, abi: poolAbi } as const;
  const [rate, pooled] = await Promise.all([sepoliaRead.readContract({ ...at, functionName: "exchangeRate" }), sepoliaRead.readContract({ ...at, functionName: "totalPooledETH" })]);
  return { rate: amountText(rate, 18, 6), pooled: amountText(pooled, 18) };
};
export const useVault = () => useLive(readVault, 15_000);

const readBlock = async () => { const { sepoliaRead } = await import("@/lib/sepolia"); return Number(await sepoliaRead.getBlockNumber({ cacheTime: 0 })); };
export const useBlock = () => useLive(readBlock, 12_000);
