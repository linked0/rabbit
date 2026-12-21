"use client";

// Verex 화면의 지갑 상태 (2026-12-20, Verex 웹사이트의 WalletProvider 를 옮긴 것). 서명하는 코드는 여기 없다: 전부 @verex/wallet 에 있다.
//
//  · none     — 지갑을 고르지 않았다. 처음 상태이고, 지갑이 잠기거나 끊겨도 여기로 온다
//  · external — EIP-6963 으로 찾은 브라우저 지갑(MetaMask 등). 저장해 두고 eth_accounts 로 조용히 다시 확인한다
//  · local    — Verex 지갑. 키를 이 브라우저에 만들어 둔다. /config 가 허용할 때만 보인다
//  · demo     — 키를 API 가 가진 시험 계좌. 체인이 이 컴퓨터의 것일 때만 보인다
//
// external 과 local 은 "주인"이고 서명한다. 거래하는 주소(tradingAccount)는 주인 자신이거나, 그 Safe 거나, 스마트 계정이다.
// 웹사이트와 다른 점: 운영자(0번)와 투표자 계좌는 아예 없고, 지갑을 못 찾으면 시험 계좌가 아니라 none 으로 돌아간다.

import * as React from "react";
import { getAddress, isAddress, type Address } from "viem";
import { configureApi, getConfig, getWallet, type ApiConfig, type WalletSummary } from "@verex/wallet/api";
import { createLocalWallet, forgetLocalKey, hasLocalKey, importLocalKey, localAddress } from "@verex/wallet/local-wallet";
import { setPageTranslator } from "@verex/wallet/messages";
import { tradingPause } from "@verex/wallet/preflight";
import {
  TRADE_FROM_STORAGE,
  chainReads,
  configRetryDelayMs,
  deriveTradingAccount,
  isLiveConfig,
  ownerWalletKey,
  parseTradeFromMap,
  selfAccount,
  smartWalletConfig,
  tradeFromAvailability,
  tradeFromFor,
  withTradeFrom,
  type DerivedAccount,
  type SmartStatus,
  type SmartWalletConfig,
  type TradeFrom,
  type TradeFromAvailability,
  type TradingAccount,
  type WalletOwner,
} from "@verex/wallet/trading-account";
import {
  WalletStepError,
  ensureChain,
  readAccounts,
  readChainId,
  shortAddress,
  walletErrorText,
  walletName,
  watchWallets,
  type AnnouncedWallet,
  type Eip1193Provider,
} from "@verex/wallet/wallets";
import { useLang } from "@/app/LangContext";
import { pick } from "@/lib/i18n";
import { intlOf, verexWords, type VerexT } from "@/lib/verex-words";

// 첫 요청보다 먼저. 브라우저는 우리 서버의 문(/api/verex)만 부른다.
configureApi({ browser: "/api/verex" });

export type WalletSelection =
  | { kind: "none" }
  | { kind: "demo"; index: number }
  | { kind: "external"; rdns: string; address: Address }
  | { kind: "local"; address: Address };

const DEMO_KEY = "verex-account";
const WALLET_KEY = "verex-wallet";
export const DEMO_INDEXES = [1, 2, 3, 4, 5];
/// 지갑들이 자기를 알리기를 기다리는 시간. 이 뒤에도 없으면 설치되지 않은 것으로 본다.
const DISCOVERY_MS = 1_500;
/// 지갑의 답을 이만큼 기다렸으면 어디를 봐야 하는지 한 줄로 알린다.
const WAIT_HINT_MS = 5_000;
const REFRESH_WAIT_MS = 15_000;
/// 거래가 멈춰 있는 동안 /config 를 다시 읽는 간격.
const PAUSED_RECHECK_MS = 15_000;

const SELF_ONLY: TradeFromAvailability = { self: true, safe: false, "4337": false };

/// 이 컴퓨터에서 도는 체인인가. 시험 계좌는 그때만 보인다: 공유 체인에서는 한 방문자가 다른 방문자의 잔고를 쓰게 된다.
function isLocalChain(config: ApiConfig | null): boolean {
  try {
    return /^(localhost|127(\.\d+){3}|\[::1\])$/.test(new URL(config?.rpcUrl ?? "").hostname);
  } catch {
    return false;
  }
}

