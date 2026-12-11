"use client";

// 시나리오 패널 (plan S4, spec 6.3, 2026-12-11). 콘솔 오른쪽(좁은 화면에서는 아래)에 테스트 시나리오를 띄워,
// 페이지만으로 에이전트를 시험할 수 있게 한다. 데이터는 lib/agent-test-scenarios.ts 한 곳에 있다.
//
// 도우미 둘(D11): 「값 채우기」는 시나리오의 값을 콘솔 칸에 넣기만 한다 — 규칙도 위임도 만들지 않는다. 만드는 것은
// 사람이 각 패널의 버튼으로 한다(그래야 시나리오가 실제 화면의 흐름을 시험한다). 「매도호가 옮기기」는 로컬 Verex 의
// 데모 지갑으로 거래해 가격을 기준값 너머로 옮긴다(app/api/agent/scenario/move-ask).
//
// 체크 표시는 브라우저에만 둔다(spec 6.3) — 서버에 저장하지 않는다.
import { useEffect, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "./fetchJson";
import {
  TEST_SCENARIOS,
  scenarioPrice,
  type ScenarioPreset,
  type TestScenario,
} from "@/lib/agent-test-scenarios";

const PICK_KEY = "rabbit:agent-console:scenario";
const TICKS_KEY = "rabbit:agent-console:scenario-ticks";

type Ticks = Record<string, boolean[]>;
type MoveResult = { ok?: boolean; message?: string; error?: string };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장소가 막힌 브라우저에서는 이 탭에서만 기억한다 */
  }
}

