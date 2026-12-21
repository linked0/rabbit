import { redirect } from "next/navigation";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import { devnetPage } from "@/lib/devnet-public";
import { devnetRead } from "@/lib/devnet";
import ServicePage from "../../_sepolia/ServicePage";
import Search from "./Search";

// 데브넷 찾아보기의 첫 화면 (2026-12-20). 넣은 것을 알아보면 그 화면으로 보낸다.
export const metadata = { title: "Look up the devnet — Jayverse" };
export const dynamic = "force-dynamic";

export default async function DevnetLookup({ searchParams }: { searchParams: { q?: string | string[] } }) {
  const lang = getLang();
  const q = [searchParams.q ?? ""].flat()[0];
  const to = devnetPage(q);
  if (to) redirect(to);
  const head = q ? null : await devnetRead.getBlockNumber().catch(() => null);
  return (
    <ServicePage
      title={bi("Look up the devnet", "데브넷 찾아보기")}
      sub={bi("Enter a block number, a transaction hash or an address on the Jayverse devnet.", "Jayverse 데브넷의 블록 번호, 트랜잭션 해시, 주소 가운데 하나를 넣으세요.")}
      back={{ href: "/live/chains", label: bi("Chains", "체인") }}
    >
      <Search lang={lang} q={q} />
      {q && <p className="sub" role="alert">{pick(lang, "블록 번호도, 트랜잭션 해시도, 주소도 아닙니다.", "That isn't a block number, a transaction hash or an address.")}</p>}
      {head !== null && <p className="sub">{pick(lang, "가장 새 블록", "Newest block")}: <a href={devnetPage(String(head))!}>{head.toLocaleString()}</a></p>}
    </ServicePage>
  );
}
