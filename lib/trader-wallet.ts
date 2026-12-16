import { useCallback, useEffect, useState } from "react";
import { BaseError, InsufficientFundsError, createPublicClient, createWalletClient, custom, defineChain, type Address, type Hash } from "viem";
import { pick, type Lang } from "./i18n";

// Trading Agent 화면의 지갑 다루기 (브라우저 전용).
// lib/store-wallet.ts 에 비슷한 것이 있다. 그 파일은 Store 작업이 지금 고치고 있어서 따로 둔다. 두 작업이 끝나면 하나로 합친다.
//
// 로컬 포크는 진짜 Sepolia 와 체인 아이디가 같다(11155111). 아이디만 보고 보내면 RPC 가 진짜 Sepolia 를 가리키는 지갑은
// 거기로 트랜잭션을 보낸다. 그래서 보내기 전에 **지갑의 연결로** 거래소 주소에 코드가 있는지 확인한다(`openWallet`).

type Provider = {
  request: (a: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, fn: (v: never) => void) => void;
  removeListener?: (event: string, fn: (v: never) => void) => void;
};
export type Wallet = { id: string; name: string; provider: Provider };

/// 화면에 그대로 보여 줄 문장을 든 에러.
export class Told extends Error {}

/// 지갑이나 체인이 낸 에러를 사람이 읽을 문장으로 바꾼다.
export function explain(e: unknown, lang: Lang): string {
  if (e instanceof Told) return e.message;
  const has = (test: (x: unknown) => boolean) => test(e) || (e instanceof BaseError && Boolean(e.walk(test)));
  if (has((x) => (x as { code?: number } | null)?.code === 4001)) return pick(lang, "지갑에서 취소했습니다.", "You cancelled it in the wallet.");
  if (has((x) => x instanceof InsufficientFundsError)) return pick(lang, "가스로 낼 ETH가 모자랍니다.", "There isn't enough ETH for gas.");
  return e instanceof BaseError ? e.shortMessage : String((e as { message?: string } | null)?.message ?? e);
}

/// 이 브라우저의 지갑들과, 그중 연결한 것. 지갑이 둘일 수 있어 window.ethereum 하나만 보지 않는다(EIP-6963).
export function useWallet() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [account, setAccount] = useState<Address | null>(null);

  useEffect(() => {
    const found = (e: Event) => {
      const { info, provider } = (e as CustomEvent<{ info: { uuid: string; name: string }; provider: Provider }>).detail;
      setWallets((l) => (l.some((w) => w.id === info.uuid) ? l : [...l.filter((w) => w.id !== "injected"), { id: info.uuid, name: info.name, provider }]));
    };
    window.addEventListener("eip6963:announceProvider", found);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const id = setTimeout(() => {
      const injected = window.ethereum as Provider | undefined;
      if (injected) setWallets((l) => (l.length ? l : [{ id: "injected", name: "", provider: injected }]));
    }, 800);
    return () => {
      clearTimeout(id);
      window.removeEventListener("eip6963:announceProvider", found);
    };
  }, []);

  useEffect(() => {
    const p = wallet?.provider;
    if (!p?.on) return;
    const changed = (a: never) => setAccount(((a as string[])[0] as Address) ?? null);
    p.on("accountsChanged", changed);
    return () => p.removeListener?.("accountsChanged", changed);
  }, [wallet]);

  const connect = useCallback(async (w: Wallet, lang: Lang) => {
    const [a] = ((await w.provider.request({ method: "eth_requestAccounts" })) ?? []) as Address[];
    if (!a) throw new Told(pick(lang, "지갑이 잠겨 있습니다. 지갑을 열고 다시 눌러 주세요.", "The wallet is locked. Unlock it and try again."));
    setWallet(w);
    setAccount(a);
  }, []);

  return { wallets, wallet, account, connect };
}

/// 지갑을 거래소의 체인에 맞추고, 정말 같은 체인인지 확인한 뒤, 보내고 기다리는 함수를 돌려준다.
export async function openWallet(w: Wallet, from: Address, at: { chainId: number; exchange: Address }, lang: Lang) {
  const id = Number(await w.provider.request({ method: "eth_chainId" }));
  if (id !== at.chainId) await w.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${at.chainId.toString(16)}` }] });
  const chain = defineChain({
    id: at.chainId, name: "Jayverse local fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  });
  const transport = custom(w.provider);
  const read = createPublicClient({ chain, transport, pollingInterval: 1000 });
  if (!(await read.getCode({ address: at.exchange })))
    throw new Told(pick(lang,
      "지갑이 다른 네트워크에 연결돼 있어서 아무것도 보내지 않았습니다. 이 체인은 진짜 Sepolia와 번호가 같습니다. 지갑에서 이 네트워크의 RPC 주소를 http://127.0.0.1:8545 로 바꿔 주세요.",
      "Your wallet is connected to a different network, so nothing was sent. This chain has the same number as the real Sepolia. Set this network's RPC URL to http://127.0.0.1:8545 in your wallet.",
    ));
  const write = createWalletClient({ account: from, chain, transport });
  return async (to: Address, data: Hash): Promise<Hash> => {
    const hash = await write.sendTransaction({ to, data });
    const r = await read.waitForTransactionReceipt({ hash, timeout: 120_000 });
    if (r.status !== "success") throw new Told(pick(lang, "체인이 이 트랜잭션을 되돌렸습니다.", "The chain reverted this transaction."));
    return hash;
  };
}
