import Link from "next/link";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import { SEPOLIA_NOTE, WALLET_SCENARIOS } from "@/lib/service-scenarios";
import ServicePage from "../_sepolia/ServicePage";
import Preview from "./Preview";

// Jayverse Wallet 의 "먼저 보고 서명하기" (2026-12-20). 다른 주소의 사이트였던 것을 이 사이트의 화면으로 옮겼다.
export const metadata = { title: "Wallet preview — Jayverse" };

export default function WalletPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <ServicePage
      title={bi("Wallet: preview first, sign second", "지갑: 먼저 보고, 그다음 서명하기")}
      sub={bi(
        "A wallet usually shows you a block of data and asks you to sign. This page runs the transaction first and tells you what would leave your account, who would be allowed to take what, and what looks dangerous.",
        "지갑은 보통 알아보기 힘든 데이터를 보여 주고 서명을 청합니다. 이 화면은 거래를 먼저 돌려 보고, 내 계정에서 무엇이 나가는지, 누가 무엇을 가져갈 수 있게 되는지, 무엇이 위험한지를 알려 줍니다.",
      )}
      scenarios={WALLET_SCENARIOS} note={SEPOLIA_NOTE}
    >
      <div>
        <Preview />
        <div className="panel">
          <h2>{t("더 보기", "More")}</h2>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.8 }}>
            <li><Link href="/live/hooks">Hook Trap</Link>: {t("나쁜 Uniswap v4 풀을 스왑하기 전에 걸러 냅니다.", "catches a bad Uniswap v4 pool before you swap.")}</li>
            <li><Link href="/live/bridge">Bridge &amp; Swap</Link>: {t("한 체인에서 다른 체인으로 jUSD를 보내고, 도착하면 스왑합니다.", "sends jUSD from one chain to another and swaps it on arrival.")}</li>
            <li><Link href="/live/aa">{t("세션 키", "Session keys")}</Link>: {t("지갑이 에이전트에게 한도와 기한이 있는 열쇠를 줍니다.", "the wallet gives an agent a key with a limit and an end date.")}</li>
          </ul>
        </div>
      </div>
    </ServicePage>
  );
}
