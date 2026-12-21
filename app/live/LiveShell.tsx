"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { JayverseSection, litTab, type NavItem } from "../NavLinks";
import LiveRail, { type RailSection } from "./LiveRail";

// 왼쪽 패널은 상단의 Jayverse 탭으로 들어왔을 때만 뜬다 (jay, 2026-12-21: "this panel is only shown when the Jayverse top menu
// clicked"). Verex, 지갑, 체인처럼 제 탭이 있는 페이지는 패널에도 있으므로, 같은 주소가 두 모습으로 열린다:
//   상단의 Verex 탭   /live/verex             Verex 탭이 켜지고 패널이 없다
//   패널의 Verex      /live/verex?from=live   Jayverse 탭이 켜지고 패널이 그대로 있다
// 들어온 뒤에 페이지 안의 링크를 누르면 그 모습이 이어진다. 바뀌는 때는 다른 탭을 누르거나, Jayverse 탭밖에 없는 페이지로 갈 때다.
export default function LiveShell({ label, sections, tabs, children }: {
  label: string; sections: RailSection[]; tabs: NavItem[]; children: React.ReactNode;
}) {
  const path = usePathname();
  const sp = useSearchParams();
  const fromLive = sp.get("from") === "live";
  // 제 탭이 없는 페이지(Docs, 에이전트, 데모)는 언제나 Jayverse 다.
  const lit = litTab(tabs, path);
  const jayverse = fromLive || !lit || lit.match === "/live";

  const url = `${path}?${sp}`;
  const [at, setAt] = useState({ url, open: jayverse, tab: false });
  let open = at.open;
  if (at.url !== url) {
    open = jayverse || (at.open && !at.tab);
    setAt({ url, open, tab: false });
  }

  // 페이지 안의 링크에는 from=live 가 없다. 주소에 되돌려 두면 새로고침과 뒤로 가기에서도 패널이 남는다.
  useEffect(() => {
    if (!open || jayverse) return;
    const u = new URL(window.location.href);
    if (u.pathname !== path) return;
    u.searchParams.set("from", "live");
    window.history.replaceState(null, "", u);
  }, [open, jayverse, path]);

  // 패널과 Verex 의 붙박이 칸은 상단바 바로 아래에 붙는다. 상단바는 창이 좁으면 두 줄이 되므로 높이를 재서 CSS 에 넘긴다 (--nav-h).
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shell = ref.current;
    const bar = shell?.querySelector<HTMLElement>(":scope > .site-header");
    if (!shell || !bar) return;
    const watch = new ResizeObserver(() => shell.style.setProperty("--nav-h", `${bar.offsetHeight}px`));
    watch.observe(bar);
    return () => watch.disconnect();
  }, [path]); // 상단바는 페이지마다 새로 그려진다

  return (
    <JayverseSection.Provider value={{ open, leave: () => setAt((s) => ({ ...s, tab: true })) }}>
      {/* Rail after the page in the DOM: the grid areas place it on the left (or as a strip under
          the header on a phone), while tab and screen-reader order stay header → page → rail. */}
      <div className={open ? "live-shell" : "live-shell no-rail"} ref={ref}>
        {children}
        {open && <LiveRail label={label} sections={sections} />}
      </div>
    </JayverseSection.Provider>
  );
}
