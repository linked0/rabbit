"use client";

// 시나리오 패널. 콘솔 오른쪽(좁은 화면에서는 아래)에 시험 순서를 띄워, 이 페이지만으로 에이전트를 시험할 수 있게 한다.
// 2026-12-16 (스토어 ST6)에 Verex 거래의 여덟 가지가 스토어 쇼핑의 아홉 가지로 바뀌었다. 데이터는 lib/agent-test-scenarios.ts.
//
// 「값 채우기」는 1~3번 패널의 칸을 채우기만 한다. 위임도 규칙도 만들지 않는다 — 만드는 것은 사람이 각 패널의 버튼으로
// 해야 시나리오가 실제 화면의 흐름을 시험한다. 나머지 도우미는 체인에 물어보거나 스토어를 바꾼다(app/api/agent/scenario).
//
// 체크 표시는 브라우저에만 둔다. 서버에 저장하지 않는다.
import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { JUSD_DECIMALS, showJusd } from "@/lib/store-items";
import { TEST_SCENARIOS, presetText, type Bi, type ScenarioHelper, type ScenarioPreset } from "@/lib/agent-test-scenarios";
import { fetchJson } from "./fetchJson";

const PICK_KEY = "rabbit:agent-console:scenario";
/// 예전 시나리오와 이름이 겹치는 것이 있어, 그때의 체크가 새 단계에 붙지 않도록 열쇠를 새로 쓴다.
const TICKS_KEY = "rabbit:agent-console:store-scenario-ticks";

type Ticks = Record<string, boolean[]>;
type Shelf = { price: string; stock: string };
/// 스토어를 바꾸면 `before`/`now`, 물어보기만 했으면 `refused`(null 이면 체인이 허락한 것).
type Answer = { error?: string; before?: Shelf; now?: Shelf; refused?: string | null };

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

