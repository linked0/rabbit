"use client";

// 포지션 — 소유자의 황금 당근 (2026-12-15, 스토어 ST5). 에이전트가 사도 물건은 소유자의 계정에 들어오므로, 볼 주소는
// 에이전트가 아니라 소유자다. 숫자는 스토어 컨트랙트에서 읽는다. 손으로 산 것도 같이 센다.
import { useEffect, useRef, useState } from "react";
import type { StoreView } from "@/lib/store-items";
import { CARROT } from "@/lib/store-items";
import { offDetail } from "@/lib/store-wallet";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "./fetchJson";
import { Addr } from "./Preflight";

export default function AgentPositions({ owner, refreshKey }: { owner: string | null; refreshKey: number }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [view, setView] = useState<StoreView | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // 마지막으로 물은 것의 답만 쓴다 (ParticipantsPanel 과 같은 이유).
  const asked = useRef(0);
  useEffect(() => {
    const me = ++asked.current;
    if (!owner) return setView(null);
    fetchJson<StoreView & { error?: string }>(`/api/store?buyer=${owner}`)
      .then((v) => me === asked.current && (v.error ? setErr(v.error) : (setView(v), setErr(null))))
      .catch((e) => me === asked.current && setErr(String(e instanceof Error ? e.message : e)));
  }, [owner, refreshKey]);

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("포지션", "Positions")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "에이전트가 산 물건은 에이전트를 거치지 않고 내 계정으로 바로 들어옵니다. 스토어에서 직접 산 것도 함께 셉니다.",
          "What the agent buys goes straight into your account, never through the agent. Items you bought by hand are counted too.",
        )}
      </p>
      {err && <p className="err" style={{ marginTop: 8 }}>{err}</p>}
      {!owner ? (
        <p className="sub" style={{ marginTop: 8 }}>{t("위에서 지갑을 연결하면 보입니다.", "Connect a wallet above to see them.")}</p>
      ) : !view ? (
        !err && <p className="sub" style={{ marginTop: 8 }}>…</p>
      ) : !view.ok || !view.buyer ? (
        <p className="sub" style={{ marginTop: 8 }}>
          {t("스토어를 읽지 못했습니다.", "Couldn't read the Store.")} {!view.ok && offDetail(view.reason, lang)}
        </p>
      ) : (
        <p style={{ marginTop: 10 }} data-carrots={view.buyer.carrots}>
          {t(CARROT.ko, CARROT.en)} <strong>{view.buyer.carrots}</strong>
          {t("개", "")}{" "}
          <span className="sub" style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }}>
            · <Addr a={owner} />
          </span>
        </p>
      )}
    </div>
  );
}
