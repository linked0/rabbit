"use client";

// 지갑 고르기 (2026-12-20). Verex 웹사이트의 <select> 하나를 펼치는 판으로 바꿨다: 내 지갑, 무엇으로 거래할지, 시험 계좌(로컬만).
import * as React from "react";
import { formatEther } from "viem";
import { devnetFaucetOffered, isLowNative, requestDevnetEth } from "@verex/wallet/devnet-faucet";
import { copyLocalKey, downloadLocalKey, parsePrivateKey, revealLocalKey } from "@verex/wallet/local-wallet";
import { TRADE_FROM_MODES, verexReadClient } from "@verex/wallet/trading-account";
import { kindLabelKey } from "@verex/wallet/wallet-kinds/types";
import { KNOWN_WALLETS, shortAddress, walletErrorText, walletName } from "@verex/wallet/wallets";
import { DEMO_INDEXES, useVerex } from "./Provider";
import { CopyText, Pop, Sk, Tx } from "./bits";
import s from "./verex.module.css";

const FROM_LABEL = { self: "nav.tradeFromSelf", safe: "nav.tradeFromSafe", "4337": "nav.tradeFrom4337" } as const;

export default function WalletPanel() {
  const v = useVerex();
  const { t, p, intl, wallet, summary, loading, tradingAccount, tradeFrom } = v;

  const name =
    wallet.kind === "none" ? p("지갑 연결", "Connect wallet")
    : wallet.kind === "demo" ? t("nav.demoWallet", { n: wallet.index })
    : `${wallet.kind === "external" ? walletName(wallet.rdns) : t("nav.verexWalletShort")} ${shortAddress(wallet.address)}`;
  const kind = tradeFrom === "self" ? null : t(tradeFrom === "safe" ? "wallet.badgeSafe" : "wallet.badge4337");
  const label = (
    <>
      <span data-wallet={wallet.kind} data-address={"address" in wallet ? wallet.address : undefined}>{v.connecting && wallet.kind === "none" ? t("nav.walletConnecting", { name: walletName(v.connecting) }) : name}</span>
      {kind && <span className={s.badge}>{kind}</span>}
      {wallet.kind !== "none" && (
        <span className={s.muted}>{summary ? `$${summary.jusd.toLocaleString(intl, { maximumFractionDigits: 0 })}` : loading ? <Sk /> : "—"}</span>
      )}
    </>
  );

  // MetaMask 와 Coinbase Wallet 은 없어도 "설치"로 보이고, Jayverse Wallet 은 확장이 알릴 때만 보인다.
  const choices = KNOWN_WALLETS.filter((w) => w.installUrl || v.wallets.some((a) => a.info.rdns === w.rdns));
  const modes = v.owner ? TRADE_FROM_MODES.filter((m) => v.tradeFromOptions[m]) : [];
  const account = kindLabelKey(tradingAccount);

  return (
    <Pop label={label} title={t("nav.walletLabel")} open={v.walletOpen} onOpen={v.setWalletOpen}>
      <h3>{t("nav.yourWallets")}</h3>
      {choices.map((w) => {
        const here = v.wallets.some((a) => a.info.rdns === w.rdns);
        const active = wallet.kind === "external" && wallet.rdns === w.rdns;
        return (
          <button
            key={w.rdns}
            type="button"
            className={s.choice}
            aria-pressed={active}
            onClick={() => {
              if (here) void v.connect(w.rdns);
              else if (w.installUrl) window.open(w.installUrl, "_blank", "noopener,noreferrer");
            }}
          >
            <span>{w.name}</span>
            <span>
              {active ? shortAddress(wallet.address)
                : v.connecting === w.rdns ? p("연결하는 중…", "Connecting…")
                : here ? p("연결", "Connect")
                : v.discoveryDone ? p("설치 ↗", "Install ↗") : ""}
            </span>
          </button>
        );
      })}
      {(v.smartConfig.localWalletAllowed || wallet.kind === "local") && (
        <button type="button" className={s.choice} aria-pressed={wallet.kind === "local"} onClick={() => void v.selectLocal()}>
          <span>{p("Verex 지갑", "Verex wallet")}</span>
          <span>{v.localWalletAddress ? shortAddress(v.localWalletAddress) : p("이 브라우저에 만들기", "Create in this browser")}</span>
        </button>
      )}
      {v.connectHint && <p role="status">{v.connectHint}</p>}

      {modes.length > 1 && (
        <>
          <h3>{t("nav.tradeFrom")}</h3>
          {modes.map((m) => (
            <button key={m} type="button" className={s.choice} aria-pressed={m === tradeFrom} onClick={() => v.setTradeFrom(m)}>
              <span>{t(FROM_LABEL[m])}</span>
              <span>{m === tradeFrom ? "✓" : ""}</span>
            </button>
          ))}
        </>
      )}

      {v.demoAllowed && (
        <>
          <h3>{p("데모 지갑 (이 컴퓨터에서만)", "Demo wallets (this computer only)")}</h3>
          <div className={s.grid5}>
            {DEMO_INDEXES.map((i) => (
              <button key={i} type="button" aria-label={t("nav.demoWallet", { n: i })} aria-pressed={v.demoIndex === i} onClick={() => v.selectDemo(i)}>{i}</button>
            ))}
          </div>
        </>
      )}

      {wallet.kind !== "none" && (
        <>
          <hr className={s.sep} />
          {v.isOwner && (
            <div className={s.kv}>
              <span>{t("wallet.tradingAccount")}{account ? ` · ${t(account)}` : ""}</span>
              <span>{v.address ? <CopyText text={v.address} short={shortAddress(v.address)} /> : <Sk />}</span>
            </div>
          )}
          {v.owner && v.address && v.owner.address.toLowerCase() !== v.address.toLowerCase() && (
            <div className={s.kv}><span>{t("wallet.owner")}</span><span><CopyText text={v.owner.address} short={shortAddress(v.owner.address)} /></span></div>
          )}
          {v.config?.jusd && (
            <div className={s.kv}><span>{p("jUSD 토큰 주소", "jUSD token address")}</span><span><CopyText text={v.config.jusd} short={shortAddress(v.config.jusd)} /></span></div>
          )}
          {tradingAccount?.kind === "7702" && tradingAccount.deployed && wallet.kind === "external" && <p className={s.fine}>{t("wallet.smartOffHint")}</p>}
          <DevnetEth always />
          {wallet.kind === "local" && <LocalKey address={wallet.address} />}
          <button type="button" className={`ghost ${s.small} ${s.wide}`} style={{ marginTop: 12 }} onClick={v.disconnect}>
            {p("이 지갑 그만 쓰기", "Stop using this wallet")}
          </button>
        </>
      )}
    </Pop>
  );
}

