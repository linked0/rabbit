"use client";

// JBroker 의 화면 (2026-12-23): JYSE 가 열렸는지와 JAYX 의 가격, 기다리는 주문, 체결된 주문. 5초마다 다시 읽는다.
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { tok, usd } from "@/lib/jbacked-scenarios";
import type { BrokerState } from "@/lib/jbroker";
import { useDemo } from "../live/_demo/useDemo";

const NY = (lang: string, iso: string, withDate = false) =>
  new Date(iso).toLocaleString(lang === "ko" ? "ko-KR" : "en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    ...(withDate ? { month: "short", day: "numeric" } : {}),
  });
/// 창구 0x1488…6B71 의 3번 주문.
const short = (ref: string) => {
  const [desk, id] = ref.split("#");
  return { desk: `${desk.slice(0, 6)}…${desk.slice(-4)}`, id };
};

function Kpi({ label, value }: { label: string; value: string }) {
  return <div className="kpi"><div className="label">{label}</div><div className="value" style={{ fontSize: 19 }}>{value}</div></div>;
}

export default function Broker() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { state, error } = useDemo<BrokerState>("/api/jbroker/state", 5000);
  if (error) return <p className="err">{t("JBroker의 상태를 읽지 못했습니다.", "JBroker's state couldn't be read.")} ({error})</p>;
  if (!state) return <p className="sub">{t("읽는 중…", "Reading…")}</p>;
  const { quote, waiting, fills } = state;
  const who = (ref: string, scenario: boolean) => {
    const r = short(ref);
    return (
      <>
        {t(`창구 ${r.desk}, ${r.id}번 주문`, `Desk ${r.desk}, order ${r.id}`)}
        <span className="jv-sub">{scenario ? t("시나리오", "Scenario") : t("손으로 하는 창구", "Desk you try by hand")}</span>
      </>
    );
  };
  return (
    <>
      <div className="panel">
        <h2>{t("JYSE와 JAYX", "JYSE and JAYX")}</h2>
        <div className="kpis">
          <Kpi label="JYSE" value={quote.open ? t("열림", "Open") : t("주말 휴장", "Closed for the weekend")} />
          <Kpi label={t("JAYX 공식 가격", "JAYX official price")} value={`$${quote.price.toFixed(2)}`} />
          <Kpi label={t("매겨진 시각 (뉴욕)", "Priced at (New York)")} value={NY(lang, quote.asOf)} />
        </div>
        <p style={{ margin: "12px 0 0", fontSize: 14 }}>
          <strong className={quote.open ? "pos" : "neg"}>
            {quote.open ? t("지금 JBacked의 주문을 곧바로 체결합니다.", "JBroker fills JBacked's orders right now.") : t("지금은 거래하지 않습니다.", "JBroker isn't trading now.")}
          </strong>{" "}
          {quote.open ? "" : t("새 주문은 일요일 20시(뉴욕)에 JYSE가 다시 열릴 때까지 기다립니다.", "New orders wait until JYSE opens again on Sunday at 20:00 New York time.")}
        </p>
      </div>

      <div className="panel">
        <h2>{t("기다리는 주문", "Waiting orders")}</h2>
        {waiting.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>{t("기다리는 주문이 없습니다.", "No order is waiting.")}</p>
        ) : (
          <table className="jv-table" style={{ fontSize: 14 }}>
            <thead><tr><th>{t("주문", "Order")}</th><th>{t("내용", "What")}</th><th>{t("받은 시각 (뉴욕)", "Placed (New York)")}</th></tr></thead>
            <tbody>
              {waiting.map((w) => (
                <tr key={w.ref}>
                  <td>{who(w.ref, w.scenario)}</td>
                  <td>{w.side === "buy" ? t(`${usd(w.amount)} jUSD어치 사기`, `Buy for ${usd(w.amount)} jUSD`) : t(`JAYX ${tok(w.amount)}주 팔기`, `Sell ${tok(w.amount)} JAYX`)}</td>
                  <td>{NY(lang, w.placedAt, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>{t("체결된 주문", "Filled orders")}</h2>
        {fills.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>{t("아직 체결이 없습니다. JBacked에서 사거나 되팔면 여기에 나옵니다.", "No fills yet. Buy or sell back on JBacked and they show up here.")}</p>
        ) : (
          <table className="jv-table" style={{ fontSize: 14 }}>
            <thead><tr><th>{t("체결", "Fill")}</th><th>{t("거래", "Trade")}</th><th>{t("주문", "Order")}</th></tr></thead>
            <tbody>
              {fills.map((f) => (
                <tr key={f.id}>
                  <td><strong>{f.id}</strong><span className="jv-sub">{NY(lang, f.at, true)}</span></td>
                  <td>
                    {f.side === "buy"
                      ? t(`JAYX ${tok(f.shares)}주를 $${f.price.toFixed(2)}에 샀습니다`, `Bought ${tok(f.shares)} JAYX at $${f.price.toFixed(2)}`)
                      : t(`JAYX ${tok(f.shares)}주를 $${f.price.toFixed(2)}에 팔았습니다`, `Sold ${tok(f.shares)} JAYX at $${f.price.toFixed(2)}`)}
                    <span className="jv-sub">{f.side === "buy" ? t(`${usd(f.jusd)} jUSD를 냈습니다`, `Paid ${usd(f.jusd)} jUSD`) : t(`${usd(f.jusd)} jUSD를 받았습니다`, `Received ${usd(f.jusd)} jUSD`)}</span>
                  </td>
                  <td>{who(f.ref, f.scenario)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="sub" style={{ fontSize: 13, margin: "12px 0 0" }}>
          {t("시나리오는 2026년 12월의 정한 날짜에 예시 가격 100달러로 거래합니다. 주문과 체결은 서버의 메모리에만 있어서 서버가 다시 켜지면 사라지지만, JCustody가 체인에 알린 주식 수는 남습니다.", "Scenarios trade on fixed days in December 2026 at the example price of $100. Orders and fills live only in the server's memory, so a restart clears them, but the share count JCustody reported to the chain stays.")}
        </p>
      </div>
    </>
  );
}
