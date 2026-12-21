import Link from "next/link";
import { notFound } from "next/navigation";
import { pick } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { orDown, readGroup, readGroupHistory } from "@/lib/verex-read";
import { categoryName, intlOf, verexWords } from "@/lib/verex-words";
import { Down } from "../../_ui/bits";
import { dayOf, usd } from "../../_ui/format";
import GroupView from "../../_ui/GroupView";
import PriceChart from "../../_ui/PriceChart";
import s from "../../_ui/verex.module.css";

export const dynamic = "force-dynamic";

/// 차트에 그리는 답의 수. 색이 다섯이다.
const DRAWN = 5;

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const g = await orDown(readGroup(params.slug));
  return g && g !== "down" ? { title: g.title } : {};
}

export default async function GroupPage({ params }: { params: { slug: string } }) {
  const lang = getLang();
  const t = verexWords(lang);
  const data = await orDown(Promise.all([readGroup(params.slug), readGroupHistory(params.slug)]));
  if (data === "down") return <Down />;
  const [group, history] = data;
  if (!group) notFound();
  const winner = group.markets.find((m) => m.id === group.resolvedMarketId);
  // API 는 확률이 높은 순서로 준다. 앞의 다섯을 그리되 색은 이름 순서로 정한다: 순위가 뒤바뀌어도 같은 답이 같은 색에 남는다.
  const drawn = history.slice(0, DRAWN);
  const slots = Object.fromEntries(drawn.map((x) => x.slug).sort().map((slug, i) => [slug, i]));

  return (
    <>
      <Link className={s.back} href="/live/verex">← {t("market.allMarkets")}</Link>
      <h1 className={s.title}>{group.title}</h1>
      <div className={s.meta}>
        <span className={s.badge}>{categoryName(group.category, t)}</span>
        <span>{pick(lang, `선택지 ${group.markets.length}개`, `${group.markets.length} outcomes`)}</span>
        {group.status === "RESOLVED" && <span className={`${s.badge} ${s.badgeYes}`}>{t("market.resolvedLabel")} {winner?.groupLabel ?? "?"}</span>}
        <span>{t("market.volume")} {usd(group.volume)}</span>
        {group.closesAt && <span>{t("market.closes", { date: dayOf(group.closesAt, intlOf(lang)) })}</span>}
      </div>
      <GroupView group={group} slots={slots}>
        <section className="panel" data-verex-chart>
          <PriceChart series={drawn.map((x) => ({ key: x.slug, label: x.label, slot: slots[x.slug], points: x.points }))} more={history.length - drawn.length} height={260} />
        </section>
      </GroupView>
      {group.description && (
        <section className="panel" style={{ marginTop: 16 }}>
          <h2>{t("market.rules")}</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65 }}>{group.description}</p>
          <p className={s.fine}>{pick(lang, "선택지 하나하나가 체인 위의 예/아니오 마켓입니다.", "Each outcome is its own Yes or No market on the chain.")}</p>
        </section>
      )}
    </>
  );
}