/// 데브넷의 가스용 ETH. 브라우저 지갑은 승인할 때 가스를 스스로 낸다. 거래판에서는 0일 때만, 지갑 판에서는 늘 보인다.
export function DevnetEth({ always, needed, onFunded }: { always?: boolean; needed?: boolean; onFunded?: () => void }) {
  const { wallet, config, smartConfig, t, intl } = useVerex();
  const owner = wallet.kind === "external" && devnetFaucetOffered(config?.chainId, wallet.kind) ? wallet.address : null;
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState<{ ok: boolean; text: string; tx?: string | null } | null>(null);
  const [wei, setWei] = React.useState<bigint | null>(null);
  const { chainId, rpcUrl } = smartConfig;

  const read = React.useCallback(() => {
    if (!always || !owner || !rpcUrl) return;
    void verexReadClient({ chainId, rpcUrl }).getBalance({ address: owner }).then(setWei, () => setWei(null));
  }, [always, owner, chainId, rpcUrl]);
  React.useEffect(read, [read]);

  if (!owner || (!always && !needed && !busy && !note)) return null;
  const ask = async () => {
    setBusy(true);
    setNote(null);
    const r = await requestDevnetEth(owner);
    setBusy(false);
    if (!r.ok) return setNote({ ok: false, text: t("devnetEth.failed", { error: r.error }) });
    const address = shortAddress(owner);
    setNote({ ok: true, tx: r.txHash, text: r.amountEth ? t("devnetEth.sent", { amount: r.amountEth, address }) : t("devnetEth.sentAny", { address }) });
    read();
    onFunded?.();
  };
  const eth = wei === null ? null : Number(formatEther(wei)).toLocaleString(intl, { maximumFractionDigits: 4 });
  return (
    <div>
      {always && <p className={isLowNative(wei) ? s.noText : s.fine}>{isLowNative(wei) ? t("devnetEth.titleLow", { balance: eth ?? "0" }) : `${t("devnetEth.title")}${eth ? ` ${t("devnetEth.balance", { balance: eth })}` : ""}`}</p>}
      <button type="button" className={`ghost ${s.small} ${s.wide}`} style={{ marginTop: 6 }} disabled={busy} onClick={() => void ask()}>
        {t(busy ? "devnetEth.busy" : "devnetEth.button")}
      </button>
      {note && <p className={note.ok ? s.muted : s.noText} role="status">{note.text}{note.tx && <> · <Tx hash={note.tx} /></>}</p>}
    </div>
  );
}

