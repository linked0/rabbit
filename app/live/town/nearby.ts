import { bi, type Bi } from "@/lib/demo-scenarios";
import { CAFE_NAME, CAKES, DRINKS, priced, mealOf, type OrderStage, type Treat } from "./menu";
import { GUIDES, npcOf } from "./npcs";
import { PILGRIMS } from "./pilgrims";
import { onTop, viewAt, type Outlook } from "./ground";
import { AGORA_ICON, AGORA_NAME, CAFE, ORDER_NEAR, PLACES, SQUARE_NAME, beyond, doorOf, inAgora, inCafe, nearest, placeOf, type Place } from "./places";
import { ASK_NEAR } from "./walk";

// 어깨의 토끼를 누르면 뜨는 카드의 위쪽: 앨리스가 지금 있는 곳의 이야기와, 다음에 할 만한 일 (jay, 2026-12-27: "누르면 지갑정보등이 나타나고, 주변 상황에
// 맞는 관련 정보가 뜨도록 해줘", "다음에 할만한 일 목록도 넣어주고"). 그림 없이 셈만 하므로 검사할 수 있다 (scripts/town-nearby.test.mts).
// 할 일은 지금 있는 곳에서 이어지는 것이 먼저고, 이 브라우저에서 이미 해 본 일은 빠진다.

type Folk = Record<string, { x: number; z: number } | undefined>;
type Order = { item: string; stage: OrderStage } | null;
/** What a line of the to-do list does: go into a building, walk up to somebody and ask, order at the café, hear the agents at the Agora, or walk to a lookout (`key`). */
export type Todo = { id: string; icon: string; text: Bi; act: "enter" | "ask" | "cafe" | "agora" | "view"; key?: string };
export type Nearby = { key: string; icon: string; title: Bi; lines: Bi[]; todo: Todo[] };

const both = (f: (l: "ko" | "en") => string): Bi => bi(f("en"), f("ko"));
const range = (l: Treat[]) => { const p = l.map((x) => x.price); return `${Math.min(...p)}~${priced(Math.max(...p))}`; };

