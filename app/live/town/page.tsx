import Link from "next/link";
import { auth, isListedOwner } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick, type Lang } from "@/lib/i18n";
import Nav from "../../Nav";
import TownLazy from "./TownLazy";
import { PLACES, SIDES } from "./places";
import type { Facts } from "./rooms";
import { chatModelsForViewer } from "@/lib/chat-models";
import { DOCS, STATUS, docHref } from "@/lib/jayverse-docs";
import { CHECKED, NODES } from "../stack/jayverse";
import { BOXES, RULES, CHECKED as RULES_CHECKED } from "../universe/universe";

// J-Square (jay, 2026-12-26, 손그림: "그냥 그림같은 광장이 좋을 듯 j-town이 아니라 j-square"). 2026-12-21 에 J-Town 이라는 동네로 시작했고(손그림: "Rabbit Hole
// to J-Town"), 이제는 둥근 광장 하나를 서비스마다 하나씩인 건물들이 둘러싼다. Unity 로 만든 토끼굴(/live/hole)과 3D 거리(/live/street)도 그 안의 건물이다.
// 상단바와 게임만 보인다 (jay, 2026-12-26). 건물 목록은 3D 를 그릴 수 없는 브라우저에서만 게임 대신 나온다. ?at=<건물> 은 그 건물 문 앞, ?in=<건물> 은 건물 안에서 시작한다(예: /live/town?in=office). 그 밖에는 늘 분수 앞에서 시작한다.
export const metadata = { title: "J-Square — Jayverse" };

/** What the rooms show from the site's own data: the map's statuses, the docs and the first rules of the market map. */
function factsFor(lang: Lang): Facts {
  const tx = (x: { ko: string; en: string }) => pick(lang, x.ko, x.en);
  return {
    map: (["live", "partial", "plan"] as const).map((s) => { const of = NODES.filter((n) => n.status === s); return { status: tx(STATUS[s]), n: of.length, names: of.map((n) => tx(n.title)).join(", ") }; }),
    mapNote: pick(lang, `제이버스 지도의 표시, ${CHECKED.ko}`, `As marked on the Jayverse map, ${CHECKED.en}`),
    docs: DOCS.map((d) => ({ title: tx(d.title), href: docHref(d.slug) })),
    rules: RULES.filter((r) => r.when.box === "fed" && r.when.choice === "higher" && r.sign !== "note")
      .filter((r, i, all) => all.findIndex((x) => x.to === r.to) === i)
      .map((r) => ({ a: tx(BOXES.find((b) => b.id === r.to)!.title), up: r.sign === "up" })),
    rulesNote: tx(RULES_CHECKED),
  };
}

export default async function TownPage() {
  const lang = getLang();
  const owner = isListedOwner((await auth())?.user?.email); // 에이전트 오피스의 방에서 대화를 이어 갈 수 있는지. 실제로 막는 것은 API 다
  const models = await chatModelsForViewer(); // 광장 사람들이 답할 모델. 떠 있는 토끼 채팅과 같다
  return (
    <>
      <Nav />
      <main className="jt-main">
        <h1 className="jt-name">{pick(lang, "제이스퀘어", "J-Square")}</h1>
        <TownLazy lang={lang} facts={factsFor(lang)} owner={owner} models={models}>
          <section className="jt-places" aria-labelledby="jt-places-h">
            <h2 id="jt-places-h">{pick(lang, "건물 목록", "Every building")}</h2>
            <p className="sub">{pick(
              lang,
              "제이버스의 서비스마다 건물이 하나씩 있는 광장입니다. 한가운데에 배 모양 분수가 있고, 건물들이 그 둘레에 서 있습니다. 돈과 주식은 동쪽에, 에이전트는 서쪽에 모여 있습니다. 건물마다 안에 들어가 둘러볼 수 있고, 실제 사이트는 문 앞이나 이 목록에서 바로 열 수 있습니다.",
              "A square where every Jayverse service has a building. A boat-shaped fountain stands in the middle, with the buildings all round it: money and shares on the east side, and the agents on the west. You can go inside every building, and open the real site at its door or from this list.",
            )}</p>
            <div className="jt-sides">
              {SIDES.map((s) => (
                <div key={s.key}>
                  <h3>{pick(lang, s.name.ko, s.name.en)}</h3>
                  <ul>
                    {PLACES.filter((p) => p.side === s.key).map((p) => (
                      <li key={p.key}>
                        <Link href={p.href} data-key={p.key} prefetch={false}>
                          <span aria-hidden className="jt-i">{p.icon}</span>
                          <span><b>{pick(lang, p.name.ko, p.name.en)}</b><span className="jt-b">{pick(lang, p.blurb.ko, p.blurb.en)}</span></span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="sub">{pick(lang, "마을의 집 · 나무 · 등 모델은 Midnight Misfit Studio 의 것이고, 그 밖의 모델은 Quaternius 와 Kay Lousberg 가 자유 이용(CC0)으로 내놓은 것입니다.", "The village's houses, trees and lanterns are models by Midnight Misfit Studio. The other models are free (CC0) models by Quaternius and Kay Lousberg.")}</p>
          </section>
        </TownLazy>
      </main>
    </>
  );
}
