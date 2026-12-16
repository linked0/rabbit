"use client";

// J2 / R-E — 저널.
//
// **skip 이 핵심이다.** 산 것만 보여주는 저널은 능력을 보여주고, 대부분의 행이 "값이 한도보다 비싸다 → 사지 않음"인
// 저널은 판단이 판단임을 보여준다. 체인만으로는 재구성할 수 없는 것이 정확히 이것 — 하지 않은 일은 체인에 없다.
//
// 그래서 거절마다 **서로 다른 색과 이름**을 갖는다. 특히 SKIP_EXHAUSTED(예산 소진)와 SKIP_EXPIRED(만료)는 다른 경계가
// 작동한 것이라 같은 모양으로 렌더링되면 데모의 주장이 지워진다.
//
// 2026-12-15 (스토어 ST5): 스토어 구매의 줄은 사람이 읽는 이름으로 부른다. 그 전의 Verex 거래 줄은 그때 이름 그대로 둔다.
import { useCallback, useEffect, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick, type Lang } from "@/lib/i18n";
import { showJusd } from "@/lib/store-items";
import { fetchJson } from "./fetchJson";
import { Addr } from "./Preflight";

type Cited = { id: string; headline: string | null; source: string | null; missing: boolean };
type Tick = {
  id: string;
  createdAt: string;
  marketSlug: string;
  outcome: string;
  bestBid: string | null;
  bestAsk: string | null;
  p: string | null;
  rationale: string | null;
  verdict: string;
  reason: string;
  /// 거래한 틱에만 있다. TRADED 인데 null 이면 인출 뒤 verex 주문이 실패한 틱이다(아래 `drawnOrderFailed`).
  verexOrderId: string | null;
  spentJusd: string;
  budgetLeftJusd: string | null;
  /// 기준값 전략의 틱에만 있다 (2026-12-10, spec 5.4). threshold 가 있으면 "→ p" 대신 가격과 기준값을 나란히 그린다.
  ruleId: string | null;
  threshold: string | null;
  /// 스토어에서 산(또는 사지 않은) 줄에만 있다 (2026-12-15).
  itemId: number | null;
  txHash: string | null;
  cited: Cited[];
};

export const VERDICT_STYLE: Record<string, { bg: string; fg: string }> = {
  TRADED: { bg: "#dcfce7", fg: "#166534" },
  SKIP_COOLDOWN: { bg: "#e0f2fe", fg: "#075985" },
  SKIP_EDGE: { bg: "#f1f5f9", fg: "#475569" },
  SKIP_BUDGET: { bg: "#fef3c7", fg: "#92400e" },
  SKIP_EXHAUSTED: { bg: "#ffedd5", fg: "#9a3412" },
  SKIP_EXPIRED: { bg: "#fee2e2", fg: "#991b1b" },
  SKIP_NO_ESTIMATE: { bg: "#ede9fe", fg: "#5b21b6" },
  // 기준값 전략의 두 판정 (2026-12-10). 기존 일곱 색과 겹치지 않게 청록·분홍.
  SKIP_NOT_CROSSED: { bg: "#ccfbf1", fg: "#115e59" },
  SKIP_NOT_ARMED: { bg: "#fce7f3", fg: "#9d174d" },
};

/// 스토어 줄의 판정 이름. 저장된 값(TickVerdict)은 Verex 때의 것을 그대로 쓰고 화면에서만 바꿔 부른다.
export function verdictLabel(verdict: string, lang: Lang): string {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  switch (verdict) {
    case "TRADED": return t("구매함", "BOUGHT");
    case "SKIP_NOT_CROSSED": return t("한도보다 비쌈", "OVER THE LIMIT");
    case "SKIP_NOT_ARMED": return t("이번 할인엔 이미 삼", "ALREADY BOUGHT");
    case "SKIP_BUDGET": return t("예산 부족", "OVER BUDGET");
    case "SKIP_EXHAUSTED": return t("예산 소진", "BUDGET SPENT");
    case "SKIP_EXPIRED": return t("위임 끝남", "MANDATE ENDED");
    case "SKIP_EDGE": return t("살 수 없음", "CAN'T BUY");
    default: return verdict;
  }
}

/// 구매를 보냈지만 답을 못 들은 스토어 줄. 샀다고도 못 샀다고도 할 수 없어 따로 부른다.
const unconfirmed = (x: Pick<Tick, "itemId" | "verdict" | "spentJusd">) => x.itemId !== null && x.verdict === "TRADED" && Number(x.spentJusd) === 0;

