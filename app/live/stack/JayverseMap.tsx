"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { Txt } from "./std";
import { CHECKED, EDGES, LANES, NODES, type JvEdge, type JvId, type JvNode, type Status } from "./jayverse";

// Jayverse Ecosystem: 시스템 지도 (jay, 2026-11-30: "Add Jayverse under Bird view where my systems are connected" →
// "should be top before Bird View" → "name it Jayverse Ecosystem"). /live/stack?s=jayverse 로 열린다.
// 다른 판처럼 **판에는 그림만** 있고, 설명은 칸을 누르면 옆 패널에 뜬다. 칸을 누르면 그 칸의 선만 켜지고
// 나머지는 흐려진다 — 선이 50개 가까이 되어, 한꺼번에 다 켜면 아무것도 안 읽힌다.
// "어디서 도나"(호스팅) 선은 클라우드 칸을 눌렀을 때만 그린다.

const X = [150, 450, 750]; // 레인 가운데 — 셋 (Rabbit 레인은 입구 레인의 칸 하나로 접었다, 2026-11-30)
const W = 200; // 칸 너비
const VB_W = 880; // viewBox 너비
const H = 54; // 칸 높이
const Y0 = 104; // 첫 줄 가운데
const DY = 96; // 줄 간격
const y = (row: number) => Y0 + row * DY;
const VB_H = y(Math.max(...NODES.map((n) => n.row))) + H / 2 + 40 - 18; // 가장 아래 줄까지 (2026-12-01: 일곱 줄)
const byId = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<JvId, JvNode>;

const STATUS: Record<Status, { color: string; ko: string; en: string }> = {
  live: { color: "var(--green)", ko: "돌아감", en: "running" },
  partial: { color: "var(--jv-warn)", ko: "일부만", en: "partly" },
  down: { color: "var(--red)", ko: "멈춤", en: "down" },
  plan: { color: "var(--muted)", ko: "계획", en: "planned" },
};

