"use client";

// J2 — 콘솔 프리플라이트. 2026-12-15 (스토어 ST5)부터는 "지금 에이전트가 스토어에서 살 수 있는가"를 조건별로 보여 준다.
//
// 하나의 "준비됨" 불빛으로 합치지 않는다. 빠진 것마다 고치는 방법이 다르므로, 빠진 칸만 붉게 하고 아래에 할 일을 적는다.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import type { StoreOff } from "@/lib/store-items";
import { offDetail } from "@/lib/store-wallet";
import { fetchJson } from "./fetchJson";

type PreflightData =
  // 배포 사이트(로컬 전용 콘솔을 prod 에서 연 경우) 서버가 이 플래그로 답한다.
  | { localOnly: true }
  | {
      localOnly?: undefined;
      shop: { ok: true; chainId: number; store: string } | { ok: false; reason: StoreOff };
      agent: { address: string; keyIsPersistent: boolean; eth: number | null };
      delegation: { manager: string; targets: string; methods: string; timestamp: string } | null;
      owner: { address: string; upgraded: boolean | null; jusd: number | null; allowance: number | null } | null;
    };

/// 구매 한 번의 가스는 이보다 훨씬 적다. 이 아래면 곧 멈출 수 있다고 미리 말한다.
const LOW_GAS_ETH = 0.001;

export function short(a?: string | null) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—";
}

/// 주소(와 트랜잭션 해시) 복사. 화면의 축약본을 눈으로 옮겨 적게 하면 틀린다. 클릭 한 번이 전체를 복사하고, 잠깐 ✓ 로 답한다.
export function Addr({ a }: { a?: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!a) return <>—</>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(a);
    } catch {
      // http(비보안 컨텍스트)에서는 clipboard API 가 없다 — 구식 경로로 떨어진다.
      const ta = document.createElement("textarea");
      ta.value = a;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };
  return (
    <button
      onClick={copy}
      title={`${a} — click to copy`}
      style={{ all: "unset", cursor: "pointer", font: "inherit", color: "inherit" }}
    >
      {short(a)}
      {copied ? " ✓" : ""}
    </button>
  );
}

