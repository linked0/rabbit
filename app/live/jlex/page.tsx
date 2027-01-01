import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import type { Bi } from "@/lib/demo-scenarios";
import { AS_OF, REGIONS, STATE, TOPIC, type Law } from "@/lib/jlex";

// JLex 규제연구소 (/live/jlex, 2026-12-23, jay: "Gate 근처에 법률 사무소 하나 만들어서 들어가면 한국이나 외국의 토큰증권, 스테이블코인 등에 대한
// 법률안이나 논의되는 법안들에 대해서 좀 알려줘" → "탑메뉴에도 넣어주고"). 연구소는 지어냈지만 법과 날짜는 진짜라서, 항목마다 출처와 그 날짜를 단다.
// 내용은 lib/jlex.ts 하나에 있고 원더랜드 타운 홀의 법률 창구(app/live/town/rooms.tsx 의 TownHall)도 그것을 읽는다. 법이 바뀌면 그 파일과 AS_OF 를 고친다.
// 검색에는 내보내지 않는다: 날짜가 지나면 틀린 요약이 될 수 있다.
export const metadata = {
  title: "JLex Policy Institute",
  description: "Where the laws and bills on token securities and stablecoins stand, in Korea and abroad. A dated summary with sources, not legal advice.",
  robots: { index: false, follow: false },
};

export default function JLexPage() {
  const lang = getLang();
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const badge = (l: Law) => <span className="jlex-state" data-state={l.state}>{tx(STATE[l.state])}</span>;
  return (
    <>
      <Nav />
      <main className="stack-main jlex" style={{ maxWidth: 1180 }}>
        <BackLink lang={lang} href="/live/town" ko="원더랜드" en="Wonderland" />
        <h1>⚖️ {t("제이렉스 규제연구소", "JLex Policy Institute")}</h1>
        <p className="sub">
          {t(
            `원더랜드 타운 홀의 법률 창구에 자료를 대는 지어낸 연구소입니다. 한국과 해외에서 토큰증권과 스테이블코인을 다루는 법과 법안이 지금 어디까지 왔는지 정리합니다. ${AS_OF}에 확인했습니다. 공부를 돕는 요약일 뿐 법률 조언이 아닙니다. 법과 날짜는 바뀌니 출처를 꼭 확인하세요.`,
            `A made-up institute, behind the law desk of the Town Hall in Wonderland. It sums up where the laws and bills on token securities and stablecoins stand, in Korea and abroad. Checked on ${AS_OF}. It is a summary for learning, not legal advice. Laws and dates change, so follow the sources.`,
          )}
        </p>

        <div className="panel">
          <h2>{t("한눈에 보기", "At a glance")}</h2>
          <table className="jv-table jlex-glance">
            <thead><tr><th>{t("어디", "Where")}</th><th>{tx(TOPIC.sto)}</th><th>{tx(TOPIC.stable)}</th></tr></thead>
            <tbody>
              {REGIONS.map((r) => (
                <tr key={r.key}>
                  <td><a href={`#${r.key}`}>{r.flag} {tx(r.name)}</a></td>
                  <td data-h={tx(TOPIC.sto)}>{tx(r.glance.sto)}</td>
                  <td data-h={tx(TOPIC.stable)}>{tx(r.glance.stable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="jlex-legend">
            {(Object.keys(STATE) as Law["state"][]).map((k) => <span key={k} className="jlex-state" data-state={k}>{tx(STATE[k])}</span>)}
          </p>
        </div>

        {REGIONS.map((r) => (
          <section key={r.key} id={r.key} className="panel jlex-region">
            <h2>{r.flag} {tx(r.name)}</h2>
            <p className="jlex-gist">{tx(r.gist)}</p>
            {r.laws.map((l, i) => (
              <article key={i} className="jlex-law">
                <h3>{tx(l.name)} {badge(l)} <span className="jlex-topic">{tx(TOPIC[l.topic])}</span></h3>
                <p className="jlex-status">{tx(l.status)}</p>
                <ul>{l.points.map((p, k) => <li key={k}>{tx(p)}</li>)}</ul>
                {l.debate && <p className="jlex-debate"><strong>{t("아직 논쟁 중:", "Still debated:")}</strong> {tx(l.debate)}</p>}
                <p className="jlex-src">
                  {t("출처", "Sources")}:{" "}
                  {l.src.map((s, k) => <span key={k}>{k ? " · " : ""}<a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> ({s.date})</span>)}
                </p>
              </article>
            ))}
            <p className="jlex-watch"><strong>{t("2027년에 볼 것:", "To watch in 2027:")}</strong> {tx(r.watch)}</p>
          </section>
        ))}

        <div className="panel">
          <h2>{t("이 페이지에 대해", "About this page")}</h2>
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>
            {t(
              `연구소와 원더랜드의 회사들(JBroker, JCustody, JBacked, jKRW)은 지어낸 것이지만, 여기 적은 법과 법안, 날짜는 진짜이고 항목마다 출처를 달았습니다. 마지막 확인일은 ${AS_OF}입니다. 상태가 "법안"이나 "계획"인 것은 내용이 바뀔 수 있습니다.`,
              `The institute and the companies on Wonderland (JBroker, JCustody, JBacked, jKRW) are made up. The laws, bills and dates here are real, and each one has its sources. Last checked on ${AS_OF}. Anything marked "bill" or "plan" may still change.`,
            )}
          </p>
        </div>
      </main>
    </>
  );
}
