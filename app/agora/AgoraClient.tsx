"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Lang } from "@/lib/i18n";
import {
  ALICE, ALICE_MAX, DEFAULT_AGENTS, DEFAULT_AGENT_LINES, DEFAULT_EFFORT, EFFORTS, JAY, JAY_KEY, MAX_AGENTS, MIN_AGENTS, OFFICE_MODELS, SAY_MAX, TITLE_MAX,
  agentName, colorOf, isOfficeModel, isOwn, modelLabel, modelNow, nextBy, parseAgentLines, said, shownName, type Agent, type Effort,
} from "@/lib/office/spec";
import type { GenResult, Snapshot, TopicRow, Turn } from "@/lib/office/engine";
import { aimLabel } from "@/lib/office/steps";
import { transcriptName, transcriptText } from "@/lib/office/transcript";
import s from "./agora.module.css";

// 아고라의 화면 (2026-12-30, 명세는 lib/office/spec.ts). 원더랜드 광장의 아고라와 같은 대화를 크게 보고, 오너는 여기서 주제를 만들고 모델을 고른다.
//
//   - 왼쪽: 주제 게시판. 누르면 그 대화를 펼친다. 오너에게는 "새 주제".
//   - 오른쪽: 둥근 탁자. 자리마다 말풍선(previous · current 두 줄)이 있고, 지금 말하는 이는 빨간 테두리.
//   - **자리를 누르면 그 사람이 말한다** (jay: "The way advisor converse is for them to say with a user's click"). 오너가 누르면 새 말 하나가 맨 끝에 붙고,
//     방문자가 누르면 그 사람이 이 주제에서 한 다음 말로 간다. 부를 수 없는 에이전트(away)는 오너가 눌러도 지난 말을 들려준다.
//   - 이름은 말하는 모델의 이름이다 (jay: "이름을 그냥 모델명으로 해줘"). 맡은 역할은 없다.
//   - ◀ ▶ 와 막대는 지난 말을 넘겨 보기만 한다. 저절로 넘어가지 않는다.
//   - 오너는 대화를 비우고 새로 시작할 수 있다 (jay: "대화 리셋 버튼도 만들어줘"). 새 말이 나오기 전까지는 지난 대화로 되돌릴 수 있다.
//   - 오너는 Jay 로도 앨리스로도 한마디 적을 수 있다. 모델을 부르지 않고, 다음에 누른 사람이 읽고 받는다. 앨리스의 말은 언제나 사람이 적는다 (jay, 2026-12-31): 그 자리를 누르면 적는 칸으로 간다.
//     방문자가 앨리스로 말을 거는 곳은 원더랜드의 아고라다.
//   - 위치는 주제마다 이 브라우저에 기억한다. 폴링(GET)은 20초마다, 탭이 보일 때만, 읽기만.

type TopicInfo = NonNullable<Snapshot["topic"]>;
type Snap = Snapshot & { result?: GenResult | null };

const POLL_MS = 20_000;
const posKey = (id: number) => `office:pos:${id}`;

// 자리 수(에이전트 + Jay + 앨리스)에 따른 탁자 둘레 자리 (시계 방향, 위에서 시작). 3×3 격자의 이름 칸.
const LAYOUT: Record<number, { areas: string; seats: string[] }> = {
  4: { areas: `"t t t" "l c r" "b b b"`, seats: ["t", "r", "b", "l"] },
  5: { areas: `"t t t" "l c r" "bl . br"`, seats: ["t", "r", "br", "bl", "l"] },
  6: { areas: `"tl . tr" "l c r" "bl . br"`, seats: ["tl", "tr", "r", "br", "bl", "l"] },
};
const WIDE = new Set(["t", "b"]); // 가로 세 칸을 차지하는 자리 — 가운데로 모으고 폭을 묶는다

