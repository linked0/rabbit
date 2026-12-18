"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { Lang } from "@/lib/i18n";
import type { Txt } from "../stack/std";
import { BOXES, CHECKED, EDGES, LANES, RULES, SCENARIOS, type UvBox, type UvEdge, type UvId, type UvPicked } from "./universe";
import { effectOf, type UvOut } from "./universe-effect";

// Markets (처음 이름은 Universe Ecosystem — 파일과 주소에는 그 이름이 남아 있다): 시장의 원인과 결과를 그린 판 (jay, 2026-12-15 손그림 — 사실과 결정은 ./universe.ts 와
// alice docs/tasks/plan-rabbit-universe-ecosystem.md). 생김새는 Jayverse Ecosystem(../stack/JayverseMap.tsx)을 따르고
// 패널 · 탭 · 단계 목록은 그 판의 .jv- 클래스를 그대로 쓴다. 다른 점은 동작이다:
//   ① 트리거 칸 왼쪽의 체크 상자에 체크하고 (한 칸에 하나 — U3)
//   ② Effect 를 누르면 (그때만 — U4)
//   ③ 영향받는 칸의 ↑ / ↓ 가 초록으로 채워지고, 영향이 지나간 선이 켜진다. 방향이 없는 영향은 칸 아래의 초록 글 (U5).
// JayverseMap 은 자기 데이터로 선 모양을 미리 계산해 두어 다른 칸 묶음을 그릴 수 없다 — 그래서 이 판은 자기 좌표를 쓴다 (U2).

const X = [297, 567, 797]; // 레인 가운데. 첫 레인 왼쪽(18~168)은 체크 상자 자리
const W = 190; // 칸 너비 — 오른쪽 30px 은 화살표 둘의 자리라 글자는 148px 안에 든다
const H = 54; // 칸 높이
const VB_W = 912;
const Y0 = 96; // 0번 줄 가운데
const DY = 100; // 줄 간격 — 칸 아래에 글 두 줄이 들어갈 틈
const y = (row: number) => Y0 + row * DY;
const VB_H = y(Math.max(...BOXES.map((b) => b.row))) + H / 2 + 34;
const CHIP_X = 18, CHIP_W = 150, CHIP_H = 22, CHIP_DY = 14; // 체크 상자 둘: 칸 가운데에서 위아래로 14
const byId = Object.fromEntries(BOXES.map((b) => [b.id, b])) as Record<UvId, UvBox>;
const keyOf = (e: UvEdge) => `${e.a}-${e.b}`;
const PAIR: Record<string, UvEdge> = {};
for (const e of EDGES) { PAIR[`${e.a}|${e.b}`] = e; PAIR[`${e.b}|${e.a}`] = e; }

// 선 모양: 왼쪽 칸의 오른쪽 변에서 오른쪽 칸의 왼쪽 변으로 가는 S자. 한 변에 선이 여럿 모이면(Coin 은 넷) 끝점을
// 상대 칸의 높이 순으로 벌린다 — 안 그러면 한 점에 모여 어느 선이 어디서 왔는지 안 읽힌다.
const GEO: Record<string, string> = (() => {
  const groups: Record<string, { key: string; oy: number }[]> = {};
  for (const e of EDGES) {
    const [L, R] = byId[e.a].col <= byId[e.b].col ? [byId[e.a], byId[e.b]] : [byId[e.b], byId[e.a]];
    (groups[`${L.id}:R`] ||= []).push({ key: `${keyOf(e)}@${L.id}`, oy: y(R.row) });
    (groups[`${R.id}:L`] ||= []).push({ key: `${keyOf(e)}@${R.id}`, oy: y(L.row) });
  }
  const port: Record<string, number> = {};
  for (const list of Object.values(groups)) {
    list.sort((p, q) => p.oy - q.oy);
    list.forEach((it, i) => { port[it.key] = (i - (list.length - 1) / 2) * 10; });
  }
  const out: Record<string, string> = {};
  for (const e of EDGES) {
    const [L, R] = byId[e.a].col <= byId[e.b].col ? [byId[e.a], byId[e.b]] : [byId[e.b], byId[e.a]];
    const sx = X[L.col] + W / 2, sy = y(L.row) + port[`${keyOf(e)}@${L.id}`];
    const tx = X[R.col] - W / 2, ty = y(R.row) + port[`${keyOf(e)}@${R.id}`];
    const dx = (tx - sx) * 0.5;
    out[keyOf(e)] = `M ${sx} ${sy} C ${sx + dx} ${sy} ${tx - dx} ${ty} ${tx} ${ty}`;
  }
  return out;
})();

