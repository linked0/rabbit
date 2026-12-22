"use client";

// JBacked 창구의 네 판: 창구와 담보, 보유자, 손으로 하는 일, 주문 (2026-12-22).
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { DIVIDEND, times, tok, usd, type BrokerView, type DeskView } from "@/lib/jbacked-scenarios";
import type { Act } from "./Console";

const useT = () => {
  const { lang } = useLang();
  return { lang, t: (ko: string, en: string) => pick(lang, ko, en) };
};
const clock = (lang: string, s: number) => new Date(s * 1000).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Kpi({ label, value }: { label: string; value: string }) {
  return <div className="kpi"><div className="label">{label}</div><div className="value" style={{ fontSize: 19 }}>{value}</div></div>;
}

/// 토큰의 총량과 그것을 받치는 주식. 배수, 수탁 기관의 보고, 증권사가 지금 거래하는지.
export function DeskPanel({ v, broker }: { v: DeskView; broker: BrokerView | null }) {
  const { lang, t } = useT();
  const age = Math.max(0, Math.round(Date.now() / 1000 - v.reportedAt));
  const scheduled = v.nextActiveAt > v.chainTime && v.nextMultiplier !== v.multiplier;
  return (
    <div className="panel">
      <h2>{t("창구와 담보", "The desk and its shares")}</h2>
      {v.defaulted && (
        <p className="err" role="status" style={{ marginTop: 0 }}>
          {t(`발행사가 망했습니다. 창구는 멈췄고, 주식을 판 ${usd(v.proceeds)} jUSD가 보유자를 기다립니다.`, `The issuer has failed. The desk is stopped, and ${usd(v.proceeds)} jUSD from selling the shares is waiting for the holders.`)}
        </p>
      )}
      <div className="kpis">
        <Kpi label={t("jJAYX 총량", "jJAYX supply")} value={tok(v.supply)} />
        <Kpi label={t("수탁 기관이 알린 주식", "Shares reported")} value={tok(v.shares)} />
        <Kpi label={t("배수", "Multiplier")} value={times(v.multiplier)} />
        {broker && <Kpi label={t("JAYX 공식 가격", "JAYX official price")} value={`$${broker.price.toFixed(2)}`} />}
      </div>
      <p style={{ margin: "12px 0 0", fontSize: 14 }}>
        <strong className={v.covered ? "pos" : "neg"}>{v.covered ? t("주식이 토큰을 받쳐 줍니다.", "The shares cover the supply.") : t("주식이 토큰보다 적습니다.", "There are fewer shares than tokens.")}</strong>{" "}
        {v.reportedAt > 0
          ? t(`마지막 보고는 ${clock(lang, v.reportedAt)}${age > 3600 ? ", 한 시간이 넘어 토큰이 더 발행하지 않습니다." : "입니다."}`, `Last report at ${clock(lang, v.reportedAt)}${age > 3600 ? ", over an hour ago, so the token won't mint." : "."}`)
          : t("수탁 기관은 아직 보고하지 않았습니다.", "The custodian hasn't reported yet.")}
      </p>
      {scheduled && (
        <p style={{ margin: "6px 0 0", fontSize: 14 }}>
          {t(`예약된 배수: ${clock(lang, v.nextActiveAt)}에 ${times(v.nextMultiplier)}`, `Scheduled: ${times(v.nextMultiplier)} at ${clock(lang, v.nextActiveAt)}`)}
        </p>
      )}
      {broker && (
        <p className="sub" style={{ fontSize: 13, margin: "8px 0 0" }}>
          {broker.open
            ? t("JYSE가 열려 있어 증권사가 지금 사고팝니다.", "JYSE is open, so the broker buys and sells right now.")
            : t("주말이라 JYSE가 닫혀 있습니다. 지금 낸 주문은 창구에서 기다립니다.", "JYSE is closed for the weekend. Orders placed now wait at the desk.")}
        </p>
      )}
    </div>
  );
}

