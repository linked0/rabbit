"use client";

import { useState, type KeyboardEvent } from "react";
import type { Lang } from "@/lib/i18n";
import { TEST_SCENARIOS, presetText, type Bi, type ScenarioUse, type TestScenario } from "@/lib/agent-test-scenarios";

// 오른쪽 테스트 시나리오 패널 (jay, 2026-12-15: "In Autonomous Agent page, can you add scenarios that I will test on at
// the right of the page as a table or something like this" — Jayverse Ecosystem 패널 스크린샷을 붙여서).
// 시나리오는 새로 쓰지 않는다: 조작판의 ScenarioPanel 과 같은 lib/agent-test-scenarios.ts 를 읽기만
// 해서, 두 화면이 어긋날 수 없다. 공개 페이지라 버튼(값 채우기 · 할인 시작 등)은 없고, 실행은 조작판에서 한다.
// 모양은 Jayverse Ecosystem 의 패널(.jv-panel · .jv-tabs · .jv-table)을 그대로 쓴다.

// 「전체」 탭은 뺐고, 단계마다 거기서 실제로 쓰이는 표준과 프로토콜을 적는다 (jay, 2026-12-15: "전체는 빼주고, 각각의
// 스탭에서 어떤 표준과 프로토콜이 적용되는지 명시해줘"). 그 내용도 같은 데이터 파일의 `uses` 에 있다.

export default function ScenarioAside({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const tx = (b: Bi) => (lang === "ko" ? b.ko : b.en);
  const [tab, setTab] = useState<string>(TEST_SCENARIOS[0].id);
  const scenario = TEST_SCENARIOS.find((s) => s.id === tab) ?? TEST_SCENARIOS[0];

  // 좌우 화살표로 탭 사이를 옮긴다 (Jayverse Ecosystem 탭과 같은 동작).
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    ev.preventDefault();
    const n = TEST_SCENARIOS.length;
    const i = TEST_SCENARIOS.findIndex((x) => x.id === tab);
    const next = TEST_SCENARIOS[(i + (ev.key === "ArrowRight" ? 1 : -1) + n) % n];
    setTab(next.id);
    document.getElementById(`agent-scn-tab-${next.id}`)?.focus();
  };

  return (
    <aside className="jv-panel" aria-label={t("테스트 시나리오", "Test scenarios")}>
      <div className="jv-tabs" role="tablist" aria-label={t("테스트 시나리오", "Test scenarios")} onKeyDown={onKey}>
        {TEST_SCENARIOS.map((x) => (
          <button key={x.id} id={`agent-scn-tab-${x.id}`} type="button" role="tab" aria-selected={tab === x.id}
            tabIndex={tab === x.id ? 0 : -1} className={`jv-tab${tab === x.id ? " on" : ""}`} onClick={() => setTab(x.id)}>
            {tx(x.title)}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-labelledby={`agent-scn-tab-${tab}`}>
        <Scenario key={scenario.id} s={scenario} lang={lang} />
        <ConsoleNote lang={lang} />
      </div>
    </aside>
  );
}

function Scenario({ s, lang }: { s: TestScenario; lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const tx = (b: Bi) => (lang === "ko" ? b.ko : b.en);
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
                <Uses uses={st.uses} lang={lang} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sub" style={{ fontSize: 12, marginTop: 10 }}>
        {t(
          "표준은 Jayverse Wallet으로 Sepolia 포크에서 돌릴 때를 기준으로 적었습니다.",
          "The standards listed are for a run with the Jayverse Wallet on the Sepolia fork.",
        )}
      </p>
    </>
  );
}

// 한 단계에서 쓰이는 표준과 프로토콜. 다 펼쳐 두면 어지러워서 접어 두고, 줄을 눌러야 열린다 (jay, 2026-12-15: "make it show
// only when a button or link or something clicked"). 이름은 태그로, 하는 일은 그 옆에. 태그가 없는 줄은 지갑도 체인도 닿지 않는 단계다.
function Uses({ uses, lang }: { uses: ScenarioUse[]; lang: Lang }) {
  const ko = lang === "ko";
  const n = new Set(uses.flatMap((u) => u.ids)).size;
  return (
    <details style={{ marginTop: 4 }}>
      <summary style={{ cursor: "pointer", width: "fit-content", fontSize: 11.5, color: "var(--muted)" }}>
        {n === 0 ? (ko ? "표준 없음" : "No standards") : ko ? `표준 · 프로토콜 ${n}` : `Standards and protocols · ${n}`}
      </summary>
      <ul style={{ listStyle: "none", margin: "4px 0 2px", padding: 0, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
        {uses.map((u, i) => (
          <li key={i} style={{ marginTop: 3 }}>
            {u.ids.map((id) => (
              <span key={id} className="jv-tag" style={{ marginLeft: 0, marginRight: 5 }}>{id}</span>
            ))}
            {ko ? u.role.ko : u.role.en}
          </li>
        ))}
      </ul>
    </details>
  );
}

function ConsoleNote({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  return (
    <p className="sub" style={{ fontSize: 12, marginTop: 12 }}>
      {t("실행은 ", "Run them in the ")}
      <a href="/live/agent/console" style={{ textDecoration: "underline" }}>{t("조작판", "operator console")}</a>
      {t(
        "의 시나리오 패널에서 합니다. 단계에 나오는 버튼이 거기에 있고, NFT 시장이 있는 로컬 체인이 도는 컴퓨터에서만 열립니다.",
        "'s Scenarios panel, which has the buttons the steps mention. It opens only on the computer that runs the NFT Market's local chain.",
      )}
    </p>
  );
}
