import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { pick } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { VEREX_DOCS, type Block, type VerexDoc } from "@/lib/verex-docs";
import { VerexMark } from "../_ui/bits";
import s from "../_ui/verex.module.css";

const INLINE = /(\[[^\]]+\]\([^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
const LINK = /^\[([^\]]+)\]\(([^\s)]+)\)$/;

// The markup is tiny on purpose and the text only ever comes from this repo, so it
// needs no markdown parser. A link to our own pages stays in the tab.
function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const link = part.match(LINK);
    if (link)
      return link[2].startsWith("/") ? (
        <Link key={i} href={link[2]}>{link[1]}</Link>
      ) : (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>
      );
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function BlockView({ block }: { block: Block }) {
  if ("p" in block) return <p>{inline(block.p)}</p>;
  if ("ul" in block) return <ul>{block.ul.map((li, i) => <li key={i}>{inline(li)}</li>)}</ul>;
  if ("ol" in block) return <ol>{block.ol.map((li, i) => <li key={i}>{inline(li)}</li>)}</ol>;
  if ("code" in block) return <pre><code>{block.code}</code></pre>;
  if ("note" in block) return <div className={s.note}>{inline(block.note)}</div>;
  return (
    <div className="doc-table">
      <table>
        <thead><tr>{block.table.head.map((h, i) => <th key={i}>{inline(h)}</th>)}</tr></thead>
        <tbody>
          {block.table.rows.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => <td key={j}>{inline(cell)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocPage({ doc }: { doc: VerexDoc }) {
  const lang = getLang();
  const { title, lead, sections } = doc.content[lang];
  const next = VEREX_DOCS[VEREX_DOCS.indexOf(doc) + 1];
  return (
    <div className={s.doc}>
      <nav className="doc-pages" aria-label={pick(lang, "Verex 문서 목록", "Verex documents")}>
        {VEREX_DOCS.map((d) => (
          <Link key={d.slug} href={`/live/verex/docs/${d.slug}`} aria-current={d === doc ? "page" : undefined}>
            {d.content[lang].title}
          </Link>
        ))}
      </nav>
      <h1 className={s.title}>{doc.slug === "name" && <VerexMark />} {title}</h1>
      <div className="post-body">
        <p>{inline(lead)}</p>
        {sections.map((x) => (
          <section key={x.id} id={x.id}>
            <h2>{x.heading}</h2>
            {x.blocks.map((b, i) => <BlockView key={i} block={b} />)}
          </section>
        ))}
      </div>
      {next && (
        <p className="doc-next">
          <Link href={`/live/verex/docs/${next.slug}`}>{pick(lang, "다음", "Next")}: {next.content[lang].title} →</Link>
        </p>
      )}
    </div>
  );
}
