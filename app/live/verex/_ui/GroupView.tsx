"use client";

// 여러 답 중 하나를 고르는 묶음의 몸통 (2026-12-20): 왼쪽에 답들, 오른쪽에 고른 답의 거래판과 호가창.
import * as React from "react";
import Link from "next/link";
import type { MarketGroup } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import Book from "./Book";
import Resolve from "./Resolve";
import TradePanel from "./TradePanel";
import { byChance, cents, chanceOf, pct, sideOf } from "./format";
import s from "./verex.module.css";

/// slots: 마켓 slug → 차트의 색 번호. 차트에 없는 답은 빈 점이다.
export default function GroupView({ group, slots, children }: { group: MarketGroup; slots: Record<string, number>; children: React.ReactNode }) {
  const { t, p } = useVerex();
  const members = byChance(group.markets);
  const [slug, setSlug] = React.useState(members[0]?.slug ?? "");
  const selected = members.find((m) => m.slug === slug) ?? members[0];
  const over = group.status === "RESOLVED";

  return (
    <div className={s.two}>
      <div style={{ display: "grid", gap: 16 }}>
        {children}
        <section className="panel">
          <h2>{t("group.outcomes")}</h2>
          {members.map((m) => (
            <button key={m.id} type="button" className={s.outcome} aria-pressed={m.slug === selected?.slug} onClick={() => setSlug(m.slug)}>
              <i className={s.dot} style={slots[m.slug] === undefined ? { border: "1px solid var(--border)" } : { background: `var(--s${slots[m.slug] + 1})` }} />
              <span className={s.grow}>{m.groupLabel}{over && m.id === group.resolvedMarketId && <strong className={s.yesText}> ✓ {t("group.winnerBadge")}</strong>}</span>
              <span className={s.pctBig} style={{ fontSize: 17 }}>{pct(chanceOf(m))}%</span>
              {!over && (
                <span className={s.hidePhone} style={{ display: "flex", gap: 6 }}>
                  <span className={s.yes}>Yes {cents(sideOf(m, "Yes")?.price ?? 0)}</span>
                  <span className={s.no}>No {cents(sideOf(m, "No")?.price ?? 0)}</span>
                </span>
              )}
            </button>
          ))}
        </section>
      </div>
      <aside className={s.aside} style={{ display: "grid", gap: 16 }}>
        {selected && <Resolve market={selected} />}
        {over ? (
          <section className="panel">
            <h2>✓ {t("group.resolvedTitle")}</h2>
            <p style={{ margin: 0, fontSize: 14 }}>{t("group.winnerLabel")}: <strong className={s.yesText}>{members.find((m) => m.id === group.resolvedMarketId)?.groupLabel ?? "—"}</strong></p>
            <p className={s.fine}>{t("group.payoutPre")}<Link href="/live/verex/portfolio">{t("group.portfolio")}</Link>{t("group.payoutPost")}</p>
          </section>
        ) : selected && (
          <>
            <p className={s.note} style={{ margin: 0 }}>{t("group.trading")}: <strong>{selected.groupLabel}</strong> · <Link href={`/live/verex/market/${selected.slug}`}>{p("마켓 페이지 열기", "Open its page")}</Link></p>
            <TradePanel key={selected.slug} market={selected} />
            <Book key={`book-${selected.slug}`} slug={selected.slug} />
          </>
        )}
      </aside>
    </div>
  );
}
