"use client";

// J2 / R-F — 스케줄러 패널 (jay, 2026-09-02). 카드가 "빠진 조각"이라 적어 온 것.
// 시작하면 서버의 타이머가 틱을 돌린다 — 탭을 닫아도 계속 돈다. 그래서 상태(몇 번 돌았고 마지막 판정이 무엇인지)를
// 서버에 물어서 그린다. 무엇을 살지는 규칙이 정하고(2026-12-15, 스토어 ST5), 틱마다 새로 읽으므로 규칙을 바꿔도
// 다시 시작할 필요가 없다.
import { useCallback, useEffect, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import type { ScenarioPreset } from "@/lib/agent-test-scenarios";
import { fetchJson } from "./fetchJson";
import { verdictLabel } from "./JournalPanel";

type State = {
  running: boolean;
  intervalSec: number;
  startedAt: string | null;
  runs: number;
  lastRunAt: string | null;
  lastVerdict: string | null;
  lastError: string | null;
  busy: boolean;
};

/// `preset` 은 시나리오 패널의 「값 채우기」다. 간격 칸만 채운다.
export default function SchedulerPanel({ onChanged, preset }: { onChanged: () => void; preset: ScenarioPreset | null }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [state, setState] = useState<State | null>(null);
  const [intervalSec, setIntervalSec] = useState(15);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (preset) setIntervalSec(preset.intervalSec);
  }, [preset]);

  const load = useCallback(() => {
    fetchJson<State & { error?: string }>("/api/agent/scheduler")
      .then((j) => (j.error ? setErr(j.error) : (setState(j), setErr(null))))
      .catch((e) => setErr(String(e)));
  }, []);

  // 돌고 있는 동안은 5초마다 상태를 물어 저널도 함께 새로고침한다 — 스케줄러의 틱은
  // 이 탭이 모르는 사이에 행을 만들기 때문이다.
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 5000);
    return () => clearInterval(id);
  }, [load]);
  const runs = state?.runs ?? 0;
  useEffect(() => {
    if (runs > 0) onChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs]);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetchJson<State & { error?: string }>("/api/agent/scheduler", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.error) setErr(r.error);
      else setState(r);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  const start = () => post({ action: "start", intervalSec });
  const stop = () => post({ action: "stop" });

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("3 · 스케줄러 (R-F)", "3 · Scheduler (R-F)")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "정한 간격마다 서버가 가격을 보고 규칙대로 삽니다. 탭을 닫아도 계속 돌고, 규칙을 바꾸면 다음 차례부터 바로 반영됩니다. 몇 번을 돌든 쓸 수 있는 금액과 기한은 체인이 지킵니다.",
          "At each interval the server checks the price and follows your rules. It keeps running after you close this tab, and a changed rule applies from the next run. However often it runs, the chain holds the budget and the deadline.",
        )}
      </p>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 12 }}>
        <label className="field">
          <span>{t("간격 (초)", "Interval (s)")}</span>
          <input
            type="number"
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
            style={{ width: 90 }}
            disabled={state?.running}
          />
        </label>
        {state?.running ? (
          <button onClick={stop} disabled={busy} className="trash">
            {busy ? "…" : t("정지", "Stop")}
          </button>
        ) : (
          <button onClick={start} disabled={busy}>
            {busy ? "…" : t("시작", "Start")}
          </button>
        )}
      </div>

      {state?.running && (
        <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>
          {t(`${state.intervalSec}초마다 실행 중`, `running every ${state.intervalSec} s`)} · {t(`지금까지 ${state.runs}번`, `${state.runs} runs so far`)}
          {state.lastVerdict && ` · ${t("마지막 결과", "last result")}: ${verdictLabel(state.lastVerdict, lang)}`}
          {state.busy && ` · ${t("지금 보는 중…", "checking now…")}`}
        </p>
      )}
      {!state?.running && state && state.runs > 0 && (
        <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>
          {t(`정지됨 · ${state.runs}번 실행`, `stopped after ${state.runs} runs`)}
          {state.lastVerdict && ` · ${t("마지막 결과", "last result")}: ${verdictLabel(state.lastVerdict, lang)}`}
        </p>
      )}
      {state?.lastError && (
        <p className="err" style={{ marginTop: 8, fontSize: 13 }}>
          {t("마지막 실행 오류: ", "last run error: ")}
          {state.lastError}
        </p>
      )}
      {err && <p className="err" style={{ marginTop: 8 }}>{err}</p>}
    </div>
  );
}