/** The line of a building's own guide worth hearing at its door, where there is one that makes sense from outside. */
const TIP: Record<string, number> = { verex: 1, townhall: 1, store: 1, exchange: 1, jbroker: 1, jbacked: 2, agent: 1, chains: 1, defi: 1 };
/** Where to go after a building: the one its story goes on in. */
const THEN: Record<string, string> = { verex: "agent", agent: "verex", defi: "wallet", wallet: "store", store: "agent", chains: "exchange", exchange: "jbroker", jbroker: "jcustody", jcustody: "jbacked", jbacked: "townhall", townhall: "verex" };
/** Worth doing on a first visit, in this order. */
const FIRST: [id: string, icon: string, text: Bi, act: Todo["act"], key?: string][] = [
  ["order", "☕", bi("Sit down with a philosopher at the café, and order", "카페에서 철학자와 마주 앉아 주문하기"), "cafe"],
  ["ask:jay", "🧑", bi("Ask Jay about his work", "Jay에게 어떤 일을 하는지 물어보기"), "ask", "jay"],
  ["enter:verex", "🏛️", bi("Buy Yes or No on a real market in the hall with the Polymarket sign", "폴리마켓 간판이 걸린 곳에서 진짜 시장의 ‘예’나 ‘아니요’ 사 보기"), "enter", "verex"],
  ["agora", AGORA_ICON, bi("Hear the AI agents at the Agora", "아고라에서 AI 에이전트들의 말 들어 보기"), "agora"],
  ["enter:exchange", "📊", bi("See what JYVE costs at the Exchange", "거래소에서 JYVE 값 알아보기"), "enter", "exchange"],
  ["view:camino", "🛗", bi("Ride the lift up Rabbit Hill to the way to Santiago", "리프트 타고 토끼 언덕 위 산티아고 가는 길로 가 보기"), "view", "camino"],
  ["view:ridge", "⛰️", bi("Walk up the west side of Rabbit Hill", "토끼 언덕을 서쪽으로 돌아 걸어 올라가 보기"), "view", "ridge"],
  ["view:sea", "🐬", bi("Go down to the beach and see the dolphins", "바닷가로 내려가 돌고래가 뛰노는 바다 보기"), "view", "sea"],
  ["view:town", "🔭", bi("Walk up Rabbit Hill and look down on all of Wonderland", "토끼 언덕에 걸어 올라 원더랜드를 한눈에 내려다보기"), "view", "town"],
];
/** The lookouts (ground.ts), as the screen names them, and what the rabbit says there. */
export const OUTLOOKS: Record<Outlook["key"], { icon: string; name: Bi; lines: Bi[] }> = {
  santiago: { icon: "⛪", name: bi("Santiago", "산티아고"), lines: [bi("You made it! Look for the rose window between the bell towers.", "도착했어요! 두 종탑 사이의 장미창을 찾아보세요."), bi("The lift on the map takes you back to the square.", "지도에서 리프트를 누르면 광장으로 돌아가요.")] },
  sea: { icon: "🐬", name: bi("The beach", "바닷가"), lines: [bi("Dolphins play out there, and the cruise ship goes by every few minutes.", "저기서 돌고래들이 놀고, 몇 분마다 유람선이 지나가요."), bi("The sea goes all the way round Wonderland.", "원더랜드는 사방이 바다예요.")] },
  camino: { icon: "🥾", name: bi("The way to Santiago", "산티아고 가는 길"), lines: [bi("Follow the stone posts with the yellow shell. The towers at the end are the cathedral's.", "노란 조가비가 새겨진 돌기둥을 따라가면 돼요. 길 끝의 두 탑이 대성당이에요."), bi("When you've had your walk, take the lift back down, or one of the two paths down Rabbit Hill.", "다 걸었으면 리프트를 타거나, 토끼 언덕의 비탈길로 걸어 내려가면 돼요.")] },
  town: { icon: "🔭", name: bi("The brow of Rabbit Hill", "토끼 언덕 전망 자리"), lines: [bi("That's all of Wonderland: the prediction market is nearest, and past the square is the open sea.", "원더랜드가 다 보여요. 가장 가까운 쪽이 예측 시장이고, 광장 너머로 탁 트인 바다가 보여요."), bi("I like to nap up here. The grass is soft, and nobody is ever late for anything.", "저는 여기서 낮잠 자는 걸 좋아해요. 풀이 푹신하고, 늦을 일도 없거든요.")] },
  ridge: { icon: "⛰️", name: bi("The west end of Rabbit Hill", "토끼 언덕 서쪽 끝"), lines: [bi("You can come up here on foot, without the lift. That's the whole island down there.", "리프트를 타지 않고 걸어서 오를 수 있는 길이에요. 저 아래로 섬이 다 보여요."), bi("Follow the path along the top, and it joins the way to Santiago.", "언덕 위로 난 길을 따라가면 산티아고 가는 길과 만나요.")] },
};
export const SHOWN = 3; // 한 번에 보이는 할 일

// 밖에서 건물을 가리킬 때는 간판에 적힌 이름으로 부른다
const enter = (p: Place, here = false): Todo => ({ id: `enter:${p.key}`, icon: p.icon, act: "enter", key: p.key, text: here ? bi(`Go inside: ${p.sign.en}`, `${p.sign.ko} 안으로 들어가 보기`) : bi(`Next, visit: ${p.sign.en}`, `다음으로 ${p.sign.ko} 가 보기`) });

/** The three things to do next: what follows from here first, then the first-visit list, then any building not seen yet. What `done` has is left out. */
function todos(from: Todo[], done: ReadonlySet<string>, skip = ""): Todo[] {
  const out: Todo[] = [], add = (t: Todo) => { if (out.length < SHOWN && t.id !== skip && !done.has(t.id) && !out.some((o) => o.id === t.id)) out.push(t); };
  from.forEach(add); FIRST.forEach(([id, icon, text, act, key]) => add({ id, icon, text, act, key })); PLACES.forEach((p) => add(enter(p)));
  return out;
}

