"use client";

// J2 — 참여자 패널 (jay, 2026-09-02). Store · User · Agent 의 ETH/jUSD 잔고와
// 자금 버튼. 세 역할이 한 화면에 없으면 "돈이 어디 있지"가 매번 cast 조회였다.
// ETH 는 ANVIL_FIRST_PRIVATE_KEY(anvil #0, .env §17)가 실제 전송으로 보내고, jUSD 는 스토어가 받는
// 시험용 토큰을 같은 계정이 발행한다(2026-12-15, ST4 — 그 전에는 operator 줄과 verex faucet 이었다).
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { fetchJson } from "./fetchJson";
import { Addr } from "./Preflight";

type Row = { role: string; address: string | null; eth: number | null; jusd: number | null };

export default function ParticipantsPanel({
  owner,
  refreshKey,
  onChanged,
}: {
  owner: string | null;
  refreshKey: number;
  onChanged: () => void;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // `${role}:${what}`

  // 마지막으로 물은 것의 답만 쓴다. 지갑을 연결하기 전에 보낸 요청이 늦게 도착하면 사용자 줄이 다시 비어 버린다.
  const asked = useRef(0);
  const load = useCallback(() => {
    const me = ++asked.current;
    fetchJson<{ error?: string; rows: Row[] }>(`/api/agent/participants${owner ? `?owner=${owner}` : ""}`)
      .then((j) => me === asked.current && (j.error ? setErr(j.error) : (setRows(j.rows), setErr(null))))
      .catch((e) => me === asked.current && setErr(String(e)));
  }, [owner]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  async function fund(row: Row, what: "eth" | "jusd") {
    if (!row.address) return;
    setBusy(`${row.role}:${what}`);
    setErr(null);
    try {
      const r = await fetchJson<{ error?: string }>("/api/agent/fund", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: row.address, what }),
      });
      if (r.error) setErr(r.error);
      else {
        load();
        onChanged();
      }
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  }

  const roleLabel = (role: string) =>
    role === "store" ? t("스토어", "Store") : role === "user" ? t("사용자", "User") : t("에이전트", "Agent");

  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("참여자", "Participants")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "누가 얼마를 들고 있는지 보여 줍니다. 구매 대금은 사용자에게서 스토어로 바로 가므로, 에이전트의 jUSD는 줄곧 0이어야 정상입니다. 여기 나오는 jUSD는 스토어가 받는 시험용 토큰이고, Verex의 jUSD와는 다른 컨트랙트입니다. 버튼으로 보내는 ETH와 jUSD는 anvil #0(.env의 ANVIL_FIRST_PRIVATE_KEY)이 냅니다.",
          "Who holds what. A purchase pays the Store straight from the user, so the agent's jUSD should stay at 0. The jUSD here is the test token the Store takes. Verex's jUSD is a different contract. The buttons are paid for by anvil #0 (ANVIL_FIRST_PRIVATE_KEY in .env).",
        )}
      </p>
      {err && <p className="err" style={{ marginTop: 8 }}>{err}</p>}
      {!rows ? (
        <p className="sub" style={{ marginTop: 8 }}>…</p>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 10 }}>
          <table style={{ borderCollapse: "collapse", minWidth: 520 }}>
            <thead>
              <tr className="sub" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4, textAlign: "left" }}>
                <th style={{ padding: "4px 16px 4px 0" }}>{t("역할", "role")}</th>
                <th style={{ padding: "4px 16px 4px 0" }}>{t("주소", "address")}</th>
                <th style={{ padding: "4px 16px 4px 0" }}>ETH</th>
                <th style={{ padding: "4px 16px 4px 0" }}>jUSD</th>
                <th style={{ padding: "4px 0" }} />
              </tr>
            </thead>
            <tbody style={{ fontFamily: "ui-monospace, monospace", fontSize: 13 }}>
              {rows.map((r) => (
                <tr key={r.role}>
                  <td style={{ padding: "4px 16px 4px 0", fontFamily: "inherit" }}>{roleLabel(r.role)}</td>
                  <td style={{ padding: "4px 16px 4px 0" }}>
                    {r.address ? <Addr a={r.address} /> : r.role === "user" ? t("USER_PRIVATE_KEY 설정 또는 지갑 연결 필요", "set USER_PRIVATE_KEY or connect a wallet") : "—"}
                  </td>
                  <td style={{ padding: "4px 16px 4px 0" }}>{r.eth === null ? "—" : r.eth.toFixed(4)}</td>
                  <td style={{ padding: "4px 16px 4px 0" }}>{r.jusd === null ? "—" : r.jusd.toFixed(2)}</td>
                  <td style={{ padding: "4px 0", whiteSpace: "nowrap" }}>
                    {r.role !== "store" && (
                      <button onClick={() => fund(r, "eth")} disabled={!r.address || busy !== null} style={{ marginRight: 6 }}>
                        {busy === `${r.role}:eth` ? "…" : "+1 ETH"}
                      </button>
                    )}
                    {r.role === "user" && (
                      <button onClick={() => fund(r, "jusd")} disabled={!r.address || busy !== null}>
                        {busy === `${r.role}:jusd` ? "…" : "+1000 jUSD"}
                      </button>
                    )}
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
