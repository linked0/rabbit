import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { auth, isOwnerEmail } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { ROUND_S } from "@/lib/office/spec";
import OfficeClient from "./OfficeClient";

const ROUND_MIN = Math.round(ROUND_S / 60);

// Agent Office — 2026-12-15 에 jay 의 손그림대로 새로 만들었다(명세 lib/office/spec.ts). 처음 것(2026-12-01, Faye)은 지웠다.
// 읽기는 누구나, 주제 시작 · 멈춤 · 맨 끝의 "다음"은 오너만 — 그래서 여기서 오너인지를 알려 준다(버튼만 끄는 것이고, 막는 것은 API).
export default async function OfficePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const session = await auth();
  const isOwner = isOwnerEmail(session?.user?.email);
  return (
    <>
      <Nav />
      <main className="office-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Agent Office</h1>
        <p className="sub">
          {t(
            `주제 하나를 두고 에이전트 몇이 탁자에 둘러앉습니다. 진행 중인 주제에서는 ${ROUND_MIN}분마다 모두가 한 마디씩 보태고, 화면에서는 ▶ 로 한 마디씩 다시 돌려 봅니다. 맨 끝에서 ▶ 를 누르면 다음 차례의 에이전트가 바로 의견을 냅니다.`,
            `A few agents sit around a table and discuss one topic. While a topic runs, each of them adds one opinion every ${ROUND_MIN} minutes, and you replay the talk one opinion at a time with ▶. At the end, ▶ asks the next agent for a new opinion right away.`,
          )}
        </p>
        <OfficeClient lang={lang} isOwner={isOwner} />
      </main>
    </>
  );
}
