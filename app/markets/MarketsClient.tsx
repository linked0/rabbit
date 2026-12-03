"use client";

// Jayverse AA §3 — Markets 그리드 + 지갑 칩 + Bet 드로어의 클라이언트 셸.
// 지갑 칩은 /live/aa 에서 증명된 thirdweb Connect + ERC-4337 스마트 계정 그대로다.
// 2026-12-02 부터 베팅은 그 계정의 UserOperation 이 아니다: 드로어는 견적을 보여 주고,
// 주문은 verex 에서 EIP-712 로 서명해 넣는다(오퍼레이터가 matchOrders 로 체결).
// 그래서 카드에 "gasless" 배지도 없다 — docs/features/jayverse-rabbit.md §6 은 옛 설계다.
//
// thirdweb 에 기대는 것은 이제 **지갑 칩 하나뿐**이다 (wave 2F, 2026-12-02). 예전에는
// THIRDWEB_CLIENT_ID 가 없으면 페이지 전체가 "베팅을 실행할 수 없다"는 문장으로 바뀌었는데,
// 견적과 verex 주문 링크는 thirdweb 없이 돌아가므로 그 문장은 거짓이었다. 이제 그 경우에는
// 칩만 숨기고 그리드와 드로어는 그대로 보인다.
import { ThirdwebProvider, ConnectButton, useActiveAccount, lightTheme } from "thirdweb/react";
import { sepolia } from "thirdweb/chains";
import { useMemo, useState } from "react";
import type { ThirdwebClient } from "thirdweb";
import { makeThirdwebClient } from "@/lib/thirdweb-client";
import type { AaBundlerEnv } from "@/lib/aa-bundler";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import BetDrawer from "./BetDrawer";

export type MarketCard = {
  slug: string;
  title: string;
  status: string;
  closesAt: string | null;
  outcomes: { label: string; price: number }[];
};

// /live/aa 와 같은 이유(2026-08-04): 기본 라이트 테마 버튼이 흰 배경에 묻힌다.
const connectButtonTheme = lightTheme({
  colors: { primaryButtonBg: "var(--primary)", primaryButtonText: "var(--primary-foreground)" },
});

/// 상단 지갑 칩 — 이 파일에서 thirdweb 이 필요한 유일한 부분. client 가 있을 때만
/// ThirdwebProvider 안에서 렌더된다(`useActiveAccount` 는 그 Provider 가 있어야 한다).
function WalletChip({
  client,
  aaEnv,
  t,
}: {
  client: ThirdwebClient;
  aaEnv: AaBundlerEnv;
  t: (ko: string, en: string) => string;
}) {
  const account = useActiveAccount();
  // §3 — 연결되면 스마트 계정 주소 + "Smart account" 태그로 바뀐다. thirdweb 이
  // accountAbstraction 으로 연결 자체를 스마트 계정으로 감싸므로, 여기 보이는 주소가 곧
  // (counterfactual 일 수 있는) 스마트 계정 주소다.
  return (
    <>
      {account && (
        <span className="poc-badge poc-badge-live">{t("스마트 계정", "Smart account")}</span>
      )}
      <ConnectButton
        client={client}
        accountAbstraction={{ chain: sepolia, sponsorGas: aaEnv.sponsorGas }}
        theme={connectButtonTheme}
      />
    </>
  );
}

/// 마켓 그리드 + Bet 드로어. thirdweb 과 무관하다 — 드로어는 /api/markets/quote 만 부른다.
function MarketsGrid({
  markets,
  t,
}: {
  markets: MarketCard[];
  t: (ko: string, en: string) => string;
}) {
  const [selected, setSelected] = useState<MarketCard | null>(null);

  return (
    <>
      {markets.length === 0 ? (
        <p className="sub" style={{ marginTop: 16 }}>
          {t("열려 있는 마켓이 없습니다.", "No open markets right now.")}
        </p>
      ) : (
        <div className="poc-grid" style={{ marginTop: 16 }}>
          {markets.map((m) => (
            <div key={m.slug} className="panel">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>{m.title}</strong>
              </div>
              <p className="sub" style={{ marginTop: 6, fontSize: 13 }}>
                {m.outcomes.map((o, i) => (
                  <span key={o.label}>
                    {i > 0 && " / "}
                    {o.label} <b>{o.price.toFixed(2)}</b>
                  </span>
                ))}
              </p>
              {m.closesAt && (
                <p className="sub" style={{ marginTop: 4, fontSize: 12 }}>
                  {t("마감 ", "Closes ")}
                  {new Date(m.closesAt).toLocaleDateString()}
                </p>
              )}
              <button type="button" style={{ marginTop: 8 }} onClick={() => setSelected(m)}>
                {t("베팅", "Bet")}
              </button>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <BetDrawer market={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}

export default function MarketsClient({
  markets,
  clientId,
  aaEnv,
}: {
  markets: MarketCard[];
  clientId: string;
  aaEnv: AaBundlerEnv;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const client = useMemo(() => (clientId ? makeThirdwebClient(clientId) : null), [clientId]);

  return (
    <div style={{ marginTop: 16 }}>
      {client ? (
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>
          <ThirdwebProvider>
            <WalletChip client={client} aaEnv={aaEnv} t={t} />
          </ThirdwebProvider>
        </div>
      ) : (
        <p className="sub" style={{ fontSize: 13 }}>
          {t(
            "THIRDWEB_CLIENT_ID 가 없어 지갑 칩만 숨겼습니다. 견적과 verex 주문 링크는 지갑 없이도 됩니다.",
            "THIRDWEB_CLIENT_ID is not set, so only the wallet chip is hidden — quotes and the verex order link work without it.",
          )}
        </p>
      )}
      <MarketsGrid markets={markets} t={t} />
    </div>
  );
}
