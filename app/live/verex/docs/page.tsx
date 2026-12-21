import { getLang } from "@/lib/lang";
import { VEREX_DOCS } from "@/lib/verex-docs";
import DocPage from "./DocPage";

export const generateMetadata = () => ({ title: VEREX_DOCS[0].content[getLang()].title });

export default function VerexDocs() {
  return <DocPage doc={VEREX_DOCS[0]} />;
}
