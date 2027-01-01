import Link from "next/link";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import { EXCHANGE, JUSD, JYVE, SEPOLIA_SCAN } from "@/lib/sepolia";
import { EXCHANGE_SCENARIOS, SEPOLIA_NOTE } from "@/lib/service-scenarios";
import ServicePage from "../_sepolia/ServicePage";
import Swap from "./Swap";

// JYVE 거래소 (2026-12-20) — 다른 주소의 사이트였던 것을 이 사이트의 화면으로 옮겼다. 컨트랙트는 그대로 Sepolia 에 있다.
export const metadata = { title: "JYVE Coin Exchange — Jayverse" };

export default function ExchangePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <ServicePage
      title={bi("JYVE Coin Exchange", "JYVE 코인 거래소")}
      sub={bi(
        "A decentralized exchange (DEX), not a bridge: trade JYVE and test jUSD in a pool. JYVE is a token made here, so no oracle reports a price for it. The ratio of the two piles in the pool is the price.",
        "브리지가 아니라 탈중앙 거래소(DEX)입니다. JYVE와 시험용 jUSD를 풀에서 맞바꿉니다. JYVE는 여기서 만든 토큰이라 가격을 알려 줄 오라클이 없습니다. 풀에 쌓인 두 토큰의 비율이 곧 가격입니다.",
      )}
      scenarios={EXCHANGE_SCENARIOS} note={SEPOLIA_NOTE}
    >
      <div>
        <Swap />
        <div className="panel">
          <h2>{t("알아 둘 것", "Good to know")}</h2>
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>
            {t(
              "공개 시험망 Sepolia에서 움직입니다. 두 토큰 모두 값이 없습니다. 여기 jUSD는 이 거래소의 시험용 토큰이라 Verex나 NFT 시장에서 쓰는 jUSD와는 다른 것이고, 서로 옮길 수 없습니다.",
              "This runs on Sepolia, a public test network. Neither token has any value. The jUSD here is this exchange's own test token. It isn't the jUSD that Verex and the NFT Market use, and it can't be moved there.",
            )}
          </p>
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: "10px 0 0" }}>
            <Link href="/live/exchange/simulation">{t("공급 무결성 시뮬레이션", "Supply-integrity simulation")}</Link>{" "}
            {t("에서는 브리지에서 돈이 새는 과정을 직접 돌려 볼 수 있습니다.", "lets you run how a bridge can be drained, step by step.")}
          </p>
          <p className="sub" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            {t("컨트랙트(Etherscan)", "Contracts on Etherscan")}: {[["Exchange", EXCHANGE], ["JYVE", JYVE], ["jUSD", JUSD]].map(([n, a], i) => (
              <span key={n}>{i > 0 && " · "}<a href={`${SEPOLIA_SCAN}/address/${a}`} target="_blank" rel="noreferrer">{n} ↗</a></span>
            ))}
          </p>
        </div>
      </div>
    </ServicePage>
  );
}
