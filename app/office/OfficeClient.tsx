"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import {
  DEFAULT_AGENTS, DEFAULT_AGENT_LINES, DEFAULT_EFFORT, EFFORTS, JAY, JAY_KEY, MAX_AGENTS, MIN_AGENTS, OFFICE_MODELS, SAY_MAX, SEAT_COLORS, TITLE_MAX,
  LOCAL_MODEL_ID, agentName, isDefaultSet, isLocalModel, isOfficeModel, modelLabel, parseAgentLines, said, speakerOf, type Agent, type Effort,
} from "@/lib/office/spec";
import { transcriptName, transcriptText } from "@/lib/office/transcript";
import s from "./office.module.css";

// Agent Office 의 화면 (2026-12-15, jay 의 손그림 그대로 — 명세는 lib/office/spec.ts).
//
//   - 위 왼쪽: Topic 입력 + New · Start · Stop, 그 아래 참가자("use default setting" 체크박스에 따라 목록 또는 입력칸).
//     위 오른쪽: Topics 목록. 누르면 그 주제를 다시 돌려 본다.
//   - **왼쪽 칸은 고른 주제를 보인다** (jay, 2026-12-15: "when one topic is selected from the right table, the related content
//     should be filled in the left section but if new button is clicked the contents are removed so that I can start new topic").
//     주제를 고르면 그 제목과 참가자가 읽기 전용으로 차고, Start 는 멈춘 그 주제를 다시, Stop 은 도는 그 주제를 멈춘다.
//     New 를 누르면 왼쪽이 비고(draft) 탁자에는 앉을 참가자만 미리 보인다. 목록에서 주제를 누르면 다시 그 주제로.
//   - **Jay 자리** (jay, 2026-12-15: "add a new participant as Jay(me) that I can add some information or something" — "the input
//     is added when I want to add some opinion sometimes", "Jay beside Pessimist"). 비관론자 옆자리에 늘 앉아 있고, 차례를 돌지 않는다.
//     입력칸은 그 자리에 늘 보인다(처음엔 버튼 뒤에 접어 두었다가 "There is no input for me to add" 로 바꿨다). 보낸 말은 대화의 다음
//     자리에 들어가고, ▶ 를 누르면 다음 차례부터 그 말을 받아 함께 이야기를 이어 간다.
//   - 가운데: 탁자 둘레의 에이전트. 말풍선마다 previous · current 두 줄. 위치 p 의 화자는 말풍선이 빨간 테두리(그림의 빗금은 뺐다).
//     다른 에이전트의 current 는 p 까지 그가 한 마지막 말, previous 는 그 앞의 말.
//   - 아래: |◀ ◀ ▶ ▶| 와 위치 막대. 맨 끝에서 ▶ 를 누르면(오너) 다음 차례 에이전트가 의견을 낸다.
//   - 위치는 주제마다 이 브라우저에 기억한다 — 다시 열면 보던 곳부터 이어서 "다음"을 누르면 된다 (requirement 2).
//     새 의견이 들어와도 위치를 옮기지 않는다. 막대의 끝만 늘어난다.
//   - **텍스트로 저장** (jay, 2026-12-15) — 고른 주제의 대화 전체를 .txt 하나로, 보고 있는 언어로. 이미 받아 둔 말로 브라우저에서 만들어
//     모델도 서버도 부르지 않는다. 어차피 공개된 대화라 방문자에게도 보인다. 모양은 lib/office/transcript.ts.
//   - 폴링(GET)은 20초마다, 탭이 보일 때만. 읽기만 하고 모델은 부르지 않는다.
//   - **방문자는 지난 대화 보기만** (jay, 2026-12-15: "외부 사용자는 일단 대화의 전개는 못시키고, 지난 대화만 확인할 수 있도록" — 토큰비 때문에).
//     주제 고르기와 |◀ ◀ ▶ ▶| · 막대만 남기고 New · Start · Stop, 모델 · effort, Jay 입력칸, 쓴 돈은 보이지 않는다. 막는 것은 API 의 오너 검사.

type Turn = { seq: number; agent: string; text: string; ko: string | null; en?: string | null; model?: string | null; effort?: string | null; source: "round" | "next" | "jay"; at: string };
type TopicRow = { id: number; no: number; title: string; status: "running" | "stopped"; turns: number; createdAt: string };
type TopicInfo = {
  id: number; no: number; title: string; status: "running" | "stopped"; agents: Agent[]; total: number; busy: boolean; model: string; effort: Effort;
};
type Snap = {
  topics: TopicRow[];
  topic: TopicInfo | null;
  turns: Turn[];
  model: string;
  budget: { used: number; cap: number };
  status: "ok" | "resting" | "over-cap" | "no-key" | "no-local" | "error";
  error?: string;
  result?: { added: number; reason: string; error?: string } | null;
};

const POLL_MS = 20_000;
const posKey = (id: number) => `office:pos:${id}`;

// 자리 수(에이전트 + Jay)에 따른 탁자 둘레 자리 (시계 방향, 위에서 시작). 3×3 격자의 이름 칸.
const LAYOUT: Record<number, { areas: string; seats: string[] }> = {
  2: { areas: `"t t t" ". c ." "b b b"`, seats: ["t", "b"] },
  3: { areas: `"t t t" ". c ." "bl . br"`, seats: ["t", "br", "bl"] },
  4: { areas: `"t t t" "l c r" "b b b"`, seats: ["t", "r", "b", "l"] },
  5: { areas: `"t t t" "l c r" "bl . br"`, seats: ["t", "r", "br", "bl", "l"] },
  6: { areas: `"tl . tr" "l c r" "bl . br"`, seats: ["tl", "tr", "r", "br", "bl", "l"] },
};
const WIDE = new Set(["t", "b"]); // 가로 세 칸을 차지하는 자리 — 가운데로 모으고 폭을 묶는다

