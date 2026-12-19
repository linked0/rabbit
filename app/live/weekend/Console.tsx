"use client";

// 주말 하나의 가격 그림과, 고른 시각에 규칙마다 무엇을 하고 있었는지 (2026-12-19).
// 시나리오를 누르면 그 시나리오의 주말로 그림이 바뀐다. 계산은 모두 lib/weekend-rules.ts 가 한다.
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { Bi } from "@/lib/demo-scenarios";
import { LINE, REOPEN, VOLUME_BAR, hourLabel, type Weekend, type WeekendId } from "@/lib/weekend-data";
import { RULES, type Replay } from "@/lib/weekend-rules";
import { WEEKEND_SCENARIOS } from "@/lib/weekend-scenarios";
import DemoScenarios from "../_demo/DemoScenarios";
import { useDemo } from "../_demo/useDemo";
import WeekendChart, { COLORS } from "./WeekendChart";
import styles from "./weekend.module.css";

type Played = Weekend & { results: Replay[] };
const usd = (n: number) => `$${n.toFixed(2)}`;
/// 처음 보여 줄 시각: 토큰이 가장 낮았던 때.
const lowest = (w: Weekend) => w.hours.reduce((low, h, i) => (h.token < w.hours[low].token ? i : low), 0);

export default function Console() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const { state, error } = useDemo<{ weekends: Played[] }>("/api/weekend/state");
  const [id, setId] = useState<WeekendId>("drop");
  const [picked, setPicked] = useState<number | null>(null);

  const show = (next: WeekendId) => { setId(next); setPicked(null); };
  const w = state?.weekends.find((x) => x.id === id);
  const hour = picked ?? (w ? lowest(w) : 0);

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        <div className={`panel ${styles.colors}`} style={{ marginTop: 0 }}>
          <div className="jv-tabs" role="group" aria-label={t("주말 고르기", "Choose a weekend")}>
            {state?.weekends.map((x) => (
              <button key={x.id} type="button" className={`jv-tab${x.id === id ? " on" : ""}`} aria-pressed={x.id === id} onClick={() => show(x.id)}>{tx(x.name)}</button>
            ))}
          </div>
          {error && <p role="alert" style={{ color: "var(--red)" }}>{error}</p>}
          {w && <WeekendView w={w} hour={hour} onHour={setPicked} />}
        </div>
      </div>
      <DemoScenarios scenarios={WEEKEND_SCENARIOS} api="/api/weekend" onDone={(s) => show(WEEKEND_SCENARIOS.find((x) => x.id === s)!.weekend)} />
    </div>
  );
}

function WeekendView({ w, hour, onHour }: { w: Played; hour: number; onHour: (h: number) => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const now = w.hours[hour];
  const smoothed = w.results.find((r) => r.rule === "smoothed")!;
  const traded = w.hours.slice(0, hour + 1).reduce((sum, h) => sum + h.volume, 0);
  const at = tx(hourLabel(hour));
  const open = w.hours[REOPEN].official;

  return (
    <>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>{tx(w.story)}</p>
      <WeekendChart w={w} hour={hour} onHour={onHour} />
      <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, marginTop: 6 }}>
        <span style={{ flex: "none" }}>{t("시각", "Hour")}</span>
        <input type="range" min={0} max={REOPEN} value={hour} onChange={(e) => onHour(Number(e.target.value))} aria-valuetext={at} style={{ flex: 1, minWidth: 0 }} />
      </label>
      <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.8 }}>
        <strong>{at}</strong> {t("(뉴욕)", "(New York)")}
        {([["official", t("공식", "Official"), now.official], ["token", t("토큰", "Token"), now.token], ["futures", t("선물", "Futures"), now.futures]] as const).map(([key, name, price]) => (
          <span key={key} style={{ marginLeft: 14, whiteSpace: "nowrap" }}>
            <i aria-hidden style={{ display: "inline-block", width: 14, height: 3, borderRadius: 2, marginRight: 5, verticalAlign: "middle", background: COLORS[key] }} />
            {name} <strong>{usd(price)}</strong>
          </span>
        ))}
        <span style={{ marginLeft: 14, whiteSpace: "nowrap" }}>
          {t("지금까지 거래", "Traded so far")} <strong>${(traded / 1e6).toFixed(2)}M</strong> {traded >= VOLUME_BAR ? t("(기준 $1M 넘음)", "(over the $1M bar)") : t("(기준 $1M 아래)", "(under the $1M bar)")}
        </span>
      </p>
      <table className="jv-table" style={{ marginTop: 14, fontSize: 13 }}>
        <thead>
          <tr><th style={{ width: "36%" }}>{t("규칙과 쓰는 가격", "Rule, and the price it uses")}</th><th style={{ width: "30%" }}>{at}</th><th>{t("주말이 끝난 뒤", "After the weekend")}</th></tr>
        </thead>
        <tbody>
          {RULES.map((rule) => {
            const r = w.results.find((x) => x.rule === rule.id)!;
            const step = r.steps[hour];
            const gone = r.liquidatedAt !== null && hour >= r.liquidatedAt;
            return (
              <tr key={rule.id}>
                <td><strong>{tx(rule.name)}</strong><span className="jv-sub">{tx(rule.acts)}</span></td>
                <td>
                  {gone ? <strong>{t("청산됨", "Liquidated")}</strong> : t("대출 유지", "Loan open")}
                  <span className="jv-sub">{t("판단한 가격", "Acts on")} {usd(step.price)}</span>
                  {step.stopped && <span style={{ display: "block" }}>{t("새 대출과 출금 멈춤", "New loans and withdrawals stopped")}</span>}
                </td>
                <td>
                  {r.liquidatedAt === null
                    ? t("청산 없음", "Not liquidated")
                    : <>
                        <strong style={{ color: r.right ? "var(--green)" : "var(--red)" }}>{r.right ? t("✓ 맞은 청산", "✓ Right") : t("✗ 틀린 청산", "✗ Wrong")}</strong>
                        <span className="jv-sub">
                          {tx(hourLabel(r.liquidatedAt))}{", "}
                          {r.liquidatedAt === REOPEN ? t("공식 가격이 돌아온 뒤", "when the official price was back") : t(`${REOPEN - r.liquidatedAt}시간 먼저`, `${REOPEN - r.liquidatedAt} hours early`)}
                        </span>
                      </>}
                  {r.steps.some((s) => s.stopped) && <span className="jv-sub">{t(`새 대출을 ${r.steps.filter((s) => s.stopped).length}시간 멈춤`, `New loans stopped for ${r.steps.filter((s) => s.stopped).length} h`)}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="sub" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
        {t(`공식 가격은 일요일 20시에 ${usd(open)}로 돌아왔습니다. 청산 기준 ${usd(LINE)}보다 ${open <= LINE ? "낮으니 청산이 맞았습니다" : "높으니 청산할 이유가 없었습니다"}.`,
           `The official price came back at ${usd(open)} on Sunday 20:00. The line is ${usd(LINE)}, so ${open <= LINE ? "a liquidation was right" : "there was no reason to liquidate"}.`)}
      </p>
    </>
  );
}
