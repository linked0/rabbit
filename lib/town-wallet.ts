"use client";

import { useCallback, useEffect, useState } from "react";
import { getAddress, isAddress, type Address } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

// J-Town 의 지갑 (jay, 2026-12-26: "사용자가 새로 왔을 때 그 사용자가 새로운 월릿을 만들 수 있게 … 나는 원래 유저 1의 월릿을 사용하고").
//
// 누구의 지갑인지는 브라우저가 알려 준다. IP 는 쓰지 않는다: 같은 와이파이의 다른 사람도 같은 IP 로 보이고, 집과 회사에서 IP 가 바뀐다.
//   • Jayverse Wallet 확장이 있는 브라우저(jay 의 브라우저) → 확장의 계정(User 1)을 쓴다. 키는 확장 안에만 있다.
//   • 그 밖의 방문자 → 처음 왔을 때 이 브라우저에 새 시험용 지갑을 만들고 localStorage 에 둔다. 다시 와도 같은 지갑이다.
// 어느 쪽이든 쓰는 곳은 Jayverse devnet(313370)이고, 거기 토큰은 값이 없다.

const KEY = "jtown.wallet.v1";
const JAYVERSE_RDNS = "xyz.jaylabs.jayverse.testwallet";

type Provider = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
export type TownWallet = { kind: "jayverse" | "browser"; address: Address };
export type Balances = { eth: string; jyve: string };
export type FundResult = { ok: true; gave: string; gas: boolean } | { ok: false; why: string };

/** The Jayverse Wallet extension, if this browser has it. It announces itself (EIP-6963) within a moment of asking. */
function findJayverse(wait = 600): Promise<Provider | null> {
  return new Promise((done) => {
    let hit: Provider | null = null;
    const found = (e: Event) => {
      const d = (e as CustomEvent<{ info?: { rdns?: string }; provider?: Provider }>).detail;
      if (d?.info?.rdns === JAYVERSE_RDNS && d.provider) hit = d.provider;
    };
    window.addEventListener("eip6963:announceProvider", found);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    setTimeout(() => { window.removeEventListener("eip6963:announceProvider", found); done(hit); }, wait);
  });
}

/** This browser's own test wallet, made the first time it is asked for. */
function browserWallet(): Address {
  let pk = localStorage.getItem(KEY);
  if (!pk || !/^0x[0-9a-fA-F]{64}$/.test(pk)) { pk = generatePrivateKey(); localStorage.setItem(KEY, pk); }
  return privateKeyToAccount(pk as `0x${string}`).address;
}

export function useTownWallet(on: boolean) {
  const [wallet, setWallet] = useState<TownWallet | null>(null);
  const [money, setMoney] = useState<Balances | null>(null);
  const [off, setOff] = useState(false); // devnet 이 답하지 않는다

  useEffect(() => {
    if (!on || wallet) return;
    let live = true;
    (async () => {
      const ext = await findJayverse();
      if (ext) {
        const list = (await ext.request({ method: "eth_requestAccounts" }).catch(() => [])) as string[];
        if (live && list[0] && isAddress(list[0])) { setWallet({ kind: "jayverse", address: getAddress(list[0]) }); return; }
      }
      if (live) setWallet({ kind: "browser", address: browserWallet() });
    })();
    return () => { live = false; };
  }, [on, wallet]);

  const refresh = useCallback(async () => {
    if (!wallet) return;
    const r = await fetch(`/api/town/fund?address=${wallet.address}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) { setOff(true); return; }
    setOff(false); setMoney(await r.json());
  }, [wallet]);
  useEffect(() => { if (on && wallet) refresh(); }, [on, wallet, refresh]);

  const fund = useCallback(async (): Promise<FundResult> => {
    if (!wallet) return { ok: false, why: "nowallet" };
    const r = await fetch("/api/town/fund", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: wallet.address }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as ({ error?: string; gave?: string; gas?: boolean } & Partial<Balances>) | null;
    if (j?.eth !== undefined && j.jyve !== undefined) setMoney({ eth: j.eth, jyve: j.jyve });
    if (!r?.ok || !j?.gave) return { ok: false, why: j?.error ?? "failed" };
    return { ok: true, gave: j.gave, gas: !!j.gas };
  }, [wallet]);

  return { wallet, money, off, fund, refresh };
}
