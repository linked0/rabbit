"use client";

// 이 볼트가 판 티켓들. 티켓마다 공정 확률 · 엣지 · 당첨금을 나란히, 정산한 티켓에는 LP 자금이 얼마에서 얼마가 됐는지 적는다.
import { useEffect, useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { MARKETS, pct, usd, type QuoteView, type VaultView } from "@/lib/combo-scenarios";
import type { Act } from "./Console";

export default function TicketsPanel({ v, act, busy }: { v: VaultView; act: Act | null; busy: boolean }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [why, setWhy] = useState<{ id: number; text?: string }>();
  const odds = JSON.stringify(v.markets);
  useEffect(() => setWhy(undefined), [odds, v.vault]); // 마켓이 움직이면 앞의 이유는 더 맞지 않는다
  const names = { open: t("열림", "Open"), won: t("당첨", "Won"), lost: t("빗나감", "Lost") };

  return (
    <div className="panel">
      <h2>{t("티켓", "Tickets")} · {v.tickets.length}</h2>
      {v.tickets.length === 0 && <p className="sub" style={{ margin: 0 }}>{t("아직 판 티켓이 없습니다.", "No ticket has been sold yet.")}</p>}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {[...v.tickets].reverse().map((k, i) => (
          <li key={k.id} style={{ borderTop: i ? "1px solid var(--border)" : undefined, padding: i ? "14px 0" : "0 0 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14 }}>
              <span><strong>#{k.id + 1}</strong> · {t(`${usd(k.stake)} jUSD를 걸었음`, `${usd(k.stake)} jUSD staked`)}</span>
              <strong className={k.status === "won" ? "pos" : k.status === "lost" ? "neg" : undefined}>{names[k.status]}</strong>
            </div>
            <p className="muted" style={{ margin: "2px 0 8px" }}>{k.legs.map((id) => pick(lang, MARKETS[id].ko, MARKETS[id].en)).join(" + ")}</p>
            <Numbers q={k} />
            {k.funds && (
              <p style={{ margin: "10px 0 0", fontSize: 13 }}>
                {k.status === "won" ? t(`${usd(k.payout)} jUSD를 줬습니다.`, `Paid ${usd(k.payout)} jUSD.`) : t("건 돈이 볼트에 남았습니다.", "The stake stayed in the vault.")}{" "}
                {t("LP 자금", "LP's funds")}: {usd(k.funds.before)} → <strong>{usd(k.funds.after)} jUSD</strong>
              </p>
            )}
            {act && k.status === "open" && (
              <p style={{ margin: "10px 0 0" }}>
                <button type="button" className="ghost" style={{ fontSize: 12, padding: "4px 10px" }} disabled={busy} onClick={async () => setWhy({ id: k.id, text: (await act({ do: "settle", id: k.id })).why })}>{t("정산하기", "Settle")}</button>
              </p>
            )}
            {why?.id === k.id && why.text && k.status === "open" && <p className="err" role="status">{why.text}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/// 티켓의 세 숫자. 견적과 산 티켓이 같은 모양으로 보인다.
export function Numbers({ q }: { q: QuoteView }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const three = [
    [t("공정 확률", "Fair chance"), pct(q.fairChance)],
    [t("엣지", "Edge"), pct(q.edge)],
    [t("모두 맞으면 받는 돈", "Payout if all win"), `${usd(q.payout)} jUSD`],
  ];
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.4fr", gap: 10, margin: 0 }}>
      {three.map(([label, value]) => (
        <div key={label}>
          <dt className="muted" style={{ fontSize: 12 }}>{label}</dt>
          <dd style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
