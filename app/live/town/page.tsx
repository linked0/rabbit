import Link from "next/link";
import { auth, isListedOwner } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick, type Lang } from "@/lib/i18n";
import Nav from "../../Nav";
import TownLazy from "./TownLazy";
import { PLACES, STREETS } from "./places";
import type { Facts } from "./rooms";
import { chatModelsForViewer } from "@/lib/chat-models";
import { DOCS, STATUS, docHref } from "@/lib/jayverse-docs";
import { CHECKED, NODES } from "../stack/jayverse";
import { BOXES, RULES, CHECKED as RULES_CHECKED } from "../universe/universe";

// J-Town (jay, 2026-12-21, 손그림: "Rabbit Hole to J-Town"). 상단 메뉴의 토끼굴 자리에 온 동네 —
// 서비스마다 건물이 하나씩, 거리마다 나뉘어 있다. Unity 로 만든 토끼굴(/live/hole)과 3D 거리(/live/street)는 동네 안의 건물이 됐다.
// 상단바와 게임만 보인다 (jay, 2026-12-26). 건물 목록은 3D 를 그릴 수 없는 브라우저에서만 게임 대신 나온다. ?at=<건물> 은 그 건물 문 앞, ?in=<건물> 은 건물 안에서 시작한다(예: /live/town?in=office). 그 밖에는 늘 Gate 앞에서 시작한다.
export const metadata = { title: "J-Town — Jayverse" };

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
  const models = await chatModelsForViewer(); // 동네 사람들이 답할 모델. 떠 있는 토끼 채팅과 같다
  return (
    <>
      <Nav />
      <main className="jt-main">
        <h1 className="jt-name">{pick(lang, "제이타운", "J-Town")}</h1>
        <TownLazy lang={lang} facts={factsFor(lang)} owner={owner} models={models}>
          <section className="jt-places" aria-labelledby="jt-places-h">
            <h2 id="jt-places-h">{pick(lang, "건물 목록", "Every building")}</h2>
            <p className="sub">{pick(
              lang,
              "제이버스의 서비스마다 건물이 하나씩 있는 동네입니다. 베렉스 거리가 가운데로 지나고, 첫 사거리에서 거래소 거리와 에이전트 거리를, 다음 사거리에서 지갑 거리와 디파이 거리를 만납니다. 건물마다 안에 들어가 둘러볼 수 있고, 실제 사이트는 문 앞이나 이 목록에서 바로 열 수 있습니다.",
              "A town where every Jayverse service has a building. Verex Street runs through the middle. Exchange Street and Agent Street cross it at the first crossroads, and Wallet Street and DeFi Street at the second. You can go inside every building, and open the real site at its door or from this list.",
            )}</p>
            <div className="jt-streets">
              {STREETS.map((s) => {
                const here = PLACES.filter((p) => p.street === s.key);
                return here.length > 0 && (
                  <div key={s.key}>
                    <h3>{pick(lang, s.name.ko, s.name.en)}</h3>
                    <ul>
                      {here.map((p) => (
                        <li key={p.key}>
                          <Link href={p.href} data-key={p.key} prefetch={false}>
                            <span aria-hidden className="jt-i">{p.icon}</span>
                            <span><b>{pick(lang, p.name.ko, p.name.en)}</b><span className="jt-b">{pick(lang, p.blurb.ko, p.blurb.en)}</span></span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="sub">{pick(lang, "마을의 집 · 나무 · 등 모델은 Midnight Misfit Studio 의 것이고, 그 밖의 모델은 Quaternius 와 Kay Lousberg 가 자유 이용(CC0)으로 내놓은 것입니다.", "The village's houses, trees and lanterns are models by Midnight Misfit Studio. The other models are free (CC0) models by Quaternius and Kay Lousberg.")}</p>
          </section>
        </TownLazy>
      </main>
    </>
  );
}
