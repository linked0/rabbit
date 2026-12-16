"use client";

// 쇼핑 규칙 패널 (2026-12-15, 스토어 ST5). 예: "황금 당근이 3 jUSD 이하가 되면 한 개 산다, 최대 두 번".
// 2026-12-10 의 기준값 규칙 패널이 바뀐 것이다. 판단은 그대로 lib/agent-rule.ts 가 한다.
//
// 규칙은 위임 하나의 예산을 나눠 쓸 뿐이다. 한도와 만료는 여전히 체인이 지킨다 — 그래서 위임이 없으면 폼을 숨긴다.
import { useCallback, useEffect, useRef, useState } from "react";
import { formatUnits } from "viem";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import type { ScenarioPreset } from "@/lib/agent-test-scenarios";
import { CARROT, JUSD_DECIMALS, limitFault, showJusd, type StoreView } from "@/lib/store-items";
import { offDetail } from "@/lib/store-wallet";
import { fetchJson } from "./fetchJson";

type Rule = {
  id: string;
  /// 가격 한도. Prisma Decimal 은 문자열로 온다.
  threshold: string;
  quantity: number | null;
  maxBuys: number;
  buys: number;
  armed: boolean;
  status: "ACTIVE" | "PAUSED" | "DONE";
};

const wholeFrom1To100 = (s: string) => /^\d+$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= 100;

