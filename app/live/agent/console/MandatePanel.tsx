"use client";

// J2 / R-A — mandate: grant · stop.
//
// 2026-12-15 (ST4): 부여는 "스토어에서 사기"만 허락하고, 소유자의 지갑이 두 가지를 한다.
//   1. 위임에 서명 — 이 스토어의 buy 만, 이 시각까지. 구조체는 서버가 만든다: 정의가 두 벌이면 한 글자만
//      어긋나도 *틀린 메시지에 대한 유효한 서명*이 나오고, 에러는 구조체를 언급하지 않는다.
//   2. jUSD.approve(스토어, 상한) 전송 — 이 허용량이 곧 예산이고, 남은 금액은 세지 않고 체인에서 읽는다.
// 서명이 먼저인 이유: 서명을 거절하는 지갑(MetaMask)이면 트랜잭션을 하나도 보내지 않고 멈춘다.
//
// 중지(ST5)는 스케줄러를 멈추고 DB 행을 닫은 뒤, 소유자의 지갑이 위임을 끄고 허용량을 0 으로 되돌린다.
// 에이전트가 가진 돈이 없으므로 돌려받을 것은 없다.
import { useCallback, useEffect, useState } from "react";
import { parseUnits, type Address, type Hex } from "viem";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import type { ScenarioPreset } from "@/lib/agent-test-scenarios";
import { JUSD_ABI, JUSD_DECIMALS, type StoreOff } from "@/lib/store-items";
import { Told, explain, offDetail, openWallet, settled, useWallet, type Wallet } from "@/lib/store-wallet";
import { short } from "./Preflight";
import { fetchJson } from "./fetchJson";
import AgentPositions from "./AgentPositions";

/// `/api/agent/mandate/prepare` 의 응답. 서명 대상(typedData)과 그 서명이 실릴 위임 원본, 그리고 어느 스토어인지.
type Prepared = {
  error?: string;
  storeOff?: StoreOff;
  notUpgraded?: boolean;
  shop: { chainId: number; store: Address; token: Address };
  typedData: unknown;
  delegation: Record<string, unknown>;
};
type Shop = { ok: true; chainId: number; store: Address; token: Address } | { ok: false; reason: StoreOff };

/// `DELETE /api/agent/mandate?left=` 의 답: 체인에 아직 남은 일. 둘 다 null 이면 끝난 것이다.
type Left = {
  error?: string;
  owner: string;
  disable: { to: Address; data: Hex } | null;
  allowance: { token: Address; store: Address } | null;
  note: string | null;
};

/// 다 끝나지 않은 중지를 **새로고침 뒤에도** 마저 할 수 있게 브라우저에 둔다 (wave 1F, 2026-12-02). 지갑이 거절하면
/// DB 는 닫혔는데 위임은 체인에 살아 있고, 화면의 중지 버튼도 사라져 있다. 무엇이 남았는지는 적지 않는다 — 매번 체인에
/// 묻는다. 저장소가 막힌 브라우저에서는 이 탭 안에서만 산다.
const UNFINISHED_KEY = "rabbit:agent-mandate:pending-disable";

