"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createWalletClient, custom, defineChain, encodeFunctionData, erc20Abi, getAddress, http, isAddress, parseEther, type Address, type Hex, type WalletClient } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { DEVNET_FOR_WALLET, DEVNET_ID } from "./devnet-public";

// 원더랜드의 지갑 (jay, 2026-12-26: "사용자가 새로 왔을 때 그 사용자가 새로운 월릿을 만들 수 있게 … 나는 원래 유저 1의 월릿을 사용하고").
//
// 누구의 지갑인지는 브라우저가 알려 준다. IP 는 쓰지 않는다: 같은 와이파이의 다른 사람도 같은 IP 로 보이고, 집과 회사에서 IP 가 바뀐다.
//   • Jayverse Wallet 확장이 있는 브라우저(jay 의 브라우저) → 확장의 계정(User 1)을 쓴다. 키는 확장 안에만 있다.
//   • 그 밖의 방문자 → 처음 왔을 때 이 브라우저에 새 시험용 지갑을 만들고 localStorage 에 둔다. 다시 와도 같은 지갑이다.
// 어느 쪽이든 쓰는 곳은 Jayverse devnet(313370)이고, 거기 토큰은 값이 없다.
// 토끼에게서 JYVE 를 받고(fund), 카페에서 JYVE 로 값을 낸다(pay, 2026-12-27). 값은 따로 묻지 않고 바로 나간다: jay 가 "메뉴를 선택하는 순간 돈이 자동적으로"
// 라고 했다. 이 브라우저의 지갑은 여기서 서명하고, Jayverse Wallet 은 확장이 보낸다.
// Verex 홀의 창구는 환전 · 승인 · 주문 서명을 이어서 하므로 지갑을 통째로 빌려 쓴다(lend, 2027-01-01). 빌리는 동안에도 키는 여기나 확장 안에만 있다.

const KEY = "jtown.wallet.v1";
const JAYVERSE_RDNS = "xyz.jaylabs.jayverse.testwallet";

type Provider = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
export type TownWallet = { kind: "jayverse" | "browser"; address: Address };
export type Balances = { eth: string; jyve: string };
export type FundResult = { ok: true; gave: string; gas: boolean } | { ok: false; why: string };
/** `short`: not enough JYVE, or no ETH for gas. `off`: the devnet isn't answering, so nobody can pay. `refused`: the wallet didn't sign. */
export type PayResult = { ok: true; hash: Hex } | { ok: false; why: "short" | "off" | "refused" | "failed" | "unconfirmed" };
type Found = { wallet: TownWallet; signer: PrivateKeyAccount | Provider };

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
function browserWallet(): PrivateKeyAccount {
  let pk = localStorage.getItem(KEY);
  if (!pk || !/^0x[0-9a-fA-F]{64}$/.test(pk)) { pk = generatePrivateKey(); localStorage.setItem(KEY, pk); }
  return privateKeyToAccount(pk as Hex);
}

async function findWallet(): Promise<Found> {
  const ext = await findJayverse();
  if (ext) {
    const list = (await ext.request({ method: "eth_requestAccounts" }).catch(() => [])) as string[];
    if (list?.[0] && isAddress(list[0])) return { wallet: { kind: "jayverse", address: getAddress(list[0]) }, signer: ext };
  }
  const own = browserWallet();
  return { wallet: { kind: "browser", address: own.address }, signer: own };
}

const DEVNET_HEX = `0x${DEVNET_ID.toString(16)}`;
export const townDevnet = defineChain({ id: DEVNET_ID, name: DEVNET_FOR_WALLET.chainName, nativeCurrency: DEVNET_FOR_WALLET.nativeCurrency, rpcUrls: { default: { http: DEVNET_FOR_WALLET.rpcUrls } } });
/** Does `run` with the extension on the devnet and nowhere else, then puts the extension back on the network it was on. */
async function onDevnet<T>(ext: Provider, run: () => Promise<T>): Promise<T> {
  const chain = async () => Number(await ext.request({ method: "eth_chainId" }));
  const was = await chain(), turn = (id: string) => ext.request({ method: "wallet_switchEthereumChain", params: [{ chainId: id }] });
  if (was !== DEVNET_ID) await turn(DEVNET_HEX);
  try {
    if ((await chain()) !== DEVNET_ID) throw new Error("the wallet is on another network");
    return await run();
  } finally { if (was !== DEVNET_ID) await turn(`0x${was.toString(16)}`).catch(() => {}); }
}
const sendWith = (ext: Provider, from: Address, to: Address, data: Hex) => onDevnet(ext, async () => (await ext.request({ method: "eth_sendTransaction", params: [{ from, to, data }] })) as Hex);

