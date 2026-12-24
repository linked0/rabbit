"use client";

// 서명 전에 보여 주는 화면: 예시 셋(보내지 않는다)과, 연결한 지갑으로 Sepolia ETH 를 보내는 한 길.
import { useState } from "react";
import { formatEther, getAddress, isAddress, parseEther, type Address } from "viem";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { amountText, sepoliaRead } from "@/lib/sepolia";
import { mined } from "@/lib/sepolia-wallet";
import { SAMPLES, preview, type Preview as Result, type Tx } from "@/lib/wallet-preview";
import { SendNote, WalletPicker, useEvery, useSepolia } from "../_sepolia/useSepolia";
import s from "../_sepolia/ui.module.css";

export default function Preview() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [sample, setSample] = useState<{ id: string; r: Result | null } | null>(null);

  async function trySample(id: string, tx: Tx) {
    setSample({ id, r: null });
    const r = await preview(tx);
    setSample((now) => (now?.id === id ? { id, r } : now)); // 그새 다른 예시를 눌렀으면 버린다
  }
  return (
    <div className={s.root}>
      <div className="panel">
        <h2>{t("예시 셋", "Three examples")}</h2>
        <p className={s.fine} style={{ margin: "0 0 12px" }}>{t("지갑이 없어도 됩니다. 진짜 Sepolia의 상태 위에서 돌려 보기만 하고 어디에도 보내지 않습니다.", "You don't need a wallet. Each one runs against the real state of Sepolia, and nothing is sent.")}</p>
        <div className={s.row}>
          {SAMPLES.map((x) => <button key={x.id} type="button" className="ghost" aria-pressed={sample?.id === x.id} onClick={() => void trySample(x.id, x.tx)}>{pick(lang, x.title.ko, x.title.en)}</button>)}
        </div>
        {sample && (sample.r ? <Shown r={sample.r} /> : <div className={s.note} role="status">{t("돌려 보는 중…", "Running it…")}</div>)}
      </div>
      <Transfer />
    </div>
  );
}

