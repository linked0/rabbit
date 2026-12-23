"use client";

// JCustody 의 화면 (2026-12-23): 가진 주식, 마지막으로 알린 주식과 그 시각, 그 옆에 토큰의 총량. 그리고 한계를 보여 주는 단추 둘.
import { useState } from "react";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { tok, WHY } from "@/lib/jbacked-scenarios";
import type { CustodyState, CustodyView, Entry } from "@/lib/jcustody";
import { ask, useDemo } from "../live/_demo/useDemo";

const clock = (lang: string, ms: number) => new Date(ms).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Kpi({ label, value, bad = false }: { label: string; value: string; bad?: boolean }) {
  return <div className="kpi"><div className="label">{label}</div><div className={`value${bad ? " neg" : ""}`} style={{ fontSize: 19 }}>{value}</div></div>;
}

export default function Custody() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { state, error, reload } = useDemo<CustodyState>("/api/jcustody/state", 5000);
  const [view, setView] = useState<"yours" | "scenario">("yours");
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState<string | null>(null);

  const act = async (what: "over" | "true" | "restart") => {
    setBusy(true);
    setWhy(null);
    await ask("/api/jcustody/act", { do: what }).catch((e: Error) => {
      const w = WHY[e.message];
      setWhy(w ? pick(lang, w.ko, w.en) : e.message);
    });
    await reload();
    setBusy(false);
  };

  if (error) return <p className="err">{t("JCustody의 상태를 읽지 못했습니다.", "JCustody's state couldn't be read.")} ({error})</p>;
  if (!state) return <p className="sub">{t("체인을 읽는 중…", "Reading the chain…")}</p>;
  if (state.problem !== undefined) {
    return (
      <div className="panel" role="alert">
        <p style={{ margin: 0, fontSize: 14 }}>
          {state.problem === "not-deployed"
            ? t("JBacked의 컨트랙트가 아직 이 체인에 없습니다. JBacked 페이지에 배포하는 방법이 있습니다.", "JBacked's contracts aren't on this chain yet. The JBacked page shows how to deploy them.")
            : t("로컬 체인(Sepolia의 포크, 체인 11155111)이 답하지 않습니다.", "The local chain (a fork of Sepolia, chain 11155111) doesn't answer.")}
        </p>
      </div>
    );
  }
  const yours = view === "yours" || !state.scenario;
  const v = yours ? state.yours : state.scenario;

  return (
    <>
      <div className="jv-tabs" role="group" aria-label={t("보는 창구", "Desk shown")} style={{ border: "none", marginBottom: 4 }}>
        <button type="button" className={`jv-tab${yours ? " on" : ""}`} aria-pressed={yours} onClick={() => setView("yours")}>{t("손으로 하는 창구", "The desk you try by hand")}</button>
        <button type="button" className={`jv-tab${yours ? "" : " on"}`} aria-pressed={!yours} disabled={!state.scenario} onClick={() => setView("scenario")}>{t("마지막 시나리오의 창구", "The last scenario's desk")}</button>
      </div>
      {!v ? (
        <div className="panel">
          <p style={{ margin: 0, fontSize: 14 }}>{t("JBacked에 창구가 아직 없습니다. JBacked 페이지에서 창구를 열면 JCustody가 그 주식을 맡습니다.", "JBacked has no desk yet. Open one on the JBacked page, and JCustody keeps its shares.")}</p>
        </div>
      ) : v.held === null ? (
        <Lost v={v} yours={yours} busy={busy} restart={() => act("restart")} />
      ) : (
        <Account v={v} held={v.held} yours={yours} busy={busy} act={act} why={why} />
      )}
    </>
  );
}

/// 서버가 다시 켜져 장부를 잃었을 때. 체인의 숫자만 보이고, 그것을 장부처럼 보이지 않는다.
function Lost({ v, yours, busy, restart }: { v: CustodyView; yours: boolean; busy: boolean; restart: () => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div className="panel" role="alert">
      <h2>{t("JCustody가 장부를 잃었습니다", "JCustody has lost its records")}</h2>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>
        {t(
          `서버가 다시 켜지면서 메모리에 있던 장부가 사라졌습니다. 체인에는 마지막 보고(${tok(v.reported)}주)와 토큰 ${tok(v.supply)}개가 남아 있지만, JCustody가 지금 무엇을 가졌는지는 아무도 모릅니다. 그래서 0주로 보이지 않고 여기서 멈춥니다.`,
          `The server restarted, and the records it kept in memory are gone. The chain still has the last report (${tok(v.reported)} shares) and ${tok(v.supply)} tokens, but nobody knows what JCustody holds now. So the page stops here instead of showing 0 shares.`,
        )}
      </p>
      {yours && (
        <p style={{ margin: "12px 0 0" }}>
          <button type="button" className="ghost" disabled={busy} onClick={restart}>{t("다시 시작 (JBacked의 새 창구)", "Start again (a new JBacked desk)")}</button>
        </p>
      )}
    </div>
  );
}

const KIND: Record<Entry["kind"], [string, string]> = {
  in: ["JBroker가 산 주식을 받았습니다", "Received shares JBroker bought"],
  out: ["JBroker가 판 주식을 내줬습니다", "Gave up shares JBroker sold"],
  dividend: ["배당을 주식으로 다시 넣었습니다", "Reinvested a dividend in shares"],
  split: ["주식이 분할됐습니다", "The shares split"],
  over: ["가진 것과 다른 수를 알렸습니다", "Reported a number it doesn't hold"],
  true: ["가진 수를 그대로 알렸습니다", "Reported the true number"],
};

