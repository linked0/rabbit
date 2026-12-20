"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

// Left card list on every Demo page (jay, 2026-10-29, sketch: "Card list (panel)" beside the
// agent console). Labels and hrefs come from the server layout; this component only needs the
// pathname to mark the open demo, which is why it is the one client piece.

export type RailSub = { key: string; href: string; label: string };
export type RailItem = { key: string; href: string; label: string; subs?: RailSub[] };
// 레일은 두 칸 (jay, 2026-11-30: "change 전체 보기 under PoCs sections that is like JAYVERSE section text"):
// JAYVERSE — Bird View 와 그 두 보기, POCS — "전체 보기" 링크와 나머지 데모. 두 머리말은 같은 글꼴.
export type RailSection = { title: string; items: RailItem[]; all?: string };

export default function LiveRail({ label, sections }: { label: string; sections: RailSection[] }) {
  const items = sections.flatMap((x) => x.items);
  const path = usePathname();
  const sp = useSearchParams();
  const ref = useRef<HTMLElement>(null);
  // 레일은 늘 열려 있다. 닫기 단추는 뺐다 (jay, 2026-12-20: "no "x" button which mean it shows everytime"). 전에 닫아 둔
  // 브라우저에 남은 localStorage 의 live-rail-closed 는 이제 아무도 읽지 않는다.
  // 레일은 상단바 바로 아래에 붙는다. 상단바는 창이 좁으면 두 줄이 되므로 높이를 재서 CSS 에 넘긴다 (--nav-h).
  useEffect(() => {
    const shell = ref.current?.parentElement;
    const bar = shell?.querySelector<HTMLElement>(":scope > .site-header");
    if (!shell || !bar) return;
    const watch = new ResizeObserver(() => shell.style.setProperty("--nav-h", `${bar.offsetHeight}px`));
    watch.observe(bar);
    return () => watch.disconnect();
  }, [path]); // 상단바는 페이지마다 새로 그려진다

  // Longest-prefix match: /live/aa/scenarios/* lights AA, while /live/agent/console still
  // beats /live/agent because its href is longer. "All demos" stays an exact match on /live.
  // An item may carry ?s= (the Jayverse map is /live/stack?s=jayverse, above Bird View, 2026-11-30): match the path
  // without the query, then prefer the item whose s equals the page's s; an item without s takes every other s.
  const base = (h: string) => h.split("?")[0];
  const sOf = (h: string) => new URLSearchParams(h.split("?")[1] ?? "").get("s");
  const cur = sp.get("s");
  const activeHref = items
    .map((i) => i.href)
    .filter((h) => path === base(h) || path.startsWith(base(h) + "/"))
    .filter((h, _, all) => {
      const claimed = all.some((x) => sOf(x) !== null && sOf(x) === cur);
      return sOf(h) !== null ? sOf(h) === cur : !claimed;
    })
    .sort((a, b) => base(b).length - base(a).length)[0];

  // On a phone the rail is a horizontal strip that opens scrolled to the start, so the open
  // demo's chip is often off-screen. Centre it. scrollLeft on the strip, not scrollIntoView,
  // which would also scroll the page; the overflow guard makes this a no-op on the desktop rail.
  useEffect(() => {
    const rail = ref.current;
    const a = rail?.querySelector<HTMLElement>("a.active");
    if (!rail || !a || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollLeft +=
      a.getBoundingClientRect().left - rail.getBoundingClientRect().left - (rail.clientWidth - a.offsetWidth) / 2;
  }, [path]);

  const row = (it: RailItem) => {
    const active = it.href === activeHref;
    return (
      <li key={it.key}>
        {/* ?from=live keeps the Demo tab lit on pages outside /live (/market, /xyz, /til/…),
            the same convention DemoCard uses on the /live grid. */}
        <Link href={`${it.href}${it.href.includes("?") ? "&" : "?"}from=live`} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
          {it.label}
        </Link>
        {/* 하위 메뉴. Bird View 의 판들은 ?s= 로, 제 주소가 있는 페이지(Markets 아래, 2026-12-15)는 경로로 어느 것이 열렸는지 안다. */}
        {it.subs && (
          <ol className="live-rail-sub">
            {it.subs.map((sub) => {
              const query = sub.href.includes("?");
              const on = active && (query ? (sp.get("s") ?? it.subs![0].key) === sub.key : path === sub.href); // s 가 없으면 첫 항목이 열린 판
              return (
                <li key={sub.key}>
                  <Link href={`${sub.href}${query ? "&" : "?"}from=live`} className={on ? "active" : undefined} aria-current={on ? "page" : undefined}>
                    {sub.label}
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </li>
    );
  };

  return (
    <aside className="live-rail" aria-label={label} ref={ref}>
      {sections.map((sec, i) => (
        <section key={sec.title} className="live-rail-sec" data-sec={i % 3}>
          {/* 칸마다 제 색 (2026-12-02) — globals.css 의 .live-rail-sec[data-sec] */}
          <div className="live-rail-title">{sec.title}</div>
          <ol>
            {sec.all && (
              <li>
                <Link href="/live" className={path === "/live" ? "active" : undefined} aria-current={path === "/live" ? "page" : undefined}>
                  {sec.all}
                </Link>
              </li>
            )}
            {sec.items.map(row)}
          </ol>
        </section>
      ))}
    </aside>
  );
}
