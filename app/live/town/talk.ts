"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import { ALICE, DEFAULT_AGENTS, JAY, JAY_KEY, agentName, nextBy, said, type Agent } from "@/lib/office/spec";

// 아고라의 대화 (jay, 2026-12-30). 주제 목록과 한 주제의 말을 읽어 온다. 저절로 이어지지 않는다: 누군가를 눌러야 그가 말한다 ("The way advisor converse is for them to
// say with a user's click"). 앨리스도 누르면 말한다 ("Alice would say something also"). ◀ ▶ 는 지난 말을 한 마디씩 다시 본다 ("could be replayed by prev/next button").
//   - 오너가 누르면 그 조언자의 모델이 새 말을 하나 하고, 대화는 그 말로 간다. 막는 것은 API 다.
//   - 방문자가 누르면, 그리고 이 서버에서 부를 수 없는 조언자(away)를 누르면, 그가 이 주제에서 한 다음 말을 들려준다 (nextBy).
//   - 대화의 언어를 바꿨는데 한 언어로만 적힌 말이나 제목이 나오면, 오너의 화면이 번역을 한 번 청한다. 저장되어 그 뒤로는 누구나 본다.
// 읽지 못하면 처음 세 주제의 말(lib/office/seed.ts)을 보인다. 지어낸 예시가 아니라 조언자들이 실제로 한 말이다.

export type Topic = { id: number; no: number; title: string; titleKo?: string | null; titleEn?: string | null; turns: number };
type Turn = { seq: number; agent: string; text: string; ko: string | null; en?: string | null };
type Raw = { topics: Topic[]; topic: { id: number; no: number; title: string; agents: Agent[] } | null; turns: Turn[]; away?: string[]; result?: { reason: string } | null };
/** What was said, without markdown but with its paragraphs. `other`: there is no version in the picked language, so this is the original. */
export type Line = { key: string; who: string; text: string; other: boolean };
export type Talk = { id: number; no: number; title: string; lines: Line[]; topics: Topic[]; agents: Agent[] };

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
  return { topics, topic: { ...topics[i], agents: DEFAULT_AGENTS }, turns: SEEDS[i].lines.map((l, seq) => ({ seq, agent: l.agent, text: l.text, ko: l.ko })), away: [...DEFAULT_AGENTS, ALICE].map((a) => a.key) };
}

/** `site` is the language of the page. The talk starts in it, and can then be read in the other one. */
export function useTalk(site: Lang, owner: boolean) {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [now, setNow] = useState(-1); // 지금 듣는 말. -1 은 아직 아무도 누르지 않았다는 뜻이다
  const [failed, setFailed] = useState(false); // 고른 주제를 읽지 못했다. 보던 대화는 그대로 둔다
  const [lang, setLang] = useState(site);
  useEffect(() => setLang(site), [site]);
  const [thinking, setThinking] = useState<{ id: number; who: string } | null>(null); // 새 말을 만드는 중인 주제와 사람
  const [why, setWhy] = useState(""); // 새 말을 만들지 못한 까닭 (API 의 reason)
  const [turning, setTurning] = useState(0); // 번역을 기다리는 수
  const asked = useRef(0); // 마지막으로 부탁한 것. 그 앞의 답이 늦게 오면 버린다

  const load = useCallback((id?: number) => {
    const mine = ++asked.current;
    setFailed(false); setWhy("");
    const put = (x: Raw) => { if (mine === asked.current) { setRaw(x); setNow(id === undefined ? -1 : 0); } }; // 주제를 고르면 첫 말부터 들려준다
    if (id !== undefined && id < 0) { void kept(id).then(put); return; }
    fetch(`/api/office${id === undefined ? "" : `?topic=${id}`}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : Promise.reject(new Error(String(r.status)))))
      .then((x) => { if (!x.topic) throw new Error("no such topic"); put(x); })
      .catch(() => { if (mine !== asked.current) return; if (id === undefined) void kept().then(put).catch(() => setFailed(true)); else setFailed(true); });
  }, []);
  useEffect(() => { load(); return () => { asked.current++; }; }, [load]);

  // 받은 번역은 대화와 따로 둔다: 번역을 기다리는 사이 다른 주제를 불러와도 사라지지 않는다
  const [got, setGot] = useState<Record<string, string>>({});
  const talk = useMemo<Talk | null>(() => {
    if (!raw?.topic) return null;
    const { topic, turns } = raw, topics = raw.topics.map((t) => ({ ...t, title: plain(got[`${t.id} null ${lang}`] ?? titled(t, lang).text) }));
    const who = (key: string) => (key === JAY_KEY ? JAY.name : ((a) => (a ? agentName(a, lang) : key))([...topic.agents, ALICE].find((a) => a.key === key)));
    const lines = turns.map((t) => { const s = said(t, lang), g = s.missing ? got[`${topic.id} ${t.seq} ${lang}`] : undefined; return { key: t.agent, who: who(t.agent), text: plain(g ?? s.text), other: s.missing && !g }; });
    return { id: topic.id, no: topic.no, title: topics.find((t) => t.id === topic.id)?.title ?? plain(topic.title), topics, lines, agents: topic.agents };
  }, [raw, lang, got]);

  const last = (talk?.lines.length ?? 0) - 1, at = Math.min(now, last);
  /** Go to a line, counted from 0. Past either end it stays at that end. */
  const to = useCallback((i: number) => { setNow(Math.min(Math.max(i, 0), last)); setWhy(""); }, [last]);

  /** Somebody was clicked: the owner gets something new from them, and anybody else the next thing they said on this topic. */
  const speak = useCallback(async (who: string) => {
    if (!raw?.topic || thinking) return;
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
  }, [owner, raw, thinking, at]);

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

  return { talk, now: at, to, pick: load as (id: number) => void, failed, lang, setLang, speak, thinking: thinking && thinking.id === talk?.id ? thinking.who : "", why, turning: turning > 0 };
}
export type Player = ReturnType<typeof useTalk>;
