"use client";

// Hook Trap 의 조작판 (2026-12-19). 왼쪽은 지금 체인에서 읽은 견적과 잔고, 차단 목록이고 오른쪽은 시나리오 여섯 개다.
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { HOOK_SCENARIOS, type HookState, type PoolName, type Quoted } from "@/lib/hook-scenarios";
import DemoScenarios from "../_demo/DemoScenarios";
import { useDemo } from "../_demo/useDemo";

const POOLS: Record<PoolName, Bi> = {
  control: bi("Control pool, no hook", "비교용 풀, 훅 없음"),
  trap: bi("Quote trap", "견적 함정"),
  honeypot: bi("Honeypot", "허니팟"),
  twin: bi("Second pool with the honeypot's code", "허니팟과 코드가 같은 두 번째 풀"),
};
const short = (hex: string) => `${hex.slice(0, 8)}…${hex.slice(-4)}`;

export default function Console() {
  const { lang } = useLang();
  const t = (en: string, ko: string) => pick(lang, ko, en);
  const { state, error, reload } = useDemo<HookState>("/api/hooks/state");

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        {error && (
          <div className="panel" role="alert">
            <p style={{ margin: 0, overflowWrap: "anywhere" }}><strong>{t("The demo can't run right now.", "지금은 데모를 돌릴 수 없습니다.")}</strong> {error}</p>
          </div>
        )}
        {state && <Live s={state} t={t} lang={lang} />}
      </div>
      <DemoScenarios scenarios={HOOK_SCENARIOS} api="/api/hooks" onDone={reload} />
    </div>
  );
}

function Live({ s, t, lang }: { s: HookState; t: (en: string, ko: string) => string; lang: "ko" | "en" }) {
  const quote = (q: Quoted) => (
    <>
      {q.out} tCASH
      <span className="jv-sub">{t(`${q.missing} less than the pool's price`, `풀의 가격보다 ${q.missing} 적음`)}</span>
    </>
  );
  return (
    <>
      <div className="panel">
        <h2>{t("If you sold 100 tMEME now", "지금 tMEME 100개를 판다면")}</h2>
        <table className="jv-table" style={{ fontSize: 13 }}>
          <thead><tr><th>{t("Pool", "풀")}</th><th>{t("Careless quote", "허술한 견적")}</th><th>{t("Careful quote", "꼼꼼한 견적")}</th></tr></thead>
          <tbody>
            {s.pools.map((p) => (
              <tr key={p.name}>
                <td>
                  <strong>{pick(lang, POOLS[p.name].ko, POOLS[p.name].en)}</strong>
                  {p.blocked && <span className="jv-tag" style={{ color: "var(--red)" }}>{t("blocked", "차단됨")}</span>}
                  {p.hook && p.family && <span className="jv-sub">{t("hook", "훅")} {short(p.hook)}<br />{t("code", "코드")} {short(p.family)}</span>}
                </td>
                <td>{quote(p.careless)}</td>
                <td>{quote(p.careful)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="sub" style={{ fontSize: 12.5, margin: "12px 0 0" }}>
          {t(
            "The careless quote asks Uniswap's Quoter with no sender and no gas limit. The careful one runs the trade itself, with the trader's account and a gas limit of 500,000. A quote far below the pool's price is a warning too, but in a pool with little money an honest quote can look the same.",
            "허술한 견적은 보내는 계정도 가스 한도도 없이 유니스왑의 Quoter에 묻습니다. 꼼꼼한 견적은 거래자의 계정과 가스 한도 500,000을 넣고 거래 자체를 미리 돌려 봅니다. 견적이 풀의 가격보다 크게 낮은 것도 경고이기는 하지만, 돈이 적게 든 풀에서는 정직한 견적도 그렇게 보일 수 있습니다.",
          )}
        </p>
      </div>
      <div className="panel">
        <h2>{t("The block list", "차단 목록")}</h2>
        {s.blocked.length ? (
          <table className="jv-table" style={{ fontSize: 13 }}>
            <thead><tr><th>{t("Hook code", "훅 코드")}</th><th>{t("The bad sell behind it", "근거가 된 나쁜 매도")}</th></tr></thead>
            <tbody>
              {s.blocked.map((b) => (
                <tr key={b.family}>
                  <td>{short(b.family)}</td>
                  <td>
                    {t(`The pool paid out ${b.paidOut} tCASH and the trader got ${b.got}.`, `풀은 ${b.paidOut} tCASH를 내줬는데 거래자는 ${b.got}만 받았습니다.`)}
                    <span className="jv-sub">{t("transaction", "거래")} {short(b.tx)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="sub" style={{ margin: 0 }}>{t("Empty. Scenarios 5 and 6 each add the honeypot's code.", "비어 있습니다. 5번이나 6번 시나리오를 돌리면 허니팟의 코드가 올라갑니다.")}</p>
        )}
      </div>
      <div className="panel">
        <h2>{t("The trader", "거래자")}</h2>
        <p style={{ margin: 0, fontSize: 14 }}>{s.trader.cash} tCASH · {s.trader.meme} tMEME</p>
        <p className="sub" style={{ fontSize: 12.5, margin: "6px 0 0" }}>{t(`Test account ${short(s.trader.address)}. It gets more test coins when it runs low.`, `시험용 계정 ${short(s.trader.address)}. 코인이 모자라면 시험 코인을 더 받습니다.`)}</p>
      </div>
    </>
  );
}
