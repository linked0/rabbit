"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MutableRefObject, type ReactNode } from "react";
import Link from "next/link";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import type { ChatModelChoice, ChatModelId } from "@/lib/ai-provider";
import { AskArea, shown } from "../../AskArea";
import { chatText } from "../../ChatText";
import { answeredLabel } from "../../JayChatClient";
import type { Bi } from "@/lib/demo-scenarios";
import { getsNews, npcOf, type Npc } from "./npcs";
import { Typed } from "./typed";
import { talkLine, useTalk } from "./voice";

// 누군가에게 다가가면 뜨는 물음판 (jay, 2026-12-26 손그림: 네 칸). 앨리스가 하나를 고르면 상대가 답한다.
// 묻는 것은 앨리스이니 물음판은 앨리스 곁에, 답은 답하는 동안에만 상대 곁에 뜬다 (jay, 2026-12-27: "that question box should be next Alice instead of
// NPC because that questions are going out from Alice", "answer box should be displayed when NPC is answering").
// 답은 Jay Chat 과 같은 곳(/api/jay-chat)에서 온다: 기본 모델로 고른 것, 고르지 않았으면 있으면 jayi, 아니면 Claude. 브라우저는 물음과 누구인지(npc)만 보낸다.
// 한 번에 한 명만 답한다. 다른 물음을 고르면 먼저 것은 그만둔다. 끝까지 들은 답은 이 방문 동안 간직해서, 다시 물으면 모델을 또 부르지 않는다. 그사이 기본 모델을 바꿨으면(model.tsx) 새로 묻는다.
// Jay 에게는 직접 써서 물을 수도 있고, 앞에 나눈 말을 이어서 물을 수 있다. 여기가 Jay Chat 이다. 그 줄의 🎙️ 를 누르면 말로 묻고 답을 소리로 듣는다
// (jay, 2026-12-27: "여기 스피커 버튼이 있으면 좋을 듯").

/** Where somebody Alice can talk to stands now, how high their head is over the ground they stand on, and how far their body reaches to the side (m). `y` is that ground, when it isn't the square. */
export type Person = { x: number; z: number; y?: number; h: number; w: number };
export type Folk = Record<string, Person | undefined>;
/** Called once a frame after the camera has moved, with where the one Alice talks to stands, where she does, and the room there is for the two boxes. */
export type AskFollow = (camera: THREE.PerspectiveCamera, size: Size, at: Person, alice: Her, room: BoxRoom) => void;
/** Where Alice is, and how high her head is when it isn't where it is standing up: sitting at a café table. */
export type Her = { x: number; z: number; y?: number; h?: number };
type Size = { width: number; height: number };

const spare = new THREE.Vector3(), TAIL = 14, EDGE = 14; // 몸에서 상자까지, 상자에서 화면 끝까지 (px)
const WIDEST = 430, LEAST = 330; // 상자의 너비 (px). 이보다 좁아져야 하면 두 상자를 한꺼번에 띄우지 않는다
const ALICE = { h: 2.4, w: 0.45 }; // 앨리스의 머리 높이와 몸의 옆 너비 (m)
const TALKING = 700; // 이보다 좁은 화면은 상자 하나가 위쪽에 가로로 놓인다 (globals.css 의 폰 규칙)

/** Where somebody's head is on screen, and how far from it their box starts (px). */
function headOn(camera: THREE.PerspectiveCamera, { width: W, height: H }: Size, p: { x: number; z: number; y?: number }, body: { h: number; w: number }) {
  const high = (p.y ?? 0) + body.h; spare.set(p.x, high, p.z).project(camera);
  const m = H / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.hypot(camera.position.x - p.x, camera.position.y - high, camera.position.z - p.z);
  return { x: ((spare.x + 1) / 2) * W, y: ((1 - spare.y) / 2) * H, gap: TAIL + body.w * m, m };
}

