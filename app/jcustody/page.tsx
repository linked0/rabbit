import CompanyPage from "../_company/CompanyPage";
import { bi } from "@/lib/demo-scenarios";
import Custody from "./Custody";

// JCustody (/jcustody) — 상단 메뉴에 있는 지어낸 수탁 기관 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E2).
// 서버는 lib/jcustody.ts 와 /api/jcustody. jJAYX 뒤의 JAYX 를 보관하고, 체인의 주식 피드에 그 수를 쓰는 유일한 곳이다.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "JCustody (make-believe custodian)",
  description: "A make-believe custodian for testing. It keeps the made-up shares behind jJAYX and reports their number to the chain.",
  robots: { index: false, follow: false },
};

export default function JCustodyPage() {
  return (
    <CompanyPage
      name="JCustody"
      notice={bi("The shares it keeps are made up, and there is no vault behind it. It has no link to any real custodian or bank.", "보관하는 주식은 지어낸 것이고, 그 뒤에 금고는 없습니다. 실제 수탁 기관이나 은행과는 관계가 없습니다.")}
      sub={bi("A custodian. It keeps the JAYX shares behind jJAYX and is the only one that writes their number to the share feed on the chain.", "수탁 기관입니다. jJAYX 뒤의 JAYX 주식을 보관하고, 체인의 주식 피드에 그 수를 쓰는 유일한 곳입니다.")}
      how={[
        bi(
          "Shares come in and go out only with a fill from JBroker, and each fill counts once. After every change JCustody reports the new count to the feed, and the jJAYX token reads that feed: it refuses to mint more tokens than the last report, or to trust a report older than an hour.",
          "주식은 JBroker의 체결로만 들어오고 나가며, 체결 하나는 한 번만 셉니다. 바뀔 때마다 JCustody가 새 주식 수를 피드에 알리고, jJAYX 토큰은 그 피드를 읽습니다. 마지막 보고보다 많이 발행하지 않고, 한 시간이 지난 보고는 믿지 않습니다.",
        ),
        bi(
          "That is also the limit. The chain can't look into a vault, so it believes whatever number the custodian writes. Report 5 more than JCustody holds, and the token lets 5 more be issued with nothing behind them. A true report afterwards stops further minting but doesn't remove tokens that already exist.",
          "그게 한계이기도 합니다. 체인은 금고 안을 볼 수 없어서 수탁 기관이 쓰는 숫자를 그대로 믿습니다. JCustody가 가진 것보다 5주 많게 알리면, 토큰은 아무것도 받치지 않는 5개를 더 발행하게 해 줍니다. 나중에 참된 수를 알려도 더 찍는 것만 막을 뿐, 이미 있는 토큰은 사라지지 않습니다.",
        ),
        bi(
          "In the real world a regulated custodian keeps the shares in an account set apart for that one product, and auditors check it. Here the count lives in the server's memory. If the server restarts, JCustody loses its records while the chain keeps its last report, and the page says so instead of showing an empty account as if it were true.",
          "실제로는 규제를 받는 수탁 기관이 그 상품만을 위한 별도 계좌에 주식을 보관하고, 감사인이 확인합니다. 여기서는 주식 수가 서버의 메모리에 있습니다. 서버가 다시 켜지면 JCustody는 장부를 잃고 체인에는 마지막 보고가 남는데, 그때 페이지는 빈 장부를 참인 것처럼 보이지 않고 장부를 잃었다고 알립니다.",
        ),
      ]}
      links={[
        { href: "/jbroker", label: bi("JBroker, which brings the shares", "주식을 가져오는 JBroker") },
        { href: "/live/jbacked", label: bi("JBacked, which issues the token", "토큰을 발행하는 JBacked") },
        { href: "/jyse", label: bi("JYSE, where the share trades", "주식을 사고파는 JYSE") },
      ]}
    >
      <Custody />
    </CompanyPage>
  );
}
