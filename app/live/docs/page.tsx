import DocView from "./DocView";
import { DOCS } from "@/lib/jayverse-docs";

export const metadata = {
  title: "Docs — Jayverse",
  description: "What Jayverse is, its parts, what is real and what is made up, and how the parts work together.",
};

export default function DocsPage() {
  return <DocView slug={DOCS[0].slug} />;
}
