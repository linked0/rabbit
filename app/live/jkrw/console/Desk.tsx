"use client";

// 운영 콘솔의 본문 (2026-12-19). 모든 단추는 POST /api/jkrw/console {do, …} 하나로 간다.
import { useState } from "react";
import { ask, useDemo } from "../../_demo/useDemo";
import { WALLETS } from "@/lib/jkrw-scenarios";
import type { JkrwConsole } from "@/lib/jkrw-state";
import { AuditTable, Missing, ReservePanel, useWords, won } from "../parts";

type Verified = { ok: boolean; at?: number; why?: string; records: number; anchored: number };

export default function Desk() {
  const { t, tx, say, who, clock } = useWords();
  const { state: s, error, reload } = useDemo<JkrwConsole | { missing: string }>("/api/jkrw/console", 5000);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [verified, setVerified] = useState<Verified | null>(null);
  const [address, setAddress] = useState<string>(WALLETS[2].address);

  if (error) return <p className="err">{t("상태를 읽지 못했습니다.", "The state couldn't be read.")} ({error})</p>;
  if (!s) return null;
  if ("missing" in s) return <Missing code={s.missing} />;

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setFailed(null);
    const r = await ask<Verified>("/api/jkrw/console", body).catch((e) => { setFailed(e instanceof Error ? e.message : String(e)); return null; });
    setVerified(body.do === "verify" ? r : null);
    await reload();
    setBusy(false);
  }
  const button = (label: string, body: Record<string, unknown>, main = false) => (
    <button type="button" className={main ? undefined : "ghost"} disabled={busy} onClick={() => act(body)} style={{ fontSize: 12, padding: "5px 10px" }}>{label}</button>
  );
  const none = <p className="sub" style={{ margin: 0, fontSize: 13 }}>{t("기다리는 일이 없습니다.", "Nothing is waiting.")}</p>;
  const row = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } as const;
  const name = (a: string) => who(a, s.redemption);
  const edited = s.records.some((r) => r.edited);

  return (
    <>
      {failed && <p role="alert" className="err" style={{ overflowWrap: "anywhere" }}>{t("하지 못했습니다:", "That didn't go through:")} {say(failed)}</p>}
      <ReservePanel s={s} title={t("준비금과 오라클", "Reserve and oracle")} />

      <div className="panel">
        <h2>{t("발행 요청", "Mint requests")} · {s.mints.length}</h2>
        {s.mints.length === 0 ? none : (
          <table className="jv-table" style={{ fontSize: 13 }}>
            <thead><tr><th style={{ width: "40%" }}>{t("입금 참조 코드", "Deposit reference")}</th><th>{t("금액", "Amount")}</th><th /></tr></thead>
            <tbody>{s.mints.map((m) => (
              <tr key={m.ref}>
                <td><code>{m.ref}</code><span className="jv-sub">{name(m.wallet)} · {clock(m.createdAt)}</span></td>
                <td>{won(m.amount)}</td>
                <td>{button(t("승인하고 발행", "Approve and mint"), { do: "approve", ref: m.ref }, true)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>{t("검토를 기다리는 전송", "Transfers waiting for review")} · {s.reviews.length}</h2>
        {s.reviews.length === 0 ? none : (
          <table className="jv-table" style={{ fontSize: 13 }}>
            <thead><tr><th style={{ width: "40%" }}>{t("전송", "Transfer")}</th><th>{t("걸린 규칙", "Rule")}</th><th /></tr></thead>
            <tbody>{s.reviews.map((r) => (
              <tr key={r.id}>
                <td>{name(r.from)} → {name(r.to)}<span className="jv-sub">{won(r.amount)} · {clock(r.createdAt)}</span></td>
                <td>{say(r.rule)}</td>
                <td><div style={row}>{button(t("허용", "Allow"), { do: "allow", id: r.id }, true)}{button(t("거절", "Deny"), { do: "deny", id: r.id })}</div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>{t("동결과 제재 명단", "Freezing and the sanctions list")}</h2>
        <p className="sub" style={{ margin: "0 0 10px", fontSize: 13 }}>{t("동결은 컨트랙트에 남고, 그 주소는 보내지도 받지도 못합니다. 제재 명단은 심사가 읽는 가짜 명단입니다.", "A freeze is on the contract: the address can neither send nor receive. The sanctions list is made up, and the screening reads it.")}</p>
        <div style={row}>
          <input aria-label={t("주소", "Address")} value={address} onChange={(e) => setAddress(e.target.value)} list="jkrw-wallets" style={{ maxWidth: 400, fontSize: 12 }} />
          <datalist id="jkrw-wallets">{WALLETS.map((w) => <option key={w.address} value={w.address}>{tx(w.name)}</option>)}</datalist>
          {button(t("동결", "Freeze"), { do: "freeze", address })}
          {button(t("명단에 넣기", "Add to the list"), { do: "list", address })}
        </div>
        <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", fontSize: 13, display: "grid", gap: 8 }}>
          {s.frozen.map((a) => <li key={`f${a}`} style={row}><span>{t("동결됨", "Frozen")}: {name(a)}</span>{button(t("풀기", "Unfreeze"), { do: "unfreeze", address: a })}</li>)}
          {s.sanctions.map((a) => <li key={`s${a}`} style={row}><span>{t("명단에 있음", "On the list")}: {name(a)}</span>{button(t("빼기", "Remove"), { do: "unlist", address: a })}</li>)}
        </ul>
      </div>

      <div className="panel">
        <h2>{t("감사 기록", "Audit log")}</h2>
        <div style={row}>
          {button(t("검증", "Verify"), { do: "verify" }, true)}
          {edited && button(t("고친 기록 되돌리기", "Put the edited record back"), { do: "restore-records" })}
          <span role="status" style={{ fontSize: 13, color: verified ? (verified.ok ? "var(--green)" : "var(--red)") : "var(--muted)" }}>
            {!verified ? t(`체인의 기준 해시: #${s.audit.anchor.seq}`, `Reference on the chain: #${s.audit.anchor.seq}`)
              : verified.ok ? t(`기록 ${verified.records}개가 모두 맞고, 체인의 #${verified.anchored} 해시와도 같습니다.`, `All ${verified.records} records fit, and #${verified.anchored} matches the hash on the chain.`)
              : verified.why === "anchor" ? t(`#${verified.at}의 해시가 체인의 기준 해시와 다릅니다.`, `The hash of #${verified.at} differs from the reference on the chain.`)
              : verified.why === "missing" ? t(`기록 #${verified.at}이 없습니다.`, `Record #${verified.at} is missing.`)
              : t(`기록 #${verified.at}에서 맞지 않습니다. 그 기록이 바뀌었습니다.`, `It breaks at record #${verified.at}: that record was changed.`)}
          </span>
        </div>
        <div style={{ maxHeight: 520, overflowY: "auto", marginTop: 8 }}>
          <AuditTable records={s.records} redemption={s.redemption}
            button={(r) => !r.edited && <button type="button" className="jv-link" disabled={busy} onClick={() => act({ do: "edit-record", seq: r.seq })} style={{ fontSize: 11, fontWeight: 400, color: "var(--muted)" }}>{t("데모: 이 기록 고치기", "Demo: edit this record")}</button>} />
        </div>
      </div>

      <div className="panel">
        <h2>{t("데모 도우미", "Demo helpers")}</h2>
        <div style={row}>
          {s.bank.running ? button(t("은행 멈추기", "Stop the bank"), { do: "stop-bank" }) : button(t("은행 다시 켜기", "Start the bank again"), { do: "start-bank" }, true)}
          <span className="sub" style={{ margin: 0, fontSize: 13 }}>{t("멈추면 은행의 마지막 확인서를 61분 전 날짜로 올립니다. 한 시간을 기다리지 않고 피드를 오래된 값으로 만드는 방법입니다.", "Stopping posts the bank's last statement with a date 61 minutes back. That makes the feed stale without waiting an hour.")}</span>
        </div>
      </div>
    </>
  );
}
