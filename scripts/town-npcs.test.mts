// Tests for the people of Wonderland who answer questions (jay, 2026-12-26: "각 캐릭터 npc로 만들기 … 네가지 질문이 보이고 앨리스가 하나를 선택함. 그러면 npc가 대답함").
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/town-npcs.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";

if (!(globalThis as { __noEnv?: boolean }).__noEnv) throw new Error("run it with NODE_OPTIONS=--require ./scripts/trader-no-env.cjs (Prisma would read .env)");

const { NPCS, GUIDES, guideKey, npcOf } = await import("../app/live/town/npcs.ts");
const { GUESTS, tableOf } = await import("../app/live/town/guests.ts");
const { PILGRIMS } = await import("../app/live/town/pilgrims.ts");
const { SHOWN, within } = await import("../app/live/town/nearby.ts");
const { PLACES, ZONES } = await import("../app/live/town/places.ts");
const { DRINKS, CAKES, priced } = await import("../app/live/town/menu.ts");
const { MOST, along, flight } = await import("../app/live/town/coins.tsx");
const { boxRoom, fourOf, introOf, needed, nextOf, placesOf } = await import("../app/live/town/ask.tsx");
const { pickFirst, shortOf } = await import("../app/live/town/model.tsx");
const { chatModelChoices } = await import("../lib/ai-provider.ts");
const { BATCH, DAY_CAP, newsOf, paired, questionPrompt, usable } = await import("../lib/town-questions.ts");
const { ASKS_REACH, ASKS_WHO, PAGES, REACH, addresses } = await import("../lib/chat-links.ts");
const { DOCS, docHref } = await import("../lib/jayverse-docs.ts");
const { existsSync, readdirSync, readFileSync } = await import("node:fs");
const { PROFILE } = await import("../lib/home-content.ts");
const THREE = await import("three");
const { buildChatSystemMessage, NOTES_MARK } = await import("../lib/jay-chat-prompt.ts");
const { sceneOf } = await import("../lib/npc-scene.ts");
const { bi } = await import("../lib/demo-scenarios.ts");
const { ownerNotes } = await import("../lib/about-me.ts");

const all = Object.values(NPCS), LANGS = ["ko", "en"] as const;
const prompt = (q: string, npc?: string) => buildChatSystemMessage(q, undefined, npc).content;

