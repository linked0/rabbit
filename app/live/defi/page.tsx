import Link from "next/link";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import { JEETH, JWEETH, POOL, SEPOLIA_SCAN } from "@/lib/sepolia";
import { DEFI_SCENARIOS, SEPOLIA_NOTE } from "@/lib/service-scenarios";
import ServicePage from "../_sepolia/ServicePage";
import PracticePool from "./PracticePool";
import Vault from "./Vault";

// DeFi — jeETH (2026-12-20). 다른 주소의 사이트였던 것을 이 사이트의 화면으로 옮겼다. 컨트랙트는 그대로 Sepolia 에 있다.
export const metadata = { title: "DeFi jeETH — Jayverse" };

export default function DefiPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <ServicePage
      title={bi("DeFi: jeETH", "DeFi: jeETH")}
      sub={bi(
        "EtherFi's design, rebuilt from scratch for study. Deposit test ETH and you get jeETH, a token whose balance grows with rewards. Wrap it and you get jweETH, whose count stays the same.",
        "EtherFi의 구조를 공부하려고 처음부터 다시 만든 것입니다. 시험용 ETH를 맡기면 보상에 따라 잔고가 늘어나는 jeETH를 받고, 그것을 감싸면 개수가 변하지 않는 jweETH가 됩니다.",
      )}
      scenarios={DEFI_SCENARIOS} note={SEPOLIA_NOTE}
    >
      <div>
        <Vault />
        <PracticePool />
        <div className="panel">
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>
            {t("공개 시험망 Sepolia에서 움직이고 토큰에는 값이 없습니다. 주식 토큰을 담보로 쓸 때의 가격 문제는 ", "This runs on Sepolia, a public test network, and the tokens have no value. For the price problem of stock tokens used as collateral, see ")}
            <Link href="/live/weekend">Weekend Price</Link>{t("에서 볼 수 있습니다.", ".")}
          </p>
          <p className="sub" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            {t("컨트랙트(Etherscan)", "Contracts on Etherscan")}: {[[t("풀", "Pool"), POOL], ["jeETH", JEETH], ["jweETH", JWEETH]].map(([n, a], i) => (
              <span key={n}>{i > 0 && " · "}<a href={`${SEPOLIA_SCAN}/address/${a}`} target="_blank" rel="noreferrer">{n} ↗</a></span>
            ))}
          </p>
        </div>
      </div>
    </ServicePage>
  );
}
