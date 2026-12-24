// /live/verex 의 서버가 Verex API 에서 읽는 것 (2026-12-20). 서버에서만 쓴다: 주소가 들어 있다.
// @verex/wallet 의 읽기 함수는 실패를 빈 목록으로 바꾼다. 그러면 "마켓이 없음"과 "Verex 가 꺼져 있음"이 같은 화면이 되므로 여기서 가른다.
import type { ApiConfig, GroupSeries, Market, MarketGroup, PricePoint, Trade } from "@verex/wallet/api";

const API = process.env.VEREX_API_URL ?? "http://127.0.0.1:4000";
const TIMEOUT_MS = 8_000;

/// Verex API 가 답하지 않았다. 화면은 이것을 잡아 "답하지 않습니다"를 보인다.
export class VerexDown extends Error {}

/// 없는 것(404)은 null, 답이 없거나 깨진 답은 VerexDown.
async function read<T>(path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as T;
  } catch {
    throw new VerexDown("Verex is not answering");
  }
}

const filter = (category?: string, q?: string) => {
  const p = new URLSearchParams();
  if (category && category !== "All") p.set("category", category);
  if (q) p.set("q", q);
  return p.size ? `?${p}` : "";
};
const slugOf = (s: string) => encodeURIComponent(s);

/// 그룹의 거래량은 API 가 주지 않는다. 속한 마켓의 것을 더한다.
const withVolume = (g: MarketGroup): MarketGroup => ({ ...g, volume: g.markets.reduce((a, m) => a + Number(m.volume), 0) });

/// `operator` 는 /config 에 있지만 @verex/wallet 의 타입에는 없다.
export const readConfig = () => read<ApiConfig & { operator?: string | null }>("/config");
export const readCategories = async () => (await read<{ categories: string[] }>("/categories"))?.categories ?? [];
export const readMarkets = async (category?: string, q?: string) =>
  (await read<{ markets: Market[] }>(`/markets${filter(category, q)}`))?.markets ?? [];
export const readGroups = async (category?: string, q?: string) =>
  ((await read<{ groups: MarketGroup[] }>(`/market-groups${filter(category, q)}`))?.groups ?? []).map(withVolume);
export const readMarket = (slug: string) => read<Market>(`/markets/${slugOf(slug)}`);
export const readHistory = async (slug: string) => (await read<{ points: PricePoint[] }>(`/markets/${slugOf(slug)}/history`))?.points ?? [];
export const readTrades = async (slug: string) => (await read<{ trades: Trade[] }>(`/markets/${slugOf(slug)}/trades`))?.trades ?? [];
export const readGroup = async (slug: string) => {
  const g = await read<MarketGroup>(`/market-groups/${slugOf(slug)}`);
  return g && withVolume(g);
};
export const readGroupHistory = async (slug: string) =>
  (await read<{ series: GroupSeries[] }>(`/market-groups/${slugOf(slug)}/history`))?.series ?? [];

/// 화면 하나가 읽는 것 전부. 하나라도 답이 없으면 "down".
export async function orDown<T>(load: Promise<T>): Promise<T | "down"> {
  try {
    return await load;
  } catch (e) {
    if (e instanceof VerexDown) return "down";
    throw e;
  }
}
