"use client";

import { useEffect, useRef, useState } from "react";
import s from "./tracker.module.css";

// 위는 남은 ETH(선), 아래는 그날 빠져나간 ETH(막대). 가로축을 함께 써서 "선이 꺾인 날"과 "막대가 큰 날"이 위아래로 맞는다.
// 세로축이 둘인 한 장짜리 그림으로 겹치지 않는다. 점은 한국 시간 자정의 합계이고, 하루 = 그 자정부터 다음 자정(오늘은 지금)까지.

type Point = { date: string; eth: number };
type Day = { date: string; end: number; out: number; live: boolean };

const H1 = 190, H2 = 120, TOP = 12, GAP = 46, BASE = 22, LEFT = 44, RIGHT = 12;
const HEIGHT = TOP + H1 + GAP + H2 + BASE;

const n0 = (x: number) => Math.round(x).toLocaleString("en-US");
function ticks(max: number) {
  const raw = Math.max(max, 1) / 3;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * p).find((v) => v >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export default function TrackerChart({ ko, points, now }: { ko: boolean; points: Point[]; now: { at: number; date: string; eth: number } }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [on, setOn] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const days: Day[] = points.map((p, i) => {
    const end = points[i + 1]?.eth ?? now.eth;
    return { date: p.date, end, out: p.eth - end, live: i === points.length - 1 };
  });
  const day = (date: string) => (ko ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일` : new Date(`${date}T00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }));
  const axis = (v: number) => (v === 0 ? "0" : ko ? (v >= 1e4 ? `${v / 1e4}만` : n0(v)) : v >= 1e3 ? `${v / 1e3}K` : n0(v));

  const band = (width - LEFT - RIGHT) / days.length;
  const x = (i: number) => LEFT + i * band; // i 번째 날의 자정
  const t1 = ticks(Math.max(...points.map((p) => p.eth))), t2 = ticks(Math.max(...days.map((d) => d.out)));
  const y1 = (v: number) => TOP + H1 - (v / t1[t1.length - 1]) * H1;
  const bottom = TOP + H1 + GAP + H2;
  const y2 = (v: number) => bottom - (Math.max(0, v) / t2[t2.length - 1]) * H2;

  // 오늘은 하루가 다 가지 않았으므로 선도 지난 만큼만 간다.
  const part = Math.min(1, Math.max(0.05, (now.at - Date.parse(`${now.date}T00:00:00+09:00`) / 1000) / 86_400));
  const last = { x: x(days.length - 1) + band * part, y: y1(now.eth) };
  const line = [...points.map((p, i) => `${x(i)},${y1(p.eth)}`), `${last.x},${last.y}`].join(" L");
  // 끝 숫자는 그 폭(약 60px)만큼의 선보다 위에 — 내려가는 선과 겹치지 않게.
  const labelY = Math.max(TOP + 10, Math.min(last.y, ...points.filter((_, i) => x(i) > last.x - 64 - band).map((p) => y1(p.eth))) - 9);
  const endX = (i: number) => (i === days.length - 1 ? last.x : x(i + 1));

  const bar = Math.min(24, Math.max(2, band - 2));
  const every = Math.ceil(days.length / Math.max(2, Math.floor((width - LEFT) / 78)));
  const most = days.reduce((a, d, i) => (d.out > days[a].out ? i : a), 0);

  const at = (clientX: number) => {
    const left = box.current!.getBoundingClientRect().left;
    setOn(Math.min(days.length - 1, Math.max(0, Math.floor((clientX - left - LEFT) / band))));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === "Escape") setOn(null);
    if (!step) return;
    e.preventDefault();
    setOn((i) => Math.min(days.length - 1, Math.max(0, (i ?? days.length - 1 - step) + step)));
  };
  const d = on === null ? null : days[on];
  const out = (v: number) => (v < -0.5 ? (ko ? `${n0(-v)} ETH 들어옴` : `${n0(-v)} ETH came in`) : ko ? `${n0(v)} ETH 나감` : `${n0(v)} ETH went out`);
  const held = (v: Day) => (v.live ? (ko ? "지금 남은 ETH" : "ETH now") : ko ? "그날 끝에 남은 ETH" : "ETH at the end of the day");

  return (
    <div className={s.chart} ref={box}>
      <svg
        height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} tabIndex={0} role="img"
        aria-label={ko ? `추적 지갑의 ETH 는 ${day(points[0].date)} ${n0(points[0].eth)}에서 지금 ${n0(now.eth)}로 줄었습니다. 화살표 키로 날짜를 옮깁니다.` : `ETH in the tracked wallets fell from ${n0(points[0].eth)} on ${day(points[0].date)} to ${n0(now.eth)} now. Use the arrow keys to move between days.`}
        onPointerMove={(e) => at(e.clientX)} onPointerDown={(e) => at(e.clientX)} onPointerLeave={() => setOn(null)} onKeyDown={key} onBlur={() => setOn(null)}
      >
        {t1.map((v) => <g key={v}><line className={s.grid} x1={LEFT} x2={width - RIGHT} y1={y1(v)} y2={y1(v)} /><text x={LEFT - 8} y={y1(v) + 4} textAnchor="end">{axis(v)}</text></g>)}
        {t2.map((v) => <g key={v}><line className={s.grid} x1={LEFT} x2={width - RIGHT} y1={y2(v)} y2={y2(v)} /><text x={LEFT - 8} y={y2(v) + 4} textAnchor="end">{axis(v)}</text></g>)}
        {days.map((p, i) => i % every === 0 && <text key={p.date} x={x(i) + band / 2} y={HEIGHT - 6} textAnchor="middle">{`${Number(p.date.slice(5, 7))}/${Number(p.date.slice(8))}`}</text>)}

        <path className={s.area} d={`M${line} L${last.x},${y1(0)} L${x(0)},${y1(0)} Z`} />
        <path className={s.line} d={`M${line}`} />
        <text className={s.strong} x={last.x + 4} y={labelY} textAnchor="end">{n0(now.eth)}</text>

        <text className={s.strong} x={LEFT} y={TOP + H1 + GAP - 14}>{ko ? "하루에 빠져나간 ETH" : "ETH out each day"}</text>
        {days.map((p, i) => {
          if (p.out < 0.5) return null;
          const top = y2(p.out), h = Math.max(1, bottom - top), r = Math.min(4, bar / 2, h), bx = x(i) + (band - bar) / 2;
          return <path key={p.date} className={s.bar} data-dim={(on !== null && on !== i) || undefined} d={`M${bx},${bottom} V${top + r} Q${bx},${top} ${bx + r},${top} H${bx + bar - r} Q${bx + bar},${top} ${bx + bar},${top + r} V${bottom} Z`} />;
        })}
        {on === null && <text className={s.strong} x={x(most) + band / 2} y={y2(days[most].out) - 6} textAnchor="middle">{n0(days[most].out)}</text>}

        {on !== null && <line className={s.cross} x1={endX(on)} x2={endX(on)} y1={TOP} y2={TOP + H1} />}
        <circle className={s.dot} cx={on === null ? last.x : endX(on)} cy={on === null ? last.y : y1(days[on].end)} r={5} />
      </svg>
      {d && on !== null && (
        <div className={s.tip} style={on < days.length / 2 ? { left: endX(on) + 12 } : { right: width - endX(on) + 12 }}>
          <div>{day(d.date)}{d.live && (ko ? " (오늘, 지금까지)" : " (today so far)")}</div>
          <div><b>{out(d.out)}</b></div>
          <div><span>{held(d)}</span> <b>{n0(d.end)}</b></div>
        </div>
      )}
      <details className={s.days}>
        <summary>{ko ? "날짜별 숫자를 표로 보기" : "Show the daily numbers as a table"}</summary>
        <div>
          <table className={s.table}>
            <thead><tr><th>{ko ? "날짜 (한국 시간)" : "Day (KST)"}</th><th className={s.num}>{ko ? "빠져나간 ETH" : "ETH out"}</th><th className={s.num}>{ko ? "그날 끝에 남은 ETH" : "ETH at the end"}</th></tr></thead>
            <tbody>{[...days].reverse().map((p) => <tr key={p.date}><td>{day(p.date)}{p.live && (ko ? " (지금까지)" : " (so far)")}</td><td className={s.num}>{n0(p.out)}</td><td className={s.num}>{n0(p.end)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
