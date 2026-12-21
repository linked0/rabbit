"use client";

// 확률의 움직임 (2026-12-20). 선 하나(마켓) 또는 다섯까지(그룹). 가격은 다음 거래까지 그대로이므로 계단으로 긋는다.
// 색은 series 의 순서가 아니라 부르는 쪽이 정한 slot 을 따른다: 순위가 바뀌어도 같은 답은 같은 색이다.
import * as React from "react";
import type { PricePoint } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import s from "./verex.module.css";

export type Series = { key: string; label: string; slot: number; points: PricePoint[] };

const M = { top: 10, right: 12, bottom: 24, left: 38 };
const TABLE_ROWS = 20;

export default function PriceChart({ series, height = 240, more = 0 }: { series: Series[]; height?: number; more?: number }) {
  const { p, intl } = useVerex();
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const [hover, setHover] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const lines = React.useMemo(
    () => series.map((x) => ({ ...x, at: x.points.map((q) => ({ t: new Date(q.at).getTime(), v: Number(q.price) * 100 })) })).filter((x) => x.at.length > 0),
    [series],
  );
  const times = React.useMemo(() => [...new Set(lines.flatMap((x) => x.at.map((q) => q.t)))].sort((a, b) => a - b), [lines]);
  if (times.length < 2) {
    return <p className={s.muted} style={{ margin: 0, padding: "24px 0", textAlign: "center", fontSize: 13.5 }}>{p("아직 그릴 만큼 거래가 쌓이지 않았습니다.", "Not enough trades to draw yet.")}</p>;
  }

  const [t0, t1] = [times[0], times[times.length - 1]];
  const w = Math.max(0, width - M.left - M.right);
  const h = height - M.top - M.bottom;
  const x = (t: number) => M.left + ((t - t0) / (t1 - t0)) * w;
  const y = (v: number) => M.top + (1 - v / 100) * h;
  const path = (at: { t: number; v: number }[]) =>
    at.map((q, i) => (i ? `H${x(q.t).toFixed(1)}V${y(q.v).toFixed(1)}` : `M${x(q.t).toFixed(1)} ${y(q.v).toFixed(1)}`)).join("") + `H${x(t1).toFixed(1)}`;
  // 이틀이 안 되는 차트는 날짜가 모두 같으므로 시각을 적는다.
  const tick = (t: number) => new Date(t).toLocaleString(intl, t1 - t0 < 2 * 86_400_000 ? { hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric" });
  const moment = (t: number) => new Date(t).toLocaleString(intl, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  /// 그 시각의 값: 그때까지의 마지막 거래.
  const valueAt = (at: { t: number; v: number }[], t: number) => at.findLast((q) => q.t <= t)?.v;
  const ticks = Array.from({ length: width < 480 ? 3 : 5 }, (_, i, a = width < 480 ? 2 : 4) => t0 + ((t1 - t0) * i) / a);

  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const left = e.currentTarget.getBoundingClientRect().left;
    const t = t0 + ((e.clientX - left - M.left) / w) * (t1 - t0);
    // 가장 가까운 거래의 시각에 붙는다.
    setHover(times.reduce((best, q) => (Math.abs(q - t) < Math.abs(best - t) ? q : best), times[0]));
  };
  const shown = hover === null ? [] : lines.map((l) => ({ l, v: valueAt(l.at, hover) })).filter((r): r is { l: (typeof lines)[number]; v: number } => r.v !== undefined).sort((a, b) => b.v - a.v);
  const color = (slot: number) => `var(--s${slot + 1})`;
  const rows = times.slice(-TABLE_ROWS).reverse();

  return (
    <div>
      <div className={s.chart} ref={box} style={{ height }}>
        {width > 0 && (
          <svg
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={p(`${lines.map((l) => l.label).join(", ")} 확률의 움직임. 값은 아래 표에 있습니다.`, `Chance over time for ${lines.map((l) => l.label).join(", ")}. The values are in the table below.`)}
            style={{ touchAction: "pan-y" }}
            onPointerMove={point}
            onPointerDown={point}
            onPointerLeave={() => setHover(null)}
          >
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} className={s.gridLine} />
                <text x={M.left - 8} y={y(v) + 4} textAnchor="end">{v}%</text>
              </g>
            ))}
            {ticks.map((t, i) => (
              <text key={i} x={x(t)} y={height - 6} textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"}>{i > 0 && tick(t) === tick(ticks[i - 1]) ? "" : tick(t)}</text>
            ))}
            {lines.length === 1 && <path d={`${path(lines[0].at)}V${y(0)}H${x(t0)}Z`} fill={color(lines[0].slot)} opacity={0.1} />}
            {lines.map((l) => <path key={l.key} d={path(l.at)} fill="none" stroke={color(l.slot)} strokeWidth={2} strokeLinejoin="round" />)}
            {hover !== null && (
              <>
                <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + h} className={s.cross} />
                {shown.map(({ l, v }) => <circle key={l.key} cx={x(hover)} cy={y(v)} r={4} fill={color(l.slot)} stroke="var(--panel)" strokeWidth={2} />)}
              </>
            )}
          </svg>
        )}
        {hover !== null && (
          <div className={s.tip} style={x(hover) > width / 2 ? { right: width - x(hover) + 10 } : { left: x(hover) + 10 }}>
            <div className={s.muted}>{moment(hover)}</div>
            {shown.map(({ l, v }) => <div key={l.key}><i className={s.dot} style={{ background: color(l.slot) }} />{l.label}<b>{Math.round(v)}%</b></div>)}
          </div>
        )}
      </div>
      {lines.length > 1 && (
        <div className={s.legend}>
          {lines.map((l) => <span key={l.key}><i className={s.dot} style={{ background: color(l.slot) }} />{l.label}</span>)}
          {more > 0 && <span>{p(`외 ${more}개`, `+${more} more`)}</span>}
        </div>
      )}
      <details className={s.fold}>
        <summary>{p("표로 보기", "View as a table")}</summary>
        <div>
          {width > 0 && (
            <table>
              <thead><tr><th>{p("시각", "Time")}</th>{lines.map((l) => <th key={l.key}>{l.label}</th>)}</tr></thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t}><td>{moment(t)}</td>{lines.map((l) => <td key={l.key}>{valueAt(l.at, t) === undefined ? "—" : `${Math.round(valueAt(l.at, t)!)}%`}</td>)}</tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </details>
    </div>
  );
}