const herHead = (camera: THREE.PerspectiveCamera, size: Size, alice: Her) => headOn(camera, size, alice, { ...ALICE, h: alice.h ?? ALICE.h });

/** `two`: both boxes fit, one on either side. If not, only the one who speaks has a box. `aside`: how far the camera steps to its right to make room (m). */
export type BoxRoom = { width: number; two: boolean; aside: number };
export const NO_ROOM: BoxRoom = { width: WIDEST, two: true, aside: 0 };
/** The room for the boxes, worked out from where the camera will stand once it has come to rest. `answer`: somebody is answering, so their box counts too. */
export function boxRoom(camera: THREE.PerspectiveCamera, size: Size, at: Person, alice: Her, answer: boolean): BoxRoom {
  camera.updateMatrixWorld();
  const W = size.width, her = herHead(camera, size, alice), them = headOn(camera, size, at, at), [lo, hi] = her.x <= them.x ? [her, them] : [them, her];
  if (W <= TALKING) return { width: 0, two: false, aside: 0 };
  const each = (W - (hi.x - lo.x) - lo.gap - hi.gap - 2 * EDGE) / 2, two = each >= LEAST, width = Math.min(WIDEST, two ? each : W - 2 * EDGE);
  const over = EDGE + width + lo.gap - lo.x, past = hi.x + hi.gap + width + EDGE - W, one = answer ? them : her; // 왼쪽 상자와 오른쪽 상자에 모자라는 자리 (px)
  const move = two ? (over > 0 ? over : past > 0 ? -past : 0) : one === lo ? Math.max(0, over) : -Math.max(0, past); // 사람들을 화면 오른쪽으로 옮길 만큼
  return { width, two, aside: -move / them.m || 0 };
}

export type Turn = { q: string; a: string; state: "wait" | "say" | "done" | "fail"; by?: string; why?: string; claude?: boolean; using?: ChatModelId };
const NONE: Turn[] = [];

const answered = (t: Turn) => t.state === "done";
/** The answer that is already written for this question, if there is one (npcs.ts). */
const readyFor = (key: string, q: string, lang: Lang) => { const say = npcOf(key)?.ready?.find((r) => r.like.test(q))?.say; return say && pick(lang, say.ko, say.en); };
/** Jay's picture. A click goes to the home page, so it is the picture beside "Home" at the top left (Nav.tsx), in the same size and with the same
 *  corners: a visitor can see that the two belong together (jay, 2026-12-30). It is on his answers only; the questions are Alice's and keep their 💬. */
const JayFace = ({ lang }: { lang: Lang }) => <Link href="/home" className="jt-jay" title={pick(lang, "Jay의 홈으로 가기", "Go to Jay's home page")} aria-label={pick(lang, "Jay의 홈으로 가기", "Go to Jay's home page")}><img src="/icon.png" alt="" width={24} height={24} draggable={false} /></Link>;
/** Why there is no answer. The server's own words are Korean only, so in English a few plain ones stand in. */
const whyOf = (status: number, said: string, lang: Lang) => (lang === "ko" && said ? said : status === 429 ? "That's a lot of questions at once. Please try again in a moment." : status === 403 ? "Please reload the page and try again." : "No answer came. Please try again.");

export type Asker = { turns: Turn[]; now: Turn | null; busy: boolean; ask: (q: string, using?: ChatModelId, aside?: string) => void; back: () => void };
/** What has been asked and answered on this visit, for everybody in town. `key` is the one Alice is talking to now. With `follow` the last few questions and
 *  answers go along, so she can ask about what was just said. An `aside` tells the model something the visitor didn't type, such as where Alice is now; the
 *  same words can then mean something else, so they are asked again even if they were answered before. */
