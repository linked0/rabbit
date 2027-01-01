"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { pick, type Lang } from "@/lib/i18n";
import type { Sketch } from "@/lib/office/sketch";
import { aimLabel, endOf, type Step } from "@/lib/office/steps";
import { ALICE, DEFAULT_AGENTS, JAY, JAY_KEY, VISIT_LINES, agentName, modelNow, nextBy, officeModel, questionOf, said, shownName, type Agent } from "@/lib/office/spec";
import { MINE_MAX, isMine, keepMine, keptMine, mineOf, type Mine } from "./mine";

// 아고라의 대화 (jay, 2026-12-30). 주제 목록과 한 주제의 말을 읽어 온다. 저절로 이어지지 않는다: 누군가를 눌러야 그가 말한다 ("The way advisor converse is for them to
// say with a user's click"). 앨리스의 말은 앨리스를 움직이는 사람이 적는다 (jay, 2026-12-31: "앨리스는 입력하도록 해줘, 자동으로 말하지 말고, 왜냐면 앨리스는 유저를 대변하는 것이므로"):
// 앨리스를 누르면 적는 칸이 열리고(typing), 보내면 그 말이 대화에 들어간다(tell). 그 다음에 누른 에이전트가 앨리스에게 답한다.
// 게시판은 하나로 두 가지를 한다: 처음에는 주제 목록이고, 이야기가 시작되면(open) 지금 하는 말의 그림이다. ◀ ▶ 도 그에 따라 주제나 대화를 넘긴다 (controls, jay: "prev/next
// button 이 상황에 따라서 토픽이나 대화턴 이동으로 사용될 수 있도록"). 광장의 게시판(agora.tsx)과 폰의 카드(hud.tsx)가 같은 단추를 쓴다.
//   - 오너가 누르면 그 에이전트의 모델이 새 말을 하나 하고, 대화는 그 말로 간다. 막는 것은 API 다.
//   - 방문자가 누르면, 그리고 이 서버에서 부를 수 없는 에이전트(away)를 누르면, 그가 이 주제에서 한 다음 말을 들려준다 (nextBy). 더 들려줄 말이 없으면 처음으로 돌아가지 않고 그렇다고 알린다: 같은 말을 두 번 듣지 않게 (jay, 2027-01-01).
//   - 방문자가 앨리스로 한마디 하면, 듣던 말 다음부터는 그 방문자의 대화다(own). 거기서는 에이전트가 정말로 답한다. 이 화면에만 있고 저장하지 않으며, 다른 사람에게는 보이지 않는다.
//   - 목록에 질문을 더할 수 있다(adding, ask). 그 질문이 앨리스의 첫마디가 되고, 누른 에이전트가 답한다. 오너의 질문은 모두의 목록에, 방문자의 질문은 그 브라우저에만 들어간다 (mine.ts). 아직 아무도
//     답하지 않은 질문은 again 이 목록에서 뺀다(spare).
//   - 대화를 다시 시작할 수 있다(again). 오너에게는 대화를 비우고 새로 하는 것이고(지난 대화는 남아 되돌릴 수 있다), 방문자에게는 처음부터 다시 듣는 것이다.
//   - 사이트의 언어를 바꿨는데 한 언어로만 적힌 말이나 제목이 나오면, 오너의 화면이 번역을 한 번 청한다. 저장되어 그 뒤로는 누구나 본다.
// 읽지 못하면 처음 세 주제의 말(lib/office/seed.ts)을 보인다. 지어낸 예시가 아니라 에이전트들이 실제로 한 말이다.

