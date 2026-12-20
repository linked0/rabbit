import { notFound } from "next/navigation";
import DocView from "../DocView";
import { DOCS, isDoc } from "@/lib/jayverse-docs";

export function generateMetadata({ params }: { params: { slug: string } }) {
  const d = DOCS.find((x) => x.slug === params.slug);
  return d ? { title: `${d.title.en} — Jayverse Docs` } : {};
}

export default function DocPage({ params }: { params: { slug: string } }) {
  if (!isDoc(params.slug)) notFound();
  return <DocView slug={params.slug} />;
}
