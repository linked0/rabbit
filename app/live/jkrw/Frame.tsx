import type { ReactNode } from "react";
import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { isLocal } from "@/lib/demo-local";
import type { Bi } from "@/lib/demo-scenarios";

// jKRW 의 두 하위 페이지(준비금 공시 · 운영 콘솔)의 틀. 배포된 사이트에서는 데이터베이스도 체인도 부르지 않고 한 줄만 보인다.
export default function Frame({ title, sub, children }: { title: Bi; sub: Bi; children: ReactNode }) {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main className="stack-main" style={{ maxWidth: 1100 }}>
        <BackLink lang={lang} href="/live/jkrw" ko="jKRW" en="jKRW" />
        <h1>{t(title.ko, title.en)}</h1>
        <p className="sub" style={{ marginBottom: 10 }}>{t(sub.ko, sub.en)}</p>
        <p className="jv-note" style={{ margin: "0 0 18px", fontSize: 13 }}><strong>{t("가상: 시험용 체인이고 진짜 돈이 아닙니다.", "Imaginary: test chain, no real money.")}</strong></p>
        {isLocal() ? children : (
          <div className="panel">
            <p className="sub" style={{ margin: 0 }}>{t("로컬에서만 돕니다. 이 데모는 jay의 컴퓨터에 있는 시험용 체인과 가짜 서비스로 움직입니다.", "Local only. This demo runs on a test chain and fake services on jay's computer.")}</p>
          </div>
        )}
      </main>
    </>
  );
}
