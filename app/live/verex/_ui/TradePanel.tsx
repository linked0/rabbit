"use client";

// 마켓 오른쪽의 거래판 (2026-12-20). 결과가 났으면 결과를, 지갑이 없으면 연결을, 시험 계좌면 시장가를, 내 지갑이면 서명하는 지정가를 보인다.
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { postTrade, type Market, type TradeResult } from "@verex/wallet/api";
import { tradingPause } from "@verex/wallet/preflight";
import { useVerex } from "./Provider";
import { Note, Settlement, Sk } from "./bits";
import { cents, dayOf, sideOf, tradingClosed, winnerOf } from "./format";
import s from "./verex.module.css";

// 서명하는 코드는 내 지갑을 고른 방문자만 내려받는다.
const ExternalTrade = dynamic(() => import("./ExternalTrade"), { ssr: false, loading: () => <section className="panel"><Sk block /></section> });

export type Side = "BUY" | "SELL";
export type Label = "Yes" | "No";

export default function TradePanel({ market }: { market: Market }) {
  const { wallet, demoIndex, owner, tradeFrom, t, p, demoAllowed, setWalletOpen } = useVerex();
  const blocked = useBlocked(market);

  if (market.status === "RESOLVED") {
    const winner = winnerOf(market);
    return (
      <section className="panel">
        <h2>✓ {t("market.resolvedTitle")}</h2>
        <p style={{ margin: 0, fontSize: 14 }}>
          {t("market.finalOutcome")} <strong className={winner ? (winner.label === "Yes" ? s.yesText : s.noText) : undefined}>{winner?.label ?? t("market.split")}</strong>
        </p>
        <p className={s.fine}>
          {t(winner ? "market.redeemPre" : "market.redeemPreSplit")}
          <Link href="/live/verex/portfolio">{t("market.portfolio")}</Link>
          {t("market.redeemPost")}
        </p>
      </section>
    );
  }
  if (wallet.kind === "none") {
    return (
      <section className="panel" data-verex-trade="none">
        <h2>{t("market.trade")}</h2>
        <div className={s.sides}>
          {(["Yes", "No"] as const).map((l) => <span key={l} className={l === "Yes" ? s.yes : s.no}>{l} {cents(sideOf(market, l)?.price ?? 0)}</span>)}
        </div>
        {blocked ? <Note tone="warn">{blocked}</Note> : <><p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>
          {demoAllowed
            ? p("거래하려면 지갑을 고르세요. 이 컴퓨터에서는 데모 지갑으로 바로 해 볼 수도 있습니다.", "Pick a wallet to trade. On this computer you can also use a demo wallet right away.")
            : p("거래하려면 지갑을 연결하세요. 시험용 jUSD는 위의 버튼으로 받습니다.", "Connect a wallet to trade. The button above gives you test jUSD.")}
        </p>
        <button
          type="button"
          className={s.submit}
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            setWalletOpen(true);
          }}
        >
          {p("지갑 연결", "Connect wallet")}
        </button></>}
      </section>
    );
  }
  // 지갑을 바꾸면 새 판으로 시작한다. 떠난 지갑의 주문이 끝나며 남긴 결과나 오류가 새 지갑 아래에 보이면 안 된다.
  if (demoIndex !== null) return <DemoTrade key={demoIndex} market={market} index={demoIndex} />;
  return <ExternalTrade key={`${owner?.kind === "provider" ? owner.rdns : "local"}|${owner?.address}|${tradeFrom}`} market={market} />;
}

// ── 두 거래판이 함께 쓰는 조각 ──

export function TradeHead({ side, onSide }: { side: Side; onSide: (side: Side) => void }) {
  const { t } = useVerex();
  return (
    <div className={s.head}>
      <h2 className={s.panelTitle}>{t("market.trade")}</h2>
      <div className={s.seg}>
        <button type="button" aria-pressed={side === "BUY"} onClick={() => onSide("BUY")}>{t("market.buy")}</button>
        <button type="button" aria-pressed={side === "SELL"} onClick={() => onSide("SELL")}>{t("market.sell")}</button>
      </div>
    </div>
  );
}

export function Outcomes({ market, value, onPick }: { market: Market; value: Label; onPick: (label: Label) => void }) {
  return (
    <div className={s.sides}>
      {(["Yes", "No"] as const).map((l) => (
        <button key={l} type="button" className={l === "Yes" ? s.sideYes : s.sideNo} aria-pressed={value === l} onClick={() => onPick(l)}>
          {l} {cents(sideOf(market, l)?.price ?? 0)}
        </button>
      ))}
    </div>
  );
}

