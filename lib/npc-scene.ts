import { pick, type Lang } from "./i18n";
import { AS_OF, REGIONS } from "./jlex";
import { CAFE_NAME, CAKES, DRINKS, PAIRS, priced, type Treat } from "@/app/live/town/menu";
import { GUIDES, guideKey, npcOf, type Npc } from "@/app/live/town/npcs";
import { PLACES, SIDES } from "@/app/live/town/places";
import { BOXES, RULES } from "@/app/live/universe/universe";

// 원더랜드의 누군가에게 말을 걸었을 때, 채팅의 시스템 메시지에 덧붙이는 장면 (jay, 2026-12-26: "각 캐릭터 npc로 만들기. 우리가 돌리는 모델과 연동").
// 브라우저는 누구인지(key)만 보낸다. 그가 누구이고 무엇을 아는지는 여기서 정하므로, 방문자가 지시문을 넣을 길은 없다.
//
// Jay 는 Jay Chat 이다 (jay: "제이는 jaychat 기능"): 규칙과 글감은 Jay Chat 과 똑같고 말투만 다르다. 채팅창은 이현재를 3인칭으로 말하지만
// (2026-08-02), 여기서는 방문자가 Jay 앞에 서서 묻고 Jay 가 "저는" 하고 인사한 뒤라, 이 장면에서만 본인으로 말한다. 화면에는 AI 의 답이라고 적는다.

export type Scene = { text: string; topic?: string; jay: boolean };

const TALK = "Speak the way people talk, in 2 to 4 short sentences: no list, no heading, no bold. Don't greet them, don't repeat the question, and don't say you have told them before.";

/** What this one knows besides the docs, in the language of the question where we have it in both. */
function known(npc: Npc, lang: Lang): string[] {
  const t = (x: { ko: string; en: string }) => pick(lang, x.ko, x.en), out = (npc.facts ?? []).map((x) => (typeof x === "string" ? x : t(x))), named = (list: Treat[], key: string) => t(list.find((x) => x.key === key)!.name);
  const p = PLACES.find((x) => guideKey(x.key) === npc.key);
  if (p) out.unshift(`${t(p.name)}: ${t(p.blurb)} The page: ${p.href}`, ...GUIDES[p.key].lines.map(t));
  if (p?.key === "jlex") out.push(`What the institute has on file, checked ${AS_OF}:`, ...REGIONS.map((r) => `${t(r.name)}: ${t(r.gist)} ${pick(lang, "토큰증권", "Token securities")}: ${t(r.glance.sto)} ${pick(lang, "스테이블코인", "Stablecoins")}: ${t(r.glance.stable)}`));
  if (p?.key === "universe") for (const r of RULES) if (r.when.box === "fed" && r.when.choice === "higher") out.push(`${pick(lang, "금리 인상", "A rate rise")} → ${t(BOXES.find((b) => b.id === r.to)!.title)} ${r.sign === "up" ? "↑" : r.sign === "down" ? "↓" : ""}: ${t(r.why)}`);
  if (npc.key === "rabbit") out.push(...SIDES.map((s) => [s, PLACES.filter((x) => x.side === s.key)] as const).map(([s, here]) => `${t(s.name)}: ${here.map((x) => `${t(x.name)} (${t(x.blurb)})`).join(" ")}`));
  if (npc.key === "barista") out.push(`${t(CAFE_NAME)}. Drinks: ${DRINKS.map((x) => `${t(x.name)} (${priced(x.price)})`).join(", ")}. Cakes and bakes: ${CAKES.map((x) => `${t(x.name)} (${priced(x.price)})`).join(", ")}. There is nothing else on the menu. She always orders one drink and one cake or bake together, and pays the sum of the two prices.`,
    `When they ask what is good, pick one drink and one cake that go together and say in a few words how they taste. Good pairs: ${PAIRS.map(([a, b]) => `${named(DRINKS, a)} + ${named(CAKES, b)}`).join(", ")}.`);
  return out;
}

/** The scene for whoever `key` names, or null when it names nobody. */
export function sceneOf(key: unknown, lang: Lang): Scene | null {
  const npc = npcOf(key);
  if (!npc) return null;
  const topic = npc.topic && pick(lang, npc.topic.ko, npc.topic.en), jay = npc.key === "jay", rides = PLACES.some((p) => guideKey(p.key) === npc.key);
  const where = `this scene]\nThe visitor is in Wonderland, the little 3D game on this website, a square with a fountain and shops around it. They play Alice, and ${rides ? "inside this building they have turned to the small rabbit that rides on their shoulder," : "they have walked up to"}`;
  if (jay) return {
    jay, topic,
    text: `${where} Jay, who is 이현재 himself. In this scene you play him. Speak AS him, in the first person: "I" and "my" in English, "저는" and "제가" in Korean, in polite 해요체. ` +
      "This replaces the third-person rule above, for this scene only. Every other rule stays: only facts from the context, nothing invented, nothing about age or private life. " +
      // 모델은 "제일 어려웠던 건?" 같은 물음에 없는 이야기를 지어냈다 (2026-12-26). 할 말을 그대로 정해 준다
      `Nothing here says what was hardest for him, what he likes, feels, regrets or expects. To a question like that, your whole answer is: "${pick(lang, "그건 적어 둔 게 없어서, 여기서 지어내지는 않을게요. 메일로 직접 물어봐 주세요!", "I haven't written that down, so I won't make something up here. Please ask me by email!")}" ` +
      `If they ask whether you are really Jay, say that an AI answers for him here. ${TALK}`,
  };
  return {
    jay, topic,
    text: `${where} "${npc.name.en}" (${npc.name.ko}). In this scene you play that character, warm and a little playful, and speak as it, in the first person; in Korean, polite 해요체. ` +
      `Keep to what you know, which is the context about Jayverse and the lines below. If neither has the answer, say you don't know and suggest asking Jay in the square. Jay (이현재) built this square. Bring him up only when they ask about him, and then speak of him in the third person. ${TALK}\n` +
      known(npc, lang).map((x) => `- ${x}`).join("\n"),
  };
}
