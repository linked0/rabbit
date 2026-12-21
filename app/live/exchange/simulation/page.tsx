import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import ServicePage from "../../_sepolia/ServicePage";
import Sim from "./Sim";

export const metadata = { title: "Supply-integrity simulation — Jayverse" };

export default function SimulationPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <ServicePage
      title={bi("Supply-integrity simulation", "공급 무결성 시뮬레이션")}
      sub={bi(
        "A bridge can lose money without anyone breaking a gate. A bug mints tokens that are valid but have nothing behind them, and a gate that works correctly pays them out. This page runs that story, which happened to Liquid, in your browser. No chain is involved.",
        "아무도 문을 부수지 않아도 브리지에서 돈이 샐 수 있습니다. 버그가 유효하지만 담보 없는 토큰을 만들고, 제대로 움직이는 출금 문이 그것을 내줍니다. 리퀴드에서 있었던 그 일을 브라우저 안에서 돌려 봅니다. 체인은 쓰지 않습니다.",
      )}
      back={{ href: "/live/exchange", label: bi("JYVE Exchange", "JYVE 거래소") }}
    >
      <div style={{ maxWidth: 920, marginTop: 18 }}>
        <Sim />
        <div className="panel">
          <h2>{t("왜 경보가 아니라 정지인가", "Why halt instead of alert")}</h2>
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 }}>
            <li>{t("비교할 두 값은 시스템의 장부가 아니라 체인에서 따로 읽은 값이어야 합니다. 장부를 다시 읽으면 같은 거짓말을 한 번 더 볼 뿐입니다.", "The two numbers must come from the chains, not from the system's own books. Reading the books again only repeats the same lie.")}</li>
            <li>{t("두 값이 다르면 그 뒤의 모든 숫자가 의미를 잃습니다. 조금 나빠진 채로 계속 돌릴 수 있는 상태가 아닙니다.", "If the two differ, every number after that means nothing. There is no slightly worse state to keep running in.")}</li>
            <li>{t("경보는 사람이 알아차려야 쓸모가 있습니다. 알아차리지 못한 것이 바로 이 사고였습니다. 그래서 검사가 곧바로 멈춤에 이어져 있습니다.", "An alert only works if a person notices it. Not noticing was the whole accident, so the check leads straight to a halt.")}</li>
          </ol>
        </div>
      </div>
    </ServicePage>
  );
}
