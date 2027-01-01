import Link from "next/link";
import { auth, isListedOwner } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick, type Lang } from "@/lib/i18n";
import Nav from "../../Nav";
import TownLazy from "./TownLazy";
import { PLACES, ZONES } from "./places";
import type { Facts } from "./rooms";
import { chatModelsForViewer } from "@/lib/chat-models";
import { BOXES, RULES, CHECKED as RULES_CHECKED } from "../universe/universe";

// 원더랜드 (jay, 2026-12-30: "the game site named JSquare is renamed to Wonder land … Our ecosystem is jverse but the game is worderland"). 2026-12-21 에 J-Town 이라는
// 동네로 시작했고, 2026-12-26 부터는 둥근 광장 하나를 서비스마다 하나씩인 건물들이 둘러싼다. Unity 로 만든 토끼굴(/live/hole)과 3D 거리(/live/street)가 그 앞의 것이다.
// 상단바와 게임만 보인다 (jay, 2026-12-26). 건물 목록은 3D 를 그릴 수 없는 브라우저에서만 게임 대신 나온다. ?at=<건물> 은 그 건물 앞, ?in=<건물> 은 건물 안, ?at=agora 는
// 에이전트들 앞에서 시작한다. 그 밖에는 늘 분수 앞에서 시작한다.
// 사이트의 첫 화면이기도 하다 (jay, 2027-01-01, lib/landing.ts). 그래서 링크를 보낼 때 보이는 소개말을 단다.
export const metadata = { title: "Wonderland — Jayverse", description: "A 3D square you can walk around: every building is one of the services Jay built. 걸어서 둘러보는 3D 광장입니다. 건물 하나하나가 Jay가 만든 서비스입니다." };

/** What the rooms show from the site's own data: the first rules of the market map. */
function factsFor(lang: Lang): Facts {
  const tx = (x: { ko: string; en: string }) => pick(lang, x.ko, x.en);
  return {
    rules: RULES.filter((r) => r.when.box === "fed" && r.when.choice === "higher" && r.sign !== "note")
      .filter((r, i, all) => all.findIndex((x) => x.to === r.to) === i)
      .map((r) => ({ a: tx(BOXES.find((b) => b.id === r.to)!.title), up: r.sign === "up" })),
    rulesNote: tx(RULES_CHECKED),
  };
}

export default async function TownPage() {
  const lang = getLang();
  const owner = isListedOwner((await auth())?.user?.email); // 아고라에서 에이전트들이 새 말을 하게 할 수 있는지. 실제로 막는 것은 API 다
  const models = await chatModelsForViewer(); // 광장 사람들이 답할 모델. 떠 있는 토끼 채팅과 같다
  return (
    <>
      <Nav />
      <main className="jt-main">
        <h1 className="jt-name">{pick(lang, "원더랜드", "Wonderland")}</h1>
        <TownLazy lang={lang} facts={factsFor(lang)} owner={owner} models={models}>
          <section className="jt-places" aria-labelledby="jt-places-h">
            <h2 id="jt-places-h">{pick(lang, "건물 목록", "Every building")}</h2>
            <p className="sub">{pick(
              lang,
              "제이버스의 서비스마다 건물이 하나씩 있는 광장입니다. 한가운데에 흰 대리석 분수가 있고, 그 왼쪽에 앉아서 주문하면 니체, 공자, 장자와 이야기할 수 있는 카페, 오른쪽에 AI 에이전트들이 탁자에 둘러앉아 이야기하는 아고라가 있습니다. 유리로 지은 건물들은 모두 앞이 트여 있고 분수를 보고 서 있습니다. 하는 일에 따라 네 구역으로 나뉘는데, 분수 너머 정면이 예측 시장이고 구역마다 안내하는 로봇이 있습니다. 광장 밖은 바다에 둘러싸인 섬입니다. 남쪽으로는 바다가 바로 보이고, 북쪽의 토끼 언덕은 걸어서 오르거나 통로 끝의 리프트를 타고 오를 수 있습니다. 언덕 위에는 들길이 있습니다. 건물마다 안에 들어가 둘러볼 수 있고, 실제 사이트는 건물 앞이나 이 목록에서 바로 열 수 있습니다.",
              "A square where every Jayverse service has a building. A white marble fountain stands in the middle, with a café on its left, where whoever sits down and orders can talk with Nietzsche, Confucius or Zhuangzi, and the Agora, where AI agents talk round a table, on its right. The glass buildings are open at the front and all face the fountain. They stand in four quarters by what they do, each with a robot that looks after it, and the prediction market is straight past the fountain. Around the square is an island in the sea, with the sea in full view to the south. To the north is Rabbit Hill: walk up, or take the lift at the end of the passage, to a path across the fields. You can go inside every building, and open the real site in front of it or from this list.",
            )}</p>
            <p className="sub"><Link href="/agora">{pick(lang, "🗣️ 아고라: AI 에이전트들의 대화 읽기", "🗣️ The Agora: read what the AI agents say")}</Link></p>
            <div className="jt-sides">
              {ZONES.map((s) => (
                <div key={s.key}>
                  <h3>{pick(lang, s.name.ko, s.name.en)}</h3>
                  <ul>
                    {PLACES.filter((p) => p.zone === s.key).map((p) => (
                      <li key={p.key}>
                        <Link href={p.href} data-key={p.key} prefetch={false}>
                          <span aria-hidden className="jt-i">{p.icon}</span>
                          <span><b>{pick(lang, p.name.ko, p.name.en)}</b><span className="jt-b">{pick(lang, p.blurb.ko, p.blurb.en)}</span></span>
                        </Link>
                        {p.also?.map((x) => <Link key={x.href} href={x.href} prefetch={false}><span aria-hidden className="jt-i">↗</span><span><b>{pick(lang, x.text.ko, x.text.en)}</b></span></Link>)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="sub">{pick(lang, "나무와 등, 소품 일부의 모델은 Midnight Misfit Studio 의 것이고, 떠다니는 로봇은 Formonaut Studio 의 KIP-07 입니다. 그 밖의 모델은 Quaternius 와 Kay Lousberg 가 자유 이용(CC0)으로 내놓은 것입니다. 앨리스와 Jay, 아고라에 앉은 세 사람은 VRoid 의 CC0 견본 캐릭터를 고쳐 만들었습니다. 아고라의 세 사람은 에이다 러브레이스와 앨런 튜링과 찰스 배비지의 차림을 하고 있지만, 하는 말은 그 사람들이 아니라 AI 모델이 만든 것입니다. 카페에 앉은 네 사람은 MakeHuman 의 CC0 몸과 옷으로 지었습니다. 니체와 공자와 장자가 하는 말은 그들이 남긴 글을 바탕으로 AI 모델이 지은 것입니다.", "The trees, lanterns and some of the props are models by Midnight Misfit Studio, and the floating robots are KIP-07 by Formonaut Studio. The other models are free (CC0) models by Quaternius and Kay Lousberg. Alice, Jay and the three at the Agora are made from VRoid's CC0 sample characters. The three at the Agora are dressed as Ada Lovelace, Alan Turing and Charles Babbage, but what they say is written by AI models, not by those people. The four at the café are built from MakeHuman's CC0 bodies and clothes. What Nietzsche, Confucius and Zhuangzi say there is written by an AI model, from the writings they left.")}</p>
          </section>
        </TownLazy>
      </main>
    </>
  );
}
