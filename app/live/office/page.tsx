import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import OfficeClient from "./OfficeClient";
import { RUN_S } from "@/lib/faye/spec";

const RUN_MIN = Math.round(RUN_S / 60);

// Agent Office (jay, 2026-12-01: "create a item after Jayverse ecosystem named Agent Office or something. implement the
// feature we discussed"). Faye 와 서브에이전트들이 Jayverse 의 제품 기획과 미래를 두고 이야기한다. 명세는 lib/faye/spec.ts.
// 2026-12-02: 주제는 방문자가 목록에서 고르고, 고른 뒤 10분만 이어진다.
export default function OfficePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main className="office-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Agent Office</h1>
        <p className="sub">
          {t(
            `Faye 와 서브에이전트 다섯이 Jayverse 의 제품 기획과 앞날을 두고 회의합니다. 목록에서 주제를 고르면 그 주제로 ${RUN_MIN}분 동안 10초에 한 줄씩 이어지고, 그 뒤에는 토큰을 아끼려고 멈춥니다. 주제는 저절로 바뀌지 않으며, 12턴마다 기록자가 회의록을 남기고 같은 주제로 더 깊이 들어갑니다.`,
            `Faye and five subagents hold a running meeting about Jayverse product plans and where things are heading. Pick a topic and the meeting runs on it for ${RUN_MIN} minutes, one line every 10 seconds, then stops to save tokens. Topics never change on their own: every 12 turns the Scribe writes minutes and the team goes deeper on the same topic.`,
          )}
        </p>
        <OfficeClient lang={lang} />
      </main>
    </>
  );
}
