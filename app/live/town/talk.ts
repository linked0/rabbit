"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { pick, type Lang } from "@/lib/i18n";
import type { Sketch } from "@/lib/office/sketch";
import { ALICE, DEFAULT_AGENTS, JAY, JAY_KEY, agentName, modelNow, nextBy, officeModel, said, shownName, type Agent } from "@/lib/office/spec";

// 아고라의 대화 (jay, 2026-12-30). 주제 목록과 한 주제의 말을 읽어 온다. 저절로 이어지지 않는다: 누군가를 눌러야 그가 말한다 ("The way advisor converse is for them to
// say with a user's click"). 앨리스도 누르면 말한다 ("Alice would say something also"). 앨리스는 차례마다 말하지 않고, 하고 싶은 말이 있을 때만 낀다.
// 게시판은 하나로 두 가지를 한다: 처음에는 주제 목록이고, 이야기가 시작되면(open) 지금 하는 말의 그림이다. ◀ ▶ 도 그에 따라 주제나 대화를 넘긴다 (controls, jay: "prev/next
// button 이 상황에 따라서 토픽이나 대화턴 이동으로 사용될 수 있도록"). 광장의 게시판(agora.tsx)과 폰의 카드(hud.tsx)가 같은 단추를 쓴다.
//   - 오너가 누르면 그 에이전트의 모델이 새 말을 하나 하고, 대화는 그 말로 간다. 막는 것은 API 다.
//   - 방문자가 누르면, 그리고 이 서버에서 부를 수 없는 에이전트(away)를 누르면, 그가 이 주제에서 한 다음 말을 들려준다 (nextBy).
//   - 대화를 다시 시작할 수 있다(again). 오너에게는 대화를 비우고 새로 하는 것이고(지난 대화는 남아 되돌릴 수 있다), 방문자에게는 처음부터 다시 듣는 것이다.
//   - 사이트의 언어를 바꿨는데 한 언어로만 적힌 말이나 제목이 나오면, 오너의 화면이 번역을 한 번 청한다. 저장되어 그 뒤로는 누구나 본다.
// 읽지 못하면 처음 세 주제의 말(lib/office/seed.ts)을 보인다. 지어낸 예시가 아니라 에이전트들이 실제로 한 말이다.

export type Topic = { id: number; no: number; title: string; titleKo?: string | null; titleEn?: string | null; turns: number };
type Turn = { seq: number; agent: string; text: string; ko: string | null; en?: string | null; model?: string | null; sketch?: Sketch | null };
type Raw = { topics: Topic[]; topic: { id: number; no: number; title: string; agents: Agent[]; past?: boolean; model?: string } | null; turns: Turn[]; away?: string[]; result?: { reason: string } | null };
/** What was said, without markdown but with its paragraphs. `other`: there is no version in the picked language, so this is the original. */
export type Line = { key: string; who: string; text: string; other: boolean; sketch: Sketch | null };
/** `shown`: the name on their card, which is the model that speaks for them. */
export type Seated = Agent & { shown: string };
/** `past`: the talk before this one can be brought back. */
export type Talk = { id: number; no: number; title: string; lines: Line[]; topics: Topic[]; agents: Seated[]; past: boolean };

/** The board shows the topics a page at a time: how many pages there are, and which one the picked topic is on. */
export const TOPICS_SHOWN = 4;
export const topicPage = (topics: { id: number }[], id: number | undefined) => ({ page: Math.max(0, Math.floor(topics.findIndex((t) => t.id === id) / TOPICS_SHOWN)), pages: Math.max(1, Math.ceil(topics.length / TOPICS_SHOWN)) });