type Bill = { token: Address; till: Address; price: number; enough: boolean; nonce: number; gas: string; maxFeePerGas: string; maxPriorityFeePerGas: string } & Balances;
const post = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** Alice's wallet. It is looked for the first time `on` is true, and its balances are read again each time `on` turns true. */
export function useTownWallet(on: boolean) {
  const [wallet, setWallet] = useState<TownWallet | null>(null);
  const [money, setMoney] = useState<Balances | null>(null);
  const [off, setOff] = useState(false); // devnet 이 답하지 않는다
  const found = useRef<Promise<Found> | null>(null), find = useCallback(() => (found.current ??= findWallet()), []);

  useEffect(() => {
    if (!on) return;
    let live = true;
    void find().then((f) => { if (live) setWallet(f.wallet); });
    return () => { live = false; };
  }, [on, find]);

  const refresh = useCallback(async () => {
    if (!wallet) return;
    const r = await fetch(`/api/town/fund?address=${wallet.address}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) { setOff(true); return; }
    const b = (await r.json()) as Balances;
    setOff(false); setMoney({ eth: b.eth, jyve: b.jyve });
  }, [wallet]);
  useEffect(() => { if (on && wallet) void refresh(); }, [on, wallet, refresh]);

  const fund = useCallback(async (): Promise<FundResult> => {
    const { wallet: w } = await find(), r = await post("/api/town/fund", { address: w.address });
    const j = (await r?.json().catch(() => null)) as ({ error?: string; gave?: string; gas?: boolean } & Partial<Balances>) | null;
    if (j?.eth !== undefined && j.jyve !== undefined) setMoney({ eth: j.eth, jyve: j.jyve });
    if (!r?.ok || !j?.gave) return { ok: false, why: j?.error ?? "failed" };
    return { ok: true, gave: j.gave, gas: !!j.gas };
  }, [find]);

  /** Pays the café for `item`: exactly its price in JYVE, to the robot's wallet. It comes back once the payment is in a block. */
  const pay = useCallback(async (item: string): Promise<PayResult> => {
    const { wallet: w, signer } = await find();
    const b = await fetch(`/api/town/pay?address=${w.address}&item=${encodeURIComponent(item)}`, { cache: "no-store" }).catch(() => null);
    if (!b?.ok) { setOff(true); return { ok: false, why: "off" }; }
    const bill = (await b.json()) as Bill;
    setOff(false); setMoney({ eth: bill.eth, jyve: bill.jyve });
    if (!bill.enough) return { ok: false, why: "short" };
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [bill.till, parseEther(String(bill.price))] });
    let sent: { raw: Hex } | { hash: Hex };
    try {
      sent = "request" in signer ? { hash: await sendWith(signer, w.address, bill.token, data) }
        : { raw: await signer.signTransaction({ type: "eip1559", chainId: DEVNET_ID, to: bill.token, data, nonce: bill.nonce, gas: BigInt(bill.gas), maxFeePerGas: BigInt(bill.maxFeePerGas), maxPriorityFeePerGas: BigInt(bill.maxPriorityFeePerGas) }) };
    } catch { return { ok: false, why: "refused" }; }
    const r = await post("/api/town/pay", { item, ...sent }), j = (await r?.json().catch(() => null)) as ({ error?: string; hash?: Hex } & Partial<Balances>) | null;
    if (!r?.ok || !j?.hash) return { ok: false, why: j?.error === "unconfirmed" ? "unconfirmed" : "failed" };
    if (j.eth !== undefined && j.jyve !== undefined) setMoney({ eth: j.eth, jyve: j.jyve });
    return { ok: true, hash: j.hash };
  }, [find]);

  /** Lends her wallet to `run` as a viem client on the devnet, for a job of several steps. Her balances are read again afterwards. */
  const lend = useCallback(async <T,>(run: (client: WalletClient, me: Address) => Promise<T>): Promise<T> => {
    const { wallet: w, signer } = await find();
    try {
      if (!("request" in signer)) return await run(createWalletClient({ account: signer, chain: townDevnet, transport: http() }), w.address);
      return await onDevnet(signer, () => run(createWalletClient({ account: w.address, chain: townDevnet, transport: custom(signer) }), w.address));
    } finally { void refresh(); }
  }, [find, refresh]);

  return { wallet, money, off, fund, pay, lend };
}
export type Purse = ReturnType<typeof useTownWallet>;