export type Topic = { id: number; no: number; title: string; titleKo?: string | null; titleEn?: string | null; turns: number; /** the visitor's own question, which only they see */ mine?: boolean };
export type Turn = { seq: number; agent: string; text: string; ko: string | null; en?: string | null; model?: string | null; sketch?: Sketch | null; step?: Step | null };
type Raw = { topics: Topic[]; topic: { id: number; no: number; title: string; agents: Agent[]; past?: boolean; model?: string } | null; turns: Turn[]; away?: string[]; result?: { reason: string } | null };
/** What was said, without markdown but with its paragraphs. `other`: there is no version in the picked language, so this is the original. `aim`: the job this line had on the way to the goal, or nothing (steps.ts). `end`: what it brought to its end. */
export type Line = { key: string; who: string; text: string; other: boolean; sketch: Sketch | null; aim: string; end?: "result" | "talk" | null };
/** `shown`: the name on their card, which is the model that speaks for them. */
export type Seated = Agent & { shown: string };
/** `past`: the talk before this one can be brought back. */
export type Talk = { id: number; no: number; title: string; lines: Line[]; topics: Topic[]; agents: Seated[]; past: boolean };

/** The board shows the topics a page at a time: how many pages there are, and which one the picked topic is on. */
export const TOPICS_SHOWN = 4;
export const topicPage = (topics: { id: number }[], id: number | undefined) => ({ page: Math.max(0, Math.floor(topics.findIndex((t) => t.id === id) / TOPICS_SHOWN)), pages: Math.max(1, Math.ceil(topics.length / TOPICS_SHOWN)) });

/** What stands at the end of a topic's row: how much was said on it, or that it is the visitor's own. */
export const rowNote = (t: Pick<Topic, "turns" | "mine">, lang: Lang) => (t.mine ? pick(lang, "내 질문", "Yours") : pick(lang, `${t.turns}마디`, `${t.turns} line${t.turns === 1 ? "" : "s"}`));