function Transfer() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const sep = useSepolia();
  const { account, setNote } = sep;
  const [balance, setBalance] = useState<{ of: Address; wei: bigint } | null>(null);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("0.001");
  const [seen, setSeen] = useState<{ tx: Tx; r: Result } | null>(null);
  const [looking, setLooking] = useState(false);
  const [sure, setSure] = useState(false);
  const { again } = useEvery(async () => { if (account) setBalance({ of: account, wei: await sepoliaRead.getBalance({ address: account }) }); }, 12_000, account);

  /// 받는 사람이나 금액을 고치면 앞서 본 결과는 더 이상 그 거래의 것이 아니다.
  const edited = () => { setSeen(null); setSure(false); setNote(null); };
  let wei = 0n;
  try { wei = amount ? parseEther(amount) : 0n; } catch { /* 쓰는 중인 값 */ }
  const ready = isAddress(to) && wei > 0n;
  // 연결한 계정이 바뀌었으면 앞서 본 결과를 쓰지 않는다.
  const shown = seen && seen.tx.from === account ? seen : null;
  const r = shown?.r;
  const blocked = !r || !r.ok || r.reverted;
  const ask = !!r && r.ok && r.warnings.some((w) => w.severity === "danger");

  async function look() {
    if (!account || !ready) return;
    edited();
    setLooking(true);
    const tx: Tx = { from: account, to: getAddress(to), value: wei };
    const got = await preview(tx);
    setLooking(false);
    setSeen({ tx, r: got });
  }
  const send = () => sep.send(async (h, step) => {
    const tx = shown!.tx;
    step(t("지갑에서 확인해 주세요. 앞에서 본 것과 같은 거래입니다.", "Confirm it in your wallet. It is the same transaction you just saw."));
    const hash = await mined(h, await h.write.sendTransaction({ to: tx.to, value: tx.value }), lang);
    return { done: t(`${formatEther(tx.value!)} ETH를 보냈습니다.`, `Sent ${formatEther(tx.value!)} ETH.`), hash };
  }).then((ok) => { if (ok) { setSeen(null); setSure(false); } return again(); });

  return (
    <div className="panel">
      <h2>{t("내 지갑으로 ETH 보내기", "Send ETH from your wallet")}</h2>
      <WalletPicker sep={sep} why={t("이 페이지는 개인 키를 묻지도, 보지도 않습니다.", "This page never asks for your private key and never sees it.")} />
      {account && (
        <div style={{ marginTop: 14 }}>
          <div className={s.kv} style={{ marginBottom: 8 }}><span>{t("잔고", "Balance")}</span><strong data-balance>{balance?.of === account ? `${amountText(balance.wei, 18, 5)} ETH` : "…"}</strong></div>
          <label className={s.field}>{t("받는 주소", "Recipient")}<input className={s.mono} value={to} placeholder="0x…" spellCheck={false} disabled={sep.busy} onChange={(e) => { setTo(e.target.value.trim()); edited(); }} /></label>
          <label className={s.field}>{t("보낼 ETH", "ETH to send")}<input inputMode="decimal" value={amount} disabled={sep.busy} onChange={(e) => { setAmount(e.target.value.trim()); edited(); }} /></label>
          {to && !isAddress(to) && <p className={`${s.fine} ${s.badText}`}>{t("주소의 모양이 맞지 않습니다.", "That isn't a valid address.")}</p>}
          {shown && <Shown r={shown.r} />}
          {ask && <label className={s.row} style={{ margin: "12px 0", fontSize: 13.5 }}><input type="checkbox" style={{ flex: "none", width: 16, minWidth: 0 }} checked={sure} onChange={(e) => setSure(e.target.checked)} />{t("나가는 것을 확인했고 계속하겠습니다.", "I checked what leaves my wallet and want to go on.")}</label>}
          <div className={s.row} style={{ marginTop: 12 }}>
            <button type="button" className={shown && !blocked ? "ghost" : undefined} disabled={!ready || looking || sep.busy} onClick={() => void look()}>{looking ? t("돌려 보는 중…", "Running it…") : t("먼저 보기", "Preview first")}</button>
            <button type="button" disabled={blocked || (ask && !sure) || sep.busy} onClick={() => void send()}>{t("서명하고 보내기", "Sign and send")}</button>
          </div>
        </div>
      )}
      <SendNote sep={sep} />
    </div>
  );
}

function Shown({ r }: { r: Result }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  if (!r.ok) return (
    <div className={`${s.note} ${s.bad}`} role="alert" data-preview="none">
      {r.error === "unreachable" ? t("Sepolia 노드가 답하지 않아 미리 볼 수 없습니다. 잠시 뒤에 다시 눌러 주세요.", "The Sepolia node isn't answering, so there is no preview. Try again in a moment.")
        : t(`노드가 이 거래를 받아 주지 않습니다: ${r.detail}`, `The node won't run this transaction: ${r.detail}`)}
    </div>
  );
  return (
    <div data-preview={r.reverted ? "fail" : "ok"} role="status" style={{ marginTop: 12 }}>
      {r.deltas.map((d) => <div key={d.symbol} className={s.kv}><span>{t("내 잔고", "Your balance")}</span><strong className={d.raw < 0n ? s.badText : s.okText}>{d.text} {d.symbol}</strong></div>)}
      {!r.reverted && !r.deltas.length && <div className={s.kv}><span>{t("내 잔고", "Your balance")}</span><span>{t("바뀌지 않습니다", "No change")}</span></div>}
      {r.gas !== undefined && <div className={s.kv}><span>{t("쓰는 가스", "Gas used")}</span><span>{r.gas.toLocaleString("en-US")}</span></div>}
      {r.warnings.map((w) => <div key={w.title.en} className={`${s.note} ${w.severity === "stop" ? s.bad : s.warn}`}><strong>{pick(lang, w.title.ko, w.title.en)}</strong><br />{pick(lang, w.detail.ko, w.detail.en)}</div>)}
    </div>
  );
}
