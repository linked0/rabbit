"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import { BATCH, REVEAL_MS, ROLES, RUN_S, SPEAKING, START_MIN_S, TOPICS, roleText, topicTitle, type Role } from "@/lib/faye/spec";

// Agent Office 의 화면. 서버의 대화는 하나뿐이고(lib/faye/engine.ts), 이 컴포넌트는 그것을 **10초에 한 줄씩** 꺼내 보인다.
//
//   - 처음 열면 최근 턴들을 바로 보여 준다. 여는 것만으로는 회의가 시작되지 않는다.
//   - **주제 목록에서 고르는 것이 새 시작** (jay, 2026-12-02) — 서버가 그 주제로 10분 창을 연다. 주제는 저절로 바뀌지 않는다.
//     남은 시간은 서버 시계로 받아 이 브라우저에서 센다.
//   - 창 안에서는 대기열이 거의 비면 POST(= "아직 보고 있어요"), 창 밖에서는 GET 만 — 모델을 부르지 않고 누가 시작했는지만 본다.
//   - 새로 받은 턴은 대기열에 넣고 REVEAL_MS 마다 하나씩 꺼낸다.
//   - 탭이 숨으면(document.visibilityState) 꺼내기도 요청도 멈춘다. 다시 보이면 바로 이어진다.
//   - **대화도 언어 스위치를 따른다** (jay, 2026-12-02). 서버가 턴마다 영어(text)와 한국어(ko)를 함께 저장하고, 여기서 고른다.
//     한국어가 생기기 전의 턴은 ko 가 없어 영어로 보인다. 주제 이름과 역할 이름도 같은 스위치를 따른다.

type Turn = { id: number; topic: number; speaker: Role; kind: "turn" | "minutes"; text: string; ko: string | null; at: string };
type Snap = {
  turns: Turn[];
  minutes: Turn | null;
  topic: { index: number; title: string; mode: string; turnsInTopic: number; perTopic: number };
  run: { id: number; active: boolean; secondsLeft: number };
  budget: { used: number; cap: number };
  status: "ok" | "resting" | "no-key" | "error";
  error?: string;
};

const POLL_MS = 15_000; // 창 안 — "아직 보고 있어요"
const IDLE_POLL_MS = 30_000; // 창 밖 — 누가 새로 시작했는지만 (GET, 모델 없음)
const NEAR_BOTTOM_PX = 120;
const RUN_MIN = Math.round(RUN_S / 60);
const QUEUE_MAX = BATCH + 2; // 10초 간격으로 꺼낼 줄의 상한 — 이보다 밀리면 앞의 것은 바로 보인다

