"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import type { ChatModelChoice, ChatModelId } from "@/lib/ai-provider";
import { answeredLabel, withBold } from "../../JayChatClient";
import type { Npc } from "./npcs";

// 누군가에게 다가가면 뜨는 물음판 (jay, 2026-12-26 손그림: npc 의 머리 오른쪽에 "ask" 와 네 칸). 앨리스가 하나를 고르면 그 자리에서 답한다.
// 답은 Jay Chat 과 같은 곳(/api/jay-chat)에서 온다: 있으면 jayi, 아니면 Claude. 브라우저는 물음과 누구인지(npc)만 보낸다.
// 한 번에 한 명만 답한다. 다른 물음을 고르면 먼저 것은 그만둔다. 끝까지 들은 답은 이 방문 동안 간직해서, 다시 물으면 모델을 또 부르지 않는다.
// Jay 에게는 직접 써서 물을 수도 있고, 앞에 나눈 말을 이어서 물을 수 있다. 여기가 Jay Chat 이다.

/** Where somebody Alice can talk to stands now, how high their head is, and how far their body reaches to the side (m). */
export type Person = { x: number; z: number; h: number; w: number };
export type Folk = Record<string, Person | undefined>;
/** Called once a frame after the camera has moved, with where the one Alice talks to stands, and where she does. */
export type AskFollow = (camera: THREE.PerspectiveCamera, size: { width: number; height: number }, at: Person, alice: { x: number; z: number }) => void;

export type Turn = { q: string; a: string; state: "wait" | "say" | "done" | "fail"; by?: string; why?: string; claude?: boolean };
const NONE: Turn[] = [];

const answered = (t: Turn) => t.state === "done";
/** Why there is no answer. The server's own words are Korean only, so in English a few plain ones stand in. */
const whyOf = (status: number, said: string, lang: Lang) => (lang === "ko" && said ? said : status === 429 ? "That's a lot of questions at once. Please try again in a moment." : status === 403 ? "Please reload the page and try again." : "No answer came. Please try again.");

