import Nav from "../Nav";
import StoreCounter from "./StoreCounter";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { readStore } from "@/lib/store-chain";

// Jayverse Store (/store) — 상단 메뉴 "Store" (jay, 2026-12-15, ST3). 먼저 진짜 가게다: 지갑을 가진 사람이 직접 산다.
// 에이전트가 대신 사는 흐름은 ST4 부터 붙는다.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Jayverse NFT Market",
  description: "Buy a Golden Carrot with jUSD. It lands in your own account as an ERC-1155 item.",
};

export default async function StorePage() {
  const lang = getLang();
  const first = await readStore();
  return (
    <>
      <Nav />
      <main>
        <h1>{pick(lang, "NFT 시장", "NFT Market")}</h1>
        <p className="sub">
          {pick(lang, "디지털 수집품인 NFT를 jUSD로 사는 가게입니다. 산 아이템은 내 계정으로 바로 들어옵니다.", "A shop for NFTs, digital collectibles you buy with jUSD. What you buy goes straight to your own account.")}
        </p>
        <StoreCounter first={first} />
      </main>
    </>
  );
}
