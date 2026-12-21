import { pick, type Lang } from "@/lib/i18n";
import { DEVNET_PAGES } from "@/lib/devnet-public";
import s from "../../_sepolia/ui.module.css";

export default function Search({ lang, q }: { lang: Lang; q?: string }) {
  return (
    <form action={DEVNET_PAGES} className={s.row} style={{ margin: "14px 0" }}>
      <input name="q" defaultValue={q} required placeholder="0x… / 13195642" aria-label={pick(lang, "블록 번호, 트랜잭션 해시, 주소", "Block number, transaction hash or address")} spellCheck={false} autoComplete="off" />
      <button type="submit">{pick(lang, "찾기", "Look up")}</button>
    </form>
  );
}
