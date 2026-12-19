import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { isLocal } from "@/lib/demo-local";
import type { Bi, DemoScenario } from "@/lib/demo-scenarios";
import DemoScenarios from "./DemoScenarios";

// 로컬 데모 페이지의 틀 (2026-12-19, 계획의 F8): 제목, 무엇을 보여 주는지, 무엇이 가짜인지, 그리고 데모.
// 배포된 사이트에서는 데모 자리에 "로컬에서만" 한 줄과 시나리오 설명만 보인다.
type Props = {
  title: Bi;
  sub: Bi;
  /// 설명 한두 문단.
  how: Bi[];
  /// 이 데모에서 진짜인 것과 가짜인 것. 한 줄에 [무엇, 이 데모에서는, 진짜 세계에서는].
  fake: [Bi, Bi, Bi][];
  scenarios: DemoScenario[];
  /// 로컬에서만 그리는 조작판. 시나리오 패널(DemoScenarios)까지 그 안에 있다.
  children: React.ReactNode;
};

export default function DemoPage({ title, sub, how, fake, scenarios, children }: Props) {
  const lang = getLang();
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const explainer = (
    <div className="panel">
      <h2>{t("무엇을 보여 주나", "What it shows")}</h2>
      {how.map((p, i) => <p key={i} style={{ fontSize: 14, lineHeight: 1.7, margin: i ? "8px 0 0" : 0 }}>{tx(p)}</p>)}
      <table className="jv-table" style={{ marginTop: 14, fontSize: 13 }}>
        <thead><tr><th style={{ width: "24%" }} /><th>{t("이 데모에서는", "In this demo")}</th><th>{t("진짜 세계에서는", "In the real world")}</th></tr></thead>
        <tbody>{fake.map((r, i) => <tr key={i}><td><strong>{tx(r[0])}</strong></td><td>{tx(r[1])}</td><td>{tx(r[2])}</td></tr>)}</tbody>
      </table>
    </div>
  );
  return (
    <>
      <Nav />
      <main className="stack-main" style={{ maxWidth: 1680 }}>
        <BackLink lang={lang} href="/live" ko="라이브" en="Live" />
        <h1>{tx(title)}</h1>
        <p className="sub">{tx(sub)}</p>
        {explainer}
        {isLocal() ? children : (
          <div className="jv-wrap jv-wide">
            <div className="panel" style={{ minWidth: 0 }}>
              <p className="sub" style={{ margin: 0 }}>{t("로컬에서만 돕니다. 이 데모는 jay의 컴퓨터에 있는 시험용 체인과 가짜 서비스로 움직이고, 이 사이트에는 설명만 있습니다.", "Local only. This demo runs on test chains and fake services on jay's computer. This site has the explanation only.")}</p>
            </div>
            <DemoScenarios scenarios={scenarios} />
          </div>
        )}
      </main>
    </>
  );
}