export default function ScenarioPanel({
  marketSlug,
  outcome,
  onLoad,
  onChanged,
}: {
  marketSlug: string | null;
  outcome: string;
  onLoad: (preset: ScenarioPreset) => void;
  onChanged: () => void;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: { ko: string; en: string }) => pick(lang, b.ko, b.en);

  const [id, setId] = useState(TEST_SCENARIOS[0].id);
  const [ticks, setTicks] = useState<Ticks>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ step: number; text: string; ok: boolean } | null>(null);
  const [loaded, setLoaded] = useState<number | null>(null);

  // 서버 렌더와 첫 화면을 같게 두고, 저장된 선택은 마운트 뒤에 읽는다.
  useEffect(() => {
    const saved = readJson<string | null>(PICK_KEY, null);
    if (saved && TEST_SCENARIOS.some((s) => s.id === saved)) setId(saved);
    setTicks(readJson<Ticks>(TICKS_KEY, {}));
  }, []);

  const scenario: TestScenario = TEST_SCENARIOS.find((s) => s.id === id) ?? TEST_SCENARIOS[0];
  const price = scenarioPrice(scenario);
  const done = ticks[scenario.id] ?? [];

  function choose(next: string) {
    setId(next);
    setResult(null);
    setLoaded(null);
    writeJson(PICK_KEY, next);
  }
  function toggle(i: number) {
    const row = [...(ticks[scenario.id] ?? [])];
    row[i] = !row[i];
    const next = { ...ticks, [scenario.id]: row };
    setTicks(next);
    writeJson(TICKS_KEY, next);
  }
  function clearTicks() {
    const next = { ...ticks };
    delete next[scenario.id];
    setTicks(next);
    writeJson(TICKS_KEY, next);
  }

  async function move(step: number, side: "under" | "over") {
    if (!marketSlug) {
      setResult({ step, ok: false, text: t("먼저 위쪽에서 마켓을 고르세요.", "Pick a market above first.") });
      return;
    }
    setBusy(`${step}`);
    setResult(null);
    try {
      const r = await fetchJson<MoveResult>("/api/agent/scenario/move-ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: marketSlug, outcome, side, price }),
      });
      setResult({ step, ok: Boolean(r.ok), text: r.error ?? r.message ?? "—" });
      onChanged();
    } catch (e) {
      setResult({ step, ok: false, text: String(e instanceof Error ? e.message : e) });
    } finally {
      setBusy(null);
    }
  }

  function load(step: number) {
    onLoad(scenario.preset);
    setLoaded(step);
  }

  const p = scenario.preset;
  const values: string[] = [];
  if (p.mandate) {
    values.push(
      t(
        `상한 ${p.mandate.capJusd} jUSD · 만료 ${p.mandate.expiresInMin}분`,
        `cap ${p.mandate.capJusd} jUSD · expires in ${p.mandate.expiresInMin} min`,
      ),
    );
  }
  if (p.rule) {
    values.push(
      t(
        `규칙: ${outcome.toUpperCase()} 매도호가 ${p.rule.direction === "BELOW" ? "<" : ">"} ${p.rule.threshold.toFixed(2)}, ${p.rule.sizeJusd} jUSD, ${p.rule.maxBuys}회`,
        `rule: ${outcome.toUpperCase()} ask ${p.rule.direction === "BELOW" ? "<" : ">"} ${p.rule.threshold.toFixed(2)}, ${p.rule.sizeJusd} jUSD, ${p.rule.maxBuys} buys`,
      ),
    );
  }
  if (p.strategy) {
    values.push(
      t(
        `${p.strategy === "threshold" ? "기준값" : "뉴스"} 전략, ${p.intervalSec ?? 60}초마다`,
        `${p.strategy} strategy every ${p.intervalSec ?? 60} s`,
      ),
    );
  }
  if (p.dials) {
    const d = p.dials;
    const parts = [
      d.cooldownSec !== undefined && t(`쿨다운 ${d.cooldownSec}초`, `cooldown ${d.cooldownSec} s`),
      d.edgeThreshold !== undefined && `edge ${d.edgeThreshold}`,
      d.sizeJusd !== undefined && t(`주문 ${d.sizeJusd} jUSD`, `order ${d.sizeJusd} jUSD`),
      d.newsWithinHours !== undefined && t(`뉴스 창 ${d.newsWithinHours}시간`, `news window ${d.newsWithinHours} h`),
    ].filter(Boolean);
    if (parts.length) values.push(parts.join(" · "));
  }

  const helperLabel = (h: "loadValues" | "moveAskUnder" | "moveAskOver") =>
    h === "loadValues"
      ? t("값 채우기", "Load values")
      : h === "moveAskUnder"
        ? t(`YES 매도호가를 ${price.toFixed(2)} 아래로`, `Move the YES ask under ${price.toFixed(2)}`)
        : t(`YES 매도호가를 ${price.toFixed(2)} 위로`, `Move the YES ask over ${price.toFixed(2)}`);

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("시나리오", "Scenarios")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 12.5 }}>
        {t(
          "이 페이지만으로 에이전트를 시험하는 여덟 가지 순서입니다. 각 단계의 「볼 것」이 그대로 보이면 통과입니다. 가격 도우미는 로컬 Verex 의 데모 지갑 #9 로 거래하며, 이 기계의 Verex 에서만 동작합니다.",
          "Eight runs that test the agent from this page alone. A step passes when you see what its “expect” line says. The price helpers trade from Verex demo wallet #9 and work only against the Verex on this machine.",
        )}
      </p>

      <label className="field" style={{ marginTop: 10, display: "block" }}>
        <select
          value={scenario.id}
          onChange={(e) => choose(e.target.value)}
          style={{ width: "100%" }}
          aria-label={t("시나리오 고르기", "Pick a scenario")}
        >
          {TEST_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>{tx(s.title)}</option>
          ))}
        </select>
      </label>

      <p style={{ marginTop: 10, fontSize: 13.5 }}>{tx(scenario.proves)}</p>
      {values.length > 0 && (
        <p className="sub" style={{ marginTop: 6, fontSize: 12, fontFamily: "ui-monospace, monospace" }}>
          {values.join(" · ")}
        </p>
      )}

      <ol style={{ marginTop: 10, paddingLeft: 0, listStyle: "none" }}>
        {scenario.steps.map((s, i) => (
          <li key={i} style={{ padding: "8px 0", borderTop: "1px solid #e2e8f0" }}>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={Boolean(done[i])}
                onChange={() => toggle(i)}
                style={{ marginTop: 3, width: "auto", flex: "0 0 auto" }}
              />
              <span style={{ fontSize: 13.5, textDecoration: done[i] ? "line-through" : undefined, opacity: done[i] ? 0.6 : 1 }}>
                <strong>{i + 1}.</strong> {tx(s.do)}
              </span>
            </label>
            <p className="sub" style={{ margin: "4px 0 0 24px", fontSize: 12.5 }}>
              <em>{t("볼 것: ", "Expect: ")}</em>
              {tx(s.expect)}
            </p>
            {s.helper && (
              <div style={{ margin: "6px 0 0 24px" }}>
                <button
                  onClick={() =>
                    s.helper === "loadValues" ? load(i) : void move(i, s.helper === "moveAskUnder" ? "under" : "over")
                  }
                  disabled={busy !== null}
                  style={{ fontSize: 12.5, padding: "3px 10px" }}
                >
                  {busy === `${i}` ? "…" : helperLabel(s.helper)}
                </button>
                {s.helper === "loadValues" && loaded === i && (
                  <span className="sub" style={{ marginLeft: 8, fontSize: 12 }}>{t("채웠습니다", "loaded")}</span>
                )}
                {result?.step === i && (
                  <p className={result.ok ? "sub" : "err"} style={{ marginTop: 6, fontSize: 12.5 }}>{result.text}</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <button className="trash" onClick={clearTicks} style={{ marginTop: 8, fontSize: 12, padding: "2px 8px" }}>
        {t("체크 지우기", "Clear ticks")}
      </button>
    </div>
  );
}