export default function ScenarioPanel({ onLoad, onChanged }: { onLoad: (preset: ScenarioPreset) => void; onChanged: () => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => t(b.ko, b.en);

  const [id, setId] = useState(TEST_SCENARIOS[0].id);
  const [ticks, setTicks] = useState<Ticks>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [result, setResult] = useState<{ step: number; text: string; ok: boolean } | null>(null);

  // 서버 렌더와 첫 화면을 같게 두고, 저장된 선택은 마운트 뒤에 읽는다.
  useEffect(() => {
    const saved = readJson<string | null>(PICK_KEY, null);
    if (saved && TEST_SCENARIOS.some((s) => s.id === saved)) setId(saved);
    setTicks(readJson<Ticks>(TICKS_KEY, {}));
  }, []);

  const scenario = TEST_SCENARIOS.find((s) => s.id === id) ?? TEST_SCENARIOS[0];
  const done = ticks[scenario.id] ?? [];

  function choose(next: string) {
    setId(next);
    setResult(null);
    writeJson(PICK_KEY, next);
  }
  function saveTicks(row: boolean[]) {
    const next = { ...ticks, [scenario.id]: row };
    setTicks(next);
    writeJson(TICKS_KEY, next);
  }
  function toggle(i: number) {
    const row = [...done];
    row[i] = !row[i];
    saveTicks(row);
  }

  /// 서버의 답을 사람이 읽을 한 줄로.
  function tell(helper: ScenarioHelper, a: Answer): { text: string; ok: boolean } {
    if (a.error) return { text: a.error, ok: false };
    if (a.before && a.now) {
      const jusd = (x: Shelf) => showJusd(Number(formatUnits(BigInt(x.price), JUSD_DECIMALS)));
      return {
        ok: true,
        text:
          helper === "sellOut" || helper === "restock"
            ? t(`재고가 ${a.before.stock}개에서 ${a.now.stock}개가 됐습니다.`, `Stock went from ${a.before.stock} to ${a.now.stock}.`)
            : t(`가격이 ${jusd(a.before)}에서 ${jusd(a.now)} jUSD가 됐습니다.`, `The price went from ${jusd(a.before)} to ${jusd(a.now)} jUSD.`),
      };
    }
    if (a.refused) return { ok: true, text: t(`체인이 거절했습니다: ${a.refused}. 보낸 것은 없습니다.`, `The chain refused: ${a.refused}. Nothing was sent.`) };
    return helper === "tryTransfer"
      ? { ok: false, text: t("체인이 허락했습니다. 위임이 정한 것보다 넓다는 뜻이니 쓰지 마세요. 보낸 것은 없습니다.", "The chain would allow it. The delegation is wider than it should be, so don't use it. Nothing was sent.") }
      : { ok: true, text: t("체인이 이 구매를 허락하겠다고 합니다. 보낸 것은 없습니다.", "The chain would allow this purchase. Nothing was sent.") };
  }

  async function press(step: number, helper: "loadValues" | ScenarioHelper) {
    if (helper === "loadValues") {
      onLoad(scenario.preset);
      return setResult({ step, ok: true, text: t("채웠습니다.", "Loaded.") });
    }
    setBusy(step);
    setResult(null);
    try {
      const a = await fetchJson<Answer>("/api/agent/scenario", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ do: helper }),
      });
      setResult({ step, ...tell(helper, a) });
      onChanged();
    } catch (e) {
      setResult({ step, ok: false, text: String(e instanceof Error ? e.message : e) });
    } finally {
      setBusy(null);
    }
  }

  const label: Record<"loadValues" | ScenarioHelper, string> = {
    loadValues: t("값 채우기", "Load values"),
    startSale: t("할인 시작", "Start a sale"),
    endSale: t("할인 끝", "End the sale"),
    sellOut: t("품절시키기", "Sell out"),
    restock: t("다시 채우기", "Restock"),
    tryPurchase: t("구매 시도해 보기", "Try a purchase"),
    tryTransfer: t("1 jUSD 빼내 보기", "Try to take 1 jUSD"),
  };

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("시나리오", "Scenarios")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 12.5 }}>
        {t(
          "이 페이지만으로 에이전트를 시험하는 아홉 가지 순서입니다. 「볼 것」에 적힌 대로 보이면 그 단계는 통과입니다. 가격과 재고를 바꾸는 버튼은 이 컴퓨터의 로컬 체인에 있는 스토어만 바꿉니다.",
          "Nine runs that test the agent from this page alone. A step passes when you see what its “Expect” line says. The buttons that change the price or the stock only touch the Store on this computer's local chain.",
        )}
      </p>

      <label className="field" style={{ marginTop: 10, display: "block" }}>
        <select
          value={scenario.id}
          onChange={(e) => choose(e.target.value)}
          style={{ width: "100%" }}
          disabled={busy !== null}
          aria-label={t("시나리오 고르기", "Pick a scenario")}
        >
          {TEST_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>{tx(s.title)}</option>
          ))}
        </select>
      </label>

      <p style={{ marginTop: 10, fontSize: 13.5 }}>{tx(scenario.proves)}</p>
      <p className="sub" style={{ marginTop: 6, fontSize: 12 }}>{presetText(scenario.preset, lang)}</p>

      <ol style={{ marginTop: 10, paddingLeft: 0, listStyle: "none" }}>
        {scenario.steps.map((s, i) => (
          <li key={i} data-step={i + 1} style={{ padding: "8px 0", borderTop: "1px solid #e2e8f0" }}>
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
            {s.helper && (
              <div style={{ margin: "6px 0 0 24px" }}>
                <button onClick={() => void press(i, s.helper!)} disabled={busy !== null} style={{ fontSize: 12.5, padding: "3px 10px" }}>
                  {busy === i ? "…" : label[s.helper]}
                </button>
                {result?.step === i && (
                  <p data-result className={result.ok ? "sub" : "err"} style={{ margin: "6px 0 0", fontSize: 12.5, overflowWrap: "anywhere" }}>{result.text}</p>
                )}
              </div>
            )}
            <p className="sub" style={{ margin: "4px 0 0 24px", fontSize: 12.5, overflowWrap: "anywhere" }}>
              <em>{t("볼 것: ", "Expect: ")}</em>
              {tx(s.expect)}
            </p>
          </li>
        ))}
      </ol>
      <button className="trash" onClick={() => saveTicks([])} style={{ marginTop: 8, fontSize: 12, padding: "2px 8px" }}>
        {t("체크 지우기", "Clear ticks")}
      </button>
    </div>
  );
}