// 선 모양: 같은 레인이면 왼쪽 골로 휘고, 이웃 레인이면 S자, 둘 이상 건너면 줄 사이 틈을 따라 간다 —
// 그래야 가운데 레인의 칸을 뚫고 지나가지 않는다.
// 한 칸에 선이 열 개 넘게 모이므로(데브넷) 끝점을 그 변 위에 고르게 벌리고, 같은 틈을 쓰는 선끼리는 몇 px 씩
// 비켜 그린다 — 안 그러면 한 점에 모인 선과 라벨이 겹쳐 아무것도 안 읽힌다.
type Side = "L" | "R";
type Geo = { d: string; near: Record<string, { x: number; y: number }> }; // near[노드 id] = 그 노드 가까운 라벨 자리
const side = (e: JvEdge, id: JvId): Side => {
  const A = byId[e.a], B = byId[e.b];
  if (A.col === B.col) return "L";
  const me = byId[id], other = id === e.a ? B : A;
  return other.col > me.col ? "R" : "L";
};
const GEO: Record<string, Geo> = (() => {
  // 1) 변마다 끝점 벌리기 — 상대 칸의 높이 순으로 정렬해 선이 덜 엇갈리게
  const port: Record<string, number> = {};
  const groups: Record<string, { key: string; oy: number }[]> = {};
  for (const e of EDGES) {
    for (const id of [e.a, e.b] as JvId[]) {
      const other = id === e.a ? e.b : e.a;
      const g = `${id}:${side(e, id)}`;
      (groups[g] ||= []).push({ key: `${e.a}-${e.b}@${id}`, oy: y(byId[other].row) * 10 + byId[other].col });
    }
  }
  for (const list of Object.values(groups)) {
    list.sort((p, q) => p.oy - q.oy);
    const n = list.length, span = Math.min(H - 16, (n - 1) * 7);
    list.forEach((it, i) => { port[it.key] = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1); });
  }
  // 2) 같은 틈(같은 gy)을 지나는 선끼리 비켜 그리기
  const lane: Record<string, number> = {};
  const gaps: Record<string, string[]> = {};
  for (const e of EDGES) {
    const A = byId[e.a], B = byId[e.b];
    if (Math.abs(A.col - B.col) < 2) continue;
    const L = A.col < B.col ? A : B, R = L === A ? B : A;
    const g = String(L.row <= R.row ? L.row + 0.5 : L.row - 0.5);
    (gaps[g] ||= []).push(`${e.a}-${e.b}`);
  }
  for (const list of Object.values(gaps)) list.forEach((k, i) => { lane[k] = (i - (list.length - 1) / 2) * 5; });

  const out: Record<string, Geo> = {};
  for (const e of EDGES) {
    const key = `${e.a}-${e.b}`;
    const A = byId[e.a], B = byId[e.b];
    const pa = port[`${key}@${e.a}`], pb = port[`${key}@${e.b}`];
    if (A.col === B.col) {
      const x = X[A.col] - W / 2, ya = y(A.row) + pa, yb = y(B.row) + pb, bulge = 34;
      out[key] = { d: `M ${x} ${ya} C ${x - bulge} ${ya} ${x - bulge} ${yb} ${x} ${yb}`,
        near: { [e.a]: { x: x - bulge * 0.7, y: ya + (yb - ya) * 0.25 }, [e.b]: { x: x - bulge * 0.7, y: ya + (yb - ya) * 0.75 } } };
      continue;
    }
    const [L, R] = A.col < B.col ? [A, B] : [B, A];
    const sx = X[L.col] + W / 2, sy = y(L.row) + port[`${key}@${L.id}`], tx = X[R.col] - W / 2, ty = y(R.row) + port[`${key}@${R.id}`];
    if (R.col - L.col === 1) {
      out[key] = { d: `M ${sx} ${sy} C ${sx + 28} ${sy} ${tx - 28} ${ty} ${tx} ${ty}`,
        near: { [L.id]: { x: sx + (tx - sx) * 0.3, y: sy + (ty - sy) * 0.2 }, [R.id]: { x: sx + (tx - sx) * 0.7, y: sy + (ty - sy) * 0.8 } } };
      continue;
    }
    const gy = y(L.row <= R.row ? L.row + 0.5 : L.row - 0.5) + lane[key]; // 줄 사이 틈
    const g1 = sx + 50, g2 = tx - 50; // 레인 사이 골
    out[key] = {
      d: `M ${sx} ${sy} C ${sx + 30} ${sy} ${sx + 20} ${gy} ${g1} ${gy} L ${g2} ${gy} C ${tx - 20} ${gy} ${tx - 30} ${ty} ${tx} ${ty}`,
      near: { [L.id]: { x: g1 + 70, y: gy }, [R.id]: { x: g2 - 70, y: gy } },
    };
  }
  return out;
})();

const textW = (s: string, size: number) => [...s].reduce((w, ch) => w + (/[ㄱ-힝]/.test(ch) ? size : size * 0.6), 0);

