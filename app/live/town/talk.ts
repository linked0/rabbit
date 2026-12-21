"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Lang } from "@/lib/i18n";

// 에이전트 오피스 건물 안의 대화 — 에이전트 오피스의 최근 주제를 한 마디씩 말풍선으로 되돌려 보여 준다. GET /api/office 는 읽기만 하고
// 모델을 부르지 않는다(누구나 볼 수 있는 대화다). 한 번만 읽는다. 읽지 못하거나 아직 아무도 말하지 않았으면 예시 대화를 쓰고, 화면에 예시라고 적는다.

type Raw = {
  topic: { no: number; title: string; agents: { key: string; name: string; nameKo?: string }[] } | null;
  turns: { agent: string; text: string; ko: string | null }[];
};
export type Line = { key: string; who: string; text: string };
/** `quiet`: Agent Office answered, but nobody has spoken on its latest topic yet. */
export type Talk = { live: boolean; quiet?: boolean; no?: number; title: string; lines: Line[] };

const LAST = 8; // 최근 몇 마디를 돌려 볼지
const EVERY = 5200; // 한 마디에 머무는 시간(ms)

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
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

export function useTalk(lang: Lang) {
  const [raw, setRaw] = useState<Raw | "none" | "quiet" | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let on = true;
    fetch("/api/office", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : Promise.reject(new Error(String(r.status)))))
      .then((x) => { if (on) setRaw(x.topic && x.turns?.length ? x : "quiet"); })
      .catch(() => { if (on) setRaw("none"); });
    return () => { on = false; };
  }, []);

  const talk = useMemo<Talk | null>(() => {
    if (!raw) return null;
    if (raw === "none" || raw === "quiet" || !raw.topic) {
      return { live: false, quiet: raw === "quiet", title: SAMPLE[lang], lines: SAMPLE.lines.map((l) => ({ key: l.key, who: NAMES[l.key][lang], text: l[lang] })) };
    }
    const { topic, turns } = raw;
    const who = (key: string) => {
      const a = topic.agents.find((x) => x.key === key);
      return a ? (lang === "ko" && a.nameKo ? a.nameKo : a.name) : NAMES[key]?.[lang] ?? key;
    };
    const lines = turns.slice(-LAST).map((t) => ({ key: t.agent, who: who(t.agent), text: short(plain(lang === "ko" && t.ko ? t.ko : t.text), 170) }));
    return { live: true, no: topic.no, title: plain(topic.title), lines };
  }, [raw, lang]);

  // 탭이 보일 때만 다음 마디로 넘어간다.
  const n = talk?.lines.length ?? 0;
  useEffect(() => {
    if (n < 2) return;
    const id = setInterval(() => { if (document.visibilityState === "visible") setNow((i) => i + 1); }, EVERY);
    return () => clearInterval(id);
  }, [n, now]);
  const next = useCallback(() => setNow((i) => i + 1), []);

  return { talk, now: n ? now % n : 0, next };
}