type VerexCtx = {
  /// Verex 의 낱말을 지금 언어로. 이 사이트에서 새로 쓴 글은 p(ko, en).
  t: VerexT;
  p: (ko: string, en: string) => string;
  intl: string;

  wallet: WalletSelection;
  /// 스스로 서명하는 지갑인가 (external 또는 local).
  isOwner: boolean;
  /// 시험 계좌의 번호. 다른 지갑이면 null.
  demoIndex: number | null;
  demoAllowed: boolean;
  selectDemo: (index: number) => void;
  disconnect: () => void;

  /// 머리줄의 지갑 판이 펼쳐져 있는가. 거래판의 "지갑 연결" 단추도 이 판을 연다.
  walletOpen: boolean;
  setWalletOpen: (open: boolean) => void;

  summary: WalletSummary | null;
  refresh: () => Promise<void>;
  loading: boolean;
  /// 거래하는 주소. Safe 나 스마트 계정의 주소를 아직 읽는 중이면 null.
  address: Address | null;
  provider: Eip1193Provider | null;
  walletChainId: number | null;
  wallets: AnnouncedWallet[];
  discoveryDone: boolean;
  connect: (rdns: string) => Promise<void>;
  connecting: string | null;
  connectHint: string | null;
  walletError: string | null;
  clearWalletError: () => void;

  owner: WalletOwner | null;
  tradeFrom: TradeFrom;
  setTradeFrom: (mode: TradeFrom) => void;
  tradeFromOptions: TradeFromAvailability;
  tradingAccount: TradingAccount | null;
  smartStatus: SmartStatus;
  refreshAccount: () => Promise<void>;
  config: ApiConfig | null;
  /// 아직 한 번도 답을 받지 못했다.
  apiDown: boolean;
  smartConfig: SmartWalletConfig;
  localWalletAddress: Address | null;
  selectLocal: () => Promise<void>;
  importLocal: (input: string) => Promise<Address>;
  forgetLocal: () => Promise<void>;
};

const Ctx = React.createContext<VerexCtx | null>(null);

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // 저장이 막힌 브라우저: 고른 지갑이 새로고침 뒤에 남지 않을 뿐이다.
  }
}

type Saved = { kind: "external"; rdns: string; address: Address } | { kind: "local"; address: Address };

function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(readStorage(WALLET_KEY) ?? "null");
    if (raw && raw.kind === "local" && isAddress(raw.address)) return { kind: "local", address: getAddress(raw.address) };
    if (raw && typeof raw.rdns === "string" && isAddress(raw.address)) {
      return { kind: "external", rdns: raw.rdns, address: getAddress(raw.address) };
    }
  } catch {
    // 읽을 수 없으면 저장된 것이 없는 셈이다.
  }
  return null;
}