/// 거래를 받을 수 없는 까닭. 없으면 null.
export function useBlocked(market: Market): string | null {
  const { config, t, intl } = useVerex();
  const pause = tradingPause(config);
  if (pause) return `${t("preflight.title")} ${t(pause.unanswered ? "preflight.unanswered" : "preflight.body")}`;
  if (tradingClosed(market)) return t("market.closedNote", { date: dayOf(market.closesAt!, intl) });
  return null;
}

function DemoTrade({ market, index }: { market: Market; index: number }) {
  const router = useRouter();
  const { summary, refresh, t, intl } = useVerex();
  const [side, setSide] = React.useState<Side>("BUY");
  const [outcome, setOutcome] = React.useState<Label>("Yes");
  const [amount, setAmount] = React.useState("10");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<TradeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const blocked = useBlocked(market);

  const price = Number(sideOf(market, outcome)?.price ?? 0.5);
  const amt = Number(amount) || 0;
  // 사면 금액이 jUSD, 팔면 토큰의 수다.
  const tokens = price > 0 ? amt / price : 0;
  const held = summary?.positions.find((q) => q.slug === market.slug && q.outcome === outcome)?.tokens ?? 0;

  const submit = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await postTrade({ slug: market.slug, outcome, side, amount: amt, accountIndex: index }));
      await refresh();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("market.tradeFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" data-verex-trade="demo">
      <TradeHead side={side} onSide={setSide} />
      <Outcomes market={market} value={outcome} onPick={setOutcome} />
      <label className={s.field}>
        {side === "BUY" ? t("market.amountJusd") : t("market.tokensToSell", { outcome })}
        <input type="number" min="0" step="1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <div className={s.quick}>
        {(side === "BUY" ? [10, 25, 50, 100] : [10, 50, 100]).map((v) => <button key={v} type="button" onClick={() => setAmount(String(v))}>{v}</button>)}
        {side === "SELL" && held > 0 && <button type="button" onClick={() => setAmount(String(Math.floor(held)))}>{t("market.max")}</button>}
      </div>
      <hr className={s.sep} />
      <div className={s.kv}><span>{t("market.priceLabel")}</span><span>{cents(price)}</span></div>
      {side === "BUY" ? (
        <>
          <div className={s.kv}><span>{t("market.estTokens", { outcome })}</span><span>{tokens.toFixed(2)}</span></div>
          <div className={`${s.kv} ${s.strong}`}><span>{t("market.payoutIfWins", { outcome })}</span><span className={s.yesText}>${tokens.toFixed(2)}</span></div>
        </>
      ) : (
        <>
          <div className={s.kv}><span>{t("market.youHold")}</span><span>{held.toFixed(2)}</span></div>
          <div className={`${s.kv} ${s.strong}`}><span>{t("market.youReceive")}</span><span>${(amt * price).toFixed(2)}</span></div>
        </>
      )}
      <button type="button" className={s.submit} disabled={busy || amt <= 0 || blocked !== null} onClick={() => void submit()}>
        {busy ? t("market.matching") : t(side === "BUY" ? "market.buyOutcome" : "market.sellOutcome", { outcome })}
      </button>
      {blocked && <Note tone="warn">{blocked}</Note>}
      {result && (
        <Note tone="ok">
          <p><strong>
            {t("market.filledLine", { side: t(result.side === "BUY" ? "market.buy" : "market.sell"), tokens: result.tokenAmount.toFixed(2), outcome: result.outcome, jusd: result.jusdAmount.toFixed(2) })}
            {result.price != null && t("market.avgPrice", { price: Math.round(result.price * 100) })}
          </strong></p>
          {result.jobId && <p><Settlement jobId={result.jobId} onSettled={() => void refresh()} /></p>}
          {result.faucetMinted && <p className={s.muted}>{t("market.faucetTopUp")}</p>}
        </Note>
      )}
      {error && <Note tone="err">{error}</Note>}
      <p className={s.fine}>
        {t("market.tradeNote")} {t("nav.demoWallet", { n: index })}
        {summary && ` · $${summary.jusd.toLocaleString(intl, { maximumFractionDigits: 0 })} jUSD`}
      </p>
    </section>
  );
}