function loadUnfinished(): string | null {
  try {
    const id = (JSON.parse(window.localStorage.getItem(UNFINISHED_KEY) ?? "null") as { mandateId?: unknown } | null)?.mandateId;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

function storeUnfinished(mandateId: string | null) {
  try {
    if (mandateId) window.localStorage.setItem(UNFINISHED_KEY, JSON.stringify({ mandateId }));
    else window.localStorage.removeItem(UNFINISHED_KEY);
  } catch {
    /* 저장소가 없으면 이 탭의 상태만 남는다 */
  }
}

const whatIsLeft = async (mandateId: string) => {
  const r = await fetchJson<Left>(`/api/agent/mandate?left=${encodeURIComponent(mandateId)}`, { method: "DELETE" });
  if (r.error) throw new Error(r.error);
  return r;
};

type Mandate = {
  id: string;
  owner: string;
  capJusd: number;
  drawnJusd: number;
  /// 스토어 mandate 면 그 스토어의 주소, 예전 방식(에이전트 지갑으로 인출)이면 null.
  store: string | null;
  /// 체인에서 읽은 값. 못 읽었으면 null 이다.
  allowanceJusd: number | null;
  ownerJusd: number | null;
  budgetJusd: number | null;
  expiresAt: string;
  expired: boolean;
  exhausted: boolean;
  onChain: boolean;
};

export default function MandatePanel({
  onOwner,
  onChanged,
  refreshKey,
  preset,
}: {
  onOwner: (a: string | null) => void;
  onChanged: () => void;
  /// 스케줄러가 이 탭 몰래 물건을 산다 (jay, 2026-09-02) — 콘솔의 refreshKey 를 받아
  /// 저널과 같은 박자로 진행률을 다시 읽는다. 없으면 화면의 0.00 이 조용히 거짓말한다.
  refreshKey: number;
  /// 시나리오 패널의 「값 채우기」. 상한과 만료 칸만 채운다 — 부여는 사람이 버튼으로 한다.
  preset: ScenarioPreset | null;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const { wallets, wallet, account: owner, connect } = useWallet();
  const [agent, setAgent] = useState<string | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [mandate, setMandate] = useState<Mandate | null>(null);
  const [cap, setCap] = useState("10");
  const [minutes, setMinutes] = useState("60");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /// 로드 실패는 클릭 에러와 **다른 칸**에 산다 (jay, 2026-09-07). 예전에는 reload 실패가
  /// err 에 들어갔다가 grant() 첫 줄의 setErr(null) 에 지워졌고, 그 자리를 뒤이은
  /// "agent address is not loaded yet" 가 차지해 진짜 원인(GET 500 등)이 화면에서 사라졌다.
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /// 체인에서 아직 다 끝나지 않은 중지. 남아 있으면 「마저 끄기」 버튼이 된다.
  const [unfinished, setUnfinishedState] = useState<string | null>(null);
  const setUnfinished = useCallback((id: string | null) => {
    setUnfinishedState(id);
    storeUnfinished(id);
  }, []);

  useEffect(() => {
    if (!preset) return;
    setCap(String(preset.mandate.capJusd));
    setMinutes(String(preset.mandate.expiresInMin));
  }, [preset]);
  // 살아 있는 위임이 있으면 그 주인이 "소유자"다. 물건도 돈도 그 계정의 것이고, 지갑을 연결하지 않아도 볼 수 있다.
  const buyer = mandate && !mandate.expired ? mandate.owner : owner;
  useEffect(() => onOwner(buyer), [onOwner, buyer]);
  // 만료가 **눈앞에서** 닫히는 걸 보여주려면 초 단위로 다시 그려야 한다.
  const [, tickNow] = useState(0);

  const reload = useCallback(async () => {
    try {
      const r = await fetchJson<{
        error?: string;
        agentAddress: string;
        shop: Shop;
        mandate: Mandate | null;
        mandateError?: string | null;
      }>("/api/agent/mandate");
      if (r.error) return setLoadErr(r.error);
      setAgent(r.agentAddress);
      setShop(r.shop);
      setMandate(r.mandate);
      // DB 만 죽은 경우 라우트는 주소·스토어는 주고 mandateError 로 사정을 말한다 —
      // 화면도 같은 만큼만 죽어야 한다: 부여는 되게 두고, 왜 진행률이 안 보이는지만 밝힌다.
      setLoadErr(r.mandateError ?? null);
    } catch (e) {
      setLoadErr(String(e instanceof Error ? e.message : e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);
  // 새로고침 전에 끝내지 못한 중지를 되살린다. 그 사이 다른 탭이나 지갑에서 껐을 수 있으므로 체인에 한 번 물어본다.
  useEffect(() => {
    const id = loadUnfinished();
    if (!id) return;
    setUnfinishedState(id);
    whatIsLeft(id)
      .then((l) => {
        if (!l.disable && !l.allowance) setUnfinished(null);
      })
      .catch(() => {
        /* 확인하지 못하면 버튼을 그대로 둔다 — 누르면 그때 다시 묻는다 */
      });
  }, [setUnfinished]);
  useEffect(() => {
    const id = setInterval(() => tickNow((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  async function pickWallet(w: Wallet) {
    setErr(null);
    try {
      await connect(w, lang);
    } catch (e) {
      setErr(explain(e, lang));
    }
  }

  async function grant() {
    if (!wallet || !owner) return;
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      if (!/^\d+(\.\d{1,6})?$/.test(cap.trim()) || Number(cap) <= 0)
        throw new Told(t("상한은 0보다 큰 숫자로, 소수점 아래 6자리까지 적어 주세요.", "The cap must be a number above 0 with at most 6 decimals."));
      const expiresAt = new Date(Date.now() + Number(minutes) * 60_000).toISOString();

      const prep = await fetchJson<Prepared>("/api/agent/mandate/prepare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ owner, expiresAt }),
      });
      if (prep.storeOff)
        throw new Told(
          `${t("스토어를 읽을 수 없어서 위임을 줄 수 없습니다.", "The Store can't be read, so there is nothing to grant.")} ` +
            (offDetail(prep.storeOff, lang) ?? t("스토어는 jay의 로컬 체인에만 있습니다.", "The Store exists only on jay's local chain.")),
        );
      if (prep.notUpgraded)
        throw new Told(
          t(
            "이 주소는 아직 스마트 계정이 아닙니다. Jayverse Wallet에서 스마트 계정으로 업그레이드한 뒤 다시 눌러 주세요.",
            "This address isn't a smart account yet. Upgrade it in the Jayverse Wallet, then try again.",
          ),
        );
      if (prep.error) throw new Error(prep.error);

      const { read, write } = await openWallet(wallet, owner, prep.shop, lang);
      setNote(t("1/2 · 지갑에서 위임에 서명합니다. 이 스토어의 구매만, 정한 시각까지 허락합니다.", "1 of 2 · Signing the delegation in your wallet. It allows only purchases at this Store, until the deadline."));
      const signature = await wallet.provider
        .request({ method: "eth_signTypedData_v4", params: [owner, JSON.stringify(prep.typedData)] })
        .catch((e: { message?: string }) => {
          if (/cannot sign delegations/i.test(e?.message ?? ""))
            throw new Told(
              t(
                "MetaMask는 사이트가 요청한 위임에 서명하지 않습니다. 아무것도 보내지 않았습니다. Jayverse Wallet으로 연결해 주세요.",
                "MetaMask doesn't sign a delegation that a site asks for. Nothing was sent. Connect the Jayverse Wallet instead.",
              ),
            );
          throw e;
        });

      setNote(t(`2/2 · 스토어가 ${cap} jUSD까지 가져가도록 지갑에서 허용해 주세요. 이 금액이 상한입니다.`, `2 of 2 · Let the Store take up to ${cap} jUSD, in your wallet. This amount is the cap.`));
      await settled(
        read,
        await write.writeContract({ address: prep.shop.token, abi: JUSD_ABI, functionName: "approve", args: [prep.shop.store, parseUnits(cap.trim(), JUSD_DECIMALS)] }),
        lang,
      );

      const res = await fetchJson<{ error?: string }>("/api/agent/mandate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ owner, expiresAt, delegation: { ...prep.delegation, signature } }),
      });
      if (res.error) throw new Error(res.error);
      setNote(t("위임했습니다. 돈은 그대로 내 계정에 있고, 에이전트는 스토어에서 사는 일만 할 수 있습니다.", "Granted. Your money stays in your account, and all the agent can do is buy at the Store."));
      await reload();
      onChanged();
    } catch (e) {
      setNote(null);
      setErr(explain(e, lang));
    } finally {
      setBusy(false);
    }
  }

  /// 중지: 스케줄러를 멈추고 DB 행을 닫는다. 여기까지로 에이전트는 멈춘다. 이어서 지갑으로 체인에서도 끈다.
  async function stop() {
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      const s = await fetchJson<{ error?: string }>("/api/agent/scheduler", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "stop" }),
      });
      if (s.error) throw new Error(s.error);
      const r = await fetchJson<{ error?: string; id: string }>("/api/agent/mandate", { method: "DELETE" });
      if (r.error) throw new Error(r.error);
      setUnfinished(r.id);
      await reload();
      onChanged();
      await switchOff(r.id);
    } catch (e) {
      setErr(explain(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function finishStop() {
    if (!unfinished) return;
    setBusy(true);
    setErr(null);
    try {
      await switchOff(unfinished);
    } catch (e) {
      setErr(explain(e, lang));
    } finally {
      setBusy(false);
    }
  }

  /// 체인에 남은 일만 지갑으로 보낸다. 중간에 거절당해도 다시 누르면 남은 것부터 이어진다.
  async function switchOff(mandateId: string) {
    const left = await whatIsLeft(mandateId);
    if (left.disable || left.allowance) {
      if (!wallet || owner?.toLowerCase() !== left.owner.toLowerCase()) {
        throw new Told(
          t(
            `에이전트는 이미 멈췄습니다. 체인에서도 끄려면 위임한 계정 ${short(left.owner)}을 지갑에서 연결하고 「마저 끄기」를 눌러 주세요.`,
            `The agent has already stopped. To switch it off on the chain too, connect the account that granted the mandate, ${short(left.owner)}, and press “Finish switching off”.`,
          ),
        );
      }
      const { read, write } = await openWallet(wallet, owner, shop?.ok ? shop : null, lang);
      if (left.disable) {
        setNote(t("지갑에서 위임을 끕니다. 이 뒤로는 체인이 에이전트의 구매를 전부 거절합니다.", "Switching the delegation off in your wallet. After this the chain refuses every purchase the agent tries."));
        await settled(read, await write.sendTransaction({ to: left.disable.to, data: left.disable.data }), lang);
      }
      if (left.allowance) {
        setNote(t("지갑에서 스토어에 허용한 금액을 0으로 되돌립니다.", "Setting the amount the Store may take back to 0, in your wallet."));
        await settled(read, await write.writeContract({ address: left.allowance.token, abi: JUSD_ABI, functionName: "approve", args: [left.allowance.store, 0n] }), lang);
      }
      const after = await whatIsLeft(mandateId);
      if (after.disable || after.allowance) throw new Error("the transactions were mined, but the chain still shows the delegation or the allowance as live");
    }
    setUnfinished(null);
    onChanged();
    setNote(
      left.note ??
        t("껐습니다. 위임은 더 쓸 수 없고, 스토어에 허용한 금액도 0입니다. 돈과 물건은 처음부터 내 계정에 있어서 돌려받을 것이 없습니다.", "Switched off. The delegation can't be used any more and the Store's allowance is 0. Your money and items were in your account all along, so there is nothing to return."),
    );
  }

  const secsLeft = mandate ? Math.floor((new Date(mandate.expiresAt).getTime() - Date.now()) / 1000) : 0;
  // 스토어 mandate 의 남은 예산은 체인의 허용량이다. 손으로 산 것도 여기서 빠지므로 "쓴 돈"은 상한에서 거꾸로 센다.
  const left = mandate ? (mandate.store ? mandate.allowanceJusd : mandate.capJusd - mandate.drawnJusd) : null;
  const pctUsed = mandate && left !== null && mandate.capJusd > 0 ? Math.min(100, Math.max(0, (1 - left / mandate.capJusd) * 100)) : 0;

  return (
    <>
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("1 · 위임 (R-A)", "1 · Mandate (R-A)")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "에이전트가 내 계정으로 할 수 있는 일은 Jayverse Store에서 사는 것 하나뿐입니다. 얼마까지, 언제까지인지도 여기서 정하고, 세 가지 모두 체인이 지킵니다. 돈은 에이전트에게 가지 않고 내 계정에 그대로 있습니다.",
          "The only thing the agent can do from your account is buy at the Jayverse Store. You also set how much and until when, and the chain enforces all three. Your money never goes to the agent. It stays in your account.",
        )}
      </p>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 12 }}>
        {!owner ? (
          wallets.length ? (
            wallets.map((w) => (
              <button key={w.id} onClick={() => pickWallet(w)} disabled={busy}>
                {w.name ? t(`${w.name} 연결`, `Connect ${w.name}`) : t("지갑 연결", "Connect wallet")}
              </button>
            ))
          ) : (
            <span className="sub" style={{ fontSize: 13 }}>{t("이 브라우저에는 지갑이 없습니다.", "This browser has no wallet.")}</span>
          )
        ) : (
          <div className="sub" style={{ fontFamily: "ui-monospace, monospace" }}>
            {t("소유자", "owner")} {short(owner)}
          </div>
        )}
        <label className="field">
          <span>{t("상한 (jUSD)", "Cap (jUSD)")}</span>
          <input value={cap} onChange={(e) => setCap(e.target.value)} style={{ width: 90 }} />
        </label>
        <label className="field">
          <span>{t("만료까지 (분)", "Expires in (min)")}</span>
          <input value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 90 }} />
        </label>
        {/* 살아 있는 위임이 있으면 할 일은 중지뿐이라 부여를 숨긴다 (jay, 2026-09-02). 만료된 위임은 새로 부여할 수도 있고,
            남은 허용량을 되돌리려고 중지할 수도 있어서 둘 다 보인다. */}
        {(!mandate || mandate.expired) && (
          <button onClick={grant} disabled={!owner || busy}>
            {busy ? "…" : t("위임 부여", "Grant mandate")}
          </button>
        )}
        {mandate && (
          <button onClick={stop} disabled={busy} className="trash">
            {busy ? "…" : t("중지하고 위임 끄기", "Stop and switch off")}
          </button>
        )}
      </div>

      {agent && (
        <p className="sub" style={{ marginTop: 10, fontSize: 12 }}>
          {t("에이전트", "agent")} <code>{short(agent)}</code> —{" "}
          {t(
            "개인키는 서버에 있습니다 (testnet-grade). 이 키가 새더라도 할 수 있는 일은 정해 둔 금액과 시간 안에서 내 계정 앞으로 물건을 사는 것뿐입니다.",
            "its private key lives on the server (testnet-grade). If the key leaks, all it can do is buy items for your account, within the amount and time you set.",
          )}
        </p>
      )}

      {mandate && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <span>
              {mandate.store ? (
                <>
                  {t("남은 예산", "left")} <strong>{left === null ? "—" : left.toFixed(2)}</strong> / {mandate.capJusd.toFixed(2)} jUSD
                </>
              ) : (
                <>
                  <strong>{mandate.drawnJusd.toFixed(2)}</strong> / {mandate.capJusd.toFixed(2)} jUSD
                </>
              )}
            </span>
            {/* 만료와 소진은 서로 다른 경계다. 같은 배지로 그리면 데모의 주장이 사라진다. */}
            {mandate.expired ? (
              <span className="poc-badge" style={{ background: "#fee2e2", color: "#991b1b" }}>
                {t("만료됨", "EXPIRED")}
              </span>
            ) : (
              <span className="sub">
                {t("남은 시간", "expires in")} {Math.floor(secsLeft / 60)}m {secsLeft % 60}s
              </span>
            )}
            {mandate.exhausted && (
              <span className="poc-badge" style={{ background: "#fef3c7", color: "#92400e" }}>
                {t("예산 소진", "EXHAUSTED")}
              </span>
            )}
            <span className="poc-badge" style={mandate.onChain ? { background: "#dcfce7", color: "#166534" } : { background: "#f1f5f9", color: "#475569" }}>
              {mandate.onChain ? t("온체인 강제", "ON-CHAIN") : t("DB 전용", "DB ONLY")}
            </span>
          </div>
          <div style={{ height: 6, background: "#e2e8f0", borderRadius: 3, marginTop: 8 }}>
            <div style={{ height: 6, width: `${pctUsed}%`, background: "#0ea5e9", borderRadius: 3 }} />
          </div>
          {!mandate.store ? (
            <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
              {t(
                "예전 방식의 위임이라 에이전트가 더는 쓰지 않습니다. 「중지하고 위임 끄기」를 누른 뒤 새로 위임해 주세요.",
                "This mandate is from before the Store, and the agent no longer uses it. Press “Stop and switch off”, then grant a new one.",
              )}
            </p>
          ) : left === null ? (
            <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
              {t("체인에서 남은 예산을 읽지 못했습니다.", "Couldn't read the budget left from the chain.")}{" "}
              {shop && !shop.ok
                ? offDetail(shop.reason, lang)
                : t("이 위임은 지금 스토어가 아닌 예전 스토어를 가리킵니다. 중지하고 새로 위임해 주세요.", "This mandate points at an earlier Store, not the current one. Stop it and grant a new one.")}
            </p>
          ) : (
            <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
              {t("남은 예산은 스토어에 허용한 금액을 체인에서 읽은 값입니다. ", "The budget left is the amount you let the Store take, read from the chain. ")}
              {mandate.budgetJusd !== null && mandate.budgetJusd < left &&
                t(
                  `다만 내 계정에 ${mandate.ownerJusd?.toFixed(2)} jUSD밖에 없어서 지금은 그만큼만 쓸 수 있습니다. `,
                  `Your account holds only ${mandate.ownerJusd?.toFixed(2)} jUSD, though, so that's all it can spend right now. `,
                )}
              {t("내가 ", "Anything you buy by hand at the ")}
              <a href="/store">{t("스토어", "Store")}</a>
              {t("에서 직접 사는 것도 이 예산을 같이 씁니다.", " comes out of this budget too.")}
            </p>
          )}
        </div>
      )}

      {unfinished && !busy && (
        <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>
          {t(
            "중지는 됐지만 체인에서는 아직 다 꺼지지 않았습니다. 위임이나 스토어에 허용한 금액이 남아 있습니다.",
            "The agent is stopped, but not everything is switched off on the chain yet. The delegation or the Store's allowance is still there.",
          )}{" "}
          <button onClick={finishStop}>{t("마저 끄기", "Finish switching off")}</button>
        </p>
      )}
      {note && <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>{note}</p>}
      {/* 로드 실패는 클릭과 무관하게 계속 보인다 — 클릭 에러가 원인을 덮어쓰던 것이
          2026-09-07 의 버그였다. 두 줄이 같이 뜨면 위가 원인, 아래가 증상이다. */}
      {loadErr && (
        <p className="err" style={{ marginTop: 10 }}>
          {t("에이전트 상태 로드 실패", "agent state failed to load")} — {loadErr}
        </p>
      )}
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}
    </div>
    {/* 에이전트가 산 물건은 소유자의 계정에 있다. 콘솔과 같은 박자로 다시 읽는다. */}
    <AgentPositions owner={buyer} refreshKey={refreshKey} />
    </>
  );
}