/** Markdown marks off, paragraphs kept. An underscore inside a name such as done_when stays. */
export const plain = (s: string) => s.replace(/```[\s\S]*?```/g, " ").replace(/[*`]+/g, "").replace(/^[ \t]*(?:#{1,6}|>)+[ \t]+/gm, "").replace(/(^|\s)_+|_+(?=\s|$|[.,!?])/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
const titled = (t: Topic, lang: Lang) => said({ text: t.title, ko: t.titleKo, en: t.titleEn }, lang);

const post = async <T,>(body: object): Promise<T> => {
  const r = await fetch("/api/office", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};
/** The first topics from the site's own files, in the shape the API answers with. For when it doesn't. */
async function kept(id?: number): Promise<Raw> {
  const { SEEDS } = await import("@/lib/office/seed");
  const topics = SEEDS.map((s, i) => ({ id: -1 - i, no: i + 1, title: s.title, titleKo: s.titleKo, turns: s.lines.length })), i = Math.max(0, topics.findIndex((t) => t.id === id));
  return { topics, topic: { ...topics[i], agents: DEFAULT_AGENTS }, turns: SEEDS[i].lines.map((l, seq) => ({ seq, agent: l.agent, text: l.text, ko: l.ko, model: l.model, sketch: l.sketch })), away: [...DEFAULT_AGENTS, ALICE].map((a) => a.key) };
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
  const asked = useRef(0); // 마지막으로 부탁한 것. 그 앞의 답이 늦게 오면 버린다

  const [chosen, setChosen] = useState<number>(); // 목록에서 고른 주제. 그 대화를 불러오는 동안에도 고른 줄이 바로 보인다
  /** Reads a topic, and starts it from its first line. With `start` off it is only picked in the list. */
  const load = useCallback((id?: number, start = true) => {
    const mine = ++asked.current, go = start && id !== undefined;
    setFailed(false); setWhy(""); setChosen(id);
    const put = (x: Raw) => { if (mine === asked.current) { setRaw(x); setOpen(go); setNow(go && x.turns.length ? 0 : -1); } };
    if (id !== undefined && id < 0) { void kept(id).then(put); return; }
    fetch(`/api/office${id === undefined ? "" : `?topic=${id}`}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : Promise.reject(new Error(String(r.status)))))
      .then((x) => { if (!x.topic) throw new Error("no such topic"); put(x); })
      .catch(() => { if (mine !== asked.current) return; setChosen(undefined); if (id === undefined) void kept().then(put).catch(() => setFailed(true)); else setFailed(true); });
  }, []);
  useEffect(() => { load(); return () => { asked.current++; }; }, [load]);

  // 받은 번역은 대화와 따로 둔다: 번역을 기다리는 사이 다른 주제를 불러와도 사라지지 않는다
  const [got, setGot] = useState<Record<string, string>>({});
  const talk = useMemo<Talk | null>(() => {
    if (!raw?.topic) return null;
    const { topic, turns } = raw, topics = raw.topics.map((t) => ({ ...t, title: plain(got[`${t.id} null ${lang}`] ?? titled(t, lang).text) }));
    const who = ({ agent: key, model }: Turn) => (key === JAY_KEY ? JAY.name : key === ALICE.key ? agentName(ALICE, lang) : ((a) => (a ? shownName(a, lang, model) : key))(topic.agents.find((a) => a.key === key)));
    const lines = turns.map((t) => { const s = said(t, lang), g = s.missing ? got[`${topic.id} ${t.seq} ${lang}`] : undefined; return { key: t.agent, who: who(t), text: plain(g ?? s.text), other: s.missing && !g, sketch: t.sketch ?? null }; });
    return { id: topic.id, no: topic.no, title: topics.find((t) => t.id === topic.id)?.title ?? plain(topic.title), topics, lines, agents: topic.agents.map((a) => ({ ...a, shown: shownName(a, lang, modelNow(a, topic.model ?? officeModel(), turns)) })), past: !!topic.past };
  }, [raw, lang, got]);

  const last = (talk?.lines.length ?? 0) - 1, at = Math.min(now, last);
  /** Go to a line, counted from 0. Past either end it stays at that end. */
  const to = useCallback((i: number) => { setOpen(true); setNow(Math.min(Math.max(i, 0), last)); setWhy(""); }, [last]);
  const picked = chosen ?? talk?.id;
  /** ◀ and ▶: one line on in a talk, one topic on in the list. */
  const step = useCallback((by: number) => {
    if (open) { if (at + by >= 0) to(at + by); return; }
    const t = raw?.topics[raw.topics.findIndex((x) => x.id === picked) + by];
    if (t) load(t.id, false);
  }, [open, at, to, raw, picked, load]);
  /** Back to the list of topics. The talk stops. */
  const back = useCallback(() => { setOpen(false); setNow(-1); setWhy(""); }, []);

  /** Somebody was clicked: the owner gets something new from them, and anybody else the next thing they said on this topic. */
  const speak = useCallback(async (who: string) => {
    if (!raw?.topic || thinking || picked !== raw.topic.id) return; // 방금 고른 주제를 불러오는 중이면, 앞 주제의 말을 하지 않는다
    setOpen(true);
    const listen = () => { const i = nextBy(raw.turns, at, who); if (i >= 0) setNow(i); return i >= 0; }, off = !!raw.away?.includes(who);
    if (!owner || off || who === JAY_KEY) { const heard = listen(); setWhy(heard ? (owner && off ? "away" : "") : "silent"); return; }
    const mine = asked.current, id = raw.topic.id, after = raw.turns.at(-1)?.seq ?? -1;
    setThinking({ id, who }); setWhy("");
    try {
      const x = await post<Raw>({ action: "next", topicId: id, after, who });
      if (mine !== asked.current) return; // 그사이 다른 주제를 골랐다. 새 말은 저장되어 있어, 돌아오면 보인다
      const add = x.turns.filter((t) => t.seq > after);
      setRaw((r) => (r ? { ...x, turns: [...r.turns, ...add] } : r));
      if (add.length) setNow(raw.turns.length); else setWhy(x.result?.reason ?? "error");
    } catch { if (mine === asked.current) setWhy("error"); } finally { setThinking(null); }
  }, [owner, raw, thinking, at, picked]);

  /** Start the talk again: a new one for the owner (or, while that one is still empty, the one before it), from the first line for anybody else. */
  const clearing = useRef(false);
  const again = useCallback(async () => {
    if (!raw?.topic || thinking || clearing.current) return;
    if (!owner || raw.topic.id < 0) { to(0); return; }
    clearing.current = true; setWhy(""); const mine = ++asked.current;
    try {
      const x = await post<Raw>({ action: "reset", topicId: raw.topic.id });
      if (mine !== asked.current) return;
      setRaw(x); setNow(x.turns.length ? 0 : -1); if (x.result?.reason === "busy") setWhy("busy");
    } catch { if (mine === asked.current) setWhy("error"); } finally { clearing.current = false; }
  }, [owner, raw, thinking, to]);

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

  return { talk, now: at, open, picked, step, to, back, again, pick: load as (id: number) => void, failed, speak, thinking: thinking && thinking.id === talk?.id ? thinking.who : "", why, turning: turning > 0 };
}
export type Player = ReturnType<typeof useTalk>;

