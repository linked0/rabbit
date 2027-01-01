"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "./LangContext";
import { pick } from "@/lib/i18n";
import { answeredLabel } from "./JayChatClient";
import { AskArea, shown } from "./AskArea";
import { TURNS } from "@/lib/chat-limits";
import { chatText } from "./ChatText";
import type { ChatModelChoice, ChatModelId } from "@/lib/ai-provider";
import { LANDING, pageAt } from "@/lib/landing";

// The floating rabbit (jay, 2026-12-18): a pixel rabbit that floats over the page with a small
// pill under it. Drag the rabbit to move it anywhere; the place is kept in this browser. The
// conversation box opens only from the pencil button in the pill, and × or Escape folds it
// back (the conversation stays until "+" starts a new one). A click on the rabbit does
// nothing: the box has its own close button (jay, 2026-12-18). It is the same chat as Jay Chat on the
// home page in another window: the site owner, Jayverse and everyday questions, one prompt
// (lib/jay-chat-prompt.ts) and the same limits (jay, 2026-12-20).
// It is on every page: app/layout.tsx mounts it (jay, 2026-12-18: "this should be shown all the page").
// On a local server with the open model the box header has a Claude | jayi toggle (jay, 2026-12-18:
// "make a user select between Claude LLM and jayi"). It starts on jayi (free), and the pick is kept in
// this browser. If jayi fails it says so and offers Claude, never switching by itself. The public site
// has Claude only, so it shows a label, not a toggle (lib/ai-provider.ts openModel()).

// by: who wrote the answer, shown when there is a choice (the "auto" choice may end up with either model).
type Msg = { role: "user" | "assistant"; content: string; by?: string };

// Drawn on a 48×60 grid and shown at 1× (jay, 2026-12-18: "make the image half of the current size",
// was 2×). The PNGs are 4× the grid, so this scale is a whole number and the pixels stay square.
type Pose = "front" | "look" | "blink";
const POSES: Pose[] = ["front", "look", "blink"];
const RABBIT_W = 48;
const RABBIT_H = 60;
const MODEL_KEY = "jayi-float-model";
// How solid the window is (jay, 2026-12-20: one switch with three states, no % buttons). The knob sits left, middle or
// right, and a press moves it one step. Only the background lets the page through; the words stay solid.
const OPACITIES = [100, 90, 80];
const OPACITY_KEY = "jayi-float-opacity";

// Where the widget sits: x is its centre from the left edge, y its bottom from the bottom
// edge, both in CSS pixels. Null means the default place, bottom centre.
type Pos = { x: number; y: number };
const POS_KEY = "jayi-float-pos";
const EDGE = 8;
const DEFAULT_BOTTOM = 16;
const KEY_STEP = 24;

function Rabbit({ pose }: { pose: Pose }) {
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", width: RABBIT_W, height: RABBIT_H }}>
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={p}
          src={`/jayi/rabbit-${p}.png`}
          alt=""
          width={RABBIT_W}
          height={RABBIT_H}
          draggable={false}
          style={{ position: "absolute", inset: 0, imageRendering: "pixelated", visibility: p === pose ? "visible" : "hidden" }}
        />
      ))}
    </span>
  );
}

const round = (size: number, background: string, color: string): CSSProperties => ({
  width: size,
  height: size,
  minWidth: size,
  padding: 0,
  borderRadius: "50%",
  border: 0,
  background,
  color,
  flex: `0 0 ${size}px`,
});

