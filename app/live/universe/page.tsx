import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import UniverseMap from "./UniverseMap";

// Markets (jay, 2026-12-15 — 처음 이름은 Universe Ecosystem, 같은 날 "Change the name of Universe Ecosystem to Market", 이어서 복수형으로) — 레일에서 Jayverse Ecosystem 바로 다음. Jayverse 지도가 jay 의 시스템이라면
// 이 판은 그 바깥, 시장의 원인과 결과다. 사실과 규칙은 ./universe.ts, 그림과 동작은 ./UniverseMap.tsx,
// 계획은 alice docs/tasks/plan-rabbit-universe-ecosystem.md.
export const metadata = {
  title: "Markets",
  description: "A cause-and-effect map of the market: tick a trigger such as a Fed rate move or a change in leverage, press Effect, and see which way it pushes stocks and coins, and why.",
};

export default function UniversePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main className="stack-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Markets</h1>
        <p className="sub">
          {t(
            "시장의 원인과 결과를 한 장에. 트리거에 체크하고 Effect 를 누르면 그 영향이 어디로 어떻게 전해지는지 보입니다. 손으로 적은 보통의 방향이며, 전망도 투자 조언도 아닙니다.",
            "Causes and effects in the market, on one page. Tick a trigger and press Effect to see where its effect goes and how. These are usual directions written by hand, not forecasts or investment advice.",
          )}
        </p>
        <UniverseMap lang={lang} />
      </main>
    </>
  );
}
