"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import type { Bi } from "@/lib/demo-scenarios";
import { pageAt } from "@/lib/landing";
import { useLang } from "./LangContext";

// 메뉴 링크 — 현재 언어(ko/en)에 맞는 라벨을 고른다. 필터링(pub/오너)은 서버 Nav에서 끝냄.
export type NavItem = {
  href: string;
  // 켜짐 판정에 쓰는 경로 접두사. href 가 쿼리를 단 깊은 링크일 때만 둔다 — Jayverse 탭은 Ecosystem 지도로 들어가지만
  // /live 아래 어디서든 켜진다 (2026-11-30).
  match?: string;
  ko: string;
  en: string;
  role: Bi; // 무엇인지 말해 주는 보통 이름 (Verex → 예측 시장). 탭에 마우스를 올리거나 키보드로 오면 아래에 뜬다 (globals.css)
  pub?: boolean; // 비로그인 방문자에게도 노출. 없으면 오너 로그인 시에만 보인다.
  code?: string; // 클라우드 표시 제어 키 → env ALLOW_<code>
  localOnly?: boolean; // 로컬 서버에서만 보인다. 배포된 사이트에서는 오너에게도 없다 (원더랜드+, 2027-01-02)
};

// 켜지는 탭은 하나, 경로와 가장 길게 맞는 탭이다: /live/chains 에서는 Jayverse(/live)가 아니라 체인이 켜진다.
const at = (m: NavItem) => m.match ?? m.href;
export function litTab(items: NavItem[], path: string): NavItem | undefined {
  return items.filter((m) => path === at(m) || path.startsWith(at(m) + "/")).sort((a, b) => at(b).length - at(a).length)[0];
}

// /live 아래에서 "지금 Jayverse 안인가"의 답은 하나다: 왼쪽 패널과 켜진 탭이 같은 값을 본다 (app/live/LiveShell.tsx).
// leave 는 Jayverse 가 아닌 탭을 눌렀다고 알린다. /live 밖의 페이지에는 값이 없고, 주소의 ?from=live 만 본다.
export const JayverseSection = createContext<{ open: boolean; leave: () => void } | null>(null);

// 라이브는 카테고리가 아니라 **필터**다 (2026-08-11) — 같은 상세 페이지가 PoCs 에서도
// 라이브에서도 열린다. 그래서 경로만 보면 라이브에서 들어온 방문자에게도 "PoCs" 가 켜져
// 보인다. BackLink 는 이미 ?from=live 를 읽어 "← 라이브"로 나가는데(같은 날 수정) 상단
// 메뉴만 안 고쳐져 있었다 — 한 화면에서 두 위젯이 서로 다른 곳을 가리키던 셈이다
// (jay 지적, 2026-08-26).
//
// 이 컴포넌트는 주소의 쿼리를 읽지 않는다: `?from=live` 는 NavLinksLive 가 읽어 prop 으로 넘긴다.
// useSearchParams 를 여기서 부르면 Suspense fallback 으로 자기 자신을 쓸 수 없어진다 —
// fallback 도 같이 suspend 하기 때문이다. BackLink/BackLinkClient 와 같은 구조.
export default function NavLinks({ items, fromLive = false }: { items: NavItem[]; fromLive?: boolean }) {
  const { lang } = useLang();
  const pathname = pageAt(usePathname());
  const section = useContext(JayverseSection);
  // 라이브에서 들어왔으면 라이브가 켜진다 (경로가 /poc/... 여도 방문자가 온 곳도, 되돌아갈 곳도 라이브다).
  const lit = litTab(items, (section?.open ?? fromLive) ? "/live" : pathname);
  return (
    <nav>
      {items.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          aria-current={m === lit ? "page" : undefined}
          data-role={m.role[lang]}
          aria-description={m.role[lang]}
          onClick={(e) => {
            // 새 탭으로 여는 클릭은 이 화면을 바꾸지 않는다.
            if (m.match !== "/live" && !e.metaKey && !e.ctrlKey && !e.shiftKey) section?.leave();
          }}
        >
          {lang === "en" ? m.en : m.ko}
        </Link>
      ))}
    </nav>
  );
}
