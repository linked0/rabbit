import { headers } from "next/headers";
import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { appMode } from "@/lib/mode";
import { verexUrl } from "@/lib/verex";
import Console from "./Console";

// Trading Agent (/live/trader) — 세션 키로 Verex 에서 매수하는 에이전트 (jay, 2026-12-15). 주문의 maker 는 소유자의 계정이고
// 에이전트는 서명만 한다. 스펙: alice docs/tasks/plan-rabbit-trading-agent-owner-account/session-key-process.md.
// 주소는 공개다(middleware 의 /live/ 규칙). 조작판의 API 는 소유자만 쓸 수 있고, 배포된 사이트에는 조작판이 없다.
export const metadata = {
  title: "Trading Agent",
  description: "An agent that buys on Verex from your own account, within a total and a deadline the exchange enforces.",
};

export default function TraderPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const cloud = appMode() === "cloud";
  const how = (
    <div className="panel">
      <h2>{t("어떻게 돌아가나", "How it works")}</h2>
      <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 }}>
        <li>{t("내가 에이전트의 키를 거래소에 승인합니다. 얼마까지, 언제까지인지 정해서 지갑에서 한 번만 보냅니다.", "You approve the agent's key on the exchange. You set how much and until when, and send it once from your wallet.")}</li>
        <li>{t("에이전트는 내 계정 이름으로 된 매수 주문에 자기 키로 서명합니다. 트랜잭션은 보내지 않습니다.", "The agent signs buy orders in your account's name with its own key. It sends no transaction.")}</li>
        <li>{t("거래소는 체결할 때마다 서명과 승인, 남은 한도를 확인합니다. 그다음 내 계정에서 jUSD를 받고 토큰을 내 계정에 넣습니다.", "On every fill, the exchange checks the signature, your approval and what is left of the total. Then it takes jUSD from your account and puts the tokens there.")}</li>
      </ol>
      <p className="sub" style={{ margin: "12px 0 0" }}>
        {t(
          "에이전트는 팔 수 없고, 돈이나 토큰을 다른 곳으로 보낼 수 없으며, 정한 금액과 시간을 넘길 수 없습니다. 승인은 언제든 해제할 수 있습니다.",
          "The agent can't sell, can't send your money or tokens anywhere, and can't go past the amount or the time. You can revoke the approval whenever you like.",
        )}
      </p>
    </div>
  );
  return (
    <>
      <Nav />
      {/* 조작판 오른쪽에 시나리오 패널이 있다. 1180px 이하에서는 그 패널이 조작판 아래로 내려간다. */}
      <main className={cloud ? undefined : "stack-main"} style={cloud ? undefined : { maxWidth: 1680 }}>
        <BackLink lang={lang} href="/live" ko="라이브" en="Live" />
        <h1>{t("트레이딩 에이전트", "Trading Agent")}</h1>
        <p className="sub">
          {t(
            "내 계정으로 Verex에서 대신 매수하는 에이전트입니다. 산 토큰은 내 계정으로 들어오고, 돈이 에이전트를 거치지 않습니다.",
            "An agent that buys on Verex from your own account. The tokens land in your account, and no money passes through the agent.",
          )}
        </p>
        {cloud ? (
          <>
            {how}
            <div className="panel">
              <p className="sub" style={{ margin: 0 }}>
                {t("조작판은 jay의 로컬 체인에서만 돌아갑니다. 이 사이트에는 설명만 있습니다.", "The console runs only on jay's local chain. This site has the explanation only.")}
              </p>
            </div>
          </>
        ) : (
          <Console portfolioUrl={new URL("portfolio", verexUrl(headers().get("host"))).href}>{how}</Console>
        )}
      </main>
    </>
  );
}
