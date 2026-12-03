"use client";

// P4 — 에이전트 포지션 (2026-12-02). 소유자가 위임으로 내준 jUSD 가 **무엇이 되었나**.
//
// 참여자 표는 잔고만 보여 줘서, 인출한 돈이 주문으로 묶이고 결과 토큰이 된 뒤에는
// 화면에서 사라진 것처럼 보였다. 출처는 verex 다 — `/api/agent/participants` 가
// `verex.wallet(agentAddress())` 를 실어 보낸다. 여기서 다시 계산하지 않는다.
import { useCallback, useEffect, useState } from "react";
import type { VerexWallet } from "@/lib/verex-client";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "./fetchJson";
import { Addr } from "./Preflight";

type AgentPositionsData = {
  address: string;
  positions: VerexWallet["positions"];
  error: string | null;
};

export default function AgentPositions({ refreshKey }: { refreshKey: number }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [data, setData] = useState<AgentPositionsData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchJson<{ error?: string; agentPositions?: AgentPositionsData }>("/api/agent/participants")
      .then((j) => {
        if (j.error) return setErr(j.error);
        setData(j.agentPositions ?? null);
        setErr(j.agentPositions?.error ?? null);
      })
      .catch((e) => setErr(String(e instanceof Error ? e.message : e)));
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const cell = { padding: "4px 16px 4px 0" } as const;

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("에이전트 포지션", "Agent positions")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "위임으로 인출한 jUSD 가 무엇이 되었나 — verex 가 에이전트 주소로 아는 결과 토큰입니다.",
          "What the drawn jUSD turned into — the outcome tokens verex holds for the agent's address.",
        )}
        {data?.address && (
          <>
            {" "}
            <Addr a={data.address} />
          </>
        )}
      </p>
      {err && <p className="err" style={{ marginTop: 8 }}>{err}</p>}
      {!data ? (
        !err && <p className="sub" style={{ marginTop: 8 }}>…</p>
      ) : data.positions.length === 0 ? (
        <p className="sub" style={{ marginTop: 8 }}>{t("아직 포지션이 없습니다.", "No positions yet.")}</p>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 10 }}>
          <table style={{ borderCollapse: "collapse", minWidth: 420 }}>
            <thead>
              <tr className="sub" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4, textAlign: "left" }}>
                <th style={cell}>{t("마켓 · 결과", "market · outcome")}</th>
                <th style={cell}>{t("토큰 @ 가격", "tokens @ price")}</th>
                <th style={{ padding: "4px 0" }}>{t("가치 (손익)", "value (P&L)")}</th>
              </tr>
            </thead>
            <tbody style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }}>
              {data.positions.map((p) => (
                <tr key={`${p.slug}:${p.outcome}`}>
                  <td style={cell}>
                    {p.slug} · {p.outcome}
                    {p.won !== null && (
                      <span className="sub" style={{ marginLeft: 6 }}>
                        {p.won ? t("(이김)", "(won)") : t("(짐)", "(lost)")}
                      </span>
                    )}
                  </td>
                  <td style={cell}>
                    {p.tokens.toFixed(2)} @ {p.price.toFixed(2)}
                  </td>
                  <td style={{ padding: "4px 0" }}>
                    {p.value.toFixed(2)} ({p.pnl >= 0 ? "+" : ""}
                    {p.pnl.toFixed(2)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