export default function JayverseMap({ lang }: { lang: Lang }) {
  const t = (ko: string, en: string) => (lang === "ko" ? ko : en);
  const tx = (x: Txt) => (lang === "ko" ? x.ko : x.en);
  const [sel, setSel] = useState<JvId | null>(null);
  // 칸을 누르면 그 칸의 사이트가 열린다 (jay, 2026-12-01): 이 판을 로컬에서 열었으면 로컬 서버로, 클라우드에서 열었으면
  // 클라우드 주소로. 서버 렌더와 어긋나지 않게 마운트 뒤에 정한다.
  const [isLocal, setIsLocal] = useState(false);
  useEffect(() => { setIsLocal(/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)); }, []);
  const siteOf = (n: JvNode) => (isLocal && n.local ? n.local : n.url);
  const [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  // 링크는 제목 옆의 **↗ 에만** 건다 (jay, 2026-12-01: 제목 글자에만 → 2026-12-02: 글자 대신 ↗). 칸의 나머지는 선택만.
  // 이미 이 사이트인 칸(Rabbit 포털 · Jay Chat)은 링크로 만들지 않는다.
  const linkOf = (n: JvNode) => { const h = siteOf(n); return h && origin && new URL(h).origin !== origin ? h : undefined; };

  const touches = (e: JvEdge) => sel !== null && (e.a === sel || e.b === sel);
  const visible = EDGES.filter((e) => e.kind !== "host" || sel === "cloud");
  // 흐린 선 먼저, 켜진 선은 위에
  const ordered = [...visible.filter((e) => !touches(e)), ...visible.filter(touches)];
  const node = sel ? byId[sel] : null;
  const links = node ? EDGES.filter((e) => e.a === node.id || e.b === node.id) : [];
  const counts = (Object.keys(STATUS) as Status[]).map((s) => [s, NODES.filter((n) => n.status === s).length] as const);

  return (
    <div className="jv-wrap">
      <div className="jv-board">
        <p className="sub" style={{ fontSize: 13, margin: "0 0 10px" }}>
          {t("칸을 누르면 그 칸의 연결만 켜지고, 설명 패널이 열립니다. 사이트가 있는 칸은 오른쪽 위의 ↗ 를 누르면 새 탭에 열립니다(로컬에서 보면 로컬 서버, 클라우드에서 보면 클라우드 주소).", "Press a box to light up only its connections and open its panel. On a box with a site, press the ↗ in its top-right corner to open the site in a new tab (the local server when you view this locally, the cloud address otherwise).")}
        </p>
        <div style={{ overflowX: "auto" }}>
          <svg viewBox={`0 18 ${VB_W} ${VB_H}`} className="jv-svg" role="img"
            aria-label={t("Jayverse Ecosystem 지도: 방문자, Rabbit 포털과 데모, 서비스, 체인과 인프라 사이의 연결", "Jayverse system map: connections between visitors, the Rabbit portal and demos, services, and chains and infra")}
            onClick={() => setSel(null)}>
            {LANES.map((l, i) => (
              <text key={i} x={X[i]} y={46} textAnchor="middle" fontSize={11.5} fontWeight={700} letterSpacing=".04em" fill="var(--muted)">{tx(l).toUpperCase()}</text>
            ))}

            {ordered.map((e) => {
              const geo = GEO[`${e.a}-${e.b}`];
              const on = touches(e);
              const g = { d: geo.d };
              const dim = sel !== null && !on;
              const dashed = e.kind === "plan" || e.kind === "host" || e.kind === "ops" || e.kind === "deploy";
              const color = on ? (e.kind === "plan" ? "var(--muted)" : "var(--accent)") : "var(--border)";
              return (
                <g key={`${e.a}-${e.b}`} style={{ opacity: dim ? 0.18 : 1, transition: "opacity 200ms" }}>
                  <path d={g.d} fill="none" stroke={color} strokeWidth={on ? 2.2 : 1.3} strokeDasharray={dashed ? "5 4" : undefined} />
                </g>
              );
            })}

            {NODES.map((n) => {
              const on = sel === n.id;
              const linked = sel !== null && EDGES.some((e) => (e.kind !== "host" || sel === "cloud") && ((e.a === sel && e.b === n.id) || (e.b === sel && e.a === n.id)));
              const dim = sel !== null && !on && !linked;
              const cx = X[n.col], cy = y(n.row);
              const st = STATUS[n.status];
              const isPrivate = n.id === "operator";
              return (
                <g key={n.id} className="jv-box" role="button" tabIndex={0} aria-pressed={on}
                  aria-label={`${tx(n.title)} — ${t(st.ko, st.en)}`}
                  style={{ opacity: dim ? 0.35 : 1, transition: "opacity 200ms" }}
                  onClick={(ev) => { ev.stopPropagation(); setSel(on ? null : n.id); }}
                  onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSel(on ? null : n.id); } }}>
                  <rect x={cx - W / 2} y={cy - H / 2} width={W} height={H} rx={9} fill={isPrivate ? "var(--muted-surface)" : "var(--panel)"}
                    stroke={on ? "var(--accent)" : "var(--border)"} strokeWidth={on ? 2.4 : 1.4}
                    strokeDasharray={n.status === "plan" || isPrivate ? "6 3" : undefined} />
                  <circle cx={cx - W / 2 + 13} cy={cy - 6} r={4.5} fill={st.color} />
                  <text x={cx - W / 2 + 24} y={cy - 2} fontSize={13} fontWeight={600} fill="var(--text)">{tx(n.title)}</text>
                  {/* 사이트로 가는 길은 칸 오른쪽 위의 ↗ 하나 (jay, 2026-12-02: "an arrow icon going top-right direction" →
                      "placed on the top right part of the box"). 제목 글자는 칸 선택만. 그린 화살표 + 그 둘레의 투명 판(누르기 쉬운 넓이).
                      Enter 가 칸의 onKeyDown 으로 올라가 링크 대신 칸을 토글하지 않게 막는다. */}
                  {linkOf(n) && (() => {
                    // 아이콘 가운데. 가장 긴 제목("Street game · Rabbit Hole", 162px)이 cx+86 까지 오므로, 화살표는 그 글자 윗선보다
                    // 위(아래 끝 cy-12)에 두고 누르는 판도 칸 위쪽 15px 만 — 제목 끝 글자를 눌러도 칸 선택이 되게.
                    const ax = cx + W / 2 - 14, ay = cy - H / 2 + 11;
                    return (
                      <a href={linkOf(n)} target="_blank" rel="noopener noreferrer" className="jv-site-link"
                        aria-label={t(`${tx(n.title)} 사이트 열기 (새 탭)`, `Open ${tx(n.title)} (new tab)`)}
                        onClick={(ev) => ev.stopPropagation()} onKeyDown={(ev) => ev.stopPropagation()}>
                        <title>{linkOf(n)}</title>
                        <rect x={ax - 10} y={cy - H / 2 + 1} width={20} height={ay + 5 - (cy - H / 2 + 1)} rx={5} className="jv-site-hit" />
                        <path d={`M${ax - 4} ${ay + 4} L${ax + 4} ${ay - 4} M${ax - 2} ${ay - 4} L${ax + 4} ${ay - 4} L${ax + 4} ${ay + 2}`}
                          fill="none" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="jv-site-arrow" />
                      </a>
                    );
                  })()}
                  <text x={cx - W / 2 + 24} y={cy + 15} fontSize={11} fill="var(--muted)">{tx(n.sub)}</text>
                </g>
              );
            })}

            {/* 켜진 선의 라벨은 칸 위에 — 칸보다 먼저 그리면 칸에 가린다. 자리는 고른 칸이 아니라 **상대** 칸 가까이라
                고른 칸 둘레에 라벨이 몰리지 않는다. */}
            {sel !== null && (() => {
              // 판 안에 들어오게 좌우를 묶고, 이미 놓인 라벨과 겹치면 위아래로 조금씩 비킨다.
              const placed: { x: number; y: number; w: number }[] = [];
              return visible.filter(touches).map((e) => {
                const p0 = GEO[`${e.a}-${e.b}`].near[e.a === sel ? e.b : e.a];
                const w = textW(e.via, 11) + 12;
                const x = Math.max(w / 2 + 4, Math.min(VB_W - w / 2 - 4, p0.x));
                let yy = p0.y;
                for (const step of [0, 20, -20, 40, -40, 60]) {
                  const cand = p0.y + step;
                  if (!placed.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 2 && Math.abs(q.y - cand) < 20)) { yy = cand; break; }
                }
                placed.push({ x, y: yy, w });
                return (
                  <g key={`label-${e.a}-${e.b}`} style={{ pointerEvents: "none" }}>
                    <rect x={x - w / 2} y={yy - 9} width={w} height={18} rx={9} fill="var(--bg)" stroke="var(--border)" />
                    <text x={x} y={yy + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text)">{e.via}</text>
                  </g>
                );
              });
            })()}
          </svg>
        </div>
        <div className="jv-legend">
          {counts.filter(([, c]) => c > 0).map(([s, c]) => (
            <span key={s}><i style={{ background: STATUS[s].color }} />{t(STATUS[s].ko, STATUS[s].en)} {c}</span>
          ))}
          <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--muted)" strokeWidth="1.5" /></svg>{t("호출", "calls")}</span>
          <span><svg width="26" height="8" aria-hidden><line x1="0" y1="4" x2="26" y2="4" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 4" /></svg>{t("배포 · 계획 · 호스팅", "deploy · planned · hosting")}</span>
          <span>{tx(CHECKED)}</span>
        </div>
      </div>

      <aside className="jv-panel" aria-live="polite">
        {!node ? (
          <>
            <div className="stack-bubble-h">{t("Jayverse 한눈에", "Jayverse at a glance")}</div>
            <p>{t("왼쪽부터: 사람이 들어오는 입구와 이 사이트(Rabbit 포털 — 데모 · 에이전트 콘솔 · Bird View 가 모두 그 안에 있다), 따로 도는 서비스들, 그 아래의 체인과 인프라.", "Left to right: where people come in and this site (the Rabbit portal — the demos, the agent console and Bird View all live inside it), the services that run on their own, and the chains and infrastructure underneath.")}</p>
            <p>{t("가운데 축은 데브넷(313370)이다. 데모, 지갑, 에이전트, Verex 가 모두 이 체인을 쓰고, 데브넷은 Sepolia 를 포크한다. 그래서 데브넷이 멈추면 여러 칸이 함께 멈춘다 — 11/23~11/30 이 그랬다.", "The spine is the devnet (313370). The demos, the wallet, the agent and Verex all use it, and the devnet forks Sepolia — so when the devnet stops, several boxes stop with it, as they did from 11/23 to 11/30.")}</p>
            <p className="sub" style={{ fontSize: 12 }}>{t("칸을 누르세요. 빈 곳을 누르면 처음으로 돌아옵니다. 클라우드 칸을 누르면 무엇이 어디서 도는지 선이 켜집니다.", "Press a box. Press an empty spot to come back here. Press the cloud box to light up what runs where.")}</p>
          </>
        ) : (
          <>
            <button className="stack-bubble-x" aria-label={t("닫기", "Close")} onClick={() => setSel(null)}>×</button>
            <div className="stack-bubble-h">
              <span className="jv-dot" style={{ background: STATUS[node.status].color }} />
              {tx(node.title)}
              <span className="stack-chip" style={{ marginLeft: 4 }}>{t(STATUS[node.status].ko, STATUS[node.status].en)}</span>
            </div>
            {node.note && <p className="jv-note">{tx(node.note)}</p>}
            <p>{tx(node.role)}</p>
            <dl className="jv-dl">
              <dt>{t("어디서 도나", "Runs on")}</dt><dd>{tx(node.runs)}</dd>
              {siteOf(node) && (<><dt>URL</dt><dd><a href={siteOf(node)} target="_blank" rel="noopener noreferrer">{siteOf(node)!.replace(/^https?:\/\//, "")}</a> <span className="sub">({isLocal && node.local ? t("로컬", "local") : t("클라우드", "cloud")})</span></dd></>)}
              {node.repo && (<><dt>{t("저장소", "Repo")}</dt><dd>{node.repo.name} <span className="sub">({node.repo.open ? t("공개", "public") : t("비공개", "private")})</span></dd></>)}
            </dl>
            {node.parts && node.parts.length > 0 && (
              <ul className="jv-list">{node.parts.map((p, i) => <li key={i}>{tx(p)}</li>)}</ul>
            )}
            {links.length > 0 && (
              <>
                <div className="jv-k">{t("연결", "Connections")} · {links.length}</div>
                <ul className="jv-list jv-links">
                  {links.map((e) => {
                    const other = e.a === node.id ? e.b : e.a;
                    const dir = e.a === node.id ? "→" : "←";
                    return (
                      <li key={`${e.a}-${e.b}`}>
                        <button type="button" className="jv-link" onClick={() => setSel(other)}>{dir} {tx(byId[other].title)}</button>
                        <span className="stack-chip" style={{ marginLeft: 6 }}>{e.via}</span>
                        {e.kind === "plan" && <span className="sub"> {t("계획", "planned")}</span>}
                        <div className="sub" style={{ fontSize: 12 }}>{tx(e.what)}</div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