export function useAsk(key: string, lang: Lang, models: ChatModelChoice[], follow = !!npcOf(key)?.free): Asker {
  const [all, setAll] = useState<Record<string, Turn[]>>({}), [open, setOpen] = useState<Record<string, string>>({}); // open: 지금 펼친 물음
  const live = useRef<{ key: string; q: string; stop: AbortController } | null>(null), mine = useRef(all); mine.current = all;
  useEffect(() => () => live.current?.stop.abort(), []);
  const put = useCallback((k: string, q: string, f: (t: Turn) => Turn | null) => setAll((s) => ({ ...s, [k]: (s[k] ?? NONE).flatMap((t) => { if (t.q !== q) return [t]; const n = f(t); return n ? [n] : []; }) })), []);
  const ask = useCallback(async (q: string, using: ChatModelId = models[0]?.id ?? "claude", aside?: string) => {
    if (!key) return;
    setOpen((s) => ({ ...s, [key]: q }));
    const before = mine.current[key] ?? NONE, same = before.find((t) => t.q === q);
    if (same && ((answered(same) && !aside && (same.using ?? using) === using) || (live.current?.key === key && live.current.q === q))) return; // 이 모델에게서 들은 답이거나, 지금 답하는 중
    if (live.current) { const l = live.current; l.stop.abort(); put(l.key, l.q, () => null); live.current = null; }
    const ready = readyFor(key, q, lang);
    if (ready && key === "jay" && !before.length) void fetch("/api/jay-chat/started", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }), keepalive: true }).catch(() => {}); // 모델을 부르지 않는 답이라, 대화를 시작했다고 따로 알린다
    if (ready) { setAll((s) => ({ ...s, [key]: [...(s[key] ?? NONE).filter((t) => t.q !== q), { q, a: ready, state: "done" }] })); return; }
    const stop = new AbortController(), me = { key, q, stop }; live.current = me;
    const said = follow ? before.filter((t) => answered(t) && t.q !== q).slice(-3).flatMap((t) => [{ role: "user", content: t.q }, { role: "assistant", content: t.a }]) : [];
    setAll((s) => ({ ...s, [key]: [...(s[key] ?? NONE).filter((t) => t.q !== q), { q, a: "", state: "wait", using }] }));
    let a = "", status = 0;
    try {
      const res = await fetch("/api/jay-chat", { method: "POST", headers: { "Content-Type": "application/json" }, signal: stop.signal,
        body: JSON.stringify({ npc: key, messages: [...said, { role: "user", content: aside ? `${q}\n\n(${aside})` : q }], ...(models.length > 1 ? { model: using } : {}) }) });
      status = res.status;
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "");
      const by = answeredLabel(res.headers, using, models, lang), reader = res.body.getReader(), text = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        a += text.decode(value, { stream: true });
        if (a.trim()) { const soFar = a.trimStart(); put(key, q, (t) => ({ ...t, a: soFar, state: "say", by })); }
      }
      if (!a.trim()) throw new Error("");
      put(key, q, (t) => ({ ...t, a: a.trim(), state: "done", by }));
    } catch (e) {
      if (stop.signal.aborted) return;
      put(key, q, (t) => ({ ...t, a: "", state: "fail", why: whyOf(status, e instanceof Error && status >= 400 ? e.message : "", lang) || pick(lang, "답이 오지 않았어요. 다시 물어봐 주세요.", ""), claude: using === "jayi" && models.some((m) => m.id === "claude") }));
    } finally {
      if (live.current === me) live.current = null;
    }
  }, [key, lang, models, follow, put]);
  const back = useCallback(() => setOpen((s) => ({ ...s, [key]: "" })), [key]);
  const turns = all[key] ?? NONE, now = turns.find((t) => t.q === open[key]) ?? null;
  return { turns, now, busy: now?.state === "wait" || now?.state === "say", ask, back };
}

/** The four to show: with more than four (Jay) an answered one makes room for one not asked yet, in the same place, so nothing else moves.
 *  `open` is the one whose answer is showing now, and it stays. */
export const fourOf = (npc: Npc, turns: Turn[], lang: Lang, open?: string) => {
  const all = npc.asks.map((q) => pick(lang, q.ko, q.en)), four = all.slice(0, 4), rest = all.slice(4);
  for (const t of turns) { const i = four.indexOf(t.q); if (i >= 0 && answered(t) && t.q !== open && rest.length) four[i] = rest.shift()!; }
  return four;
};

