import Link from "next/link";
import type { Market, MarketGroup } from "@verex/wallet/api";
import { pick, type Lang } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { orDown, readCategories, readGroups, readHistory, readMarkets } from "@/lib/verex-read";
import { VEREX_SCENARIOS, VEREX_SCENARIO_NOTE } from "@/lib/verex-scenarios";
import { categoryName, intlOf, verexWords } from "@/lib/verex-words";
import DemoScenarios from "../_demo/DemoScenarios";
import { Down } from "./_ui/bits";
import { byChance, cents, chanceOf, dayOf, pct, sideOf, sortCategories, tradingClosed, usd, winnerOf } from "./_ui/format";
import PriceChart from "./_ui/PriceChart";
import s from "./_ui/verex.module.css";

export const dynamic = "force-dynamic";

type Query = { category?: string; q?: string };
const HOME = "/live/verex";

export default async function VerexHome({ searchParams }: { searchParams: Query }) {
  const lang = getLang();
  const t = verexWords(lang);
  const category = searchParams.category || "All";
  const q = searchParams.q?.trim() || undefined;
  const data = await orDown(load(category, q));

  return (
    <div className="jv-wrap">
      <div>
        {data === "down" ? <Down /> : (
          <>
            <div className={s.filters}>
              <nav className={s.chips} aria-label={t("home.categoriesLabel")}>
                {["All", ...sortCategories(data.categories)].map((c) => (
                  <Link key={c} href={c === "All" ? HOME : `${HOME}?category=${encodeURIComponent(c)}`} aria-current={c === category && !q ? "page" : undefined}>
                    {categoryName(c, t)}
                  </Link>
                ))}
              </nav>
              <form action={HOME}><input type="search" name="q" defaultValue={q} placeholder={pick(lang, "마켓 찾기", "Search markets")} aria-label={pick(lang, "마켓 찾기", "Search markets")} /></form>
            </div>
            {q && <p className={s.meta}>{t(data.total === 1 ? "home.resultFor" : "home.resultsFor", { count: data.total, q })} <Link href={HOME}>{pick(lang, "지우기", "Clear")}</Link></p>}
            {data.total === 0 && <p className="panel" style={{ textAlign: "center" }}>{t("home.noMarkets")}</p>}
            {data.featured && <Featured market={data.featured} points={data.points} lang={lang} />}
            <div className={s.cards}>
              {data.grid.map((x) => ("markets" in x ? <GroupCard key={x.id} group={x} lang={lang} /> : <MarketCard key={x.id} market={x} lang={lang} />))}
            </div>
          </>
        )}
      </div>
      <DemoScenarios scenarios={VEREX_SCENARIOS} note={VEREX_SCENARIO_NOTE} />
    </div>
  );
}

async function load(category: string, q?: string) {
  const [markets, groups, categories] = await Promise.all([readMarkets(category, q), readGroups(category, q), readCategories()]);
  // 크게 보이는 것은 아직 거래되는 마켓 중 거래량이 가장 많은 것. 묶음과 마켓은 거래량 순서로 섞는다.
  const featured = q ? undefined : markets.find((m) => m.status === "OPEN" && !tradingClosed(m)) ?? markets[0];
  const points = featured ? await readHistory(featured.slug) : [];
  const grid: (Market | MarketGroup)[] = [...groups, ...markets.filter((m) => m !== featured)].sort((a, b) => Number(b.volume) - Number(a.volume));
  return { categories, featured, points, grid, total: markets.length + groups.length };
}

/// 카드 아래의 한 줄: 분류, 거래량, 마감.
function Foot({ item, lang }: { item: Market | MarketGroup; lang: Lang }) {
  const t = verexWords(lang);
  return (
    <div className={s.cardFoot}>
      <span>{categoryName(item.category, t)}</span>
      <span>{t("home.volume")} {usd(item.volume)}</span>
      {item.closesAt && <span>{"outcomes" in item && tradingClosed(item) ? pick(lang, "거래 마감, 결과 대기", "Closed, awaiting result") : t("home.closes", { date: dayOf(item.closesAt, intlOf(lang)) })}</span>}
    </div>
  );
}

function Featured({ market, points, lang }: { market: Market; points: Awaited<ReturnType<typeof readHistory>>; lang: Lang }) {
  const t = verexWords(lang);
  return (
    <section className="panel" style={{ marginBottom: 14 }}>
      <div className={s.cardTop} style={{ marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <span className={s.badge}>{t("home.featured")}</span>
          <h2 style={{ fontSize: 19, margin: "6px 0 0" }}><Link href={`${HOME}/market/${market.slug}`}>{market.title}</Link></h2>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className={s.pctBig} style={{ fontSize: 28 }}>{pct(chanceOf(market))}%</div>
          <div className={s.muted} style={{ fontSize: 12 }}>{t("home.yesChance")}</div>
        </div>
      </div>
      <PriceChart series={[{ key: market.slug, label: "Yes", slot: 0, points }]} height={200} />
      <div style={{ marginTop: 12 }}><Foot item={market} lang={lang} /></div>
    </section>
  );
}

function MarketCard({ market, lang }: { market: Market; lang: Lang }) {
  const t = verexWords(lang);
  const winner = market.status === "RESOLVED" ? (winnerOf(market)?.label ?? t("market.split")) : null;
  const chance = pct(chanceOf(market));
  return (
    <Link href={`${HOME}/market/${market.slug}`} className={s.card}>
      <div className={s.cardTop}><h3>{market.title}</h3>{!winner && <span className={s.pctBig}>{chance}%</span>}</div>
      {winner ? <div className={winner === "No" ? s.no : s.yes}>{t("market.resolvedLabel")} {winner}</div> : (
        <>
          <div className={s.meter}><i style={{ width: `${chance}%` }} /></div>
          <div className={s.yn}>
            <span className={s.yes}>Yes {cents(sideOf(market, "Yes")?.price ?? 0)}</span>
            <span className={s.no}>No {cents(sideOf(market, "No")?.price ?? 0)}</span>
          </div>
        </>
      )}
      <Foot item={market} lang={lang} />
    </Link>
  );
}

function GroupCard({ group, lang }: { group: MarketGroup; lang: Lang }) {
  const t = verexWords(lang);
  const members = byChance(group.markets);
  const winner = members.find((m) => m.id === group.resolvedMarketId);
  return (
    <Link href={`${HOME}/group/${group.slug}`} className={s.card}>
      <div className={s.cardTop}><h3>{group.title}</h3><span className={s.badge}>{pick(lang, `선택지 ${members.length}개`, `${members.length} outcomes`)}</span></div>
      {winner ? <div className={s.yes}>{t("market.resolvedLabel")} {winner.groupLabel}</div> : (
        <div style={{ display: "grid", gap: 6 }}>
          {members.slice(0, 3).map((m) => (
            <div key={m.id} className={s.optRow}>
              <span>{m.groupLabel}</span>
              <span className={s.meter}><i style={{ width: `${pct(chanceOf(m))}%` }} /></span>
              <span>{pct(chanceOf(m))}%</span>
            </div>
          ))}
          {members.length > 3 && <span className={s.muted} style={{ fontSize: 12 }}>{pick(lang, `외 ${members.length - 3}개`, `+${members.length - 3} more`)}</span>}
        </div>
      )}
      <Foot item={group} lang={lang} />
    </Link>
  );
}
