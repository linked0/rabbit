"use client";

// 쇼핑 에이전트의 예시 저널 — 체인도 지갑도 없이 저널의 모양을 보여 주는 삽화 (2026-12-16, 스토어 ST7).
//
// 시각과 가격은 SCRIPT 에 손으로 적은 값이고, **이유(reason)는 진짜 틱(lib/agent-rule-tick.ts)이 쓰는 문장**이다. 화면이 스스로 예시라고
// 말한다. 판정의 이름과 색은 조작판의 JournalPanel 에서 가져와서 두 화면이 어긋날 수 없다. 12월 15일까지의 각본은 뉴스를 읽고 Verex 에서
// 거래하는 에이전트의 하루였다.

import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { showJusd } from "@/lib/store-items";
import { VERDICT_STYLE, verdictLabel } from "./console/JournalPanel";

const RULE = { budget: 8, limit: 3, maxBuys: 3, until: "17:30" };
const OVER = "price 5.00 is over the limit 3.00 → no purchase";
const WITHIN = "price 3.00 is within the limit 3.00";

type Row = { time: string; price: number; verdict: string; reason: string; ko: string; en: string };

// 열한 번의 확인이 할인 세 번을 지난다: 사기, 같은 할인에서 참기, 품절, 다시 사기, 예산 부족, 기한 끝.
const SCRIPT: Row[] = [
  { time: "09:00", price: 5, verdict: "SKIP_NOT_CROSSED", reason: OVER, ko: "아직 비쌉니다. 대부분의 줄이 이렇습니다.", en: "Still too expensive. Most rows look like this." },
  { time: "10:00", price: 3, verdict: "TRADED", reason: `${WITHIN} → buying 1 → bought for 3.00 jUSD`, ko: "할인이 시작됐습니다. 3 jUSD는 내 계정에서 NFT 시장으로 바로 가고, 당근은 내 계정에 들어옵니다.", en: "A sale started. The 3 jUSD go straight from your account to the NFT Market, and the carrot lands in your account." },
  { time: "11:00", price: 3, verdict: "SKIP_NOT_ARMED", reason: `${WITHIN}, but the rule already bought in this sale → it waits until the price goes back over the limit`, ko: "할인이 이어지지만 한 번만 삽니다.", en: "The sale goes on, but it buys only once." },
  { time: "12:00", price: 5, verdict: "SKIP_NOT_CROSSED", reason: `${OVER} (the rule can buy again at the next sale)`, ko: "할인이 끝났습니다. 다음 할인을 기다립니다.", en: "The sale is over. It waits for the next one." },
  { time: "13:00", price: 3, verdict: "SKIP_EDGE", reason: `${WITHIN} → buying 1 → refused on chain: not enough stock`, ko: "사려고 했지만 품절이라 NFT 시장이 거절했습니다. 나간 돈은 없습니다.", en: "It tried, but the NFT Market was sold out and refused. No money left your account." },
  { time: "14:00", price: 3, verdict: "TRADED", reason: `${WITHIN} → buying 1 → bought for 3.00 jUSD`, ko: "물건이 다시 들어오자 샀습니다.", en: "The carrots were back in stock, so it bought one." },
  { time: "15:00", price: 5, verdict: "SKIP_NOT_CROSSED", reason: `${OVER} (the rule can buy again at the next sale)`, ko: "할인이 또 끝났습니다.", en: "That sale is over too." },
  { time: "16:00", price: 3, verdict: "SKIP_BUDGET", reason: "1 for 3.00 jUSD, but only 2.00 is left → refused on chain: ERC20InsufficientAllowance(…)", ko: "한 번 더 살 수 있는 횟수는 남았지만 예산이 모자랍니다. jUSD 토큰이 거절했습니다.", en: "The rule allows one more purchase, but the budget is too small. The jUSD token refused." },
  { time: "17:00", price: 5, verdict: "SKIP_NOT_CROSSED", reason: OVER, ko: "기한이 30분 남았습니다.", en: "Thirty minutes until the deadline." },
  { time: "18:00", price: 3, verdict: "SKIP_EXPIRED", reason: "the mandate ended at 17:30 → refused on chain: TimestampEnforcer:expired-delegation", ko: "기한이 지났습니다. 아무도 끄지 않았는데 체인이 거절합니다.", en: "The deadline has passed. Nobody switched anything off, and the chain refuses." },
  { time: "19:00", price: 3, verdict: "SKIP_EXPIRED", reason: "the mandate ended at 17:30 → refused on chain: TimestampEnforcer:expired-delegation", ko: "같은 코드가 같은 키로 계속 돌지만 할 수 있는 일이 없습니다.", en: "The same code keeps running with the same key, but there is nothing it can do." },
];