/** What is in one of the four places. `made`: a question that the model wrote for this visit. Until it has come, `q` is empty. */
export type Place = { q: string; made?: true };
const FIXED = 2;
/** The questions written for somebody at the café's tables or for a pilgrim, the next to show first: those this visitor has never asked, in their own order, and then the asked ones, the one asked the longest ago first.
 *  `heard` is what was asked before, by its English words, in the order of asking. */
export const nextOf = (asks: Bi[], heard: string[]): Bi[] => [...asks.filter((q) => !heard.includes(q.en)), ...heard.flatMap((en) => asks.find((q) => q.en === en) ?? [])];
/** The four for somebody at the café's tables, and for a pilgrim (jay, 2027-01-01: "이 부분도 철학자 대화처럼. 무작위로 질문이 생성되도록 해줘"). The first two come from the written ones, `core` (jay, 2026-12-31: "1,2 번 질문은 핵심적인 준비된 한20 가지의 질문을 준비해주고, 이미 행해진 질문은 그냥 새롭게 갱신해줘"),
 *  and the last two from `news`, what the model wrote for this visit ("the last two is the totally new temporary question every time"). One that has been answered makes room for the next of its kind, but
 *  not while its answer shows. Without anything new (`waiting` is over) the last two are written ones too, from the far end of the list. */
export const placesOf = (core: Bi[], news: Bi[], waiting: boolean, turns: Turn[], lang: Lang, open?: string): Place[] => {
  const say = (q: Bi) => pick(lang, q.ko, q.en), line = core.map((q): Place => ({ q: say(q) })), made = news.map((q): Place => ({ q: say(q), made: true }));
  const next = (i: number) => (i < FIXED ? line.shift() : made.length ? made.shift() : waiting ? undefined : line.pop());
  const four = [0, 1, 2, 3].map((i): Place => next(i) ?? { q: "", made: true });
  for (const t of turns) { const i = four.findIndex((x) => x.q === t.q); if (i >= 0 && answered(t) && t.q !== open) four[i] = next(i) ?? four[i]; }
  return four;
};
const HEARD_KEY = "jtown.asked.v1";
/** What this visitor has asked each of them, for as long as the browser remembers. */
export function readHeard(key: string): string[] { try { const v = JSON.parse(localStorage.getItem(HEARD_KEY) ?? "{}")?.[key]; return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } }
function writeHeard(key: string, heard: string[]) { try { const v = JSON.parse(localStorage.getItem(HEARD_KEY) ?? "{}"); localStorage.setItem(HEARD_KEY, JSON.stringify({ ...(v && typeof v === "object" ? v : {}), [key]: heard })); } catch { /* 저장할 수 없는 브라우저에서는 이번 방문 동안만 새 질문으로 바뀐다 */ } }
/** The written questions in the order for this sitting. What is asked now is kept for the next one. */
function useCore(npc: Npc, turns: Turn[]): Bi[] {
  const [core] = useState(() => (getsNews(npc) ? nextOf(npc.asks, readHeard(npc.key)) : npc.asks)), kept = useRef(0);
  useEffect(() => {
    if (!getsNews(npc)) return;
    const now = turns.filter(answered).slice(kept.current).flatMap((t) => npc.asks.find((q) => q.ko === t.q || q.en === t.q)?.en ?? []); kept.current = turns.filter(answered).length;
    if (now.length) writeHeard(npc.key, [...readHeard(npc.key).filter((q) => !now.includes(q)), ...now]);
  }, [npc, turns]);
  return core;
}
/** How many new questions are needed by now: one for each of the last places, and one more for each that was picked, so that the next is here before its answer has ended. */
export const needed = (news: Bi[], turns: Turn[]) => 4 - FIXED + news.filter((q) => turns.some((t) => t.q === q.ko || t.q === q.en)).length;

