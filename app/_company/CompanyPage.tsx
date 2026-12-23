import Link from "next/link";
import Nav from "../Nav";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { isLocal } from "@/lib/demo-local";
import type { Bi } from "@/lib/demo-scenarios";
import styles from "../jyse/jyse.module.css";

// JBacked 주변의 지어낸 회사 페이지의 틀 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E2): JBroker, JCustody.
// JYSE 처럼 맨 위에 지어낸 회사라고 적고, 검색 엔진에는 싣지 않는다(각 page.tsx 의 robots). 배포된 사이트에서는 설명만 보인다.
type Props = {
  name: string;
  /// 맨 위 알림의 둘째 문장: 이 회사의 무엇이 지어낸 것인지.
  notice: Bi;
  sub: Bi;
  /// "하는 일" 문단들.
  how: Bi[];
  /// 같은 이야기의 다른 회사들.
  links: { href: string; label: Bi }[];
  /// 로컬에서만 그리는 화면.
  children: React.ReactNode;
};

export default function CompanyPage({ name, notice, sub, how, links, children }: Props) {
  const lang = getLang();
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main>
        <p className={styles.notice} role="note">
          <strong>{t("지어낸 회사입니다.", "This company is make-believe.")}</strong> {tx(notice)}
        </p>
        <h1>{name}</h1>
        <p className="sub">{tx(sub)}</p>
        {isLocal() ? children : (
          <div className="panel">
            <p className="sub" style={{ margin: 0 }}>
              {t("로컬에서만 돕니다. 이 회사는 jay의 컴퓨터에 있는 시험용 체인 위에서 일하고, 이 사이트에는 설명만 있습니다.", "Local only. This company works on a test chain on jay's computer, and this site has the explanation only.")}
            </p>
          </div>
        )}
        <div className="panel">
          <h2>{t("하는 일", "What it does")}</h2>
          {how.map((p, i) => <p key={i} style={{ fontSize: 14, lineHeight: 1.7, margin: i ? "8px 0 0" : 0 }}>{tx(p)}</p>)}
          <p style={{ fontSize: 14, margin: "12px 0 0", display: "flex", flexWrap: "wrap", gap: "6px 16px" }}>
            {links.map((l) => <Link key={l.href} href={l.href}>{tx(l.label)} →</Link>)}
          </p>
        </div>
      </main>
    </>
  );
}