export default function JayiFloat({ models }: { models: ChatModelChoice[] }) {
  const { lang } = useLang();
  // The first choice is the default: jayi wherever this server offers it (lib/ai-provider.ts chatModelChoices).
  const preferred: ChatModelId = models[0]?.id ?? "claude";
  const labelOf = (id: ChatModelId) => models.find((m) => m.id === id)?.label ?? id;
  const [model, setModel] = useState<ChatModelId>(preferred);
  const [opacity, setOpacity] = useState(OPACITIES[0]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [blink, setBlink] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [dragging, setDragging] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const penRef = useRef<HTMLButtonElement>(null);
  const backToPen = useRef(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);

  // Keep the whole widget on screen.
  function clamp(p: Pos): Pos {
    const box = rootRef.current?.getBoundingClientRect();
    const half = (box?.width ?? 320) / 2;
    const height = box?.height ?? RABBIT_H + 60;
    const maxX = Math.max(half + EDGE, window.innerWidth - half - EDGE);
    const maxY = Math.max(EDGE, window.innerHeight - height - EDGE);
    return { x: Math.min(Math.max(p.x, half + EDGE), maxX), y: Math.min(Math.max(p.y, EDGE), maxY) };
  }

  function save(p: Pos) {
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(p));
    } catch {
      // private mode or storage full: the place just isn't remembered
    }
  }

  // The model picked last time, if this server still offers it.
  function choose(id: ChatModelId) {
    setModel(id);
    setOpenFailed(false);
    try {
      localStorage.setItem(MODEL_KEY, id);
    } catch {
      // not remembered, still used for now
    }
  }

  const nextOpacity = OPACITIES[(OPACITIES.indexOf(opacity) + 1) % OPACITIES.length];
  function switchOpacity() {
    setOpacity(nextOpacity);
    try {
      localStorage.setItem(OPACITY_KEY, String(nextOpacity));
    } catch {
      // not remembered, still used for now
    }
  }

  // Put it back where it was last left, and keep it on screen when the window shrinks.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY) ?? "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) setPos(clamp(saved));
    } catch {
      // a broken saved value means the default place
    }
    try {
      const m = localStorage.getItem(MODEL_KEY);
      if (models.some((c) => c.id === m)) setModel(m as ChatModelId);
      const o = Number(localStorage.getItem(OPACITY_KEY));
      if (OPACITIES.includes(o)) setOpacity(o);
    } catch {
      // storage blocked: the default model and a solid window
    }
    const onResize = () => setPos((p) => (p ? clamp(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The chat needs the ticket cookie before the first question (see /api/jay-chat/ticket).
  useEffect(() => {
    fetch("/api/jay-chat/ticket", { credentials: "same-origin" }).catch(() => {});
    return () => abortRef.current?.abort();
  }, []);

  // Blinks now and then (every 4–8 s for 0.16 s), but not with reduced motion.
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      timer = setTimeout(() => {
        setBlink(true);
        timer = setTimeout(() => {
          setBlink(false);
          loop();
        }, 160);
      }, 4000 + Math.random() * 4000);
    };
    loop();
    return () => clearTimeout(timer);
  }, []);

  // Opening grows the widget from a small pill to the full box: keep it on screen, and put the
  // cursor in the question field.
  useEffect(() => {
    setPos((p) => (p ? clamp(p) : p));
    if (open) inputRef.current?.focus();
    else if (backToPen.current) {
      backToPen.current = false;
      penRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 원더랜드에서는 이 토끼가 게임 안에서 앨리스의 어깨에 타고 있고, 누르면 그 자리에서 이야기한다 (app/live/town/genie.tsx, jay 2026-12-26: "J-Town말고
  // 다른 페이지에서는 저 이모지는 계속 보이도록"). 그래서 여기서는 연필까지 통째로 감춘다 (jay, 2026-12-28: "토끼 플로팅 이미지는 사라졌는데, 쓰기 이미지는
  // 남아 있음"). 나누던 이야기와 자리는 그대로여서, 다른 페이지로 가면 이어진다.
  const inTown = pageAt(usePathname()) === LANDING; // 사이트의 첫 화면도 원더랜드다
  // Hidden it has no size, so it is put back on screen once it can be measured again.
  useEffect(() => {
    if (!inTown) setPos((p) => (p ? clamp(p) : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inTown]);

  // Follow the answer as it streams in.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const pose: Pose = openFailed ? "blink" : busy ? "look" : blink ? "blink" : "front";

  async function ask(history: Msg[], using: ChatModelId) {
    setError(null);
    setOpenFailed(false);
    setOpen(true);
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let got = "";
    try {
      const res = await fetch("/api/jay-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(-TURNS - 1).map(({ role, content }) => ({ role, content })),
          // Same as Jay Chat: `model` goes out only when the server offers a choice.
          ...(models.length > 1 ? { model: using } : {}),
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      if (models.length > 1) {
        const by = answeredLabel(res.headers, using, models, lang);
        setMessages((cur) => cur.map((m, i) => (i === cur.length - 1 ? { ...m, by } : m)));
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        got += chunk;
        setMessages((cur) => {
          const next = [...cur];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, content: last.content + chunk };
          return next;
        });
      }
      if (!got.trim()) throw new Error(pick(lang, "빈 답이 왔습니다.", "The answer was empty."));
    } catch (e) {
      if (ctrl.signal.aborted) return; // a new conversation was started: nothing to report
      setError(e instanceof Error ? e.message : String(e));
      if (using === "jayi" && models.some((m) => m.id === "claude")) setOpenFailed(true);
      setMessages(history);
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  }

  function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    void ask([...messages, { role: "user", content: text }], model);
  }

  function newChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setMessages([]);
    setError(null);
    setOpenFailed(false);
    inputRef.current?.focus();
  }

  function retryWithClaude() {
    choose("claude");
    void ask(messages, "claude");
  }

  // Dragging: the rabbit is the handle and the whole widget follows. A press that hardly
  // moves (under 4 px) is not a drag and does nothing.
  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || !rootRef.current) return;
    const box = rootRef.current.getBoundingClientRect();
    drag.current = { px: e.clientX, py: e.clientY, x: box.left + box.width / 2, y: window.innerHeight - box.bottom, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) setDragging(true);
    d.moved = true;
    setPos(clamp({ x: d.x + dx, y: d.y - dy }));
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d?.moved) {
      setPos((p) => {
        if (p) save(p);
        return p;
      });
    }
  }
  // Moving with the keyboard: arrow keys, Shift for bigger steps, Home for the default place.
  function onRabbitKey(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? KEY_STEP * 4 : KEY_STEP;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (e.key === "Home") {
      e.preventDefault();
      setPos(null);
      try {
        localStorage.removeItem(POS_KEY);
      } catch {
        // nothing to forget
      }
      return;
    }
    const m = move[e.key];
    if (!m || !rootRef.current) return;
    e.preventDefault();
    const box = rootRef.current.getBoundingClientRect();
    const next = clamp({ x: box.left + box.width / 2 + m[0], y: window.innerHeight - box.bottom + m[1] });
    setPos(next);
    save(next);
  }

  const bottom = pos?.y ?? DEFAULT_BOTTOM;
  const showLog = messages.length > 0 || Boolean(error);
  const close = () => {
    backToPen.current = true;
    setOpen(false);
  };
  const placeholder = messages.length
    ? pick(lang, "이어서 물어보기", "Ask a follow-up")
    : pick(lang, "새 대화 시작", "Start a new conversation");

  return (
    <>
      {/* Room at the end of the page, so the floating box never hides the last lines. */}
      <div aria-hidden="true" style={{ height: RABBIT_H + 56 }} />
      <div
        ref={rootRef}
        role="region"
        aria-label={pick(lang, "토끼 채팅", "Rabbit chat")}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) close();
        }}
        style={{
          position: "fixed",
          zIndex: 900,
          left: pos ? pos.x : "50%",
          bottom,
          transform: "translateX(-50%)",
          width: open ? "min(560px, calc(100vw - 24px))" : "auto",
          display: inTown ? "none" : "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          pointerEvents: "none", // only the rabbit and the box take clicks, not the gaps
        }}
      >
        <button
          type="button"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onRabbitKey}
          aria-label={pick(
            lang,
            "토끼: 끌어서 옮깁니다. 화살표 키로도 옮길 수 있고, Home 키는 제자리로 돌려놓습니다.",
            "Rabbit: drag to move it. Arrow keys move it too, and Home puts it back."
          )}
          title={pick(lang, "끌어서 옮기기", "Drag to move")}
          style={{
            pointerEvents: "auto",
            padding: 0,
            background: "transparent",
            border: 0,
            cursor: dragging ? "grabbing" : "grab",
            touchAction: "none",
            userSelect: "none",
          }}
        >
          <Rabbit pose={pose} />
        </button>

        {!open ? (
          // Closed: a small pill with one pencil button. Only this opens the conversation.
          <div
            style={{
              pointerEvents: "auto",
              display: "flex",
              padding: 6,
              background: "var(--panel)",
              border: "1px solid var(--border)",
              borderRadius: 999,
              boxShadow: "0 10px 30px rgb(0 0 0 / 0.14), 0 2px 6px rgb(0 0 0 / 0.06)",
            }}
          >
            <button
              ref={penRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-label={messages.length ? pick(lang, "대화 다시 열기", "Reopen the chat") : pick(lang, "대화 열기", "Open the chat")}
              title={pick(lang, "대화", "Chat")}
              style={round(44, "transparent", "var(--text)")}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.4 2.6a1.4 1.4 0 0 1 3 3l-9 9a2 2 0 0 1-.85.5l-2.9.85.85-2.9a2 2 0 0 1 .5-.85z" />
              </svg>
            </button>
          </div>
        ) : (
        <div
          style={{
            pointerEvents: "auto",
            width: "100%",
            background: `color-mix(in srgb, var(--panel) ${opacity}%, transparent)`,
            color: "var(--text)",
            border: `1px solid ${focused ? "var(--ring)" : "var(--border)"}`,
            borderRadius: 22,
            boxShadow: "0 10px 30px rgb(0 0 0 / 0.14), 0 2px 6px rgb(0 0 0 / 0.06)",
            overflow: "hidden",
          }}
        >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 10px 0 16px",
                  fontSize: 12,
                  color: "var(--muted)",
                }}
              >
                {models.length > 1 ? (
                  // Claude | jayi. Locked while an answer is coming in; the next question uses the pick.
                  <div role="group" aria-label={pick(lang, "모델", "Model")} style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {models.map((m) => {
                      const on = model === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={on}
                          disabled={busy}
                          onClick={() => choose(m.id)}
                          title={
                            m.id === "jayi"
                              ? pick(lang, "이 Mac 의 오픈 모델, 무료", "open model on this Mac, free")
                              : m.id === "auto"
                                ? pick(lang, "jay 의 Mac 에 있는 오픈 모델이 먼저, 바쁘거나 꺼져 있으면 Claude", "the open model on jay's Mac first, Claude when it is busy or off")
                                : undefined
                          }
                          style={{
                            padding: "3px 9px", // both names, the switch and the × fit on one line at 390 px
                            borderRadius: 999,
                            fontSize: 12,
                            lineHeight: 1.4,
                            border: `1px solid ${on ? "var(--text)" : "var(--border)"}`,
                            background: on ? "var(--text)" : "var(--panel)", // solid, so it stays readable over the page
                            color: on ? "var(--panel)" : "var(--muted)",
                            cursor: busy ? "default" : "pointer",
                          }}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span>{labelOf(model)}</span>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    type="button"
                    onClick={switchOpacity}
                    aria-label={pick(lang, `창의 불투명도 ${opacity}%, 누르면 ${nextOpacity}%`, `Window opacity ${opacity}%, press for ${nextOpacity}%`)}
                    title={pick(lang, `창의 불투명도 ${opacity}%`, `Window opacity ${opacity}%`)}
                    style={{ padding: "6px 0", border: 0, background: "transparent", cursor: "pointer", lineHeight: 0 }}
                  >
                    <span style={{ display: "block", position: "relative", width: 48, height: 20, borderRadius: 999, background: "color-mix(in srgb, var(--text) 10%, var(--panel))" }}>
                      <span
                        style={{
                          position: "absolute",
                          top: 4,
                          left: 3 + OPACITIES.indexOf(opacity) * 13.5,
                          width: 15,
                          height: 12,
                          borderRadius: 999,
                          background: "#407bd7",
                          transition: "left 0.15s",
                        }}
                      />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={pick(lang, "대화창 닫기", "Hide the chat")}
                    style={{ ...round(26, "transparent", "var(--muted)"), fontSize: 18, lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              </div>
          {showLog && (
              <div
                ref={logRef}
                aria-live="polite"
                aria-busy={busy}
                style={{
                  maxHeight: `max(96px, min(420px, calc(100vh - ${bottom + RABBIT_H + 120}px)))`,
                  overflowY: "auto",
                  padding: "6px 16px 10px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  fontSize: 14.5,
                  lineHeight: 1.55,
                }}
              >
                {messages.map((m, i) => (
                  <div
                    key={i}
                    style={
                      m.role === "user"
                        ? {
                            alignSelf: "flex-end",
                            maxWidth: "85%",
                            background: "var(--muted-surface)",
                            borderRadius: 16,
                            padding: "7px 12px",
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                          }
                        : { alignSelf: "flex-start", maxWidth: "100%", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }
                    }
                  >
                    {m.content
                      ? m.role === "assistant"
                        ? chatText(m.content)
                        : shown(m.content, lang, 1200)
                      : busy && i === messages.length - 1
                        ? <span style={{ color: "var(--muted)" }}>{pick(lang, "생각 중…", "Thinking…")}</span>
                        : ""}
                    {m.role === "assistant" && m.by && m.content && (
                      <div style={{ marginTop: 2, fontSize: 11, color: "var(--muted)" }}>{m.by}</div>
                    )}
                  </div>
                ))}
                {error && (
                  <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>
                    {error}
                    {openFailed && !busy && (
                      <div style={{ marginTop: 6 }}>
                        <button type="button" className="ghost" onClick={retryWithClaude}>
                          {pick(lang, `${labelOf("claude")}에게 다시 묻기`, `Ask ${labelOf("claude")} instead`)}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: 8,
              borderTop: showLog ? "1px solid var(--border)" : 0,
            }}
          >
            <button
              type="button"
              onClick={newChat}
              aria-label={pick(lang, "새 대화", "New conversation")}
              title={pick(lang, "새 대화", "New conversation")}
              style={round(36, "var(--muted-surface)", "var(--text)")}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <AskArea
              area={inputRef}
              value={input}
              onText={setInput}
              lang={lang}
              tall={160}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={placeholder}
              aria-label={placeholder}
              style={{ flex: 1, minWidth: 0, border: 0, boxShadow: "none", background: "transparent", padding: "6px 4px", fontSize: 15 }}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label={busy ? pick(lang, "답하는 중", "Answering") : pick(lang, "보내기", "Send")}
              style={{ ...round(36, busy || !input.trim() ? "#bfdbfe" : "#3b82f6", "#ffffff"), opacity: 1 }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </form>
        </div>
        )}
      </div>
    </>
  );
}