export default function OfficeClient({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const say = (x: Turn) => (lang === "ko" && x.ko ? x.ko : x.text); // 한국어가 없으면 영어 원문
  const roleName = (k: Role) => roleText(k, lang).label;
  const titleOf = (i: number) => {
    const tp = TOPICS[i % TOPICS.length];
    return tp ? topicTitle(tp, lang) : "";
  };
  const [shown, setShown] = useState<Turn[]>([]);
  const [queue, setQueue] = useState<Turn[]>([]);
  const [meta, setMeta] = useState<Omit<Snap, "turns"> | null>(null);
  const [runEnd, setRunEnd] = useState<number | null>(null); // 10분 창의 끝, 이 브라우저 시계로 (서버의 secondsLeft 에서)
  const [now, setNow] = useState(0);
  const [starting, setStarting] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [netErr, setNetErr] = useState(false);
  const lastId = useRef<number | null>(null);
  const runSeen = useRef(-1); // 받은 것 중 가장 새 run — 늦게 도착한 옛 응답이 새 시작의 상태를 덮지 않게
  const inFlight = useRef(false);
  const listRef = useRef<HTMLOListElement>(null);
  const stick = useRef(true); // 사용자가 위로 올려 읽는 중이면 자동 스크롤하지 않는다

  const queueRef = useRef<Turn[]>([]);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  /** 바로 보인다 (id 순서를 지키고 겹치지 않게). */
  const showNow = useCallback((list: Turn[]) => {
    if (!list.length) return;
    setShown((s) => {
      const add = list.filter((x) => !s.some((y) => y.id === x.id));
      return add.length ? [...s, ...add].sort((a, b) => a.id - b.id) : s;
    });
  }, []);

  /** initial = 처음 연 때(모두 바로 보임). 그 밖에는 **진행 중인 회의의 지금 주제, 그 마지막 QUEUE_MAX 줄만** 10초에 하나씩
   *  꺼내고, 나머지(끝난 회의, 다른 주제, 늦게 온 옛 응답, 너무 밀린 줄)는 바로 보인다 — 쉬던 탭이 지난 이야기를 몇 분씩
   *  다시 흘리지 않게. 새 run 을 보면(누가 골랐든) 기다리던 다른 주제의 줄도 바로 보인다 — 고른 주제가 곧바로 이어지게. */
  const absorb = useCallback((snap: Snap, initial = false) => {
    const { turns, ...rest } = snap;
    const stale = rest.run.id < runSeen.current;
    const cur = rest.topic.index;
    if (!stale) {
      const newRun = runSeen.current >= 0 && rest.run.id > runSeen.current;
      runSeen.current = rest.run.id;
      setMeta(rest);
      setRunEnd(rest.run.active ? Date.now() + rest.run.secondsLeft * 1000 : null);
      setNow(Date.now());
      if (newRun) {
        const old = queueRef.current.filter((x) => x.topic !== cur);
        if (old.length) {
          showNow(old);
          setQueue((q) => q.filter((x) => x.topic === cur));
        }
      }
    }
    if (!turns.length) return;
    lastId.current = Math.max(lastId.current ?? 0, ...turns.map((x) => x.id));
    if (initial) {
      setShown(turns);
      return;
    }
    // 창이 막 닫힌 뒤에 끝난 마지막 묶음도 10초 간격으로 — 만드는 데 10~20초가 걸려서, 창 끝 몇 초 전에 시작한 묶음은
    // 응답이 올 때 이미 active=false 다 (2026-12-02 리뷰). 서버 시각 기준 2분 안의 줄만 — 오래 쉬던 탭은 여전히 바로 보인다.
    const fresh = (x: Turn) => rest.run.active || Date.now() - Date.parse(x.at) < 120_000;
    const live = stale ? [] : turns.filter((x) => x.topic === cur && fresh(x));
    const keep = live.slice(-QUEUE_MAX);
    const rest_ = turns.filter((x) => !keep.includes(x));
    if (live.length > keep.length) {
      // 너무 밀렸다 — 기다리던 줄까지 한꺼번에 보이고, 마지막 몇 줄만 10초 간격으로.
      showNow([...queueRef.current, ...rest_]);
      setQueue(keep);
    } else {
      showNow(rest_);
      if (keep.length) setQueue((q) => [...q, ...keep.filter((x) => !q.some((y) => y.id === x.id))]);
    }
  }, [showNow]);

  const pull = useCallback(async (post: boolean, initial = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const after = lastId.current;
      const res = post
        ? await fetch("/api/faye", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ after }) })
        : await fetch(`/api/faye${after != null ? `?after=${after}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      absorb((await res.json()) as Snap, initial);
      setNetErr(false);
    } catch {
      setNetErr(true);
    } finally {
      inFlight.current = false;
    }
  }, [absorb]);

  // 처음: 지난 대화와 지금 상태만 읽는다. 여는 것만으로는 시작하지 않는다 (토큰을 아끼려고, jay 2026-12-02).
  useEffect(() => {
    (async () => {
      await pull(false, true);
      setLoaded(true);
    })();
  }, [pull]);

  // 탭이 보이는지.
  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  // 남은 시간 세기 — 15초마다 한 번, 그리고 끝나는 순간에 한 번.
  const active = runEnd != null && now < runEnd;
  useEffect(() => {
    if (runEnd == null) return;
    const tickNow = () => setNow(Date.now());
    const id = setInterval(tickNow, 15_000);
    const end = setTimeout(tickNow, Math.max(0, runEnd - Date.now()) + 50);
    return () => {
      clearInterval(id);
      clearTimeout(end);
    };
  }, [runEnd]);

  // 10초마다 한 줄.
  useEffect(() => {
    if (!visible || !queue.length) return;
    const head = queue[0];
    const id = setTimeout(() => {
      showNow([head]);
      setQueue((q) => q.filter((y) => y.id !== head.id));
    }, REVEAL_MS);
    return () => clearTimeout(id);
  }, [visible, queue, showNow]);

  // 대기열이 거의 비면 묻는다. 창 안이면 POST(서버가 간격을 보고 묶음을 만든다), 창 밖이면 GET 만.
  // 주제를 여는 중에는 묻지 않는다 — 옛 주제로 한 묶음을 만들어 버리는 경쟁을 막는다.
  const queueLen = queue.length;
  useEffect(() => {
    if (!visible || !loaded || starting != null) return;
    const go = () => { if (queueLen <= 2) pull(active); };
    go();
    const id = setInterval(go, active ? POLL_MS : IDLE_POLL_MS);
    return () => clearInterval(id);
  }, [visible, loaded, starting, queueLen, active, pull]);

  // 안내 한 줄(새 주제 간격)은 잠깐 보이고 사라진다.
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 8_000);
    return () => clearTimeout(id);
  }, [notice]);

  // 새 줄이 보이면 맨 아래로 (읽으려고 올려 둔 경우는 빼고).
  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [shown.length]);
  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  // 새 시작 — 고른 주제로 10분 창을 연다. 다른 주제를 골랐으면 기다리던 줄은 (받아들여진 뒤 absorb 가) 바로 보이고 고른 주제가 깨끗하게 시작한다.
  // 진행 중인 그 주제를 다시 고르면 서버가 10분 연장만 한다 — 기다리던 줄도 그대로 10초 간격으로 나온다.
  const startTopic = async (i: number) => {
    if (starting != null) return;
    setStarting(i);
    setNotice(null);
    // 기다리던 줄을 여기서 미리 쏟지 않는다 — 30초 제한(429)으로 거절되면 지금 회의의 줄만 한꺼번에 보이고 끝난다
    // (2026-12-02 리뷰). 시작이 받아들여지면 absorb() 가 새 run 을 보고 다른 주제의 줄을 바로 보여 준다.
    stick.current = true;
    try {
      const res = await fetch("/api/faye", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ after: lastId.current, start: i }),
      });
      if (res.status === 429) {
        const j = (await res.json().catch(() => ({}))) as { waitS?: number };
        const w = j.waitS ?? START_MIN_S;
        setNotice(t(
          `새 주제는 ${START_MIN_S}초에 한 번 고를 수 있습니다. ${w}초 뒤에 다시 눌러 주세요.`,
          `A new topic can be picked once every ${START_MIN_S} s. Try again in ${w} s.`,
        ));
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      absorb((await res.json()) as Snap);
      setNetErr(false);
    } catch {
      setNetErr(true);
    } finally {
      setStarting(null);
    }
  };

  const status = meta?.status;
  const next = queue[0];
  const leftMin = active && runEnd != null ? Math.max(1, Math.ceil((runEnd - now) / 60_000)) : null;
  const idle = !active && !next && starting == null;
  const line = !visible && active
    ? t("멈춤 — 이 탭이 보이면 이어집니다", "Paused — continues when this tab is visible")
    : status === "no-key"
      ? t("Faye 의 키가 설정되지 않았습니다", "Faye's API key is not set")
      : status === "resting" && !next
        ? t("오늘 예산을 다 써서 팀이 쉬는 중 — 내일(KST) 다시 이어집니다", "The team is resting: today's budget is used up. It resumes tomorrow (KST).")
        : starting != null
          ? t("회의를 여는 중…", "Starting the meeting…")
          : notice
            ? notice
          : netErr
            ? t("연결이 끊겼습니다 — 다시 시도하는 중", "Connection lost — retrying")
            : next
              ? `Faye · ${next.kind === "minutes" ? roleName("scribe") : ROLES[next.speaker] ? roleName(next.speaker) : next.speaker} ${t("말하는 중…", "is speaking…")}`
              : !active
                ? t(`회의가 쉬는 중입니다. 주제를 고르면 ${RUN_MIN}분 동안 이어집니다.`, `The meeting is paused. Pick a topic and it runs for ${RUN_MIN} minutes.`)
                : t("Faye 가 다음 이야기를 정리하는 중…", "Faye is preparing the next part…");

  const topicIdx = meta?.topic.index ?? 0;

  return (
    <div className="office-wrap">
      <section className="office-talk" aria-label={t("대화", "Conversation")}>
        <div
          className={`office-status${(!visible && active) || idle ? " paused" : status === "resting" || status === "no-key" ? " rest" : ""}`}
        >
          <span className="office-dot" />
          <span aria-live="polite">{line}</span>
          {leftMin != null && <span className="office-left">{t(`${leftMin}분 남음`, `${leftMin} min left`)}</span>}
          {idle && status !== "no-key" && status !== "resting" && (
            <a className="office-jump" href="#office-topics">{t("주제 고르기 ↓", "Pick a topic ↓")}</a>
          )}
        </div>
        <ol className="office-list" ref={listRef} onScroll={onScroll}>
          {!loaded && <li className="office-empty">{t("불러오는 중…", "Loading…")}</li>}
          {loaded && !shown.length && (
            <li className="office-empty">
              {active ? t("첫 회의를 준비하는 중입니다.", "The first meeting is about to start.") : t("주제를 고르면 첫 회의가 시작됩니다.", "Pick a topic to start the first meeting.")}
            </li>
          )}
          {shown.map((x, i) => {
            const prev = shown[i - 1];
            const newTopic = !prev || prev.topic !== x.topic;
            if (x.kind === "minutes") {
              return (
                <li key={x.id} className="office-minutes">
                  <div className="office-minutes-h">📝 {t("회의록", "Minutes")} · {titleOf(x.topic)}</div>
                  <pre>{say(x)}</pre>
                </li>
              );
            }
            const k: Role = ROLES[x.speaker] ? x.speaker : "moderator";
            const r = ROLES[k];
            return (
              <li key={x.id} className="office-turn">
                {newTopic && <div className="office-topic-break">{titleOf(x.topic)}</div>}
                <span className="office-avatar" style={{ background: r.color }} aria-hidden>{r.label[0]}</span>
                <div className="office-bubble">
                  <div className="office-who" style={{ color: r.color }}>Faye · {roleName(k)}</div>
                  <p>{say(x)}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="office-label">
          {t(
            "AI 가 만든 대화입니다 (Claude). 사실은 Jayverse 상태표에서만 가져오며, 투자나 법률 조언이 아닙니다.",
            "AI-generated conversation (Claude). Facts come only from the Jayverse status map; this is not investment or legal advice.",
          )}
        </p>
      </section>

      <aside className="office-side">
        <div className="office-card" id="office-topics">
          <div className="office-k">{t(`주제 · 골라서 시작 (${RUN_MIN}분)`, `Topics · pick one to start (${RUN_MIN} min)`)}</div>
          <ol className="office-topics">
            {TOPICS.map((tp, i) => {
              const cur = meta != null && i === topicIdx;
              const live = cur && active;
              return (
                <li key={tp.title}>
                  <button
                    type="button"
                    className={`office-topic-btn${cur ? " cur" : ""}${live ? " live" : ""}`}
                    onClick={() => startTopic(i)}
                    disabled={starting != null || status === "no-key" || status === "resting"}
                    aria-current={live ? "true" : undefined}
                    title={live ? t(`다시 누르면 지금부터 ${RUN_MIN}분으로 늘어납니다`, `Press again to extend to ${RUN_MIN} minutes from now`) : undefined}
                  >
                    <span className="office-topic-n">{i + 1}</span>
                    <span className="office-topic-t">
                      {topicTitle(tp, lang)}
                      <span className="sub">
                        {tp.mode === "planning" ? t("제품 기획", "Product planning") : t("미래 분석", "Future analysis")}
                        {live && leftMin != null ? ` · ${t(`진행 중, ${leftMin}분 남음`, `live, ${leftMin} min left`)}` : ""}
                      </span>
                    </span>
                  </button>
                  {live && meta && (
                    <div className="office-progress" aria-hidden>
                      <i style={{ width: `${Math.min(100, (meta.topic.turnsInTopic / meta.topic.perTopic) * 100)}%` }} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="sub office-topic-note">
            {t(
              `주제는 저절로 바뀌지 않습니다. 진행 중인 주제를 다시 누르면 지금부터 ${RUN_MIN}분으로 늘어나고, 멈춘 뒤 같은 주제를 고르면 앞선 회의록을 이어 받아 더 깊이 들어갑니다. 새 주제는 ${START_MIN_S}초에 한 번 고를 수 있고, 회의는 하나뿐이라 누가 고르든 보고 있는 모두의 주제가 바뀝니다.`,
              `Topics never change on their own. Press the live topic again to extend it to ${RUN_MIN} minutes from now; pick a stopped topic again and the team builds on its earlier minutes. A new topic can be picked once every ${START_MIN_S} s, and there is one meeting, so a pick changes the topic for everyone watching.`,
            )}
          </p>
        </div>

        <div className="office-card">
          <div className="office-k">📝 {t("이 주제의 최근 회의록", "Latest minutes on this topic")}</div>
          {meta?.minutes ? (
            <>
              <div className="sub" style={{ fontSize: 12 }}>{titleOf(meta.minutes.topic)}</div>
              <pre className="office-min-text">{say(meta.minutes)}</pre>
            </>
          ) : (
            <p className="sub" style={{ fontSize: 12 }}>
              {t(
                `이 주제의 한 라운드(${meta?.topic.perTopic ?? 12}턴)가 끝나면 기록자가 남깁니다.`,
                `The Scribe writes these when a round (${meta?.topic.perTopic ?? 12} turns) on this topic ends.`,
              )}
            </p>
          )}
        </div>

        <div className="office-card">
          <div className="office-k">{t("팀", "The team")}</div>
          <ul className="office-team">
            {[...SPEAKING, "scribe" as Role].map((k) => (
              <li key={k}>
                <span className="office-avatar sm" style={{ background: ROLES[k].color }} aria-hidden>{ROLES[k].label[0]}</span>
                <div>
                  <b>Faye · {roleText(k, lang).label}</b> <span className="sub">“{roleText(k, lang).stance}”</span>
                  <div className="sub" style={{ fontSize: 12 }}>{roleText(k, lang).job}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {meta && (
          <div className="office-card">
            <div className="office-k">{t("오늘 쓴 돈", "Spent today")} (KST)</div>
            <div>${meta.budget.used.toFixed(3)} / ${meta.budget.cap.toFixed(2)}</div>
            <div className="office-progress" aria-hidden>
              <i style={{ width: `${Math.min(100, (meta.budget.used / Math.max(meta.budget.cap, 0.0001)) * 100)}%` }} />
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
