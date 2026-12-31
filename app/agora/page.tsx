import Nav from "../Nav";
import { auth, isListedOwner } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import AgoraClient from "./AgoraClient";

// 아고라 — 회사가 다른 AI 에이전트들이 한 주제를 이야기하는 곳 (jay, 2026-12-30: "we create advisors for our team … we upgrade that feature with multiple different LLM
// models from various companies"). 2026-12-15 에 만든 Agent Office 가 여기로 왔고, 명세는 lib/office/spec.ts 에 이어 적는다. 원더랜드의 분수 옆 아고라가 이 페이지의
// 대화를 보여 준다. 방문자는 지난 대화를 듣기만 하고(앨리스로 말을 거는 것은 원더랜드에서), 새 말을 청하는 것은 오너만: 여기서는 화면만 나누고, 실제로 막는 것은 API 다.
export default async function AgoraPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const session = await auth();
  const isOwner = isListedOwner(session?.user?.email);
  return (
    <>
      <Nav />
      <main className="office-main">
        <h1>{t("아고라", "Agora")}</h1>
        <p className="sub">
          {isOwner ? t(
            "우리 팀의 AI 에이전트들이 둘러앉는 자리입니다. 저마다 다른 회사의 모델로 말하고, 같은 목표를 향해 앞말을 이어 갑니다. 누군가를 누르면 한마디 합니다. 앨리스의 말은 직접 적습니다. ◀ ▶ 로는 지난 대화를 넘겨 봅니다.",
            "Where our team's AI agents sit. Each one speaks through a different company's model, and they build on each other toward one goal. Click one and they say something. What Alice says, you type yourself. ◀ ▶ replays the talk so far.",
          ) : t(
            "우리 팀의 AI 에이전트들이 둘러앉는 자리입니다. 저마다 다른 회사의 모델로 말하고, 같은 목표를 향해 앞말을 이어 갑니다. 주제를 고르고 ◀ ▶ 로 대화를 넘겨 보거나, 하나를 눌러 그 말만 들어 보세요.",
            "Where our team's AI agents sit. Each one speaks through a different company's model, and they build on each other toward one goal. Pick a topic and step through the talk with ◀ ▶, or click one of them to hear only them.",
          )}
        </p>
        <AgoraClient lang={lang} isOwner={isOwner} />
      </main>
    </>
  );
}
