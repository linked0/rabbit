"use client";

// 가격 세 줄과 청산 기준선, 그 아래에 지금까지의 토큰 거래량. 두 그림이 같은 시각 축을 쓴다 (2026-12-19).
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { LINE, REOPEN, VOLUME_BAR, hourLabel, type Weekend } from "@/lib/weekend-data";
import type { Replay } from "@/lib/weekend-rules";
import styles from "./weekend.module.css";

export const COLORS = { official: "var(--text)", token: "var(--wk-token)", futures: "var(--wk-futures)" };

const W = 720, LEFT = 44, RIGHT = 128, TOP = 14, PRICE_H = 230, GAP = 44, VOL_H = 70, BOTTOM = 24;
const H = TOP + PRICE_H + GAP + VOL_H + BOTTOM;
const LOW = 91, HIGH = 102;
const x = (h: number) => LEFT + ((W - LEFT - RIGHT) * h) / REOPEN;
const y = (price: number) => TOP + PRICE_H * (1 - (price - LOW) / (HIGH - LOW));
const line = (points: [number, number][]) => points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");

export default function WeekendChart({ w, hour, onHour }: { w: Weekend & { results: Replay[] }; hour: number; onHour: (h: number) => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  let sum = 0;
  const traded = w.hours.map((h) => (sum += h.volume));
  const volTop = Math.max(sum, VOLUME_BAR * 1.25);
  const base = TOP + PRICE_H + GAP + VOL_H;
  const v = (amount: number) => base - (VOL_H * amount) / volTop;

  const series = (key: "token" | "futures") => line(w.hours.map((h, i) => [x(i), y(h[key])]));
  // 공식 가격은 금요일 값으로 멈춰 있다가 마지막 한 시각에 뛴다.
  const open = w.hours[REOPEN].official;
  const official = line([[x(0), y(w.hours[0].official)], [x(REOPEN), y(w.hours[0].official)], [x(REOPEN), y(open)]]);

  const follow = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const h = Math.round((((e.clientX - box.left) / box.width) * W - LEFT) / ((W - LEFT - RIGHT) / REOPEN));
    if (h >= 0 && h <= REOPEN) onHour(h);
  };
  const ended = x(REOPEN) + 10;

  return (
    <div className={styles.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" onPointerMove={follow} onPointerDown={follow}
        aria-label={t("주말 동안의 공식 가격, 토큰 가격, 선물 가격과 토큰 거래량", "Official, token and futures prices and the token's volume over the weekend")}>
        {[92, 94, 96, 98, 100].map((p) => (
          <g key={p}>
            <line x1={LEFT} x2={x(REOPEN)} y1={y(p)} y2={y(p)} className={styles.grid} />
            <text x={LEFT - 8} y={y(p) + 4} textAnchor="end" className={styles.tick}>${p}</text>
          </g>
        ))}
        <line x1={LEFT} x2={x(REOPEN)} y1={y(LINE)} y2={y(LINE)} className={styles.limit} />
        <text x={ended} y={y(LINE) + (open < 96 ? 18 : 4)} className={styles.tick}>{t("청산 기준 $95", "Liquidation $95")}</text>

        <path d={series("futures")} className={styles.line} stroke={COLORS.futures} />
        <path d={series("token")} className={styles.line} stroke={COLORS.token} />
        <path d={official} className={styles.line} stroke={COLORS.official} />
        <circle cx={x(REOPEN)} cy={y(open)} r={4.5} className={styles.dot} fill={COLORS.official} />
        <text x={ended} y={y(open) + (open < 96 ? -2 : 4)} className={styles.strong}>{t(`공식 $${open.toFixed(2)}`, `Official $${open.toFixed(2)}`)}</text>

        <text x={LEFT} y={TOP + PRICE_H + GAP - 10} className={styles.tick}>{t("지금까지 거래된 토큰", "Token traded so far")}</text>
        <line x1={LEFT} x2={x(REOPEN)} y1={base} y2={base} className={styles.grid} />
        <path d={`${line(traded.map((a, i) => [x(i), v(a)]))}L${x(REOPEN)} ${base}L${x(0)} ${base}Z`} fill={COLORS.token} opacity={0.12} />
        <path d={line(traded.map((a, i) => [x(i), v(a)]))} className={styles.line} stroke={COLORS.token} />
        <line x1={LEFT} x2={x(REOPEN)} y1={v(VOLUME_BAR)} y2={v(VOLUME_BAR)} className={styles.limit} />
        <text x={ended} y={v(VOLUME_BAR) + 4} className={styles.tick}>{t("거래량 기준 $1M", "Volume bar $1M")}</text>

        {[4, 16, 28, 40, 48].map((h) => (
          <text key={h} x={x(h)} y={H - 6} textAnchor="middle" className={styles.tick}>{pick(lang, hourLabel(h).ko, hourLabel(h).en)}</text>
        ))}

        <line x1={x(hour)} x2={x(hour)} y1={TOP} y2={base} className={styles.cursor} />
        <circle cx={x(hour)} cy={y(w.hours[hour].futures)} r={4.5} className={styles.dot} fill={COLORS.futures} />
        <circle cx={x(hour)} cy={y(w.hours[hour].token)} r={4.5} className={styles.dot} fill={COLORS.token} />
      </svg>
    </div>
  );
}