// localModel = 이 서버의 로컬 모델 이름(jayi 가 부르는 모델, 예: qwen3.8:27b). 오너의 Mac 에서만 오고, Cloud Run 에서는 늘 null 이다
// (2026-12-18, jay: "Add selection for the LLM model in Agent Office"). 있으면 모델 칸에 jayi 가 하나 더 보인다.
export default function OfficeClient({ lang, isOwner, localModel }: { lang: Lang; isOwner: boolean; localModel: string | null }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const overCap = t("이 모델과 effort 로는 한 마디에 들 수 있는 돈이 하루 상한보다 커서 부를 수 없습니다. effort 를 낮추거나 더 싼 모델을 골라 주세요.", "One opinion at this model and effort could cost more than the daily cap, so it can't run. Lower the effort or pick a cheaper model.");
  const say = (x: Turn) => said(x, lang).text;

  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [topic, setTopic] = useState<TopicInfo | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pos, setPos] = useState(0);
  const [meta, setMeta] = useState<Pick<Snap, "budget" | "status" | "error" | "model"> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [netErr, setNetErr] = useState(false);
  const [busy, setBusy] = useState<"start" | "stop" | "next" | "say" | "model" | null>(null);
  const [sayText, setSayText] = useState("");
  const sayLen = sayText.trim().length; // 서버도 trim 한 길이로 잰다
  const [notice, setNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState(false); // New 를 눌러 새 주제를 적는 중 — 왼쪽 칸과 탁자가 고른 주제 대신 초안을 보인다
  const [title, setTitle] = useState("");
  const [draftModel, setDraftModel] = useState<string | null>(null); // 새 주제의 모델 — 고르기 전에는 기본 모델
  const [draftEffort, setDraftEffort] = useState<Effort>(DEFAULT_EFFORT);
  const [useDefault, setUseDefault] = useState(true);
  const [agentLines, setAgentLines] = useState(DEFAULT_AGENT_LINES);

  const selRef = useRef<number | null>(null); // 지금 보는 주제 — 늦게 온 다른 주제의 응답을 버리려고
  const turnsRef = useRef<Turn[]>([]);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  /** 스냅숏을 받는다. reset = 주제를 새로 열었을 때(의견 전체가 온다), 아니면 after 뒤의 것만 이어 붙인다. */
  const absorb = useCallback((snap: Snap, reset: boolean) => {
    setTopics(snap.topics);
    setMeta({ budget: snap.budget, status: snap.status, error: snap.error, model: snap.model });
    const tp = snap.topic;
    if (!tp) {
      if (reset && isOwner) setDraft(true); // 주제가 하나도 없으면 바로 새 주제 칸으로
      return;
    }
    if (!reset && selRef.current != null && tp.id !== selRef.current) return;
    selRef.current = tp.id;
    setTopic(tp);
    if (reset) {
      setTurns(snap.turns);
      // 이 주제를 보던 곳부터 (처음 보는 주제면 첫 의견부터 — 다음을 눌러 가며 본다).
      let p = 0;
      try {
        const saved = Number(localStorage.getItem(posKey(tp.id)));
        const i = snap.turns.findIndex((x) => x.seq === saved);
        if (i >= 0) p = i;
      } catch {}
      setPos(p);
    } else if (snap.turns.length) {
      setTurns((cur) => {
        const last = cur.at(-1)?.seq ?? -1;
        const add = snap.turns.filter((x) => x.seq > last);
        return add.length ? [...cur, ...add] : cur;
      });
    }
  }, [isOwner]);

  const pull = useCallback(async (topicId: number | null, reset: boolean) => {
    const after = reset ? null : turnsRef.current.at(-1)?.seq ?? null;
    const q = new URLSearchParams();
    if (topicId != null) q.set("topic", String(topicId));
    if (after != null) q.set("after", String(after));
    try {
      const res = await fetch(`/api/office?${q}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      absorb((await res.json()) as Snap, reset);
      setNetErr(false);
    } catch {
      setNetErr(true);
    }
  }, [absorb]);

  useEffect(() => {
    (async () => {
      await pull(null, true);
      setLoaded(true);
    })();
  }, [pull]);

  // 폴링 — 탭이 보일 때만. 새 의견은 막대 끝에 붙고 위치는 그대로.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void pull(selRef.current, false);
    }, POLL_MS);
    return () => clearInterval(id);
  }, [pull]);

  // 위치 기억.
  useEffect(() => {
    const seq = turns[pos]?.seq;
    if (topic && seq != null) {
      try {
        localStorage.setItem(posKey(topic.id), String(seq));
      } catch {}
    }
  }, [pos, turns, topic]);

  const post = useCallback(async (body: Record<string, unknown>): Promise<Snap | null> => {
    setNotice(null);
    try {
      const res = await fetch("/api/office", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await res.json().catch(() => ({}))) as Snap & { error?: string };
      if (!res.ok) {
        setNotice(j.error ?? `HTTP ${res.status}`);
        return null;
      }
      return j;
    } catch {
      setNotice(t("서버에 닿지 않았습니다.", "Could not reach the server."));
      return null;
    }
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const explain = useCallback((r: Snap["result"]) => {
    if (!r) return;
    const m: Record<string, string> = {
      budget: t("오늘 남은 돈으로는 이 모델의 의견 하나를 부를 수 없습니다. 더 싼 모델이나 낮은 effort 로 바꾸거나, 자정(KST)이 지나면 이어 갈 수 있어요.", "Today's remaining budget can't cover one opinion from this model. Pick a cheaper model or a lower effort, or continue after midnight KST."),
      "over-cap": overCap,
      refused: t("이 모델이 답을 거절했습니다. 다른 모델을 골라 ▶ 를 다시 눌러 보세요.", "This model declined to answer. Pick another model and press ▶ again."),
      "no-key": t("API 키가 설정되지 않아 의견을 만들 수 없습니다.", "The API key is not set, so no opinion can be made."),
      busy: t("다른 요청이 지금 의견을 만드는 중입니다. 잠시 뒤에 다시 눌러 주세요.", "Another request is making opinions right now. Try again in a moment."),
      "no-local": t("이 서버에서는 jayi 를 쓸 수 없습니다. Claude 모델을 골라 ▶ 를 다시 눌러 주세요.", "jayi isn't available on this server. Pick a Claude model and press ▶ again."),
      // jayi 가 실패하면 그렇다고 말하고 Claude 를 권한다 — 몰래 바꾸지 않는다 (plan-jayi-local-chat.md §6).
      error: `${t("의견을 만들지 못했습니다", "Could not make an opinion")}: ${r.error ?? ""}${
        /local model/.test(r.error ?? "") ? ` ${t("모델 칸에서 Claude 모델로 바꿔 ▶ 를 다시 눌러 볼 수 있어요.", "You can switch to a Claude model above and press ▶ again.")}` : ""}`,
      stopped: t("멈춘 대화입니다. Start 를 눌러 다시 시작하면 이어 갈 수 있어요.", "This conversation is stopped. Press Start to restart it, then continue."),
    };
    if (m[r.reason]) setNotice(m[r.reason]);
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 조작 ──
  const parsed = useMemo(() => parseAgentLines(agentLines), [agentLines]);
  // 초안이면 새 주제 만들기(제목과 참가자가 맞아야), 아니면 고른 주제가 멈춰 있을 때 다시 시작.
  const canStart = isOwner && !busy && (draft
    ? !!title.trim() && (useDefault || !("error" in parsed))
    : topic?.status === "stopped");

  async function onStart() {
    if (!canStart) return;
    setBusy("start");
    const fresh = draft;
    const snap = await post(fresh
      ? { action: "start", title: title.trim(), useDefault, agentLines, effort: draftEffort, ...(draftModel ? { model: draftModel } : {}) }
      : { action: "start", topicId: topic?.id });
    if (snap) {
      if (fresh) {
        setDraft(false);
        setTitle("");
        try {
          if (snap.topic) localStorage.removeItem(posKey(snap.topic.id));
        } catch {}
      }
      selRef.current = snap.topic?.id ?? null;
      absorb(snap, true);
      explain(snap.result);
    }
    setBusy(null);
  }

  async function onStop() {
    if (!isOwner || busy || draft || topic?.status !== "running") return;
    setBusy("stop");
    const snap = await post({ action: "stop", topicId: topic.id });
    if (snap) absorb(snap, false);
    setBusy(null);
  }

  /** New — 왼쪽 칸을 비우고 새 주제를 적는다. 고르던 주제의 데이터는 그대로 두어, 목록에서 누르면 바로 돌아간다. */
  function onNew() {
    if (!isOwner || busy) return;
    setDraft(true);
    setTitle("");
    setDraftModel(null);
    setDraftEffort(DEFAULT_EFFORT);
    setUseDefault(true);
    setAgentLines(DEFAULT_AGENT_LINES);
    setNotice(null);
  }

  // 지금 보이는 모델 · effort — 초안이면 고른 것(없으면 기본), 아니면 그 주제의 것.
  const model = (draft ? draftModel : topic?.model) ?? meta?.model ?? OFFICE_MODELS[0].id;

  const effort = draft ? draftEffort : topic?.effort ?? DEFAULT_EFFORT;

  /** 모델이나 effort 를 바꾼다. 초안이면 Start 할 때 함께 보내고, 주제면 바로 저장해 다음 ▶ 부터 쓴다. */
  async function onModel(change: { model: string } | { effort: Effort }) {
    if (!isOwner || busy) return;
    if (draft || !topic) {
      if ("model" in change) setDraftModel(change.model);
      else setDraftEffort(change.effort);
      return;
    }
    setBusy("model");
    const snap = await post({ action: "model", topicId: topic.id, ...change, after: turns.at(-1)?.seq ?? -1 });
    if (snap) absorb(snap, false);
    setBusy(null);
  }

  function openTopic(id: number) {
    setDraft(false);
    setNotice(null);
    if (id === topic?.id) return;
    selRef.current = id;
    void pull(id, true);
  }

  // 탁자와 재생은 초안이면 앉을 참가자만(의견 없음), 아니면 고른 주제.
  const draftAgents = useMemo(() => (useDefault || "error" in parsed ? DEFAULT_AGENTS : parsed.agents), [useDefault, parsed]);
  const viewTurns = useMemo(() => (draft ? [] : turns), [draft, turns]);
  const n = viewTurns.length;
  const atEnd = n === 0 || pos >= n - 1;
  const agents = draft ? draftAgents : topic?.agents ?? [];
  // 다음 차례 = 에이전트 의견 수(Jay 의 말은 빼고) — 서버의 claim() 과 같은 셈.
  const agentTurns = useMemo(() => turns.filter((x) => x.agent !== JAY_KEY).length, [turns]);
  const nextSpeaker = !draft && agents.length ? speakerOf(agents, agentTurns) : null;

  async function onNext() {
    if (draft) return;
    if (!atEnd) return setPos((p) => Math.min(n - 1, p + 1));
    if (!isOwner || busy || !topic) return;
    setBusy("next");
    const snap = await post({ action: "next", topicId: topic.id, after: turns.at(-1)?.seq ?? -1 });
    if (snap) {
      const before = turnsRef.current.length;
      absorb(snap, false);
      if (snap.turns.length) setPos(before > 0 ? before : 0); // 새로 온 첫 의견으로 (has-more 면 그 사이 라운드의 첫 의견)
      if (snap.result?.reason !== "made" && snap.result?.reason !== "has-more") explain(snap.result);
    }
    setBusy(null);
  }

  /** Jay 의 말을 대화에 넣는다 (모델을 부르지 않는다). 넣은 말로 위치를 옮긴다 — 그다음 ▶ 가 다음 차례의 답을 청한다. */
  async function onSay() {
    const text = sayText.trim();
    if (!isOwner || busy || !topic || draft || !text || text.length > SAY_MAX) return;
    setBusy("say");
    const snap = await post({ action: "say", topicId: topic.id, text, after: turns.at(-1)?.seq ?? -1 });
    if (snap) {
      if (snap.result?.reason === "made") {
        const before = turnsRef.current.length;
        absorb(snap, false);
        setPos(before + Math.max(0, snap.turns.length - 1)); // 마지막에 들어간 것이 Jay 의 말
        setSayText("");
      } else {
        absorb(snap, false);
        explain(snap.result);
      }
    }
    setBusy(null);
  }

  /** 고른 주제의 대화 전체를 .txt 로 내려받는다 — 지금 위치가 아니라 처음부터 끝까지, 화면과 같은 언어로. */
  function onSave() {
    if (!topic || draft || !turns.length) return;
    const savedAt = new Date().toISOString();
    const nameOf = new Map(topic.agents.map((a) => [a.key, agentName(a, lang)]));
    nameOf.set(JAY_KEY, JAY.name);
    const text = transcriptText({
      lang, no: topic.no, title: topic.title, running: topic.status === "running", savedAt,
      startedAt: topics.find((x) => x.id === topic.id)?.createdAt ?? null,
      people: [
        ...topic.agents.map((a) => ({ name: agentName(a, lang), desc: lang === "ko" && a.descKo ? a.descKo : a.desc })),
        { name: JAY.name, desc: lang === "ko" ? JAY.descKo : JAY.desc },
      ],
      lines: turns.map((x) => ({
        who: nameOf.get(x.agent) ?? x.agent, at: x.at, text: say(x),
        by: x.model ? `${modelLabel(x.model)}${x.effort ? ` · effort ${x.effort}` : ""}` : null,
      })),
      missing: Math.max(0, topic.total - turns.length),
    });
    // 맨 앞의 BOM — 없으면 아이폰 미리 보기와 옛 메모장이 한글을 깨뜨린다.
    const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = transcriptName(topic.no, topic.title, savedAt);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  // ← → 키로 이전 · 다음 (입력칸에 있을 때는 빼고).
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      void onNext();
    } else if (e.key === "ArrowLeft" && !draft) {
      e.preventDefault();
      setPos((p) => Math.max(0, p - 1));
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ── 자리마다 previous · current ──
  const cur = viewTurns[pos] ?? null;
  const seatLines = useMemo(() => {
    const out = new Map<string, { cur: Turn | null; prev: Turn | null }>();
    for (const a of agents) out.set(a.key, { cur: null, prev: null });
    out.set(JAY_KEY, { cur: null, prev: null });
    for (let i = 0; i <= Math.min(pos, n - 1); i++) {
      const x = viewTurns[i];
      const slot = out.get(x.agent);
      if (slot) {
        slot.prev = slot.cur;
        slot.cur = x;
      }
    }
    return out;
  }, [agents, viewTurns, pos, n]);

  // 탁자 자리 — 에이전트 순서대로, Jay 는 비관론자 바로 옆 (jay, 2026-12-15: "Jay beside Pessimist"). 비관론자가 없으면 맨 끝.
  const seats = useMemo(() => {
    const list: Array<{ jay: true } | { jay: false; a: Agent; color: string }> =
      agents.map((a, i) => ({ jay: false as const, a, color: SEAT_COLORS[i % SEAT_COLORS.length] }));
    const p = agents.findIndex((a) => a.key === "pessimist" || /pessimist/i.test(a.name));
    list.splice(p >= 0 ? p + 1 : list.length, 0, { jay: true });
    return list;
  }, [agents]);
  const layout = LAYOUT[Math.min(MAX_AGENTS + 1, Math.max(MIN_AGENTS + 1, seats.length))];
  // 지금 위치의 라운드 — Jay 의 말은 세지 않는다.
  const roundNo = useMemo(() => {
    if (!cur || cur.agent === JAY_KEY || !agents.length) return null;
    let k = 0;
    for (let i = 0; i < pos; i++) if (viewTurns[i]?.agent !== JAY_KEY) k++;
    return Math.floor(k / agents.length) + 1;
  }, [cur, pos, viewTurns, agents.length]);

  // 테두리 색 (jay, 2026-12-15: "이전턴은 연한 레드, 그 이전은 더 연한 레드, 하지만 다음 턴은 파란색으로"). 지금 = 빨강, 한 마디 전 = 연한
  // 빨강, 두 마디 전 = 더 연한 빨강, 다음 = 파랑. 맨 끝에서는 ▶ 를 누르면 말할 사람이 다음. 한 사람이 둘에 걸리면(참가자가 둘·셋이거나
  // Jay 가 끼었을 때) 지금 > 다음 > 이전 순으로 하나만.
  const nextKey = !atEnd ? viewTurns[pos + 1]?.agent : isOwner && topic?.status === "running" ? nextSpeaker?.key : undefined;
  const toneOf = (key: string): { cls: string; title?: string } =>
    cur?.agent === key ? { cls: s.on }
    : nextKey === key ? { cls: s.next, title: t("다음 차례", "Next turn") }
    : viewTurns[pos - 1]?.agent === key ? { cls: s.prev1, title: t("바로 전 차례", "Previous turn") }
    : viewTurns[pos - 2]?.agent === key ? { cls: s.prev2, title: t("두 차례 전", "Two turns ago") }
    : { cls: "" };

  const statusLine = (() => {
    if (!loaded) return { cls: s.idle, text: t("불러오는 중…", "Loading…") };
    if (netErr) return { cls: s.warn, text: t("서버에 닿지 않습니다. 다시 시도하는 중…", "Can't reach the server. Retrying…") };
    if (!isOwner) return topic
      ? { cls: s.idle, text: t("지난 대화 보기 — ▶ 로 한 마디씩 넘겨 보세요", "Past conversation — step through it with ▶") }
      : { cls: s.idle, text: t("아직 대화가 없습니다.", "No conversations yet.") };
    if (meta?.status === "no-local") return { cls: s.warn, text: t("이 주제는 jayi 로 이어 가는데, 이 서버에는 jayi 가 없습니다. Claude 모델로 바꾸면 이어 갈 수 있어요.", "This topic continues with jayi, which this server doesn't have. Switch to a Claude model to continue.") };
    if (meta?.status === "no-key") return { cls: s.warn, text: t("API 키가 설정되지 않아 새 의견은 생기지 않습니다. 지난 대화는 돌려 볼 수 있습니다.", "The API key is not set, so no new opinions are made. You can still replay.") };
    if (meta?.status === "resting") return { cls: s.warn, text: t("오늘 남은 돈으로는 이 모델의 의견 하나를 부를 수 없어 쉬는 중입니다. 더 싼 모델이나 낮은 effort 로 바꾸거나, 자정(KST)이 지나면 이어 갈 수 있어요.", "Resting: today's remaining budget can't cover one opinion from this model. Pick a cheaper model or a lower effort, or continue after midnight KST.") };
    if (meta?.status === "over-cap" && !draft) return { cls: s.warn, text: overCap };
    if (draft) return { cls: s.idle, text: t("새 주제 — 위에 주제를 적고 Start 를 누르세요. 탁자에는 앉을 참가자가 미리 보입니다.", "New topic — write it above and press Start. The table shows who will sit down.") };
    if (!topic) return { cls: s.idle, text: t("아직 주제가 없습니다.", "No topics yet.") };
    if (topic.status === "stopped") return { cls: s.idle, text: t("멈춤 — 돌려 보기만 됩니다. Start 를 누르면 다시 이어 갈 수 있어요.", "Stopped — replay only. Press Start to continue it.") };
    if (topic.busy || busy === "start" || busy === "next") return { cls: s.live, text: t("에이전트가 의견을 쓰는 중…", "An agent is writing…") };
    return { cls: s.live, text: t("진행 중 — 맨 끝에서 ▶ 를 누를 때마다 한 마디씩 이어 가요", "Running — each ▶ at the end adds one more opinion") };
  })();

  return (
    <div className={s.office}>
      <div className={s.top}>
        <section className={s.setup} aria-label={draft ? t("새 주제", "New topic") : t("고른 주제", "Selected topic")}>
          <div className={s.topicHead}>
            <label className={s.k} htmlFor="office-topic">Topic</label>
            {draft
              ? <span className={`${s.chip} ${s.chipNew}`}>{t("새 주제", "new")}</span>
              : topic && <span className={s.chip}>#{topic.no} · {topic.status === "running" ? t("진행 중", "running") : t("멈춤", "stopped")}</span>}
            {!draft && topic && (
              <button type="button" className={s.save} onClick={onSave} disabled={!turns.length}
                title={turns.length
                  ? t(`이 대화 ${turns.length}마디를 텍스트 파일(.txt)로 내려받습니다`, `Download all ${turns.length} turns of this conversation as a text file (.txt)`)
                  : t("아직 저장할 말이 없습니다", "Nothing to save yet")}>
                <span aria-hidden>↓ </span>{t("텍스트로 저장", "Save as text")}
              </button>
            )}
          </div>
          <div className={s.topicRow}>
            <input
              id="office-topic"
              className={s.input}
              value={draft ? title : topic?.title ?? ""}
              maxLength={TITLE_MAX}
              readOnly={!draft}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) void onStart();
              }}
              placeholder={isOwner ? t("에이전트들이 이야기할 주제를 적으세요", "Write a topic for the agents to discuss") : undefined}
            />
            {isOwner && <>
            {/* 세 버튼의 몫 (jay, 2026-12-15: "new is for setting new conversation and stop is for stoping conversation and start is
                for new start or restarting"). New = 새 대화를 설정(왼쪽 칸을 비움), Start = 새 대화를 시작하거나 멈춘 대화를 다시,
                Stop = 대화를 멈춤. */}
            <button type="button" className={`${s.btn} ${s.ghost}`} onClick={onNew} disabled={!isOwner || !!busy}
              title={t("새 대화를 설정합니다 — 왼쪽 칸을 비웁니다", "Set up a new conversation — clears this section")}>
              New
            </button>
            <button type="button" className={s.btn} onClick={onStart} disabled={!canStart}
              title={draft
                ? t("새 대화를 시작합니다", "Start this new conversation")
                : topic?.status === "stopped"
                  ? t("멈춘 이 대화를 다시 시작합니다", "Restart this stopped conversation")
                  : t("이미 진행 중입니다", "Already running")}>
              {busy === "start" ? t("시작하는 중…", "Starting…") : "Start"}
            </button>
            <button type="button" className={`${s.btn} ${s.ghost}`} onClick={onStop}
              disabled={!isOwner || !!busy || draft || topic?.status !== "running"}
              title={t("이 대화를 멈춥니다", "Stop this conversation")}>
              {busy === "stop" ? t("멈추는 중…", "Stopping…") : "Stop"}
            </button>
            </>}
          </div>
          {isOwner && <>
          <p className={s.legend}>
            <b>New</b> {t("새 대화 설정", "set up a new conversation")}
            <span aria-hidden> · </span><b>Start</b> {t("새로 시작 또는 다시 시작", "new start or restart")}
            <span aria-hidden> · </span><b>Stop</b> {t("대화 멈춤", "stop the conversation")}
          </p>

          {/* 모델과 effort 고르기 (jay, 2026-12-15: "모델과 Effort를 따로 선택할 수 있게 해줘") — 주제마다 저장되고, 대화 중에 바꾸면 다음 ▶ 부터.
              effort 는 화면 언어와 상관없이 영어 이름 그대로 둔다. */}
          <div className={s.modelRow}>
            <span className={s.pick}>
              <label className={s.k} htmlFor="office-model">Model</label>
              <select id="office-model" className={s.select} value={model} disabled={!isOwner || !!busy}
                onChange={(e) => void onModel({ model: e.target.value })}>
                {!isOfficeModel(model) && !(isLocalModel(model) && localModel) && <option value={model}>{modelLabel(model)}</option>}
                {OFFICE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{modelLabel(m.id)} · {t(`한 마디 $${m.usd}부터`, `from $${m.usd} each`)}</option>
                ))}
                {/* 로컬 모델 — 이 Mac 에서 돌고 돈이 들지 않는다. 공개 사이트에는 localModel 이 없어 보이지 않는다. */}
                {localModel && <option value={LOCAL_MODEL_ID}>jayi ({localModel}) · {t("이 Mac 에서, 무료", "on this Mac, free")}</option>}
              </select>
            </span>
            <span className={s.pick}>
              <label className={s.k} htmlFor="office-effort">Effort</label>
              <select id="office-effort" className={s.select} value={effort} disabled={!isOwner || !!busy || !isOfficeModel(model)}
                onChange={(e) => void onModel({ effort: e.target.value as Effort })}>
                {EFFORTS.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </span>
          </div>
          <p className={s.legend}>
            {isLocalModel(model)
              ? t("jayi 는 이 Mac 의 로컬 모델이라 돈이 들지 않고 effort 도 없어요. 한 마디에 수십 초 걸릴 수 있어요.", "jayi is the local model on this Mac: free, with no effort setting. One opinion can take tens of seconds.")
              : t("effort 가 높을수록 더 생각하고 답해서, 느려지고 돈이 더 들어요.", "Higher effort thinks longer before answering: slower, and it costs more.")}
            {!draft && topic ? ` ${t("바꾸면 다음 ▶ 부터 적용돼요.", "Changes apply from the next ▶.")}` : ""}
          </p>
          </>}

          <div className={s.partsHead}>
            <span className={s.k}>Participants (agents)</span>
            {isOwner && (
              <label className={s.check}>
                <input type="checkbox"
                  checked={draft ? useDefault : topic ? isDefaultSet(topic.agents) : true}
                  onChange={(e) => setUseDefault(e.target.checked)}
                  disabled={!draft} />
                use default setting
              </label>
            )}
          </div>
          {!draft || useDefault ? (
            <ul className={s.parts}>
              {(draft ? DEFAULT_AGENTS : topic?.agents ?? []).map((a) => (
                <li key={a.key}><b>{agentName(a, lang)}</b> : {lang === "ko" && a.descKo ? a.descKo : a.desc}</li>
              ))}
              <li className={s.jayLine}><b>{lang === "ko" ? JAY.nameKo : JAY.name}</b> : {lang === "ko" ? JAY.descKo : JAY.desc}</li>
            </ul>
          ) : (
            <>
              <textarea
                className={s.area}
                value={agentLines}
                onChange={(e) => setAgentLines(e.target.value)}
                rows={Math.min(MAX_AGENTS, Math.max(4, agentLines.split("\n").length)) + 1}
                spellCheck={false}
                aria-label={t("참가자 — 한 줄에 한 명, 이름: 설명", "Participants — one per line, name: description")}
              />
              <p className={"error" in parsed ? s.bad : s.hint}>
                {"error" in parsed
                  ? parsed.error
                  : t(`한 줄에 한 명, "이름: 설명". ${MIN_AGENTS}~${MAX_AGENTS}명. 지금 ${parsed.agents.length}명.`, `One per line, "name: description". ${MIN_AGENTS}–${MAX_AGENTS} participants; now ${parsed.agents.length}.`)}
              </p>
            </>
          )}
          <p className={s.hint}>
            {!isOwner
              ? t(
                  "목록에서 주제를 고르면 그 대화를 처음부터 넘겨 볼 수 있습니다. 새 대화를 시작하거나 이어 가는 것은 사이트 주인만 할 수 있습니다.",
                  "Pick a topic from the list to step through its conversation from the start. Only the site owner can start or continue a conversation.",
                )
              : draft
              ? t(
                  "참가자는 새 주제를 시작할 때 정해집니다. Start 를 누르면 첫 차례가 대화를 열고, 그 뒤로는 맨 끝에서 ▶ 를 누를 때마다 다음 차례가 한 마디씩 보탭니다. 이 페이지는 공개라 주제와 대화를 방문자도 볼 수 있습니다.",
                  "Participants are fixed when a new topic starts. Start lets the first speaker open the discussion; after that, each ▶ at the end adds the next speaker's opinion. This page is public: visitors can see the topics and the discussion.",
                )
              : t(
                  "목록에서 고른 주제의 제목과 참가자입니다. 새 주제는 New 를 눌러 적으세요. 이 페이지는 공개라 주제와 대화를 방문자도 볼 수 있습니다.",
                  "The title and participants of the topic picked in the list. Press New to write a new topic. This page is public: visitors can see the topics and the discussion.",
                )}
          </p>
          {notice && <p className={s.bad} role="status">{notice}</p>}
        </section>

        <aside className={s.topics} aria-label="Topics">
          <div className={s.k}>Topics</div>
          {topics.length ? (
            <ol className={s.topicList}>
              {topics.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => openTopic(x.id)}
                    className={`${s.topicBtn} ${!draft && x.id === topic?.id ? s.sel : ""} ${x.status === "running" ? s.run : ""}`}
                    aria-current={!draft && x.id === topic?.id ? "true" : undefined}>
                    <span className={s.no}>{x.no}.</span>
                    <span className={s.ttl}>{x.title}</span>
                    <span className={s.cnt}>{x.status === "running" ? <i className={s.dot} aria-label="running" /> : null}{x.turns}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className={s.hint}>{isOwner ? t("아직 없습니다. 왼쪽에 주제를 적고 Start 를 누르세요.", "None yet. Write a topic on the left and press Start.") : t("아직 없습니다.", "None yet.")}</p>
          )}
        </aside>
      </div>

      <section className={s.stage} aria-label={t("회의 탁자", "Meeting table")}>
        <div className={`${s.status} ${statusLine.cls}`}>
          <i className={s.dot} />
          <span>{statusLine.text}</span>
          {meta && (
            <span className={s.money}>
              <span title={model}>{t("모델", "Model")} <b>{modelLabel(model)}</b>{isOfficeModel(model) ? ` · effort ${effort}` : ""}</span>
              {isOwner && <>{" · "}${meta.budget.used.toFixed(3)} / ${meta.budget.cap.toFixed(2)} {t("오늘", "today")}</>}
            </span>
          )}
        </div>

        {draft || topic ? (
          <div className={s.table} style={{ gridTemplateAreas: layout.areas }}>
            {seats.map((seat, i) => {
              const area = layout.seats[i] ?? "c";
              const key = seat.jay ? JAY_KEY : seat.a.key;
              const line = seatLines.get(key);
              const speaking = cur?.agent === key;
              const tone = toneOf(key);
              const thinking = !seat.jay && busy === "next" && nextSpeaker?.key === key;
              const canSay = seat.jay && isOwner && !draft && topic?.status === "running";
              return (
                <div key={key} className={`${s.seat} ${WIDE.has(area) ? s.wide : ""}`} style={{ gridArea: area }}>
                  <div className={s.who}>
                    {seat.jay
                      ? <span className={`${s.avatar} ${s.jayAvatar}`}>J</span>
                      : <span className={s.avatar} style={{ background: seat.color }}>{seat.a.name.slice(0, 1).toUpperCase()}</span>}
                    <b>{seat.jay ? (lang === "ko" ? JAY.nameKo : JAY.name) : agentName(seat.a, lang)}</b>
                    {speaking && <span className={s.speaking}>{t("지금 차례", "speaking")}</span>}
                    {/* 이 말을 쓴 모델과 effort — 대화 중에 바꾸면 자리마다 다를 수 있다 */}
                    {line?.cur?.model && <span className={s.by} title={line.cur.model}>{modelLabel(line.cur.model).replace("Claude ", "")}{line.cur.effort ? ` · ${line.cur.effort}` : ""}</span>}
                  </div>
                  <div className={`${s.bubble} ${tone.cls}`} title={tone.title}>
                    <div className={`${s.row} ${s.prevRow}`}>
                      <span className={s.lbl}>previous</span>
                      <p>{line?.prev ? say(line.prev) : "—"}</p>
                    </div>
                    <div className={`${s.row} ${s.curRow}`}>
                      <span className={s.lbl}>current</span>
                      {thinking
                        ? <p className={s.thinking}>{t("생각하는 중", "thinking")}<span>…</span></p>
                        : <p key={line?.cur?.seq ?? "none"} className={speaking ? s.pop : undefined}>{line?.cur ? say(line.cur) : "—"}</p>}
                    </div>
                  </div>
                  {/* Jay 의 입력칸은 늘 보인다 (jay, 2026-12-15: "There is no input for me to add" — 접어 둔 "+ 의견 보태기"는 못 찾았다).
                      Jay 는 차례를 돌지 않고, 적고 싶을 때만 적는다. 쓸 수 없으면 왜인지 한 줄로. */}
                  {seat.jay && isOwner && !draft && (canSay ? (
                    <form className={s.sayBox} onSubmit={(e) => { e.preventDefault(); void onSay(); }}>
                      {/* 여러 줄 — 기사나 메모를 통째로 붙여도 줄바꿈이 남는다. maxLength 를 걸지 않는 이유: 넘친 붙여넣기를 말없이 자른다.
                          대신 글자 수를 보이고, 넘으면 보내기를 막는다. */}
                      <textarea
                        className={s.sayInput}
                        rows={3}
                        value={sayText}
                        onChange={(e) => setSayText(e.target.value)}
                        onKeyDown={(e) => {
                          // 한글 조합 중 Enter 는 보내지 않는다 (229 = Safari 의 조합 중 키)
                          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }}
                        placeholder={t("정보나 의견을 보태거나, 긴 글을 붙여 넣거나, 논의 방향을 바꿔 보세요", "Add information or an opinion, paste a long text, or steer the discussion")}
                        aria-label={t("Jay 의 말", "Jay's line")}
                        aria-describedby="office-say-count"
                        aria-invalid={sayLen > SAY_MAX || undefined}
                      />
                      <div className={s.sayFoot}>
                        <span id="office-say-count" className={sayLen > SAY_MAX ? s.over : undefined}>
                          {sayLen.toLocaleString("en-US")} / {SAY_MAX.toLocaleString("en-US")}{t("자", " characters")}
                          {sayLen > SAY_MAX
                            ? t(` · ${(sayLen - SAY_MAX).toLocaleString("en-US")}자를 줄여 주세요`, ` · ${(sayLen - SAY_MAX).toLocaleString("en-US")} too many`)
                            : t(" · Enter 보내기, Shift+Enter 줄바꿈", " · Enter to send, Shift+Enter for a new line")}
                        </span>
                        <button type="submit" className={s.btn} disabled={!!busy || !sayLen || sayLen > SAY_MAX}>
                          {busy === "say" ? t("보내는 중…", "Sending…") : t("보내기", "Send")}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className={s.hint}>
                      {t("멈춘 대화예요. Start 를 누르면 여기서 말을 보탤 수 있어요.", "This conversation is stopped. Press Start to add lines here.")}
                    </p>
                  ))}
                  {canSay && <p className={s.hint}>{t("보낸 뒤 ▶ 를 누르면 다음 차례부터 이 말을 받아 함께 이야기를 이어 가요.", "After sending, ▶: the agents pick it up and carry the discussion on from there.")}</p>}
                </div>
              );
            })}
            <div className={s.round} style={{ gridArea: "c" }}>
              <div className={s.roundIn}>
                <span className={s.roundNo}>{draft ? t("새 주제", "New topic") : `#${topic?.no}`}</span>
                <span className={s.roundTitle}>{draft ? title.trim() || "…" : topic?.title}</span>
                {cur?.agent === JAY_KEY ? (
                  <span className={s.roundMeta}>{t("Jay 의 말", "Jay's line")}</span>
                ) : roundNo ? (
                  <span className={s.roundMeta}>{t(`${roundNo}바퀴째`, `lap ${roundNo}`)}</span>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <p className={s.empty}>{loaded && isOwner ? t("주제를 시작하면 여기 탁자에 에이전트들이 앉습니다.", "Start a topic and the agents take their seats here.") : ""}</p>
        )}

        <div className={s.controls}>
          <button type="button" className={s.ctl} onClick={() => setPos(0)} disabled={!n || pos === 0} aria-label={t("처음", "First")} title={t("처음", "First")}>|◀</button>
          <button type="button" className={s.ctl} onClick={() => setPos((p) => Math.max(0, p - 1))} disabled={!n || pos === 0} aria-label={t("이전", "Previous")} title={t("이전 (←)", "Previous (←)")}>◀</button>
          <button
            type="button"
            className={`${s.ctl} ${atEnd && isOwner && topic?.status === "running" ? s.ask : ""}`}
            onClick={() => void onNext()}
            disabled={!topic || draft || !!busy || (atEnd && (!isOwner || topic.status !== "running"))}
            aria-label={t("다음", "Next")}
            title={atEnd
              ? (isOwner && topic?.status === "running" && nextSpeaker ? t(`${agentName(nextSpeaker, lang)}에게 다음 의견을 청합니다 (→)`, `Ask ${agentName(nextSpeaker, lang)} for the next opinion (→)`) : t("맨 끝입니다", "This is the end"))
              : t("다음 (→)", "Next (→)")}
          >▶</button>
          <button type="button" className={s.ctl} onClick={() => setPos(Math.max(0, n - 1))} disabled={!n || pos >= n - 1} aria-label={t("끝", "Last")} title={t("끝", "Last")}>▶|</button>
          <input
            type="range"
            className={s.bar}
            min={0}
            max={Math.max(0, n - 1)}
            value={Math.min(pos, Math.max(0, n - 1))}
            onChange={(e) => setPos(Number(e.target.value))}
            disabled={n < 2}
            aria-label={t("대화의 현재 위치", "Conversation current position")}
            style={{ ["--fill" as string]: n > 1 ? `${(pos / (n - 1)) * 100}%` : n ? "100%" : "0%" }}
          />
          <span className={s.pos}>{n ? pos + 1 : 0} / {n}</span>
        </div>
        <p className={s.hint}>
          {draft || !topic
            ? ""
            : atEnd && topic.status === "stopped"
              ? (isOwner
                  ? t(`${n ? "맨 끝입니다. " : ""}멈춘 대화라 ▶ 로 이어 가려면 먼저 Start 를 누르세요.`, `${n ? "This is the end. " : ""}The conversation is stopped; press Start to continue it with ▶.`)
                  : t(n ? "맨 끝입니다." : "아직 의견이 없습니다.", n ? "This is the end." : "No opinions yet."))
            : n === 0
              ? (isOwner && nextSpeaker
                  ? t(`아직 의견이 없습니다. ▶ 를 누르면 ${agentName(nextSpeaker, lang)}가 대화를 엽니다.`, `No opinions yet. Press ▶ and ${agentName(nextSpeaker, lang)} opens the discussion.`)
                  : t("아직 의견이 없습니다.", "No opinions yet."))
            : atEnd
              ? (isOwner && nextSpeaker
                  ? t(`맨 끝입니다. ▶ 를 누르면 ${agentName(nextSpeaker, lang)}가 다음 의견을 냅니다.`, `This is the end. Press ▶ and ${agentName(nextSpeaker, lang)} gives the next opinion.`)
                  : t("맨 끝입니다.", "This is the end."))
              : t(`${n - 1 - pos}개 더 있습니다. ▶ 나 → 키로 넘겨 보세요.`, `${n - 1 - pos} more to go. Use ▶ or the → key.`)}
        </p>
        <p className={s.label}>{t("AI 가 만든 대화입니다. 사실과 다를 수 있습니다.", "AI-generated discussion. It may be wrong.")}</p>
      </section>
    </div>
  );
}