export default function Preflight({ owner, refreshKey }: { owner: string | null; refreshKey: number }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [data, setData] = useState<PreflightData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // 마지막으로 물은 것의 답만 쓴다 (ParticipantsPanel 과 같은 이유).
  const asked = useRef(0);
  const load = useCallback(() => {
    const me = ++asked.current;
    const url = `/api/agent/preflight${owner ? `?owner=${owner}` : ""}`;
    fetchJson<PreflightData & { error?: string }>(url)
      .then((j) => me === asked.current && (j.error ? setErr(j.error) : (setData(j), setErr(null))))
      .catch((e) => me === asked.current && setErr(String(e)));
  }, [owner]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  if (err) return <div className="panel err">preflight: {err}</div>;
  if (!data) return <div className="panel sub">preflight…</div>;
  // 로컬 전용: 배포 사이트에서는 에이전트 키·anvil·verex 가 없어 아무 패널도 의미가
  // 없다. 날 500 대신 왜 그런지 한 줄로 설명한다 (jay, 2026-09-04).
  if (data.localOnly)
    return (
      <div className="panel">
        <strong>{t("프리플라이트", "Preflight")}</strong>
        <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
          {t(
            "여기에는 에이전트의 키가 없어서 확인할 것이 없습니다. 스토어와 에이전트는 로컬 체인이 있는 기계에서만 돕니다.",
            "There is no agent key here, so there is nothing to check. The Store and the agent run only on the machine that has the local chain.",
          )}
        </p>
      </div>
    );

  const { shop, agent, delegation, owner: own } = data;
  const num = (x: number | null, digits: number) => (x === null ? "—" : x.toFixed(digits));

  /// 빠진 조건과, 그것을 고치는 방법. 하나도 없으면 에이전트가 살 수 있다.
  const missing: { key: string; text: string }[] = [];
  const need = (bad: boolean, key: string, ko: string, en: string) => {
    if (bad) missing.push({ key, text: t(ko, en) });
  };
  need(!shop.ok, "store", `스토어를 읽지 못했습니다. ${(!shop.ok && offDetail(shop.reason, "ko")) || ""}`, `The Store can't be read. ${(!shop.ok && offDetail(shop.reason, "en")) || ""}`);
  need(!delegation, "delegation", "위임을 집행하는 컨트랙트를 읽지 못했습니다. 로컬 체인이 켜져 있는지 확인해 주세요.", "The contract that enforces the mandate can't be read. Check that the local chain is running.");
  need(agent.eth !== null && agent.eth < LOW_GAS_ETH, "gas", "에이전트가 가스로 낼 ETH가 거의 없습니다. 아래 참여자에서 에이전트의 +1 ETH를 눌러 주세요.", "The agent is almost out of ETH for gas. Press +1 ETH on the agent's row in Participants below.");
  need(own?.upgraded === false, "upgrade", "내 계정이 아직 스마트 계정이 아닙니다. Jayverse Wallet에서 업그레이드해 주세요.", "Your account isn't a smart account yet. Upgrade it in the Jayverse Wallet.");
  need(own?.jusd === 0, "jusd", "내 계정에 jUSD가 없습니다. 아래 참여자에서 +1000 jUSD를 눌러 주세요.", "Your account has no jUSD. Press +1000 jUSD in Participants below.");
  need(own?.allowance === 0, "allowance", "스토어에 허용한 금액이 0이라 에이전트가 살 수 없습니다. 아래 1번 패널에서 위임을 새로 주세요.", "The Store's allowance is 0, so the agent can't buy. Grant a new mandate in panel 1 below.");
  const isMissing = (key: string) => missing.some((m) => m.key === key);

  const Cell = ({ label, value, bad }: { label: string; value: React.ReactNode; bad?: boolean }) => (
    <div style={{ minWidth: 150 }}>
      <div className="sub" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, color: bad ? "#b91c1c" : undefined }}>{value}</div>
    </div>
  );

  return (
    <div className="panel">
      <strong>{t("프리플라이트", "Preflight")}</strong>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 10 }}>
        <Cell label={t("스토어", "Store")} value={shop.ok ? <Addr a={shop.store} /> : t("연결 안 됨", "unreachable")} bad={isMissing("store")} />
        <Cell label={t("위임 컨트랙트", "delegation manager")} value={delegation ? <Addr a={delegation.manager} /> : t("연결 안 됨", "unreachable")} bad={isMissing("delegation")} />
        <Cell label={t("에이전트", "agent")} value={<Addr a={agent.address} />} />
        <Cell label={t("에이전트 가스", "agent gas")} value={`${num(agent.eth, 4)} ETH`} bad={isMissing("gas")} />
        {own && (
          <>
            <Cell label={t("소유자", "owner")} value={<Addr a={own.address} />} />
            <Cell label={t("스마트 계정", "smart account")} value={own.upgraded === null ? "—" : own.upgraded ? "✓" : "✗"} bad={isMissing("upgrade")} />
            <Cell label={t("소유자 jUSD", "owner jUSD")} value={num(own.jusd, 2)} bad={isMissing("jusd")} />
            <Cell label={t("스토어 허용량", "Store allowance")} value={num(own.allowance, 2)} bad={isMissing("allowance")} />
          </>
        )}
      </div>

      {missing.map((m) => (
        <p key={m.key} className="sub" data-missing={m.key} style={{ marginTop: 8, fontSize: 13, color: "#b45309" }}>{m.text}</p>
      ))}
      {!own && (
        <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
          {t("1번 패널에서 지갑을 연결하면 내 계정의 jUSD와 허용량도 확인합니다.", "Connect a wallet in panel 1 to check your account's jUSD and allowance too.")}
        </p>
      )}

      {!agent.keyIsPersistent && (
        <p className="sub" style={{ marginTop: 8, fontSize: 13, color: "#b45309" }}>
          {t(
            "AGENT_PRIVATE_KEY가 설정되지 않았습니다. 서버를 다시 켜면 에이전트의 키가 바뀌고, 이미 준 위임은 없는 주소를 가리키게 됩니다.",
            "AGENT_PRIVATE_KEY is unset. The agent's key changes when the server restarts, and any mandate already granted will point at an address that no longer exists.",
          )}
        </p>
      )}

      {delegation && (
        <p className="sub" style={{ marginTop: 8, fontSize: 12 }}>
          {t("한도를 지키는 컨트랙트:", "The contracts that hold the limits:")} {t("스토어만", "this Store only")} <code><Addr a={delegation.targets} /></code>
          {" · "}
          {t("구매만", "buying only")} <code><Addr a={delegation.methods} /></code>
          {" · "}
          {t("기한까지만", "until the deadline")} <code><Addr a={delegation.timestamp} /></code>
        </p>
      )}
    </div>
  );
}
