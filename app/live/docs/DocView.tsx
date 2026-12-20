import Link from "next/link";
import Nav from "../../Nav";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { DOCS, KIND, SCENARIO_GROUPS, docHref, docHtml, type DocSlug } from "@/lib/jayverse-docs";
import type { Txt } from "../stack/std";

// Jayverse 문서 한 장 (jay, 2026-12-20: "create a thorough docs ... about Jayverse ... and make it the source of RAG of jayi").
// 글은 content/docs, 상태와 시나리오는 지도의 데이터에서 온다. 글이 틀렸으면 여기가 아니라 그쪽을 고친다.
export default function DocView({ slug }: { slug: DocSlug }) {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (x: Txt) => pick(lang, x.ko, x.en);
  const at = DOCS.findIndex((d) => d.slug === slug);
  const next = DOCS[at + 1];
  return (
    <>
      <Nav />
      <main className="doc">
        <nav className="doc-pages" aria-label={t("문서 목록", "Docs pages")}>
          {DOCS.map((d) => (
            <Link key={d.slug} href={docHref(d.slug)} aria-current={d.slug === slug ? "page" : undefined}>{tx(d.title)}</Link>
          ))}
        </nav>
        <h1>{tx(DOCS[at].title)}</h1>
        <div className="post-body" dangerouslySetInnerHTML={{ __html: docHtml(slug, lang) }} />
        {slug === "scenarios" && SCENARIO_GROUPS.map((g) => (
          <section key={g.tab} className="doc-scn">
            <h2>
              {g.label} <span className="doc-status" data-s={g.kind === "demo" ? "live" : "plan"}>{tx(KIND[g.kind])}</span>
              <Link href={`/live/stack?s=jayverse&tab=${g.tab}`}>{t("지도에서 보기", "See it on the map")}</Link>
            </h2>
            {g.intro && <p>{tx(g.intro)}</p>}
            {g.scenarios.map((s) => (
              <details key={s.id}>
                <summary>{tx(s.title)}</summary>
                <p>{tx(s.summary)}</p>
                <ol>
                  {s.steps.map((st, i) => (
                    <li key={i}>
                      {st.title && <strong>{st.actor && `${tx(st.actor)}: `}{tx(st.title)}</strong>}
                      <span>{tx(st.what)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </section>
        ))}
        {next && <p className="doc-next"><Link href={docHref(next.slug)}>{t("다음", "Next")}: {tx(next.title)} →</Link></p>}
      </main>
    </>
  );
}