/// `preset` 은 시나리오 패널의 「값 채우기」다. 칸만 채우고, 규칙은 사람이 버튼으로 만든다.
export default function RulePanel({ refreshKey, onChanged, preset }: { refreshKey: number; onChanged: () => void; preset: ScenarioPreset | null }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const [shop, setShop] = useState<StoreView | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  // undefined = 아직 모름, null = 활성 위임 없음.
  const [mandateId, setMandateId] = useState<string | null | undefined>(undefined);
  const [limit, setLimit] = useState("3");
  const [quantity, setQuantity] = useState("1");
  const [maxBuys, setMaxBuys] = useState("2");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!preset) return;
    setLimit(String(preset.rule.limit));
    setQuantity(String(preset.rule.quantity));
    setMaxBuys(String(preset.rule.maxBuys));
  }, [preset]);
  // 목록을 읽지 못한 것과 누른 일이 실패한 것은 따로 적는다 — 한 칸에 두면 서로를 지운다.
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // 마지막으로 물은 것의 답만 쓴다 (ParticipantsPanel 과 같은 이유).
  const asked = useRef(0);
  const reload = useCallback(async () => {
    const me = ++asked.current;
    try {
      const [r, s] = await Promise.all([
        fetchJson<{ error?: string; mandateId: string | null; rules: Rule[] }>("/api/agent/rules"),
        fetchJson<StoreView>("/api/store"),
      ]);
      if (me !== asked.current) return;
      setShop(s);
      if (r.error) return setLoadErr(r.error);
      setLoadErr(null);
      setMandateId(r.mandateId);
      setRules(r.rules);
    } catch (e) {
      if (me === asked.current) setLoadErr(String(e instanceof Error ? e.message : e));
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

  function add() {
    if (limitFault(Number(limit)))
      return setErr(t("가격 한도는 0보다 크고 10000보다 작은 숫자로, 소수점 아래 6자리까지 적어 주세요.", "The price limit must be a number above 0 and under 10000, with at most 6 decimals."));
    if (!wholeFrom1To100(quantity) || !wholeFrom1To100(maxBuys))
      return setErr(t("수량과 최대 구매 횟수는 1부터 100까지의 정수로 적어 주세요.", "Quantity and max purchases must be whole numbers from 1 to 100."));
    void send("/api/agent/rules", "POST", { itemId: CARROT.id, limit: Number(limit), quantity: Number(quantity), maxBuys: Number(maxBuys) });
  }

  const stateOf = (r: Rule) =>
    r.status === "DONE" ? t("정한 횟수를 다 샀습니다", "all purchases made")
    : r.status === "PAUSED" ? t("일시정지", "paused")
    : r.armed ? t("할인을 기다리는 중", "waiting for a sale")
    : t("이번 할인에서는 이미 샀습니다", "already bought in this sale");

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("2 · 쇼핑 규칙", "2 · Shopping rule")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "스토어의 가격이 한도 이하로 내려오면 에이전트가 알아서 삽니다. 할인 한 번에 한 번만 사고, 가격이 한도 위로 올라갔다가 다시 내려와야 또 삽니다. 한도는 구매에도 같이 실려 가기 때문에, 사는 사이에 값이 올라 한도를 넘으면 스토어가 거절합니다.",
          "When the Store's price is at or under your limit, the agent buys on its own. It buys once per sale, and only buys again after the price has gone back over the limit and come down again. The limit travels with the purchase, so if the price jumps over it in the meantime, the Store refuses.",
        )}
      </p>

      <p style={{ marginTop: 10, fontSize: 14 }}>
        {t(CARROT.ko, CARROT.en)}{" "}
        {!shop ? (
          "…"
        ) : shop.ok ? (
          <span data-price={shop.price}>
            · {t("지금 가격", "price now")} <strong>{showJusd(Number(formatUnits(BigInt(shop.price), JUSD_DECIMALS)))}</strong> jUSD ·{" "}
            {t("재고", "in stock")} {shop.stock}
            {!shop.active && ` · ${t("판매 중지", "not on sale")}`}
          </span>
        ) : (
          <span className="sub">
            · {t("스토어를 읽지 못했습니다.", "Couldn't read the Store.")} {offDetail(shop.reason, lang)}
          </span>
        )}
      </p>

      {mandateId === null ? (
        <p className="sub" style={{ marginTop: 10 }}>
          {t("먼저 1번 패널에서 위임을 주세요. 규칙은 그 위임의 예산을 씁니다.", "Grant a mandate in panel 1 first. A rule spends that mandate's budget.")}
        </p>
      ) : (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", marginTop: 10 }}>
            <label className="field">
              <span>{t("가격 한도 (jUSD)", "Price limit (jUSD)")}</span>
              <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} style={{ width: 90 }} />
            </label>
            <label className="field">
              <span>{t("한 번에 살 수량", "Quantity per purchase")}</span>
              <input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} style={{ width: 90 }} />
            </label>
            <label className="field">
              <span>{t("최대 구매 횟수", "Max purchases")}</span>
              <input inputMode="numeric" value={maxBuys} onChange={(e) => setMaxBuys(e.target.value)} style={{ width: 90 }} />
            </label>
            <button onClick={add} disabled={busy || !mandateId}>{t("규칙 추가", "Add rule")}</button>
          </div>

          <ul style={{ marginTop: 12, paddingLeft: 0, listStyle: "none" }}>
            {rules.map((r) => (
              <li key={r.id} data-rule={r.id} style={{ padding: "6px 0", borderTop: "1px solid #e2e8f0", opacity: r.status === "ACTIVE" ? 1 : 0.6 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 13 }}>
                    {t(`${showJusd(Number(r.threshold))} jUSD 이하면 ${r.quantity ?? 1}개`, `${r.quantity ?? 1} at ${showJusd(Number(r.threshold))} jUSD or less`)}
                  </strong>
                  <span className="sub" style={{ fontSize: 12 }}>
                    {t(`${r.maxBuys}번 중 ${r.buys}번 구매`, `${r.buys} of ${r.maxBuys} purchases`)} · {stateOf(r)}
                  </span>
                  <span style={{ flex: 1 }} />
                  {r.status !== "DONE" && (
                    <button onClick={() => send(`/api/agent/rules/${r.id}`, "PATCH", { status: r.status === "ACTIVE" ? "PAUSED" : "ACTIVE" })} disabled={busy}
                      style={{ fontSize: 12, padding: "2px 8px" }}>
                      {r.status === "ACTIVE" ? t("일시정지", "Pause") : t("재개", "Resume")}
                    </button>
                  )}
                  <button className="trash" onClick={() => send(`/api/agent/rules/${r.id}`, "DELETE")} disabled={busy} aria-label={t("규칙 삭제", "Delete rule")}>×</button>
                </div>
              </li>
            ))}
            {rules.length === 0 && mandateId !== undefined && (
              <li className="sub" style={{ fontSize: 13 }}>
                {t("아직 규칙이 없습니다. 스케줄러를 시작하려면 하나 이상 있어야 합니다.", "No rules yet. The scheduler needs at least one to start.")}
              </li>
            )}
          </ul>
        </>
      )}
      {loadErr && <p className="err" style={{ marginTop: 10 }}>{loadErr}</p>}
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}
    </div>
  );
}
