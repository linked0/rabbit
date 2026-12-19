// JYSE — 지어낸 증권거래소 (2026-12-19, jay: "you can fake nyse site for test", "the site can be shown in top menu").
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md G부. 이름과 모양은 우리 것이다: 공개 사이트라 진짜 거래소로 보이면 안 된다.
// 장의 상태와 공식 가격을 시각 하나로 계산한다. 저장하는 것도, 거래하는 일도 없다. 실제 휴장일은 넣지 않았다.
import { bi, type Bi } from "./demo-scenarios";
import { FRIDAY_CLOSE, REOPEN, WEEKENDS } from "./weekend-data";

export type Stock = { symbol: string; name: Bi; base: number };
export const STOCKS: Stock[] = [
  { symbol: "JAYX", name: bi("Jayverse Works", "제이버스 웍스"), base: FRIDAY_CLOSE }, // Weekend Price 데모의 담보
  { symbol: "CARRT", name: bi("Golden Carrot Foods", "황금당근식품"), base: 42 },
  { symbol: "RHOLE", name: bi("Rabbit Hole Mining", "토끼굴광업"), base: 17.5 },
  { symbol: "TEAPT", name: bi("Teapot Airlines", "찻주전자항공"), base: 268 },
];

export type Session = "pre" | "regular" | "post" | "overnight" | "weekend";
const HOUR = 3_600_000;
const HALF = HOUR / 2;

const NY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/// 뉴욕의 요일(일요일 0)과 자정부터의 분. 서머타임은 Intl 이 처리한다.
export function newYork(t: Date): { day: number; minute: number } {
  const p = Object.fromEntries(NY.formatToParts(t).map((x) => [x.type, x.value]));
  return { day: WEEK.indexOf(p.weekday), minute: Number(p.hour) * 60 + Number(p.minute) };
}

export function sessionOf(day: number, minute: number): Session {
  const evening = minute >= 20 * 60;
  if (day === 6 || (day === 5 && evening) || (day === 0 && !evening)) return "weekend";
  if (evening || minute < 4 * 60) return "overnight";
  if (minute < 9 * 60 + 30) return "pre";
  return minute < 16 * 60 ? "regular" : "post";
}
export function sessionAt(t: Date): Session {
  const { day, minute } = newYork(t);
  return sessionOf(day, minute);
}

/// 장의 상태가 다음에 바뀌는 시각. 경계는 모두 정시나 30분이다.
export function nextChange(t: Date): { at: Date; to: Session } {
  const now = sessionAt(t);
  let ms = (Math.floor(t.getTime() / HALF) + 1) * HALF;
  while (sessionAt(new Date(ms)) === now) ms += HALF;
  return { at: new Date(ms), to: sessionAt(new Date(ms)) };
}

/// 시각만으로 정해지는 가짜 움직임. 기준값에서 2.4% 넘게 벗어나지 않는다.
function moving({ base, symbol }: Stock, t: number): number {
  const m = Math.floor(t / 60_000);
  const seed = symbol.charCodeAt(0);
  const wave = 0.012 * Math.sin(m / 97 + seed) + 0.008 * Math.sin(m / 31 + seed * 2) + 0.004 * Math.sin(m / 7 + seed * 3);
  return Math.round(base * (1 + wave) * 100) / 100;
}

/// 그 시각의 공식 가격과, 그 가격이 매겨진 시각. 주말에는 금요일 20시의 마지막 가격에 멈춰 있다.
export function officialAt(stock: Stock, t: Date): { price: number; asOf: Date } {
  if (sessionAt(t) !== "weekend") return { price: moving(stock, t.getTime()), asOf: t };
  let ms = Math.floor(t.getTime() / HOUR) * HOUR;
  while (sessionAt(new Date(ms - HOUR)) === "weekend") ms -= HOUR;
  return { price: moving(stock, ms - 1), asOf: new Date(ms) };
}

/// 시험용 시계: Weekend Price 의 주말 하나를 골라, 그 시각에 JAYX 의 공식 가격이 얼마였는지. 없는 주말이나 시각이면 null.
export function replayQuote(weekend: string, hour: number): { price: number; session: Session; asOfHour: number } | null {
  const now = WEEKENDS.find((w) => w.id === weekend)?.hours[hour];
  if (!now) return null;
  return { price: now.official, session: hour < REOPEN ? "weekend" : "overnight", asOfHour: hour < REOPEN ? 0 : hour };
}
