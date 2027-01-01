"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { JayverseSection, litTab, type NavItem } from "../NavLinks";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { pageAt } from "@/lib/landing";
import LiveRail, { type RailSection } from "./LiveRail";
import { PANEL_COOKIE } from "./panel";

// 패널 닫기 (jay, 2026-12-21: "add x button in Ecosystem panel"). 12/01 에 있다가 12/20 에 뺀 것을 같은 모양으로 되살렸다:
// × 는 패널 오른쪽 위, 닫으면 페이지가 전체 폭을 쓰고 왼쪽 가장자리의 › 로 다시 연다. 폰의 가로 띠에는 단추가 없다.
// 닫은 상태는 쿠키에 둔다. 서버가 처음부터 닫힌 모습으로 그려서, 페이지를 열 때마다 패널이 잠깐 보였다 사라지지 않는다 (layout.tsx).
// Jayverse 안인지(켜진 탭, from=live)는 그대로다. 닫는 것은 목록을 접는 것뿐이다.

// 왼쪽 패널은 상단의 Jayverse 탭으로 들어왔을 때만 뜬다 (jay, 2026-12-21: "this panel is only shown when the Jayverse top menu
// clicked"). Verex, 지갑, 체인처럼 제 탭이 있는 페이지는 패널에도 있으므로, 같은 주소가 두 모습으로 열린다:
//   상단의 Verex 탭   /live/verex             Verex 탭이 켜지고 패널이 없다
//   패널의 Verex      /live/verex?from=live   Jayverse 탭이 켜지고 패널이 그대로 있다
// 들어온 뒤에 페이지 안의 링크를 누르면 그 모습이 이어진다. 바뀌는 때는 다른 탭을 누르거나, Jayverse 탭밖에 없는 페이지로 갈 때다.
export default function LiveShell({ label, sections, tabs, closed: closedAtFirst = false, children }: {
  label: string; sections: RailSection[]; tabs: NavItem[]; closed?: boolean; children: React.ReactNode;
}) {
  const { lang } = useLang();
  const [closed, setClosed] = useState(closedAtFirst);
  const setPanel = (close: boolean) => {
    setClosed(close);
    document.cookie = close ? `${PANEL_COOKIE}=closed; path=/; max-age=31536000; samesite=lax` : `${PANEL_COOKIE}=; path=/; max-age=0; samesite=lax`;
  };
  const path = pageAt(usePathname());
  const sp = useSearchParams();
  const fromLive = sp.get("from") === "live";
  // 제 탭이 없는 페이지(시장 지도, 거래 에이전트, 데모)는 언제나 Jayverse 다.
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
      {/* rail-closed: 데스크톱에서는 패널을 숨기고 › 를 보인다. 폰에서는 CSS 가 무시해서 띠가 그대로 있다. */}
      <div className={!open ? "live-shell no-rail" : closed ? "live-shell rail-closed" : "live-shell"} ref={ref}>
        {children}
        {open && (
          <LiveRail label={label} sections={sections} onClose={() => setPanel(true)} closeLabel={pick(lang, "패널 닫기", "Close the panel")} />
        )}
        {open && closed && (
          <button type="button" className="live-rail-open" onClick={() => setPanel(false)} aria-label={pick(lang, "패널 열기", "Open the panel")} title={pick(lang, "패널 열기", "Open the panel")}>
            ›
          </button>
        )}
      </div>
    </JayverseSection.Provider>
  );
}
