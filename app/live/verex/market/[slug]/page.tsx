import Link from "next/link";
import { notFound } from "next/navigation";
import { getLang } from "@/lib/lang";
import { orDown, readHistory, readMarket, readTrades } from "@/lib/verex-read";
import { categoryName, intlOf, verexWords } from "@/lib/verex-words";
import { Down, When } from "../../_ui/bits";
import Book from "../../_ui/Book";
import { cents, chanceOf, dayOf, pct, usd, winnerOf } from "../../_ui/format";
import Oracle from "../../_ui/Oracle";
import PriceChart from "../../_ui/PriceChart";
import Resolve from "../../_ui/Resolve";
import TradePanel from "../../_ui/TradePanel";
import s from "../../_ui/verex.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const m = await orDown(readMarket(params.slug));
  return m && m !== "down" ? { title: m.title } : {};
}

export default async function MarketPage({ params }: { params: { slug: string } }) {
  const lang = getLang();
  const t = verexWords(lang);
  const market = await orDown(readMarket(params.slug));
  if (market === null) notFound();
  const more = market === "down" ? "down" : await orDown(Promise.all([readHistory(market.slug), readTrades(market.slug)]));
  if (market === "down" || more === "down") return <Down />;
  const [points, trades] = more;
  const resolved = market.status === "RESOLVED";
  const winner = winnerOf(market);

  return (
    <>
      <Link className={s.back} href={market.group ? `/live/verex/group/${market.group.slug}` : "/live/verex"}>← {market.group ? market.group.title : t("market.allMarkets")}</Link>
      <h1 className={s.title}>{market.title}</h1>
      <div className={s.meta}>
        <span className={s.badge}>{categoryName(market.category, t)}</span>
        {resolved && <span className={`${s.badge} ${winner?.label === "No" ? s.badgeNo : winner ? s.badgeYes : ""}`}>{t("market.resolvedLabel")} {winner?.label ?? t("market.split")}</span>}
        <span>{t("market.volume")} {usd(market.volume)}</span>
        {market.closesAt && <span>{t("market.closes", { date: dayOf(market.closesAt, intlOf(lang)) })}</span>}
      </div>
      <div className={s.two}>
        <div style={{ display: "grid", gap: 16 }}>
          <section className="panel" data-verex-chart>
            <p style={{ margin: "0 0 10px" }}><span className={s.pctBig} style={{ fontSize: 28 }}>{pct(chanceOf(market))}%</span> <span className={s.muted}>{t("market.yesChance")}</span></p>
            <PriceChart series={[{ key: market.slug, label: "Yes", slot: 0, points }]} />
          </section>
          {market.oracleType === "UMA" && <Oracle slug={market.slug} resolved={resolved} />}
          {market.description && (
            <section className="panel">
              <h2>{t("market.rules")}</h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65 }}>{market.description}</p>
              <p className={s.fine}>{t("market.condition")}: <span className={s.mono}>{market.conditionId}</span></p>
            </section>
          )}
          <section className="panel" data-verex-trades>
            <h2>{t("market.recentActivity")}</h2>
            {trades.length === 0 ? <p className={s.fine} style={{ margin: 0 }}>{t("market.noTrades")}</p> : (
              <ul className={s.rows}>
                {trades.map((r) => (
                  <li key={r.id}>
                    <span className={s.mono}>{r.user.slice(0, 6)}…{r.user.slice(-4)}</span>
                    <span className={s.grow}>
                      <span className={r.side === "BUY" ? s.yesText : r.side === "SELL" ? s.noText : undefined}>
                        {t(r.side === "BUY" ? "market.tradeBought" : r.side === "SELL" ? "market.tradeSold" : "market.tradeRedeemed", { amount: Number(r.tokenAmount).toFixed(1), outcome: r.outcome.label })}
                      </span>{" "}
                      <span className={`${s.muted} ${s.num}`}>@ {cents(r.price)}</span>
                    </span>
                    <span className={s.muted}><When at={r.createdAt} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className={s.aside} style={{ display: "grid", gap: 16 }}>
          <Resolve market={market} />
          <TradePanel market={market} />
          {market.status === "OPEN" && <Book slug={market.slug} />}
        </aside>
      </div>
    </>
  );
}
