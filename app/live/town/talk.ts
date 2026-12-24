"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import { JAY_KEY, said, speakerOf, type Agent } from "@/lib/office/spec";

// 에이전트 오피스 건물 안의 대화. 주제 목록과 한 주제의 말을 읽어 와 방문자가 한 마디씩 넘겨 본다 (jay, 2026-12-24: "this space show the topic
// list", "add this play prev/next button … so that a user could follow the conversation"). 저절로 넘어가지 않는다: 한 마디가 길어서, 읽는 중에 넘어가면
// 따라갈 수 없다. /office 의 재생도 그렇다. GET /api/office 는 읽기만 하고 모델을 부르지 않는다.
// 모델을 부르는 것은 오너의 화면에서 둘뿐이고, 막는 것은 API 다:
//   - 맨 끝에서 다음을 누르면 다음 차례의 에이전트가 새로 말한다 (jay, 같은 날: "대화가 더 이상 없을때, 넥스트버튼은 새로운 대화 추가").
//   - 대화의 언어를 바꿨는데(jay: "한영 전환 가능하게 해줘") 한 언어로만 적힌 말이나 제목이 나오면 번역을 한 번 청한다. 저장되어 그 뒤로는 누구나 본다.
// 읽지 못하거나 그 주제에서 아직 아무도 말하지 않았으면 예시 대화를 쓰고, 화면에 예시라고 적는다.

export type Topic = { id: number; no: number; title: string; titleKo?: string | null; titleEn?: string | null; status: "running" | "stopped"; turns: number };
type Turn = { seq: number; agent: string; text: string; ko: string | null; en?: string | null };
type Raw = { topics?: Topic[]; topic: { id: number; no: number; title: string; agents: Agent[] } | null; turns: Turn[]; result?: { reason: string } | null };
/** What was said, without markdown but with its paragraphs. `other`: there is no version in the picked language, so this is the original. */
export type Line = { key: string; who: string; text: string; other: boolean };
/** `quiet`: Agent Office answered, but nobody has spoken on this topic yet. `next` is whose turn comes after the last line. */
export type Talk = { live: boolean; quiet?: boolean; id?: number; no?: number; title: string; lines: Line[]; topics: Topic[]; next?: { key: string; ko: string; en: string } };

const SAMPLE: { ko: string; en: string; lines: { key: string; ko: string; en: string }[] } = {
  ko: "결제 에이전트는 어디서 멈춰야 할까?", en: "Where should a payment agent stop?",
  lines: [
    { key: "coordinator", ko: "먼저 하나만 정하죠. 한도는 주인이 정하나요, 에이전트가 정하나요?", en: "One thing first: who sets the limit, the owner or the agent?" },
    { key: "optimist", ko: "체인에 상한을 걸어 두면, 매번 묻지 않고 사게 해도 됩니다.", en: "With a cap on the chain, we can let it buy without asking each time." },
    { key: "pessimist", ko: "상한이 있어도 엉뚱한 것을 열 번 사는 일은 막지 못해요.", en: "A cap doesn't stop it from buying the wrong thing ten times." },
    { key: "realist", ko: "그러면 횟수도 묶고, 산 것마다 기록을 남기죠.", en: "Then cap the number of buys too, and keep a record of each one." },
  ],
};
const NAMES: Record<string, { ko: string; en: string }> = {
  coordinator: { ko: "조율자", en: "Coordinator" }, optimist: { ko: "낙관론자", en: "Optimist" },
  pessimist: { ko: "비관론자", en: "Pessimist" }, realist: { ko: "현실론자", en: "Realist" }, jay: { ko: "Jay", en: "Jay" },
};

