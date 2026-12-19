"use client";

// 볼트의 돈: LP 자금, 줄 수도 있는 돈, 한도, 그리고 LP 의 입금과 출금.
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { usd, type VaultView } from "@/lib/combo-scenarios";
import type { Act } from "./Console";

export default function VaultPanel({ v, act, busy }: { v: VaultView; act: Act | null; busy: boolean }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [amount, setAmount] = useState("500");
  const [why, setWhy] = useState<string>();
  const full = Number(v.limit) ? Number(v.owed) / Number(v.limit) : 0;
  const go = async (what: "deposit" | "withdraw" | "restart") => setWhy((await act!({ do: what, amount })).why);

  return (
    <div className="panel">
      <h2>{t("볼트", "The vault")}</h2>
      <div className="kpis">
        <Kpi label={t("LP 자금", "LP's funds")} value={usd(v.funds)} />
        <Kpi label={t("줄 수도 있는 돈", "May have to pay")} value={usd(v.owed)} />
        <Kpi label={t("한도", "Limit")} value={usd(v.limit)} />
        <Kpi label={t("지금의 엣지", "Edge right now")} value={`${(1.5 + 17.5 * full).toFixed(2)}%`} />
      </div>
      <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(full * 100)} aria-label={t("한도에서 쓴 만큼", "Share of the limit in use")}
        style={{ height: 8, borderRadius: 4, marginTop: 14, background: "var(--muted-surface)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${full * 100}%`, background: "var(--accent)" }} />
      </div>
      <p className="sub" style={{ fontSize: 13, margin: "8px 0 0" }}>
        {t(
          `금액은 모두 jUSD입니다. 줄 수도 있는 돈은 열린 티켓이 모두 당첨되면 나갈 돈이고, 한도는 LP 자금의 절반입니다. 열린 티켓에 걸린 ${usd(v.stakes)} jUSD는 정산하기 전까지 LP 자금에 넣지 않습니다.`,
          `All amounts are in jUSD. "May have to pay" is what goes out if every open ticket wins, and the limit is half of the LP's funds. The ${usd(v.stakes)} jUSD staked on open tickets isn't counted in the LP's funds until those tickets are settled.`,
        )}
      </p>

      {act && (
        <div style={{ borderTop: "1px solid var(--border)", marginTop: 16, paddingTop: 14 }}>
          <p style={{ margin: 0, fontSize: 14 }}>
            {t(`LP의 지분은 ${usd(v.lpShares)}이고, 지금 모두 빼면 ${usd(v.lpWorth)} jUSD입니다.`, `The LP holds ${usd(v.lpShares)} shares, worth ${usd(v.lpWorth)} jUSD if withdrawn now.`)}
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label={t("넣을 jUSD 또는 뺄 지분", "jUSD to deposit, or shares to withdraw")} style={{ width: 110 }} />
            <button type="button" className="ghost" disabled={busy} onClick={() => go("deposit")}>{t("이만큼 jUSD 넣기", "Deposit this jUSD")}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => go("withdraw")}>{t("이만큼 지분 빼기", "Withdraw these shares")}</button>
          </div>
          <p className="sub" style={{ fontSize: 13, margin: "8px 0 0" }}>
            {t(
              "티켓이 열려 있으면 지분의 값을 두 가지로 봅니다. 넣을 때는 열린 티켓이 모두 빗나간다고 보고, 뺄 때는 모두 당첨된다고 봅니다. 그래서 나중에 들어온 LP가 앞선 LP의 이익을 가져가지 못하고, 먼저 나가는 LP가 손실을 남에게 떠넘기지 못합니다.",
              "While tickets are open, a share has two prices. A deposit is priced as if they all lose, and a withdrawal as if they all win. So a late LP can't take an earlier LP's gain, and an LP who leaves can't push a loss onto the others.",
            )}
          </p>
          {why && <p className="err" role="status">{why}</p>}
          <p style={{ margin: "14px 0 0" }}>
            <button type="button" className="ghost" disabled={busy} onClick={() => go("restart")}>{t("새 볼트로 다시 시작", "Start over with a new vault")}</button>
          </p>
          <p className="sub" style={{ fontSize: 13, margin: "6px 0 0" }}>
            {t("LP가 1,000 jUSD를 넣은 새 볼트와 새 마켓 다섯 개를 엽니다. 지금 볼트는 체인에 남지만 이 페이지에서는 더 보이지 않습니다.", "Opens a vault with 1,000 jUSD from the LP and five new markets. The current vault stays on the chain, but this page stops showing it.")}
          </p>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <div className="kpi"><div className="label">{label}</div><div className="value" style={{ fontSize: 19 }}>{value}</div></div>;
}
