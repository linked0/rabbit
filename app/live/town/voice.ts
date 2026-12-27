"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pick, type Lang } from "@/lib/i18n";

// 토끼와 말로 이야기하기 (jay, 2026-12-27: "대화할 수 있는 스피커 이모지도 넣어주고. 대화도 가능하게 해줘. STT 기능으로 jayi와 대화할 수 있게").
// 듣는 것도 읽는 것도 브라우저가 한다: SpeechRecognition 이 말을 글로 바꾸고, speechSynthesis 가 답을 소리로 읽는다. 우리 서버에는 글만 간다.
// 크롬은 듣는 동안 목소리를 구글로 보내 글로 바꾼다. 카드의 작은 글씨에 그렇게 적어 둔다. 마이크는 https 나 localhost 에서만 열린다.

type Heard = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Ear = { lang: string; interimResults: boolean; continuous: boolean; start(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
const earOf = (): (new () => Ear) | undefined => { const w = window as unknown as Record<string, (new () => Ear) | undefined>; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };

/** Why it can't hear: the browser has no speech recognition, the page isn't on https, the microphone is blocked, nothing was said, or it just failed. */
export type Deaf = "none" | "http" | "blocked" | "quiet" | "failed";
export type Voice = { listening: boolean; words: string; deaf: Deaf | ""; speaking: boolean; listen: (onHeard: (text: string) => void) => void; say: (text: string) => void; after: (fn: () => void) => void; hush: () => void };

/** What can be read out of `text` so far, from `at` on: whole sentences while it is still being written, and the rest once it is `over`. */
export function sentences(text: string, at: number, over: boolean): [parts: string[], next: number] {
  const parts: string[] = [], end = /[.!?。…]+["'”’)]*(?=\s)|\n+/g;
  let m: RegExpExecArray | null; end.lastIndex = at;
  while ((m = end.exec(text))) { parts.push(text.slice(at, end.lastIndex)); at = end.lastIndex; }
  if (over && at < text.length) { parts.push(text.slice(at)); at = text.length; }
  return [parts.map((p) => p.replace(/[*_`#]+/g, "").trim()).filter((p) => /[\p{L}\p{N}]/u.test(p)), at];
}

export function useVoice(lang: Lang): Voice {
  const code = lang === "ko" ? "ko-KR" : "en-US";
  const [listening, setListening] = useState(false), [words, setWords] = useState(""), [deaf, setDeaf] = useState<Deaf | "">(""), [speaking, setSpeaking] = useState(false);
  const ear = useRef<Ear | null>(null), queue = useRef(0), then = useRef<(() => void) | null>(null), turn = useRef(0); // turn: hush 뒤에 늦게 온 소식은 버린다

  const hush = useCallback(() => {
    turn.current++; queue.current = 0; then.current = null;
    ear.current?.abort(); ear.current = null; window.speechSynthesis?.cancel();
    setListening(false); setSpeaking(false); setWords("");
  }, []);
  useEffect(() => hush, [hush]);

  const listen = useCallback((onHeard: (text: string) => void) => {
    hush(); setDeaf("");
    const Make = earOf();
    if (!Make) { setDeaf("none"); return; }
    if (!window.isSecureContext) { setDeaf("http"); return; }
    const e = new Make(), mine = turn.current;
    let text = "", trouble: Deaf | "" = "";
    e.lang = code; e.interimResults = true; e.continuous = false;
    e.onresult = (r) => { if (mine !== turn.current) return; text = Array.from(r.results, (x) => x[0].transcript).join("").trim(); setWords(text); };
    e.onerror = (x) => { trouble = x.error === "not-allowed" || x.error === "service-not-allowed" || x.error === "audio-capture" ? "blocked" : x.error === "no-speech" ? "quiet" : "failed"; };
    e.onend = () => { if (mine !== turn.current) return; ear.current = null; setListening(false); setWords(""); if (text) onHeard(text); else setDeaf(trouble || "quiet"); };
    try { e.start(); ear.current = e; setListening(true); } catch { setDeaf("failed"); }
  }, [code, hush]);

  const over = useCallback(() => { if (queue.current > 0) return; setSpeaking(false); const fn = then.current; then.current = null; fn?.(); }, []);
  /** Reads `text` aloud, after whatever is being read now. */
  const say = useCallback((text: string) => {
    const s = window.speechSynthesis; if (!s) return;
    const u = new SpeechSynthesisUtterance(text), mine = turn.current; u.lang = code;
    const voice = s.getVoices().find((v) => v.lang.replace("_", "-") === code); if (voice) u.voice = voice;
    u.onend = u.onerror = () => { if (mine !== turn.current) return; queue.current--; over(); };
    queue.current++; setSpeaking(true); s.speak(u);
  }, [code, over]);
  /** Does `fn` once everything has been read. */
  const after = useCallback((fn: () => void) => { then.current = fn; over(); }, [over]);

  return { listening, words, deaf, speaking, listen, say, after, hush };
}

export type Talk = { on: boolean; words: string; state: "listen" | "speak" | ""; deaf: Deaf | ""; hear: () => void; stop: () => void };
/** A spoken talk: it listens, asks what it heard with `ask`, reads the answer aloud while it is still coming, and listens again, until nothing more is
 *  said or `stop`. `now` is the question open now. Closing its answer ends the talk. */
export function useTalk(lang: Lang, now: { a: string; state: "wait" | "say" | "done" | "fail" } | null, ask: (q: string) => void): Talk {
  const { listening, speaking, words, deaf, listen, say, after, hush } = useVoice(lang);
  const [aloud, setAloud] = useState(false), read = useRef(0), last = useRef(ask); last.current = ask;
  const hear = useCallback(() => listen((q) => { read.current = 0; setAloud(true); last.current(q); }), [listen]);
  const stop = useCallback(() => { setAloud(false); hush(); }, [hush]);
  // 답이 오는 대로 한 문장씩 읽고, 다 읽으면 다시 듣는다
  useEffect(() => {
    if (!aloud || now?.state === "wait") return;
    if (!now) { stop(); return; }
    if (now.state === "fail") { setAloud(false); return; }
    const [parts, at] = sentences(now.a, read.current, now.state === "done"); read.current = at; parts.forEach(say);
    if (now.state === "done") { setAloud(false); if ("speechSynthesis" in window) after(hear); }
  }, [aloud, now, say, after, hear, stop]);
  return { on: listening || speaking || aloud, words, state: listening ? "listen" : speaking ? "speak" : "", deaf, hear, stop };
}

const DEAF: Record<Deaf, [string, string]> = {
  none: ["이 브라우저는 말을 알아듣지 못해요. 글로 써 주세요.", "This browser can't hear you. Please type instead."],
  http: ["마이크는 https 주소에서만 켤 수 있어요. 글로 써 주세요.", "The microphone only works on an https address. Please type instead."],
  blocked: ["마이크를 쓸 수 없어요. 주소창에서 마이크를 허용한 뒤 다시 눌러 주세요.", "I can't use the microphone. Allow it in the address bar, then press again."],
  quiet: ["아무 말도 듣지 못했어요. 다시 누르고 말해 주세요.", "I didn't hear anything. Press again and speak."],
  failed: ["말을 알아듣지 못했어요. 다시 해 보거나 글로 써 주세요.", "I couldn't make that out. Try again, or type instead."],
};
/** How the talk is going, in one line. */
export const talkLine = ({ state, deaf }: Talk, lang: Lang) => state === "listen" ? pick(lang, "🎙️ 듣고 있어요. 말해 주세요.", "🎙️ I'm listening. Go ahead.")
  : state === "speak" ? pick(lang, "🔊 답을 읽고 있어요. 다 읽으면 다시 들을게요.", "🔊 Reading the answer. Then I'll listen again.") : deaf ? pick(lang, ...DEAF[deaf]) : "";
