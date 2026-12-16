"use client";

// 저널과 포지션 (B5). 사지 않은 확인도 모두 남는다. 하지 않은 일은 체인에 없어서, 여기가 유일한 기록이다.
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { DeskTick, TraderDesk } from "@/lib/trader-desk";

/// 같은 규칙의 같은 결과가 이어지면 한 줄로 접는다. 15초마다 한 줄이면 매수가 묻힌다.
export function fold(ticks: DeskTick[]): { tick: DeskTick; times: number; since: string }[] {
  const rows: { tick: DeskTick; times: number; since: string }[] = [];
  for (const x of ticks) {
    const last = rows.at(-1);
    if (last && x.verdict !== "TRADED" && last.tick.ruleId === x.ruleId && last.tick.verdict === x.verdict && last.tick.reason === x.reason) {
      last.times++;
      last.since = x.at;
    } else rows.push({ tick: x, times: 1, since: x.at });
  }
  return rows;
}

export function JournalPanel({ desk }: { desk: TraderDesk }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const at = (iso: string) => new Date(iso).toLocaleString(lang === "ko" ? "ko-KR" : "en-US", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
  const name = (x: DeskTick) => {
    switch (x.verdict) {
      case "TRADED": return x.confirmed ? t("매수", "Bought") : t("답이 없음", "No answer");
      case "SKIP_NOT_CROSSED": return t("아직 비쌈", "Not below your price");
      case "SKIP_NOT_ARMED": return t("다시 사지 않음", "No second buy");
      case "SKIP_BUDGET": return t("남은 한도가 모자람", "Not enough left to spend");
      case "SKIP_EXHAUSTED": return t("한도를 다 씀", "Total spent");
      case "SKIP_EXPIRED": return t("승인이 끝남", "Approval ended");
      case "SKIP_REFUSED": return t("Verex가 거절함", "Verex refused");
      default: return t("가격을 확인하지 못함", "Couldn't check the price");
    }
  };
  const color = (x: DeskTick) =>
    x.verdict === "TRADED" ? (x.confirmed ? "var(--green)" : "var(--red)") : x.verdict === "SKIP_REFUSED" || x.verdict === "SKIP_EXPIRED" ? "var(--red)" : undefined;

  return (
    <div className="panel">
      <h2>{t("4. 저널", "4. Journal")}</h2>
      {desk.journal.length === 0 ? (
        <p className="sub" style={{ margin: 0 }}>{t("아직 기록이 없습니다. 에이전트가 가격을 볼 때마다, 사지 않아도 한 줄씩 남습니다.", "Nothing yet. Every check leaves a line here, even when the agent doesn't buy.")}</p>
      ) : (
        <div style={{ maxHeight: 420, overflowY: "auto" }}>
          <table style={{ tableLayout: "fixed" }}>
            <thead>
              <tr>
                <th style={{ width: "24%" }}>{t("시각", "Time")}</th>
                <th style={{ textAlign: "left" }}>{t("결과", "Result")}</th>
                <th style={{ width: "20%" }}>{t("남은 한도", "Left to spend")}</th>
              </tr>
            </thead>
            <tbody>
              {fold(desk.journal).map(({ tick: x, times, since }) => (
                <tr key={x.id} style={{ verticalAlign: "top" }}>
                  <td>
                    {at(x.at)}
                    {times > 1 && <span className="sub" style={{ display: "block", margin: 0, fontSize: 12 }}>{t(`${at(since)}부터 ${times}번`, `${times} times since ${at(since)}`)}</span>}
                  </td>
                  <td style={{ textAlign: "left", overflowWrap: "anywhere" }}>
                    <strong style={{ color: color(x) }}>{name(x)}</strong>
                    <span className="sub" style={{ display: "block", margin: "2px 0 0", fontSize: 12 }}>{x.marketSlug} · {x.reason}</span>
                  </td>
                  <td>{x.capLeft === null ? "—" : x.capLeft.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PositionsPanel({ desk }: { desk: TraderDesk }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div className="panel">
      <h2>{t("5. 내 계정의 토큰", "5. Tokens in your account")}</h2>
      {desk.positions === null ? (
        <p className="err" style={{ margin: 0 }}>{t("Verex가 답하지 않아 읽지 못했습니다.", "Verex isn't answering, so they couldn't be read.")}</p>
      ) : desk.positions.length === 0 ? (
        <p className="sub" style={{ margin: 0 }}>{t("아직 없습니다. 에이전트가 산 토큰은 여기, 내 계정에 나타납니다.", "None yet. What the agent buys shows up here, in your own account.")}</p>
      ) : (
        <>
          <table>
            <thead>
              <tr><th>{t("마켓", "Market")}</th><th>{t("토큰", "Tokens")}</th><th>{t("지금 가치 (쓴 돈)", "Worth now (cost)")}</th></tr>
            </thead>
            <tbody>
              {desk.positions.map((p) => (
                <tr key={`${p.slug}:${p.outcome}`}>
                  <td style={{ overflowWrap: "anywhere" }}>{p.slug}</td>
                  <td>{p.tokens.toFixed(2)} {p.outcome}</td>
                  <td>{p.value.toFixed(2)} ({p.costBasis.toFixed(2)}) jUSD</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sub" style={{ margin: "10px 0 0", fontSize: 12 }}>{t("내가 Verex에서 직접 산 것도 함께 보입니다.", "Anything you bought on Verex yourself is listed here too.")}</p>
        </>
      )}
    </div>
  );
}
