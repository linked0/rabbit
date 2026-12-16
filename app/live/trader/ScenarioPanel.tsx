"use client";

// 오른쪽의 시나리오 패널 (B6, 2026-12-16). 여덟 시나리오를 한 탭에 하나씩, 단계마다 할 일과 보여야 할 것, 그리고 도와주는 버튼.
// 모양은 자율 에이전트 페이지의 패널을 따른다: 「전체」 탭은 없고, 표준과 프로토콜은 접어 둔다 (jay, 2026-12-15).
import { useState, type KeyboardEvent } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { SCENARIOS, presetText, type Bi, type Helper, type Preset, type Scenario, type Step, type Use } from "@/lib/trader-scenarios";
import type { Tried } from "@/lib/trader-try";
import type { Send } from "./Console";

type Props = { owner: string | null; send: Send; onLoad: (p: Preset) => void; portfolioUrl: string };

export default function ScenarioPanel(props: Props) {
  const { lang } = useLang();
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const title = pick(lang, "테스트 시나리오", "Test scenarios");
  const [tab, setTab] = useState(SCENARIOS[0].id);
  const now = SCENARIOS.find((s) => s.id === tab) ?? SCENARIOS[0];

  // 좌우 화살표로 탭 사이를 옮긴다.
  const onKey = (ev: KeyboardEvent) => {
    const by = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    ev.preventDefault();
    const next = SCENARIOS[(SCENARIOS.indexOf(now) + by + SCENARIOS.length) % SCENARIOS.length];
    setTab(next.id);
    document.getElementById(`trader-scn-${next.id}`)?.focus();
  };

  return (
    <aside className="jv-panel" aria-label={title}>
      <div className="jv-tabs" role="tablist" aria-label={title} onKeyDown={onKey}>
        {SCENARIOS.map((s) => (
          <button key={s.id} id={`trader-scn-${s.id}`} type="button" role="tab" aria-selected={s === now} tabIndex={s === now ? 0 : -1}
            className={`jv-tab${s === now ? " on" : ""}`} onClick={() => setTab(s.id)}>
            {tx(s.title)}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`trader-scn-${now.id}`}>
        <Steps key={now.id} s={now} {...props} />
      </div>
    </aside>
  );
}

/// 버튼을 누른 결과. said 는 Verex 나 거래소가 한 말 그대로다.
type Result = { text: string; said?: string; bad?: boolean };

function Steps({ s, owner, send, onLoad, portfolioUrl }: Props & { s: Scenario }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const [busy, setBusy] = useState<number | null>(null);
  const [results, setResults] = useState<Record<number, Result>>({});

  async function help(h: Exclude<Helper, "portfolio">): Promise<Result> {
    const { marketSlug, threshold } = s.preset;
    if (h === "load") {
      onLoad({ ...s.preset });
      return { text: t("채웠습니다.", "Filled in.") };
    }
    if (h === "over" || h === "under") {
      const r = (await send("/api/agent/scenario/move-ask", "POST", { slug: marketSlug, outcome: "Yes", side: h, price: threshold })) as { before: number | null; after: number | null };
      const [from, to] = [r.before, r.after].map((x) => x?.toFixed(2) ?? "—");
      return { text: from === to ? t(`이미 ${to}입니다.`, `Already at ${to}.`) : t(`움직였습니다 (${from} → ${to}).`, `Moved from ${from} to ${to}.`) };
    }
    const r = (await send("/api/trader/scenario", "POST", { try: h, owner, marketSlug })) as Tried;
    if (h === "agentHolds") return { text: t(`에이전트의 계정: ${r.agent?.jusd} jUSD, 이 마켓의 YES ${r.agent?.yes}개`, `The agent's account: ${r.agent?.jusd} jUSD and ${r.agent?.yes} YES in this market`) };
    if (h === "leave") return r.verex ? { text: t("Verex가 거절했습니다.", "Verex refused it."), said: r.verex, bad: true } : { text: t("주문이 대기 중입니다.", "The order is waiting.") };
    if (h === "askLeft") return r.exchange ? { text: t("거래소가 거절합니다.", "The exchange refuses it."), said: r.exchange } : { text: t("거래소가 아직 받아들입니다.", "The exchange still accepts it.") };
    if (h === "sell") {
      const bad = !r.verex || !r.exchange;
      return bad
        ? { text: t("거절되지 않았습니다. 주문은 곧바로 취소했습니다.", "It wasn't refused. The order was cancelled at once."), bad }
        : { text: t("Verex와 거래소가 모두 거절했습니다.", "Verex and the exchange both refused it."), said: `${r.verex} · ${r.exchange}` };
    }
    return r.verex
      ? { text: t("Verex가 거절했습니다.", "Verex refused it."), said: r.verex }
      : { text: t("Verex가 받아들였습니다. 승인이 아직 살아 있다는 뜻입니다. 주문은 곧바로 취소했습니다.", "Verex accepted it, so the approval is still live. The order was cancelled at once.") };
  }
  async function press(i: number, h: Exclude<Helper, "portfolio">) {
    setBusy(i);
    const r = await help(h).catch((e): Result => ({ text: t("하지 못했습니다.", "That didn't work."), said: String(e instanceof Error ? e.message : e), bad: true }));
    setResults((all) => ({ ...all, [i]: r }));
    setBusy(null);
  }

  return (
    <>
      <div className="stack-bubble-h">{tx(s.title)}</div>
      <p>{tx(s.proves)}</p>
      <div className="jv-k">{t("값", "Values")}</div>
      <p style={{ marginTop: 4 }}>{presetText(s.preset, lang)}</p>
      <div className="jv-k">{t("단계", "Steps")} · {s.steps.length}</div>
      <table className="jv-table">
        <thead>
          <tr><th style={{ width: 22 }}>#</th><th>{t("할 일 → 보여야 할 것", "Do → you should see")}</th></tr>
        </thead>
        <tbody>
          {s.steps.map((st, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                {tx(st.do)}
                <span className="jv-sub" style={{ marginTop: 3 }}>→ {tx(st.expect)}</span>
                <Help st={st} portfolioUrl={portfolioUrl} off={busy !== null || (st.helper !== "load" && !owner)} busy={busy === i} onPress={(h) => press(i, h)} />
                {results[i] && (
                  <span role="status" style={{ display: "block", marginTop: 5, overflowWrap: "anywhere", color: results[i].bad ? "var(--red)" : undefined }}>
                    <strong>{results[i].text}</strong>
                    {results[i].said && <span className="jv-sub">{results[i].said}</span>}
                  </span>
                )}
                <Uses uses={st.uses} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sub" style={{ fontSize: 12, marginTop: 10 }}>
        {t(
          "가격은 jay의 로컬 Verex에서 데모 지갑이 실제로 거래해서 움직입니다. 에이전트의 시험 주문은 0.01에 내서 체결되지 않고, Verex가 받아들이면 곧바로 취소합니다. 6번에서 남겨 두는 주문만 취소하지 않습니다.",
          "The price moves because a demo wallet really trades on jay's local Verex. The agent's test orders bid 0.01, so they don't fill, and any that Verex accepts are cancelled at once, except the one scenario 6 leaves waiting.",
        )}
      </p>
    </>
  );
}

function Help({ st, portfolioUrl, off, busy, onPress }: { st: Step; portfolioUrl: string; off: boolean; busy: boolean; onPress: (h: Exclude<Helper, "portfolio">) => void }) {
  const { lang } = useLang();
  const h = st.helper;
  if (!h) return null;
  if (h === "portfolio")
    return <a href={portfolioUrl} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 6, textDecoration: "underline" }}>{pick(lang, "Verex 포트폴리오 열기 ↗", "Open Verex's Portfolio ↗")}</a>;
  const names: Record<Exclude<Helper, "portfolio">, string> = {
    load: pick(lang, "값 채우기", "Load values"),
    over: pick(lang, "YES 매도호가 올리기", "Move the YES ask up"),
    under: pick(lang, "YES 매도호가 내리기", "Move the YES ask down"),
    buy: pick(lang, "주문 내 보기", "Try an order"),
    sell: pick(lang, "매도 주문 내 보기", "Try a sell order"),
    leave: pick(lang, "주문 남겨 두기", "Leave an order"),
    askLeft: pick(lang, "거래소에 묻기", "Ask the exchange"),
    agentHolds: pick(lang, "에이전트 계정 보기", "Show the agent's account"),
  };
  return <button type="button" disabled={off} onClick={() => onPress(h)} style={{ display: "block", marginTop: 6, fontSize: 12, padding: "4px 10px" }}>{busy ? "…" : names[h]}</button>;
}

/// 한 단계에서 쓰이는 표준과 프로토콜. 다 펼쳐 두면 어지러워서 접어 둔다.
function Uses({ uses }: { uses: Use[] }) {
  const { lang } = useLang();
  const n = new Set(uses.flatMap((u) => u.ids)).size;
  return (
    <details style={{ marginTop: 4 }}>
      <summary style={{ cursor: "pointer", width: "fit-content", fontSize: 11.5, color: "var(--muted)" }}>
        {n ? pick(lang, `표준 · 프로토콜 ${n}`, `Standards and protocols · ${n}`) : pick(lang, "표준 없음", "No standards")}
      </summary>
      <ul style={{ listStyle: "none", margin: "4px 0 2px", padding: 0, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
        {uses.map((u, i) => (
          <li key={i} style={{ marginTop: 3 }}>
            {u.ids.map((id) => <span key={id} className="jv-tag" style={{ marginLeft: 0, marginRight: 5 }}>{id}</span>)}
            {pick(lang, u.role.ko, u.role.en)}
          </li>
        ))}
      </ul>
    </details>
  );
}
