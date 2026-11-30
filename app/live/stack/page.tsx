import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import StackRun from "./StackRun";

// Bird View (jay, 2026-11-02 손그림, 2026-11-03 "한 번의 실행"에서 개명). 여섯 개의 라이브 데모가 각자 한 조각씩만 보여 주던
// 것을 한 화면에 모아, **어느 순서로 맞물리는지**를 보여 주는 페이지.
//
// **페이지에는 판만 있다** (jay, 같은 날 세 번째 손그림: "only display diagram · this page doesn't
// have fixed width · all the detailed description … through a menu item of each popup"). 표준 표와
// 계획 패널은 각 말풍선의 "표준" 버튼 뒤로 들어갔고, main 의 960px 상한은 이 페이지에서 푼다.
// ?s=jayverse 는 각본이 아니라 시스템 지도라 제목과 소개도 따로 (jay, 2026-11-30).
export default function StackPage({ searchParams }: { searchParams: { s?: string } }) {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const s = searchParams?.s;
  const map = !s || s === "jayverse" || !["agentic", "canton", "relay"].includes(s); // 기본 판 = 지도 (StackRun 의 asScenario 와 같은 규칙)
  return (
    <>
      <Nav />
      <main className="stack-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>{map ? t("Bird View — Jayverse 시스템 지도", "Bird View — the Jayverse system map") : t("Bird View — 여섯 데모가 어떻게 맞물리나", "Bird View — how the six demos coordinate")}</h1>
        <p className="sub">
          {map
            ? t(
                "포털, 데모, 서비스, 체인, 클라우드가 실제로 어떻게 이어져 있는지 한 장에. 상태는 확인한 날짜 기준입니다.",
                "How the portal, demos, services, chains and cloud actually connect, on one page. Status is as of the date shown.",
              )
            : t(
                "지출 한 건을 처음부터 끝까지 돌려 보는 판입니다 — 누가 무엇을 쥐고 있고, 누가 막는지. 각본이고, 실제로 도는 것은 말풍선이 링크하는 여섯 데모입니다.",
                "One spend, start to finish, as a board you run — who holds what, and who refuses. Scripted; the things that run are the six demos the bubbles link to.",
              )}
        </p>
        <StackRun lang={lang} />
      </main>
    </>
  );
}
