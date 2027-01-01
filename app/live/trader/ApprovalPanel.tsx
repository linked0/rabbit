"use client";

// Trading Agent 의 승인 패널 (B4, 2026-12-15). 소유자의 지갑이 거래소에 `setAgent(agent, 한도, 만료)` 를 한 번 보낸다.
// 한도와 만료를 지키는 것은 거래소다. 이 화면의 남은 한도와 만료는 세거나 기억한 값이 아니라 매번 체인에서 읽은 값이다.
import { useCallback, useEffect, useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, parseUnits, type Address, type Hex } from "viem";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { Told, explain, openWallet, useWallet, type Wallet } from "@/lib/trader-wallet";
import type { TraderOff, TraderOwner, TraderView } from "@/lib/trader-approval";
import type { Preset } from "@/lib/trader-scenarios";

const API = "/api/trader/approval";
/// SDK 는 크다(약 280 kB). 설명만 보는 사람은 받지 않도록 지갑을 연결했을 때 받는다.
const encodeSetAgent = async (a: { agent: Address; cap: bigint; expiry: bigint }) => (await import("@verex/sdk")).exchange.encodeSetAgent(a);
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const jusd = (e6: string) => Number(formatUnits(BigInt(e6), 6)).toLocaleString("en-US", { maximumFractionDigits: 2 });

/// 거래소가 아직 이 승인으로 사게 해 주는가.
export const isLive = (o: TraderOwner, nowMs: number) => BigInt(o.remaining) > 0n && o.expiry >= Math.floor(nowMs / 1000);