// 새 말이 나오지 않은 까닭 (API 의 reason 과 위의 것). 모델이나 하루 한도를 바꾸는 일은 아고라 페이지에서 한다
const WHY: Record<string, Bi> = {
  busy: bi("Someone is already speaking. Try again in a moment.", "지금 다른 말을 만드는 중이에요. 잠시 뒤에 눌러 주세요."),
  budget: bi("Today's budget is used up until midnight KST.", "오늘 쓸 돈을 다 썼어요. 자정이 지나면 이어 가요."),
  "over-cap": bi("This model costs too much a line. Pick another at /agora.", "이 모델은 너무 비싸요. 아고라 페이지에서 바꿔 주세요."),
  refused: bi("The model declined to answer. Click somebody else.", "모델이 답을 거절했어요. 다른 에이전트를 눌러 보세요."),
  away: bi("This model can't be reached here, so this is from before.", "여기서는 부를 수 없는 모델이라, 전에 한 말이에요."),
  silent: bi("They haven't spoken on this topic yet.", "이 주제에서는 아직 한 말이 없어요."),
  error: bi("That didn't work. Try again in ten seconds or so.", "새 말을 만들지 못했어요. 10초쯤 뒤에 눌러 주세요."),
};
/** The one line under the board: what just went wrong, what to do at the end of a talk, or that all of it is written by AI. */
export function noteOf({ talk, now, open, failed, why }: Player, owner: boolean, lang: Lang): string {
  const w = why ? WHY[why] ?? WHY.error : undefined;
  return failed ? pick(lang, "그 주제를 불러오지 못했어요. 다시 골라 주세요.", "That topic didn't load. Pick it again.")
    : w ? pick(lang, w.ko, w.en)
    : !open ? pick(lang, "주제를 누르면 이야기가 시작돼요. AI가 만든 말이에요.", "Click a topic to start. The talks are AI-generated.")
    : owner && talk && now === talk.lines.length - 1 ? pick(lang, "에이전트를 누르면 이어서 새로 말해요.", "Click an agent, and they go on from here.")
    : pick(lang, "AI가 만든 말이라 사실과 다를 수 있어요.", "AI-generated. It may be wrong.");
}
/** A button of the board, and of the card on a phone. */
export type Key = { label: string; on: boolean; act: () => void };
/** The buttons for what is open right now, and the number between ◀ and ▶. `list` and `again` belong to a talk, so they aren't there beside the list of topics. */
export function controls(p: Player, owner: boolean, lang: Lang): { prev: Key; next: Key; count: string; list?: Key; again?: Key } {
  const { talk, now, open, picked, thinking, step, back, again } = p, topics = talk?.topics ?? [], said = talk?.lines.length ?? 0;
  const i = open ? now : topics.findIndex((t) => t.id === picked), n = open ? said : topics.length, undo = owner && !!talk?.past && !said;
  return {
    prev: { label: pick(lang, "◀ 이전", "◀ Prev"), on: i > 0, act: () => step(-1) }, next: { label: pick(lang, "다음 ▶", "Next ▶"), on: i < n - 1, act: () => step(1) },
    count: open ? `${i + 1} / ${n}` : pick(lang, `주제 ${i + 1} / ${n}`, `Topic ${i + 1} / ${n}`),
    ...(open && {
      list: { label: pick(lang, "☰ 주제 목록", "☰ Topics"), on: true, act: back },
      again: { label: undo ? pick(lang, "↩ 지난 대화로", "↩ Last talk") : owner ? pick(lang, "↺ 새로 시작", "↺ New talk") : pick(lang, "↺ 처음부터", "↺ Start over"), on: !thinking && (owner ? undo || said > 0 : i > 0), act: () => void again() },
    }),
  };
}
/** What stands in the diagram's place while there is nothing to draw. */
export const waiting = ({ thinking }: Player, lang: Lang) => (thinking ? pick(lang, "💭 생각하는 중이에요…", "💭 Thinking…") : pick(lang, "새 대화예요. 에이전트를 누르면 이야기가 시작돼요.", "A new talk. Click an agent to start it."));
