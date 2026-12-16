"use client";

// Trading Agent 의 조작판 (B5, 2026-12-16). 승인 → 규칙 → 실행 → 저널 → 포지션, 그 오른쪽에 시나리오 패널 (B6).
// 에이전트는 서버에서 돈다. 이 화면은 5초마다 물어서 그릴 뿐이고, 닫아도 에이전트는 계속 돈다.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { TraderOwner } from "@/lib/trader-approval";
import type { TraderDesk } from "@/lib/trader-desk";
import type { Preset } from "@/lib/trader-scenarios";
import ApprovalPanel, { isLive } from "./ApprovalPanel";
import { JournalPanel, PositionsPanel } from "./Records";
import RulePanel from "./RulePanel";
import RunPanel from "./RunPanel";
import ScenarioPanel from "./ScenarioPanel";

/// 요청 하나를 보내고 조작판을 다시 읽는다. 서버가 거절하면 그 이유로 던진다.
export type Send = (url: string, method: string, body?: unknown) => Promise<unknown>;
/// 같은 일을 하고, 거절한 이유를 돌려준다.
export type Act = (url: string, method: string, body?: unknown) => Promise<string | null>;

/// children: 조작판 위에 놓일 설명.
export default function Console({ portfolioUrl, children }: { portfolioUrl: string; children: ReactNode }) {
  const { lang } = useLang();
  const [owner, setOwner] = useState<TraderOwner | null>(null);
  const [desk, setDesk] = useState<TraderDesk | null>(null);
  const [market, setMarket] = useState("");
  const [preset, setPreset] = useState<Preset | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const address = owner?.address ?? null;
  const approvalId = owner?.recorded && isLive(owner, Date.now()) ? owner.recorded.id : null;

  const load = useCallback(async () => {
    if (!address) return null;
    const r = await fetch(`/api/trader/agent?owner=${address}${market ? `&market=${market}` : ""}`);
    const j = (await r.json().catch(() => ({}))) as TraderDesk & { error?: string };
    if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
    return j;
  }, [address, market]);

  useEffect(() => setDesk(null), [address]); // 앞 계정의 것을 새 계정의 것처럼 보이지 않게
  useEffect(() => {
    let stale = false; // 계정이나 마켓을 바꾼 뒤에 도착한 앞의 답은 버린다
    const read = () => load().then((d) => { if (!stale) { setDesk(d); setErr(null); } }, (e) => { if (!stale) setErr(String(e?.message ?? e)); });
    void read();
    const poll = setInterval(read, 5000);
    return () => { stale = true; clearInterval(poll); };
  }, [load, approvalId]);

  const send: Send = async (url, method, body) => {
    const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; message?: string };
    const d = await load().catch(() => null);
    if (d) setDesk(d);
    if (!r.ok) throw new Error(j.error ?? j.message ?? `HTTP ${r.status}`);
    return j;
  };
  const act: Act = (...a) => send(...a).then(() => null, (e) => String(e instanceof Error ? e.message : e));

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        {children}
        <ApprovalPanel onOwner={setOwner} preset={preset} />
        {address && desk && (
          <>
            <RulePanel approvalId={approvalId} desk={desk} market={market} onMarket={setMarket} preset={preset} act={act} />
            <RunPanel approvalId={approvalId} owner={address} desk={desk} preset={preset} act={act} />
            <JournalPanel desk={desk} />
            <PositionsPanel desk={desk} />
          </>
        )}
        {address && err && <p className="err">{pick(lang, "에이전트의 상태를 읽지 못했습니다.", "The agent's state couldn't be read.")} ({err})</p>}
      </div>
      <ScenarioPanel owner={address} send={send} onLoad={(p) => { setPreset(p); setMarket(p.marketSlug); }} portfolioUrl={portfolioUrl} />
    </div>
  );
}
