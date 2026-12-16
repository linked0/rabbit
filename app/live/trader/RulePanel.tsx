"use client";

// 규칙: "이 마켓의 YES 매도호가가 기준값보다 낮아지면 얼마어치를 산다, 몇 번까지" (B5).
import { useEffect, useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { DeskRule, TraderDesk } from "@/lib/trader-desk";
import type { Preset } from "@/lib/trader-scenarios";
import type { Act } from "./Console";

export default function RulePanel({ approvalId, desk, market, onMarket, preset, act }: {
  approvalId: string | null;
  desk: TraderDesk;
  market: string;
  onMarket: (slug: string) => void;
  preset: Preset | null;
  act: Act;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [markets, setMarkets] = useState<{ slug: string; title: string }[] | null>(null);
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("2");
  const [times, setTimes] = useState("1");
  useEffect(() => {
    if (!preset) return;
    setPrice(preset.threshold.toFixed(2));
    setSize(String(preset.sizeJusd));
    setTimes(String(preset.maxBuys));
  }, [preset]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!approvalId) return;
    fetch("/api/trader/markets").then((r) => (r.ok ? r.json() : Promise.reject())).then(setMarkets, () => setMarkets([]));
  }, [approvalId]);

  async function run(work: () => Promise<string | null>) {
    setBusy(true);
    setErr(await work());
    setBusy(false);
  }
  const add = () => run(async () => {
    const [threshold, sizeJusd, maxBuys] = [price, size, times].map((v) => (v.trim() ? Number(v) : NaN));
    if (!(threshold >= 0.02 && threshold <= 0.99)) return t("가격은 0.02에서 0.99 사이로 적어 주세요.", "The price must be from 0.02 to 0.99.");
    if (!(sizeJusd >= 0.01)) return t("한 번에 살 금액은 0.01 jUSD 이상이어야 합니다.", "Each buy must be at least 0.01 jUSD.");
    if (!Number.isInteger(maxBuys) || maxBuys < 1 || maxBuys > 100) return t("횟수는 1에서 100 사이의 정수로 적어 주세요.", "The number of buys must be a whole number from 1 to 100.");
    return act("/api/trader/rules", "POST", { approvalId, marketSlug: market, threshold, sizeJusd, maxBuys });
  });

  const state = (r: DeskRule) =>
    r.status === "DONE" ? t("다 샀음", "finished")
    : r.status === "PAUSED" ? t("마켓이 닫혀 멈춤", "paused, the market closed")
    : r.armed ? t("가격을 기다리는 중", "waiting for the price")
    : t("가격이 다시 올라가기를 기다리는 중", "waiting for the price to go back up");
  const label = (text: string) => <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{text}</span>;

  return (
    <div className="panel">
      <h2>{t("2. 규칙", "2. Rules")}</h2>
      <p className="sub" style={{ marginBottom: 14 }}>
        {t(
          "YES를 파는 가장 싼 값이 정한 가격보다 낮아지면 에이전트가 그 값에 한 번 삽니다. 가격이 다시 올라갔다가 내려와야 또 삽니다.",
          "When the cheapest YES on sale drops below your price, the agent buys once at that price. It buys again only after the price has gone back up and dropped again.",
        )}
      </p>

      {approvalId ? (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="field" style={{ flex: "1 1 240px", minWidth: 0 }}>
            {label(t("마켓", "Market"))}
            <select value={market} onChange={(e) => onMarket(e.target.value)} style={{ width: "100%" }}>
              <option value="">{markets && !markets.length ? t("열린 마켓이 없습니다", "No open market") : t("마켓을 고르세요", "Pick a market")}</option>
              {markets?.map((m) => <option key={m.slug} value={m.slug}>{m.title}</option>)}
            </select>
          </label>
          <label className="field">
            {label(t("이 가격보다 낮으면", "Buy below"))}
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder={desk.ask?.toFixed(2) ?? "0.50"} style={{ width: 90 }} />
          </label>
          <label className="field">
            {label(t("한 번에 (jUSD)", "Each buy (jUSD)"))}
            <input value={size} onChange={(e) => setSize(e.target.value)} inputMode="decimal" style={{ width: 100 }} />
          </label>
          <label className="field">
            {label(t("최대 횟수", "At most (buys)"))}
            <input value={times} onChange={(e) => setTimes(e.target.value)} inputMode="numeric" style={{ width: 90 }} />
          </label>
          <button onClick={add} disabled={busy || !market}>{busy ? "…" : t("규칙 추가", "Add rule")}</button>
        </div>
      ) : (
        <p className="sub" style={{ margin: 0 }}>
          {t("규칙은 승인에 딸려 있습니다. 먼저 위에서 에이전트를 승인해 주세요.", "Rules belong to an approval. Approve the agent above first.")}
        </p>
      )}
      {approvalId && market && (
        <p className="sub" style={{ margin: "10px 0 0" }}>
          {desk.ask === null
            ? t("지금 이 마켓에는 파는 YES가 없습니다.", "Nobody is selling YES in this market right now.")
            : t(`지금 YES의 가장 싼 값은 ${desk.ask.toFixed(2)} jUSD입니다.`, `The cheapest YES is ${desk.ask.toFixed(2)} jUSD right now.`)}
        </p>
      )}
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}

      {desk.rules.length > 0 && (
        <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0, fontSize: 14 }}>
          {desk.rules.map((r) => (
            <li key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: "1px solid var(--border)", opacity: r.status === "ACTIVE" ? 1 : 0.6 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ overflowWrap: "anywhere" }}>{markets?.find((m) => m.slug === r.marketSlug)?.title ?? r.marketSlug}</span>
                <span className="sub" style={{ display: "block", margin: "2px 0 0" }}>
                  {t(
                    `YES가 ${r.threshold.toFixed(2)}보다 낮으면 ${r.sizeJusd} jUSD · ${r.buys}/${r.maxBuys}번 · ${state(r)}`,
                    `YES below ${r.threshold.toFixed(2)}, ${r.sizeJusd} jUSD · ${r.buys} of ${r.maxBuys} buys · ${state(r)}`,
                  )}
                </span>
              </span>
              <button className="trash" disabled={busy} onClick={() => run(() => act(`/api/trader/rules/${r.id}`, "DELETE"))}>{t("지우기", "Remove")}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
