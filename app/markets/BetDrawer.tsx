"use client";

// Jayverse AA §3 — Bet 드로어: 아웃컴 토글, 금액, 견적. 설계: docs/features/jayverse-rabbit.md §3.
//
// 2026-12-02: 드로어는 더 이상 UserOp 를 보내지 않는다. 예전의 배치(approve + `fillOrder`)는
// `fillOrder` 가 오퍼레이터 전용이라 언제나 되돌아갔다 — 베팅이 될 수 없는 버튼이었다.
// verex 의 베팅은 **서명된 주문**으로만 들어간다: 지갑이 EIP-712 주문에 서명하고,
// verex 가 맞은편을 찾으면 오퍼레이터가 `matchOrders` 로 체결한다. 그래서 여기서는
// /api/markets/quote 의 견적과, 그 주문을 낼 verex 마켓 페이지 링크를 보여 준다.
import { useMemo, useState } from "react";
import type { VerexQuote } from "@/lib/verex-client";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "../live/agent/console/fetchJson";
import type { MarketCard } from "./MarketsClient";

type QuoteResponse = {
  error?: string;
  quote: VerexQuote;
  verexMarketUrl: string;
};

type Step =
  | { step: "idle" }
  | { step: "quoting" }
  | { step: "quoted"; quote: VerexQuote; verexMarketUrl: string }
  | { step: "error"; message: string };

export default function BetDrawer({
  market,
  onClose,
}: {
  market: MarketCard;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [outcomeIdx, setOutcomeIdx] = useState(0);
  const [amount, setAmount] = useState("5");
  const [state, setState] = useState<Step>({ step: "idle" });

  const outcome = market.outcomes[outcomeIdx];
  const jusd = Number(amount);
  // 카드가 이미 아는 가격으로 즉석 계산. 확정 견적(호가 mid)은 /api/markets/quote 가 낸다.
  const shares = useMemo(
    () => (jusd > 0 && outcome && outcome.price > 0 ? jusd / outcome.price : 0),
    [jusd, outcome],
  );
  const busy = state.step === "quoting";

  async function getQuote() {
    if (!outcome || !(jusd > 0)) return;
    try {
      setState({ step: "quoting" });
      const q = await fetchJson<QuoteResponse>(
        `/api/markets/quote?slug=${encodeURIComponent(market.slug)}&outcome=${encodeURIComponent(outcome.label)}&jusd=${jusd}`,
      );
      if (q.error) throw new Error(q.error);
      setState({ step: "quoted", quote: q.quote, verexMarketUrl: q.verexMarketUrl });
    } catch (e) {
      setState({ step: "error", message: String(e instanceof Error ? e.message : e) });
    }
  }

  return (
    <>
      {/* 카드 위로 열리는 드로어(§3) — 배경을 눌러 닫는다. */}
      <div
        onClick={busy ? undefined : onClose}
        style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 40 }}
      />
      <div
        className="panel"
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: "min(400px, 92vw)",
          zIndex: 41,
          overflowY: "auto",
          borderRadius: 0,
          background: "var(--background, #fff)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <strong>{market.title}</strong>
          <button type="button" onClick={onClose} disabled={busy} aria-label="close">
            ✕
          </button>
        </div>

        {/* 아웃컴 토글 */}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {market.outcomes.map((o, i) => (
            <button
              key={o.label}
              type="button"
              disabled={busy}
              onClick={() => {
                setOutcomeIdx(i);
                setState({ step: "idle" });
              }}
              style={{
                flex: 1,
                fontWeight: i === outcomeIdx ? 700 : 400,
                outline: i === outcomeIdx ? "2px solid var(--primary)" : "none",
              }}
            >
              {o.label} {o.price.toFixed(2)}
            </button>
          ))}
        </div>

        {/* 금액 + 즉석 계산 */}
        <div style={{ marginTop: 12 }}>
          <label className="sub" style={{ fontSize: 13 }}>
            {t("금액 (jUSD)", "Amount (jUSD)")}
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={amount}
            disabled={busy}
            onChange={(e) => {
              setAmount(e.target.value);
              setState({ step: "idle" });
            }}
            style={{ width: "100%", marginTop: 4 }}
          />
          {outcome && jusd > 0 && (
            <p className="sub" style={{ marginTop: 6, fontSize: 13 }}>
              {t("예상: ", "Est.: ")}
              <b>{shares.toFixed(2)}</b> {outcome.label} @ {outcome.price.toFixed(2)} ·{" "}
              {t("비용 ", "cost ")}
              {jusd.toFixed(2)} jUSD
            </p>
          )}
        </div>

        <div style={{ marginTop: 16 }}>
          <button type="button" style={{ width: "100%" }} disabled={busy || !(jusd > 0)} onClick={getQuote}>
            {state.step === "quoting"
              ? t("견적 받는 중…", "Getting a quote…")
              : state.step === "error"
                ? t("다시 시도", "Retry")
                : t("견적 받기", "Get a quote")}
          </button>
        </div>

        {state.step === "quoted" && (
          <div className="panel" style={{ marginTop: 12 }}>
            <strong>
              {state.quote.jusd.toFixed(2)} jUSD → {state.quote.shares.toFixed(2)} {state.quote.outcome} @{" "}
              {state.quote.price.toFixed(2)}
            </strong>
            <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
              <a href={state.verexMarketUrl} target="_blank" rel="noreferrer">
                {t("verex 에서 이 주문에 서명하기", "Sign this order on verex")} ↗
              </a>
            </p>
          </div>
        )}
        {state.step === "error" && (
          <p className="sub" style={{ marginTop: 8, color: "#dc2626", fontSize: 13 }}>
            {state.message}
          </p>
        )}

        <p className="sub" style={{ marginTop: 16, fontSize: 12 }}>
          {t(
            "베팅은 서명된 주문으로 들어갑니다. 지갑이 EIP-712 주문에 서명하면 verex 가 맞은편 주문을 찾고, 오퍼레이터가 matchOrders 로 체결합니다. 거래소의 fillOrder 는 오퍼레이터만 부를 수 있어서, 스마트 계정의 배치(approve + fillOrder)로는 베팅할 수 없습니다.",
            "Bets go in as signed orders. Your wallet signs an EIP-712 order, verex finds the other side, and the operator settles it with matchOrders. The exchange's fillOrder is operator-only, so a smart-account batch (approve + fillOrder) can't place a bet.",
          )}
        </p>
      </div>
    </>
  );
}
