/**
 * The documents of Verex, shown at /live/verex/docs (2026-12-20).
 *
 * They are stored as data, not JSX: every document exists in English and Korean,
 * so only the words are doubled and one renderer decides how a table looks.
 * Written for a visitor. Operator steps, keys and addresses stay out of them.
 */
import type { Lang } from "@/lib/i18n";
import { chain } from "@/content/verex-docs/chain";
import { howTo } from "@/content/verex-docs/how-to";
import { liquidity } from "@/content/verex-docs/liquidity";
import { name } from "@/content/verex-docs/name";
import { oracle } from "@/content/verex-docs/oracle";
import { overview } from "@/content/verex-docs/overview";
import { settlement } from "@/content/verex-docs/settlement";

/** Inline markup in every text: `**bold**`, `*emphasis*`, `` `code` `` and `[text](url)`. */
export type Block =
  | { p: string }
  | { ul: string[] }
  | { ol: string[] }
  | { code: string }
  | { note: string }
  | { table: { head: string[]; rows: string[][] } };

export type Section = {
  /** Anchor id, the same in both languages so a link survives a language switch. */
  id: string;
  heading: string;
  blocks: Block[];
};

export type VerexDoc = {
  slug: string;
  group: "guide" | "technical" | "about";
  content: Record<Lang, { title: string; summary: string; lead: string; sections: Section[] }>;
};

export const VEREX_DOCS: VerexDoc[] = [howTo, overview, liquidity, oracle, settlement, chain, name];