/// onOwner: 연결한 계정의 지금 상태를 아래 패널들에 알린다. preset: 시나리오의 "값 채우기".
export default function ApprovalPanel({ onOwner, preset }: { onOwner: (o: TraderOwner | null) => void; preset: Preset | null }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { wallets, wallet, account, connect } = useWallet();

  const [view, setView] = useState<TraderView | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [cap, setCap] = useState("10");
  const [minutes, setMinutes] = useState("60");
  useEffect(() => {
    if (!preset) return;
    setCap(String(preset.capJusd));
    setMinutes(String(preset.minutes));
  }, [preset]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // 만료가 눈앞에서 지나가는 것을 보여 주려면 초마다 다시 그려야 한다.
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async (owner: Address | null): Promise<TraderView | null> => {
    const r = await fetch(`${API}${owner ? `?owner=${owner}` : ""}`);
    setSignedOut(r.status === 401);
    if (!r.ok) return null;
    return (await r.json()) as TraderView;
  }, []);

  useEffect(() => {
    let stale = false; // 계정을 바꾼 뒤에 도착한 앞 계정의 답은 버린다
    const read = () => load(account).then((v) => { if (!stale && v) setView(v); }).catch(() => {});
    void read();
    const poll = setInterval(read, 10_000);
    return () => { stale = true; clearInterval(poll); };
  }, [account, load]);
  // 누를 때가 아니라 미리 받는다. 그 사이에 서버가 멈춰도 해제는 되어야 한다.
  useEffect(() => { if (account) import("@verex/sdk").catch(() => {}); }, [account]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  /// 버튼 하나의 공통 틀: 에러를 사람 말로 바꾸고, 끝나면 체인에서 다시 읽는다.
  async function run(work: () => Promise<string | null>) {
    setBusy(true);
    setErr(null);
    setNote(null);
    let done: string | null = null;
    let failed: string | null = null;
    try {
      done = await work();
    } catch (e) {
      failed = explain(e, lang);
    }
    // 다시 읽은 다음에 결과를 말한다. 먼저 말하면 "승인했습니다" 옆에 아직 승인 전의 화면이 남아 있다.
    const v = await load(account).catch(() => null);
    if (v) setView(v);
    setNote(done);
    setErr(failed);
    setBusy(false);
  }

  async function record(txHash: Hex) {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txHash }) });
    if (r.ok) return;
    const { error } = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Told(t("체인에는 반영됐지만 rabbit에 기록하지 못했습니다.", "It is on the chain, but rabbit couldn't record it.") + (error ? ` (${error})` : ""));
  }

  /// 타이머를 멈추고 에이전트의 미체결 주문을 취소한다. 못 했으면 이유를 돌려준다.
  async function halt(): Promise<string | null> {
    try {
      const r = await fetch("/api/trader/agent", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "stop", owner: account }), signal: AbortSignal.timeout(20_000),
      });
      const j = (await r.json()) as { error?: string; failed?: number };
      if (!r.ok) return j.error ?? `HTTP ${r.status}`;
      return j.failed ? t(`${j.failed}건 실패`, `${j.failed} failed`) : null;
    } catch (e) {
      return explain(e, lang);
    }
  }

  const approve = () => run(async () => {
    const fresh = await load(account);
    if (!wallet || !account || !fresh?.ok || !fresh.owner) throw new Told(t("상태를 읽지 못했습니다. 다시 눌러 주세요.", "The state couldn't be read. Try again."));
    if (!/^\d{1,9}(\.\d{1,6})?$/.test(cap.trim()) || Number(cap) <= 0)
      throw new Told(t("한도는 0보다 큰 숫자로, 소수점 아래 여섯 자리까지 적어 주세요.", "The total must be a number above 0 with at most six decimals."));
    if (!/^\d{1,6}$/.test(minutes.trim()) || Number(minutes) < 1)
      throw new Told(t("시간은 1분 이상의 정수로 적어 주세요.", "The time must be a whole number of minutes, 1 or more."));
    const capE6 = parseUnits(cap.trim(), 6);

    const send = await openWallet(wallet, account, fresh, lang);
    // 예전 승인 때 남은 주문은 새로 승인하는 순간 다시 유효해진다. 그래서 먼저 없앤다.
    const stuck = await halt();
    if (stuck) throw new Told(t(`에이전트의 예전 주문을 취소하지 못해서 승인하지 않았습니다. 승인하면 그 주문이 되살아납니다. (${stuck})`, `The agent's old orders couldn't be cancelled, so nothing was approved. Approving would bring them back. (${stuck})`));
    if (BigInt(fresh.owner.allowance) < capE6) {
      setNote(t(`1/2 · 거래소가 내 계정에서 ${cap} jUSD까지 가져갈 수 있게 지갑에서 허용해 주세요.`, `1 of 2 · In your wallet, let the exchange take up to ${cap} jUSD from your account.`));
      await send(fresh.jusd, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [fresh.exchange, capE6] }));
      setNote(t("2/2 · 이제 지갑에서 에이전트를 승인해 주세요.", "2 of 2 · Now approve the agent in your wallet."));
    } else {
      setNote(t("지갑에서 에이전트를 승인해 주세요.", "Approve the agent in your wallet."));
    }
    // 만료는 보내기 직전에 정한다. 지갑 앞에서 머문 시간만큼 짧아지지 않게.
    const expiry = BigInt(Math.floor(Date.now() / 1000) + Number(minutes) * 60);
    await record(await send(fresh.exchange, await encodeSetAgent({ agent: fresh.agent, cap: capE6, expiry })));
    return t("승인했습니다. 에이전트는 이제 이 금액과 시간 안에서만 내 계정으로 매수할 수 있습니다.", "Approved. The agent can now buy from your account, within this amount and time only.");
  });

  const revoke = () => run(async () => {
    if (!wallet || !account || !view?.ok) return null;
    const recorded = view.owner?.recorded;
    const send = await openWallet(wallet, account, view, lang);
    // 멈추기 → 주문 취소 → 해제. 앞의 둘이 안 돼도 해제는 한다. 에이전트를 확실히 막는 것은 해제다.
    setNote(t("에이전트를 멈추고 주문을 취소하는 중입니다.", "Stopping the agent and cancelling its orders."));
    const stuck = await halt();
    setNote(stuck
      ? t("지갑에서 해제를 확인해 주세요.", "Confirm the removal in your wallet.")
      : t("에이전트를 멈췄습니다. 지갑에서 해제를 확인해 주세요.", "The agent has stopped. Confirm the removal in your wallet."));
    const tx = await send(view.exchange, await encodeSetAgent({ agent: view.agent, cap: 0n, expiry: 0n }));
    if (recorded) await record(tx);
    return t("해제했습니다. 이제 거래소가 이 에이전트의 주문을 모두 거절합니다.", "Removed. The exchange now refuses every order from this agent.")
      + (stuck ? " " + t(`다만 에이전트를 멈추거나 대기 중인 주문을 취소하지 못했습니다(${stuck}). 그 주문은 체결되지 않습니다.`, `But the agent couldn't be stopped, or its waiting orders couldn't be cancelled (${stuck}). Those orders can't fill.`) : "");
  });

  const me = view?.ok && account && view.owner?.address.toLowerCase() === account.toLowerCase() ? view.owner : null;
  useEffect(() => onOwner(me), [me, onOwner]);

  if (signedOut)
    return (
      <div className="panel">
        <h2>{t("1. 승인", "1. Approval")}</h2>
        <p className="sub" style={{ margin: 0 }}>
          {t("이 조작판은 소유자만 쓸 수 있습니다. ", "Only the owner can use this console. ")}
          <a href="/login?callbackUrl=/live/trader">{t("로그인", "Sign in")}</a>
        </p>
      </div>
    );

  const off = view && !view.ok ? view.reason : null;
  const left = me ? me.expiry - Math.floor(now / 1000) : 0;
  const live = Boolean(me && isLive(me, now));
  const spentPct = me?.recorded ? Math.min(100, Math.max(0, (1 - Number(formatUnits(BigInt(me.remaining), 6)) / me.recorded.capJusd) * 100)) : 0;

  return (
    <div className="panel">
      <h2>{t("1. 승인", "1. Approval")}</h2>
      <p className="sub" style={{ marginBottom: 14 }}>
        {t(
          "얼마까지, 언제까지인지 정하고 지갑에서 한 번 보냅니다. 그 뒤로는 거래소가 체결마다 이 두 가지를 확인합니다.",
          "Set how much and until when, and send it once from your wallet. From then on, the exchange checks both on every fill.",
        )}
      </p>

      {off && <p className="err" style={{ marginBottom: 12 }}>{offText(off, t)}</p>}

      {!account ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {wallets.length ? (
            wallets.map((w: Wallet) => (
              <button key={w.id} onClick={() => connect(w, lang).then(() => setErr(null), (e) => setErr(explain(e, lang)))}>
                {w.name ? t(`${w.name} 연결`, `Connect ${w.name}`) : t("지갑 연결", "Connect wallet")}
              </button>
            ))
          ) : (
            <span className="sub" style={{ margin: 0 }}>{t("이 브라우저에는 지갑이 없습니다.", "This browser has no wallet.")}</span>
          )}
        </div>
      ) : (
        <p className="sub" style={{ marginBottom: 12 }}>
          {t("내 계정", "Your account")} <code>{short(account)}</code>
          {me && <> · {jusd(me.jusd)} jUSD</>}
        </p>
      )}

      {me && live && (
        <div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", fontSize: 14 }}>
            <span>
              {t("남은 한도", "Left to spend")} <strong>{jusd(me.remaining)}</strong>
              {me.recorded && <> / {me.recorded.capJusd}</>} jUSD
            </span>
            <span>{t("남은 시간", "Time left")} <strong>{clock(left)}</strong></span>
            <button className="trash" onClick={revoke} disabled={busy}>{busy ? "…" : t("해제", "Revoke")}</button>
          </div>
          {me.recorded && (
            <div style={{ height: 6, background: "var(--border)", borderRadius: 3, marginTop: 10 }}>
              <div style={{ height: 6, width: `${spentPct}%`, background: "#0ea5e9", borderRadius: 3 }} />
            </div>
          )}
          {!me.recorded && me.dbOk && (
            <p className="sub" style={{ margin: "10px 0 0" }}>
              {t(
                "이 승인은 이 페이지에 기록돼 있지 않습니다. 여기서 쓰려면 해제한 뒤 다시 승인해 주세요.",
                "This approval isn't recorded on this page. To use it here, revoke it and approve again.",
              )}
            </p>
          )}
          {BigInt(me.allowance) < BigInt(me.remaining) && (
            <p className="sub" style={{ margin: "10px 0 0" }}>
              {t(
                `거래소가 내 계정에서 가져갈 수 있는 금액은 지금 ${jusd(me.allowance)} jUSD입니다. 에이전트도 그만큼만 살 수 있습니다.`,
                `The exchange can take only ${jusd(me.allowance)} jUSD from your account right now, so the agent can buy only that much.`,
              )}
            </p>
          )}
        </div>
      )}

      {me && !live && (
        <div>
          {me.expiry > 0 && (
            <p className="sub" style={{ marginBottom: 12 }}>
              {left < 0
                ? t("지난 승인은 시간이 다 됐습니다. 거래소는 이미 에이전트의 주문을 거절합니다.", "Your last approval ran out of time. The exchange already refuses the agent's orders.")
                : t("지난 승인의 한도를 다 썼습니다. 거래소는 이미 에이전트의 주문을 거절합니다.", "Your last approval is fully spent. The exchange already refuses the agent's orders.")}
            </p>
          )}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <label className="field">
              <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("한도 (jUSD)", "Total (jUSD)")}</span>
              <input value={cap} onChange={(e) => setCap(e.target.value)} inputMode="decimal" style={{ width: 110 }} />
            </label>
            <label className="field">
              <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("시간 (분)", "Time (minutes)")}</span>
              <input value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" style={{ width: 110 }} />
            </label>
            <button onClick={approve} disabled={busy || !me.accountOk}>{busy ? "…" : t("에이전트 승인", "Approve the agent")}</button>
          </div>
          {!me.accountOk && (
            <p className="err" style={{ marginTop: 10 }}>
              {t(
                "이 계정은 컨트랙트 계정이라 쓸 수 없습니다. Verex는 일반 계정이나 MetaMask 방식의 7702 계정으로 하는 매수만 받습니다.",
                "This is a contract account, so it can't be used here. For these orders Verex accepts only plain accounts and MetaMask's 7702 accounts.",
              )}
            </p>
          )}
          {me.accountOk && Number(me.jusd) === 0 && (
            <p className="sub" style={{ margin: "10px 0 0" }}>
              {t(
                "이 계정에는 Verex의 jUSD가 없습니다. NFT 시장의 jUSD는 이름만 같은 다른 토큰입니다. 승인은 할 수 있지만, Verex의 jUSD가 들어올 때까지 에이전트는 살 수 없습니다.",
                "This account has none of Verex's jUSD. The NFT Market's jUSD is a different token with the same name. You can approve, but the agent can't buy until some of Verex's arrives.",
              )}
            </p>
          )}
          {me.accountOk && !me.hasGas && (
            <p className="sub" style={{ margin: "10px 0 0" }}>{t("가스로 낼 ETH가 없습니다.", "This account has no ETH for gas.")}</p>
          )}
        </div>
      )}

      {me && !me.dbOk && (
        <p className="err" style={{ marginTop: 10 }}>
          {t("rabbit의 데이터베이스가 답하지 않아 기록을 읽지 못했습니다. 위의 값은 체인에서 읽은 것이라 맞습니다.", "rabbit's database isn't answering, so the record couldn't be read. The values above come from the chain and are right.")}
        </p>
      )}
      {note && <p className="sub" style={{ margin: "12px 0 0" }}>{note}</p>}
      {err && <p className="err" style={{ marginTop: 12 }}>{err}</p>}

      {view?.ok && (
        <p className="sub" style={{ margin: "14px 0 0", fontSize: 12 }}>
          {t("에이전트", "Agent")} <code>{short(view.agent)}</code> · {t("거래소", "exchange")} <code>{short(view.exchange)}</code>.{" "}
          {t(
            "에이전트의 개인키는 서버에 있습니다. 키가 새더라도 승인한 금액과 시간 안에서 내 계정 앞으로 사는 일밖에 하지 못합니다.",
            "The agent's private key is on the server. If it leaks, all it can do is buy for your account, within the amount and time you approved.",
          )}
          {!view.agentKeyIsPersistent && " " + t("지금 키는 임시라서 서버가 다시 시작하면 바뀝니다. 그러면 다시 승인해야 합니다.", "This key is temporary and changes when the server restarts. You would then have to approve again.")}
        </p>
      )}
    </div>
  );
}

function clock(secs: number): string {
  const s = Math.max(0, secs);
  const [d, h, m] = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60];
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d ? `${d}d ` : ""}${d || h ? `${h}:${two(m)}` : m}:${two(s % 60)}`;
}

function offText(reason: TraderOff, t: (ko: string, en: string) => string): string {
  switch (reason) {
    case "cloud": return t("이 조작판은 jay의 로컬 체인에서만 돌아갑니다.", "This console runs only on jay's local chain.");
    case "key": return t("서버에 에이전트 키가 없습니다.", "The server has no agent key.");
    case "verex": return t("Verex API가 답하지 않습니다.", "The Verex API isn't answering.");
    case "noagents": return t("지금 활성인 거래소는 에이전트 주문을 받지 않습니다.", "The active exchange doesn't take agent orders.");
    case "chain": return t("로컬 체인이 답하지 않거나, 그 주소에 거래소가 없습니다.", "The local chain isn't answering, or there is no exchange at that address.");
  }
}