function Account({ v, held, yours, busy, act, why }: { v: CustodyView; held: string; yours: boolean; busy: boolean; act: (w: "over" | "true") => void; why: string | null }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const H = BigInt(held), R = BigInt(v.reported), S = BigInt(v.supply);
  const differ = R !== H;
  const uncovered = S > H;
  /// 피드가 허락하지만 아무것도 받치지 않는 발행: 알린 수에서 가진 주식과 이미 있는 토큰 중 큰 쪽을 뺀 것.
  const room = R - (H > S ? H : S);
  return (
    <>
      <div className="panel">
        <h2>{t("장부와 피드", "The account and the feed")}</h2>
        <div className="kpis">
          <Kpi label={t("가진 주식", "Shares held")} value={tok(held)} bad={differ} />
          <Kpi label={t("마지막으로 알린 주식", "Shares last reported")} value={tok(v.reported)} bad={differ} />
          <Kpi label={t("jJAYX 총량", "jJAYX supply")} value={tok(v.supply)} bad={uncovered} />
        </div>
        <p style={{ margin: "12px 0 0", fontSize: 14 }}>
          {v.reportedAt > 0
            ? t(`마지막 보고: ${clock(lang, v.reportedAt * 1000)} (체인 시각)`, `Last report: ${clock(lang, v.reportedAt * 1000)} (chain time)`)
            : t("아직 보고한 적이 없습니다.", "Nothing reported yet.")}
        </p>
        {!differ && !uncovered && (
          <p style={{ margin: "6px 0 0", fontSize: 14 }}><strong className="pos">{t("피드가 장부와 같고, 가진 주식이 토큰을 받쳐 줍니다.", "The feed matches the account, and the shares cover the supply.")}</strong></p>
        )}
        {differ && (
          <p style={{ margin: "6px 0 0", fontSize: 14 }}>
            <strong className="neg">{t("피드의 숫자가 장부와 다릅니다.", "The feed doesn't match the account.")}</strong>{" "}
            {R > H
              ? t(`토큰은 피드만 믿으므로, 지금 아무것도 받치지 않는 jJAYX를 ${tok(room > 0n ? room : 0n)}개 더 발행하게 해 줍니다.`, `The token believes only the feed, so it now lets ${tok(room > 0n ? room : 0n)} more jJAYX be issued with nothing behind them.`)
              : t("토큰이 실제보다 적게 발행하게 됩니다.", "The token will issue less than it could.")}
          </p>
        )}
        {uncovered && (
          <p style={{ margin: "6px 0 0", fontSize: 14 }}>
            <strong className="neg">{t(`토큰이 주식보다 ${tok(S - H)}개 많습니다.`, `There are ${tok(S - H)} more tokens than shares.`)}</strong>{" "}
            {t("참된 수를 알려도 더 찍는 것만 막을 뿐, 이미 있는 토큰은 사라지지 않습니다. 주식을 더 사거나 토큰을 태워야 맞춰집니다.", "A true report stops further minting, but it doesn't remove tokens that already exist. Only buying more shares or burning tokens closes the gap.")}
          </p>
        )}
      </div>

      {yours && (
        <div className="panel">
          <h2>{t("한계를 보여 주는 단추", "Try the limit")}</h2>
          <p style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.7 }}>
            {t("5주 많게 알린 뒤 JBacked에서 발행사가 주식 없이 토큰을 찍어 보세요. 토큰이 막지 않습니다. 그다음 여기서 참된 수를 알려 보세요.", "Report 5 more, then on JBacked let the issuer mint tokens without shares: the token doesn't stop it. Then come back and report the true number.")}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="ghost" disabled={busy} onClick={() => act("over")}>{t("가진 것보다 5주 많게 알리기", "Report 5 more than we hold")}</button>
            <button type="button" className="ghost" disabled={busy || !differ} onClick={() => act("true")}>{t("참된 수 알리기", "Report the true number")}</button>
          </div>
          {why && <p className="err" role="status" style={{ margin: "10px 0 0" }}>{why}</p>}
        </div>
      )}

      <div className="panel">
        <h2>{t("최근에 한 일", "Recent work")}</h2>
        {v.log.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>{t("아직 없습니다.", "Nothing yet.")}</p>
        ) : (
          <table className="jv-table" style={{ fontSize: 14 }}>
            <thead><tr><th>{t("시각", "When")}</th><th>{t("한 일", "What")}</th><th>{t("주식", "Shares")}</th></tr></thead>
            <tbody>
              {v.log.map((e, i) => (
                <tr key={i}>
                  <td>{clock(lang, e.at)}</td>
                  <td>{pick(lang, ...KIND[e.kind])}{e.fill && <span className="jv-sub">{t(`JBroker 체결 ${e.fill}`, `JBroker fill ${e.fill}`)}</span>}</td>
                  <td>{e.kind === "true" ? tok(e.shares) : `${e.kind === "out" ? "−" : BigInt(e.shares) < 0n ? "" : "+"}${tok(e.shares)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
