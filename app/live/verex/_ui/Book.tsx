"use client";

// 호가창: 한쪽 답의 위아래 다섯 줄. 5초마다 다시 읽는다 (2026-12-20).
import * as React from "react";
import Link from "next/link";
import { cents, getBookSnapshot, type BookLevel, type BookSnapshot } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import { Sk } from "./bits";
import s from "./verex.module.css";

const LEVELS = 5;
const POLL_MS = 5_000;

export default function Book({ slug, outcome = "Yes" }: { slug: string; outcome?: string }) {
  const { t, p, intl } = useVerex();
  // undefined: 아직 읽는 중, null: 답이 없었다.
  const [book, setBook] = React.useState<BookSnapshot | null | undefined>(undefined);

  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      const b = await getBookSnapshot(slug, outcome);
      if (alive) setBook(b);
    };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [slug, outcome]);

  const bids = book?.bids.slice(0, LEVELS) ?? [];
  const asks = book?.asks.slice(0, LEVELS) ?? [];
  const most = Math.max(1, ...[...bids, ...asks].map((l) => l.size));
  const row = (l: BookLevel, side: "ask" | "bid") => (
    <div key={`${side}${l.price}`} className={`${s.level} ${s[side]}`}>
      <i style={{ width: `${(l.size / most) * 100}%` }} />
      <span>{cents(l.price)}{l.mm && <> <small className={s.muted} title={t("market.mmTagTitle")}>{t("market.mmTag")}</small></>}</span>
      <span>{l.size.toLocaleString(intl)}</span>
    </div>
  );

  return (
    <section className="panel" data-verex-book>
      <div className={s.head} style={{ marginBottom: 8 }}>
        <h2 className={s.panelTitle}>{t("market.orderBook")} · {outcome}</h2>
        {book?.mid != null && <span className={s.muted} style={{ fontSize: 12 }}>{t("market.mid", { price: cents(book.mid) })}</span>}
      </div>
      {book === undefined ? <Sk block />
        : book === null ? <p className={s.fine}>{p("호가창을 읽지 못했습니다. 잠시 뒤에 저절로 다시 읽습니다.", "The order book could not be read. It tries again by itself in a moment.")}</p>
        : bids.length + asks.length === 0 ? <p className={s.fine}>{t("market.noOrders")}</p>
        : (
          <>
            {[...asks].reverse().map((l) => row(l, "ask"))}
            {book.mid != null && <div className={s.mid}>{cents(book.mid)}</div>}
            {bids.map((l) => row(l, "bid"))}
          </>
        )}
      <p className={s.fine}>
        {t("market.bookNotePre")}
        <Link href="/live/verex/docs/hybrid-amm-clob#does-the-book-change">LMSR</Link>
        {t("market.bookNotePost")}
      </p>
    </section>
  );
}
