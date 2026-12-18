"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "./LangContext";
import { pick } from "@/lib/i18n";
import type { ChatModelChoice, ChatModelId } from "@/lib/ai-provider";

// label: 답한 모델의 이름 — 선택지가 둘일 때 답마다 적는다 (2026-12-18). 서버로는 보내지 않는다.
type Msg = { role: "user" | "assistant"; content: string; label?: string };

// 채팅 에이전트의 그림 — 토끼 (jay, 2026-12-18: "The image for the chatting agent should be
// shown also" in Jay Chat). 48×60 격자로 그린 픽셀 그림이라 1배 크기로 또렷하게 보여 준다.
// 평소엔 앞모습, 답하는 동안엔 옆을 보고, 가끔 눈을 깜빡인다. 오픈 모델이 실패하면 눈을
// 감은 채로 있다. 움직임 줄이기 설정이면 깜빡이지 않는다. 장식이라 스크린 리더에는 숨긴다.
type Pose = "front" | "look" | "blink";
const POSES: Pose[] = ["front", "look", "blink"];

function ChatRabbit({ pose }: { pose: Pose }) {
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "inline-block", width: 48, height: 60, flex: "0 0 48px" }}>
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={p}
          src={`/jayi/rabbit-${p}.png`}
          alt=""
          width={48}
          height={60}
          style={{ position: "absolute", inset: 0, imageRendering: "pixelated", visibility: p === pose ? "visible" : "hidden" }}
        />
      ))}
    </span>
  );
}

// 답변의 **굵게** 만 렌더한다 (2026-10-28). 말풍선은 평문(pre-wrap)이라 Claude 가 쓰는
// `**…**` 가 별표 그대로 보였다. 마크다운 전체가 아니라 이 한 가지만, innerHTML 없이
// React 노드로 — 방문자 입력이 섞여도 HTML 이 주입될 길이 없다. 스트리밍 중 아직
// 닫히지 않은 `**` 는 닫힐 때까지 그대로 보인다.
function withBold(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
    part.length > 4 && part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}