export default function AgentJournalMock() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  // 1 = 첫 줄만 보인 상태. 0부터 시작하면 빈 표라 무엇을 볼지 알 수 없다.
  const [shown, setShown] = useState(1);

  let left = RULE.budget;
  const rows = SCRIPT.slice(0, shown).map((r) => ({ ...r, left: (left -= r.verdict === "TRADED" ? r.price : 0) }));
  const bought = rows.filter((r) => r.verdict === "TRADED").length;
  const expired = rows.some((r) => r.verdict === "SKIP_EXPIRED");
  const done = shown >= SCRIPT.length;

  const kpis: [string, string][] = [
    [t("남은 예산", "Budget left"), `${showJusd(left)} / ${showJusd(RULE.budget)} jUSD`],
    [t("기한", "Deadline"), expired ? t(`${RULE.until} 지남`, `${RULE.until}, passed`) : RULE.until],
    [t("내 계정의 황금 당근", "Golden Carrots in your account"), String(bought)],
    [t("에이전트의 jUSD", "The agent's jUSD"), "0.00"],
  ];

  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <strong>{t("예시 저널", "An example journal")}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={() => setShown((n) => n + 1)} disabled={done}>
            {done ? t("하루 끝", "End of the day") : t("다음 확인 →", "Next check →")}
          </button>
          <button type="button" className="trash" onClick={() => setShown(1)}>{t("처음부터", "Start over")}</button>
        </div>
      </div>
      <p className="sub" style={{ margin: "6px 0 0", fontSize: 13.5 }}>
        {t(
          `체인 없이도 볼 수 있게 손으로 쓴 하루입니다. 작은 글씨의 이유는 진짜 에이전트가 적는 문장을 줄인 것입니다. 규칙은 “${RULE.limit} jUSD 이하면 하나, ${RULE.maxBuys}번까지”이고, 사지 않은 확인도 모두 한 줄로 남습니다. 하지 않은 일은 체인에 남지 않으니, 왜 사지 않았는지는 이 저널에만 있습니다.`,
          `A day written by hand, so you can read it without a chain. The reasons in small print are the real agent's own sentences, shortened. The rule is “one at ${RULE.limit} jUSD or less, up to ${RULE.maxBuys} times”. Checks that bought nothing get a row too: the chain keeps no record of what didn't happen, so only this journal can say why.`,
        )}
      </p>

      <div className="kpis" style={{ marginTop: 12 }}>
        {kpis.map(([label, value]) => (
          <div key={label} className="kpi">
            <div className="label">{label}</div>
            <div className="value" style={{ fontSize: 17 }}>{value}</div>
          </div>
        ))}
      </div>

      <p className="sub" style={{ margin: "12px 0 0", fontSize: 13 }}>
        {t(`${rows.length}번 확인해서 ${bought}번 샀습니다.`, `${rows.length} ${rows.length === 1 ? "check" : "checks"}, ${bought} bought.`)}
      </p>
      <table data-example-journal style={{ marginTop: 6, width: "100%", tableLayout: "fixed", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ width: "30%", textAlign: "left" }}>{t("결과", "Result")}</th>
            <th style={{ width: "20%", textAlign: "left" }}>{t("가격", "Price")}</th>
            <th style={{ textAlign: "left" }}>{t("이유", "Reason")}</th>
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.time} style={{ verticalAlign: "top" }}>
              <td style={{ textAlign: "left" }}>
                <div className="muted" style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{r.time}</div>
                <span className="poc-badge" data-verdict={r.verdict}
                  style={{ background: VERDICT_STYLE[r.verdict].bg, color: VERDICT_STYLE[r.verdict].fg, display: "inline-block", whiteSpace: "normal" }}>
                  {verdictLabel(r.verdict, lang)}
                </span>
              </td>
              <td style={{ textAlign: "left", fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{showJusd(r.price)}</td>
              <td style={{ textAlign: "left", overflowWrap: "anywhere" }}>
                {pick(lang, r.ko, r.en)}
                <div className="muted" style={{ marginTop: 3, fontSize: 12 }}>{r.reason}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
