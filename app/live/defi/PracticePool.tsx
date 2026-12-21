"use client";

// 연습용 풀 — 보상과 손실이 지분의 값을 어떻게 움직이는지 브라우저 안에서만 돌려 본다.
import { useReducer } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { PRACTICE_START, practice, rateOf, type Practice } from "@/lib/defi";
import s from "../_sepolia/ui.module.css";

const n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 4 });

export default function PracticePool() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [p, move] = useReducer(practice, PRACTICE_START);
  const rate = rateOf(p);
  const said: Record<Practice["last"], string> = {
    start: t("다른 사람들이 10 ETH를 맡겨 둔 풀입니다. 아래 단추를 눌러 보세요.", "Other people have put 10 ETH into this pool. Press a button below."),
    deposit: t("맡긴 ETH와 새 지분이 같은 비율로 늘어서 지분의 값은 그대로입니다. 그래서 늦게 온 사람이 앞서 쌓인 보상을 가져가지 못합니다.", "The ETH and the shares grew by the same ratio, so the value of a share didn't move. A late arrival can't take rewards earned before they came."),
    reward: t("ETH만 늘고 지분은 그대로라 지분 하나의 값이 올랐습니다. 아무도 토큰을 보내지 않았는데 모두의 jeETH 잔고가 늘어납니다. 이것이 리베이스입니다.", "The ETH grew and the shares didn't, so each share is worth more. Every jeETH balance goes up although nobody sent a token. That is the rebase."),
    slash: t("ETH가 줄어서 지분 하나의 값이 내렸습니다. 손실도 모두가 지분만큼 나눠 집니다.", "The ETH shrank, so each share is worth less. Everyone takes the loss in proportion to their shares."),
  };
  return (
    <div className={`panel ${s.root}`}>
      <h2>{t("연습용 풀로 셈 보기", "See the math on a practice pool")}</h2>
      <p className={s.fine} style={{ marginTop: 0 }}>{t("숫자는 지어낸 것이고 체인을 쓰지 않습니다. 진짜 풀의 보상과 손실은 검증인에게서 오는 것이라 단추로 만들 수 없습니다.", "The numbers are made up and no chain is involved. In a real pool, rewards and losses come from validators, not from buttons.")}</p>
      <div className={s.row} style={{ margin: "12px 0" }}>
        <button type="button" className="ghost" onClick={() => move({ type: "deposit", eth: 1 })}>{t("내가 1 ETH 맡기기", "I deposit 1 ETH")}</button>
        <button type="button" className="ghost" onClick={() => move({ type: "reward", eth: 0.5 })}>{t("보상 +0.5 ETH", "Reward +0.5 ETH")}</button>
        <button type="button" className="ghost" onClick={() => move({ type: "slash", eth: 0.5 })}>{t("손실 −0.5 ETH", "Loss −0.5 ETH")}</button>
        <button type="button" onClick={() => move({ type: "reset" })}>{t("처음부터", "Start over")}</button>
      </div>
      <div className={s.kv}><span>{t("지분 하나의 값 = 모인 ETH ÷ 지분", "Value of a share = ETH in the pool ÷ shares")}</span><span data-practice-rate>{n(p.pooled)} ÷ {n(p.shares)} = <strong>{n(rate)}</strong></span></div>
      <div className={s.kv}><span>{t("내 jeETH = 내 지분 × 지분의 값", "My jeETH = my shares × value of a share")}</span><span data-practice-mine>{n(p.mine)} × {n(rate)} = <strong>{n(p.mine * rate)}</strong></span></div>
      <div className={s.kv}><span>{t("1 ETH를 맡기면 받는 지분 = 1 ÷ 지분의 값", "Shares for 1 ETH = 1 ÷ value of a share")}</span><span><strong>{n(1 / rate)}</strong></span></div>
      <div className={s.note} role="status">{said[p.last]}</div>
    </div>
  );
}