export default function JayChatClient({ models }: { models: ChatModelChoice[] }) {
  const { lang } = useLang();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 모델 고르기 (2026-12-18). 선택지가 둘일 때만 라디오 버튼이 보이고, 기본은 언제나 Claude.
  // 모델을 바꿔도 대화는 그대로 이어진다 — 다음 질문부터 고른 모델이 답한다.
  const choosing = models.length > 1;
  const [model, setModel] = useState<ChatModelId>("claude");
  const labelOf = (id: ChatModelId) => models.find((m) => m.id === id)?.label ?? models[0]?.label ?? "";
  // 오픈 모델이 실패했을 때만 켜진다: 무엇이 실패했는지 말하고 "Claude 로 다시 묻기"를 보여 준다.
  // 조용히 Claude 로 바꾸지 않는다.
  const [openFailed, setOpenFailed] = useState(false);
  const [blink, setBlink] = useState(false);
  const [asked, setAsked] = useState<string[]>([]); // prompts already used, hidden from the list
  const logRef = useRef<HTMLDivElement>(null);
  // 자동 스크롤 (jay, 2026-10-28: "예시 질문 버튼을 누르면 채팅창이 자동으로 내려가야").
  // 예전엔 스트림 청크마다 scrollTo 했는데 setMessages 가 그려지기 *전에* 높이를 재서 늘
  // 한 청크 모자랐고, 질문을 보낸 순간에는 아예 스크롤하지 않았다. 이제 그린 *뒤에*
  // (useEffect) 스크롤한다.
  // - 새 질문이 들어오면: 무조건 맨 아래로 + 채팅창이 화면 밖이면 페이지도 살짝 끌어온다.
  // - 답이 스트리밍되는 동안: 사용자가 바닥 근처(80px)에 있을 때만 따라간다 — 위로 올려
  //   읽는 중인 사람을 끌어내리지 않는다.
  const stickRef = useRef(true);
  const turnCountRef = useRef(0);

  // 예시 질문 버튼은 입력창을 채우는 대신 곧바로 전송한다 (2026-08-01, jay) —
  // 그래서 전송할 문장을 인자로 받는다. 폼 제출은 입력창 값을 넘긴다.
  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    setAsked((prev) => (prev.includes(text) ? prev : [...prev, text]));
    setInput("");
    await ask([...messages, { role: "user" as const, content: text }], model);
  }

  /// history 는 마지막이 방금 한 질문이다. 실패하면 질문은 남기고 빈 답만 걷어 낸다.
  async function ask(history: Msg[], using: ChatModelId) {
    if (busy) return;
    setError(null);
    setOpenFailed(false);
    const label = labelOf(using);
    setMessages([...history, { role: "assistant", content: "", label }]);
    setBusy(true);

    let got = "";
    try {
      const res = await fetch("/api/jay-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 역할과 내용만 보낸다. 선택지가 하나면 model 도 보내지 않는다 — 예전과 똑같은 요청.
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
          ...(choosing ? { model: using } : {}),
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `HTTP ${res.status}`);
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
      if (using === "jayi" && !got.trim()) throw new Error(pick(lang, "오픈 모델이 빈 답을 보냈습니다.", "The open model sent an empty answer."));
    } catch (e) {
      setError(String(e));
      if (using === "jayi") setOpenFailed(true);
      setMessages(history);
    } finally {
      setBusy(false);
    }
  }

  // 오픈 모델이 실패한 질문을 Claude 에게 다시 묻는다. 라디오 버튼도 Claude 로 옮긴다 —
  // 다음 질문을 누가 답하는지 화면에 보이는 그대로여야 한다.
  function retryWithClaude() {
    setModel("claude");
    void ask(messages, "claude");
  }

  // 가끔 깜빡인다 (4–8초마다 0.16초). 움직임 줄이기 설정이면 하지 않는다.
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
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
  const pose: Pose = openFailed ? "blink" : busy ? "look" : blink ? "blink" : "front";

  // 입장권을 미리 받아 둔다 (T1 §1.9 item 2). 첫 질문을 보낼 때 쿠키가 이미 있어야
  // /api/jay-chat 이 403 으로 되돌리지 않는다. 실패해도 조용히 지나간다 — 비밀값이
  // 없는 환경에서는 서버가 입장권 검사를 아예 켜지 않는다.
  useEffect(() => {
    fetch("/api/jay-chat/ticket", { credentials: "same-origin" }).catch(() => {});
  }, []);

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    if (messages.length > turnCountRef.current) {
      stickRef.current = true;
      el.scrollTop = el.scrollHeight;
      el.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else if (stickRef.current) {
      el.scrollTop = el.scrollHeight;
    }
    turnCountRef.current = messages.length;
  }, [messages]);

  // A pool rather than a fixed trio: once a question has been asked it drops out and the next
  // one from the pool takes its place, so the suggestions stay useful for the whole
  // conversation instead of going stale (2026-08-03, jay).
  // 7개 → 29개로 확장 (jay, 2026-08-12) — 한 번에 보이는 건 여전히 3개지만, 물을 때마다
  // 새 질문이 채워지므로 풀이 클수록 대화가 오래 신선하다. 질문은 코퍼스(이력서·프로젝트
  // 문서)가 답할 수 있는 범위로 고른다 — 학력(대학·전공·학번)과 블록체인 세부 경력 포함
  // (jay 요청, resume-career.md 에 이미 있는 내용).
  const PROMPT_POOL =
    lang === "ko"
      ? [
          "주요 경력을 요약해주세요",
          "예측 시장 프로젝트가 뭐죠?",
          "어떻게 연락하나요?",
          "어떤 기술을 주로 쓰나요?",
          "가장 큰 강점은 뭔가요?",
          "블록체인은 언제부터 했나요?",
          "지금은 어디서 일하나요?",
          "Verex는 어떤 프로젝트인가요?",
          "스마트 컨트랙트 경험을 알려주세요",
          "합의 알고리즘을 개발한 적이 있나요?",
          "DAO 관련 작업을 했나요?",
          "NFT 마켓플레이스 경험이 있나요?",
          "보안 관련 경험은 어떤가요?",
          "zkSync 같은 L2도 다뤄봤나요?",
          "모바일·임베디드 경력도 있나요?",
          "어떤 프로그래밍 언어를 쓰나요?",
          "팀을 리드해본 적이 있나요?",
          "요즘은 무엇을 만들고 있나요?",
          "AI 관련 작업도 하나요?",
          "사이드 프로젝트는 뭐가 있나요?",
          "가장 자랑스러운 프로젝트는 뭔가요?",
          "협업 스타일은 어떤가요?",
          "이 사이트는 어떻게 만들어졌나요?",
          "어느 대학교를 나왔나요?",
          "전공이 뭐였나요?",
          "학번이 어떻게 되나요?",
          "Bosagora 메인넷에서 무슨 일을 했나요?",
          "BC카드 블록체인 프로젝트는 뭐였나요?",
          "Nostra는 어떤 프로젝트인가요?",
        ]
      : [
          "Summarize his career.",
          "Tell me about the prediction market project.",
          "How do I contact him?",
          "What technologies does he use?",
          "What is his greatest strength?",
          "When did he start working in blockchain?",
          "Where does he work now?",
          "What is Verex?",
          "Tell me about his smart contract experience.",
          "Has he built consensus algorithms?",
          "Has he worked on DAOs?",
          "Has he built an NFT marketplace?",
          "What about security experience?",
          "Has he worked with L2s like zkSync?",
          "Does he have mobile or embedded experience?",
          "What programming languages does he use?",
          "Has he led teams?",
          "What is he building these days?",
          "Does he also work with AI?",
          "What are his side projects?",
          "Which project is he most proud of?",
          "What is his working style like?",
          "How was this site built?",
          "Which university did he attend?",
          "What was his major?",
          "What year did he enter university?",
          "What did he do on the Bosagora mainnet?",
          "What was the BC Card blockchain project?",
          "What is Nostra?",
        ];
  const VISIBLE_PROMPTS = 3;
  const examplePrompts = PROMPT_POOL.filter((p) => !asked.includes(p)).slice(0, VISIBLE_PROMPTS);

  return (
    <section className="panel">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <ChatRabbit pose={pose} />
        <p className="muted" style={{ margin: 0 }}>
          {/* 실제로 쓰는 모델만 적는다 (2026-08-01, jay와 확인). 모델 이름은 서버가 설정에서
              읽어 내려준다 — 하드코딩했던 "Qwen Flash"는 운영이 gpt-4o-mini 로 바뀐 뒤에도
              남아 있었다 (jay, 2026-10-28). lib/ai-provider.ts aiModelLabel(). */}
          {pick(
            lang,
            `이현재에 대해 물어보세요 — ${labelOf(model)} + 이력 기반 RAG. 대화는 저장되지 않습니다.`,
            `Ask anything about Hyunjae Lee — ${labelOf(model)} + RAG over his résumé. Nothing is stored.`
          )}
        </p>
      </div>
      {choosing && (
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px", display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          <legend style={{ float: "left", marginRight: 4, fontWeight: 600 }}>{pick(lang, "모델:", "Model:")}</legend>
          {models.map((m) => (
            <label key={m.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: busy ? "default" : "pointer" }}>
              <input
                type="radio"
                name="jay-chat-model"
                value={m.id}
                checked={model === m.id}
                disabled={busy}
                onChange={() => {
                  setModel(m.id);
                  setOpenFailed(false);
                }}
                style={{ width: "auto" }}
              />
              {m.id === "jayi" ? `${m.label} · ${pick(lang, "오픈 모델", "open model")}` : m.label}
            </label>
          ))}
        </fieldset>
      )}
      {examplePrompts.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {examplePrompts.map((p) => (
            <button key={p} type="button" className="ghost" disabled={busy} onClick={() => void send(p)}>
              {p}
            </button>
          ))}
        </div>
      )}
      <div
        ref={logRef}
        className="chat-log"
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div className="who">
              {m.role === "user" ? pick(lang, "나", "You") : choosing && m.label ? `Jay Chat · ${m.label}` : "Jay Chat"}
            </div>
            <div className="bubble">
              {m.content
                ? m.role === "assistant"
                  ? withBold(m.content)
                  : m.content
                : busy && i === messages.length - 1
                  ? pick(lang, "생각 중…", "Thinking…")
                  : ""}
            </div>
          </div>
        ))}
      </div>
      {error && <p className="err">{error}</p>}
      {openFailed && !busy && (
        <p style={{ marginTop: 8 }}>
          <button type="button" className="ghost" onClick={retryWithClaude}>
            {pick(lang, `${labelOf("claude")}에게 다시 묻기`, `Ask ${labelOf("claude")} instead`)}
          </button>
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        style={{ display: "flex", gap: 8, marginTop: 12 }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={pick(lang, "질문을 입력하세요", "Type your question")}
          disabled={busy}
          autoFocus
        />
        <button type="submit" disabled={busy}>
          {busy ? pick(lang, "응답 중…", "Responding…") : pick(lang, "보내기", "Send")}
        </button>
      </form>
    </section>
  );
}
