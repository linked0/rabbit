import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import type { Bi, DemoScenario } from "@/lib/demo-scenarios";
import DemoScenarios from "../_demo/DemoScenarios";
import s from "./ui.module.css";

// 다른 주소에 있다가 이 사이트로 온 서비스 화면의 틀 (2026-12-20): 제목, 한 줄 설명, 왼쪽에 화면, 오른쪽에 시나리오.
export default function ServicePage({ title, sub, back, scenarios, note, children }: {
  title: Bi; sub: Bi; back?: { href: string; label: Bi }; scenarios?: DemoScenario[]; note?: Bi; children: React.ReactNode;
}) {
  const lang = getLang();
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  return (
    <>
      <Nav />
      <main className={`stack-main ${s.page}`}>
        <BackLink lang={lang} href={back?.href ?? "/live"} ko={back?.label.ko ?? "Jayverse"} en={back?.label.en ?? "Jayverse"} />
        <h1>{tx(title)}</h1>
        <p className="sub">{tx(sub)}</p>
        {scenarios ? <div className="jv-wrap">{children}<DemoScenarios scenarios={scenarios} note={note} /></div> : children}
      </main>
    </>
  );
}
