"use client";

import { useReducer } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { SIM_START, gapOf, simulate, type SimLog } from "@/lib/supply-sim";
import s from "../../_sepolia/ui.module.css";

const TONE: Record<SimLog["kind"], string | undefined> = { info: undefined, ok: s.okText, warn: s.warnText, bad: s.badText };

export default function Sim() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [sim, act] = useReducer(simulate, SIM_START);
  const gap = gapOf(sim);
  return (
    <div className={s.root}>
      <div className="panel">
        <div className={s.stats}>
          <div><span>{t("원래 체인에 잠긴 양(준비금)", "Locked on the source chain (the reserve)")}</span><b className={sim.locked < 0 ? s.badText : undefined} data-locked>{sim.locked}</b></div>
          <div><span>{t("건너편에서 발행된 양", "Minted on the other side")}</span><b data-minted>{sim.minted}</b></div>
          <div><span>{t("두 값의 차이", "Difference")}</span><b className={gap ? s.badText : s.okText} data-gap>{gap}</b></div>
        </div>
        <div className={`${s.note} ${gap || sim.halted ? s.bad : s.ok}`} role="status">
          {sim.locked < 0 ? t(`준비금이 ${-sim.locked}만큼 모자랍니다. 이미 돈이 나간 뒤입니다.`, `The reserve is ${-sim.locked} short. The money has already left.`)
            : gap ? t(`담보 없는 토큰이 ${gap}개 있습니다.`, `${gap} tokens have nothing behind them.`)
            : t("발행량과 잠긴 양이 같습니다.", "Minted equals locked.")}
          {sim.halted && <strong> {t("브리지가 멈췄습니다.", "The bridge is halted.")}</strong>}
        </div>
        <table className="jv-table" style={{ marginTop: 14, fontSize: 13 }}>
          <thead><tr><th>{t("묻는 것", "The question")}</th><th>{t("답하는 곳", "Who answers")}</th><th>{t("지금", "Now")}</th></tr></thead>
          <tbody>
            <tr><td>{t("유효한 토큰인가?", "Is this a valid token?")}</td><td>{t("출금 문", "The withdrawal gate")}</td><td className={s.okText}>{t("늘 그렇다", "Always yes")}</td></tr>
            <tr><td>{t("담보를 두고 발행했나?", "Was it minted with something behind it?")}</td><td>{t("발행량과 잠긴 양의 비교", "Minted compared with locked")}</td><td className={gap ? s.badText : s.okText}>{gap ? t("아니다", "No") : t("그렇다", "Yes")}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="panel">
        <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
          <button type="button" className="ghost" onClick={() => act({ type: "lock", amount: 100 })}>{t("① 정상 입금: 100을 잠그고 100을 발행", "① Honest deposit: lock 100, mint 100")}</button>
          <button type="button" className="ghost" onClick={() => act({ type: "bug", amount: 50 })}>{t("② 발행 버그: 담보 없이 50을 발행", "② Minting bug: mint 50 with nothing locked")}</button>
          <button type="button" className="ghost" onClick={() => act({ type: "check" })}>{t("③ 발행량과 잠긴 양을 비교", "③ Compare minted with locked")}</button>
          <button type="button" className="ghost" onClick={() => act({ type: "redeem", amount: sim.mine })}>{t(`④ 전부 출금(${sim.mine})`, `④ Withdraw everything (${sim.mine})`)}</button>
          <button type="button" onClick={() => act({ type: "reset" })}>{t("처음부터", "Start over")}</button>
        </div>
        <p className={s.fine}>
          {t("먼저 ① ② ④를 눌러 보세요. 출금 문은 제 일을 다 했는데도 준비금이 0 아래로 내려갑니다. 처음으로 돌아가 ① ② ③ ④를 누르면 ③에서 브리지가 멈추고 ④가 막힙니다. 문은 같고, 다른 것은 비교 하나입니다.",
            "Press ① ② ④ first. The gate does its job, and the reserve still falls below zero. Start over and press ① ② ③ ④. Step ③ halts the bridge and ④ is blocked. The gate is the same. The comparison is the only difference.")}
        </p>
      </div>
      <div className="panel">
        <h2>{t("일어난 일", "What happened")}</h2>
        <ol className={s.log} aria-live="polite">{sim.log.map((l, i) => <li key={i} className={TONE[l.kind]}>{i + 1}. {pick(lang, l.text.ko, l.text.en)}</li>)}</ol>
      </div>
    </div>
  );
}