/** Markdown marks off, paragraphs kept. An underscore inside a name such as done_when stays. */
export const plain = (s: string) => s.replace(/```[\s\S]*?```/g, " ").replace(/[*`]+/g, "").replace(/^[ \t]*(?:#{1,6}|>)+[ \t]+/gm, "").replace(/(^|\s)_+|_+(?=\s|$|[.,!?])/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
const titled = (t: Topic, lang: Lang) => said({ text: t.title, ko: t.titleKo, en: t.titleEn }, lang);

/** A visitor's own talk: what was said after line `at` of the recorded one. */
type Own = { at: number; turns: Turn[] };
/** The site's ticket for asking a model something (app/api/jay-chat/ticket). */
const ticket = () => fetch("/api/jay-chat/ticket", { credentials: "same-origin" }).catch(() => {});
const post = async <T,>(body: object): Promise<T> => {
  const r = await fetch("/api/office", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};
/** The first topics from the site's own files, in the shape the API answers with. For when it doesn't. */
async function kept(id?: number): Promise<Raw> {
  const { SEEDS } = await import("@/lib/office/seed");
  const topics = SEEDS.map((s, i) => ({ id: -1 - i, no: i + 1, title: s.title, titleKo: s.titleKo, turns: s.lines.length })), i = Math.max(0, topics.findIndex((t) => t.id === id));
  return { topics, topic: { ...topics[i], agents: DEFAULT_AGENTS }, turns: SEEDS[i].lines.map((l, seq) => ({ seq, agent: l.agent, text: l.text, ko: l.ko, model: l.model, sketch: l.sketch, step: l.step })), away: DEFAULT_AGENTS.map((a) => a.key) };
}

/** `lang` is the language of the page. */
export function useTalk(lang: Lang, owner: boolean) {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [now, setNow] = useState(-1); // 지금 듣는 말. -1 은 아직 아무도 누르지 않았다는 뜻이다
  const [open, setOpen] = useState(false); // 이야기가 시작됐는지. 아니면 게시판에는 주제 목록이 있다
  const [failed, setFailed] = useState(false); // 고른 주제를 읽지 못했다. 보던 대화는 그대로 둔다
  const [thinking, setThinking] = useState<{ id: number; who: string } | null>(null); // 새 말을 만드는 중인 주제와 사람
  const [why, setWhy] = useState(""); // 새 말을 만들지 못한 까닭 (API 의 reason)
  const [turning, setTurning] = useState(0); // 번역을 기다리는 수
  const [own, setOwn] = useState<Own | null>(null); // 방문자가 앨리스로 나누는 대화
  const [typing, setTyping] = useState<boolean | "topic">(false); // 앨리스의 말을 적는 칸이 열려 있는지. "topic" 이면 목록에 더할 질문을 적는 중이다
  const [words, setWords] = useState(""), [question, setQuestion] = useState(""), draft = typing === "topic" ? question : words, setDraft = typing === "topic" ? setQuestion : setWords; // 거기 적던 말과 질문
  const [asks, setAsks] = useState<Mine[]>([]), mine = useRef(asks); mine.current = asks; // 방문자가 스스로 더한 질문들
  const put = useCallback((list: Mine[]) => { mine.current = list; setAsks(list); keepMine(list); }, []);
  const asked = useRef(0); // 마지막으로 부탁한 것. 그 앞의 답이 늦게 오면 버린다

  const [chosen, setChosen] = useState<number>(); // 목록에서 고른 주제. 그 대화를 불러오는 동안에도 고른 줄이 바로 보인다
  /** Opens a question of the visitor's own. Nothing has to be read for it. */
  const openMine = useCallback((m: Mine, start = true) => {
    asked.current++; setFailed(false); setWhy(""); setChosen(m.id); setTyping(false);
    setRaw((r) => (r ? { ...r, topic: { id: m.id, no: 0, title: m.title, agents: DEFAULT_AGENTS }, turns: [] } : r)); setOwn({ at: -1, turns: m.turns }); setOpen(start); setNow(start ? 0 : -1);
  }, []);
  /** Reads a topic, and starts it from its first line. With `start` off it is only picked in the list. */
  const load = useCallback((id?: number, start = true) => {
    if (isMine(id)) { const m = mine.current.find((x) => x.id === id); if (m) openMine(m, start); return; }
    const ours = ++asked.current, go = start && id !== undefined;
    setFailed(false); setWhy(""); setChosen(id); setTyping(false);
    const show = (x: Raw) => { if (ours === asked.current) { setRaw(x); setOwn(null); setOpen(go); setNow(go && x.turns.length ? 0 : -1); } };
    if (id !== undefined && id < 0) { void kept(id).then(show); return; }
    fetch(`/api/office${id === undefined ? "" : `?topic=${id}`}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : Promise.reject(new Error(String(r.status)))))
      .then((x) => { if (!x.topic) throw new Error("no such topic"); show(x); })
      .catch(() => { if (ours !== asked.current) return; setChosen(undefined); if (id === undefined) void kept().then(show).catch(() => setFailed(true)); else setFailed(true); });
  }, [openMine]);
  useEffect(() => { put(keptMine()); load(); return () => { asked.current++; }; }, [load, put]);
  // 스스로 더한 질문의 대화는 한 마디마다 브라우저에 남긴다
  const onMine = isMine(raw?.topic?.id) ? raw!.topic!.id : undefined;
  useEffect(() => { if (onMine === undefined || !own) return; const m = mine.current.find((x) => x.id === onMine); if (m && m.turns !== own.turns) put(mine.current.map((x) => (x === m ? { ...m, turns: own.turns } : x))); }, [onMine, own, put]);

  const turns = useMemo(() => (!raw ? [] : own ? [...raw.turns.slice(0, own.at + 1), ...own.turns] : raw.turns), [raw, own]);
  // 받은 번역은 대화와 따로 둔다: 번역을 기다리는 사이 다른 주제를 불러와도 사라지지 않는다
  const [got, setGot] = useState<Record<string, string>>({});
  const list = useMemo<Topic[]>(() => (raw ? [...raw.topics, ...asks.map((m, i) => ({ id: m.id, no: raw.topics.length + i + 1, title: m.title, turns: m.turns.length, mine: true }))] : []), [raw, asks]);
  const talk = useMemo<Talk | null>(() => {
    if (!raw?.topic) return null;
    const { topic } = raw, topics = list.map((t) => ({ ...t, title: plain(got[`${t.id} null ${lang}`] ?? titled(t, lang).text) }));
    const who = ({ agent: key, model }: Turn) => (key === JAY_KEY ? JAY.name : key === ALICE.key ? agentName(ALICE, lang) : ((a) => (a ? shownName(a, lang, model) : key))(topic.agents.find((a) => a.key === key)));
    const lines = turns.map((t) => { const s = said(t, lang), g = s.missing ? got[`${topic.id} ${t.seq} ${lang}`] : undefined; return { key: t.agent, who: who(t), text: plain(g ?? s.text), other: s.missing && !g, sketch: t.sketch ?? null, aim: aimLabel(t.step, lang), end: endOf(t.step) }; });
    const row = topics.find((t) => t.id === topic.id);
    return { id: topic.id, no: row?.no ?? topic.no, title: row?.title ?? plain(topic.title), topics, lines, agents: topic.agents.map((a) => ({ ...a, shown: shownName(a, lang, modelNow(a, topic.model ?? officeModel(), turns)) })), past: !!topic.past };
  }, [raw, list, turns, lang, got]);

  const last = (talk?.lines.length ?? 0) - 1, at = Math.min(now, last);
  /** Go to a line, counted from 0. Past either end it stays at that end. */
  const to = useCallback((i: number) => { setOpen(true); setNow(Math.min(Math.max(i, 0), last)); setWhy(""); }, [last]);
  const picked = chosen ?? talk?.id;
  /** ◀ and ▶: one line on in a talk, one topic on in the list. */
  const step = useCallback((by: number) => {
    if (open) { if (at + by >= 0) to(at + by); return; }
    const t = list[list.findIndex((x) => x.id === picked) + by];
    if (t) load(t.id, false);
  }, [open, at, to, list, picked, load]);
  /** Back to the list of topics. The talk stops. */
  const back = useCallback(() => { setOpen(false); setNow(-1); setWhy(""); setTyping(false); }, []);

  /** Somebody was clicked. Alice's words are typed, so for her the box opens. An agent says something new to the owner, answers a visitor who has spoken as Alice, and says to anybody else
   *  the next thing they said on this topic. */
  const speak = useCallback(async (who: string) => {
    if (!raw?.topic || thinking || picked !== raw.topic.id) return; // 방금 고른 주제를 불러오는 중이면, 앞 주제의 말을 하지 않는다
    if (who === ALICE.key) { setTyping(true); setWhy(""); return; }
    setOpen(true); setTyping(false);
    const listen = () => { const i = nextBy(raw.turns, at, who); if (i >= 0) { setNow(i); return ""; } return !raw.turns.some((t) => t.agent === who) ? "silent" : at < last ? "rest" : "heard"; }, off = !!raw.away?.includes(who);
    if (off && turns.at(-1)?.agent === ALICE.key) { setWhy("gone"); return; } // 앨리스가 말을 걸었는데 전에 한 말로 답하지는 않는다
    if (own) {
      if (off || own.turns.length >= VISIT_LINES) { setWhy(off ? "gone" : "long"); return; }
      const ours = asked.current, id = raw.topic.id, about = isMine(id) ? { title: raw.topic.title } : { topicId: id, upto: raw.turns[own.at]?.seq ?? null }, ask = () => post<{ line: Omit<Turn, "seq"> | null; reason: string }>({ action: "reply", ...about, who, own: own.turns.map(({ agent, text }) => ({ agent, text })) });
      setThinking({ id, who }); setWhy("");
      try {
        const x = await ask().catch(async (e: Error) => { if (e.message !== "403") throw e; await ticket(); return ask(); }); // 입장권이 없거나 오래됐으면 한 번 다시 받는다
        if (ours !== asked.current) return;
        if (x.line) { const line = x.line; setOwn((o) => (o ? { ...o, turns: [...o.turns, { ...line, seq: -1 - o.turns.length }] } : o)); setNow(turns.length); } else setWhy(x.reason === "budget" ? "limit" : x.reason === "away" ? "gone" : x.reason);
      } catch (e) { if (ours === asked.current) setWhy((e as Error).message === "429" ? "fast" : "error"); } finally { setThinking(null); }
      return;
    }
    if (!owner || off || who === JAY_KEY) { const none = listen(); setWhy(!owner || !off ? none : none ? "gone" : "away"); return; }
    const ours = asked.current, id = raw.topic.id, after = raw.turns.at(-1)?.seq ?? -1;
    setThinking({ id, who }); setWhy("");
    try {
      const x = await post<Raw>({ action: "next", topicId: id, after, who });
      if (ours !== asked.current) return; // 그사이 다른 주제를 골랐다. 새 말은 저장되어 있어, 돌아오면 보인다
      const add = x.turns.filter((t) => t.seq > after);
      setRaw((r) => (r ? { ...x, turns: [...r.turns, ...add] } : r));
      if (add.length) setNow(raw.turns.length); else setWhy(x.result?.reason ?? "error");
    } catch { if (ours === asked.current) setWhy("error"); } finally { setThinking(null); }
  }, [owner, raw, own, turns, thinking, at, last, picked]);
  /** What the visitor typed is what Alice says. The owner's goes into the talk that everybody reads, and anybody else's into their own. Says whether it went in. */
  const tell = useCallback(async (words: string): Promise<boolean> => {
    const text = words.trim(); if (!raw?.topic || !text || thinking || picked !== raw.topic.id) return false;
    setWhy("");
    if (!owner || raw.topic.id < 0) {
      if ((own?.turns.length ?? 0) >= VISIT_LINES) { setWhy("long"); return false; }
      if (!own) void ticket(); // 곧 누를 에이전트의 답이 바로 나오게
      setOwn((o) => { const b = o ?? { at, turns: [] }; return { ...b, turns: [...b.turns, { seq: -1 - b.turns.length, agent: ALICE.key, text, ko: null }] }; });
      setNow(own ? turns.length : at + 1); setOpen(true); setTyping(false); setWords(""); return true;
    }
    const ours = asked.current, after = raw.turns.at(-1)?.seq ?? -1;
    try {
      const x = await post<Raw>({ action: "say", topicId: raw.topic.id, after, text, as: ALICE.key }), add = x.turns.filter((t) => t.seq > after);
      if (ours !== asked.current) return true;
      setRaw((r) => (r ? { ...x, turns: [...r.turns, ...add] } : r));
      if (!add.length) { setWhy(x.result?.reason ?? "error"); return false; }
      setNow(raw.turns.length + add.length - 1); setOpen(true); setTyping(false); setWords(""); return true;
    } catch { if (ours === asked.current) setWhy("error"); return false; }
  }, [owner, raw, own, turns, thinking, at, picked]);

  const clearing = useRef(false);
  /** The box for a question of one's own opens beside the list, or closes again. */
  const adding = useCallback(() => {
    if (!owner && typing !== "topic" && mine.current.length >= MINE_MAX) { setWhy("full"); return; }
    setWhy(""); setTyping((t) => (t === "topic" ? false : "topic"));
  }, [owner, typing]);
  /** Puts a question on the list, as Alice's first words, and opens it. The owner's is on everybody's list, and a visitor's only in their own browser. Says whether it went in. */
  const ask = useCallback(async (text: string): Promise<boolean> => {
    const title = questionOf(text); if (!title || !raw || clearing.current) return false;
    const there = list.find((t) => t.title === title); if (there) { setQuestion(""); load(there.id); return true; } // 이미 있는 질문이면 그것을 연다
    setWhy("");
    if (!owner) {
      if (mine.current.length >= MINE_MAX) { setWhy("full"); return false; }
      const m = mineOf(title, mine.current); void ticket(); put([...mine.current, m]); setQuestion(""); openMine(m); return true;
    }
    clearing.current = true; const ours = ++asked.current;
    try {
      const x = await post<Raw>({ action: "start", title, asked: true }); setQuestion("");
      if (ours === asked.current) { setRaw(x); setOwn(null); setChosen(x.topic?.id); setOpen(true); setNow(x.turns.length ? 0 : -1); setTyping(false); }
      return true;
    } catch { if (ours === asked.current) setWhy("error"); return false; } finally { clearing.current = false; }
  }, [owner, raw, list, load, openMine, put]);

  /** Nobody has answered this question yet, so it can go off the list again. The owner's list is everybody's; anything else has to be the visitor's own. */
  const spare = !!raw?.topic && (isMine(raw.topic.id) || (owner && raw.topic.id > 0 && !raw.topic.past)) && turns.every((t) => t.agent === ALICE.key);
  /** Start the talk again: a new one for the owner (or, while that one is still empty, the one before it), from the first line for anybody else. A question that nobody has answered goes off the list. */
  const again = useCallback(async () => {
    if (!raw?.topic || thinking || clearing.current) return;
    setTyping(false);
    const { id } = raw.topic;
    if (isMine(id)) {
      if (spare) { put(mine.current.filter((m) => m.id !== id)); setOpen(false); setNow(-1); load(); }
      else { setOwn((o) => (o ? { ...o, turns: o.turns.slice(0, 1) } : o)); setOpen(true); setNow(0); setWhy(""); }
      return;
    }
    if (!owner || id < 0) { setOwn(null); setOpen(true); setNow(raw.turns.length ? 0 : -1); setWhy(""); return; } // 방문자가 나누던 대화는 여기서 지워진다
    clearing.current = true; setWhy(""); const ours = ++asked.current;
    try {
      const x = await post<Raw>({ action: spare ? "remove" : "reset", topicId: id });
      if (ours !== asked.current) return;
      if (spare) { setRaw(x); setChosen(undefined); setOpen(false); setNow(-1); return; }
      setRaw(x); setNow(x.turns.length ? 0 : -1); if (x.result?.reason === "busy") setWhy("busy");
    } catch { if (ours === asked.current) setWhy("error"); } finally { clearing.current = false; }
  }, [owner, raw, thinking, spare, load, put]);

  // 번역: 지금 듣는 말과 주제 제목만 청한다. 안 되면 그대로 원문을 보인다. 다시 조르지 않는다
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!owner || !raw?.topic || raw.topic.id < 0) return;
    const ask = (topicId: number, seq: number | null) => {
      const k = `${topicId} ${seq} ${lang}`;
      if (tried.current.has(k)) return;
      tried.current.add(k); setTurning((n) => n + 1);
      post<{ text: string | null }>({ action: "translate", topicId, seq, to: lang }).then(({ text }) => { if (text) setGot((g) => ({ ...g, [k]: text })); }).catch(() => {}).finally(() => setTurning((n) => n - 1));
    };
    for (const t of raw.topics) if (titled(t, lang).missing) ask(t.id, null);
    const line = raw.turns[at];
    if (line && said(line, lang).missing) ask(raw.topic.id, line.seq);
  }, [owner, raw, lang, at]);

  return { talk, now: at, open, picked, step, to, back, again, pick: load as (id: number) => void, failed, speak, tell, typing, setTyping, draft, setDraft, adding, ask, own: !!own, mine: onMine !== undefined, spare, thinking: thinking && thinking.id === talk?.id ? thinking.who : "", why, turning: turning > 0 };
}
export type Player = ReturnType<typeof useTalk>;
/** What was said before whatever goes on now: while Alice types it is the line that is heard, while somebody thinks it is the last one, and otherwise the one before the line that is heard. */
export const before = ({ talk, now, typing, thinking }: Pick<Player, "talk" | "now" | "typing" | "thinking">): Line | undefined => talk?.lines[thinking ? talk.lines.length - 1 : typing ? now : now - 1];