test("everybody has four questions or more, each in Korean and in English, none twice", () => {
  assert.equal(all.length, PLACES.length + 17, `${all.length} characters`); // the rabbit in every building, out on the square Jay, the rabbit, the barista, the four at the café's tables, the payment agent and the four robots, one for each quarter, and the five pilgrims on the hill
  for (const n of all) {
    assert.ok(n.asks.length >= 4, n.key);
    for (const l of LANGS) assert.equal(new Set(n.asks.map((q) => q[l])).size, n.asks.length, `${n.key} ${l}`);
    for (const q of n.asks) { assert.match(q.ko, /[가-힣]/, q.ko); assert.doesNotMatch(q.en, /[가-힣]/, q.en); }
    assert.match(n.color, /^#[0-9a-f]{6}$/);
  }
});

test("inside a building it is the rabbit on her shoulder that answers, and nobody else rides there", () => {
  for (const p of PLACES) assert.match(sceneOf(guideKey(p.key), "en")!.text, /small rabbit that rides on their shoulder, "The rabbit guide in /, p.key);
  for (const k of ["jay", "barista", "payer"]) assert.match(sceneOf(k, "en")!.text, /they have walked up to/, k);
});

// jay, 2026-12-31: "니체, 공자, 장자를 각각의 테이블에 앉아 있고 … 그의 철학에 맞게 대화할 수 있도록 해줘. 소크라테스 대신 알랭드 보통"
test("the four at the café talk from their own ideas, in their own scene, and say what their words are", () => {
  assert.equal(GUESTS.length, 4); assert.equal(new Set(GUESTS.map((g) => tableOf(g.key))).size, 4); assert.equal(tableOf("jay"), -1);
  for (const g of GUESTS) {
    assert.ok(g.guest && g.free && !g.topic && !g.ready, g.key); assert.equal(npcOf(g.key), g);
    for (const l of LANGS) {
      const { text, jay, topic } = sceneOf(g.key, l)!, whole = prompt(g.asks[0][l], g.key); assert.ok(!jay && !topic);
      assert.match(text, new RegExp(`sat down at a small table opposite "${g.name.en}"`)); assert.match(text, /"you" is the character, not Jay/); assert.match(text, /Never present a sentence as a quotation/); assert.match(text, /an AI speaks here/); assert.match(text, /suicide prevention line 109/); assert.match(text, /no medical, legal or investment advice/);
      assert.doesNotMatch(text, /context about Jayverse/); assert.ok(g.facts!.length >= 4); for (const f of g.facts!) assert.ok(typeof f !== "string" && whole.includes(f[l]), `${g.key} knows its own story`);
      assert.ok(g.hello![l].length > 20 && g.hello![l].length < 230, `${g.key} ${l}: a greeting that fits the box`); assert.match(g.note![l], l === "ko" ? /AI가 .*틀릴 수 있어요/ : /AI .*can be wrong/);
    }
    for (const x of [g.note!, g.about!, g.hello!, ...g.asks, ...(g.facts as { ko: string; en: string }[])]) { assert.doesNotMatch(x.ko, /\p{Script=Han}/u, "no Chinese characters in Korean"); assert.doesNotMatch(x.en, /[가-힣]/); }
  }
});

test("nobody living speaks an AI's words: the café's host is made up, and Alain de Botton is somebody he talks about", () => {
  const host = GUESTS[0], said = LANGS.map((l) => [host.hello![l], sceneOf("host", l)!.text].join(" ")).join(" ");
  assert.ok(GUESTS.every((g) => !/botton|보통/i.test(g.name.ko + g.name.en + g.key))); assert.match(said, /made-up man/); assert.match(said, /지어낸 남성/); assert.match(said, /always in the third person/); assert.match(said, /no connection with him or with The School of Life/); assert.match(said, /알랭 드 보통이나 ‘인생학교\(The School of Life\)’와는 아무 관계가 없/);
  assert.match(host.note!.ko, /그가 한 말은 아니/); assert.match(host.note!.en, /not his words/); assert.match(host.note!.ko, /본인이 아니/, "the card carries his name, so the note says first that this isn't him"); assert.match(host.note!.en, /isn't Alain de Botton himself/);
});

test("the rabbit's card inside a building tells that building's own story, and sends her somewhere else next", () => {
  for (const p of PLACES) {
    const n = within(p, new Set()); assert.equal(n.key, `in:${p.key}`); assert.deepEqual(n.lines, GUIDES[p.key].lines); assert.equal(n.todo.length, SHOWN, p.key);
    assert.ok(n.todo.every((t) => t.id !== `enter:${p.key}`), `${p.key}: not where she already is`); assert.equal(n.todo[0].act, "enter"); const seen = within(p, new Set([n.todo[0].id])); assert.notEqual(seen.todo[0]?.id, n.todo[0].id, "what she has done is left out");
  }
});

test("every building has a guide, and the guide has a key of its own", () => {
  for (const p of PLACES) { assert.ok(GUIDES[p.key], p.key); assert.equal(npcOf(guideKey(p.key))?.key, `in-${p.key}`); }
});

test("only our own names are characters", () => {
  for (const bad of ["", "nobody", "constructor", "__proto__", "toString", "JAY", "in-nowhere", 1, null, undefined, {}, ["jay"]]) { assert.equal(npcOf(bad), undefined, String(bad)); assert.equal(sceneOf(bad, "ko"), null, String(bad)); }
});

test("how to reach Jay comes under his answer to who he is: his own addresses, the ones on the home page, and no question of its own", () => {
  const { asks, ready } = NPCS.jay, [who] = asks; assert.equal(who.ko, "당신은 누구인가요?"); assert.deepEqual(asks.filter((q) => ASKS_REACH.test(q.ko) || ASKS_REACH.test(q.en)), []); 
  for (const l of LANGS) assert.equal(ready!.find((r) => r.like.test(who[l]))!.say, ready![0].say, l);
  for (const l of LANGS) assert.deepEqual(addresses(ready![0].say[l]).flatMap((x) => x.href ?? []), [`mailto:${PROFILE.email}`, ...["Telegram", "LinkedIn", "GitHub"].map((k) => PROFILE.links.find((x) => x.label === k)!.url)], l);
  assert.deepEqual(all.filter((n) => n.ready).map((n) => n.key), ["jay"], "everything else is answered by the model");
  const notes = ownerNotes("어떻게 연락하면 돼요?"); for (const r of REACH.slice(0, 3)) assert.ok(notes.includes(r.text), `the model's notes have ${r.text}`);
});

test("who Jay is: his career in two sentences, as the résumé has it, and no advice to look around the site", () => {
  const say = NPCS.jay.ready![0].say, notes = readFileSync(new URL("../content/profile/resume-career.md", import.meta.url), "utf8");
  for (const [l, words] of [["ko", ["이현재", "1997년", "사피엔스 AI", "블록체인 리드", "2026년 9월", "예측 시장"]], ["en", ["Hyunjae Lee", "1997", "Sapiens AI", "Blockchain Lead", "September 2026", "prediction market"]]] as const) {
    for (const w of words) { assert.ok(say[l].includes(w), `${l}: ${w}`); assert.ok(notes.includes(w), `the résumé has ${w}`); }
    const [who, then] = say[l].split("\n\n"); assert.equal(who.match(/[.](\s|$)/g)?.length, 2, `${l}: two sentences`); assert.ok(who.length < 220, `${l}: short enough to leave room for the addresses on a phone`); assert.match(then, /^(궁금한 게 있으면 아래로 연락|If you have any questions, contact me below)/); assert.doesNotMatch(say[l], /사이트|on this site|임금|Verex/);
  }
  for (const q of ["당신은 누구인가요?", "누구세요?", "너는 누구야", "자기소개 해 주세요", "Who are you?", "who are you", "Who is Jay?", "Tell me about yourself", "Can you introduce yourself?"]) assert.match(q, ASKS_WHO, q);
  for (const q of ["누구랑 일했어요?", "Verex는 누구를 위한 거예요?", "Who are your users?", "Who do you work with?", ...NPCS.jay.asks.slice(1).flatMap((x) => [x.ko, x.en])]) assert.doesNotMatch(q, ASKS_WHO, q);
});

test("asked in a visitor's own words, how to reach Jay still gets the fixed answer, and other questions don't", () => {
  for (const q of ["어떻게 연락하면 돼요?", "연락처 알려 줘", "메일 주소 알려주세요", "이메일이 뭐예요?", "텔레그램 있어요?", "어디로 연락하는 게 제일 빨라요?", "링크드인 계정 있나요", "메일 보내도 돼요?", "How do I reach you?", "What's your email?", "can i message you", "How do I get in touch?", "What is Jay's email address?", "Do you have a LinkedIn account?"]) assert.match(q, ASKS_REACH, q);
  for (const q of ["메일 프로그램도 만들었어요?", "경력을 요약해 주세요", "GitHub에 뭐가 있어요?", "텔레그램 봇을 만들어 봤어요?", "Did you build an email client?", "What do you reach for first when you debug?", "What is a smart contract?", ...NPCS.jay.asks.flatMap((x) => [x.ko, x.en])]) assert.doesNotMatch(q, ASKS_REACH, q);
});

test("Nostra belongs to the years at Sapiens AI, not to the independent ones before", () => {
  const notes = ownerNotes("경력을 요약해 주세요", undefined, 4), alone = notes.match(/2023~2025년, 독립 개발:[^.]*\./)?.[0];
  assert.ok(alone); assert.doesNotMatch(alone, /Nostra/); assert.match(notes, /2025년 7월~2026년 3월, 사피엔스 AI 블록체인 리드:[^.]*Nostra/);
});

test("a page of this site in an answer becomes a link, if there is such a page", () => {
  for (const p of PAGES) { const at = `app${p.split("?")[0]}`; assert.ok(existsSync(`${at}/page.tsx`) || existsSync(`${at.replace(/\/[^/]+$/, "")}/[slug]/page.tsx`), p); }
  for (const h of [...DOCS.map((d) => docHref(d.slug)), ...PLACES.map((p) => p.href)]) assert.ok(PAGES.includes(h), h);
  for (const f of readdirSync("content/verex-docs")) { const slug = readFileSync(`content/verex-docs/${f}`, "utf8").match(/^ {2}slug: "([\w-]+)"/m)?.[1]; if (slug) assert.ok(PAGES.includes(`/live/verex/docs/${slug}`), slug); }
  const links = (t: string) => addresses(t).flatMap((x) => (x.href ? [x.href] : []));
  assert.deepEqual(links("자세한 건 /live/docs/parts에서, 지도는 /live/stack?s=jayverse 에서 봐요."), ["/live/docs/parts", "/live/stack?s=jayverse"]);
  assert.deepEqual(links("See https://www.jaylabs.xyz/live/verex, (/store) or /live/docs/."), ["/live/verex", "/store", "/live/docs"]);
  for (const t of ["/live/doc", "/live/nothing", "/live/docs/none", "/admin", "https://example.com/live/verex", "a/store", "1/2", "and/or"]) assert.deepEqual(links(t), [], t);
});

test("only Jay's own addresses in an answer become links", () => {
  const links = (t: string) => addresses(t).flatMap((x) => (x.href ? [x.text] : []));
  assert.deepEqual(links("메일은 linked0@me.com으로 주세요."), ["linked0@me.com"]); assert.deepEqual(links("https://www.linkedin.com/in/feelsogood/ (or @readyjay)"), ["https://www.linkedin.com/in/feelsogood/", "@readyjay"]);
  for (const t of ["github.com/linked0/web3-hacking", "linked0@me.company", "https://example.com/linked0", "@readyjay2", "jaylabs.xyz"]) assert.deepEqual(links(t), [], t);
  for (const t of ["", "그냥 글", "a linked0@me.com b @readyjay."]) assert.equal(addresses(t).map((x) => x.text).join(""), t);
});

test("four questions show at a time; for Jay an answered one makes room for the next", () => {
  const jay = NPCS.jay, first = fourOf(jay, [], "ko"), heard = (q: string) => ({ q, a: "…", state: "done" as const });
  assert.equal(first.length, 4);
  const next = fourOf(jay, [heard(first[0])], "ko");
  assert.deepEqual(next, [jay.asks[4].ko, ...first.slice(1)], "the new one takes its place, and the other three stay where they are");
  assert.deepEqual(fourOf(jay, [heard(first[0])], "ko", first[0]), first, "while its answer shows, the question stays");
  assert.deepEqual(fourOf(jay, [heard(first[2]), heard(first[0])], "ko", first[0]), [first[0], first[1], jay.asks[4].ko, first[3]], "and only the one before it is replaced");
  assert.equal(fourOf(jay, jay.asks.map((q) => heard(q.ko)), "ko").length, 4, "and when all are answered there are still four");
  assert.deepEqual(fourOf(jay, [{ q: first[0], a: "", state: "fail" }], "ko"), first, "one that failed stays");
  assert.deepEqual(fourOf(NPCS.barista, [heard(NPCS.barista.asks[0].en)], "en"), NPCS.barista.asks.map((q) => q.en));
});

// The café's four (jay, 2026-12-31: "1,2 번 질문은 핵심적인 준비된 한20 가지의 질문을 준비해주고, 이미 행해진 질문은 그냥 새롭게 갱신해줘", and before that "the last two is the totally new temporary question every time")
test("each of the café's four and of the five pilgrims has twenty questions ready, short enough for the board, and all different", () => {
  for (const g of [...GUESTS, ...PILGRIMS]) { assert.equal(g.asks.length, 20, g.key); assert.deepEqual(usable(g.asks, []).map((q) => q.en), g.asks.map((q) => q.en), `${g.key}: they pass the check that the model's own questions have to pass`); for (const q of g.asks) assert.ok(q.ko.length <= 26 && q.en.length <= 58, q.ko); }
  for (const q of GUESTS[0].asks) assert.doesNotMatch(`${q.ko} ${q.en}`, /당신|\byou\b|\byour\b/i, "nobody asks the host as if he were the writer");
});
test("what has been asked goes to the end of the line, and what was asked the longest ago comes back first", () => {
  const { asks } = GUESTS[2], en = asks.map((q) => q.en), order = (heard: string[]) => nextOf(asks, heard).map((q) => q.en);
  assert.deepEqual(order([]), en); assert.deepEqual(order([en[1], en[0]]), [...en.slice(2), en[1], en[0]]); assert.deepEqual(order([...en].reverse()), [...en].reverse(), "when all have been asked they come round again");
  assert.deepEqual(order(["a question that is no longer there", en[4]]), [...en.slice(0, 4), ...en.slice(5), en[4]]);
});
test("at the café the first two places show written questions, the last two what the model wrote for this visit, and one that was answered makes room for the next", () => {
  const g = GUESTS[1].asks, ko = g.map((q) => q.ko), news = [1, 2, 3, 4].map((n) => bi(`New ${n}?`, `새로 ${n}?`)), heard = (q: string) => ({ q, a: "…", state: "done" as const });
  const say = (x: { q: string; made?: true }[]) => x.map((p) => (p.made ? "*" : "") + p.q);
  assert.deepEqual(say(placesOf(g, [], true, [], "ko")), [ko[0], ko[1], "*", "*"], "while they are on the way the places are empty, and marked");
  assert.deepEqual(say(placesOf(g, [], false, [], "ko")), [ko[0], ko[1], ko[19], ko[18]], "and if none come, written ones are there, without the mark");
  assert.deepEqual(say(placesOf(g, [], false, [heard(ko[19]), heard(ko[0])], "ko")), [ko[2], ko[1], ko[17], ko[18]], "and they make room for others too");
  const two = news.slice(0, 2); assert.deepEqual(say(placesOf(g, two, true, [], "ko")), [ko[0], ko[1], "*새로 1?", "*새로 2?"]);
  assert.deepEqual(say(placesOf(g, two, true, [], "en")), [g[0].en, g[1].en, "*New 1?", "*New 2?"], "in the other language they are the same questions");
  assert.deepEqual(say(placesOf(g, news, true, [heard("새로 1?")], "ko", "새로 1?")), [ko[0], ko[1], "*새로 1?", "*새로 2?"], "while its answer shows, the question stays");
  assert.deepEqual(say(placesOf(g, news, true, [heard("새로 1?"), heard("새로 3?")], "ko")), [ko[0], ko[1], "*새로 4?", "*새로 2?"], "after that the next one takes its place, again and again");
  assert.deepEqual(say(placesOf(g, two, true, [heard(ko[0])], "ko", ko[0])), [ko[0], ko[1], "*새로 1?", "*새로 2?"], "while its answer shows, a written one stays too");
  assert.deepEqual(say(placesOf(g, two, true, [heard(ko[0]), heard(ko[2]), heard(ko[1])], "ko")), [ko[3], ko[4], "*새로 1?", "*새로 2?"], "then the next written one takes its place, and the other three stay where they are");
  assert.deepEqual(say(placesOf(g, two, true, [heard("새로 2?")], "ko")), [ko[0], ko[1], "*새로 1?", "*새로 2?"], "with no other new one yet, a new one stays"); assert.deepEqual(say(placesOf(g, two, false, [heard("새로 2?")], "ko")), [ko[0], ko[1], "*새로 1?", ko[19]], "and when no more will come, a written one follows it");
  const all = placesOf(g, two, true, ko.map(heard), "ko"); assert.equal(new Set(all.map((x) => x.q)).size, 4, "and after all twenty there are still four different ones");
  assert.equal(needed([], []), 2); assert.equal(needed(two, []), 2); assert.equal(needed(two, [heard(ko[0]), heard("내가 쓴 말")]), 2, "only a new one that was picked asks for another");
  assert.equal(needed(two, [{ q: "새로 2?", a: "", state: "wait" }]), 3, "as soon as it is picked"); assert.equal(needed(two, [heard("New 1?"), heard("새로 2?")]), 4);
});

test("what the model writes is checked before it goes on the board", () => {
  const known = [bi("Is it late?", "늦었을까요?")], ok = { ko: "요즘 뭐가 제일 즐거워요?", en: "What do you enjoy most these days?" };
  assert.deepEqual(usable([ok], known), [ok]);
  for (const [why, bad] of [["the same as one before", { ko: "늦었을까요 ?", en: "Is it too late?" }], ["the same in English", { ko: "늦은 걸까요?", en: "Is it late" }], ["Chinese characters", { ko: "인(仁)이 뭐예요?", en: "What is ren?" }], ["no Korean", { ko: "What?", en: "What?" }], ["Korean in the English", { ko: "뭐예요?", en: "What is 인?" }],
    ["too long", { ko: "가".repeat(40) + "?", en: "Long?" }], ["too long in English", { ko: "길어요?", en: `${"long ".repeat(20)}?` }], ["two lines", { ko: "하나?\n둘?", en: "One?" }], ["not a sentence", { ko: "행복", en: "Happiness" }], ["half", { ko: "뭐예요?" }], ["nothing", null]] as const) assert.deepEqual(usable([bad], known), [], why);
  assert.deepEqual(usable([ok, { ...ok }], []), [ok], "twice in one batch counts once"); for (const x of [undefined, null, "x", {}]) assert.deepEqual(usable(x, []), []);
});

test("new questions are only for the four at the café and the pilgrims, and the model is told who that is and what was asked before", () => {
  for (const g of [...GUESTS, ...PILGRIMS]) { assert.equal(newsOf(g.key), g); const { system, user } = questionPrompt(g, g.asks); for (const f of g.facts as { en: string }[]) assert.ok(system.includes(f.en)); for (const q of g.asks) assert.ok(user.includes(q.ko) && user.includes(q.en)); assert.ok(user.includes(`${BATCH} new`));
    assert.equal(/Never speak to him as if he were de Botton/.test(system), g.key === "host", g.key); assert.match(system, /nothing about suicide/); }
  for (const x of ["jay", "barista", "rabbit", "toString", "", undefined, 3]) assert.equal(newsOf(x), undefined, String(x));
  // 두 개씩 꺼내 주므로, 짝마다 하루살이의 물음 하나와 그 사람에 대한 물음 하나다
  assert.deepEqual(paired([1, 2, 3], ["a", "b", "c"]), [1, "a", 2, "b", 3, "c"]); assert.deepEqual(paired([1, 2, 3], ["a"]), [1, "a", 2, 3], "none is lost when one of the lists is shorter"); assert.deepEqual(paired([], []), []);
  assert.ok(DAY_CAP <= 0.2, "a day's new questions, for nine people, cost twenty cents at most");
  // jay, 2027-01-01, with a picture of a pilgrim's board: "이 부분도 철학자 대화처럼. 무작위로 질문이 생성되도록 해줘"
  for (const p of PILGRIMS) { const { system } = questionPrompt(p, p.asks); assert.match(system, /stop beside a walking pilgrim/); assert.match(system, /Never ask for a price, a date/); assert.doesNotMatch(system, /for a café|table opposite|de Botton/); }
  for (const g of GUESTS) assert.doesNotMatch(questionPrompt(g, g.asks).system, /pilgrim|Camino/);
});

test("the address for new questions is public, and refuses anybody who isn't at a table before it looks for any", async () => {
  const { POST } = await import("../app/api/town/questions/route.ts"), call = (b: unknown, h: Record<string, string> = {}) => POST(new Request("http://localhost/api/town/questions", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }));
  for (const b of [{ npc: "jay", n: 2 }, { npc: "nietzsche", n: 3 }, { npc: "nietzsche", n: 0 }, { npc: "nietzsche", n: 1.5 }, {}, null]) assert.equal((await call(b)).status, 400, JSON.stringify(b));
  assert.equal((await call({ npc: "nietzsche", n: 2 }, { origin: "https://example.com" })).status, 403);
  assert.match(readFileSync(new URL("../middleware.ts", import.meta.url), "utf8"), /"\/api\/town\/questions"/);
});

// Alice's questions are beside her and the answer is beside the one who gives it (jay, 2026-12-27)
test("the boxes fit beside the two of them, on a wide screen both at once", () => {
  const at = { x: 0.85, z: 0, h: 2.6, w: 0.35 }, alice = { x: -0.85, z: 0 };
  const see = (width: number, height: number, answer: boolean, step = 0) => {
    const c = new THREE.PerspectiveCamera(52, width / height); c.position.set(step, 3.4, 8.5); c.rotation.x = -0.157; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const on = (p: { x: number; z: number }, h: number) => ((new THREE.Vector3(p.x, h, p.z).project(c).x + 1) / 2) * width;
    return { room: boxRoom(c, { width, height }, at, alice, answer), her: on(alice, 2.4), them: on(at, at.h) };
  };
  for (const [w, h] of [[1920, 1020], [1440, 840], [1280, 660], [1100, 640]]) for (const answer of [false, true]) {
    const { room, her, them } = see(w, h, answer);
    assert.ok(room.two, `${w}: both fit`); assert.ok(Math.abs(room.aside) < 0.2, `${w}: the camera hardly has to move`);
    assert.deepEqual(room, see(w, h, !answer).room, `${w}: and nothing swings when the answer comes`);
    assert.ok(her - room.width > 14 && them + room.width < w - 14, `${w}: on the screen`); assert.ok(room.width >= 330 && room.width <= 430);
  }
  for (const [w, h] of [[768, 960], [900, 840]]) {
    const ask = see(w, h, false).room, tell = see(w, h, true).room;
    assert.ok(!ask.two && !tell.two, `${w}: one at a time`); assert.ok(ask.aside < 0 && tell.aside > 0, `${w}: the camera steps left for her questions and right for their answer`);
    const a = see(w, h, false, ask.aside), b = see(w, h, true, tell.aside);
    assert.ok(a.her - ask.width >= 26, `${w}: her box is on the screen`); assert.ok(b.them + tell.width <= w - 26, `${w}: and so is theirs`);
  }
  assert.equal(see(390, 700, false).room.aside, 0, "on a phone the box lies across the top and the camera stays");
});

test("the rules, which are the part that is cached, are the same for everybody", () => {
  const rules = (s: string) => s.slice(0, s.indexOf(NOTES_MARK)), plain = rules(prompt("What are you best at?"));
  assert.ok(plain.length > 2000);
  for (const n of all) for (const l of LANGS) assert.equal(rules(prompt(n.asks[0][l], n.key)), plain, `${n.key} ${l}`);
});

test("without a character the message has no scene", () => {
  for (const q of ["What are you best at?", "제이버스가 뭐예요?"]) assert.doesNotMatch(prompt(q), /this scene\]|in Wonderland, the little 3D game/);
});

test("Jay speaks as himself, from the same notes as Jay Chat, and says who answers", () => {
  for (const l of LANGS) for (const q of NPCS.jay.asks) {
    const s = prompt(q[l], "jay");
    assert.match(s, /Speak AS him, in the first person/); assert.match(s, /This replaces the third-person rule above, for this scene only/); assert.match(s, /an AI answers for him here/);
  }
  const career = "경력을 요약해 주세요";
  assert.ok(prompt(career, "jay").includes(ownerNotes(career, undefined, 4, true)), "the résumé notes are Jay Chat's own");
});

// jay, 2027-01-01, with a picture of Jay saying that he had spoken "확인된 근거 없이": "이렇게 불분명하게 말하지 말고, 더 궁금한건 linked0@me.com에 물어보라고 해."
test("Jay sends what nobody wrote down to his e-mail, in the language of the question, and only he does", () => {
  const ko = sceneOf("jay", "ko")!.text, en = sceneOf("jay", "en")!.text;
  assert.match(ko, /그건 linked0@me\.com으로 물어봐 주세요!/); assert.doesNotMatch(ko, /Please ask me that by email/);
  assert.match(en, /Please ask me that by email, at linked0@me\.com!/); assert.doesNotMatch(en, /물어봐 주세요!/);
  for (const k of Object.keys(NPCS)) if (k !== "jay") assert.doesNotMatch(sceneOf(k, "ko")!.text, /그건 linked0@me\.com으로/, k);
});

test("an answer about Jay is never taken back: his career is in the notes at every turn, and the rules forbid talk of what is confirmed", () => {
  for (const [q, was] of [["가장 자신 있는 건 뭐예요?", "경력을 요약해주세요"], ["What are you best at?", "Can you sum up your career?"], ["오늘 날씨 좋네요", ""]]) { const s = buildChatSystemMessage(q, was || undefined, "jay").content; assert.match(s, /[가-힣]/.test(q) ? /주요 경력 요약/ : /Summarize his career/, `${q}: the compact career is in his notes`); }
  const rules = prompt("Who is Jay?"); assert.match(rules, /never take back|don't take back|do not take back/i); assert.match(rules, /더 궁금한 건 linked0@me\.com으로 물어봐 주세요\./); assert.match(rules, /For anything more, please write to linked0@me\.com\./);
});

test("nobody else is given the résumé, whatever the question", () => {
  const start = ownerNotes("Can you sum up your career?", undefined, 4).slice(0, 80);
  assert.ok(prompt("Can you sum up your career?").includes(start), "the check can see the résumé where it belongs");
  for (const n of all) if (n.key !== "jay") for (const q of ["Can you sum up your career?", n.asks[0].en]) {
    const s = prompt(q, n.key);
    assert.ok(!s.includes(start), n.key); assert.match(s, /speak of him in the third person/, n.key); assert.doesNotMatch(s, /Speak AS him/, n.key);
  }
});

test("a character knows its own things, in the language of the question", () => {
  for (const l of LANGS) {
    const barista = prompt(NPCS.barista.asks[0][l], "barista"); for (const x of [...DRINKS, ...CAKES]) assert.ok(barista.includes(`${x.name[l]} (${priced(x.price)})`), x.key); assert.doesNotMatch(barista, /everything is free|on the house/i, "nothing says it is free any more");
    for (const p of PLACES) { const s = prompt(NPCS[guideKey(p.key)].asks[0][l], guideKey(p.key)); assert.ok(s.includes(p.blurb[l]), p.key); assert.ok(s.includes(p.href), p.key); for (const line of GUIDES[p.key].lines) assert.ok(s.includes(line[l]), `${p.key}: ${line[l]}`); }
  }
  assert.match(prompt("Who decides how a Verex market ends?", "in-verex"), /operator who runs Verex reports the winner/);
});

test("the barista's quote of the day comes from a list, word for word, in the language of the question", () => {
  const four = NPCS.barista.asks, i = four.findIndex((q) => /quote/.test(q.en)); assert.equal(four.length, 4); assert.ok(i >= 0 && /명언/.test(four[i].ko));
  const quotes = (s: string) => [...(s.split(/The list: |목록: /)[1] ?? "").split("\n")[0].matchAll(/“([^”]+)” \(([^)]+)\)/g)];
  for (const l of LANGS) { const s = prompt(four[i][l], "barista"), list = quotes(s); assert.equal(list.length, 8, l); assert.equal(new Set(list.map((x) => x[1])).size, 8, l); assert.match(s, l === "ko" ? /한 글자도 바꾸지 않고/ : /letter for letter/); }
});

test("the last line still sets the language, after the scene", () => {
  for (const n of all) { assert.match(prompt(n.asks[1].ko, n.key), /asked in KOREAN[^\n]*$/); assert.match(prompt(n.asks[1].en, n.key), /asked in ENGLISH[^\n]*$/); }
});

test("nothing about how the site is run gets into what a character is told", () => {
  const secret = /tailscale|tailnet|\/Users\/|127\.0\.0\.1|localhost:\d|\.env\b|Secret Manager|service account|gen-lang-client|API[_ ]KEY|100\.\d+\.\d+\.\d+/i;
  assert.match("see /Users/x/.env", secret);
  for (const n of all) for (const l of LANGS) { const s = sceneOf(n.key, l)!.text, hit = secret.exec(s); assert.equal(hit, null, `${n.key} ${l}: ${hit?.[0]}`); }
});

test("the chat endpoint refuses a name that isn't ours, before it asks any model", async () => {
  const { POST } = await import("../app/api/jay-chat/route.ts");
  const ask = (npc: unknown) => POST(new Request("http://localhost/api/jay-chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ npc, messages: [{ role: "user", content: "hi" }] }) }));
  for (const bad of ["nobody", "constructor", "", 7, null, { key: "jay" }]) { const r = await ask(bad); assert.equal(r.status, 400, JSON.stringify(bad)); assert.match((await r.json()).error, /npc/); }
});

// Prices in JYVE, one coin for each, and the coins go one after another along one path (jay, 2026-12-27)
test("every price is a whole number of coins that fits in one stream, and paying is over in a few seconds", () => {
  for (const x of [...DRINKS, ...CAKES]) { assert.ok(Number.isInteger(x.price) && x.price > 0 && x.price <= MOST, x.key); assert.ok(flight(x.price) < 2.5, x.key); }
  assert.equal(priced(8), "8 JYVE");
});
test("the coins leave the giver, rise over both, and end at the receiver", () => {
  const from = new THREE.Vector3(0, 1.7, 0), to = new THREE.Vector3(-1.7, 1.35, 0.2), p = new THREE.Vector3();
  assert.ok(along(from, to, 0, p).distanceTo(from) < 1e-6); assert.ok(along(from, to, 1, p).distanceTo(to) < 1e-6);
  assert.ok(along(from, to, 0.45, p).y > 2, "over their hands");
});

// jay, 2026-12-31: "The name of the philosopher is too big, so it clutters … make the size of the name the same as other text box"
test("a name's letters are never bigger on the screen than they are allowed to be, and a far one isn't blown up", async () => {
  const { shrink } = await import("../app/live/town/art.tsx"), px = (far: number) => 0.5 * (44 / 75) * (860 / 2 / Math.tan((52 * Math.PI) / 360) / far);
  for (const far of [3, 4, 8, 12]) { assert.ok(px(far) > 15, `${far} m`); assert.ok(Math.abs(px(far) * shrink(0.5, 15, far, 52, 860) - 15) < 0.01, `${far} m`); }
  assert.ok(px(40) < 15); assert.equal(shrink(0.5, 15, 40, 52, 860), 1);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"), cafe = readFileSync(new URL("../app/live/town/cafe.tsx", import.meta.url), "utf8"); assert.ok(Number(/const NAME = (\d+)/.exec(cafe)![1]) <= Number(/\.jt-robot \{[^}]*font-size: (\d+)px/.exec(css)![1]), "no bigger than what the robot says");
});

// jay, 2026-12-31: "The chair is too weird. Can you change it to modern style chairs?"
test("the chair has its seat where people sit, a back lower than their heads, and four feet on the ground", async () => {
  const { chairParts } = await import("../app/live/town/chair.tsx"), { SEAT } = await import("../app/live/town/walk.ts"), { shell, pad, legs } = chairParts(), size = (g: InstanceType<typeof THREE.BufferGeometry>) => { g.computeBoundingBox(); return g.boundingBox!; };
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.1, 0.1), new THREE.Vector3(0, -1, 0)), top = ray.intersectObject(new THREE.Mesh(pad, new THREE.MeshBasicMaterial()))[0]; assert.ok(top && Math.abs(top.point.y - SEAT) < 0.03, `the seat is ${top?.point.y.toFixed(2)} m high`); assert.ok(top.face!.normal.y > 0.95, "and its upper side looks up");
  const back = new THREE.Raycaster(new THREE.Vector3(0, 1.2, 0.3), new THREE.Vector3(0, 0, -1)).intersectObject(new THREE.Mesh(pad, new THREE.MeshBasicMaterial()))[0]; assert.ok(back && back.point.z < -0.42 && back.face!.normal.z > 0.9, "room for a body before the back");
  assert.ok(size(shell).max.y < 1.6 && size(shell).max.x < 0.55); assert.ok(Math.abs(size(legs).min.y) < 0.02);
  for (const g of [shell, pad]) assert.ok([...g.getAttribute("position").array, ...g.getAttribute("normal").array].every(Number.isFinite));
  // 닫힌 껍데기인지(모서리마다 두 면이 서로 반대로 지나간다), 그리고 바깥이 바깥을 보는지
  for (const [name, g] of Object.entries({ shell, pad })) {
    const p = g.getAttribute("position"), ix = [...g.getIndex()!.array], v = (k: number) => new THREE.Vector3().fromBufferAttribute(p, ix[k]), edges = new Set<string>(); let volume = 0;
    for (let k = 0; k < ix.length; k += 3) { volume += v(k).dot(v(k + 1).cross(v(k + 2))) / 6; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) edges.add(`${ix[k + a]}>${ix[k + b]}`); }
    assert.equal(edges.size, ix.length, `${name}: no two faces turn the same way along an edge`); assert.ok([...edges].every((e) => edges.has(e.split(">").reverse().join(">"))), `${name}: no gap`); assert.ok(volume > 0.0005, `${name}: ${volume.toFixed(5)} m³`);
  }
});

