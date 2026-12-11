"use client";

// 기준값 전략의 규칙 패널 (jay, 2026-12-10). 설계: alice/docs/tasks/plan-rabbit-trading-agent-verex-7702.md S3, spec 5.2.
// 예: "ETH 6000 마켓의 YES 매도호가가 0.50 아래로 내려가면 5 jUSD 어치를 산다".
//
// 뉴스 패널 옆에 두는 이유: 규칙은 뉴스가 필요 없는, 같은 에이전트의 두 번째 판단 방식이다(D9). 시장과 결과는 콘솔 위쪽의
// 선택을 그대로 쓴다 — 여기서 다시 고르게 하면 화면의 시장과 규칙의 시장이 갈라진다.
//
// 규칙은 mandate 의 예산을 나눠 쓸 뿐이다. 한도와 만료는 여전히 체인이 지킨다 — 그래서 mandate 가 없으면 폼을 숨긴다.
import { useCallback, useEffect, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "./fetchJson";

type Rule = {
  id: string;
  marketSlug: string;
  outcome: string;
  direction: "BELOW" | "ABOVE";
  /// Prisma Decimal 은 문자열로 온다.
  threshold: string;
  sizeJusd: string;
  maxBuys: number;
  buys: number;
  armed: boolean;
  status: "ACTIVE" | "PAUSED" | "DONE";
};

export default function RulePanel({
  marketSlug,
  outcome,
  refreshKey,
  onChanged,
  preset,
}: {
  marketSlug: string | null;
  outcome: string;
  refreshKey: number;
  onChanged: () => void;
  /// 시나리오 패널의 「값 채우기」(spec 6.3). 폼만 채운다 — 규칙은 사람이 「추가」를 눌러야 생긴다.
  preset?: { direction: "BELOW" | "ABOVE"; threshold: number; sizeJusd: number; maxBuys: number } | null;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const [rules, setRules] = useState<Rule[]>([]);
  // undefined = 아직 모름, null = 활성 mandate 없음.
  const [mandateId, setMandateId] = useState<string | null | undefined>(undefined);
  const [direction, setDirection] = useState<"BELOW" | "ABOVE">("BELOW");
  const [threshold, setThreshold] = useState(0.5);
  const [sizeJusd, setSizeJusd] = useState(5);
  const [maxBuys, setMaxBuys] = useState(2);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!preset) return;
    setDirection(preset.direction);
    setThreshold(preset.threshold);
    setSizeJusd(preset.sizeJusd);
    setMaxBuys(preset.maxBuys);
  }, [preset]);

  const reload = useCallback(async () => {
    try {
      const r = await fetchJson<{ error?: string; mandateId: string | null; rules: Rule[] }>("/api/agent/rules");
      if (r.error) return setErr(r.error);
      setMandateId(r.mandateId);
      setRules(r.rules);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  /// 요청 하나를 보내고, 성공하면 목록과 다른 패널(저널 등)을 새로 읽힌다.
  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetchJson<{ error?: string }>(url, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (r.error) throw new Error(r.error);
      await reload();
      onChanged();
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  const add = () =>
    send("/api/agent/rules", "POST", { marketSlug, outcome, direction, threshold, sizeJusd, maxBuys });
  const setStatus = (id: string, status: "ACTIVE" | "PAUSED") => send(`/api/agent/rules/${id}`, "PATCH", { status });
  const remove = (id: string) => send(`/api/agent/rules/${id}`, "DELETE");

  /// "YES 매도호가 < 0.50" — 저널의 이유 문장과 같은 부호를 쓴다.
  const condition = (r: Pick<Rule, "outcome" | "direction" | "threshold">) =>
    `${r.outcome.toUpperCase()} ${t("매도호가", "ask")} ${r.direction === "BELOW" ? "<" : ">"} ${Number(r.threshold).toFixed(2)}`;
  const statusLabel = (s: Rule["status"]) =>
    s === "ACTIVE" ? t("활성", "active") : s === "PAUSED" ? t("일시정지", "paused") : t("완료", "done");

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("2b · 규칙 (기준값 전략)", "2b · Rules (threshold strategy)")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "뉴스 없이 가격만 보는 두 번째 전략입니다. 규칙은 매도호가가 기준값을 넘을 때마다 정해진 크기로 한 번 사고, 매도호가가 반대편으로 돌아간 뒤에야 다시 삽니다. 규칙들은 위임 하나의 예산을 나눠 쓰고, 한도와 만료는 여전히 체인이 지킵니다. 돌리려면 스케줄러에서 「기준값」 전략을 고르세요.",
          "A second strategy that reads only the price, no news. A rule buys one fixed size each time the ask crosses its threshold, and buys again only after the ask has gone back. Rules share one mandate's budget, and the cap and expiry still hold on-chain. To run them, pick the “threshold” strategy in the Scheduler.",
        )}
      </p>

      {mandateId === null ? (
        <p className="sub" style={{ marginTop: 10 }}>
          {t(
            "먼저 1번 패널에서 위임을 주세요 — 규칙은 그 위임의 예산을 씁니다.",
            "Grant a mandate in panel 1 first — a rule spends that mandate's budget.",
          )}
        </p>
      ) : (
        <>
          <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>
            {t("마켓", "Market")}: <code>{marketSlug ?? "—"}</code> · {t("결과", "Outcome")}: <code>{outcome}</code>{" "}
            <span style={{ fontSize: 12 }}>{t("(위쪽 선택을 따릅니다)", "(from the selects above)")}</span>
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", marginTop: 8 }}>
            <label className="field">
              <span>{t("조건", "When the ask")}</span>
              <select value={direction} onChange={(e) => setDirection(e.target.value as "BELOW" | "ABOVE")}>
                <option value="BELOW">{t("아래로 내려가면", "falls under")}</option>
                <option value="ABOVE">{t("위로 올라가면", "rises over")}</option>
              </select>
            </label>
            <label className="field">
              <span>{t("기준값", "Threshold")}</span>
              <input type="number" step="0.01" min="0.01" max="0.99" value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))} style={{ width: 80 }} />
            </label>
            <label className="field">
              <span>{t("1회 매수 (jUSD)", "Size per buy (jUSD)")}</span>
              <input type="number" step="0.5" min="0" value={sizeJusd}
                onChange={(e) => setSizeJusd(Number(e.target.value))} style={{ width: 90 }} />
            </label>
            <label className="field">
              <span>{t("최대 매수 횟수", "Max buys")}</span>
              <input type="number" step="1" min="1" max="100" value={maxBuys}
                onChange={(e) => setMaxBuys(Number(e.target.value))} style={{ width: 70 }} />
            </label>
            <button onClick={add} disabled={busy || !marketSlug}>{t("추가", "Add")}</button>
          </div>
          {!marketSlug && (
            <p className="sub" style={{ marginTop: 6, fontSize: 12 }}>{t("먼저 마켓을 고르세요.", "Pick a market first.")}</p>
          )}

          <ul style={{ marginTop: 12, paddingLeft: 0, listStyle: "none" }}>
            {rules.map((r) => (
              <li key={r.id} style={{ padding: "6px 0", borderTop: "1px solid #e2e8f0", opacity: r.status === "ACTIVE" ? 1 : 0.6 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                  <code style={{ fontSize: 12 }}>{r.marketSlug}</code>
                  <strong style={{ fontSize: 13 }}>{condition(r)}</strong>
                  <span className="sub" style={{ fontSize: 12, fontFamily: "ui-monospace, monospace" }}>
                    {Number(r.sizeJusd).toFixed(2)} jUSD · {t("매수", "buys")} {r.buys} / {r.maxBuys} ·{" "}
                    {t("장전", "armed")} {r.armed ? t("예", "yes") : t("아니오", "no")} · {statusLabel(r.status)}
                  </span>
                  <span style={{ flex: 1 }} />
                  {r.status !== "DONE" && (
                    <button onClick={() => setStatus(r.id, r.status === "ACTIVE" ? "PAUSED" : "ACTIVE")} disabled={busy}
                      style={{ fontSize: 12, padding: "2px 8px" }}>
                      {r.status === "ACTIVE" ? t("일시정지", "Pause") : t("재개", "Resume")}
                    </button>
                  )}
                  <button className="trash" onClick={() => remove(r.id)} disabled={busy} aria-label="delete">×</button>
                </div>
              </li>
            ))}
            {rules.length === 0 && mandateId !== undefined && (
              <li className="sub" style={{ fontSize: 13 }}>
                {t(
                  "아직 규칙이 없습니다. 기준값 전략으로 시작하려면 규칙이 하나 이상 있어야 합니다.",
                  "No rules yet. The threshold strategy needs at least one rule to start.",
                )}
              </li>
            )}
          </ul>
        </>
      )}
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}
    </div>
  );
}
