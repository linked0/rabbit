"use client";

// J2 — 콘솔 셸. 2026-12-15 (스토어 ST5)부터 쇼핑 에이전트의 조작판이다: 위임 → 규칙 → 스케줄러 → 저널.
// 2026-12-16 (ST6)에 시나리오 패널이 스토어 시나리오로 돌아왔다.
//
// **로컬 전용**이다. 스토어가 이 기계의 로컬 체인에만 있다.
//
// 내려간 것 (ST5): 마켓 선택과 뉴스 전략의 손잡이, 뉴스 패널(NewsPanel.tsx 는 저장소에 그대로 있다).
import { useCallback, useEffect, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import type { ScenarioPreset } from "@/lib/agent-test-scenarios";
import Preflight from "./Preflight";
import ParticipantsPanel from "./ParticipantsPanel";
import MandatePanel from "./MandatePanel";
import RulePanel from "./RulePanel";
import SchedulerPanel from "./SchedulerPanel";
import JournalPanel from "./JournalPanel";
import ScenarioPanel from "./ScenarioPanel";
import styles from "./Console.module.css";

/// 시나리오 패널을 열어 두었는지. 브라우저가 기억한다.
const SCENARIOS_OPEN_KEY = "rabbit:agent-console:scenarios-open";

export default function Console() {
  const { lang } = useLang();
  const [owner, setOwner] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const bump = useCallback(() => setRefreshKey((n) => n + 1), []);

  // 「값 채우기」. 1~3번 패널이 자기 칸을 여기서 채운다. 누를 때마다 새 객체라서, 같은 시나리오를 다시 불러도 다시 채워진다.
  const [preset, setPreset] = useState<ScenarioPreset | null>(null);

  // 열림 상태는 마운트 뒤에 읽는다 — 서버 렌더와 첫 화면이 같아야 하고, 저장소가 막힌 브라우저에서도 페이지가 돌아야 한다.
  const [scenariosOpen, setScenariosOpen] = useState(false);
  useEffect(() => {
    try {
      setScenariosOpen(window.localStorage.getItem(SCENARIOS_OPEN_KEY) === "1");
    } catch {
      /* 닫힌 채로 시작 */
    }
  }, []);
  function toggleScenarios() {
    setScenariosOpen(!scenariosOpen);
    try {
      window.localStorage.setItem(SCENARIOS_OPEN_KEY, scenariosOpen ? "0" : "1");
    } catch {
      /* 이 탭에서만 기억 */
    }
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
        <button onClick={toggleScenarios} aria-expanded={scenariosOpen} aria-controls="agent-scenarios">
          {scenariosOpen ? pick(lang, "시나리오 닫기", "Hide scenarios") : pick(lang, "시나리오", "Scenarios")}
        </button>
      </div>
      <div className={`${styles.layout} ${scenariosOpen ? styles.open : ""}`}>
        <div className={styles.main}>
          <Preflight owner={owner} refreshKey={refreshKey} />
          <ParticipantsPanel owner={owner} refreshKey={refreshKey} onChanged={bump} />
          <MandatePanel onOwner={setOwner} onChanged={bump} refreshKey={refreshKey} preset={preset} />
          <RulePanel refreshKey={refreshKey} onChanged={bump} preset={preset} />
          <SchedulerPanel onChanged={bump} preset={preset} />
          <JournalPanel refreshKey={refreshKey} />
        </div>
        {scenariosOpen && (
          <aside id="agent-scenarios" className={styles.side}>
            <ScenarioPanel onLoad={(p) => setPreset({ ...p })} onChanged={bump} />
          </aside>
        )}
      </div>
    </>
  );
}
