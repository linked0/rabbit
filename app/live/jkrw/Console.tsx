"use client";

// jKRW 테스트 페이지의 본문 (2026-12-19): 준비금, 지갑 셋, 서명하고 보내는 패널, 전송 목록, 서버들이 남긴 기록. 오른쪽은 시나리오.
import Link from "next/link";
import DemoScenarios from "../_demo/DemoScenarios";
import { useDemo } from "../_demo/useDemo";
import { JKRW_SCENARIOS, WALLETS } from "@/lib/jkrw-scenarios";
import type { JkrwState } from "@/lib/jkrw-state";
import { AuditTable, Missing, ReservePanel, short, useWords, won } from "./parts";
import Wallet from "./Wallet";

const LINK = { textDecoration: "underline", textUnderlineOffset: 2 } as const;

export default function Console() {
  const { t } = useWords();
  const { state, error, reload } = useDemo<JkrwState | { missing: string }>("/api/jkrw/state", 5000);
  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        {error && <p className="err" style={{ overflowWrap: "anywhere" }}>{t("상태를 읽지 못했습니다.", "The state couldn't be read.")} ({error})</p>}
        {state && ("missing" in state ? <Missing code={state.missing} /> : <Live s={state} reload={reload} />)}
      </div>
      <DemoScenarios scenarios={JKRW_SCENARIOS} api="/api/jkrw" onDone={reload} />
    </div>
  );
}

function Live({ s, reload }: { s: JkrwState; reload: () => Promise<void> }) {
  const { t, tx, say, who, clock } = useWords();
  const waiting = s.mintsWaiting + s.reviewsWaiting;
  return (
    <>
      <ReservePanel s={s} title={t("준비금", "Reserve")}>
        <p style={{ margin: "16px 0 0", fontSize: 13, display: "flex", flexWrap: "wrap", gap: "6px 16px" }}>
          <Link href="/live/jkrw/reserve" style={LINK}>{t("준비금 공시 페이지", "Reserve disclosure page")}</Link>
          <Link href="/live/jkrw/console" style={LINK}>{t("운영 콘솔 (소유자만)", "Operations console (owner only)")}</Link>
          {waiting > 0 && <span className="sub" style={{ margin: 0, fontSize: 13 }}>{t(`운영자를 기다리는 일: 발행 ${s.mintsWaiting}건, 검토 ${s.reviewsWaiting}건`, `Waiting for the operator: ${s.mintsWaiting} to mint, ${s.reviewsWaiting} to review`)}</span>}
        </p>
      </ReservePanel>

      <div className="panel">
        <h2>{t("데모 사용자 셋", "Three demo users")}</h2>
        <table className="jv-table" style={{ fontSize: 13 }}>
          <thead><tr><th style={{ width: "36%" }} /><th>jKRW</th><th>{t("은행의 원화", "Won at the bank")}</th></tr></thead>
          <tbody>
            {s.wallets.map((w) => {
              const me = WALLETS.find((x) => x.address === w.address)!;
              return (
                <tr key={w.address}>
                  <td>
                    <strong>{tx(me.name)}</strong> <code style={{ fontSize: 11 }}>{short(w.address)}</code>
                    <span className="jv-sub">{me.knownForDays ? t(`가입한 지 ${me.knownForDays}일`, `customer for ${me.knownForDays} days`) : t("오늘 가입", "joined today")}{w.frozen && ` · ${t("동결됨", "frozen")}`}</span>
                  </td>
                  <td>{w.jkrw.toLocaleString("en-US")}</td>
                  <td>{won(w.won)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Wallet s={s} reload={reload} />

      <div className="panel">
        <h2>{t("최근 전송 요청", "Latest transfer requests")}</h2>
        {s.transfers.length === 0 ? <p className="sub" style={{ margin: 0, fontSize: 13 }}>{t("아직 없습니다.", "None yet.")}</p> : (
          <table className="jv-table" style={{ fontSize: 13, tableLayout: "fixed" }}>
            <thead><tr><th style={{ width: "40%" }}>{t("요청", "Request")}</th><th>{t("심사", "Screening")}</th><th>{t("결과", "Result")}</th></tr></thead>
            <tbody>
              {s.transfers.map((x) => (
                <tr key={x.id} style={{ overflowWrap: "anywhere" }}>
                  <td>{who(x.from, s.redemption)} → {who(x.to, s.redemption)}<span className="jv-sub">{won(x.amount)} · {clock(x.createdAt)}</span></td>
                  <td><strong>{x.verdict}</strong><span className="jv-sub">{say(x.rule)}</span></td>
                  <td style={{ color: x.status === "REFUSED" || x.status === "DENIED" ? "var(--red)" : undefined }}>
                    {say(x.status)}<span className="jv-sub">{x.reason ? say(x.reason) : x.txHash ? short(x.txHash) : ""}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>{t("서버들이 방금 한 일", "What the servers just did")}</h2>
        <p className="sub" style={{ margin: "0 0 8px", fontSize: 13 }}>
          {t("감사 기록의 마지막 열두 줄입니다. 기록마다 앞 기록의 해시를 담고 있어서, 하나를 고치면 거기서부터 맞지 않습니다.", "The last twelve lines of the audit log. Each record holds the hash of the one before it, so a changed record no longer fits from there on.")}
          {s.audit.anchor.seq > 0 && ` ${t(`#${s.audit.anchor.seq}의 해시는 체인에도 있습니다.`, `The hash of #${s.audit.anchor.seq} is also on the chain.`)}`}
        </p>
        <AuditTable records={s.records} redemption={s.redemption} />
      </div>
    </>
  );
}