test("a robot that walks through the near plane of a talk isn't drawn cut open", async () => {
  const { whole } = await import("../app/live/town/people.tsx"), camera = new THREE.PerspectiveCamera(52, 16 / 9, 5, 500);
  camera.position.set(0, 1.1, 10); camera.lookAt(0, 1.1, 0); camera.updateMatrixWorld(); // 5 m deep is where the picture starts
  assert.equal(whole(camera, { x: 0, z: 3 }), true); assert.equal(whole(camera, { x: 0, z: 4.5 }), false); assert.equal(whole(camera, { x: 0, z: 9.5 }), false);
  assert.equal(whole(camera, { x: 8, z: 4.5 }), false, "at the side of the picture it is as far away as the one that is whole, and still cut"); assert.equal(whole(camera, { x: 0, z: 20 }), false, "behind the camera");
  for (const f of ["people", "cafe"]) assert.match(readFileSync(new URL(`../app/live/town/${f}.tsx`, import.meta.url), "utf8"), /\.visible = whole\(camera, /, `${f}: the strollers and the one who brings the order`);
});

// jay, 2026-12-31: "에이전트와 마주치면 일단 에이전트가 자기 소개를 하고 앨리스가 물어보는 형식으로" · "로봇을 얘기하는거임"
test("a robot says who it is before Alice asks, and doesn't say it again once it has answered her", () => {
  const robots = Object.values(NPCS).filter((n) => /^bot-|^payer$/.test(n.key)); assert.equal(robots.length, 5);
  for (const n of robots) {
    assert.ok(n.hello, `${n.key} introduces itself`); assert.ok(n.hello.ko.includes(`저는 ${n.name.ko}`), n.hello.ko); assert.ok(n.hello.en.includes(`I'm ${n.name.en.replace(/^The /, "the ")}`), n.hello.en);
    assert.match(n.hello.ko, /요[!.?].*\?$/, "and ends by asking what she wants to know"); assert.match(n.hello.en, /\?$/); assert.ok(n.hello.ko.length <= 80 && n.hello.en.length <= 150, `${n.key} fits a phone's box`);
    for (const l of LANGS) {
      const hi = introOf(n, [], l), q = n.asks[0][l], turn = (state: "wait" | "say" | "done" | "fail") => [{ q, a: "…", state }]; assert.equal(hi, n.hello[l]);
      for (const s of ["wait", "say", "fail"] as const) assert.equal(introOf(n, turn(s), l), hi); const more = introOf(n, turn("done"), l)!; assert.ok(more && more !== hi && more.length < 50, more);
      assert.ok(sceneOf(n.key, l)!.text.includes(n.hello[l]), "the model knows what it has said");
    }
  }
  for (const k of ["jay", "rabbit", "barista", "nietzsche", guideKey("verex")]) assert.equal(introOf(NPCS[k], [], "ko"), undefined, `${k} has their own way`);
  const board = readFileSync(new URL("../app/live/town/ask.tsx", import.meta.url), "utf8"); assert.match(board, /\[spoken, setSpoken\] = useState\(!intro\)/); assert.match(board, /!alone && \(spoken \|\| now\) && <div ref=\{asks\}/); assert.match(board, /alone && spoken && <>\{list\}/);
});

// jay, 2027-01-01: "그 카테고리에 대한 에이전트가 있었으면 좋겠는데"
test("each quarter has one robot that looks after it: it names every shop there, and the model hears about each of them and about no other quarter as its own", () => {
  assert.deepEqual(Object.keys(NPCS).filter((k) => k.startsWith("bot-")).sort(), ZONES.map((z) => z.bot).sort());
  for (const z of ZONES) {
    const n = NPCS[z.bot], mine = PLACES.filter((p) => p.zone === z.key); assert.equal(n.color, z.color, "in its quarter's colour"); assert.ok(n.asks.length >= 4);
    for (const l of LANGS) { const s = sceneOf(z.bot, l)!.text, own = (n.facts ?? []).map((f) => (typeof f === "string" ? f : f[l])).join("\n"); for (const p of mine) { assert.ok(own.includes(p.name[l]) && own.includes(p.blurb[l]), `${z.bot} ${l}: ${p.key}`); assert.ok(s.includes(p.blurb[l]), p.key); } for (const p of PLACES) if (p.zone !== z.key) assert.ok(!own.includes(p.blurb[l]), `${z.bot} ${l} doesn't look after ${p.key}`); }
  }
  assert.ok(!NPCS[guideKey("trader")] && !("trader" in GUIDES), "the trading agent lives in the workshop now"); assert.match(GUIDES.agent.lines.map((l) => l.ko).join(" "), /트레이딩 에이전트/);
});

// jay, 2027-01-01: "위에서 보기 메뉴 옆에 기본모델 설정을 해줄래? … 아고라는 현재대로 유지하고, 나머지 에이전트나, 제이, 철학자들에 대한 기본 설정"
test("the default model: the picked one answers for everybody but the Agora, and a pick that isn't offered changes nothing", () => {
  const two = chatModelChoices({ OPEN_MODEL_ENDPOINT: "http://127.0.0.1:4300/v1", OPEN_MODEL_NAME: "qwen4:35b-a3b-nvfp4" }), ids = (m: typeof two) => m.map((x) => x.id);
  assert.deepEqual(ids(two), ["claude", "jayi"], "Sonnet unless somebody picks the other (jay: \"기본 모델을 소네트로 해줘\")"); assert.deepEqual(ids(pickFirst(two, "jayi")), ["jayi", "claude"]); assert.deepEqual(ids(two), ["claude", "jayi"], "what is offered stays as it was");
  for (const id of ["claude", "", "auto", "gpt"]) assert.equal(pickFirst(two, id)[0].id, "claude", id); assert.deepEqual(ids(pickFirst([two[0]], "jayi")), ["claude"], "not on a site that has only Claude");
  assert.equal(shortOf(two[1]), "Qwen4"); assert.equal(shortOf({ id: "claude", label: "Claude Sonnet 5.5" }), "Sonnet 5.5");
  const src = (f: string) => readFileSync(new URL(`../app/live/town/${f}`, import.meta.url), "utf8"), scene = src("TownScene.tsx");
  assert.match(scene, /\[models, setModel\] = useModels\(offered\)/); for (const who of ["useAsk(asking, lang, models)", "<GeniePanel lang={lang} models={models}", "asker={asker} models={models}"]) assert.ok(scene.includes(who), who);
  assert.ok(scene.includes("useTalk(lang, owner)"), "the Agora's agents keep their own models"); assert.match(scene, /data-kind="help"[^\n]*\n\s*<ModelPick offered=\{offered\} now=\{models\[0\]\?\.id\}/);
  assert.match(src("ask.tsx"), /answered\(same\) && !aside && \(same\.using \?\? using\) === using/, "an answer heard from one model is asked again of the other");
});
