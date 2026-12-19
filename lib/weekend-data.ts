// Weekend Price 데모의 가격 피드 — 전부 지어낸 숫자다 (2026-12-19).
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md E부. 모양만 실제 시험 글의 사례를 본떴다.
// 가상의 주식 JAYX 하나, 뉴욕 시간 금요일 20시(0)부터 일요일 20시(48)까지 한 시간씩. 48시에 공식 가격이 다시 움직인다.
import { bi, type Bi } from "./demo-scenarios";

export const FRIDAY_CLOSE = 100;
/// 담보 가격이 이 값 이하가 되면 대출을 청산한다: 금요일 종가보다 5% 아래.
export const LINE = 95;
export const REOPEN = 48;
/// 주말에 이만큼 거래된 뒤에야 토큰 가격으로 청산한다. 주말 전체 거래량은 미리 알 수 없으므로 "지금까지 거래된 양"으로 잰다.
export const VOLUME_BAR = 1_000_000;

/// volume 은 그 한 시간 동안 거래된 토큰의 달러 금액이다.
export type Hour = { official: number; token: number; futures: number; volume: number };
export type WeekendId = "calm" | "drop" | "gap" | "thin";
export type Weekend = { id: WeekendId; name: Bi; story: Bi; hours: Hour[] };

type Anchor = [hour: number, price: number];

/// 찍어 둔 시각 사이를 곧게 잇고 조금 흔든다. 찍어 둔 시각의 값은 그대로 둔다.
function at(anchors: Anchor[], h: number): number {
  const next = anchors.findIndex(([t]) => t >= h);
  const [t1, p1] = anchors[next];
  if (t1 === h) return p1;
  const [t0, p0] = anchors[next - 1];
  const wobble = (((h * 7) % 5) - 2) * 0.06;
  return Math.round((p0 + ((p1 - p0) * (h - t0)) / (t1 - t0) + wobble) * 100) / 100;
}

/// busy: 거래가 몰린 시간의 거래량. 나머지 시간은 usual 을 조금씩 흔든다.
function hours(token: Anchor[], futures: Anchor[], open: number, usual: number, busy: Record<number, number> = {}): Hour[] {
  return Array.from({ length: REOPEN + 1 }, (_, h) => ({
    official: h < REOPEN ? FRIDAY_CLOSE : open,
    token: at(token, h),
    futures: at(futures, h),
    volume: busy[h] ?? usual * (0.8 + ((h * 3) % 5) * 0.1),
  }));
}

export const WEEKENDS: Weekend[] = [
  {
    id: "calm",
    name: bi("Calm weekend", "조용한 주말"),
    story: bi("Nothing happens. All three prices stay within 1% of Friday's close.", "아무 일도 없습니다. 세 가격 모두 금요일 종가에서 1% 안에 머뭅니다."),
    hours: hours([[0, 100], [10, 100.8], [22, 99.3], [36, 100.7], [48, 100.5]], [[0, 100], [12, 100.4], [24, 99.7], [48, 100.4]], 100.4, 60_000),
  },
  {
    id: "drop",
    name: bi("One-hour drop", "한 시간짜리 하락"),
    story: bi("One big sale pushes the token down 6.7% on Sunday morning. An hour later it is back. The futures hardly move.", "일요일 아침에 큰 매도 하나가 토큰을 6.7% 끌어내립니다. 한 시간 뒤 제자리로 돌아오고, 선물은 거의 움직이지 않습니다."),
    hours: hours([[0, 100], [12, 99.6], [30, 100.3], [38, 100.1], [39, 93.3], [40, 100], [48, 100.3]], [[0, 100], [38, 100.1], [39, 99.8], [48, 100.2]], 100.2, 50_000, { 39: 400_000 }),
  },
  {
    id: "gap",
    name: bi("Real gap", "진짜 갭"),
    story: bi("Bad news comes out on Saturday afternoon. The token and the futures both fall, and the official price reopens 5% lower.", "토요일 오후에 나쁜 소식이 나옵니다. 토큰과 선물이 함께 내리고, 공식 가격도 5% 낮게 다시 시작합니다."),
    hours: hours(
      [[0, 100], [20, 99.9], [21, 96.2], [22, 94.4], [26, 93.8], [36, 94.2], [48, 94.5]],
      [[0, 100], [20, 100], [21, 98.1], [22, 96], [23, 94.7], [30, 94.3], [48, 94.8]],
      94.8, 60_000, { 21: 350_000, 22: 420_000, 23: 260_000 },
    ),
  },
  {
    id: "thin",
    name: bi("Thin token", "거래가 적은 토큰"),
    story: bi("Very little trades. One seller is enough to hold the token down for nine hours on Sunday morning. The futures stay calm.", "거래가 아주 적습니다. 매도자 한 명이 일요일 새벽부터 아홉 시간 동안 토큰 가격을 눌러 놓습니다. 선물은 조용합니다."),
    hours: hours([[0, 100], [29, 99.8], [30, 93.6], [33, 92.4], [38, 94.6], [39, 97.5], [42, 99.4], [48, 100]], [[0, 100], [24, 100.2], [48, 100.1]], 100.1, 6_000),
  },
];

const DAYS = [bi("Fri", "금요일"), bi("Sat", "토요일"), bi("Sun", "일요일")];
/// 22 → "Sat 18:00" / "토요일 18시"
export function hourLabel(h: number): Bi {
  const day = DAYS[Math.floor((h + 20) / 24)];
  const hour = (h + 20) % 24;
  return bi(`${day.en} ${String(hour).padStart(2, "0")}:00`, `${day.ko} ${hour}시`);
}