/// 두 지갑: 창구에 승인된 고객과, 승인되지 않았지만 토큰은 받을 수 있는 지갑.
export function HoldersPanel({ v }: { v: DeskView }) {
  const { t } = useT();
  const rows = [
    { name: t("고객 (승인됨)", "Client (approved)"), h: v.client },
    { name: t("다른 지갑 (승인 안 됨)", "Another wallet (not approved)"), h: v.outsider },
  ];
  return (
    <div className="panel">
      <h2>{t("보유자", "Holders")}</h2>
      <table style={{ width: "100%", fontSize: 14 }}>
        <thead><tr><th style={{ textAlign: "left" }}>{t("지갑", "Wallet")}</th><th style={{ textAlign: "right" }}>jJAYX</th>{v.defaulted && <th style={{ textAlign: "right" }}>{t("돌려받을 jUSD", "jUSD to claim")}</th>}</tr></thead>
        <tbody>
          {rows.map(({ name, h }) => (
            <tr key={name}><td>{name}</td><td style={{ textAlign: "right" }}>{tok(h.tokens)}</td>{v.defaulted && <td style={{ textAlign: "right" }}>{usd(h.claimable)}</td>}</tr>
          ))}
        </tbody>
      </table>
      <p className="sub" style={{ fontSize: 13, margin: "8px 0 0" }}>
        {t(`창구가 주문을 기다리며 들고 있는 돈: ${usd(v.held)} jUSD. 잔고는 단위 수 × 배수라서, 배수가 바뀌면 보낸 사람이 없어도 모두 함께 바뀝니다.`, `Money the desk holds for orders: ${usd(v.held)} jUSD. A balance is units × the multiplier, so when the multiplier changes every balance changes with nobody sending anything.`)}
      </p>
    </div>
  );
}

/// 손으로 하는 일. 고객, 증권사, 발행사, 담보 관리인의 단추가 한곳에 있다. 거절은 컨트랙트가 한다.
export function ActionsPanel({ v, broker, act, busy }: { v: DeskView; broker: BrokerView; act: Act; busy: boolean }) {
  const { t } = useT();
  const [jusd, setJusd] = useState("1000");
  const [tokens, setTokens] = useState("4");
  const [note, setNote] = useState<{ text: string; bad: boolean }>();
  const go = async (body: Record<string, unknown>) => {
    const r = await act(body);
    setNote(r.why ? { text: r.why, bad: true } : r.waiting ? { text: t("JYSE가 닫혀 있어 주문이 창구에서 기다립니다. 열리면 「증권사: 기다리는 주문 처리」를 눌러 주세요.", "JYSE is closed, so the order waits at the desk. When it opens, press \"Broker: fill the waiting orders\"."), bad: false } : undefined);
  };
  const waiting = v.orders.some((o) => o.status === "open");
  const row = { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 10 } as const;
  const head = { margin: "16px 0 0", fontSize: 13, fontWeight: 600 } as const;
  return (
    <div className="panel">
      <h2>{t("해 보기", "Try it")}</h2>
      <p style={{ ...head, marginTop: 0 }}>{t("고객", "Client")}</p>
      <div style={row}>
        <input value={jusd} onChange={(e) => setJusd(e.target.value)} inputMode="decimal" aria-label={t("낼 jUSD", "jUSD to pay")} style={{ width: 100 }} />
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "buy", jusd })}>{t("이만큼 jUSD로 사기", "Buy with this jUSD")}</button>
      </div>
      <div style={row}>
        <input value={tokens} onChange={(e) => setTokens(e.target.value)} inputMode="decimal" aria-label={t("jJAYX 개수", "Number of jJAYX")} style={{ width: 100 }} />
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "sell", tokens })}>{t("이만큼 되팔기", "Sell these back")}</button>
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "send", tokens })}>{t("다른 지갑에 보내기", "Send to the other wallet")}</button>
      </div>
      <p style={head}>{t("증권사", "Broker")}</p>
      <div style={row}>
        <button type="button" className="ghost" disabled={busy || !waiting || !broker.open} onClick={() => go({ do: "work" })}>{t("기다리는 주문 처리", "Fill the waiting orders")}</button>
      </div>
      <p style={head}>{t("발행사와 수탁 기관", "Issuer and custodian")}</p>
      <div style={row}>
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "extra", tokens: "5" })}>{t("주식 없이 5개 더 찍어 보기", "Try to mint 5 without shares")}</button>
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "dividend" })}>{t(`한 주에 ${DIVIDEND}달러 배당`, `Pay a $${DIVIDEND} dividend per share`)}</button>
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "split" })}>{t("1주를 2주로 분할", "Split 2-for-1")}</button>
      </div>
      <p style={head}>{t("발행사가 망하면", "If the issuer fails")}</p>
      <div style={row}>
        <button type="button" className="ghost" disabled={busy || v.defaulted} onClick={() => go({ do: "fail" })}>{t("발행사가 망한다", "The issuer fails")}</button>
        <button type="button" className="ghost" disabled={busy || !v.defaulted} onClick={() => go({ do: "claim" })}>{t("고객이 돌려받기", "The client claims")}</button>
      </div>
      {note && <p className={note.bad ? "err" : "sub"} role="status" style={{ fontSize: 14 }}>{note.text}</p>}
      <p style={{ margin: "16px 0 0" }}>
        <button type="button" className="ghost" disabled={busy} onClick={() => go({ do: "restart" })}>{t("새 창구로 다시 시작", "Start over with a new desk")}</button>
      </p>
      <p className="sub" style={{ fontSize: 13, margin: "6px 0 0" }}>
        {t("새 피드, 새 토큰, 새 창구를 엽니다. 지금 창구는 체인에 남지만 이 페이지에서는 더 보이지 않습니다.", "Opens a new feed, token and desk. The current desk stays on the chain, but this page stops showing it.")}
      </p>
    </div>
  );
}

