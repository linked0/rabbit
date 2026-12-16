"use client";

// 실행: 서버의 타이머를 시작하고 멈춘다 (B5). 멈추면 에이전트의 미체결 주문도 취소한다.
import { useEffect, useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { TraderDesk } from "@/lib/trader-desk";
import type { Preset } from "@/lib/trader-scenarios";
import type { Act } from "./Console";

export default function RunPanel({ approvalId, owner, desk, preset, act }: { approvalId: string | null; owner: string; desk: TraderDesk; preset: Preset | null; act: Act }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [every, setEvery] = useState("15");
  useEffect(() => {
    if (preset) setEvery(String(preset.intervalSec));
  }, [preset]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { run, waiting } = desk;
  const mine = run.owner?.toLowerCase() === owner.toLowerCase();
  const ready = Boolean(approvalId) && desk.rules.some((r) => r.status === "ACTIVE");

  async function go(work: () => Promise<string | null>) {
    setBusy(true);
    setErr(await work());
    setBusy(false);
  }
  const start = () => go(async () => {
    const intervalSec = Number(every);
    if (!Number.isInteger(intervalSec) || intervalSec < 5 || intervalSec > 3600) return t("간격은 5에서 3600 사이의 정수로 적어 주세요.", "The interval must be a whole number from 5 to 3600.");
    return act("/api/trader/agent", "POST", { action: "start", approvalId, intervalSec });
  });
  const stop = (who: string) => go(() => act("/api/trader/agent", "POST", { action: "stop", owner: who }));
  const at = (iso: string) => new Date(iso).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US");

  return (
    <div className="panel">
      <h2>{t("3. 실행", "3. Run")}</h2>
      <p className="sub" style={{ marginBottom: 14 }}>
        {t(
          "시작하면 에이전트가 서버에서 정한 간격마다 가격을 봅니다. 이 탭을 닫아도 계속 돕니다. 멈추면 대기 중인 주문도 취소합니다. 승인까지 없애려면 위에서 해제해 주세요.",
          "Once started, the agent checks the price on the server at this interval, even with this tab closed. Stop also cancels its waiting orders. To take the approval back too, use Revoke above.",
        )}
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        {run.running ? (
          <button className="trash" onClick={() => stop(run.owner ?? owner)} disabled={busy}>{busy ? "…" : t("멈추기", "Stop")}</button>
        ) : (
          <>
            <label className="field">
              <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("간격 (초)", "Every (seconds)")}</span>
              <input value={every} onChange={(e) => setEvery(e.target.value)} inputMode="numeric" style={{ width: 110 }} />
            </label>
            <button onClick={start} disabled={busy || !ready}>{busy ? "…" : t("시작", "Start")}</button>
          </>
        )}
      </div>

      {run.running && (
        <p className="sub" style={{ margin: "12px 0 0" }}>
          {mine
            ? t(`도는 중 · ${run.intervalSec}초마다 · ${run.runs}번 확인`, `Running · every ${run.intervalSec}s · ${run.runs} ${run.runs === 1 ? "check" : "checks"}`)
            : t(`다른 계정(${run.owner})으로 도는 중입니다.`, `Running for another account (${run.owner}).`)}
          {mine && run.lastRunAt && t(` · 마지막 ${at(run.lastRunAt)}`, ` · last at ${at(run.lastRunAt)}`)}
        </p>
      )}
      {!run.running && !ready && (
        <p className="sub" style={{ margin: "12px 0 0" }}>{approvalId ? t("먼저 규칙을 추가해 주세요.", "Add a rule first.") : t("먼저 에이전트를 승인해 주세요.", "Approve the agent first.")}</p>
      )}
      {/* 새로 승인했으면 앞 승인의 실행이 왜 끝났는지는 더 보이지 않는다. */}
      {!run.running && mine && run.ended && (!approvalId || run.approvalId === approvalId) && (
        <p className="sub" style={{ margin: "12px 0 0" }}>
          {run.ended === "approval"
            ? t("승인이 끝나서 에이전트가 스스로 멈췄습니다.", "The agent stopped by itself because the approval ended.")
            : t("더 볼 규칙이 없어서 에이전트가 스스로 멈췄습니다.", "The agent stopped by itself because no rule is left to check.")}
        </p>
      )}
      {mine && run.lastError && <p className="err" style={{ marginTop: 12 }}>{t("마지막 확인에서 문제가 있었습니다", "The last check had a problem")}: {run.lastError}</p>}
      {err && <p className="err" style={{ marginTop: 12 }}>{err}</p>}

      {waiting === null && <p className="err" style={{ marginTop: 12 }}>{t("Verex가 답하지 않아 대기 중인 주문을 읽지 못했습니다.", "Verex isn't answering, so the waiting orders couldn't be read.")}</p>}
      {waiting && waiting.length > 0 && (
        <div style={{ marginTop: 14, fontSize: 14 }}>
          <strong>{t("대기 중인 주문", "Waiting orders")}</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {waiting.map((o) => (
              <li key={o.id} style={{ overflowWrap: "anywhere" }}>
                {o.marketSlug} · {t(`YES ${o.tokens.toFixed(2)}개를 ${o.price.toFixed(2)}에 (${o.jusd.toFixed(2)} jUSD)`, `${o.tokens.toFixed(2)} YES at ${o.price.toFixed(2)} (${o.jusd.toFixed(2)} jUSD)`)}
              </li>
            ))}
          </ul>
          {!run.running && <button className="trash" style={{ marginTop: 8 }} onClick={() => stop(owner)} disabled={busy}>{busy ? "…" : t("주문 취소", "Cancel these orders")}</button>}
        </div>
      )}
    </div>
  );
}