const SCN_IDS = new Set(SCENARIOS.map((s) => s.id));

export default function UniverseMap({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const tx = (x: Txt) => (lang === "ko" ? x.ko : x.en);

  const [picked, setPicked] = useState<UvPicked>({}); // 칸 → 체크한 선택지
  const [out, setOut] = useState<Partial<Record<UvId, UvOut>> | null>(null); // null = Effect 를 아직 안 눌렀다
  const [sel, setSel] = useState<UvId | null>(null);
  const [tab, setTab] = useState<string>("detail"); // "detail" | "effect" | 시나리오 id
  const [step, setStep] = useState<number | null>(null); // 시나리오에서 펼친 단계
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const scn = SCENARIOS.find((s) => s.id === tab) ?? null;
  const anyPick = Object.values(picked).some(Boolean);

  // 체크: 한 칸에 하나. 다른 쪽을 누르면 옮겨 가고, 같은 것을 다시 누르면 풀린다 (U3).
  // 체크가 바뀌면 출력을 지운다 — 초록은 언제나 체크와 맞아야 한다 (U4). 시나리오를 보던 중이면 그 시나리오를 떠난 것이다.
  const toggle = (box: UvId, choice: string) => {
    setPicked((p) => ({ ...p, [box]: p[box] === choice ? undefined : choice }));
    setOut(null);
    setStep(null);
    if (SCN_IDS.has(tab)) setTab("effect");
  };
  const runEffect = () => { setOut(effectOf(picked, RULES)); setTab("effect"); setStep(null); };
  const reset = () => { setPicked({}); setOut(null); setStep(null); setSel(null); if (tab !== "detail") setTab("detail"); };
  // 탭은 탭을 누를 때(와 Effect 버튼을 누를 때)만 바뀐다. 시나리오를 열면 그 시나리오의 체크가 들어가고 Effect 가 눌린다 (U8).
  const openTab = (id: string) => {
    setTab(id);
    setStep(null);
    const s = SCENARIOS.find((q) => q.id === id);
    if (s) { setPicked(s.picks); setOut(effectOf(s.picks, RULES)); }
  };
  const TABS = [
    { id: "detail", label: "Detail", title: t("고른 칸의 설명", "The selected box") },
    { id: "effect", label: "Effect", title: t("지금 체크의 영향", "The effect of the current ticks") },
    ...SCENARIOS.map((s) => ({ id: s.id, label: s.tabLabel, title: `${s.tabLabel} · ${tx(s.title)}` })),
  ];
  const onTabKey = (ev: KeyboardEvent, i: number) => {
    const d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    ev.preventDefault();
    const n = (i + d + TABS.length) % TABS.length;
    openTab(TABS[n].id);
    tabRefs.current[n]?.focus();
  };

  // 무엇을 켤까: 시나리오의 펼친 단계 > Effect 의 출력(영향이 지나간 길) > 고른 칸의 선.
  const lit = (() => {
    const nodes = new Set<UvId>(), edges = new Set<string>();
    if (scn && step !== null) {
      const path = scn.steps[step].path;
      path.forEach((id) => nodes.add(id));
      for (const e of EDGES) if (nodes.has(e.a) && nodes.has(e.b)) edges.add(keyOf(e));
      return { nodes, edges };
    }
    if (out) {
      for (const o of Object.values(out)) for (const r of o!.rules) {
        r.via.forEach((id) => nodes.add(id));
        for (let i = 1; i < r.via.length; i++) { const e = PAIR[`${r.via[i - 1]}|${r.via[i]}`]; if (e) edges.add(keyOf(e)); }
      }
      return nodes.size ? { nodes, edges } : null;
    }
    if (sel) {
      nodes.add(sel);
      for (const e of EDGES) if (e.a === sel || e.b === sel) { edges.add(keyOf(e)); nodes.add(e.a); nodes.add(e.b); }
      return { nodes, edges };
    }
    return null;
  })();
  const ordered = [...EDGES.filter((e) => !lit?.edges.has(keyOf(e))), ...EDGES.filter((e) => lit?.edges.has(keyOf(e)))]; // 켜진 선을 위에

  const SIGN = {
    up: { mark: "↑", label: t("위", "up") },
    down: { mark: "↓", label: t("아래", "down") },
    mixed: { mark: "↑↓", label: t("엇갈림", "mixed") },
    note: { mark: "·", label: t("방향 없음", "no direction") },
  } as const;
  const choiceLabel = (box: UvId, choice: string) => { const c = byId[box].choices?.find((q) => q.id === choice); return c ? tx(c.label) : choice; };
  const ticks = (p: UvPicked) => (Object.entries(p) as [UvId, string | undefined][]).filter(([, c]) => c).map(([b, c]) => `${tx(byId[b].title)} ${choiceLabel(b, c!)}`).join(" · ");

  const node = sel ? byId[sel] : null;
  const links = node ? EDGES.filter((e) => e.a === node.id || e.b === node.id) : [];

  return (
    <div className="jv-wrap">
      <div className="jv-board">
        <div className="uv-bar">
          <button type="button" onClick={runEffect} disabled={!anyPick} title={anyPick ? undefined : t("먼저 트리거에 체크하세요", "Tick a trigger first")}>Effect</button>
          <button type="button" className="ghost" onClick={reset} disabled={!anyPick && !out && !sel}>Reset</button>
          <span className="sub" style={{ fontSize: 13 }}>
            {out
              ? t("초록으로 채워진 화살표와 글이 지금 체크의 영향입니다. 체크를 바꾸면 지워집니다.", "The arrows and notes filled in green are the effect of the current ticks. Changing a tick clears them.")
              : t("왼쪽의 트리거에 체크하고 Effect 를 누르세요. 칸을 누르면 설명이 열립니다.", "Tick a trigger on the left, then press Effect. Press a box to read about it.")}
          </span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <svg viewBox={`0 18 ${VB_W} ${VB_H}`} className="jv-svg" role="img"
            aria-label={t("Markets 지도: 트리거, 통로, 결과 사이의 원인과 결과", "Markets map: causes and effects between triggers, channels and outcomes")}
            onClick={() => (scn ? setStep(null) : setSel(null))}>
            {LANES.map((l, i) => (
              <text key={i} x={X[i]} y={46} textAnchor="middle" fontSize={11.5} fontWeight={700} letterSpacing=".04em" fill="var(--muted)">{tx(l).toUpperCase()}</text>
            ))}

            {ordered.map((e) => {
              const on = lit?.edges.has(keyOf(e)) ?? false;
              return (
                <path key={keyOf(e)} d={GEO[keyOf(e)]} fill="none" stroke={on ? "var(--accent)" : "var(--border)"} strokeWidth={on ? 2.2 : 1.3}
                  strokeDasharray={e.reads ? "5 4" : undefined} style={{ opacity: lit && !on ? 0.25 : 1, transition: "opacity 200ms" }} />
              );
            })}

            {/* 체크 상자 (손그림의 빨간 글씨): 트리거 · 계기 칸의 왼쪽에 둘, 꺾쇠로 칸에 잇는다 */}
            {BOXES.filter((b) => b.choices).map((b) => {
              const cy = y(b.row), bx = X[b.col] - W / 2, jx = CHIP_X + CHIP_W + 16;
              const has = picked[b.id] !== undefined;
              return (
                <g key={`chips-${b.id}`}>
                  <path d={`M ${CHIP_X + CHIP_W} ${cy - CHIP_DY} H ${jx} V ${cy + CHIP_DY} H ${CHIP_X + CHIP_W} M ${jx} ${cy} H ${bx}`} fill="none"
                    stroke={has ? "var(--red)" : "var(--border)"} strokeWidth={1.3} />
                  {b.choices!.map((c, i) => {
                    const on = picked[b.id] === c.id;
                    const cyy = cy + (i === 0 ? -CHIP_DY : CHIP_DY);
                    return (
                      <g key={c.id} className="uv-chip" role="button" tabIndex={0} aria-pressed={on}
                        aria-label={`${tx(b.title)} — ${tx(c.label)}`}
                        onClick={(ev) => { ev.stopPropagation(); toggle(b.id, c.id); }}
                        onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(b.id, c.id); } }}>
                        <rect className="uv-chip-bg" x={CHIP_X} y={cyy - CHIP_H / 2} width={CHIP_W} height={CHIP_H} rx={6}
                          fill={on ? "color-mix(in srgb, var(--red) 12%, var(--panel))" : "var(--panel)"} stroke={on ? "var(--red)" : "var(--border)"} strokeWidth={on ? 1.8 : 1.2} />
                        <rect x={CHIP_X + 6} y={cyy - 6.5} width={13} height={13} rx={3} fill={on ? "var(--red)" : "none"} stroke={on ? "var(--red)" : "var(--muted)"} strokeWidth={1.3} />
                        {on && <path d={`M ${CHIP_X + 9} ${cyy} l 3 3 l 5 -6`} fill="none" stroke="var(--primary-foreground)" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />}
                        <text x={CHIP_X + 26} y={cyy + 4} fontSize={11.5} fontWeight={on ? 700 : 500} fill={on ? "var(--red)" : "var(--text)"}>{tx(c.label)}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {BOXES.map((b) => {
              const isSel = sel === b.id;
              const dim = lit !== null && !lit.nodes.has(b.id);
              const cx = X[b.col], cy = y(b.row);
              const o = out?.[b.id];
              const takes = !b.choices; // 영향을 받는 칸 — 화살표 둘을 테두리로 그려 둔다 (U5)
              const up = o && (o.sign === "up" || o.sign === "mixed"), down = o && (o.sign === "down" || o.sign === "mixed");
              const fillOn = o?.sign === "mixed" ? "var(--jv-warn)" : "var(--green)";
              const notes = o ? o.rules.filter((r) => r.note) : [];
              const ax = cx + W / 2 - 25;
              return (
                <g key={b.id} style={{ opacity: dim ? 0.35 : 1, transition: "opacity 200ms" }}>
                  <g className="jv-box" role="button" tabIndex={0} aria-pressed={isSel}
                    aria-label={`${tx(b.title)}${o ? ` — ${SIGN[o.sign].label}` : ""}`}
                    onClick={(ev) => { ev.stopPropagation(); setSel(isSel ? null : b.id); }}
                    onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSel(isSel ? null : b.id); } }}>
                    <rect x={cx - W / 2} y={cy - H / 2} width={W} height={H} rx={9} fill="var(--panel)"
                      stroke={isSel ? "var(--accent)" : "var(--border)"} strokeWidth={isSel ? 2.4 : 1.4} strokeDasharray={b.gauge ? "6 3" : undefined} />
                    <text x={cx - W / 2 + 12} y={cy - 2} fontSize={13} fontWeight={600} fill="var(--text)">{tx(b.title)}</text>
                    <text x={cx - W / 2 + 12} y={cy + 15} fontSize={10.5} fill="var(--muted)">{tx(b.sub)}</text>
                    {takes && ([["↑", up, cy - 21], ["↓", down, cy + 3]] as const).map(([mark, on, yy]) => (
                      <g key={mark} aria-hidden>
                        <rect x={ax} y={yy} width={18} height={18} rx={4} fill={on ? fillOn : "none"} stroke={on ? fillOn : "var(--border)"} strokeWidth={1.3} />
                        <text x={ax + 9} y={yy + 13} textAnchor="middle" fontSize={12} fontWeight={700} fill={on ? "var(--primary-foreground)" : "var(--muted)"}>{mark}</text>
                      </g>
                    ))}
                  </g>
                  {notes.map((r, i) => (
                    <text key={r.id} x={cx} y={cy + H / 2 + 14 + i * 13} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="var(--green)" style={{ pointerEvents: "none" }}>{tx(r.note!)}</text>
                  ))}
                </g>
              );
            })}

            {/* 시나리오의 펼친 단계: 그 단계의 칸에 번호 */}
            {scn && step !== null && scn.steps[step].path.map((id) => {
              const b = byId[id], bx = X[b.col] - W / 2, by = y(b.row) - H / 2;
              return (
                <g key={`badge-${id}`} style={{ pointerEvents: "none" }} aria-hidden>
                  <circle cx={bx} cy={by} r={10} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />
                  <text x={bx} y={by + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--primary-foreground)">{step + 1}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="jv-legend">
          <span><i style={{ background: "var(--red)" }} />{t("트리거 (체크)", "trigger (ticked)")}</span>
          <span><i style={{ background: "var(--green)" }} />{t("영향", "effect")}</span>
          <span><i style={{ background: "var(--jv-warn)" }} />{t("엇갈림", "mixed")}</span>
          <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>{t("계기 (원인이 아니라 읽기)", "gauge (a reading, not a cause)")}</span>
          <span>{tx(CHECKED)}</span>
        </div>
      </div>

      <aside className="jv-panel" aria-live="polite">
        <div className="jv-tabs" role="tablist" aria-label={t("패널 보기", "Panel views")}>
          {TABS.map((tb, i) => {
            const cur = tab === tb.id;
            return (
              <button key={tb.id} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" id={`uv-tab-${tb.id}`}
                aria-controls="uv-tabpanel" aria-selected={cur} tabIndex={cur ? 0 : -1} title={tb.title}
                className={`jv-tab${cur ? " on" : ""}`} onClick={() => openTab(tb.id)} onKeyDown={(ev) => onTabKey(ev, i)}>
                {tb.label}
              </button>
            );
          })}
        </div>
        <div role="tabpanel" id="uv-tabpanel" aria-labelledby={`uv-tab-${tab}`} style={{ position: "relative" }}>
          {scn ? (
            <>
              <div className="stack-bubble-h">{scn.tabLabel} · {tx(scn.title)}</div>
              <p>{tx(scn.summary)}</p>
              <p className="sub" style={{ fontSize: 12 }}>{t("체크", "Ticks")} — {ticks(scn.picks)}</p>
              {scn.basedOn && (
                <p className="sub" style={{ fontSize: 12 }}>{t("바탕", "Based on")} — <a href={scn.basedOn.url} target="_blank" rel="noopener noreferrer">{tx(scn.basedOn.text)}</a></p>
              )}
              <ol className="jv-steps">
                {scn.steps.map((s, i) => {
                  const open = step === i;
                  return (
                    <li key={i} className={`jv-step${open ? " on" : ""}`}>
                      <button type="button" className="jv-step-btn" aria-expanded={open} onClick={() => setStep(open ? null : i)}>
                        <span className="jv-step-n">{i + 1}</span>
                        <span>{tx(s.title)}</span>
                      </button>
                      {open && <div className="jv-step-what"><p>{tx(s.what)}</p></div>}
                    </li>
                  );
                })}
              </ol>
              <p className="sub" style={{ fontSize: 12 }}>{t("단계를 누르면 지도의 빛이 그 단계로 좁혀집니다.", "Press a step to narrow the light on the map to that step.")}</p>
            </>
          ) : tab === "effect" ? (
            !out ? (
              <>
                <div className="stack-bubble-h">Effect</div>
                <p>{anyPick
                  ? t(`지금 체크: ${ticks(picked)}. Effect 를 누르면 영향이 나옵니다.`, `Ticked now: ${ticks(picked)}. Press Effect to see what it does.`)
                  : t("왼쪽의 트리거에 체크하고 Effect 를 누르세요.", "Tick a trigger on the left, then press Effect.")}</p>
              </>
            ) : (
              <>
                <div className="stack-bubble-h">Effect</div>
                <p className="sub" style={{ fontSize: 12 }}>{t("체크", "Ticks")} — {ticks(picked)}</p>
                {BOXES.filter((b) => out[b.id]).map((b) => {
                  const o = out[b.id]!;
                  const causes = o.rules.filter((r) => !byId[r.when.box].gauge), reads = o.rules.filter((r) => byId[r.when.box].gauge);
                  const item = (r: (typeof o.rules)[number]) => (
                    <li key={r.id}>
                      <b>{tx(byId[r.when.box].title)} {choiceLabel(r.when.box, r.when.choice)}</b>
                      {r.note ? <span className="uv-note"> {tx(r.note)}</span> : <span className="sub"> {SIGN[r.sign].mark}</span>}
                      <div>{tx(r.why)}</div>
                      <div className="sub" style={{ fontSize: 12 }}>{t("성립하지 않는 때", "Does not hold when")} — {tx(r.unless)}</div>
                    </li>
                  );
                  return (
                    <section key={b.id} className="jv-combo">
                      <div className="jv-combo-h">
                        <button type="button" className="jv-link" onClick={() => setSel(b.id)}>{tx(b.title)}</button>
                        <span className={`uv-sign ${o.sign}`}>{SIGN[o.sign].mark} {SIGN[o.sign].label}</span>
                      </div>
                      {causes.length > 0 && <ul className="jv-list uv-rules">{causes.map(item)}</ul>}
                      {reads.length > 0 && (
                        <>
                          <div className="jv-k">{t("읽는 법", "How to read it")}</div>
                          <ul className="jv-list uv-rules">{reads.map(item)}</ul>
                        </>
                      )}
                    </section>
                  );
                })}
              </>
            )
          ) : !node ? (
            <>
              <div className="stack-bubble-h">{t("Markets 한눈에", "Markets at a glance")}</div>
              <p>{t("왼쪽부터: 시장을 움직이는 트리거, 그 영향이 지나가는 통로, 그리고 결과인 주식과 코인.", "Left to right: the triggers that move the market, the channels their effect travels through, and the outcomes, stocks and coins.")}</p>
              <p>{t("트리거 칸의 왼쪽에 있는 체크 상자를 누르고 Effect 를 누르면, 영향받는 칸의 화살표가 초록으로 채워지고 영향이 지나간 길이 켜집니다. 방향이 없는 영향은 칸 아래에 짧은 글로 나옵니다.", "Tick a box to the left of a trigger and press Effect: the arrows of the affected boxes fill in green and the path the effect travelled lights up. An effect with no direction appears as a short note under the box.")}</p>
              <p className="jv-note">{t("초안입니다. 방향과 이유는 손으로 적은 \"보통의 방향\"이고 아직 출처와 다 대조하지 않았습니다. 전망도 투자 조언도 아닙니다.", "This is a draft. The directions and reasons are usual tendencies written by hand, and not all are checked against sources yet. It is not a forecast or investment advice.")}</p>
              <p className="sub" style={{ fontSize: 12 }}>{t("칸을 누르세요. 빈 곳을 누르면 처음으로 돌아옵니다.", "Press a box. Press an empty spot to come back here.")}</p>
            </>
          ) : (
            <>
              <button className="stack-bubble-x" aria-label={t("닫기", "Close")} onClick={() => setSel(null)}>×</button>
              <div className="stack-bubble-h">
                {tx(node.title)}
                <span className="stack-chip" style={{ marginLeft: 4 }}>{node.gauge ? t("계기", "gauge") : node.choices ? t("트리거", "trigger") : tx(LANES[node.col])}</span>
              </div>
              <p>{tx(node.what)}</p>
              {node.choices && (
                <>
                  <div className="jv-k">{t("체크할 수 있는 것", "What you can tick")}</div>
                  <ul className="jv-list">
                    {node.choices.map((c) => (
                      <li key={c.id}>
                        <button type="button" className="jv-link" aria-pressed={picked[node.id] === c.id} onClick={() => toggle(node.id, c.id)}>{tx(c.label)}</button>
                        {picked[node.id] === c.id && <span className="sub"> ✓</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {node.bands && (
                <table className="jv-table">
                  <thead><tr><th>RSI</th><th>{t("이름", "Name")}</th><th>{t("뜻", "Meaning")}</th></tr></thead>
                  <tbody>{node.bands.map((r) => <tr key={r.range}><td>{r.range}</td><td>{tx(r.name)}</td><td>{tx(r.mean)}</td></tr>)}</tbody>
                </table>
              )}
              {node.body?.map((p, i) => <p key={i}>{tx(p)}</p>)}
              {links.length > 0 && (
                <>
                  <div className="jv-k">{t("연결", "Connections")} · {links.length}</div>
                  <ul className="jv-list jv-links">
                    {links.map((e) => {
                      const other = e.a === node.id ? e.b : e.a;
                      return (
                        <li key={keyOf(e)}>
                          <button type="button" className="jv-link" onClick={() => setSel(other)}>{e.a === node.id ? "→" : "←"} {tx(byId[other].title)}</button>
                          <div className="sub" style={{ fontSize: 12 }}>{tx(e.what)}</div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
