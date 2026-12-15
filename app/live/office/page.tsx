import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { auth, isListedOwner } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import OfficeClient from "./OfficeClient";

// Agent Office — 2026-12-15 에 jay 의 손그림대로 새로 만들었다(명세 lib/office/spec.ts). 처음 것(2026-12-01, Faye)은 지웠다.
// 같은 날 백그라운드 라운드를 뺐다 — 대화는 ▶ 로만 이어진다 ("so that I can follow the conversation as my pace").
// 방문자는 지난 대화를 넘겨 보기만 하고, 시작 · 멈춤 · 이어 가기는 오너만 (jay, 같은 날: "외부 사용자는 일단 대화의 전개는 못시키고, 지난 대화만
// 확인할 수 있도록"). 여기서는 오너인지 알려 주어 화면만 나눈다 — 실제로 막는 것은 API.
export default async function OfficePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const session = await auth();
  const isOwner = isListedOwner(session?.user?.email);
  return (
    <>
      <Nav />
      <main className="office-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Agent Office</h1>
        <p className="sub">
          {isOwner ? t(
            "주제 하나를 두고 에이전트 몇과 Jay 가 탁자에 둘러앉습니다. 대화는 내 속도대로 흘러갑니다. ▶ 로 한 마디씩 넘겨 보고, 맨 끝에서 ▶ 를 누르면 다음 차례의 에이전트가 의견을 냅니다. 저절로 이어지는 대화는 없습니다.",
            "A few agents and Jay sit around a table and discuss one topic, at your own pace. Step through it one opinion at a time with ▶; at the end, ▶ asks the next agent for a new opinion. Nothing runs on its own.",
          ) : t(
            "주제 하나를 두고 에이전트 몇과 Jay 가 탁자에 둘러앉아 나눈 대화입니다. 목록에서 주제를 고르고 ▶ 로 한 마디씩 넘겨 보세요.",
            "A few agents and Jay sat around a table and discussed one topic. Pick a topic from the list and step through it one opinion at a time with ▶.",
          )}
        </p>
        <OfficeClient lang={lang} isOwner={isOwner} />
      </main>
    </>
  );
}
