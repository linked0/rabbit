"use client";

// Verex 화면의 머리줄 (2026-12-20): 이름, 네 탭, 시험용 jUSD, 지갑. 그 아래에 거래가 멈췄다는 안내와 지갑의 한 줄 답이 온다.
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { postFaucet } from "@verex/wallet/api";
import { tradingPause } from "@verex/wallet/preflight";
import { shortAddress } from "@verex/wallet/wallets";
import { useVerex } from "./Provider";
import { Note, VerexMark } from "./bits";
import WalletPanel from "./WalletPanel";
import s from "./verex.module.css";

const HOME = "/live/verex";
type Said = { ok: boolean; text: string };

export default function Shell() {
  const path = usePathname();
  const { p, t, walletError, clearWalletError, connectHint } = useVerex();
  const [said, setSaid] = React.useState<Said | null>(null);
  const tabs = [
    { href: HOME, label: p("마켓", "Markets"), on: path === HOME || /^\/live\/verex\/(market|group)\//.test(path) },
    { href: `${HOME}/portfolio`, label: t("nav.portfolio"), on: path === `${HOME}/portfolio` },
    { href: `${HOME}/funding`, label: t("funding.addFunds"), on: path === `${HOME}/funding` },
    { href: `${HOME}/docs`, label: t("nav.docs"), on: path.startsWith(`${HOME}/docs`) },
  ];
  const Name = path === HOME ? "h1" : "p";
  const error = walletError ?? (said && !said.ok ? said.text : null);

  // 다른 화면으로 가면 앞 화면에서 받은 답은 지운다.
  React.useEffect(() => setSaid(null), [path]);
  // 실패 한 줄은 저절로 사라진다. 눌러도 닫힌다.
  React.useEffect(() => {
    if (!walletError && !said) return;
    const timer = setTimeout(() => {
      clearWalletError();
      setSaid(null);
    }, 12_000);
    return () => clearTimeout(timer);
  }, [walletError, said, clearWalletError]);

  return (
    <header>
      <div className={s.bar}>
        <Name className={s.brand}><Link href={HOME}><VerexMark />Verex</Link></Name>
        <nav className={s.tabs} aria-label="Verex">
          {tabs.map((x) => <Link key={x.href} href={x.href} aria-current={x.on ? "page" : undefined}>{x.label}</Link>)}
        </nav>
        <div className={s.tools}>
          <FaucetButton say={setSaid} />
          <WalletPanel />
        </div>
      </div>
      {path === HOME && (
        <p className={s.lead}>
          {p("Jayverse의 예측 시장입니다. 앞으로 일어날 일에 예 또는 아니오를 사고파는 곳이고, 쓰는 돈은 모두 시험용 토큰입니다.",
            "The prediction market of Jayverse. You buy and sell Yes or No on things that have not happened yet. All money here is test tokens.")}
        </p>
      )}
      <Paused />
      <UnknownDelegate />
      {error && (
        <Note tone="err">{error} <button type="button" className={s.link} onClick={() => { clearWalletError(); setSaid(null); }}>{p("닫기", "Dismiss")}</button></Note>
      )}
      {!error && said?.ok && <Note tone="ok">{said.text}</Note>}
      {!error && connectHint && <Note>{connectHint}</Note>}
    </header>
  );
}

/// 시험용 jUSD 1,000 을 지금 지갑에. 답은 단추 아래가 아니라 say 로 넘기고, say 가 없으면 스스로 보인다.
export function FaucetButton({ say }: { say?: (x: Said | null) => void }) {
  const { p, t, isOwner, demoIndex, address, refresh } = useVerex();
  const [busy, setBusy] = React.useState(false);
  const [own, setOwn] = React.useState<Said | null>(null);
  const tell = say ?? setOwn;
  const target = demoIndex !== null ? { accountIndex: demoIndex } : isOwner && address ? { address } : null;
  const mint = async () => {
    if (!target) return;
    setBusy(true);
    tell(null);
    const r = await postFaucet(target);
    setBusy(false);
    if ("error" in r) return tell({ ok: false, text: r.error });
    tell({ ok: true, text: t("nav.faucetMinted", { address: shortAddress(r.address), jusd: r.jusd.toFixed(2) }) });
    await refresh();
  };
  return (
    <>
      <button
        type="button"
        className={`ghost ${s.small}`}
        disabled={busy || !target}
        title={target ? undefined : p("먼저 지갑을 연결하세요", "Connect a wallet first")}
        onClick={() => void mint()}
      >
        {busy ? p("받는 중…", "Sending…") : p("시험용 jUSD 받기", "Get test jUSD")}
      </button>
      {own && <Note tone={own.ok ? "ok" : "err"}>{own.text}</Note>}
    </>
  );
}

/// 거래가 멈춰 있다는 안내. /config 가 그렇다고 말할 때만 나온다.
function Paused() {
  const { config, t } = useVerex();
  const pause = tradingPause(config);
  if (!pause) return null;
  const names = pause.missing.map((m) => (m.address ? `${m.name} (${shortAddress(m.address)})` : m.name)).join(", ");
  return (
    <div className={`${s.note} ${s.warnNote}`} role="status" data-verex-paused>
      <p><strong>{t("preflight.title")}</strong> {t(pause.unanswered ? "preflight.unanswered" : "preflight.body")}</p>
      {names && <p className={s.muted}>{t(pause.unanswered ? "preflight.unchecked" : "preflight.missing", { list: names })}</p>}
    </div>
  );
}

/// 지갑이 Verex 가 모르는 컨트랙트에 위임돼 있으면 매수 주문이 거절된다. 미리 말한다.
function UnknownDelegate() {
  const { smartStatus, tradingAccount, t } = useVerex();
  if (smartStatus !== "unknown-delegate" || !tradingAccount) return null;
  return (
    <div className={`${s.note} ${s.warnNote}`} role="status">
      <p>{t("wallet.unknownDelegate", { delegate: tradingAccount.delegate ?? "?" })}</p>
    </div>
  );
}