/** The new questions for this visit to one of the café's tables or to a pilgrim, asked for as they are needed (lib/town-questions.ts). `waiting`: more may still come. */
function useNews(npc: Npc, turns: Turn[]): { news: Bi[]; waiting: boolean } {
  const [news, setNews] = useState<Bi[]>([]), [off, setOff] = useState(!getsNews(npc)), busy = useRef(false), here = useRef(true), short = off ? 0 : needed(news, turns) - news.length;
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  useEffect(() => {
    if (short <= 0 || busy.current) return;
    busy.current = true;
    void (async () => {
      let got: Bi[] = [];
      try {
        const res = await fetch("/api/town/questions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ npc: npc.key, n: Math.min(2, short) }), signal: AbortSignal.timeout(45_000) });
        if (res.ok && res.body) {
          // 첫 줄이 질문이다. 서버는 그 뒤로 다음 묶음을 짓는 동안 연결을 열어 두므로, 나머지는 읽어서 버리기만 한다
          const reader = res.body.getReader(), text = new TextDecoder(); let line = "";
          while (!line.includes("\n")) { const { done, value } = await reader.read(); if (done) break; line += text.decode(value, { stream: true }); }
          got = (JSON.parse(line.split("\n")[0]) as { questions: Bi[] }).questions;
          void (async () => { try { while (!(await reader.read()).done); } catch { /* 이미 받을 것은 받았다 */ } })();
        }
      } catch { /* 새 질문이 없으면 적어 둔 질문을 보인다 */ }
      busy.current = false;
      if (here.current) { if (got.length) setNews((s) => [...s, ...got]); else setOff(true); }
    })();
  }, [short, npc.key]);
  return { news, waiting: !off };
}

/** How long an agent's introduction may take (ms). Alice's questions come after it. */
const SAID_IN = 1500;
const MORE: Bi = { ko: "또 궁금한 게 있으면 편하게 물어보세요!", en: "Anything else you'd like to know? Just ask!" };
/** What an agent says before Alice asks anything (jay, 2026-12-31: "일단 에이전트가 자기 소개를 하고 앨리스가 물어보는 형식으로"): who it is, and after its first answer only that she can go on asking.
 *  Undefined for those who don't introduce themselves. The four at the café greet her in their own way, once she has ordered. */
export const introOf = (npc: Npc, turns: Turn[], lang: Lang) => {
  if (!npc.hello || npc.guest) return undefined;
  const say = turns.some(answered) ? MORE : npc.hello;
  return pick(lang, say.ko, say.en);
};

/** The boxes themselves. On a wide screen Alice's questions stay on her side of the two, and the answer opens on the other one's side while they
 *  answer. Where only one fits, and on a phone (across the top, globals.css), the answer takes the place of the questions.
 *  The answer doesn't say one of the four again (jay, 2026-12-28: "저기에 질문을 다시 넣을 필요는 없어"). One that was typed or spoken is nowhere else on
 *  the screen, so the answer names it, and she sees what the microphone heard. */
/** `extra` is drawn under the four questions, e.g. the rabbit's "ride on my shoulder" button (genie.tsx). `offer` is what the other one says and holds out before
 *  being asked anything, so their box is there from the start: the café's greeting and what comes with it (cafe.tsx), or only the greeting of somebody at its tables. It stays under the answers. Where only one box fits, it goes under the questions.
 *  An agent speaks first (introOf): its box opens alone, and Alice's questions come once it has said who it is. Where only one box fits they come in that box, under its words.
 *  `only`: there is nothing to ask, just the offer in one box. That is the robot taking an order at a table (jay, 2026-12-31: "이 박스는 필요없고"). The box stands on Alice's side, off the one she sits with, and she picks from it. */
export function AskBoard({ npc, asker, models, follow, phone, calm, lang, onClose, extra, offer, only }: {
  npc: Npc; asker: Asker; models: ChatModelChoice[]; follow: MutableRefObject<AskFollow | null>; phone: boolean; calm: boolean; lang: Lang; onClose: () => void; extra?: ReactNode; offer?: { text: string; body: ReactNode }; only?: boolean;
}) {
  const { turns, now, back } = asker, talk = useTalk(lang, now, asker.ask), asks = useRef<HTMLDivElement>(null), tells = useRef<HTMLDivElement>(null), said = useRef<HTMLDivElement>(null), name = pick(lang, npc.name.ko, npc.name.en);
  const [own, setOwn] = useState(""), [fits, setFits] = useState(true), fit = useRef(true), both = fits && !phone;
  const core = useCore(npc, turns), { news, waiting } = useNews(npc, turns), four: Place[] = getsNews(npc) ? placesOf(core, news, waiting, turns, lang, now?.q) : fourOf(npc, turns, lang, now?.q).map((q) => ({ q })), free = !!npc.free, jay = npc.key === "jay";
  const ask: Asker["ask"] = (...q) => { talk.stop(); asker.ask(...q); }; // 누르거나 써서 물으면 말로 하던 이야기는 거기서 그친다
  const intro = introOf(npc, turns, lang), [spoken, setSpoken] = useState(!intro), alone = !!intro && !both; // alone: 상자 하나에 로봇의 말과 앨리스의 물음이 같이 들어간다
  // 다시 다가왔을 때는 물음부터. 지난번에 다 들은 답은 띄우지 않는다. 아직 답하는 중이면 이어서 보인다
  const [fresh, setFresh] = useState(false);
  useLayoutEffect(() => { if (now && !asker.busy) back(); setFresh(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    // 상자의 자리: 머리 옆에, 머리가 상자의 위쪽 삼분의 일쯤에 오게. 왼쪽 위의 단추와 아래의 말 상자가 있으면 그 사이에
    const put = (e: HTMLElement, head: ReturnType<typeof headOn>, left: boolean, width: number, { width: W, height: H }: Size) => {
      e.style.width = `${width.toFixed(1)}px`;
      const w = e.offsetWidth, h = e.offsetHeight, x = Math.max(EDGE, Math.min(W - w - EDGE, left ? head.x - head.gap - w : head.x + head.gap)), all = e.parentElement!, top = all.getBoundingClientRect().top;
      const under = [...all.querySelectorAll<HTMLElement>(".jt-top > *")].map((o) => o.getBoundingClientRect()).filter((r) => r.height && r.left < x + w).reduce((y, r) => Math.max(y, r.bottom - top + 8), EDGE);
      const low = all.querySelector<HTMLElement>(".jt-bottom > *"), floor = low ? low.getBoundingClientRect().top - top : H;
      const y = Math.max(EDGE, Math.min(floor - h - EDGE, Math.max(under, head.y - h * 0.34))), tail = head.y + 14 - y;
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.visibility = "visible"; e.style.setProperty("--tail", `${Math.max(26, Math.min(h - 26, tail)).toFixed(1)}px`);
      e.dataset.tail = tail < 0 || tail > h ? "" : left && x + w < head.x ? "r" : !left && x > head.x ? "l" : "";
    };
    follow.current = (camera, size, at, alice, room) => {
      camera.updateMatrixWorld();
      const her = herHead(camera, size, alice), them = headOn(camera, size, at, at), left = her.x <= them.x;
      if (fit.current !== room.two) { fit.current = room.two; setFits(room.two); }
      if (phone) { // 위쪽에 가로로 놓인 상자. 아래로 난 꼬리가 말하는 이를 가리킨다
        for (const [e, who] of [[asks.current, her], [tells.current, them]] as const) if (e) { e.dataset.tail = "b"; e.style.setProperty("--tail", `${Math.max(26, Math.min(e.offsetWidth - 26, who.x - e.offsetLeft)).toFixed(1)}px`); }
        return;
      }
      if (only && tells.current) { put(tells.current, her, left, Math.min(room.width, WIDEST), size); tells.current.dataset.tail = ""; return; }
      if (asks.current) put(asks.current, her, left, room.width, size);
      if (tells.current) put(tells.current, them, !left, room.width, size);
    };
    return () => { follow.current = null; };
  }, [follow, phone, only]);
  // 답이 상자보다 길어지면 끝을 따라간다. 위로 올려 읽는 중이면 그대로 둔다
  const stick = useRef(true);
  useEffect(() => { stick.current = true; }, [now?.q]);
  useEffect(() => { const e = said.current; if (e && stick.current && now?.state === "say") e.scrollTop = e.scrollHeight; }, [now?.a, now?.state]);
  const send = (e: FormEvent) => { e.preventDefault(); const q = own.trim(); if (!q) return; setOwn(""); ask(q); };
  const other = models.find((m) => m.id === "claude")?.label ?? "Claude", claude = other.startsWith("Claude") ? "Claude" : other; // 로컬에서는 다른 모델이 그 자리에 있을 수 있다
  const runs = models[0]?.id === "jayi" ? "jayi" : models[0]?.id === "claude" ? claude : ""; // 비어 있으면 자동: 답이 온 뒤에야 누구였는지 안다
  const look = { borderColor: npc.color, visibility: phone ? undefined : "hidden" } as const, state = now?.state ?? "ask", x = (label: string, does: () => void) => <button type="button" className="jt-ask-x" aria-label={label} onClick={does}>✕</button>;
  const hearing = talk.state === "listen", line = talkLine(talk, lang);
  const mic = pick(lang, " 🎙️로 물으면 브라우저가 목소리를 글로 바꿔요. 크롬은 그때 구글로 보내요.", " With 🎙️ your browser turns your voice into text; Chrome sends it to Google for that.");
  const type = free && <><form className="jt-ask-free" onSubmit={send}>
    <button type="button" className="jt-ask-ear" data-on={talk.state || undefined} aria-pressed={talk.on} aria-label={talk.on ? pick(lang, "그만하기", "Stop talking") : pick(lang, "말로 물어보기", "Ask out loud")} title={talk.on ? pick(lang, "그만하기", "Stop talking") : pick(lang, "말로 물어보기", "Ask out loud")} onClick={talk.on ? talk.stop : talk.hear}>{talk.on ? "⏹" : "🎙️"}</button>
    <AskArea value={hearing ? talk.words : own} readOnly={hearing} lang={lang} placeholder={pick(lang, "직접 써서 물어보기", "Or type your own question")} aria-label={pick(lang, "직접 써서 물어보기", "Type your own question")} onText={setOwn} />
    <button type="submit" disabled={hearing || !own.trim()}>{pick(lang, "묻기", "Ask")}</button>
  </form><p className="jt-ask-s" role="status">{line}</p></>;
  const list = <ol className="jt-ask-four">
    {four.flatMap(({ q, made }, i) => [made && !four[i - 1]?.made && <li key="new" className="jt-ask-new">✨ {pick(lang, "이번에만 나오는 새 질문", "Temporary new questions")}</li>, <li key={i} data-made={made}><button type="button" disabled={!q} data-heard={turns.some((t) => t.q === q && answered(t)) || undefined} aria-pressed={now ? now.q === q : undefined} onClick={() => ask(q)}><b aria-hidden>{i + 1}</b>{q ? <span>{q}</span> : <span className="jt-ask-dots">{pick(lang, "떠올리는 중", "Thinking one up")}<i /><i /><i /></span>}</button></li>])}
  </ol>;
  const small = <small className="jt-ask-n">{jay ? pick(lang, `Jay 대신 AI${runs && `(${runs})`}가 답해요. 틀릴 수 있어요.${mic}`, `An AI${runs && ` (${runs})`} answers for Jay, and it can be wrong.${mic}`) : npc.note ? pick(lang, `${npc.note.ko}${mic}`, `${npc.note.en}${mic}`) : pick(lang, `${runs || "AI"}가 답해요. 틀릴 수 있어요.`, `${runs || "An AI"} answers, and it can be wrong.`)}</small>;
  if (!fresh) return null;
  if (only && offer) return (
    <div ref={tells} key={`only-${phone}`} className="jt-ask" data-who="them" data-npc={npc.key} style={look} role="group" aria-label={name}>
      <div className="jt-ask-h"><b>{npc.icon} {name}</b>{x(pick(lang, "닫기", "Close"), onClose)}</div>
      <p className="jt-ask-o" role="status">{offer.text}</p>
      {offer.body}
    </div>
  );
  return (<>
    {(both || !now) && !alone && (spoken || now) && <div ref={asks} key={`asks-${phone}`} className="jt-ask" data-who="alice" data-npc={npc.key} data-guest={(npc.guest && !offer?.body) || undefined} data-state={state} style={{ ...look, borderColor: undefined }} role="group" aria-label={pick(lang, `${name}에게 물어보기`, `Ask ${name}`)}>
      <div className="jt-ask-h"><b>💬 {offer?.body && !both ? pick(lang, `${name}에게 묻거나 자리 고르기`, `Ask ${name.replace(/^The /, "the ")}, or pick a table`) : pick(lang, `${name}에게 물어보기`, `Ask ${name.replace(/^The /, "the ")}`)}</b>{x(pick(lang, "닫기", "Close"), onClose)}</div>
      {list}
      {extra}
      {offer && !both && <><p className="jt-ask-o">{offer.text}</p>{offer.body}</>}
      {type}
      {small}
    </div>}
    {(now || intro || (offer && both)) && <div ref={tells} key={`tells-${phone}`} className="jt-ask" data-who="them" data-npc={npc.key} data-state={state} style={look} role="group" aria-label={now ? pick(lang, `${name}의 답`, `${name}: the answer`) : name}>
      <div className="jt-ask-h"><b>{jay ? <JayFace lang={lang} /> : `${npc.icon} `}{name}</b>{npc.role && <span className="jt-ask-r">{pick(lang, npc.role.ko, npc.role.en)}</span>}{both && now ? x(pick(lang, "답 닫기", "Close the answer"), back) : x(pick(lang, "닫기", "Close"), onClose)}</div>
      {!now ? <p className="jt-ask-o" role="status">{intro ? <Typed key={intro} text={intro} calm={calm} within={SAID_IN} onEnd={() => setSpoken(true)} /> : offer!.text}</p> : <>
      {!four.some((x) => x.q === now.q) && <p className="jt-ask-q">{shown(now.q, lang)}</p>}
      <div ref={said} className="jt-ask-a" data-scroll aria-live="polite" aria-busy={asker.busy} onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 30; }}>
        {now.state === "wait" ? <span className="jt-ask-dots">{pick(lang, "생각하는 중", "Thinking")}<i /><i /><i /></span> : now.state === "fail" ? now.why : chatText(now.a)}
      </div>
      <div className="jt-ask-f">
        {!both && <button type="button" className="jt-ask-back" onClick={back}>◀ {pick(lang, "다른 질문", "Ask something else")}</button>}
        {now.state === "fail" && <button type="button" className="jt-ask-back" data-again onClick={() => ask(now.q)}>↻ {pick(lang, "다시 묻기", "Try again")}</button>}
        {now.state === "fail" && now.claude && <button type="button" className="jt-ask-back" onClick={() => ask(now.q, "claude")}>{pick(lang, `${claude}에게 묻기`, `Ask ${claude} instead`)}</button>}
        {now.by && now.state !== "fail" && <small>{pick(lang, `AI의 답 · ${now.by}`, `AI answer · ${now.by}`)}</small>}
      </div></>}
      {!now && alone && spoken && <>{list}{small}</>}
      {offer && both && offer.body}
      {!both && type}
    </div>}
  </>);
}
