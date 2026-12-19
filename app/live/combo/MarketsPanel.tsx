"use client";

// 마켓 다섯 개와 새 티켓. 레그를 고르고, 견적을 받고, 그 견적으로 산다.
// 견적은 저절로 새로 받지 않는다. 견적과 구매 사이에 확률을 움직이면 구매가 거절되는 것을 손으로도 볼 수 있다.
import { useEffect, useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { GROUPS, MARKETS, usd, type QuoteView, type VaultView } from "@/lib/combo-scenarios";
import type { Act } from "./Console";
import { Numbers } from "./TicketsPanel";

export default function MarketsPanel({ v, act, busy }: { v: VaultView; act: Act | null; busy: boolean }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: { ko: string; en: string }) => pick(lang, b.ko, b.en);
  const [legs, setLegs] = useState<number[]>([0, 2, 3]);
  const [stake, setStake] = useState("10");
  const [quote, setQuote] = useState<{ q: QuoteView; stake: string } | null>(null);
  const [why, setWhy] = useState<string>();
  useEffect(() => { setQuote(null); setWhy(undefined); }, [legs, stake, v.vault]); // 고른 것이 바뀌면 앞의 견적은 다른 티켓의 것이다

  const picked = legs.filter((id) => v.markets[id].outcome === "open");
  const move = async (body: Record<string, unknown>) => setWhy((await act!(body)).why);
  const getQuote = async () => {
    const r = await act!<QuoteView>({ do: "quote", legs: picked, stake });
    setQuote(r.data ? { q: r.data, stake: String(Math.round(Number(stake) * 1e6)) } : null);
    setWhy(r.why);
  };
  const buy = async () => {
    const r = await act!({ do: "buy", legs: picked, stake, minPayout: quote!.q.payout });
    setWhy(r.why);
    if (!r.why) setQuote(null);
  };
  const small = { fontSize: 12, padding: "4px 9px" };

  return (
    <div className="panel">
      <h2>{act ? t("마켓과 새 티켓", "Markets and a new ticket") : t("마켓", "Markets")}</h2>
      {act && <p className="sub" style={{ marginBottom: 6, fontSize: 13 }}>{t("레그로 쓸 마켓을 두 개에서 네 개까지 고릅니다. 확률과 결과는 버튼으로 바꿉니다.", "Pick two to four markets as legs. The buttons move a chance or end a market.")}</p>}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {v.markets.map((m, id) => (
          <li key={id} style={{ display: "flex", flexWrap: "wrap", gap: "6px 12px", alignItems: "center", padding: "9px 0", borderTop: id ? "1px solid var(--border)" : undefined, fontSize: 14 }}>
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", flex: "1 1 230px", minWidth: 0 }}>
              {act && (
                <input type="checkbox" style={{ width: "auto", marginTop: 4 }} disabled={m.outcome !== "open"} checked={picked.includes(id)}
                  onChange={() => setLegs((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id].sort()))} />
              )}
              <span>{tx(MARKETS[id])}<span className="muted" style={{ display: "block", fontSize: 12 }}>{t("그룹", "Group")}: {tx(GROUPS[m.group])}</span></span>
            </label>
            <strong style={{ width: 44, textAlign: "right" }}>{m.chance / 100}%</strong>
            {m.outcome !== "open" ? (
              <span style={{ flex: act ? "0 0 206px" : undefined }}>{m.outcome === "yes" ? t("결과: 맞음", "Ended: yes") : t("결과: 빗나감", "Ended: no")}</span>
            ) : act && (
              <span style={{ display: "flex", gap: 6, flex: "0 0 206px" }}>
                <button type="button" className="ghost" style={small} disabled={busy} aria-label={t("확률 5%p 내리기", "Lower the chance by 5 points")} onClick={() => move({ do: "chance", market: id, chance: m.chance - 500 })}>−5</button>
                <button type="button" className="ghost" style={small} disabled={busy} aria-label={t("확률 5%p 올리기", "Raise the chance by 5 points")} onClick={() => move({ do: "chance", market: id, chance: m.chance + 500 })}>+5</button>
                <button type="button" className="ghost" style={small} disabled={busy} onClick={() => move({ do: "resolve", market: id, yes: true })}>{t("맞음", "Yes")}</button>
                <button type="button" className="ghost" style={small} disabled={busy} onClick={() => move({ do: "resolve", market: id, yes: false })}>{t("빗나감", "No")}</button>
              </span>
            )}
          </li>
        ))}
      </ul>

      {act && (
        <div style={{ borderTop: "1px solid var(--border)", marginTop: 6, paddingTop: 14 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <label>
              <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("거는 돈 (jUSD)", "Stake (jUSD)")}</span>
              <input value={stake} onChange={(e) => setStake(e.target.value)} inputMode="decimal" style={{ width: 110 }} />
            </label>
            <button type="button" className={quote ? "ghost" : undefined} disabled={busy} onClick={getQuote}>{t("견적 받기", "Get a quote")}</button>
            <span className="muted" style={{ paddingBottom: 8 }}>{t(`베팅하는 사람의 지갑: ${usd(v.bettorJusd)} jUSD. 모자라면 찍어서 채웁니다.`, `The bettor's wallet: ${usd(v.bettorJusd)} jUSD. The page mints what is missing.`)}</span>
          </div>
          {quote && (
            <div style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "12px 14px", marginTop: 12 }}>
              <Numbers q={quote.q} />
              <p className="sub" style={{ fontSize: 13, margin: "10px 0" }}>
                {t(
                  `엣지가 없다면 당첨금은 ${noEdge(quote)} jUSD입니다. 사기 전에 확률이 바뀌어 이 견적보다 적게 받게 되면 구매가 거절됩니다.`,
                  `With no edge it would pay ${noEdge(quote)} jUSD. If the odds move before you buy and the payout would be lower than this, the purchase is refused.`,
                )}
              </p>
              <button type="button" disabled={busy} onClick={buy}>{t("이 견적으로 사기", "Buy at this quote")}</button>
            </div>
          )}
          {why && <p className="err" role="status">{why}</p>}
        </div>
      )}
    </div>
  );
}

const noEdge = ({ q, stake }: { q: QuoteView; stake: string }) => usd(String((BigInt(stake) * 10n ** 18n) / BigInt(q.fairChance)));
