"use client";

// 거래소의 화면: 뉴욕 시간의 장 상태(토끼의 회중시계), 상장 종목, 시험용 시계 (2026-12-19).
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { STOCKS, newYork, nextChange, officialAt, replayQuote, sessionAt, sessionOf, type Session } from "@/lib/jyse";
import { LINE, REOPEN, WEEKENDS, hourLabel, type WeekendId } from "@/lib/weekend-data";
import styles from "./jyse.module.css";

const SESSION: Record<Session, Bi> = {
  pre: bi("Before hours", "장 시작 전"),
  regular: bi("Open", "정규장"),
  post: bi("After hours", "장 마감 후"),
  overnight: bi("Overnight", "야간"),
  weekend: bi("Weekend", "주말 휴장"),
};
const DAY: Bi[] = [bi("Sun", "일요일"), bi("Mon", "월요일"), bi("Tue", "화요일"), bi("Wed", "수요일"), bi("Thu", "목요일"), bi("Fri", "금요일"), bi("Sat", "토요일")];
const two = (n: number) => String(n).padStart(2, "0");
const usd = (n: number) => `$${n.toFixed(2)}`;

export default function Exchange({ start }: { start: number }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const [ms, setMs] = useState(start);
  useEffect(() => {
    setMs(Date.now());
    const id = setInterval(() => setMs(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const now = new Date(ms);
  const session = sessionAt(now);
  const { day, minute } = newYork(now);
  const next = nextChange(now);
  const wait = Math.ceil((next.at.getTime() - ms) / 60_000);
  const stamp = (d: Date) => { const n = newYork(d); return `${tx(DAY[n.day])} ${two(Math.floor(n.minute / 60))}:${two(n.minute % 60)}`; };

  return (
    <>
      <div className={styles.floor}>
        <section className="panel" style={{ margin: 0 }}>
          <Watch day={day} minute={minute} label={tx(SESSION[session])} time={stamp(now)} />
          <p className={styles.next}>
            {tx(SESSION[next.to])} {t("까지", "in")} <strong>{wait >= 60 ? t(`${Math.floor(wait / 60)}시간 ${wait % 60}분`, `${Math.floor(wait / 60)} h ${wait % 60} min`) : t(`${wait}분`, `${wait} min`)}</strong>
          </p>
          <ul className={styles.key}>
            {(Object.keys(SESSION) as Session[]).map((s) => <li key={s}><i className={styles[s]} aria-hidden />{tx(SESSION[s])}</li>)}
          </ul>
        </section>
        <section className="panel" style={{ margin: 0, minWidth: 0 }}>
          <h2>{t("상장 종목", "Listed stocks")}</h2>
          <table className={`jv-table ${styles.board}`}>
            <thead><tr><th>{t("종목", "Stock")}</th><th>{t("공식 가격", "Official price")}</th><th>{t("매겨진 시각 (뉴욕)", "Priced at (New York)")}</th></tr></thead>
            <tbody>
              {STOCKS.map((s) => {
                const q = officialAt(s, now);
                return (
                  <tr key={s.symbol}>
                    <td><strong>{s.symbol}</strong><span className="jv-sub">{tx(s.name)}</span></td>
                    <td className={styles.price}>{usd(q.price)}</td>
                    <td>{stamp(q.asOf)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="sub" style={{ fontSize: 13, margin: "12px 0 0" }}>
            {session === "weekend"
              ? t("주말이라 공식 가격이 금요일 20시의 값에 멈춰 있습니다. 일요일 20시에 다시 움직입니다.", "It is the weekend, so the official prices stand still at Friday 20:00. They move again on Sunday at 20:00.")
              : t("공식 가격은 금요일 20시에 멈췄다가 일요일 20시에 다시 움직입니다.", "The official prices stop on Friday at 20:00 and move again on Sunday at 20:00.")}
          </p>
        </section>
      </div>
      <TestClock />
    </>
  );
}

/// 24시간짜리 회중시계. 자정이 위, 정오가 아래. 테두리의 띠가 그날의 장 상태다.
function Watch({ day, minute, label, time }: { day: number; minute: number; label: string; time: string }) {
  const C = 110, R = 92;
  const point = (m: number, r: number) => { const a = (m / 1440) * 2 * Math.PI; return [C + r * Math.sin(a), C - r * Math.cos(a)].map((n) => n.toFixed(2)).join(" "); };
  const bands: { s: Session; from: number; to: number }[] = [];
  for (let m = 0; m < 1440; m += 30) {
    const s = sessionOf(day, m), last = bands[bands.length - 1];
    if (last?.s === s) last.to = m + 30; else bands.push({ s, from: m, to: m + 30 });
  }
  return (
    <svg viewBox="0 0 220 220" className={styles.watch} role="img" aria-label={`${time}, ${label}`}>
      {bands.map((b) => b.to - b.from === 1440
        ? <circle key={b.from} cx={C} cy={C} r={R} className={styles[b.s]} />
        : <path key={b.from} d={`M ${point(b.from + 3, R)} A ${R} ${R} 0 ${b.to - b.from > 720 ? 1 : 0} 1 ${point(b.to - 3, R)}`} className={styles[b.s]} />)}
      {[0, 6, 12, 18].map((h) => { const [x, y] = point(h * 60, R - 19).split(" "); return <text key={h} x={x} y={Number(y) + 4} textAnchor="middle" className={styles.hour}>{h}</text>; })}
      <path d={`M ${point(minute, R - 34)} L ${point(minute, R + 9)}`} className={styles.hand} />
      <text x={C} y={C - 2} textAnchor="middle" className={styles.now}>{label}</text>
      <text x={C} y={C + 18} textAnchor="middle" className={styles.hour}>{time}</text>
    </svg>
  );
}

function TestClock() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const [id, setId] = useState<WeekendId>("gap");
  const [hour, setHour] = useState(30);
  const w = WEEKENDS.find((x) => x.id === id)!;
  const q = replayQuote(id, hour)!;
  const url = `/api/jyse/quote?symbol=JAYX&weekend=${id}&hour=${hour}`;

  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <h2>{t("시험용 시계", "Test clock")}</h2>
      <p style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.6 }}>
        {t("주말 하나와 시각을 고르면, 그때 JYSE가 JAYX의 공식 가격을 얼마라고 답하는지 보입니다. ", "Pick a weekend and an hour to see what JYSE would answer for JAYX at that moment. ")}
        <Link href="/live/weekend">{t("Weekend Price 데모가 쓰는 가격과 같습니다.", "It is the price the Weekend Price demo uses.")}</Link>
      </p>
      <div className="jv-tabs" role="group" aria-label={t("주말 고르기", "Choose a weekend")}>
        {WEEKENDS.map((x) => <button key={x.id} type="button" className={`jv-tab${x.id === id ? " on" : ""}`} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{tx(x.name)}</button>)}
      </div>
      <label className={styles.slide}>
        <span>{tx(hourLabel(hour))}</span>
        <input type="range" min={0} max={REOPEN} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label={t("시각", "Hour")} aria-valuetext={tx(hourLabel(hour))} />
      </label>
      <dl className={styles.answer}>
        <div><dt>{t("JYSE 공식 가격", "JYSE official price")}</dt><dd>{usd(q.price)}</dd></div>
        <div><dt>{t("매겨진 시각", "Priced at")}</dt><dd>{tx(hourLabel(q.asOfHour))}</dd></div>
        <div><dt>{t("같은 시각의 토큰 가격", "The token at that hour")}</dt><dd>{usd(w.hours[hour].token)}</dd></div>
      </dl>
      <p className="sub" style={{ fontSize: 13, margin: "10px 0 0", overflowWrap: "anywhere" }}>
        {q.price <= LINE ? t("공식 가격이 대출의 청산 기준 $95 아래로 내려왔습니다. ", "The official price is now under the loan’s $95 liquidation line. ") : ""}
        {t("다른 코드는 이 주소로 같은 답을 받습니다: ", "Other code gets the same answer from ")}<a href={url}><code>{url}</code></a>
      </p>
    </section>
  );
}