/// 인출은 됐는데 verex 주문이 실패한 틱 (wave 2F, 2026-12-02). Verex 때의 줄에만 있다 — 스토어 구매에는 주문 id 가 없다.
///
/// 그때의 틱은 이 경우를 TRADED + `verexOrderId: null` 로 남겼다 — 스키마에 맞는
/// 판정이 없고(T18, rabbit 스키마 변경 없음), TRADED 여야 쿨다운이 걸려 다음 틱이 또 뽑지
/// 않는다. 정상 TRADED 는 언제나 verex 주문 id 를 갖는다(`placeSignedLimitOrder` 의 orderId).
/// 그래서 저장된 값은 그대로 두고 **화면에서만** 가른다: 초록 TRADED 와 같은 배지로 그리면
/// 실패한 주문이 한눈에 거래처럼 보인다.
function drawnOrderFailed(x: Pick<Tick, "itemId" | "verdict" | "verexOrderId">): boolean {
  return x.itemId === null && x.verdict === "TRADED" && !x.verexOrderId;
}

/// SKIP_BUDGET 의 연한 호박색과 헷갈리지 않게, 더 진한 바탕에 테두리를 둔다.
const DRAWN_ORDER_FAILED_STYLE = { bg: "#fde68a", fg: "#78350f", border: "1px solid #d97706" };

/// 판정 배지. 저장된 값과 다르게 부르는 두 경우(인출 후 주문 실패, 답을 못 들은 구매)는 같은 호박색으로 눈에 띄게 한다.
function VerdictBadge({ tick, lang }: { tick: Tick; lang: Lang }) {
  const odd = drawnOrderFailed(tick)
    ? { id: "DRAWN_ORDER_FAILED", label: pick(lang, "인출됨 · 주문 실패", "drawn, order failed") }
    : unconfirmed(tick)
      ? { id: "UNCONFIRMED", label: pick(lang, "보냄 · 확인 안 됨", "SENT, NOT CONFIRMED") }
      : null;
  const st = odd ? DRAWN_ORDER_FAILED_STYLE : VERDICT_STYLE[tick.verdict] ?? { bg: "#f1f5f9", fg: "#475569" };
  return (
    <span
      className="poc-badge"
      data-verdict={odd?.id ?? tick.verdict}
      style={{ background: st.bg, color: st.fg, border: odd ? DRAWN_ORDER_FAILED_STYLE.border : undefined, display: "inline-block" }}
    >
      {odd?.label ?? (tick.itemId === null ? tick.verdict : verdictLabel(tick.verdict, lang))}
    </span>
  );
}

