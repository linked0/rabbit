import type { Bi } from "./demo-scenarios";
import type { Wallet } from "./store-wallet";

// 지갑 화면에 늘어놓는 지갑들 (jay, 2026-12-24: "it would be good to show all kind of wallets like Coinbase, Jverse wallet, etc").
// 이 브라우저에 있는 지갑은 스스로 알리므로(EIP-6963) 이 목록에 없어도 나온다. 목록은 아직 없는 지갑을 "설치"로 보여 주기 위한 것이고,
// rdns 는 지갑이 스스로를 알릴 때 쓰는 이름이라 같은 지갑이 두 번 나오지 않게 견주는 데 쓴다. rdns 와 주소의 출처: RainbowKit 의 지갑 목록.

export type KnownWallet = { rdns: string; name: string; color: string; install?: string; soon?: Bi };
export const KNOWN: KnownWallet[] = [
  { rdns: "io.metamask", name: "MetaMask", color: "#f6851b", install: "https://metamask.io/download/" },
  { rdns: "com.coinbase.wallet", name: "Coinbase Wallet", color: "#0052ff", install: "https://chromewebstore.google.com/detail/coinbase-wallet-extension/hnfanknocfeofbddgcijnmhnfnkdnaad" },
  // 우리 시험용 확장. 웹 스토어에 없어서 설치 주소가 없다
  { rdns: "xyz.jaylabs.jayverse.testwallet", name: "Jayverse Wallet", color: "#7c6cff", soon: { ko: "시험용, 공개 전", en: "Test build, not public" } },
  { rdns: "io.rabby", name: "Rabby Wallet", color: "#7084ff", install: "https://rabby.io/" },
  { rdns: "me.rainbow", name: "Rainbow", color: "#174299", install: "https://rainbow.me/download" },
  { rdns: "com.okex.wallet", name: "OKX Wallet", color: "#111111", install: "https://www.okx.com/download" },
  { rdns: "com.trustwallet.app", name: "Trust Wallet", color: "#0500ff", install: "https://trustwallet.com/browser-extension" },
  { rdns: "app.phantom", name: "Phantom", color: "#ab9ff2", install: "https://phantom.com/download" },
];

export type WalletItem = { key: string; name: string; color: string; icon?: string; here?: Wallet; install?: string; soon?: Bi };
/** Every wallet to show: the ones in this browser first, in the list's order and then any the list doesn't know, and after them the ones still to install. */
export function walletList(found: Wallet[]): WalletItem[] {
  const at = (w: Wallet) => { const i = KNOWN.findIndex((k) => k.rdns === w.rdns); return i < 0 ? KNOWN.length : i; };
  const here = [...found].sort((a, b) => at(a) - at(b)).map((w) => {
    const known = KNOWN[at(w)];
    return { key: w.id, name: known?.name ?? w.name, color: known?.color ?? "#64748b", icon: w.icon, here: w };
  });
  return [...here, ...KNOWN.filter((k) => !found.some((w) => w.rdns === k.rdns)).map(({ rdns, ...k }) => ({ key: rdns, ...k }))];
}
