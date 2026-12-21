"use client";

// 충전 (2026-12-20). 누구나 쓰는 길은 시험용 jUSD 를 바로 받는 단추이고, 카드(Stripe 시험 모드)는 시험 계좌에서만 된다.
// jUSD 를 만드는 것은 이 화면이 아니라 Stripe 의 알림을 받은 Verex API 다. ?funded=success 로 돌아오면 잠시 다시 읽을 뿐이다.
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getFundingBalance, getFundingLedger, postFundingCheckout, type FundingBalance, type LedgerRow } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import { Down, Note, Sk, Tx, When } from "./bits";
import { money } from "./format";
import { FaucetButton } from "./Shell";
import s from "./verex.module.css";

export default function Funding() {
  const { t, p, intl, wallet, summary, loading, demoIndex, apiDown, config, setWalletOpen } = useVerex();
  const router = useRouter();
  const params = useSearchParams();
  const [back, setBack] = React.useState<"success" | "cancel" | null>(null);
  // 카드 결제에서 돌아온 표시. 한 번 읽고 주소에서 지운다.
  React.useEffect(() => {
    const funded = params.get("funded");
    if (funded !== "success" && funded !== "cancel") return;
    setBack(funded);
    router.replace("/live/verex/funding");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <h1 className={s.title}>{t("funding.title")}</h1>
      {back === "success" && <Note tone="ok">{t("funding.success")}</Note>}
      {back === "cancel" && <Note>{t("funding.cancelled")}</Note>}
      {apiDown && !config ? <Down /> : wallet.kind === "none" ? (
        <div className={`panel ${s.down}`}>
          <p>{p("시험용 jUSD를 받을 지갑을 먼저 연결하세요.", "Connect the wallet that should receive the test jUSD first.")}</p>
          <button type="button" onClick={() => setWalletOpen(true)}>{p("지갑 연결", "Connect wallet")}</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16, maxWidth: 640, marginTop: 16 }}>
          <section className="panel">
            <h2>{t("funding.balanceTitle")}</h2>
            <b className={s.num} style={{ fontSize: 26 }}>{summary ? money(summary.jusd, intl) : loading ? <Sk /> : "—"}</b>
            <p className={s.fine}>{p("버튼을 누르면 시험용 jUSD 1,000개가 이 지갑으로 옵니다. 무료이고 실제 가치는 없습니다.", "The button sends 1,000 test jUSD to this wallet. It is free and has no real value.")}</p>
            <div style={{ marginTop: 12 }}><FaucetButton /></div>
          </section>
          {demoIndex !== null ? <Card key={demoIndex} index={demoIndex} polling={back === "success"} /> : (
            <p className={s.fine} style={{ margin: 0 }}>{p("카드 충전은 Verex의 데모 지갑에서만 됩니다.", "Card funding only works for Verex's own demo wallets.")}</p>
          )}
        </div>
      )}
    </>
  );
}

function Card({ index, polling }: { index: number; polling: boolean }) {
  const { t, intl, refresh } = useVerex();
  const [amount, setAmount] = React.useState("20");
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [balance, setBalance] = React.useState<FundingBalance | null>(null);
  const [ledger, setLedger] = React.useState<LedgerRow[] | null>(null);

  const load = React.useCallback(async () => {
    const [b, l] = await Promise.all([getFundingBalance(index), getFundingLedger(index)]);
    setBalance(b);
    setLedger(l);
  }, [index]);
  React.useEffect(() => void load(), [load]);
  // 돌아온 직후에는 발행이 아직일 수 있다. 20초 동안만 다시 읽는다.
  React.useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => void load().then(refresh), 2_000);
    const stop = setTimeout(() => clearInterval(timer), 20_000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [polling, load, refresh]);

  const usd = Number(amount);
  const valid = Number.isFinite(usd) && usd >= 1 && usd <= 1000;
  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      window.location.href = (await postFundingCheckout({ accountIndex: index, amount: usd })).url;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPaying(false);
    }
  };

  return (
    <>
      <section className="panel">
        <h2>{t("funding.pay")}</h2>
        <label className={s.field}>
          {t("funding.amountLabel")}
          <input type="number" min={1} max={1000} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <div className={s.quick}>{[10, 20, 50].map((v) => <button key={v} type="button" onClick={() => setAmount(String(v))}>${v}</button>)}</div>
        <p className={s.fine}>{t("funding.custody")}</p>
        <button type="button" className={s.submit} disabled={!valid || paying} onClick={() => void pay()}>{paying ? t("funding.paying") : `${t("funding.pay")}${valid ? ` · $${usd}` : ""}`}</button>
        {error && <Note tone="err">{error}</Note>}
        <p className={s.fine}>{t("funding.testCardHint")}</p>
      </section>
      <section className="panel">
        <h2>{t("funding.ledgerTitle")}</h2>
        {balance && balance.pending > 0 && <p className={s.fine}>{t("funding.pending", { amount: money(balance.pending, intl) })}</p>}
        {ledger === null ? <Sk block /> : ledger.length === 0 ? <p className={s.fine} style={{ margin: 0 }}>{t("funding.ledgerEmpty")}</p> : (
          <ul className={s.rows}>
            {ledger.map((r) => (
              <li key={r.id}>
                <strong className={`${s.yesText} ${s.num}`}>+{money(r.amount, intl)}</strong>
                <span className={s.grow}>{r.txHash ? <Tx hash={r.txHash} /> : <span className={s.muted}>{t(r.settledAt ? "funding.minting" : "funding.mintQueued")}</span>}</span>
                <span className={s.muted}><When at={r.createdAt} /></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