export default function VerexProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const t = React.useMemo(() => verexWords(lang), [lang]);
  const p = React.useCallback((ko: string, en: string) => pick(lang, ko, en), [lang]);
  // Safe 서명 앞의 요약처럼 React 밖에서 나오는 글도 같은 언어로.
  React.useEffect(() => {
    setPageTranslator(t);
    return () => setPageTranslator(null);
  }, [t]);

  const [walletOpen, setWalletOpen] = React.useState(false);
  const [wallet, setWallet] = React.useState<WalletSelection>({ kind: "none" });
  const walletRef = React.useRef(wallet);
  walletRef.current = wallet;

  const [wallets, setWallets] = React.useState<AnnouncedWallet[]>([]);
  const walletsRef = React.useRef(wallets);
  walletsRef.current = wallets;
  const [discoveryDone, setDiscoveryDone] = React.useState(false);
  // 저장된 지갑은 바로 보여 주고(읽기에는 지갑이 필요 없다) 그다음 확인한다. 확인 전에는 서명하지 못한다.
  const [restoring, setRestoring] = React.useState(false);
  const [restoringLocal, setRestoringLocal] = React.useState(false);
  const [walletChainId, setWalletChainId] = React.useState<number | null>(null);
  const [connecting, setConnecting] = React.useState<string | null>(null);
  const [connectStage, setConnectStage] = React.useState<"accounts" | "chain" | null>(null);
  const [connectSlow, setConnectSlow] = React.useState(false);
  // 올라가기만 하는 번호. 다른 지갑을 고르면 기다리던 연결의 늦은 답을 버린다.
  const connectSeq = React.useRef(0);
  const connectingRef = React.useRef<string | null>(null);
  const [walletError, setWalletError] = React.useState<string | null>(null);

  // ── /config. 살아 있는 답만 담는다. 실패하면 마지막 좋은 답을 그대로 두고 간격을 늘려 가며 다시 묻는다. ──
  const [config, setConfig] = React.useState<ApiConfig | null>(null);
  const [apiDown, setApiDown] = React.useState(false);
  const configRef = React.useRef(config);
  configRef.current = config;
  const smartConfig = React.useMemo(() => smartWalletConfig(config), [config]);
  const demoAllowed = isLocalChain(config);
  const configSeq = React.useRef(0);
  const configApplied = React.useRef(0);
  const configRetry = React.useRef<{ timer: ReturnType<typeof setTimeout> | null; attempt: number }>({ timer: null, attempt: 0 });
  const configAlive = React.useRef(true);

  const loadConfig = React.useCallback(async (): Promise<ApiConfig | null> => {
    const id = ++configSeq.current;
    const c = await getConfig();
    if (!configAlive.current) return null;
    const retry = configRetry.current;
    if (isLiveConfig(c)) {
      if (id > configApplied.current) {
        configApplied.current = id;
        configRef.current = c;
        setConfig(c);
      }
      setApiDown(false);
      retry.attempt = 0;
      if (retry.timer) clearTimeout(retry.timer);
      retry.timer = null;
      return configRef.current ?? c;
    }
    if (!configRef.current) setApiDown(true);
    if (!retry.timer && id > configApplied.current) {
      retry.timer = setTimeout(() => {
        retry.timer = null;
        void loadConfig();
      }, configRetryDelayMs(retry.attempt++));
    }
    return null;
  }, []);

  const [localWalletAddress, setLocalWalletAddress] = React.useState<Address | null>(null);
  const [tradeFromMap, setTradeFromMap] = React.useState<Record<string, TradeFrom>>({});
  const [accountEpoch, setAccountEpoch] = React.useState(0);
  const epochRef = React.useRef(0);

  // ── 주인과 거래 계정 ──
  const isOwner = wallet.kind === "external" || wallet.kind === "local";
  const ownerKind = isOwner ? wallet.kind : null;
  const ownerAddress = isOwner ? wallet.address : null;
  const ownerRdns = wallet.kind === "external" ? wallet.rdns : null;
  const owner = React.useMemo<WalletOwner | null>(() => {
    if (!ownerAddress) return null;
    return ownerKind === "external" && ownerRdns
      ? { kind: "provider", rdns: ownerRdns, address: ownerAddress }
      : { kind: "local", address: ownerAddress };
  }, [ownerKind, ownerAddress, ownerRdns]);
  const ownerRef = React.useRef(owner);
  ownerRef.current = owner;
  const storedMode = tradeFromFor(tradeFromMap, ownerAddress);

  // 계정을 정하는 것: 주인과 저장된 방식(accountKey), 그리고 그것을 읽을 때의 설정과 새로고침 번호(deriveKey).
  const accountKey = owner ? `${owner.kind}:${owner.address}:${storedMode}` : null;
  const deriveKey =
    accountKey && config
      ? [accountKey, smartConfig.chainId, smartConfig.rpcUrl, smartConfig.exchange, smartConfig.safeFactory,
          smartConfig.aaAvailable, smartConfig.delegator, accountEpoch].join("|")
      : null;
  const [derived, setDerived] = React.useState<{ accountKey: string; deriveKey: string; value: DerivedAccount } | null>(null);
  const refreshWaiters = React.useRef<{ epoch: number; resolve: () => void }[]>([]);
  const settleWaiters = React.useCallback((epoch: number) => {
    refreshWaiters.current = refreshWaiters.current.filter((w) => {
      if (w.epoch > epoch) return true;
      w.resolve();
      return false;
    });
  }, []);

  React.useEffect(() => {
    if (!deriveKey || !accountKey || !owner) {
      settleWaiters(accountEpoch);
      return;
    }
    let live = true;
    const epoch = accountEpoch;
    void deriveTradingAccount({ owner, stored: storedMode, cfg: smartConfig, reads: chainReads(smartConfig) }).then((value) => {
      if (!live) return;
      setDerived({ accountKey, deriveKey, value });
      settleWaiters(epoch);
    });
    return () => {
      live = false;
    };
    // 읽기가 쓰는 것은 모두 deriveKey 에 들어 있다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deriveKey, accountEpoch]);

  const current = derived && derived.accountKey === accountKey ? derived.value : null;
  const pendingAccount = React.useMemo(
    () => (owner ? selfAccount(owner, undefined, smartConfig.delegator).account : null),
    [owner, smartConfig.delegator],
  );
  const pendingOptions = React.useMemo(
    () => (config ? tradeFromAvailability(smartConfig, undefined) : SELF_ONLY),
    [config, smartConfig],
  );
  let tradingAccount: TradingAccount | null = null;
  let smartStatus: SmartStatus = "none";
  let tradeFrom: TradeFrom = "self";
  let tradeFromOptions: TradeFromAvailability = SELF_ONLY;
  if (owner && current) {
    tradingAccount = current.account;
    smartStatus = current.status;
    tradeFrom = current.mode;
    tradeFromOptions = current.available;
  } else if (owner) {
    // 아직 읽지 않았다. 지갑 자신으로 거래하면 주소를 이미 아니 기다리지 않고, Safe 나 스마트 계정은 주소를 기다린다.
    tradeFromOptions = pendingOptions;
    smartStatus = "loading";
    if (storedMode !== "self" && (!config || tradeFromOptions[storedMode])) tradeFrom = storedMode;
    else tradingAccount = pendingAccount;
  }

  // ── 잔고와 포지션. 어느 지갑의 것인지와 함께 담아, 지갑을 바꾼 순간 남의 잔고가 보이지 않게 한다. ──
  const walletKey = isOwner ? ownerWalletKey(wallet.address, tradeFrom) : wallet.kind === "demo" ? `demo:${wallet.index}` : "none";
  const target: number | string | null = wallet.kind === "demo" ? wallet.index : (tradingAccount?.address ?? null);
  const summaryKey = target === null ? null : `${walletKey}@${target}`;
  const [fetched, setFetched] = React.useState<{ key: string; summary: WalletSummary | null } | null>(null);
  const [fetching, setFetching] = React.useState(true);
  const requestId = React.useRef(0);
  const currentKey = React.useRef(summaryKey);
  currentKey.current = summaryKey;

  const refresh = React.useCallback(async () => {
    if (summaryKey === null || target === null) return;
    // 떠난 지갑에서 시작한 일이 끝나며 부르는 refresh. 새 지갑의 답을 밀어내면 안 된다.
    if (summaryKey !== currentKey.current) return;
    const id = ++requestId.current;
    setFetching(true);
    try {
      const summary = await getWallet(target);
      if (id !== requestId.current) return;
      setFetched({ key: summaryKey, summary });
    } finally {
      if (id === requestId.current) setFetching(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summaryKey]);

  const stale = !fetched || fetched.key !== summaryKey;
  const summary = stale ? null : fetched.summary;

  const cancelConnect = React.useCallback(() => {
    connectSeq.current++;
    connectingRef.current = null;
    setConnecting(null);
    setConnectStage(null);
  }, []);

  const selectDemo = React.useCallback((index: number) => {
    if (!DEMO_INDEXES.includes(index) || !isLocalChain(configRef.current)) return;
    cancelConnect();
    setRestoring(false);
    setRestoringLocal(false);
    writeStorage(DEMO_KEY, String(index));
    writeStorage(WALLET_KEY, null);
    setWalletChainId(null);
    setWallet({ kind: "demo", index });
  }, [cancelConnect]);

  const selectExternal = React.useCallback((rdns: string, address: Address) => {
    writeStorage(WALLET_KEY, JSON.stringify({ rdns, address }));
    setWallet({ kind: "external", rdns, address });
  }, []);

  const selectLocalAddress = React.useCallback((address: Address) => {
    writeStorage(WALLET_KEY, JSON.stringify({ kind: "local", address }));
    setWalletChainId(null);
    setWallet({ kind: "local", address });
  }, []);

  /// 지갑이 없는 상태로. 저장된 선택은 남긴다: 잠긴 MetaMask 도 계좌가 없다고 답하고, 다음에 열려 있으면 저절로 돌아와야 한다.
  const fallBack = React.useCallback(() => {
    cancelConnect();
    setWalletChainId(null);
    setWallet({ kind: "none" });
  }, [cancelConnect]);

  /// 방문자가 "이 지갑 그만 쓰기"를 눌렀다. 저장된 선택도 지운다.
  const disconnect = React.useCallback(() => {
    writeStorage(WALLET_KEY, null);
    writeStorage(DEMO_KEY, null);
    setRestoring(false);
    setRestoringLocal(false);
    fallBack();
  }, [fallBack]);

  React.useEffect(() => {
    setTradeFromMap(parseTradeFromMap(readStorage(TRADE_FROM_STORAGE)));
    const saved = readSaved();
    if (saved) {
      if (saved.kind === "external") setRestoring(true);
      else setRestoringLocal(true);
      setWallet(saved);
    }
    if (hasLocalKey()) void localAddress().then(setLocalWalletAddress, () => undefined);
  }, []);

  React.useEffect(() => {
    configAlive.current = true;
    const retry = configRetry.current;
    void loadConfig();
    return () => {
      configAlive.current = false;
      if (retry.timer) clearTimeout(retry.timer);
      retry.timer = null;
    };
  }, [loadConfig]);

  // 시험 계좌는 체인을 알고 나서야 고를 수 있다. 저장된 것이 있으면 그때 돌려놓고, 허용되지 않으면 내려온다.
  React.useEffect(() => {
    if (!config) return;
    if (wallet.kind === "demo" && !demoAllowed) fallBack();
    if (wallet.kind === "none" && demoAllowed && !readSaved()) {
      const saved = Number(readStorage(DEMO_KEY));
      if (DEMO_INDEXES.includes(saved)) setWallet({ kind: "demo", index: saved });
    }
    // 처음 설정이 왔을 때와 그 값이 바뀔 때만. 지갑을 끊은 뒤에 되살리지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, demoAllowed]);

  const paused = tradingPause(config) !== null;
  React.useEffect(() => {
    if (!paused) return;
    const timer = setInterval(() => void loadConfig(), PAUSED_RECHECK_MS);
    return () => clearInterval(timer);
  }, [paused, loadConfig]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  React.useEffect(() => {
    const stop = watchWallets(setWallets);
    const timer = setTimeout(() => setDiscoveryDone(true), DISCOVERY_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);

  // 저장된 브라우저 지갑을 조용히 확인한다 (eth_accounts 는 창을 띄우지 않는다).
  React.useEffect(() => {
    if (!restoring) return;
    const w = walletRef.current;
    if (w.kind !== "external") {
      setRestoring(false);
      return;
    }
    const found = wallets.find((x) => x.info.rdns === w.rdns);
    if (!found) {
      if (discoveryDone) {
        fallBack();
        setRestoring(false);
      }
      return;
    }
    let live = true;
    // 그사이 다른 지갑을 골랐으면 늦은 답이 그 선택을 되돌리지 않게 한다.
    const still = () =>
      live && walletRef.current.kind === "external" && walletRef.current.rdns === w.rdns && walletRef.current.address === w.address;
    void (async () => {
      try {
        const accounts = await readAccounts(found.provider);
        if (!still()) return;
        const match = accounts.find((a) => a.toLowerCase() === w.address.toLowerCase());
        if (match || accounts[0]) {
          if (!match) selectExternal(w.rdns, accounts[0]!);
          setWalletChainId(await readChainId(found.provider).catch(() => null));
        } else {
          fallBack();
        }
      } catch {
        if (still()) fallBack();
      } finally {
        if (live) setRestoring(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [restoring, wallets, discoveryDone, fallBack, selectExternal]);

  // Verex 지갑은 API 가 허용하는 동안만 있다. 저장된 것은 /config 가 답한 뒤에 키가 아직 있는지 확인한다.
  React.useEffect(() => {
    if (wallet.kind !== "local" || !isLiveConfig(config)) return;
    if (!smartConfig.localWalletAllowed) {
      setRestoringLocal(false);
      fallBack();
      return;
    }
    if (!restoringLocal) return;
    let live = true;
    const savedAddress = wallet.address;
    void localAddress().then(
      (address) => {
        if (!live) return;
        setRestoringLocal(false);
        setLocalWalletAddress(address);
        const w = walletRef.current;
        if (w.kind !== "local" || w.address !== savedAddress) return;
        if (!address) {
          writeStorage(WALLET_KEY, null);
          fallBack();
        } else if (address !== savedAddress) {
          selectLocalAddress(address);
        }
      },
      () => {
        if (live) setRestoringLocal(false);
      },
    );
    return () => {
      live = false;
    };
  }, [wallet, config, smartConfig.localWalletAllowed, restoringLocal, fallBack, selectLocalAddress]);

  const provider =
    wallet.kind === "external" && !restoring ? (wallets.find((x) => x.info.rdns === wallet.rdns)?.provider ?? null) : null;

  React.useEffect(() => {
    if (!provider?.on) return;
    const onAccounts = (accounts: unknown) => {
      const w = walletRef.current;
      if (w.kind !== "external") return;
      const list = Array.isArray(accounts) ? accounts.filter((a) => isAddress(a)) : [];
      if (!list.length) {
        fallBack();
        return;
      }
      const next = getAddress(list[0]);
      if (next !== w.address) selectExternal(w.rdns, next);
    };
    const onChain = (chainId: unknown) => {
      const id = Number(chainId);
      setWalletChainId(Number.isFinite(id) ? id : null);
    };
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [provider, fallBack, selectExternal]);

  /// 연결: 계좌 허락 → 선택 → Verex 의 체인으로. 허락을 받은 순간 "연결됨"이고, 체인 바꾸기는 그다음 일이다.
  const connect = React.useCallback(
    async (rdns: string) => {
      const name = walletName(rdns);
      const found = walletsRef.current.find((x) => x.info.rdns === rdns);
      setWalletError(null);
      if (!found) {
        setWalletError(t("wallet.notInstalled", { name }));
        return;
      }
      // 이미 기다리는 지갑을 또 고르면 두 번째 요청을 보내지 않는다 (MetaMask 는 -32002 로 거절한다). 안내만 앞당긴다.
      if (connectingRef.current === rdns) {
        setConnectSlow(true);
        return;
      }
      const mine = ++connectSeq.current;
      const isCurrent = () => mine === connectSeq.current;
      connectingRef.current = rdns;
      setConnecting(rdns);
      setConnectStage("accounts");
      let selected = false;
      try {
        const raw = await found.provider.request({ method: "eth_requestAccounts" });
        if (!isCurrent()) return;
        const first = Array.isArray(raw) ? raw.find((a) => isAddress(a)) : undefined;
        if (!first) throw new WalletStepError("wallet.noAccount");
        selectExternal(rdns, getAddress(first));
        setRestoring(false);
        setRestoringLocal(false);
        selected = true;
        setWalletChainId(await readChainId(found.provider).catch(() => null));
        if (!isCurrent()) return;
        setConnectStage("chain");
        const live = configRef.current ?? (await loadConfig());
        if (!live?.chainId) throw new WalletStepError("wallet.noChain");
        const chainId = await ensureChain(found.provider, rdns, live);
        if (!isCurrent()) return;
        setWalletChainId(chainId);
      } catch (e) {
        if (!isCurrent()) return;
        const reason = walletErrorText(e, t);
        if (selected) {
          setWalletError(t("wallet.connectedOffChain", { name, reason }));
          void readChainId(found.provider).then(setWalletChainId, () => undefined);
        } else {
          const w = walletRef.current;
          const previous =
            w.kind === "external" ? walletName(w.rdns)
            : w.kind === "local" ? t("nav.verexWallet", { address: shortAddress(w.address) })
            : w.kind === "demo" ? t("nav.demoWallet", { n: w.index })
            : null;
          setWalletError(
            previous ? t("wallet.connectFailed", { name, previous, reason }) : p(`${name}에 연결하지 못했습니다: ${reason}`, `Couldn't connect ${name}: ${reason}`),
          );
        }
      } finally {
        if (isCurrent()) {
          connectingRef.current = null;
          setConnecting(null);
          setConnectStage(null);
        }
      }
    },
    [t, p, selectExternal, loadConfig],
  );

  const selectLocal = React.useCallback(async () => {
    setWalletError(null);
    const live = configRef.current ?? (await loadConfig());
    if (!smartWalletConfig(live).localWalletAllowed) {
      setWalletError(t(live ? "wallet.localNotAllowed" : "wallet.noChain"));
      return;
    }
    cancelConnect();
    setRestoring(false);
    setRestoringLocal(false);
    try {
      const address = await createLocalWallet();
      setLocalWalletAddress(address);
      selectLocalAddress(address);
    } catch (e) {
      setWalletError(walletErrorText(e, t));
    }
  }, [t, cancelConnect, selectLocalAddress, loadConfig]);

  const importLocal = React.useCallback(
    async (input: string) => {
      const address = await importLocalKey(input);
      setLocalWalletAddress(address);
      setRestoringLocal(false);
      selectLocalAddress(address);
      return address;
    },
    [selectLocalAddress],
  );

  const forgetLocal = React.useCallback(async () => {
    await forgetLocalKey();
    setLocalWalletAddress(null);
    if (walletRef.current.kind === "local") disconnect();
  }, [disconnect]);

  const setTradeFrom = React.useCallback((mode: TradeFrom) => {
    const o = ownerRef.current;
    if (!o) return;
    setTradeFromMap((map) => {
      const next = withTradeFrom(map, o.address, mode);
      writeStorage(TRADE_FROM_STORAGE, JSON.stringify(next));
      return next;
    });
  }, []);

  const refreshAccount = React.useCallback(async () => {
    await loadConfig();
    const epoch = ++epochRef.current;
    const done = new Promise<void>((resolve) => {
      refreshWaiters.current.push({ epoch, resolve });
      setTimeout(resolve, REFRESH_WAIT_MS);
    });
    setAccountEpoch(epoch);
    await done;
  }, [loadConfig]);

  React.useEffect(() => {
    setConnectSlow(false);
    if (!connectStage) return;
    const timer = setTimeout(() => setConnectSlow(true), WAIT_HINT_MS);
    return () => clearTimeout(timer);
  }, [connectStage, connecting]);
  const connectHint =
    connecting && connectStage && connectSlow
      ? t(connectStage === "accounts" ? "wallet.waitAccounts" : "wallet.waitChain", { name: walletName(connecting) })
      : null;

  const clearWalletError = React.useCallback(() => setWalletError(null), []);

  const address: Address | null = isOwner
    ? (tradingAccount?.address ?? null)
    : summary?.address && isAddress(summary.address)
      ? getAddress(summary.address)
      : null;

  return (
    <Ctx.Provider
      value={{
        t, p, intl: intlOf(lang),
        wallet, isOwner, demoIndex: wallet.kind === "demo" ? wallet.index : null, demoAllowed, selectDemo, disconnect,
        walletOpen, setWalletOpen, summary, refresh, loading: wallet.kind !== "none" && (fetching || stale), address, provider, walletChainId,
        wallets, discoveryDone, connect, connecting, connectHint, walletError, clearWalletError,
        owner, tradeFrom, setTradeFrom, tradeFromOptions, tradingAccount, smartStatus, refreshAccount,
        config, apiDown, smartConfig, localWalletAddress, selectLocal, importLocal, forgetLocal,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useVerex(): VerexCtx {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useVerex must be used inside VerexProvider");
  return ctx;
}
