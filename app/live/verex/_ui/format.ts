// 서버 화면과 브라우저 화면이 함께 쓰는 표기 (2026-12-20).
import type { Market, Outcome } from "@verex/wallet/api";

export { cents, pct, usd } from "@verex/wallet/api";

/// 마감일은 날짜만. 서버와 브라우저가 같은 날을 그리도록 UTC 로 적는다.
export const dayOf = (iso: string, intl: string) =>
  new Date(iso).toLocaleDateString(intl, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const money = (v: number, intl: string) => `$${v.toLocaleString(intl, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/// 부호가 붙은 금액. 반올림해서 0 이면 부호도 색도 없다.
const isZero = (v: number) => Math.abs(v) < 0.005;
export const signedMoney = (v: number, intl: string) => `${isZero(v) ? "" : v > 0 ? "+" : "−"}${money(Math.abs(v), intl)}`;
export const signOf = (v: number) => (isZero(v) ? 0 : v > 0 ? 1 : -1);

export const sideOf = (m: Market, label: "Yes" | "No"): Outcome | undefined => m.outcomes.find((o) => o.label === label);
/// 지금 확률. 그룹의 마켓은 호가의 중심(quoteCenter)이 더 새 값이다.
export const chanceOf = (m: Market) => Number(m.quoteCenter ?? sideOf(m, "Yes")?.price ?? 0);
export const byChance = (markets: Market[]) => [...markets].sort((a, b) => chanceOf(b) - chanceOf(a));
/// 결과가 났다면 이긴 쪽. UMA 가 "판정 불가"로 끝낸 마켓은 이긴 쪽이 없고 양쪽이 50센트씩 받는다.
export const winnerOf = (m: Market) => m.outcomes.find((o) => Number(o.price) === 1);
/// 마감이 지났지만 결과는 아직인 마켓. 거래만 닫혀 있다.
export const tradingClosed = (m: Market) => m.status === "OPEN" && !!m.closesAt && new Date(m.closesAt).getTime() <= Date.now();

/// 화면에 놓는 순서. API 는 알파벳 순서로 준다.
const CATEGORY_ORDER = ["Politics", "Sports", "Crypto", "Economics", "Tech & Science", "Climate", "Culture"];
const rank = (c: string) => (CATEGORY_ORDER.indexOf(c) + 1 || CATEGORY_ORDER.length + 1);
export const sortCategories = (all: string[]) => [...all].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
