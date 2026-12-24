import { useCallback, useEffect, useState } from "react";
import {
  BaseError, ContractFunctionRevertedError, InsufficientFundsError, createPublicClient, createWalletClient, custom, defineChain,
  type Address, type Hash,
} from "viem";
import { pick, type Lang } from "./i18n";
import type { StoreOff } from "./store-items";

// 스토어 화면과 에이전트 조작판이 같이 쓰는 지갑 다루기 (브라우저 전용). 2026-12-15 에 StoreCounter 에서 떼어 냈다(ST4).
//
// 로컬 포크는 진짜 Sepolia 와 체인 아이디가 같다(11155111). 그래서 아이디만 보고 보내면, RPC 가 진짜 Sepolia 를
// 가리키는 지갑은 거기로 트랜잭션을 보낸다. 보내기 전에 **지갑의 연결로** 스토어 주소에 코드가 있는지 확인한다(`openWallet`).

type Provider = {
  request: (a: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, fn: (v: never) => void) => void;
  removeListener?: (event: string, fn: (v: never) => void) => void;
};
/** `rdns` 와 `icon` 은 지갑이 스스로 알린 것이다(EIP-6963). window.ethereum 만 있는 브라우저에는 없다. */
export type Wallet = { id: string; name: string; rdns?: string; icon?: string; provider: Provider };

/** 화면에 그대로 보여 줄 문장을 든 에러. */
export class Told extends Error {}

/** 스토어를 읽지 못한 이유. cloud 는 설명할 것이 없어 null 이다(배포된 사이트에는 원래 없다). */
export function offDetail(reason: StoreOff, lang: Lang): string | null {
  switch (reason) {
    case "cloud": return null;
    case "unset": return pick(lang, "rabbit의 .env에 JAYVERSE_STORE_ADDRESS가 없습니다.", "JAYVERSE_STORE_ADDRESS is missing from rabbit's .env.");
    case "unreachable": return pick(lang, "로컬 체인이 응답하지 않습니다.", "The local chain isn't answering.");
    case "missing": return pick(lang, "저장된 주소에 스토어가 없습니다. 체인이 초기화됐다면 스토어를 다시 배포하고 주소를 고쳐야 합니다.", "There is no Store at the saved address. If the chain was reset, the Store has to be deployed again and the address updated.");
  }
}

/** 지갑이나 컨트랙트가 낸 에러를 사람이 읽을 문장으로 바꾼다. */
export function explain(e: unknown, lang: Lang): string {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  if (e instanceof Told) return e.message;
  const revert = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  if (revert instanceof ContractFunctionRevertedError) {
    switch (revert.reason ?? revert.data?.errorName) {
      case "price above maxPrice": return t("사는 사이에 가격이 올라서 스토어가 거절했습니다. 새 가격을 보고 다시 눌러 주세요.", "The price went up in the meantime, so the Store refused. Check the new price and try again.");
      case "not enough stock": return t("다 팔렸습니다.", "It's sold out.");
      case "item not active": return t("지금은 팔지 않습니다.", "It isn't on sale right now.");
      case "ERC20InsufficientBalance": return t("jUSD가 모자랍니다.", "You don't have enough jUSD.");
      case "ERC20InsufficientAllowance": return t("스토어에 허용한 금액이 가격보다 적습니다.", "The amount you let the Store take is less than the price.");
      case "ERC1155InvalidReceiver": return t("이 계정은 아이템(ERC-1155)을 받을 수 없는 컨트랙트 계정입니다.", "This is a contract account that can't hold ERC-1155 items.");
    }
  }
  if (e instanceof BaseError && e.walk((x) => x instanceof InsufficientFundsError)) return t("가스로 낼 ETH가 모자랍니다.", "There isn't enough ETH for gas.");
  const code = (e as { code?: number })?.code ?? (e instanceof BaseError ? (e.walk((x) => (x as { code?: number })?.code === 4001) as { code?: number } | null)?.code : undefined);
  if (code === 4001) return t("지갑에서 취소했습니다.", "You cancelled it in the wallet.");
  return e instanceof BaseError ? e.shortMessage : String((e as { message?: string })?.message ?? e);
}

/** 이 브라우저의 지갑들과, 그중 연결한 것. 지갑이 둘일 수 있어 window.ethereum 하나만 보지 않는다(EIP-6963). */
export function useWallet() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [account, setAccount] = useState<Address | null>(null);

  useEffect(() => {
    const found = (e: Event) => {
      const { info, provider } = (e as CustomEvent<{ info: { uuid: string; name: string; rdns?: string; icon?: string }; provider: Provider }>).detail;
      setWallets((l) => (l.some((w) => w.id === info.uuid) ? l : [...l.filter((w) => w.id !== "injected"), { id: info.uuid, name: info.name, rdns: info.rdns, icon: info.icon?.startsWith("data:image/") ? info.icon : undefined, provider }]));
    };
    window.addEventListener("eip6963:announceProvider", found);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const id = setTimeout(() => {
      const injected = window.ethereum as Provider | undefined;
      if (injected) setWallets((l) => (l.length ? l : [{ id: "injected", name: "", provider: injected }]));
    }, 800);
    return () => { clearTimeout(id); window.removeEventListener("eip6963:announceProvider", found); };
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

/**
 * 지갑을 스토어의 체인에 맞추고, 정말 같은 체인인지 확인한 뒤 읽고 쓰는 손을 돌려준다.
 * `shop` 이 null 이면(스토어가 없는 배포 사이트에서 예전 위임을 끌 때) 지갑이 지금 있는 체인을 그대로 쓴다.
 */
export async function openWallet(w: Wallet, from: Address, shop: { chainId: number; store: Address } | null, lang: Lang) {
  const id = Number(await w.provider.request({ method: "eth_chainId" }));
  if (shop && id !== shop.chainId) await w.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${shop.chainId.toString(16)}` }] });
  const chain = defineChain({
    id: shop?.chainId ?? id, name: "Jayverse local fork", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  });
  const transport = custom(w.provider);
  const read = createPublicClient({ chain, transport, pollingInterval: 1000 });
  if (shop && !(await read.getCode({ address: shop.store })))
    throw new Told(pick(lang,
      "지갑이 다른 네트워크에 연결돼 있어서 아무것도 보내지 않았습니다. 이 체인은 진짜 Sepolia와 번호가 같습니다. 지갑에서 이 네트워크의 RPC 주소를 http://127.0.0.1:8545 로 바꿔 주세요.",
      "Your wallet is connected to a different network, so nothing was sent. This chain has the same number as the real Sepolia. Set this network's RPC URL to http://127.0.0.1:8545 in your wallet.",
    ));
  return { read, write: createWalletClient({ account: from, chain, transport }) };
}

/** 트랜잭션이 블록에 들어갈 때까지 기다리고, 되돌려졌으면 에러로 올린다. */
export async function settled(read: Awaited<ReturnType<typeof openWallet>>["read"], hash: Hash, lang: Lang) {
  const r = await read.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (r.status !== "success") throw new Told(pick(lang, "체인이 이 트랜잭션을 되돌렸습니다.", "The chain reverted this transaction."));
}
