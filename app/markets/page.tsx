import Nav from "../Nav";
import BackLink from "../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { verex } from "@/lib/verex-client";
import { aaBundlerEnv } from "@/lib/aa-bundler";
import { LazyMarkets } from "./LazyMarkets";
import type { MarketCard } from "./MarketsClient";

// Jayverse AA — Markets 그리드 + Bet 드로어. 설계: docs/features/jayverse-rabbit.md §3.
//
// 마켓 목록은 서버에서 verex REST 로 읽어 내려보낸다(콘솔과 같은 이유 — VEREX_API_URL
// 은 서버 설정이고 CORS 도 닫혀 있다). 견적만 /api/markets/quote 로 오간다.
//
// 2026-12-02: 베팅은 더 이상 UserOperation 이 아니다. 예전의 approve + `fillOrder` 배치는
// `fillOrder` 가 오퍼레이터 전용이라 언제나 되돌아갔다. 베팅은 verex 에 서명된 EIP-712
// 주문으로 들어가고, 오퍼레이터가 `matchOrders` 로 체결한다 — 제목과 설명도 그 말을 한다.
export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  let markets: MarketCard[] = [];
  let marketsError: string | null = null;
  try {
    markets = (await verex.markets())
      .filter((m) => m.status === "open")
      .map((m) => ({
        slug: m.slug,
        title: m.title,
        status: m.status,
        closesAt: m.closesAt,
        outcomes: m.outcomes.map((o) => ({ label: o.label, price: o.price })),
      }));
  } catch (e) {
    marketsError = String(e instanceof Error ? e.message : e);
  }

  return (
    <>
      <Nav />
      <main>
        <BackLink lang={lang} href="/" ko="홈" en="Home" />
        <h1>{t("Markets — 견적, 그다음 verex 에 서명된 주문", "Markets — quotes, then a signed order on verex")}</h1>
        <p className="sub" style={{ maxWidth: 620 }}>
          {t(
            "베팅은 서명된 EIP-712 주문으로 들어갑니다. verex 가 주문을 맞추고, 오퍼레이터가 matchOrders 로 체결합니다.",
            "Bets go in as signed EIP-712 orders; verex matches them and the operator settles with matchOrders.",
          )}
        </p>
        {marketsError ? (
          <div className="panel" style={{ marginTop: 16 }}>
            <strong>{t("verex 마켓을 불러오지 못했습니다", "Could not load verex markets")}</strong>
            <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
              {marketsError} —{" "}
              {t("VEREX_API_URL 이 가리키는 verex API 가 살아 있는지 확인하세요.", "check that the verex API behind VEREX_API_URL is up.")}
            </p>
          </div>
        ) : (
          <LazyMarkets
            markets={markets}
            // 지갑 칩 전용이다. 비어 있으면 칩만 숨고, 그리드·견적·verex 링크는 그대로 뜬다.
            clientId={process.env.THIRDWEB_CLIENT_ID ?? process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID ?? ""}
            aaEnv={aaBundlerEnv()}
          />
        )}
      </main>
    </>
  );
}
