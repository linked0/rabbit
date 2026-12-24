"use client";

// 결과를 정하는 판 (2026-12-24). 연결한 지갑이 Verex 의 운영자일 때만 보인다.
// 누르면 지갑이 마켓과 결과가 적힌 글에 서명하고, 우리 서버가 그 서명을 확인한 뒤에 Verex 로 넘긴다 (lib/verex-resolve.ts).
// 여기서 숨기는 것은 화면일 뿐이고, 막는 일은 서버가 한다.
import * as React from "react";
import { useRouter } from "next/navigation";
import { stringToHex } from "viem";
import type { Market } from "@verex/wallet/api";
import { RESOLVE_WINDOW_S, resolveMessage, type Side } from "@/lib/verex-resolve";
import { useVerex } from "./Provider";
import { Note, Settlement } from "./bits";
import { dayOf, tradingClosed } from "./format";
import s from "./verex.module.css";

type Done = { jobId: string; said: string; failed: boolean };

/// 마켓이 정해진 뒤에도 정산 줄이 남도록, 거래판과 따로 화면에 놓는다. 묶음에서는 고른 답이 바뀌어도 같은 판이다.
export default function Resolve({ market }: { market: Market }) {
  const router = useRouter();
  const { owner, provider, config, refresh, p, intl } = useVerex();
  const [asking, setAsking] = React.useState<{ slug: string; outcome: Side } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<Done | null>(null);

  const operator = (config as { operator?: string | null } | null)?.operator;
  const isOperator = !!owner && !!operator && owner.address.toLowerCase() === operator.toLowerCase();
  const open = market.status === "OPEN" && market.oracleType !== "UMA" && (!done || done.failed);
  if (!config || !isOperator || (!open && !done)) return null;

  const inGroup = !!market.groupId;
  const answer = market.groupLabel ?? market.title;
  const outcome = asking?.slug === market.slug ? asking.outcome : null;

  const pick = (o: Side | null) => {
    setAsking(o && { slug: market.slug, outcome: o });
    setError(null);
  };

  const sign = async (o: Side) => {
    setBusy(true);
    setError(null);
    try {
      const deadline = Math.floor(Date.now() / 1000) + RESOLVE_WINDOW_S;
      const message = resolveMessage({ site: window.location.host, chainId: config.chainId, market, outcome: o, deadline });
      let signature: unknown;
      if (owner.kind === "provider") {
        if (!provider) throw new Error(p("지갑이 아직 연결되지 않았습니다.", "The wallet is not connected yet."));
        signature = await provider.request({ method: "personal_sign", params: [stringToHex(message), owner.address] });
      } else {
        const account = await (await import("@verex/wallet/local-wallet")).localAccount();
        signature = await account?.signMessage({ message });
      }
      const res = await fetch("/api/verex/operator/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: market.slug, outcome: o, deadline, signature }),
      });
      const r = await res.json().catch(() => null) as { jobId?: string; error?: string } | null;
      if (!res.ok || !r?.jobId) throw new Error(r?.error ?? p("결과를 확정하지 못했습니다.", "The market was not resolved."));
      setDone({ jobId: r.jobId, said: inGroup ? answer : o, failed: false });
      setAsking(null);
      void refresh();
      router.refresh();
    } catch (e) {
      const { code, message } = (e ?? {}) as { code?: number; message?: string };
      setError(code === 4001 ? p("지갑에서 서명을 취소했습니다. 바뀐 것은 없습니다.", "You cancelled the signature. Nothing changed.") : message || p("결과를 확정하지 못했습니다.", "The market was not resolved."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel" data-verex-resolve>
      <h2>{p("결과 확정 (운영자)", "Resolve (operator)")}</h2>
      {open && (
        <>
          <p style={{ margin: "0 0 14px", fontSize: 13.5, lineHeight: 1.6 }}>
            {inGroup
              ? p("당첨된 답 하나를 정하면 나머지는 모두 No가 됩니다. 되돌릴 수 없고, 이 묶음의 미체결 주문은 모두 취소됩니다.", "Pick the one answer that won, and every other answer becomes No. This can't be undone, and it cancels every open order in the group.")
              : p("되돌릴 수 없고, 이 마켓의 미체결 주문은 모두 취소됩니다.", "This can't be undone, and it cancels every open order on this market.")}
            {market.closesAt && !tradingClosed(market) && ` ${p(`마감은 ${dayOf(market.closesAt, intl)}이지만, 지금 확정하면 거래도 바로 끝납니다.`, `Trading is open until ${dayOf(market.closesAt, intl)}, and resolving now ends it early.`)}`}
          </p>
          {outcome ? (
            <>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
                {p("확정할 결과", "Final result")}: <strong className={outcome === "Yes" ? s.yesText : s.noText}>{inGroup ? answer : outcome}</strong>
              </p>
              <button type="button" className={s.submit} disabled={busy} onClick={() => void sign(outcome)}>
                {busy ? p("지갑에서 서명하세요…", "Sign in your wallet…") : p("서명하고 확정", "Sign & resolve")}
              </button>
              <button type="button" className="ghost" style={{ width: "100%", marginTop: 8 }} disabled={busy} onClick={() => pick(null)}>{p("취소", "Cancel")}</button>
            </>
          ) : inGroup ? (
            <button type="button" className={s.submit} style={{ marginTop: 0 }} onClick={() => pick("Yes")}>{p(`당첨으로 확정: ${answer}`, `Resolve as winner: ${answer}`)}</button>
          ) : (
            <div className={s.sides} style={{ marginBottom: 0 }}>
              <button type="button" className={s.sideYes} onClick={() => pick("Yes")}>{p("Yes로 확정", "Resolve Yes")}</button>
              <button type="button" className={s.sideNo} onClick={() => pick("No")}>{p("No로 확정", "Resolve No")}</button>
            </div>
          )}
        </>
      )}
      {error && <Note tone="err">{error}</Note>}
      {done && (
        <Note tone={done.failed ? "err" : "ok"}>
          <p>{done.failed
            ? p("체인에 기록하지 못해 마켓이 다시 열렸습니다.", "It could not be written on the chain, so the market is open again.")
            : <>{p("확정한 결과", "Resolved as")}: <strong>{done.said}</strong></>}</p>
          <p><Settlement key={done.jobId} jobId={done.jobId} onSettled={(status) => {
            if (status === "FAILED") setDone((d) => d && { ...d, failed: true });
            void refresh();
            router.refresh();
          }} /></p>
        </Note>
      )}
    </section>
  );
}
