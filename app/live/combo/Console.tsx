"use client";

// Combo Vault 의 조작판 (2026-12-19). 볼트 둘을 본다: 손으로 만지는 「내 볼트」와, 마지막 시나리오가 쓴 볼트(읽기만).
import { useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { SCENARIOS, WHY, type ComboState } from "@/lib/combo-scenarios";
import DemoScenarios from "../_demo/DemoScenarios";
import { ask, useDemo } from "../_demo/useDemo";
import MarketsPanel from "./MarketsPanel";
import TicketsPanel from "./TicketsPanel";
import VaultPanel from "./VaultPanel";

/// 내 볼트에 한 가지 일을 한다. 거절되면 why 에 이유가 담긴다.
export type Act = <T = unknown>(body: Record<string, unknown>) => Promise<{ data?: T; why?: string }>;

export default function Console() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { state, error, reload } = useDemo<ComboState>("/api/combo/state");
  const [view, setView] = useState<"yours" | "scenario">("yours");
  const [busy, setBusy] = useState(false);

  const act: Act = async <T,>(body: Record<string, unknown>) => {
    setBusy(true);
    const r = await ask<T>("/api/combo/act", body).then((data) => ({ data }), (e: Error) => {
      const why = WHY[e.message];
      return { why: why ? pick(lang, why.ko, why.en) : e.message };
    });
    await reload();
    setBusy(false);
    return r;
  };

  const ready = state && state.problem === undefined ? state : null;
  const yours = view === "yours" || !ready?.scenario;
  const vault = ready && (yours ? ready.yours : ready.scenario!);

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        {error && <p className="err">{t("상태를 읽지 못했습니다.", "The state couldn't be read.")} ({error})</p>}
        {state?.problem && <Problem code={state.problem} />}
        {!state && !error && <p className="sub">{t("체인을 읽는 중…", "Reading the chain…")}</p>}
        {vault && (
          <>
            <div className="jv-tabs" role="group" aria-label={t("보는 볼트", "Vault shown")} style={{ border: "none", marginBottom: 4 }}>
              <button type="button" className={`jv-tab${yours ? " on" : ""}`} aria-pressed={yours} onClick={() => setView("yours")}>{t("내 볼트", "Your vault")}</button>
              <button type="button" className={`jv-tab${yours ? "" : " on"}`} aria-pressed={!yours} disabled={!ready.scenario} onClick={() => setView("scenario")}>{t("마지막 시나리오의 볼트", "The last scenario's vault")}</button>
            </div>
            <p className="sub" style={{ fontSize: 13, marginBottom: 12 }}>
              {yours
                ? t("손으로 해 보는 볼트입니다. 시나리오는 이 볼트를 건드리지 않습니다.", "This one is for you to try by hand. The scenarios don't touch it.")
                : t("시나리오는 돌 때마다 새 볼트와 새 마켓에서 시작합니다. 여기서는 보기만 합니다.", "Each scenario starts with a new vault and new markets. This view is read-only.")}
            </p>
            <VaultPanel v={vault} act={yours ? act : null} busy={busy} />
            <MarketsPanel v={vault} act={yours ? act : null} busy={busy} />
            <TicketsPanel v={vault} act={yours ? act : null} busy={busy} />
          </>
        )}
      </div>
      <DemoScenarios scenarios={SCENARIOS} api="/api/combo" onDone={() => { setView("scenario"); void reload(); }} />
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
      <p style={{ margin: "10px 0 0" }}><code className="jv-fn">script/combo-demo/deploy.sh</code></p>
    </div>
  );
}