// 수동 "틱 한 번 실행" 버튼은 제거됐다 (jay, 2026-09-02) — 틱을 부르는 것은 이제
// 스케줄러(R-F)뿐이다. 저널은 읽기 전용 관측 창이 된다.
export default function JournalPanel({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const reload = useCallback(async () => {
    // 읽기 실패도 화면에 남긴다. 이 catch 가 없으면 처리되지 않은 rejection 이
    // 되어 브라우저 콘솔에만 뜨고, 페이지는 빈 저널을 정상인 척 보여준다.
    try {
      const r = await fetchJson<{ error?: string; ticks: Tick[] }>("/api/agent/tick");
      if (r.error) return setErr(r.error);
      setTicks(r.ticks);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  const skips = ticks.filter((x) => x.verdict !== "TRADED").length;
  // 인출 후 주문 실패는 "행동 없음"이 아니다(돈이 움직였다) — skip 수에는 넣지 않고 따로 센다.
  const drawnFailed = ticks.filter(drawnOrderFailed).length;

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <strong>{t("4 · 저널 (R-E)", "4 · Journal (R-E)")}</strong>
        <span className="sub" style={{ fontSize: 13 }}>
          {t(
            `최근 ${ticks.length}건 중 ${skips}건은 아무것도 사지 않음`,
            `${skips} of the last ${ticks.length} bought nothing`,
          )}
          {drawnFailed > 0 &&
            t(
              ` · ${drawnFailed}건은 인출 후 주문 실패`,
              ` · ${drawnFailed} drew funds but the order failed`,
            )}
        </span>
      </div>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "스케줄러가 한 번 돌 때마다 규칙별로 한 줄씩 남습니다. 사지 않은 이유도 적히고, 체인이 거절했다면 체인이 댄 이유가 그대로 실립니다.",
          "Every run leaves one row per rule. Rows that bought nothing say why, and when the chain refused, the reason is the chain's own words.",
        )}
      </p>

      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}

      <div style={{ overflowX: "auto", marginTop: 12 }}>
        {/* tableLayout fixed + 비율 폭 (jay, 2026-09-02). 거절 사유에는 revert 데이터의
            끊기지 않는 16진수 덩어리가 실려 오는데, auto 레이아웃은 그 한 칸에 맞춰
            표 전체를 넓힌다. 폭을 고정하고 산문 칸은 아무 데서나 줄바꿈하게 한다.
            좁은 화면에서는 표만 옆으로 민다 — 그대로 줄이면 배지가 가격을 덮는다. */}
        <table style={{ width: "100%", minWidth: 640, tableLayout: "fixed", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: "left" }}>
              <th style={{ padding: "6px 8px", width: "12%" }}>{t("시각", "Time")}</th>
              <th style={{ padding: "6px 8px", width: "20%", textAlign: "left" }}>{t("결과", "Result")}</th>
              <th style={{ padding: "6px 8px", width: "15%", textAlign: "left" }}>{t("가격 / 한도", "Price / limit")}</th>
              <th style={{ padding: "6px 8px", width: "39%", textAlign: "left" }}>{t("이유", "Reason")}</th>
              <th style={{ padding: "6px 8px", width: "14%", textAlign: "right" }}>{t("남은 예산", "Budget left")}</th>
            </tr>
          </thead>
          <tbody>
            {ticks.map((x) => {
              return (
                <tr key={x.id} style={{ borderTop: "1px solid #e2e8f0", verticalAlign: "top" }}>
                  <td style={{ padding: "6px 8px", fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                    {new Date(x.createdAt).toLocaleTimeString()}
                  </td>
                  <td style={{ padding: "6px 8px", textAlign: "left" }}>
                    <VerdictBadge tick={x} lang={lang} />
                  </td>
                  <td style={{ padding: "6px 8px", textAlign: "left", fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                    {x.itemId !== null ? (
                      <>{x.bestAsk === null ? "—" : showJusd(Number(x.bestAsk))} / {showJusd(Number(x.threshold))}</>
                    ) : (
                      <>
                        {x.bestBid ?? "—"} / {x.bestAsk ?? "—"}
                        {x.threshold !== null ? (
                          <div>ask {x.bestAsk ?? "—"} vs {Number(x.threshold).toFixed(2)}</div>
                        ) : (
                          x.p !== null && <> → {Number(x.p).toFixed(2)}</>
                        )}
                      </>
                    )}
                  </td>
                  <td style={{ padding: "6px 8px", textAlign: "left", overflowWrap: "anywhere" }}>
                    {x.reason}
                    {x.rationale && <div className="sub" style={{ fontSize: 12 }}>{x.rationale}</div>}
                    {x.txHash && <div className="sub" style={{ fontSize: 12 }}>{t("트랜잭션", "transaction")} <Addr a={x.txHash} /></div>}
                    {/* 예전 뉴스 전략의 줄이 인용한 증거. 삭제된 증거는 조용히 빠지지 않는다 — 그 사실이 기록이다. */}
                    {x.cited.map((c) => (
                      <div key={c.id} className="sub" style={{ fontSize: 12 }}>
                        {c.missing ? (
                          <em style={{ color: "#b45309" }}>{t("삭제된 항목", "deleted item")} {c.id.slice(0, 6)}</em>
                        ) : (
                          <>
                            {c.headline}
                            {c.source && <> · {c.source}</>}
                          </>
                        )}
                      </div>
                    ))}
                  </td>
                  <td style={{ padding: "6px 8px", textAlign: "right", fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                    {Number(x.spentJusd) > 0 && <>−{Number(x.spentJusd).toFixed(2)} · </>}
                    {x.budgetLeftJusd === null ? "—" : Number(x.budgetLeftJusd).toFixed(2)}
                  </td>
                </tr>
              );
            })}
            {ticks.length === 0 && (
              <tr>
                <td colSpan={5} className="sub" style={{ padding: "10px 8px" }}>
                  {t("아직 기록이 없습니다.", "Nothing yet.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