/** Markdown marks off, paragraphs kept. An underscore inside a name such as done_when stays. */
const plain = (s: string) => s.replace(/```[\s\S]*?```/g, " ").replace(/[*`#>]+/g, "").replace(/(^|\s)_+|_+(?=\s|$|[.,!?])/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
const titled = (t: Topic, lang: Lang) => said({ text: t.title, ko: t.titleKo, en: t.titleEn }, lang);

const post = async <T,>(body: object): Promise<T> => {
  const r = await fetch("/api/office", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

/** `site` is the language of the page. The talk starts in it, and can then be read in the other one. */
export function useTalk(site: Lang, owner: boolean) {
  const [raw, setRaw] = useState<Raw | "none" | null>(null);
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false); // 고른 주제를 읽지 못했다. 보던 대화는 그대로 둔다
  const [lang, setLang] = useState(site);
  useEffect(() => setLang(site), [site]);
  const [thinking, setThinking] = useState<number | null>(null); // 새 말을 만드는 중인 주제
  const [why, setWhy] = useState(""); // 새 말을 만들지 못한 까닭 (API 의 reason)
  const [turning, setTurning] = useState(0); // 번역을 기다리는 수
  const asked = useRef(0); // 마지막으로 부탁한 것. 그 앞의 답이 늦게 오면 버린다

  const load = useCallback((id?: number) => {
    const mine = ++asked.current;
    setFailed(false); setWhy("");
    fetch(`/api/office${id === undefined ? "" : `?topic=${id}`}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : Promise.reject(new Error(String(r.status)))))
      .then((x) => {
        if (mine !== asked.current) return;
        if (id !== undefined && !x.topic) throw new Error("no such topic");
        setRaw(x); setNow(0);
      })
      .catch(() => { if (mine === asked.current) { if (id === undefined) setRaw("none"); else setFailed(true); } });
  }, []);
  useEffect(() => { load(); return () => { asked.current++; }; }, [load]);

  // 받은 번역은 대화와 따로 둔다: 번역을 기다리는 사이 다른 주제를 불러와도 사라지지 않는다
  const [got, setGot] = useState<Record<string, string>>({});
  const talk = useMemo<Talk | null>(() => {
    if (!raw) return null;
    const topics = raw === "none" ? [] : (raw.topics ?? []).map((t) => ({ ...t, title: plain(got[`${t.id} null ${lang}`] ?? titled(t, lang).text) }));
    if (raw === "none" || !raw.topic) return { live: false, title: SAMPLE[lang], topics, lines: SAMPLE.lines.map((l) => ({ key: l.key, who: NAMES[l.key][lang], text: l[lang], other: false })) };
    const { topic, turns } = raw, a = speakerOf(topic.agents, turns.filter((t) => t.agent !== JAY_KEY).length);
    const next = a && { key: a.key, ko: a.nameKo || a.name, en: a.name };
    if (!turns.length) return { live: false, quiet: true, id: topic.id, title: SAMPLE[lang], topics, next, lines: SAMPLE.lines.map((l) => ({ key: l.key, who: NAMES[l.key][lang], text: l[lang], other: false })) };
    const who = (key: string) => {
      const x = topic.agents.find((y) => y.key === key);
      return x ? (lang === "ko" && x.nameKo ? x.nameKo : x.name) : NAMES[key]?.[lang] ?? key;
    };
    const lines = turns.map((t) => { const s = said(t, lang), g = s.missing ? got[`${topic.id} ${t.seq} ${lang}`] : undefined; return { key: t.agent, who: who(t.agent), text: plain(g ?? s.text), other: s.missing && !g }; });
    return { live: true, id: topic.id, no: topic.no, title: topics.find((t) => t.id === topic.id)?.title ?? plain(topic.title), topics, lines, next };
  }, [raw, lang, got]);

  const last = Math.max(0, (talk?.lines.length ?? 0) - 1), at = Math.min(now, last);
  /** Go to a line, counted from 0. Past either end it stays at that end. */
  const to = useCallback((i: number) => { setNow(Math.min(Math.max(i, 0), last)); setWhy(""); }, [last]);

  /** The agent whose turn it is says something new, and the talk goes there. */
  const more = useCallback(async () => {
    if (!owner || !raw || raw === "none" || !raw.topic || thinking !== null) return;
    const mine = asked.current, id = raw.topic.id, after = raw.turns.at(-1)?.seq ?? -1;
    setThinking(id); setWhy("");
    try {
      const x = await post<Raw>({ action: "next", topicId: id, after, resume: true });
      if (mine !== asked.current) return; // 그사이 다른 주제를 골랐다. 새 말은 저장되어 있어, 돌아오면 보인다
      const add = x.turns.filter((t) => t.seq > after);
      setRaw((r) => (r && r !== "none" ? { ...x, turns: [...r.turns, ...add] } : r));
      if (add.length) setNow(raw.turns.length); else setWhy(x.result?.reason ?? "error");
    } catch { if (mine === asked.current) setWhy("error"); } finally { setThinking(null); }
  }, [owner, raw, thinking]);

  // 번역: 지금 보이는 것만 청한다. 벽에 있는 마지막 세 마디와 주제 제목. 안 되면 그대로 원문을 보인다. 다시 조르지 않는다
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!owner || !raw || raw === "none") return;
    const ask = (topicId: number, seq: number | null) => {
      const k = `${topicId} ${seq} ${lang}`;
      if (tried.current.has(k)) return;
      tried.current.add(k); setTurning((n) => n + 1);
      post<{ text: string | null }>({ action: "translate", topicId, seq, to: lang }).then(({ text }) => { if (text) setGot((g) => ({ ...g, [k]: text })); }).catch(() => {}).finally(() => setTurning((n) => n - 1));
    };
    for (const t of raw.topics ?? []) if (titled(t, lang).missing) ask(t.id, null);
    if (raw.topic) for (const t of raw.turns.slice(Math.max(0, at - 2), at + 1)) if (said(t, lang).missing) ask(raw.topic.id, t.seq);
  }, [owner, raw, lang, at]);

  return { talk, now: at, to, pick: load as (id: number) => void, failed, lang, setLang, more, thinking: thinking !== null && thinking === talk?.id, why, turning: turning > 0 };
}
export type Player = ReturnType<typeof useTalk>;
