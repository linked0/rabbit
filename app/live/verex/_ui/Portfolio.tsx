"use client";

// 포트폴리오: 지금 지갑의 잔고, 포지션, 손익, 걸어 둔 주문, 거래 내역, 그리고 끝난 마켓의 정산 (2026-12-20).
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { getPendingRedeems, getWalletHistory, postRedeem, type HistoryRow, type Position } from "@verex/wallet/api";
import { accountKey, actionErrorText, canSignFor, kindLabelKey } from "@verex/wallet/wallet-kinds/types";
import { useVerex } from "./Provider";
import { CopyText, Down, Note, Settlement, Sk, When } from "./bits";
import { cents, money, signedMoney, signOf } from "./format";
import s from "./verex.module.css";

const OpenOrders = dynamic(() => import("./OpenOrders"), { ssr: false });
const SIDE = { BUY: "portfolio.sideBuy", SELL: "portfolio.sideSell", REDEEM: "portfolio.sideRedeem" } as const;

export default function Portfolio() {
  const { wallet, apiDown, config, t, p, setWalletOpen, address, demoIndex } = useVerex();
  const down = apiDown && !config;
  return (
    <>
      <h1 className={s.title}>{t("portfolio.title")}</h1>
      {down ? <Down /> : wallet.kind === "none" ? (
        <div className={`panel ${s.down}`}>
          <p>{p("지갑을 연결하면 잔고와 포지션이 여기에 보입니다.", "Connect a wallet to see your balance and positions here.")}</p>
          <button type="button" onClick={() => setWalletOpen(true)}>{p("지갑 연결", "Connect wallet")}</button>
        </div>
      ) : <Of key={demoIndex ?? address ?? ""} target={demoIndex ?? address} />}
    </>
  );
}