/// 주문들. 기다리는 주문은 발행사가 답할 시간이 지나면 고객이 혼자 되돌릴 수 있다.
export function OrdersPanel({ v, act, busy }: { v: DeskView; act: Act | null; busy: boolean }) {
  const { lang, t } = useT();
  const [why, setWhy] = useState<{ id: number; text?: string }>();
  const names = { open: t("기다림", "Waiting"), done: t("끝남", "Done"), cancelled: t("되돌림", "Cancelled") };
  return (
    <div className="panel">
      <h2>{t("주문", "Orders")} · {v.orders.length}</h2>
      {v.orders.length === 0 && <p className="sub" style={{ margin: 0 }}>{t("아직 주문이 없습니다.", "No orders yet.")}</p>}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {[...v.orders].reverse().map((o, i) => (
          <li key={o.id} style={{ borderTop: i ? "1px solid var(--border)" : undefined, padding: "10px 0", fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <span>
                <strong>#{o.id + 1}</strong> ·{" "}
                {o.kind === "buy"
                  ? t(`${usd(o.jusd)} jUSD로 사기`, `Buy with ${usd(o.jusd)} jUSD`) + (o.status === "done" ? ` → ${tok(o.tokens)} jJAYX` : "")
                  : t(`${tok(o.tokens)} jJAYX 되팔기`, `Sell ${tok(o.tokens)} jJAYX`) + (o.status === "done" ? ` → ${usd(o.jusd)} jUSD` : "")}
              </span>
              <strong className={o.status === "done" ? "pos" : o.status === "cancelled" ? "neg" : undefined}>{names[o.status]}</strong>
            </div>
            {act && o.status === "open" && (
              <p style={{ margin: "8px 0 0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" className="ghost" style={{ fontSize: 12, padding: "4px 10px" }} disabled={busy} onClick={async () => setWhy({ id: o.id, text: (await act({ do: "cancel", id: o.id })).why })}>{t("되돌리기", "Cancel")}</button>
                <span className="muted" style={{ fontSize: 12 }}>{t(`${clock(lang, o.cancelableAt)}부터 혼자 되돌릴 수 있습니다`, `The client may cancel alone from ${clock(lang, o.cancelableAt)}`)}</span>
              </p>
            )}
            {why?.id === o.id && why.text && o.status === "open" && <p className="err" role="status">{why.text}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
