"use client";

// UMA 오라클로 끝나는 마켓의 진행 (2026-12-20). 보기만 한다: 제안, 이의 제기, 투표는 운영자와 시험 계좌의 일이고 Verex 사이트에 있다.
import * as React from "react";
import { getUmaLifecycle, type UmaAnswer, type UmaLifecycle } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import { Sk } from "./bits";
import s from "./verex.module.css";

const POLL_MS = 10_000;

export default function Oracle({ slug, resolved }: { slug: string; resolved: boolean }) {
  const { t, p } = useVerex();
  const [life, setLife] = React.useState<UmaLifecycle | null | undefined>(undefined);
  React.useEffect(() => {
    let alive = true;
    const load = () => void getUmaLifecycle(slug).then((x) => alive && setLife(x), () => alive && setLife((old) => old ?? null));
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [slug]);

  const o = life?.oracle;
  const state = resolved ? "Settled" : o?.state;
  const answer = (a: UmaAnswer) => <strong className={a === "Yes" ? s.yesText : a === "No" ? s.noText : undefined}>{a === "Unresolvable" ? t("uma.answer.Unresolvable") : a}</strong>;
  const steps: Record<string, string> = {
    Requested: p("아직 제안된 답이 없습니다. 마감 뒤에 누군가 보증금을 걸고 답을 제안합니다.", "No answer has been proposed yet. After closing, someone proposes one and puts down a bond."),
    Proposed: p("답이 제안됐습니다. 이의를 제기할 수 있는 기간이고, 아무도 이의가 없으면 그대로 확정됩니다.", "An answer is proposed. It can be disputed for a while, and it stands if nobody does."),
    Expired: p("이의 없이 기간이 끝났습니다. 제안된 답이 확정됩니다.", "The window closed with no dispute, so the proposed answer stands."),
    Disputed: p("이의가 제기되어 투표로 정합니다. 그동안 마켓은 멈춰 있습니다.", "The answer is disputed, so a vote decides. The market is frozen until then."),
    Resolved: p("투표가 끝났습니다. 곧 마켓에 반영됩니다.", "The vote is over and will be applied to the market soon."),
    Settled: t("uma.settledOnChain"),
  };

  return (
    <section className="panel" data-verex-oracle>
      <h2>{t("uma.title")}</h2>
      {life === undefined ? <Sk block /> : !o || !state ? <p className={s.fine} style={{ margin: 0 }}>{t("uma.stateUnavailable")}</p> : (
        <>
          {state !== "Invalid" && <div className={s.kv}><span>{t("uma.stateLabel")}</span><strong>{t(`uma.state.${state}`)}</strong></div>}
          {o.proposedAnswer && <div className={s.kv}><span>{t("uma.proposedLabel")}</span>{answer(o.proposedAnswer)}</div>}
          {o.verdict && <div className={s.kv}><span>{t("uma.verdictLabel")}</span>{answer(o.verdict)}</div>}
          <div className={s.kv}><span>{p("보증금", "Bond")}</span><span>{o.bond} {o.bondCurrency}</span></div>
          <p className={s.fine}>{steps[state]}</p>
        </>
      )}
    </section>
  );
}
