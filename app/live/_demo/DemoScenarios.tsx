"use client";

// 오른쪽의 시나리오 패널 — 로컬 데모 다섯 개가 함께 쓴다 (2026-12-19, 계획의 F8). 모양은 두 에이전트 페이지의 패널을 따른다.
// 한 줄에 시나리오 하나: 단추, 보여야 할 것, 실제로 본 것. 단추는 POST {api}/scenario 로 {id} 를 보내고 ScenarioResult 를 받는다.
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { Bi, DemoScenario, ScenarioResult } from "@/lib/demo-scenarios";
import { ask } from "./useDemo";

type Ran = ScenarioResult | { error: string };

/// api 가 없으면(배포된 사이트) 단추 없이 설명만 보인다.
export default function DemoScenarios({ scenarios, api, onDone, note }: { scenarios: DemoScenario[]; api?: string; onDone?: (id: string) => void; note?: Bi }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const [busy, setBusy] = useState<string | null>(null);
  const [ran, setRan] = useState<Record<string, Ran>>({});

  async function run(id: string) {
    setBusy(id);
    const r = await ask<ScenarioResult>(`${api}/scenario`, { id }).catch((e): Ran => ({ error: String(e instanceof Error ? e.message : e) }));
    setRan((all) => ({ ...all, [id]: r }));
    setBusy(null);
    onDone?.(id);
  }

  return (
    <aside className="jv-panel" aria-label={t("테스트 시나리오", "Test scenarios")}>
      <div className="stack-bubble-h">{t("테스트 시나리오", "Test scenarios")} · {scenarios.length}</div>
      <table className="jv-table">
        <thead>
          <tr><th style={{ width: 22 }}>#</th><th style={{ width: "32%" }}>{t("시나리오", "Scenario")}</th><th>{t("보여야 할 것 → 실제로 본 것", "Should happen → did happen")}</th></tr>
        </thead>
        <tbody>
          {scenarios.map((s) => (
            <tr key={s.id}>
              <td>{s.id}</td>
              <td>
                <strong>{tx(s.title)}</strong>
                {api && (
                  <button type="button" disabled={busy !== null} onClick={() => run(s.id)} style={{ display: "block", marginTop: 6, fontSize: 12, padding: "4px 10px" }}>
                    {busy === s.id ? t("도는 중…", "Running…") : ran[s.id] ? t("다시 돌리기", "Run again") : t("돌리기", "Run")}
                  </button>
                )}
              </td>
              <td>
                {tx(s.expect)}
                <Did ran={ran[s.id]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="sub" style={{ fontSize: 12, marginTop: 10 }}>{tx(note)}</p>}
    </aside>
  );
}

function Did({ ran }: { ran?: Ran }) {
  const { lang } = useLang();
  if (!ran) return null;
  if ("error" in ran) return <p role="status" style={{ color: "var(--red)", overflowWrap: "anywhere" }}><strong>{pick(lang, "돌리지 못했습니다.", "It didn't run.")}</strong> {ran.error}</p>;
  return (
    <ul role="status" style={{ listStyle: "none", margin: "6px 0 0", padding: 0, overflowWrap: "anywhere" }}>
      {ran.checks.map((c, i) => (
        <li key={i} style={{ marginTop: 3, color: c.ok ? undefined : "var(--red)" }}>
          {c.ok ? "✓" : "✗"} {pick(lang, c.label.ko, c.label.en)}
          {c.detail && <span className="jv-sub">{typeof c.detail === "string" ? c.detail : pick(lang, c.detail.ko, c.detail.en)}</span>}
        </li>
      ))}
    </ul>
  );
}