// 새 말이 나오지 않은 까닭 (API 의 reason 과 위의 것). 모델이나 하루 한도를 바꾸는 일은 아고라 페이지에서 한다
const WHY: Record<string, Bi> = {
  busy: bi("Someone is already speaking. Try again in a moment.", "지금 다른 말을 만드는 중이에요. 잠시 뒤에 눌러 주세요."),
  budget: bi("Today's budget is used up until midnight KST.", "오늘 쓸 돈을 다 썼어요. 자정이 지나면 이어 가요."),
  "over-cap": bi("This model costs too much a line. Pick another at /agora.", "이 모델은 너무 비싸요. 아고라 페이지에서 바꿔 주세요."),
  refused: bi("The model declined to answer. Click somebody else.", "모델이 답을 거절했어요. 다른 에이전트를 눌러 보세요."),
  away: bi("This model can't be reached right now, so this is from before.", "지금은 닿지 않는 모델이라, 전에 한 말이에요."),
  gone: bi("This model can't be reached right now. Click somebody else, and they answer.", "지금은 닿지 않는 모델이에요. 다른 에이전트를 누르면 답해요."),
  limit: bi("That is all they can answer today. Come back tomorrow, or go on listening.", "오늘 답할 수 있는 만큼 다 답했어요. 내일 다시 와 주세요. 지난 대화는 계속 들을 수 있어요."),
  long: bi("This talk has grown long. Start over to go on.", "대화가 길어졌어요. 처음부터 다시 시작하면 이어 갈 수 있어요."),
  fast: bi("One at a time, please. Try again in a minute.", "조금 천천히 눌러 주세요. 1분쯤 뒤에 다시 답해요."),
  full: bi(`You can keep ${MINE_MAX} questions of your own. Take one off the list to add another.`, `내 질문은 ${MINE_MAX}개까지 담아 둘 수 있어요. 하나를 빼면 새로 넣을 수 있어요.`),
  silent: bi("They haven't spoken on this topic yet.", "이 주제에서는 아직 한 말이 없어요."),
  rest: bi("That was all from them. Go on with Next ▶.", "이 에이전트의 말은 여기까지예요. 다음 ▶으로 이어 들으세요."),
  heard: bi("That was the whole talk. Click Alice and ask, and they answer.", "대화는 여기까지예요. 앨리스를 누르고 물어보면 답해요."),
  finished: bi("All of it has been said. Click Alice and ask something else.", "여기까지 다 이야기했어요. 더 궁금한 것은 앨리스로 물어보세요."),
  same: bi("They had nothing new to add. Click somebody else.", "새로 보탤 말이 없대요. 다른 에이전트를 눌러 보세요."),
  error: bi("That didn't work. Try again in ten seconds or so.", "새 말을 만들지 못했어요. 10초쯤 뒤에 눌러 주세요."),
};
/** The one line under the board: what just went wrong, what to do at the end of a talk, or that all of it is written by AI. */
export function noteOf({ talk, now, open, failed, why, own, mine }: Player, owner: boolean, lang: Lang): string {
  const w = why ? WHY[why] ?? WHY.error : undefined, end = !!talk && now === talk.lines.length - 1;
  return failed ? pick(lang, "그 주제를 불러오지 못했어요. 다시 골라 주세요.", "That topic didn't load. Pick it again.")
    : w ? pick(lang, w.ko, w.en)
    : !open ? pick(lang, "주제를 누르면 이야기가 시작돼요. AI가 만든 말이에요.", "Click a topic to start. The talks are AI-generated.")
    : end && now >= 0 && talk.lines[now].key === ALICE.key && (own || owner) ? pick(lang, "에이전트를 누르면 앨리스에게 답해요.", "Click an agent, and they answer Alice.")
    : mine ? pick(lang, "이 질문과 대화는 이 브라우저에만 남아요.", "This question and its talk stay in this browser.")
    : own ? pick(lang, "이 대화는 저장되지 않고, 이 화면에만 있어요.", "This talk is only on your screen. It isn't saved.")
    : end && now >= 0 && talk.lines[now].end && (!owner || talk.lines[now].end === "talk") ? pick(lang, "결론이 났어요. 더 궁금한 것은 앨리스를 누르고 물어보세요.", "They have a result. Click Alice to ask more.")
    : end && now >= 0 && talk.lines[now].end ? pick(lang, "결론이 났어요. 에이전트를 누르면 네 마디 더 이어 가요.", "They have a result. Click an agent for four more lines.")
    : end && !owner ? pick(lang, "앨리스를 누르고 한마디 적으면, 에이전트가 답해요.", "Click Alice, type a line, and the agents answer you.")
    : owner && end ? pick(lang, "에이전트를 누르면 이어서 새로 말해요.", "Click an agent, and they go on from here.")
    : pick(lang, "AI가 만든 말이라 사실과 다를 수 있어요.", "AI-generated. It may be wrong.");
}
/** A button of the board, and of the card on a phone. */
export type Key = { label: string; on: boolean; act: () => void };
/** The buttons for what is open right now, and the number between ◀ and ▶. `list` and `again` belong to a talk, and `add` to the list of topics. */
export function controls(p: Player, owner: boolean, lang: Lang): { prev: Key; next: Key; count: string; list?: Key; again?: Key; add?: Key } {
  const { talk, now, open, picked, thinking, step, back, again } = p, topics = talk?.topics ?? [], said = talk?.lines.length ?? 0;
  const i = open ? now : topics.findIndex((t) => t.id === picked), n = open ? said : topics.length, undo = owner && !!talk?.past && !said;
  return {
    prev: { label: pick(lang, "◀ 이전", "◀ Prev"), on: i > 0, act: () => step(-1) }, next: { label: pick(lang, "다음 ▶", "Next ▶"), on: i < n - 1, act: () => step(1) },
    count: open ? `${i + 1} / ${n}` : pick(lang, `주제 ${i + 1} / ${n}`, `Topic ${i + 1} / ${n}`),
    ...(!open && { add: { label: p.typing === "topic" ? pick(lang, "✕ 닫기", "✕ Close") : pick(lang, "＋ 질문 추가", "＋ Ask your own"), on: true, act: p.adding } }),
    ...(open && {
      list: { label: pick(lang, "☰ 주제 목록", "☰ Topics"), on: true, act: back },
      again: { label: p.spare ? pick(lang, "✕ 목록에서 빼기", "✕ Take it off") : undo ? pick(lang, "↩ 지난 대화로", "↩ Last talk") : owner ? pick(lang, "↺ 새로 시작", "↺ New talk") : pick(lang, "↺ 처음부터", "↺ Start over"), on: !thinking && (p.spare || p.own ? true : owner ? undo || said > 0 : i > 0), act: () => void again() },
    }),
  };
}
/** What stands in the diagram's place while there is nothing to draw. */
export const waiting = ({ thinking }: Player, lang: Lang) => (thinking ? pick(lang, "💭 생각하는 중이에요…", "💭 Thinking…") : pick(lang, "새 대화예요. 에이전트를 누르거나, 앨리스를 누르고 한마디 적으면 이야기가 시작돼요.", "A new talk. Click an agent to start it, or click Alice and type a line."));

/** Under the box where Alice's words are typed: who will see them. With `topic` it is the box for a question of one's own. */
export const typingNote = (owner: boolean, lang: Lang, topic = false) => (topic ? (owner ? pick(lang, "모두가 보는 주제 목록에 올라가요.", "It goes on the list that everybody sees.") : pick(lang, "이 브라우저에만 남아요. AI가 읽으니 개인 정보는 적지 마세요.", "It stays in this browser. An AI reads it, so leave out private details."))
  : owner ? pick(lang, "모두가 보는 대화에 들어가요.", "Everybody will be able to read this.") : pick(lang, "저장하지 않아요. AI가 읽으니 개인 정보는 적지 마세요.", "Not saved. An AI reads it, so leave out private details."));
