"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLang } from "./LangContext";
import { pick } from "@/lib/i18n";
import type { NavItem } from "./NavLinks";

// 상단바의 펼침 메뉴 하나 — 데모 · 사이트 · 콘솔 · 모니터링 (2026-12-19). 무엇이 들어가는지는 서버의 Nav 가 정한다.
export type NavGroupItem = { ko: string; en: string; items: NavItem[] };

export default function NavGroup({ group }: { group: NavGroupItem }) {
  const { lang } = useLang();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // 바깥 클릭 / ESC 로 닫기 — UserMenu 와 같다.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div ref={ref} className="nav-group">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {pick(lang, group.ko, group.en)} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul className="nav-pop">
          {group.items.map((m) => {
            const text = <>{pick(lang, m.ko, m.en)}{m.note && <small>{pick(lang, m.note.ko, m.note.en)}</small>}</>;
            return (
              <li key={m.href}>
                {m.external
                  ? <a href={m.href} target="_blank" rel="noreferrer" onClick={close}>{text}<span aria-hidden="true">↗</span></a>
                  : <Link href={m.href} aria-current={pathname === m.href ? "page" : undefined} onClick={close}>{text}</Link>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