export type Asker = { turns: Turn[]; now: Turn | null; busy: boolean; ask: (q: string, using?: ChatModelId) => void; back: () => void };
/** What has been asked and answered on this visit, for everybody in town. `key` is the one Alice is talking to now. */
export function useAsk(key: string, lang: Lang, models: ChatModelChoice[]): Asker {
  const [all, setAll] = useState<Record<string, Turn[]>>({}), [open, setOpen] = useState<Record<string, string>>({}); // open: 지금 펼친 물음
  const live = useRef<{ key: string; q: string; stop: AbortController } | null>(null), mine = useRef(all); mine.current = all;
  useEffect(() => () => live.current?.stop.abort(), []);
  const put = useCallback((k: string, q: string, f: (t: Turn) => Turn | null) => setAll((s) => ({ ...s, [k]: (s[k] ?? NONE).flatMap((t) => { if (t.q !== q) return [t]; const n = f(t); return n ? [n] : []; }) })), []);
  const ask = useCallback(async (q: string, using: ChatModelId = models[0]?.id ?? "claude") => {
    if (!key) return;
    setOpen((s) => ({ ...s, [key]: q }));
    const before = mine.current[key] ?? NONE, same = before.find((t) => t.q === q);
    if (same && (answered(same) || (live.current?.key === key && live.current.q === q))) return; // 들은 답이거나, 지금 답하는 중
    if (live.current) { const l = live.current; l.stop.abort(); put(l.key, l.q, () => null); }
    const stop = new AbortController(), me = { key, q, stop }; live.current = me;
    const said = key === "jay" ? before.filter((t) => answered(t) && t.q !== q).slice(-3).flatMap((t) => [{ role: "user", content: t.q }, { role: "assistant", content: t.a }]) : [];
    setAll((s) => ({ ...s, [key]: [...(s[key] ?? NONE).filter((t) => t.q !== q), { q, a: "", state: "wait" }] }));
    let a = "", status = 0;
    try {
      const res = await fetch("/api/jay-chat", { method: "POST", headers: { "Content-Type": "application/json" }, signal: stop.signal,
        body: JSON.stringify({ npc: key, messages: [...said, { role: "user", content: q }], ...(models.length > 1 ? { model: using } : {}) }) });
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
  }, [key, lang, models, put]);
  const back = useCallback(() => setOpen((s) => ({ ...s, [key]: "" })), [key]);
  const turns = all[key] ?? NONE, now = turns.find((t) => t.q === open[key]) ?? null;
  return { turns, now, busy: now?.state === "wait" || now?.state === "say", ask, back };
}

/** The four to show: for Jay the ones he hasn't answered yet come first, for the others always the same four. */
export const fourOf = (npc: Npc, turns: Turn[], lang: Lang) => {
  const all = npc.asks.map((q) => pick(lang, q.ko, q.en)), heard = (q: string) => turns.some((t) => t.q === q && answered(t));
  return all.length <= 4 ? all : [...all.filter((q) => !heard(q)), ...all.filter(heard)].slice(0, 4);
};

const spare = new THREE.Vector3(), TAIL = 14, EDGE = 14; // 몸에서 판까지, 판에서 화면 끝까지 (px)

/** The board itself. On a wide screen it stands to the right of their head and follows it; on a phone it lies across the top (globals.css). */
/** `extra` is drawn under the four questions, e.g. the rabbit's "ride on my shoulder" button (genie.tsx). */
export function AskBoard({ npc, asker, models, follow, phone, lang, onClose, extra }: {
  npc: Npc; asker: Asker; models: ChatModelChoice[]; follow: MutableRefObject<AskFollow | null>; phone: boolean; lang: Lang; onClose: () => void; extra?: ReactNode;
}) {
  const { turns, now, ask, back } = asker, box = useRef<HTMLDivElement>(null), said = useRef<HTMLDivElement>(null), name = pick(lang, npc.name.ko, npc.name.en);
  const [own, setOwn] = useState("");
  const four = fourOf(npc, turns, lang), free = npc.key === "jay";
  useLayoutEffect(() => {
    const e = box.current!;
    if (phone) { e.style.transform = ""; e.style.visibility = ""; follow.current = null; return; }
    // 판의 자리: 머리 오른쪽(자리가 없으면 왼쪽), 머리가 판의 위쪽 삼분의 일쯤에 오게. 화면 아래의 말 상자가 있으면 그 위까지만
    follow.current = (camera, { width: W, height: H }, at, alice) => {
      camera.updateMatrixWorld();
      const acrossOf = (p: { x: number; z: number }) => { spare.set(p.x, at.h, p.z).project(camera); return ((spare.x + 1) / 2) * W; };
      const me = acrossOf(alice), head = acrossOf(at), hy = ((1 - spare.y) / 2) * H, hx = me > head && me - head < 300 ? me : head, // 앨리스가 오른쪽에 섰으면 둘 다의 오른쪽에 놓는다
         w = e.offsetWidth, h = e.offsetHeight;
      const low = e.parentElement!.querySelector<HTMLElement>(".jt-bottom > *"), floor = low ? low.getBoundingClientRect().top - e.parentElement!.getBoundingClientRect().top : H;
      const gap = TAIL + (at.w * H) / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.hypot(camera.position.x - at.x, camera.position.y - at.h, camera.position.z - at.z);
      const right = hx + gap + w <= W - EDGE || hx - gap - w < EDGE, x = Math.max(EDGE, Math.min(W - w - EDGE, right ? hx + gap : hx - gap - w)), y = Math.max(EDGE, Math.min(floor - h - EDGE, hy - h * 0.34));
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.visibility = "visible";
      const tail = hy + 14 - y; e.style.setProperty("--tail", `${Math.max(26, Math.min(h - 26, tail)).toFixed(1)}px`);
      e.dataset.tail = hx !== head || tail < 0 || tail > h ? "" : x > hx + 20 ? "l" : x + w < hx - 20 ? "r" : "";
    };
    return () => { follow.current = null; };
  }, [follow, phone]);
  // 답이 상자보다 길어지면 끝을 따라간다. 위로 올려 읽는 중이면 그대로 둔다
  const stick = useRef(true);
  useEffect(() => { stick.current = true; }, [now?.q]);
  useEffect(() => { const e = said.current; if (e && stick.current && now?.state === "say") e.scrollTop = e.scrollHeight; }, [now?.a, now?.state]);
  const send = (e: FormEvent) => { e.preventDefault(); const q = own.trim(); if (!q) return; setOwn(""); ask(q); };
  const other = models.find((m) => m.id === "claude")?.label ?? "Claude", claude = other.startsWith("Claude") ? "Claude" : other; // 로컬에서는 다른 모델이 그 자리에 있을 수 있다
  const runs = models[0]?.id === "jayi" ? "jayi" : models[0]?.id === "claude" ? claude : ""; // 비어 있으면 자동: 답이 온 뒤에야 누구였는지 안다
  return (
    <div ref={box} className="jt-ask" data-npc={npc.key} data-state={now?.state ?? "ask"} style={{ borderColor: npc.color, visibility: phone ? undefined : "hidden" }} role="group" aria-label={pick(lang, `${name}에게 물어보기`, `Ask ${name}`)}>
      <div className="jt-ask-h">
        <b>{npc.icon} {name}</b>{!now && <span>{pick(lang, "무엇이 궁금해요?", "What would you like to ask?")}</span>}
        <button type="button" className="jt-ask-x" aria-label={pick(lang, "닫기", "Close")} onClick={onClose}>✕</button>
      </div>
      {now ? (<>
        <p className="jt-ask-q">{now.q}</p>
        <div ref={said} className="jt-ask-a" data-scroll aria-live="polite" aria-busy={asker.busy} onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 30; }}>
          {now.state === "wait" ? <span className="jt-ask-dots">{pick(lang, "생각하는 중", "Thinking")}<i /><i /><i /></span> : now.state === "fail" ? now.why : withBold(now.a)}
        </div>
        <div className="jt-ask-f">
          <button type="button" className="jt-ask-back" onClick={back}>◀ {pick(lang, "다른 질문", "Ask something else")}</button>
          {now.state === "fail" && <button type="button" className="jt-ask-back" onClick={() => ask(now.q)}>↻ {pick(lang, "다시 묻기", "Try again")}</button>}
          {now.state === "fail" && now.claude && <button type="button" className="jt-ask-back" onClick={() => ask(now.q, "claude")}>{pick(lang, `${claude}에게 묻기`, `Ask ${claude} instead`)}</button>}
          {now.by && now.state !== "fail" && <small>{pick(lang, `AI의 답 · ${now.by}`, `AI answer · ${now.by}`)}</small>}
        </div>
      </>) : (<>
        <ol className="jt-ask-four">
          {four.map((q, i) => <li key={q}><button type="button" data-heard={turns.some((t) => t.q === q && answered(t)) || undefined} onClick={() => ask(q)}><b aria-hidden>{i + 1}</b><span>{q}</span></button></li>)}
        </ol>
        {extra}
        {!free && <small className="jt-ask-n">{pick(lang, `${runs || "AI"}가 답해요. 틀릴 수 있어요.`, `${runs || "An AI"} answers, and it can be wrong.`)}</small>}
      </>)}
      {free && <form className="jt-ask-free" onSubmit={send}>
        <input type="text" value={own} maxLength={500} placeholder={pick(lang, "직접 써서 물어보기", "Or type your own question")} aria-label={pick(lang, "직접 써서 물어보기", "Type your own question")} onChange={(e) => setOwn(e.target.value)} />
        <button type="submit" disabled={!own.trim()}>{pick(lang, "묻기", "Ask")}</button>
      </form>}
      {free && !now && <small className="jt-ask-n">{pick(lang, `Jay 대신 AI${runs && `(${runs})`}가 답해요. 틀릴 수 있어요.`, `An AI${runs && ` (${runs})`} answers for Jay, and it can be wrong.`)}</small>}
    </div>
  );
}
