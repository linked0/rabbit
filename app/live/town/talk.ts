"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";

// 에이전트 오피스 건물 안의 대화. GET /api/office 는 읽기만 하고 모델을 부르지 않는다(누구나 볼 수 있는 대화다). 주제 목록과 한 주제의 말을 읽어 와
// 방문자가 한 마디씩 넘겨 본다 (jay, 2026-12-24: "this space show the topic list", "add this play prev/next button … so that a user could
// follow the conversation"). 저절로 넘어가지 않는다: 한 마디가 길어서, 읽는 중에 넘어가면 따라갈 수 없다. /office 의 재생도 그렇다.
// 읽지 못하거나 그 주제에서 아직 아무도 말하지 않았으면 예시 대화를 쓰고, 화면에 예시라고 적는다.

export type Topic = { id: number; no: number; title: string; status: "running" | "stopped"; turns: number };
type Raw = {
  topics?: Topic[];
  topic: { id: number; no: number; title: string; agents: { key: string; name: string; nameKo?: string }[] } | null;
  turns: { agent: string; text: string; ko: string | null }[];
};
/** `text` is the line for the speech bubble, without line breaks or markdown. `full` is what was said, as it was written. */
export type Line = { key: string; who: string; text: string; full: string };
/** `quiet`: Agent Office answered, but nobody has spoken on this topic yet. */
export type Talk = { live: boolean; quiet?: boolean; id?: number; no?: number; title: string; lines: Line[]; topics: Topic[] };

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

const plain = (s: string) => s.replace(/```[\s\S]*?```/g, " ").replace(/[*_`#>]+/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();

export function useTalk(lang: Lang) {
  const [raw, setRaw] = useState<Raw | "none" | null>(null);
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false); // 고른 주제를 읽지 못했다. 보던 대화는 그대로 둔다
  const asked = useRef(0); // 마지막으로 부탁한 것. 그 앞의 답이 늦게 오면 버린다

  const load = useCallback((id?: number) => {
    const mine = ++asked.current;
    setFailed(false);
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

  const talk = useMemo<Talk | null>(() => {
    if (!raw) return null;
    const topics = raw === "none" ? [] : (raw.topics ?? []).map((t) => ({ ...t, title: plain(t.title) }));
    if (raw === "none" || !raw.topic || !raw.turns?.length) {
      return { live: false, quiet: raw !== "none", id: raw === "none" ? undefined : raw.topic?.id, title: SAMPLE[lang], topics, lines: SAMPLE.lines.map((l) => ({ key: l.key, who: NAMES[l.key][lang], text: l[lang], full: l[lang] })) };
    }
    const { topic, turns } = raw;
    const who = (key: string) => {
      const a = topic.agents.find((x) => x.key === key);
      return a ? (lang === "ko" && a.nameKo ? a.nameKo : a.name) : NAMES[key]?.[lang] ?? key;
    };
    const lines = turns.map((t) => { const full = (lang === "ko" && t.ko ? t.ko : t.text).trim(); return { key: t.agent, who: who(t.agent), text: plain(full), full }; });
    return { live: true, id: topic.id, no: topic.no, title: plain(topic.title), topics, lines };
  }, [raw, lang]);

  const last = Math.max(0, (talk?.lines.length ?? 0) - 1);
  /** Go to a line, counted from 0. Past either end it stays at that end. */
  const to = useCallback((i: number) => setNow(Math.min(Math.max(i, 0), last)), [last]);

  return { talk, now: Math.min(now, last), to, pick: load as (id: number) => void, failed };
}