/// Verex 지갑의 키: 보기, 복사, 내려받기, 가져오기, 지우기. 보기를 누르기 전에는 화면에 없고, 어디로도 보내지 않는다.
function LocalKey({ address }: { address: string }) {
  const { t, importLocal, forgetLocal } = useVerex();
  const [shown, setShown] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [note, setNote] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => setShown(null), [address]);

  const bring = async () => {
    const key = parsePrivateKey(input);
    if (!key) return setNote({ ok: false, text: t("wallet.importInvalid") });
    if (!window.confirm(t("wallet.importReplaceConfirm", { address }))) return;
    setBusy(true);
    try {
      const next = await importLocal(key);
      setInput("");
      setShown(null);
      setNote({ ok: true, text: t("nav.verexWallet", { address: next }) });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error && e.name === "LocalKeyError" ? t("wallet.importInvalid") : walletErrorText(e, t) });
    } finally {
      setBusy(false);
    }
  };
  const forget = async () => {
    if (!window.confirm(t("wallet.forgetConfirm", { address }))) return;
    setBusy(true);
    try {
      await forgetLocal();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h3>{t("wallet.localMenu")}</h3>
      <p className={s.fine}>{t("wallet.localKeyWarning")}</p>
      {shown === null ? (
        <button type="button" className={`ghost ${s.small} ${s.wide}`} style={{ marginTop: 8 }} onClick={() => setShown(revealLocalKey())}>{t("wallet.export")}</button>
      ) : (
        <>
          <p className={s.mono}>{shown}</p>
          <p className={s.fine}>{t("wallet.exportHint")}</p>
          <div className={s.pair} style={{ marginTop: 8 }}>
            <button
              type="button"
              className={`ghost ${s.small}`}
              onClick={() => void copyLocalKey().then((ok) => {
                if (!ok) return;
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })}
            >
              {t(copied ? "wallet.exportCopied" : "wallet.exportCopy")}
            </button>
            <button type="button" className={`ghost ${s.small}`} onClick={() => void downloadLocalKey()}>{t("wallet.exportDownload")}</button>
          </div>
        </>
      )}
      <label className={s.field} style={{ marginTop: 12 }}>
        {t("wallet.import")}
        <input type="password" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("wallet.importPlaceholder")} autoComplete="off" spellCheck={false} />
      </label>
      <div className={s.pair} style={{ marginTop: 8 }}>
        <button type="button" className={`ghost ${s.small}`} disabled={busy || !input.trim()} onClick={() => void bring()}>{t("wallet.importButton")}</button>
        <button type="button" className={`ghost ${s.small} ${s.danger}`} disabled={busy} onClick={() => void forget()}>{t("wallet.forget")}</button>
      </div>
      {note && <p className={note.ok ? s.muted : s.noText} role="status">{note.text}</p>}
    </>
  );
}
