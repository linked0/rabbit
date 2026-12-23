"use client";

// JBacked 의 조작판 (2026-12-22). 창구 둘을 본다: 손으로 만지는 「내 창구」와, 마지막 시나리오가 쓴 창구(읽기만).
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { SCENARIOS, WHY, type JBackedState } from "@/lib/jbacked-scenarios";
import DemoScenarios from "../_demo/DemoScenarios";
import { ask, useDemo } from "../_demo/useDemo";
import { ActionsPanel, DeskPanel, HoldersPanel, OrdersPanel } from "./Panels";

/// 내 창구에 한 가지 일을 한다. 거절되면 why 에, 증권사가 쉬어서 주문이 기다리면 waiting 에 담긴다.
export type Act = (body: Record<string, unknown>) => Promise<{ why?: string; waiting?: boolean }>;

export default function Console() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { state, error, reload } = useDemo<JBackedState>("/api/jbacked/state");
  const [view, setView] = useState<"yours" | "scenario">("yours");
  const [busy, setBusy] = useState(false);

  const act: Act = async (body) => {
    setBusy(true);
    const r = await ask<{ waiting?: boolean }>("/api/jbacked/act", body).then((data) => ({ waiting: data.waiting === true }), (e: Error) => {
      const why = WHY[e.message];
      return { why: why ? pick(lang, why.ko, why.en) : e.message };
    });
    await reload();
    setBusy(false);
    return r;
  };

  const ready = state && state.problem === undefined ? state : null;
  const yours = view === "yours" || !ready?.scenario;
  const desk = ready && (yours ? ready.yours : ready.scenario);

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        {error && <p className="err">{t("상태를 읽지 못했습니다.", "The state couldn't be read.")} ({error})</p>}
        {state?.problem && <Problem code={state.problem} />}
        {!state && !error && <p className="sub">{t("체인을 읽는 중…", "Reading the chain…")}</p>}
        {ready && (
          <>
            <div className="jv-tabs" role="group" aria-label={t("보는 창구", "Desk shown")} style={{ border: "none", marginBottom: 4 }}>
              <button type="button" className={`jv-tab${yours ? " on" : ""}`} aria-pressed={yours} onClick={() => setView("yours")}>{t("내 창구", "Your desk")}</button>
              <button type="button" className={`jv-tab${yours ? "" : " on"}`} aria-pressed={!yours} disabled={!ready.scenario} onClick={() => setView("scenario")}>{t("마지막 시나리오의 창구", "The last scenario's desk")}</button>
            </div>
            <p className="sub" style={{ fontSize: 13, marginBottom: 12 }}>
              {yours
                ? t("손으로 해 보는 창구입니다. 증권사는 지금의 JYSE 공식 가격으로 거래합니다. 시나리오는 이 창구를 건드리지 않습니다.", "This one is for you to try by hand. The broker trades at JYSE's official price right now. The scenarios don't touch it.")
                : t("시나리오는 돌 때마다 새 창구에서 시작하고, JAYX를 예시 가격 100달러로 봅니다. 여기서는 보기만 합니다.", "Each scenario starts with a new desk and takes JAYX at the example price of $100. This view is read-only.")}
            </p>
            {yours && ready.custodyLost && (
              <div className="panel" role="alert">
                <p style={{ margin: 0, fontSize: 14 }}>
                  {t("JCustody의 서버가 다시 켜지면서 장부를 잃었습니다. 체인에는 마지막 보고가 남아 있지만, 가진 주식을 모르니 이 창구로는 더 사고팔 수 없습니다.", "JCustody's server restarted and lost its records. The chain still has its last report, but with the holdings unknown this desk can't buy or sell any more.")}
                </p>
                <p style={{ margin: "10px 0 0" }}>
                  <button type="button" className="ghost" disabled={busy} onClick={() => act({ do: "restart" })}>{t("다시 시작 (새 창구)", "Start again (a new desk)")}</button>
                </p>
              </div>
            )}
            {desk ? (
              <>
                <DeskPanel v={desk} broker={yours ? ready.broker : null} />
                <HoldersPanel v={desk} />
                {yours && <ActionsPanel v={desk} broker={ready.broker} act={act} busy={busy} />}
                <OrdersPanel v={desk} act={yours ? act : null} busy={busy} />
              </>
            ) : (
              <div className="panel">
                <h2>{t("창구가 아직 없습니다", "There's no desk yet")}</h2>
                <button type="button" className="ghost" disabled={busy} onClick={() => act({ do: "restart" })}>{t("창구 열기", "Open the desk")}</button>
              </div>
            )}
          </>
        )}
      </div>
      <DemoScenarios scenarios={SCENARIOS} api="/api/jbacked" onDone={() => { setView("scenario"); void reload(); }} />
    </div>
  );
}

/// 체인이 꺼졌거나 컨트랙트가 없을 때 할 일.
function Problem({ code }: { code: string }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div className="panel" role="alert">
      <h2>{code === "chain-down" ? t("로컬 체인이 답하지 않습니다", "The local chain doesn't answer") : code === "not-deployed" ? t("컨트랙트가 아직 없습니다", "The contracts aren't there yet") : t("연결된 체인이 로컬 포크가 아닙니다", "This isn't the local fork")}</h2>
      <p style={{ margin: 0, fontSize: 14 }}>
        {code === "not-deployed"
          ? t("jayverse-token 저장소의 contracts 폴더에서 이 명령을 돌린 뒤 새로 고쳐 주세요.", "Run this in the contracts folder of the jayverse-token repository, then reload the page.")
          : t("Sepolia의 로컬 포크(Anvil, 체인 11155111)를 켠 뒤 새로 고쳐 주세요. 포크를 새로 만들었다면 배포도 다시 해야 합니다.", "Start the local fork of Sepolia (Anvil, chain 11155111), then reload the page. A new fork also needs the contracts deployed again.")}
      </p>
      <p style={{ margin: "10px 0 0" }}><code className="jv-fn">script/backed-demo/deploy.sh</code></p>
    </div>
  );
}