/// 지갑 하나의 포트폴리오. 지갑을 바꾸면 새로 시작하므로, 떠난 지갑에서 끝난 일이 새 지갑 아래에 보이지 않는다.
function Of({ target }: { target: number | string | null }) {
  const { summary, refresh, loading, isOwner, demoIndex, provider, owner, tradingAccount, t, p, intl } = useVerex();
  const acctKey = accountKey(tradingAccount);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const account = React.useMemo(() => tradingAccount, [acctKey]);
  const canSign = canSignFor(owner, provider) && account !== null;

  const [history, setHistory] = React.useState<HistoryRow[] | null>(null);
  const [redeeming, setRedeeming] = React.useState<{ slug: string; mining: boolean } | null>(null);
  /// slug → 진행 중인 정산. 페이지를 떠났다 와도 서버가 기억한다.
  const [jobs, setJobs] = React.useState<Record<string, string>>({});
  const [done, setDone] = React.useState<{ slug: string; jusd: number; done: boolean } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const alive = React.useRef(true);
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadHistory = React.useCallback(async () => {
    if (target === null) return;
    const rows = await getWalletHistory(target);
    if (alive.current) setHistory(rows);
  }, [target]);
  React.useEffect(() => void loadHistory(), [loadHistory]);
  React.useEffect(() => {
    if (demoIndex === null) return;
    void getPendingRedeems(demoIndex).then((rows) => alive.current && setJobs(Object.fromEntries(rows.map((r) => [r.slug, r.jobId]))));
  }, [demoIndex]);

  const reload = async () => {
    await refresh();
    await loadHistory();
  };

  const redeem = async (q: Position) => {
    setRedeeming({ slug: q.slug, mining: false });
    setError(null);
    setDone(null);
    try {
      if (demoIndex !== null) {
        const r = await postRedeem({ slug: q.slug, accountIndex: demoIndex });
        setDone({ slug: q.slug, jusd: r.expectedJusd, done: false });
        setJobs((m) => ({ ...m, [q.slug]: r.jobId }));
        return;
      }
      if (!canSign || !owner || !account) return;
      // 서명하는 코드는 정산을 누른 다음에 내려받는다.
      const kinds = await import("@verex/wallet/wallet-kinds");
      const ctx = await kinds.kindContext({ owner, provider, tradingAccount: account });
      const r = await kinds.adapterFor(account, kinds.capabilitiesFor(owner)).redeem(ctx, {
        slug: q.slug,
        onSent: () => setRedeeming({ slug: q.slug, mining: true }),
      });
      if (r.recorded) setDone({ slug: q.slug, jusd: r.jusdReceived, done: true });
      else setError(t("portfolio.redeemUnrecorded", { tx: `${r.txHash.slice(0, 10)}…` }));
    } catch (e) {
      setError(isOwner ? actionErrorText(e, t) : e instanceof Error && e.message ? e.message : t("portfolio.redeemError"));
    } finally {
      setRedeeming(null);
      // 실패한 뒤에도 다시 읽는다. 낡은 줄이 0원짜리 정산을 계속 권하면 안 된다.
      if (isOwner && alive.current) await reload();
    }
  };
  const settled = (slug: string) => async (status: "CONFIRMED" | "FAILED") => {
    if (status === "CONFIRMED") setDone((d) => (d?.slug === slug ? { ...d, done: true } : d));
    else setError(t("portfolio.redeemFailedOnChain", { slug }));
    setJobs(({ [slug]: _, ...rest }) => rest);
    await reload();
  };

  const busy = loading || history === null;
  const positions = summary?.positions ?? [];
  const value = positions.reduce((a, q) => a + q.value, 0);
  const open = positions.reduce((a, q) => a + q.pnl, 0);
  const realized = (history ?? []).reduce((a, h) => a + (h.realizedPnl ?? 0), 0);
  const gain = (v: number) => [s.noText, undefined, s.yesText][signOf(v) + 1];
  const label = kindLabelKey(account);

  return (
    <>
      <p className={s.meta}>
        {summary?.address ? <CopyText text={summary.address} /> : <Sk />}
        {isOwner && label && <span className={s.badge}>{t(label)}</span>}
        {isOwner && owner && summary?.address && owner.address.toLowerCase() !== summary.address.toLowerCase() && <span>{t("wallet.owner")} <CopyText text={owner.address} short={`${owner.address.slice(0, 6)}…${owner.address.slice(-4)}`} /></span>}
      </p>
      <div className={s.stats}>
        <div className={s.stat}><span>{demoIndex !== null ? t("portfolio.walletBalance", { wallet: t("nav.demoWallet", { n: demoIndex }) }) : t("portfolio.externalWalletBalance")}</span><b data-verex-balance>{summary ? money(summary.jusd, intl) : loading ? <Sk /> : "—"}</b></div>
        <div className={s.stat}><span>{t("portfolio.positionsValue")}</span><b>{busy ? <Sk /> : money(value, intl)}</b></div>
        <div className={s.stat}><span>{t("portfolio.openPnl")}</span><b className={busy ? undefined : gain(open)}>{busy ? <Sk /> : signedMoney(open, intl)}</b></div>
        <div className={s.stat}><span>{t("portfolio.realizedPnl")}</span><b className={busy ? undefined : gain(realized)}>{busy ? <Sk /> : signedMoney(realized, intl)}</b></div>
      </div>
      {done && <Note tone="ok">{t(done.done ? "portfolio.toastRedeemed" : "portfolio.toastRedeeming", { slug: done.slug, amount: money(done.jusd, intl) })}</Note>}
      {error && <Note tone="err">{error}</Note>}

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>{t("portfolio.positions")}</h2>
        {loading ? <Sk block /> : positions.length === 0 ? (
          <p className={s.fine} style={{ margin: 0 }}>
            {t("portfolio.noPositionsPre")}<Link href="/live/verex">{t("portfolio.noPositionsLink")}</Link>{t("portfolio.noPositionsPost")}
          </p>
        ) : (
          <ul className={s.rows} data-verex-positions>
            {positions.map((q) => {
              const over = q.marketStatus === "RESOLVED";
              const mine = redeeming?.slug === q.slug;
              return (
                <li key={`${q.slug}-${q.outcome}`}>
                  <div className={s.grow}>
                    <Link href={`/live/verex/market/${q.slug}`}>{q.title}</Link>
                    <div className={s.muted}>
                      <strong className={q.outcome === "Yes" ? s.yesText : s.noText}>{q.outcome}</strong> {t("portfolio.tokensAt", { n: q.tokens.toFixed(1), price: cents(q.price) })}{" "}
                      {over && <span className={`${s.badge} ${q.won === null ? "" : q.won ? s.badgeYes : s.badgeNo}`}>{t(q.won === null ? "market.split" : q.won ? "portfolio.won" : "portfolio.lost")}</span>}
                    </div>
                  </div>
                  <div className={s.num} style={{ textAlign: "right" }}>
                    <strong>{money(q.value, intl)}</strong> <span className={gain(q.pnl)}>{signedMoney(q.pnl, intl)}</span>
                    <div className={s.muted}>{t("portfolio.cost", { amount: money(q.costBasis, intl) })}</div>
                  </div>
                  {over && jobs[q.slug] ? <Settlement jobId={jobs[q.slug]} onSettled={(st) => void settled(q.slug)(st)} />
                    // 내 지갑은 돈이 나오는 줄에만. 진 쪽만 정산하면 0원을 받고 가스만 든다.
                    : over && (!isOwner || q.price > 0) && (
                      <button type="button" className={s.small} disabled={redeeming !== null || (isOwner && !canSign)} onClick={() => void redeem(q)}>
                        {t(!mine ? "portfolio.redeem" : isOwner && !redeeming.mining ? "portfolio.redeemSign" : "portfolio.redeeming")}
                      </button>
                    )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isOwner && <section className="panel" style={{ marginTop: 16 }}><OpenOrders onChanged={() => void refresh()} /></section>}

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>{t("portfolio.activity")}</h2>
        {history === null ? <Sk block /> : history.length === 0 ? <p className={s.fine} style={{ margin: 0 }}>{t("portfolio.noActivity")}</p> : (
          <ul className={s.rows}>
            {history.map((h) => (
              <li key={h.id}>
                <span className={`${s.badge} ${h.side === "BUY" ? s.badgeYes : h.side === "SELL" ? s.badgeNo : ""}`}>{t(SIDE[h.side])}</span>
                <div className={s.grow}>
                  <Link href={`/live/verex/market/${h.marketSlug}`}>{h.marketTitle}</Link>
                  <div className={s.muted}>
                    {t("portfolio.historyAmount", { n: h.tokenAmount.toFixed(1), outcome: h.outcome, price: cents(h.price) })} · <When at={h.createdAt} />
                    {h.settlement === "PENDING" && <> · {t("portfolio.settling")}</>}
                    {h.settlement === "FAILED" && <span className={s.noText}> · {t("portfolio.reverted")}</span>}
                  </div>
                </div>
                <div className={s.num} style={{ textAlign: "right" }}>
                  {h.side === "BUY" ? "−" : "+"}{money(h.jusdAmount, intl)}
                  {h.side === "REDEEM" && h.realizedPnl !== undefined && (
                    <div className={gain(h.realizedPnl)} title={t("portfolio.pnlFormula", { redeemed: money(h.jusdAmount, intl), cost: money(h.jusdAmount - h.realizedPnl, intl), pnl: signedMoney(h.realizedPnl, intl) })}>
                      {t("portfolio.realizedPnl")} {signedMoney(h.realizedPnl, intl)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className={s.fine}>{p("숫자는 모두 시험용 토큰입니다.", "All amounts are test tokens.")}</p>
    </>
  );
}
