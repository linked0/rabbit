"use client";

// 지갑 쪽 (2026-12-19). 잔고를 보고, 전송에 서명하고, 전송 API 로 보내고, 판정과 트랜잭션을 본다. 진짜 Jayverse Wallet 은 다른 저장소라
// 여기서는 이 패널이 대신한다. 서명한 뒤 금액을 바꿔 보낼 수 있다: 그러면 릴레이어가 거절한다.
import { useState } from "react";
import { ask } from "../_demo/useDemo";
import { WALLETS } from "@/lib/jkrw-scenarios";
import type { JkrwState } from "@/lib/jkrw-state";
import { short, useWords, won } from "./parts";

type Signed = { authorization: { from: string; to: string; value: string; validBefore: string; nonce: string }; signature: string };
type Answer = { verdict: string; rule: string; status: string; reason: string | null; txHash: string | null };
const WEI = 10n ** 18n;

export default function Wallet({ s, reload }: { s: JkrwState; reload: () => Promise<void> }) {
  const { t, tx, say, who } = useWords();
  const [from, setFrom] = useState<string>(WALLETS[0].address);
  const [to, setTo] = useState<string>(WALLETS[1].address);
  const [amount, setAmount] = useState("50000");
  const [signed, setSigned] = useState<Signed | null>(null);
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const me = s.wallets.find((w) => w.address === from)!;

  async function act(work: () => Promise<void>) {
    setBusy(true);
    setSaid(null);
    await work().catch((e) => setSaid({ text: say(e instanceof Error ? e.message : String(e)), bad: true }));
    await reload();
    setBusy(false);
  }
  const fresh = (set: () => void) => { set(); setSigned(null); setAnswer(null); setSaid(null); };

  const deposit = () => act(async () => {
    const { ref } = await ask<{ ref: string }>("/api/jkrw/deposit", { wallet: from, amount });
    setSaid({ text: t(`입금했습니다(${ref}). 운영자가 콘솔에서 승인하면 jKRW가 들어옵니다.`, `Deposited (${ref}). The jKRW arrives when the operator approves it in the console.`) });
  });
  const sign = () => act(async () => {
    const r = await ask<Signed>("/api/jkrw/sign", { from, to, amount });
    setSigned(r);
    setAnswer(null);
    setAsked(amount);
  });
  const send = () => act(async () => {
    const value = /^\d+$/.test(asked) ? String(BigInt(asked) * WEI) : asked;
    setAnswer(await ask<Answer>("/api/jkrw/transfer", { authorization: { ...signed!.authorization, value }, signature: signed!.signature }));
  });

  const field = { display: "grid", gap: 4, fontSize: 12, color: "var(--muted)", minWidth: 0 } as const;
  return (
    <div className="panel">
      <h2>{t("지갑: 서명하고 보내기", "Wallet: sign and send")}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
        <label style={field}>{t("내 지갑", "My wallet")}
          <select value={from} onChange={(e) => fresh(() => { setFrom(e.target.value); if (e.target.value === to) setTo(from); })}>
            {WALLETS.map((w) => <option key={w.address} value={w.address}>{tx(w.name)}</option>)}
          </select>
        </label>
        <label style={field}>{t("받는 쪽", "To")}
          <select value={to} onChange={(e) => fresh(() => setTo(e.target.value))}>
            {WALLETS.filter((w) => w.address !== from).map((w) => <option key={w.address} value={w.address}>{tx(w.name)}</option>)}
            <option value={s.redemption}>{t("발행사 (원화로 상환)", "Issuer (redeem for won)")}</option>
            {s.sanctions.filter((a) => !WALLETS.some((w) => w.address === a)).map((a) => <option key={a} value={a}>{t("제재 명단의 주소", "Listed address")} {short(a)}</option>)}
          </select>
        </label>
        <label style={field}>{t("금액 (원)", "Amount (won)")}
          <input inputMode="numeric" value={amount} onChange={(e) => fresh(() => setAmount(e.target.value))} />
        </label>
      </div>
      <p className="sub" style={{ margin: "10px 0", fontSize: 13 }}>
        {t(`${me.jkrw.toLocaleString("en-US")} jKRW가 있습니다. 은행 계좌에는 ${won(me.won)}이 있습니다.`, `${me.jkrw.toLocaleString("en-US")} jKRW here, and ${won(me.won)} in the bank account.`)}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" disabled={busy} onClick={sign}>{t("전송에 서명", "Sign the transfer")}</button>
        <button type="button" className="ghost" disabled={busy} onClick={deposit}>{t("이만큼 원화 입금", "Deposit this much won")}</button>
      </div>
      {signed && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
          <dl className="jv-dl" style={{ fontSize: 12.5, margin: "0 0 12px" }}>
            <dt>{t("서명한 내용", "Signed")}</dt><dd>{who(signed.authorization.from, s.redemption)} → {who(signed.authorization.to, s.redemption)}, {won(String(BigInt(signed.authorization.value) / WEI))}</dd>
            <dt>{t("유효 시간", "Valid for")}</dt><dd>{t("서명한 뒤 한 시간", "one hour from signing")}</dd>
            <dt>{t("논스", "Nonce")}</dt><dd><code>{short(signed.authorization.nonce)}</code></dd>
            <dt>{t("서명", "Signature")}</dt><dd><code>{short(signed.signature)}</code></dd>
          </dl>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end" }}>
            <label style={{ ...field, width: 190 }}>{t("보낼 요청의 금액 (바꿔 보세요)", "Amount in the request (try changing it)")}
              <input inputMode="numeric" value={asked} onChange={(e) => setAsked(e.target.value)} />
            </label>
            <button type="button" disabled={busy} onClick={send}>{t("전송 API로 보내기", "Send to the transfer API")}</button>
          </div>
        </div>
      )}
      <div role="status" style={{ fontSize: 13, overflowWrap: "anywhere" }}>
        {answer && (
          <p style={{ margin: "12px 0 0" }}>
            <strong>{answer.verdict}</strong> ({say(answer.rule)}) → <span style={{ color: answer.status === "SENT" ? "var(--green)" : answer.status === "WAITING" ? undefined : "var(--red)" }}>{say(answer.status)}</span>
            {answer.reason && `: ${say(answer.reason)}`}
            {answer.txHash && <> · <code>{short(answer.txHash)}</code></>}
          </p>
        )}
        {said && <p style={{ margin: "12px 0 0", color: said.bad ? "var(--red)" : undefined }}>{said.text}</p>}
      </div>
    </div>
  );
}