/** What the rabbit has to say about where Alice is: her order, the café, the Agora, whoever she stands beside, the building at whose door she is, or the open square. */
export function nearby(at: { x: number; z: number; seat?: unknown }, folk: Folk, order: Order, done: ReadonlySet<string>): Nearby {
  const counter = !at.seat && Math.hypot(at.x - CAFE.order[0], at.z - CAFE.order[1]) < ORDER_NEAR, ask = (k: string, text: Bi): Todo => ({ id: `now:${k}`, icon: "💬", text, act: "ask", key: k });
  if (counter || inCafe(at.x, at.z)) {
    const t = (order && order.stage !== "done" && mealOf(order.item)) || null;
    const status = t && both((l) => l === "ko" ? `${t.name.ko} · ${priced(t.price)}. ${{ checking: "값을 내는 중이에요.", gift: "JYVE가 모자라서 제가 조금 드리고 있어요.", paying: "값을 내는 중이에요.", making: "로봇이 만들고 있어요.", bringing: "로봇이 가져오고 있어요.", served: "나왔어요. 천천히 즐기세요!", done: "" }[order!.stage]}`
      : `${t.name.en} · ${priced(t.price)}. ${{ checking: "Paying now.", gift: "You're short of JYVE, so I'm giving you some.", paying: "Paying now.", making: "The robot is making it.", bringing: "The robot is bringing it.", served: "It's here. Enjoy!", done: "" }[order!.stage]}`);
    return { key: `cafe:${t ? `${t.key}:${order!.stage}` : counter ? "counter" : "in"}`, icon: "☕", title: CAFE_NAME,
      lines: status ? [status] : [bi(`Drinks are ${range(DRINKS)}, cakes and bakes ${range(CAKES)}.`, `음료는 ${range(DRINKS)}, 케이크와 빵은 ${range(CAKES)}예요.`), bi("Click Nietzsche, Confucius, Zhuangzi or the host to sit down with them. The robot comes to take your order, and then you can talk.", "니체, 공자, 장자나 카페 주인을 누르면 마주 앉아요. 로봇이 주문을 받으러 오고, 그다음에 이야기할 수 있어요.")],
      todo: todos([...(t || at.seat ? [] : counter ? [ask("barista", bi("Ask the robot what's good today", "로봇에게 오늘 뭐가 맛있는지 물어보기"))] : [{ id: "now:cafe", icon: "☕", text: bi("Ask the robot for a table", "로봇에게 자리 부탁하기"), act: "cafe" as const }])], done, "order") };
  }
  if (inAgora(at.x, at.z)) return { key: "agora", icon: AGORA_ICON, title: AGORA_NAME,
    lines: [bi("Each agent at the table speaks with a model of a different company. Click one, and they say something.", "탁자의 에이전트마다 다른 회사의 모델로 말해요. 누르면 한마디씩 해요."), bi("Pick a topic on the board and step through the talk with its ◀ ▶. It draws what is being said.", "게시판에서 주제를 고르고 ◀ ▶로 대화를 넘겨 보세요. 하는 말이 그림으로도 나와요."), bi("Nothing there you want to ask? Add a question of your own to the list, and they answer it.", "묻고 싶은 게 목록에 없으면 질문을 직접 추가해 보세요. 에이전트들이 거기에 답해요.")],
    todo: todos([{ id: "now:agora", icon: "💬", text: bi("Listen to the agents", "에이전트들의 말 들어 보기"), act: "agora" }, enter(placeOf("agent")!)], done, "agora") };
  const door = nearest(at.x, at.z);
  const who = Object.entries(folk).flatMap(([k, p]) => (p && npcOf(k)?.about ? [{ k, d: Math.hypot(p.x - at.x, p.z - at.z) }] : [])).filter((o) => o.d < ASK_NEAR).sort((a, b) => a.d - b.d)[0];
  if (who) {
    const n = npcOf(who.k)!;
    return { key: `who:${who.k}`, icon: n.icon, title: n.name, lines: [n.about!], todo: todos([ask(who.k, bi(`Ask ${n.name.en.replace(/^The /, "the ")} something`, `${n.name.ko}에게 물어보기`)), ...(door ? [enter(door, true)] : [])], done, `ask:${who.k}`) };
  }
  if (door) {
    const tip = GUIDES[door.key]?.lines[TIP[door.key] ?? -1], then = placeOf(THEN[door.key]);
    return { key: `door:${door.key}`, icon: door.icon, title: door.name, lines: tip ? [door.blurb, tip] : [door.blurb], todo: todos([{ ...enter(door, true), id: "now:enter" }, ...(then ? [enter(then)] : [])], done, `enter:${door.key}`) };
  }
  // 토끼 언덕 위에서는 가장 가까운 순례자에게 말을 걸어 보라고 한다. 걷고 있으므로 누구인지는 바뀔 수 있다
  const sight = viewAt(at.x, at.z), top = onTop(at.x, at.z), pal = top ? PILGRIMS.flatMap((n) => { const p = folk[n.key]; return p && !done.has(`ask:${n.key}`) ? [{ n, d: Math.hypot(p.x - at.x, p.z - at.z) }] : []; }).sort((a, b) => a.d - b.d)[0]?.n : undefined;
  const talk = pal ? [ask(pal.key, bi(`Talk to ${pal.name.en}, a pilgrim`, `순례자 ${pal.name.ko.split(" ").pop()}에게 말 걸기`))] : [];
  if (sight) { const o = OUTLOOKS[sight.key]; return { key: `view:${sight.key}`, icon: o.icon, title: o.name, lines: o.lines, todo: todos(talk, done, `view:${sight.key}`) }; }
  if (beyond(at.x, at.z) > 6) return { key: top ? "top" : "grass", ...(top ? { icon: "🌾", title: bi("The fields on Rabbit Hill", "토끼 언덕 위의 들"), lines: [bi("The path goes on to the town with the two towers. Stop beside a pilgrim, and they tell you where they come from.", "길은 두 탑이 선 마을까지 이어져요. 걷는 순례자 곁에 멈추면 어디서 왔는지 들려줘요.")] } : { icon: "🌿", title: bi("The grass round Wonderland", "원더랜드의 풀밭"), lines: [bi("You can walk anywhere here: down to the beach in the south, and up Rabbit Hill, the high green one in the north.", "여기서는 어디든 걸을 수 있어요. 남쪽은 바닷가이고, 북쪽의 높은 언덕이 토끼 언덕이에요. 걸어서도 올라갈 수 있어요.")] }), todo: todos(talk, done) };
  const [one, two] = PLACES.map((p) => ({ p, d: Math.hypot(doorOf(p)[0] - at.x, doorOf(p)[1] - at.z) })).sort((a, b) => a.d - b.d).map((o) => o.p);
  return { key: `square:${one.key}:${two.key}`, icon: "⛲", title: SQUARE_NAME, lines: [bi(`The nearest buildings are ${one.sign.en} and ${two.sign.en}.`, `가장 가까운 건물은 ${one.sign.ko}, 그다음은 ${two.sign.ko}예요.`)], todo: todos([], done) };
}

/** The same inside a building: the guide's lines about it, and where to go after it. The rabbit comes along into every one (jay, 2026-12-27: "래빗은 가이드로서 모든 스토어에도 같이
 *  들어가야 하고"). Every line of the to-do list is out on the square, so she leaves first (TownScene onTodo). */
export function within(p: Place, done: ReadonlySet<string>): Nearby {
  const then = placeOf(THEN[p.key]);
  return { key: `in:${p.key}`, icon: p.icon, title: p.name, lines: GUIDES[p.key].lines, todo: todos(then ? [enter(then)] : [], done, `enter:${p.key}`) };
}

/* ── what this browser has already done ── */

export const DONE_KEY = "jtown.done.v1";
export function readDone(): Set<string> { try { const v = JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]"); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []); } catch { return new Set(); } }
export function writeDone(done: ReadonlySet<string>) { try { localStorage.setItem(DONE_KEY, JSON.stringify([...done])); } catch { /* 저장할 수 없는 브라우저에서는 이번 방문 동안만 기억한다 */ } }
