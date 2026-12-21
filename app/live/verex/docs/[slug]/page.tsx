import { notFound } from "next/navigation";
import { getLang } from "@/lib/lang";
import { VEREX_DOCS } from "@/lib/verex-docs";
import DocPage from "../DocPage";

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props) {
  const c = VEREX_DOCS.find((d) => d.slug === params.slug)?.content[getLang()];
  return c ? { title: c.title, description: c.summary } : {};
}

export default function VerexDocPage({ params }: Props) {
  const doc = VEREX_DOCS.find((d) => d.slug === params.slug);
  if (!doc) notFound();
  return <DocPage doc={doc} />;
}