export default function AgoraClient({ lang, isOwner }: { lang: Lang; isOwner: boolean }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const say = (x: Turn) => said(x, lang).text;
  const titleOf = (x: Pick<TopicRow, "title" | "titleKo" | "titleEn">) => said({ text: x.title, ko: x.titleKo, en: x.titleEn }, lang).text;

  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [topic, setTopic] = useState<TopicInfo | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pos, setPos] = useState(0);
  const [meta, setMeta] = useState<Pick<Snap, "budget" | "status" | "error" | "model" | "away"> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [netErr, setNetErr] = useState(false);
  const [busy, setBusy] = useState<"start" | "say" | "model" | "reset" | { who: string } | null>(null);
  const [sayText, setSayText] = useState("");
  const [sayAs, setSayAs] = useState<"jay" | "alice">("jay"), sayBox = useRef<HTMLTextAreaElement>(null);
  const sayLen = sayText.trim().length, sayMax = sayAs === "alice" ? ALICE_MAX : SAY_MAX; // 서버도 trim 한 길이로 잰다
  const [notice, setNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState(false); // 새 주제를 적는 중
  const [title, setTitle] = useState("");
  const [useDefault, setUseDefault] = useState(true);
  const [agentLines, setAgentLines] = useState(DEFAULT_AGENT_LINES);

  const selRef = useRef<number | null>(null); // 지금 보는 주제 — 늦게 온 다른 주제의 응답을 버리려고
  const turnsRef = useRef<Turn[]>([]);
  const startRef = useRef(0); // 지금 보는 대화의 첫 seq. 다른 탭에서 새로 시작하면 바뀐다
  useEffect(() => { turnsRef.current = turns; }, [turns]);

  /** 스냅숏을 받는다. reset = 주제를 새로 열었을 때(말 전체가 온다), 아니면 after 뒤의 것만 이어 붙인다. */
  const absorb = useCallback((snap: Snap, reset: boolean) => {
    setTopics(snap.topics);
    setMeta({ budget: snap.budget, status: snap.status, error: snap.error, model: snap.model, away: snap.away });
    const tp = snap.topic;
    if (!tp || (!reset && selRef.current != null && tp.id !== selRef.current)) return;
    const anew = !reset && selRef.current === tp.id && startRef.current !== tp.start;
    selRef.current = tp.id; startRef.current = tp.start;
    setTopic(tp);
    if (anew) { void pullRef.current(tp.id, true); return; } // 받은 것은 새 대화의 일부일 수 있다. 전부 다시 읽는다
    if (reset) {
      setTurns(snap.turns);
      // 이 주제를 보던 곳부터 (처음 보는 주제면 첫 말부터).
      let p = 0;
      try {
        const saved = localStorage.getItem(posKey(tp.id));
        const i = saved === null ? -1 : snap.turns.findIndex((x) => x.seq === Number(saved));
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
  }, []);

  const pullRef = useRef<(topicId: number | null, reset: boolean) => Promise<void>>(async () => {});
  const pull = useCallback(async (topicId: number | null, reset: boolean) => {
    const after = reset ? null : turnsRef.current.at(-1)?.seq ?? null;
    const q = new URLSearchParams();
    if (topicId != null) q.set("topic", String(topicId));
    if (after != null) q.set("after", String(after));
    try {
      const res = await fetch(`/api/office?${q}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const snap = (await res.json()) as Snap;
      if (reset && topicId !== null && selRef.current !== topicId) return; // 그사이 다른 주제를 골랐다
      absorb(snap, reset);
      setNetErr(false);
    } catch {
      setNetErr(true);
    }
  }, [absorb]);
  useEffect(() => { pullRef.current = pull; }, [pull]);

  // 주소에 ?topic= 이 있으면 그 주제부터 (원더랜드의 아고라에서 보던 주제를 그대로 연다).
  useEffect(() => {
    (async () => {
      const asked = Number(new URLSearchParams(location.search).get("topic"));
      if (Number.isInteger(asked) && asked > 0) { selRef.current = asked; await pull(asked, true); } else await pull(null, true);
      setLoaded(true);
    })();
  }, [pull]);

  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") void pull(selRef.current, false); }, POLL_MS);
    return () => clearInterval(id);
  }, [pull]);

  useEffect(() => {
    const seq = turns[pos]?.seq;
    if (topic && seq != null) try { localStorage.setItem(posKey(topic.id), String(seq)); } catch {}
  }, [pos, turns, topic]);

  const post = useCallback(async (body: Record<string, unknown>): Promise<Snap | null> => {
    setNotice(null);
    try {
      const res = await fetch("/api/office", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await res.json().catch(() => ({}))) as Snap & { error?: string };
      if (!res.ok) { setNotice(j.error ?? `HTTP ${res.status}`); return null; }
      return j;
    } catch {
      setNotice(t("서버에 닿지 않았습니다.", "Could not reach the server."));
      return null;
    }
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const overCap = t("이 급과 effort 로는 한마디에 들 수 있는 돈이 하루 상한보다 커서 부를 수 없습니다. effort 를 낮추거나 더 싼 급을 골라 주세요.", "One line at this level and effort could cost more than the daily cap, so it can't run. Lower the effort or pick a cheaper level.");
  const resting = t("오늘 남은 돈으로는 이 급의 말 하나를 부를 수 없습니다. 더 싼 급이나 낮은 effort 로 바꾸거나, 자정(KST)이 지나면 이어 갈 수 있어요.", "Today's remaining budget can't cover one line at this level. Pick a cheaper level or a lower effort, or continue after midnight KST.");
  const explain = useCallback((r: Snap["result"]) => {
    if (!r) return;
    const m: Partial<Record<GenResult["reason"], string>> = {
      budget: resting, "over-cap": overCap,
      refused: t("이 모델이 답을 거절했습니다. 다른 사람을 누르거나 급을 바꿔 보세요.", "This model declined to answer. Click someone else, or pick another level."),
      away: t("이 서버에서는 그 에이전트의 모델에 닿을 수 없습니다.", "That agent's model can't be reached from this server."),
      finished: t("여기까지 다 이야기했습니다. 앨리스나 Jay의 말을 보태면 이어지고, 리셋하면 새로 시작합니다.", "All of it has been said. Add a line as Alice or Jay to go on, or reset to start anew."),
      same: t("새로 보탤 말이 없다고 합니다. 다른 사람을 눌러 보세요.", "They had nothing new to add. Click someone else."),
      busy: t("지금 다른 말을 만드는 중입니다. 잠시 뒤에 다시 눌러 주세요.", "Another line is being written right now. Try again in a moment."),
      error: `${t("말을 만들지 못했습니다", "Could not get a line")}: ${r.error ?? ""}`,
    };
    if (m[r.reason]) setNotice(m[r.reason]!);
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 조작 ──
  const parsed = useMemo(() => parseAgentLines(agentLines), [agentLines]);
  const canStart = isOwner && !busy && !!title.trim() && (useDefault || !("error" in parsed));
  const n = turns.length, cur = turns[pos] ?? null, agents = topic?.agents ?? [];
  const last = () => turns.at(-1)?.seq ?? -1;
  const away = (key: string) => !!meta?.away.includes(key);

  async function onStart() {
    if (!canStart) return;
    setBusy("start");
    const snap = await post({ action: "start", title: title.trim(), useDefault, agentLines });
    if (snap) {
      setDraft(false); setTitle(""); setUseDefault(true); setAgentLines(DEFAULT_AGENT_LINES);
      selRef.current = snap.topic?.id ?? null;
      absorb(snap, true);
    }
    setBusy(null);
  }

  /** 자리를 눌렀다: 오너면 새 말 하나, 아니면(또는 그 회사에 닿지 않으면) 그 사람의 다음 지난 말. */
  async function onSeat(who: string) {
    if (!topic || busy) return;
    if (who === ALICE.key && isOwner) { setSayAs("alice"); setNotice(null); sayBox.current?.focus(); return; }
    const listen = () => { const i = nextBy(turns, pos, who); if (i >= 0) setPos(i); return i >= 0; };
    if (who === JAY_KEY || !isOwner) {
      setNotice(listen() ? null : !turns.some((x) => x.agent === who) ? t("이 주제에서는 아직 말하지 않았어요.", "They haven't spoken on this topic yet.")
        : pos < turns.length - 1 ? t("이 에이전트의 말은 여기까지예요. ▶ 로 이어 들으세요.", "That was all from them. Go on with ▶.") : t("대화는 여기까지예요. ◀ 로 다시 볼 수 있어요.", "That was the whole talk. Step back with ◀ to read it again."));
      return;
    }
    if (away(who)) {
      const heard = listen();
      return setNotice(heard ? t("이 서버에서는 그 에이전트의 모델에 닿을 수 없어, 지난 말을 들려드려요.", "That agent's model can't be reached from this server, so this is something they said before.")
        : t("이 서버에서는 그 에이전트의 모델에 닿을 수 없습니다.", "That agent's model can't be reached from this server."));
    }
    setBusy({ who });
    const id = topic.id, snap = await post({ action: "next", topicId: id, who, after: last() });
    if (snap && selRef.current === id) {
      const before = turnsRef.current.length;
      absorb(snap, false);
      if (snap.turns.length) setPos(before); // 새로 온 첫 말로 (has-more 면 그사이 다른 탭에서 생긴 말)
      if (snap.result?.reason !== "made" && snap.result?.reason !== "has-more") explain(snap.result);
    }
    setBusy(null);
  }

  /** Jay 나 앨리스의 말을 대화에 넣는다 (모델을 부르지 않는다). 넣은 말로 위치를 옮긴다. */
  async function onSay() {
    const text = sayText.trim();
    if (!isOwner || busy || !topic || !text || text.length > sayMax) return;
    setBusy("say");
    const snap = await post({ action: "say", as: sayAs, topicId: topic.id, text, after: last() });
    if (snap) {
      const before = turnsRef.current.length;
      absorb(snap, false);
      if (snap.result?.reason === "made") { setPos(before + Math.max(0, snap.turns.length - 1)); setSayText(""); } else explain(snap.result);
    }
    setBusy(null);
  }

  /** 급이나 effort 를 바꾼다. 다음 말부터 쓴다. */
  async function onModel(change: { model: string } | { effort: Effort }) {
    if (!isOwner || busy || !topic) return;
    setBusy("model");
    const snap = await post({ action: "model", topicId: topic.id, ...change, after: last() });
    if (snap) absorb(snap, false);
    setBusy(null);
  }

  /** 대화를 비우고 새로 시작한다. 비어 있을 때 한 번 더 누르면 지난 대화로 되돌린다. */
  async function onReset() {
    if (!isOwner || busy || !topic) return;
    setBusy("reset");
    const id = topic.id, snap = await post({ action: "reset", topicId: id });
    if (snap && selRef.current === id) { absorb(snap, true); if (snap.result?.reason === "busy") explain(snap.result); }
    setBusy(null);
  }

  function openTopic(id: number) {
    setDraft(false); setNotice(null);
    if (id === topic?.id) return;
    selRef.current = id;
    void pull(id, true);
  }

  /** The name on screen. For the site's own agents it is a model: the one that wrote the line (`by`), or the one that speaks for them now. */
  const shown = (a: Agent, by?: string | null) => (a.key === ALICE.key ? agentName(a, lang) : shownName(a, lang, by ?? modelNow(a, topic?.model ?? meta?.model ?? OFFICE_MODELS[0].id, turns)));
  const nameOf = (key: string, by?: string | null) => (key === JAY_KEY ? JAY.name : key === ALICE.key ? agentName(ALICE, lang) : ((a) => (a ? shown(a, by) : key))(agents.find((a) => a.key === key)));

  /** 고른 주제의 대화 전체를 .txt 로 내려받는다 — 지금 위치가 아니라 처음부터 끝까지, 화면과 같은 언어로. */
  function onSave() {
    if (!topic || !n) return;
    const savedAt = new Date().toISOString(), heading = titleOf(topic);
    const text = transcriptText({
      lang, no: topic.no, title: heading, savedAt,
      startedAt: topics.find((x) => x.id === topic.id)?.createdAt ?? null,
      people: [
        ...[...topic.agents, ALICE].map((a) => ({ name: shown(a), desc: lang === "ko" && a.descKo ? a.descKo : a.desc })),
        { name: JAY.name, desc: lang === "ko" ? JAY.descKo : JAY.desc },
      ],
      lines: turns.map((x) => ({ who: nameOf(x.agent, x.model), at: x.at, text: say(x), by: x.model ? `${modelLabel(x.model)}${x.effort ? ` · effort ${x.effort}` : ""}` : null })),
      missing: Math.max(0, topic.total - n),
    });
    // 맨 앞의 BOM — 없으면 아이폰 미리 보기와 옛 메모장이 한글을 깨뜨린다.
    const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = transcriptName(topic.no, heading, savedAt);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  // ← → 키로 이전 · 다음 (입력칸에 있을 때는 빼고).
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.metaKey || e.ctrlKey || e.altKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      setPos((p) => Math.max(0, Math.min(turnsRef.current.length - 1, p + (e.key === "ArrowRight" ? 1 : -1))));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // ── 자리: 에이전트들, Jay, 앨리스. 자리마다 지금 위치까지 그가 한 마지막 말(current)과 그 앞의 말(previous) ──
  const seats = useMemo(() => [...agents.map((a, i) => ({ key: a.key, a: a as Agent | null, color: colorOf(a, i) })), { key: JAY_KEY, a: null, color: "" }, { key: ALICE.key, a: ALICE, color: colorOf(ALICE, 0) }], [agents]);
  const lines = useMemo(() => {
    const out = new Map<string, { cur: Turn | null; prev: Turn | null }>();
    for (const x of turns.slice(0, pos + 1)) out.set(x.agent, { cur: x, prev: out.get(x.agent)?.cur ?? null });
    return out;
  }, [turns, pos]);
  const layout = LAYOUT[Math.min(MAX_AGENTS + 2, Math.max(MIN_AGENTS + 2, seats.length))];
  const thinking = busy && typeof busy === "object" ? busy.who : null;
  const toneOf = (key: string) => (cur?.agent === key ? s.on : turns[pos - 1]?.agent === key ? s.prev1 : turns[pos - 2]?.agent === key ? s.prev2 : "");

  const model = topic?.model ?? meta?.model ?? OFFICE_MODELS[0].id, effort = topic?.effort ?? DEFAULT_EFFORT;
  const level = (id: string) => { const m = OFFICE_MODELS.find((x) => x.id === id); return m ? `${modelLabel(m.id).replace("Claude ", "")} · ${modelLabel(m.openai)}` : modelLabel(id); };

  const statusLine = ((): { cls: string; text: string } => {
    if (!loaded) return { cls: "", text: t("불러오는 중…", "Loading…") };
    if (netErr) return { cls: s.warn, text: t("서버에 닿지 않습니다. 다시 시도하는 중…", "Can't reach the server. Retrying…") };
    if (!topic) return { cls: "", text: t("아직 주제가 없습니다.", "No topics yet.") };
    if (thinking || topic.busy) return { cls: s.live, text: thinking ? t(`${nameOf(thinking)} 생각하는 중…`, `${nameOf(thinking)} is thinking…`) : t("누군가 생각하는 중…", "Someone is thinking…") };
    if (!isOwner) return { cls: "", text: t("▶ 로 넘겨 보거나, 누군가를 눌러 그 말을 들어 보세요", "Step through it with ▶, or click someone to hear them") };
    if (meta?.status === "over-cap") return { cls: s.warn, text: overCap };
    if (meta?.status === "resting") return { cls: s.warn, text: resting };
    return { cls: s.live, text: t("누군가를 누르면 한마디 합니다", "Click someone and they say something") };
  })();

  return (
    <div className={s.office}>
      <div className={s.top}>
        <aside className={s.topics} aria-label={t("주제", "Topics")}>
          <div className={s.topicHead}>
            <span className={s.k}>{t("주제", "Topics")}</span>
            {isOwner && !draft && <button type="button" className={s.save} onClick={() => { setDraft(true); setNotice(null); }} disabled={!!busy}>+ {t("새 주제", "New topic")}</button>}
          </div>
          <ol className={s.topicList}>
            {topics.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => openTopic(x.id)} className={`${s.topicBtn} ${x.id === topic?.id ? s.sel : ""}`} aria-current={x.id === topic?.id ? "true" : undefined}>
                  <span className={s.no}>{x.no}.</span>
                  <span className={s.ttl}>{titleOf(x)}</span>
                  <span className={s.cnt} title={t(`${x.turns}마디`, `${x.turns} lines`)}>{x.turns}</span>
                </button>
              </li>
            ))}
          </ol>
          {loaded && !topics.length && <p className={s.hint}>{t("아직 없습니다.", "None yet.")}</p>}
        </aside>

        {draft ? (
          <form className={s.setup} aria-label={t("새 주제", "New topic")} onSubmit={(e) => { e.preventDefault(); void onStart(); }}>
            <div className={s.topicHead}><label className={s.k} htmlFor="agora-topic">{t("새 주제", "New topic")}</label></div>
            <div className={s.topicRow}>
              <input id="agora-topic" className={s.input} value={title} maxLength={TITLE_MAX} autoFocus onChange={(e) => setTitle(e.target.value)} placeholder={t("함께 이야기할 주제를 적으세요", "What should they talk about?")} />
              <button type="submit" className={s.btn} disabled={!canStart}>{busy === "start" ? t("올리는 중…", "Adding…") : t("게시판에 올리기", "Put it on the board")}</button>
              <button type="button" className={`${s.btn} ${s.ghost}`} onClick={() => setDraft(false)}>{t("취소", "Cancel")}</button>
            </div>
            <div className={s.partsHead}>
              <span className={s.k}>{t("에이전트", "Agents")}</span>
              <label className={s.check}><input type="checkbox" checked={useDefault} onChange={(e) => setUseDefault(e.target.checked)} />{t("늘 앉는 에이전트로", "The usual agents")}</label>
            </div>
            {useDefault ? <People agents={DEFAULT_AGENTS} lang={lang} name={shown} /> : (<>
              <textarea className={s.area} value={agentLines} onChange={(e) => setAgentLines(e.target.value)} rows={MAX_AGENTS + 1} spellCheck={false} aria-label={t("에이전트 — 한 줄에 한 명, 이름: 설명", "Agents — one per line, name: description")} />
              <p className={"error" in parsed ? s.bad : s.hint}>
                {"error" in parsed ? parsed.error : t(`한 줄에 한 명, "이름: 설명". ${MIN_AGENTS}~${MAX_AGENTS}명. 이름에 Claude, GPT, Qwen 이 있으면 그 회사의 모델로 말합니다.`, `One per line, "name: description", ${MIN_AGENTS}–${MAX_AGENTS} of them. A name with Claude, GPT or Qwen in it speaks through that company's model.`)}
              </p>
            </>)}
            <p className={s.hint}>{t("이 페이지는 공개라 주제와 대화를 방문자도 볼 수 있습니다.", "This page is public: visitors can see the topics and the talks.")}</p>
            {notice && <p className={s.bad} role="status">{notice}</p>}
          </form>
        ) : (
          <section className={s.setup} aria-label={t("고른 주제", "Selected topic")}>
            <div className={s.topicHead}>
              <h2 className={s.heading}>{topic ? titleOf(topic) : loaded ? t("아직 주제가 없습니다", "No topics yet") : "…"}</h2>
              {topic && <button type="button" className={s.save} onClick={onSave} disabled={!n} title={t(`이 대화 ${n}마디를 텍스트 파일(.txt)로 내려받습니다`, `Download all ${n} lines of this talk as a text file (.txt)`)}><span aria-hidden>↓ </span>{t("텍스트로 저장", "Save as text")}</button>}
            </div>
            {topic && <People agents={[...topic.agents, ALICE]} lang={lang} name={shown} />}
            {topic?.note && (
              <details className={s.note}>
                <summary>{t("탁자 위의 자료", "Notes on the table")}</summary>
                <Note text={lang === "ko" ? topic.note.ko : topic.note.en} />
                {topic.note.from.length > 0 && <p className={s.hint}>{t("출처", "Source")}: {topic.note.from.map((u, i) => <span key={u}>{i > 0 && ", "}<a href={u} target="_blank" rel="noreferrer">{new URL(u).hostname.replace(/^www\./, "")}</a></span>)}</p>}
              </details>
            )}
            {isOwner && topic && (<>
              <div className={s.modelRow}>
                <span className={s.pick}>
                  <label className={s.k} htmlFor="agora-model">{t("모델", "Models")}</label>
                  <select id="agora-model" className={s.select} value={model} disabled={!!busy} onChange={(e) => void onModel({ model: e.target.value })}>
                    {!isOfficeModel(model) && <option value={model}>{modelLabel(model)}</option>}
                    {OFFICE_MODELS.map((m) => <option key={m.id} value={m.id}>{level(m.id)} · {t(`한마디 $${m.usd}부터`, `from $${m.usd} a line`)}</option>)}
                  </select>
                </span>
                <span className={s.pick}>
                  <label className={s.k} htmlFor="agora-effort">Effort</label>
                  <select id="agora-effort" className={s.select} value={effort} disabled={!!busy || !isOfficeModel(model)} onChange={(e) => void onModel({ effort: e.target.value as Effort })}>
                    {EFFORTS.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </span>
              </div>
              <p className={s.legend}>{t("두 회사의 같은 급 모델이 함께 바뀌고, 다음 말부터 적용돼요. Qwen 은 이 컴퓨터에서 도는 공개 모델이라 급이 없고 돈이 들지 않아요.", "Both companies' models of that class change together, from the next line on. Qwen is an open model on this computer: one size, and free.")}</p>
            </>)}
            {notice && <p className={s.bad} role="status">{notice}</p>}
          </section>
        )}
      </div>

      {topic && !draft && (
        <section className={s.stage} aria-label={t("아고라의 탁자", "The Agora's table")}>
          <div className={`${s.status} ${statusLine.cls}`}>
            <i className={s.dot} />
            <span>{statusLine.text}</span>
            {isOwner && meta && <span className={s.money}>${meta.budget.used.toFixed(3)} / ${meta.budget.cap.toFixed(2)} {t("오늘", "today")}</span>}
          </div>

          <div className={s.table} style={{ gridTemplateAreas: layout.areas }}>
            {seats.map((seat, i) => {
              const area = layout.seats[i] ?? "c", line = lines.get(seat.key), speaking = cur?.agent === seat.key, isJay = seat.key === JAY_KEY, gone = away(seat.key);
              const name = isJay ? (lang === "ko" && isOwner ? JAY.nameKo : JAY.name) : shown(seat.a!, line?.cur?.model), spoke = turns.some((x) => x.agent === seat.key), fresh = isOwner && !isJay && !gone;
              return (
                <div key={seat.key} className={`${s.seat} ${WIDE.has(area) ? s.wide : ""}`} style={{ gridArea: area }}>
                  <button type="button" className={s.who} disabled={!!busy || (!fresh && !spoke)} onClick={() => void onSeat(seat.key)}
                    title={fresh && seat.key === ALICE.key ? t("앨리스의 말을 적습니다", "Type what Alice says") : fresh ? t(`${name}에게 한마디 청합니다`, `Ask ${name} to say something`) : spoke ? t(`${name}의 다음 말로 갑니다`, `Go to the next thing ${name} said`) : undefined}>
                    <span className={`${s.avatar} ${isJay ? s.jayAvatar : ""}`} style={isJay ? undefined : { background: seat.color }}>{name.slice(0, 1).toUpperCase()}</span>
                    <b>{name}</b>
                    {gone && isOwner && <span className={s.gone}>{t("자리 비움", "away")}</span>}
                    {line?.cur?.model && !isOwn(seat.a!) && <span className={s.by} title={line.cur.model}>{modelLabel(line.cur.model)}{line.cur.effort ? ` · ${line.cur.effort}` : ""}</span>}
                    <span className={s.ask}>{thinking === seat.key ? "…" : fresh ? (seat.key === ALICE.key ? t("적기", "Type") : t("말 청하기", "Ask")) : spoke ? t("듣기", "Listen") : ""}</span>
                  </button>
                  <div className={`${s.bubble} ${toneOf(seat.key)}`}>
                    <div className={`${s.row} ${s.prevRow}`}><span className={s.lbl}>{t("앞말", "previous")}</span><p>{line?.prev ? say(line.prev) : "—"}</p></div>
                    <div className={`${s.row} ${s.curRow}`}>
                      <span className={s.lbl}>{speaking ? t("지금", "now") : t("최근", "latest")}{thinking !== seat.key && line?.cur && aimLabel(line.cur.step, lang) && <em>{aimLabel(line.cur.step, lang)}</em>}</span>
                      {thinking === seat.key ? <p className={s.thinking}>{t("생각하는 중", "thinking")}<span>…</span></p> : <p key={line?.cur?.seq ?? "none"} className={speaking ? s.pop : undefined}>{line?.cur ? say(line.cur) : "—"}</p>}
                    </div>
                  </div>
                </div>
              );
            })}
            <div className={s.round} style={{ gridArea: "c" }}>
              <div className={s.roundIn}><span className={s.roundNo}>#{topic.no}</span><span className={s.roundTitle}>{titleOf(topic)}</span></div>
            </div>
          </div>

          <div className={s.controls}>
            <button type="button" className={s.ctl} onClick={() => setPos(0)} disabled={!n || pos === 0} aria-label={t("처음", "First")} title={t("처음", "First")}>|◀</button>
            <button type="button" className={s.ctl} onClick={() => setPos((p) => Math.max(0, p - 1))} disabled={!n || pos === 0} aria-label={t("이전", "Previous")} title={t("이전 (←)", "Previous (←)")}>◀</button>
            <button type="button" className={s.ctl} onClick={() => setPos((p) => Math.min(n - 1, p + 1))} disabled={pos >= n - 1} aria-label={t("다음", "Next")} title={t("다음 (→)", "Next (→)")}>▶</button>
            <button type="button" className={s.ctl} onClick={() => setPos(Math.max(0, n - 1))} disabled={pos >= n - 1} aria-label={t("끝", "Last")} title={t("끝", "Last")}>▶|</button>
            <input type="range" className={s.bar} min={0} max={Math.max(0, n - 1)} value={Math.min(pos, Math.max(0, n - 1))} onChange={(e) => setPos(Number(e.target.value))} disabled={n < 2}
              aria-label={t("대화의 현재 위치", "Where you are in the talk")} style={{ ["--fill" as string]: n > 1 ? `${(pos / (n - 1)) * 100}%` : n ? "100%" : "0%" }} />
            <span className={s.pos}>{n ? pos + 1 : 0} / {n}</span>
            {isOwner && (n > 0 || topic.past) && (
              <button type="button" className={s.save} onClick={() => void onReset()} disabled={!!busy}
                title={n ? t("이 대화를 비우고 새로 시작합니다. 새 말이 나오기 전까지는 되돌릴 수 있어요.", "Clears this talk and starts a new one. You can bring it back until somebody speaks.") : t("비우기 전의 대화를 다시 불러옵니다", "Brings back the talk from before")}>
                {n ? t("↺ 새로 시작", "↺ New talk") : t("↩ 지난 대화로", "↩ Last talk")}
              </button>
            )}
          </div>

          {isOwner && (
            <form className={s.sayBox} onSubmit={(e) => { e.preventDefault(); void onSay(); }}>
              <fieldset className={s.as}>
                <legend className={s.k}>{t("직접 적기", "Say it yourself")}</legend>
                {([["jay", JAY.name], ["alice", agentName(ALICE, lang)]] as const).map(([k, name]) => (
                  <label key={k} className={s.check}><input type="radio" name="agora-as" checked={sayAs === k} onChange={() => setSayAs(k)} />{t(`${name}의 말로`, `as ${name}`)}</label>
                ))}
              </fieldset>
              {/* maxLength 를 걸지 않는 이유: 넘친 붙여넣기를 말없이 자른다. 대신 글자 수를 보이고, 넘으면 보내기를 막는다. */}
              <textarea ref={sayBox} className={s.sayInput} rows={3} value={sayText} onChange={(e) => setSayText(e.target.value)}
                onKeyDown={(e) => {
                  // 한글 조합 중 Enter 는 보내지 않는다 (229 = Safari 의 조합 중 키)
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }}
                placeholder={sayAs === "jay" ? t("정보나 의견을 보태거나, 긴 글을 붙여 넣거나, 이야기의 방향을 바꿔 보세요", "Add information or an opinion, paste a long text, or steer the talk") : t("앨리스로 묻거나 하고 싶은 말", "What you want to ask or say as Alice")}
                aria-label={sayAs === "jay" ? t("Jay 의 말", "Jay's line") : t("앨리스의 말", "Alice's line")} aria-describedby="agora-say-count" aria-invalid={sayLen > sayMax || undefined} />
              <div className={s.sayFoot}>
                <span id="agora-say-count" className={sayLen > sayMax ? s.over : undefined}>
                  {sayLen.toLocaleString("en-US")} / {sayMax.toLocaleString("en-US")}{t("자", " characters")}
                  {sayLen > sayMax ? t(` · ${(sayLen - sayMax).toLocaleString("en-US")}자를 줄여 주세요`, ` · ${(sayLen - sayMax).toLocaleString("en-US")} too many`) : t(" · Enter 보내기, Shift+Enter 줄바꿈", " · Enter to send, Shift+Enter for a new line")}
                </span>
                <button type="submit" className={s.btn} disabled={!!busy || !sayLen || sayLen > sayMax}>{busy === "say" ? t("보내는 중…", "Sending…") : t("보내기", "Send")}</button>
              </div>
              <p className={s.hint}>{t("적은 말은 다음에 누른 사람이 읽고 받습니다. 이 페이지에 공개되고, 말하는 에이전트의 회사(Anthropic, OpenAI)로도 보내집니다.", "Whoever you click next reads it and picks it up. It is public on this page, and it goes to the company of the agent who speaks (Anthropic, OpenAI).")}</p>
            </form>
          )}
          {!isOwner && <p className={s.hint}><Link href="/live/town?at=agora">{t("원더랜드의 아고라에서는 앨리스가 되어 직접 말을 걸 수 있어요 →", "At the Agora in Wonderland you can speak with them yourself, as Alice →")}</Link></p>}
          <p className={s.label}>{t("AI 가 만든 대화입니다. 사실과 다를 수 있습니다.", "AI-generated talk. It may be wrong.")}</p>
        </section>
      )}
    </div>
  );
}

const People = ({ agents, lang, name }: { agents: Agent[]; lang: Lang; name: (a: Agent) => string }) => (
  <ul className={s.parts}>
    {agents.map((a, i) => <li key={a.key}><i className={s.swatch} style={{ background: colorOf(a, i) }} /><b>{name(a)}</b>: {lang === "ko" && a.descKo ? a.descKo : a.desc}</li>)}
  </ul>
);

/** A topic's note: paragraphs, and lines that start with "- " as a list. */
function Note({ text }: { text: string }) {
  const lines = text.split("\n"), items = lines.filter((l) => l.startsWith("- ")), lead = lines.filter((l) => !l.startsWith("- "));
  return (<>{lead.map((l) => <p key={l}>{l}</p>)}<ul>{items.map((l) => <li key={l}>{l.slice(2)}</li>)}</ul></>);
}
