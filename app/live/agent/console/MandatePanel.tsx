"use client";

// J2 / R-A — mandate: grant · fund · revoke.
//
// 부여 경로는 **지갑 종류**로 갈린다 (2026-12-02, P4):
//   • MetaMask → ERC-7715 팝업. 지갑이 권한을 만들고 자기 UI 로 보여 준다.
//   • 그 밖의 주입 지갑(Jayverse Wallet 등) → 서버가 구조체를 만들고, 7702 로
//     업그레이드된 소유자 주소 U 가 `eth_signTypedData_v4` 로 직접 서명한다.
//   • 31337 → 예전처럼 Hybrid 스마트 계정 + typed-data 서명.
// **구조체를 브라우저에서 만들지 않는 이유**는 O1 과 같다: 정의가 두 벌이면 한 글자만
// 어긋나도 *틀린 메시지에 대한 유효한 서명*이 나오고, 에러는 구조체를 언급하지 않는다.
//
// 취소는 DB 행을 닫은 뒤, 위임이 온체인이면 U 가 지갑으로
// `DelegationManager.disableDelegation` 을 보낸다 — 그래야 체인도 거절한다.
import { useCallback, useEffect, useState } from "react";
import { createWalletClient, custom } from "viem";
import { erc7715ProviderActions } from "@metamask/smart-accounts-kit/actions";
import { useLang } from "../../../LangContext";
import { pick } from "@/lib/i18n";
import { short } from "./Preflight";
import { fetchJson } from "./fetchJson";
import AgentPositions from "./AgentPositions";

// `window.ethereum` 의 전역 선언은 `app/live/aa/SessionKeyDemo.tsx` 에 이미 있다.
// 두 번 선언하면 타입이 충돌하므로 여기서는 호출 지점에서만 좁힌다.
/// `/api/agent/mandate/prepare` 의 응답. 서명 대상(typedData)과 그 서명이 실릴
/// 위임 원본, 그리고 위임자 계정(7702 면 소유자 주소 자신, hybrid 면 방금 배포된 계정).
type DelegatorKind = "7702" | "hybrid";
type Prepared = {
  error?: string;
  delegatorKind: DelegatorKind;
  typedData: unknown;
  delegation: Record<string, unknown>;
  smartAccount: { address: string; justDeployed: boolean; jusd: number | null };
};

/// DELETE 가 돌려주는 온체인 취소 한 건. U 가 지갑으로 `from` 에서 보낸다.
type OnChainRevoke = { mandateId: string; to: string; data: string; from: string; delegationHash: string };
/// 아직 체인에 닿지 않은 취소. `expiresAt` 은 그 mandate 의 만료 — 지나면 위임이 어차피
/// 죽으므로 다시 보낼 이유가 없다.
type PendingDisable = OnChainRevoke & { expiresAt: string | null };

/// 지갑이 거절·실패한 온체인 취소를 **새로고침 뒤에도** 다시 제안하려고 브라우저에 둔다
/// (wave 1F, 2026-12-02). React 상태에만 있으면 새로고침 한 번에 "온체인에서 끄기" 버튼이
/// 사라지고, DB 는 닫혔는데 위임은 만료까지 에이전트 키로 상환 가능한 채로 남는다.
/// 저장소가 막힌 브라우저(비공개 창 등)에서는 예전처럼 이 탭 안에서만 산다.
const PENDING_DISABLE_KEY = "rabbit:agent-mandate:pending-disable";

function loadPendingDisable(): PendingDisable | null {
  try {
    const raw = window.localStorage.getItem(PENDING_DISABLE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<PendingDisable>;
    const fields = [o.mandateId, o.to, o.data, o.from, o.delegationHash];
    if (!fields.every((v) => typeof v === "string" && v)) return null;
    return {
      mandateId: o.mandateId!,
      to: o.to!,
      data: o.data!,
      from: o.from!,
      delegationHash: o.delegationHash!,
      expiresAt: typeof o.expiresAt === "string" ? o.expiresAt : null,
    };
  } catch {
    return null;
  }
}

function storePendingDisable(p: PendingDisable | null) {
  try {
    if (p) window.localStorage.setItem(PENDING_DISABLE_KEY, JSON.stringify(p));
    else window.localStorage.removeItem(PENDING_DISABLE_KEY);
  } catch {
    /* 저장소가 없으면 이 탭의 상태만 남는다 */
  }
}

function pendingStillLive(p: PendingDisable | null): p is PendingDisable {
  return Boolean(p && (!p.expiresAt || new Date(p.expiresAt).getTime() > Date.now()));
}

type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
const eth = () => {
  const e = window.ethereum as Eip1193 | undefined;
  if (!e) throw new Error("no injected wallet — is MetaMask installed?");
  return e;
};

/// 어느 부여 경로를 탈지. Jayverse Wallet 은 `isJayverse`, Rabby 는 `isRabby` 를 함께
/// 세우므로 `isMetaMask` 하나만 믿지 않는다.
function isMetaMaskWallet(): boolean {
  const e = window.ethereum as { isMetaMask?: boolean; isJayverse?: boolean; isRabby?: boolean } | undefined;
  return Boolean(e?.isMetaMask && !e.isJayverse && !e.isRabby);
}

type Mandate = {
  id: string;
  owner: string;
  capJusd: number;
  drawnJusd: number;
  remainingJusd: number;
  expiresAt: string;
  expired: boolean;
  exhausted: boolean;
  onChain: boolean;
  delegator: string | null;
};

/// `POST /api/agent/stop` 의 한 단계 (plan S5, spec 7.2).
type StopStep = { step: string; ok: boolean; txHash?: string; detail: string };

export default function MandatePanel({
  onOwner,
  onChanged,
  refreshKey,
  preset,
}: {
  onOwner: (a: string | null) => void;
  onChanged: () => void;
  /// 스케줄러가 이 탭 몰래 인출을 만든다 (jay, 2026-09-02) — 콘솔의 refreshKey 를 받아
  /// 저널과 같은 박자로 진행률을 다시 읽는다. 없으면 화면의 0.00 이 조용히 거짓말한다.
  refreshKey: number;
  /// 시나리오 패널의 「값 채우기」(spec 6.3). 상한과 만료 칸만 채운다 — 부여는 사람이 버튼으로 한다.
  preset?: { capJusd: number; expiresInMin: number } | null;
}) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const [owner, setOwner] = useState<string | null>(null);
  const [agent, setAgent] = useState<string | null>(null);
  /// 상한이 걸리는 토큰. ERC-7715 요청에 필요하고, 출처는 언제나 verex 다.
  const [jusd, setJusd] = useState<string | null>(null);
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
  /// DB 는 닫혔는데 온체인 취소가 아직인 위임. 지갑이 거절했거나 실패하면 여기 남아
  /// 다시 보내는 버튼이 된다 — 행이 닫히면 "취소" 버튼도 사라지기 때문이다.
  /// localStorage 에도 같이 적어 새로고침을 견딘다(`setPending`).
  const [pendingDisable, setPendingDisable] = useState<PendingDisable | null>(null);
  const setPending = useCallback((p: PendingDisable | null) => {
    setPendingDisable(p);
    storePendingDisable(p);
  }, []);
  const [probe, setProbe] = useState<string | null>(null);
  /// 마지막 「중지하고 반환」의 단계들. 늦게 정산된 체결분을 위해 「다시 반환」 버튼도 이것이 있을 때 보인다.
  const [stopSteps, setStopSteps] = useState<StopStep[] | null>(null);

  useEffect(() => {
    if (!preset) return;
    setCap(String(preset.capJusd));
    setMinutes(String(preset.expiresInMin));
  }, [preset]);
  // 만료가 **눈앞에서** 닫히는 걸 보여주려면 초 단위로 다시 그려야 한다.
  const [, tickNow] = useState(0);

  const reload = useCallback(async () => {
    try {
      const r = await fetchJson<{
        error?: string;
        agentAddress: string;
        jusd: string | null;
        mandate: Mandate | null;
        mandateError?: string | null;
      }>("/api/agent/mandate");
      if (r.error) return setLoadErr(r.error);
      setAgent(r.agentAddress);
      setJusd(r.jusd);
      setMandate(r.mandate);
      // DB 만 죽은 경우 라우트는 주소·jUSD 는 주고 mandateError 로 사정을 말한다 —
      // 화면도 같은 만큼만 죽어야 한다: 부여는 되게 두고, 왜 진행률이 안 보이는지만 밝힌다.
      setLoadErr(r.mandateError ?? null);
    } catch (e) {
      setLoadErr(String(e instanceof Error ? e.message : e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);
  // 새로고침 전에 끝내지 못한 온체인 취소를 되살린다. 그 사이 다른 탭이나 지갑에서 이미
  // 껐을 수 있으므로 체인에 한 번 물어보고(`?confirm=`), 꺼져 있으면 지운다.
  useEffect(() => {
    const saved = loadPendingDisable();
    if (!pendingStillLive(saved)) {
      if (saved) storePendingDisable(null);
      return;
    }
    setPendingDisable(saved);
    void fetchJson<{ error?: string; disabledOnChain?: boolean }>(
      `/api/agent/mandate?confirm=${encodeURIComponent(saved.mandateId)}`,
      { method: "DELETE" },
    )
      .then((c) => {
        if (c.disabledOnChain) setPending(null);
      })
      .catch(() => {
        /* 확인하지 못하면 버튼을 그대로 둔다 — 다시 보내면 그때 확인한다 */
      });
  }, [setPending]);
  useEffect(() => {
    const id = setInterval(() => tickNow((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  async function connect() {
    setErr(null);
    try {
      const accounts = (await eth().request({ method: "eth_requestAccounts" })) as string[] | undefined;
      const a = accounts?.[0] ?? null;
      setOwner(a);
      onOwner(a);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    }
  }

  /// ERC-7715 경로. 우리는 구조체를 만들지도, 보지도 않는다 — 상한·만료·수령인만
  /// 넘기고 지갑이 나머지를 한다. 돌아오는 것은 불투명한 `context` 와, **지갑이
  /// 알려주는** DelegationManager 주소다. 우리 코드에 그 주소가 없다는 점이
  /// 이 경로의 요점이다.
  async function grantVia7715(chainId: number, expiresAt: string) {
    // 클릭이 첫 로드보다 빠르거나(레이스) 첫 로드가 실패했을 수 있다 (jay, 2026-09-07:
    // 참여자 표에는 에이전트 주소가 있는데 여기만 "not loaded yet"). 상태에 없으면 지금
    // 한 번 직접 읽는다 — 그래도 없으면 막연한 문장 대신 GET 이 말한 이유를 그대로 던진다.
    let agentAddr = agent;
    let jusdAddr = jusd;
    if (!agentAddr || !jusdAddr) {
      const r = await fetchJson<{ error?: string; agentAddress?: string; jusd?: string | null }>(
        "/api/agent/mandate",
      );
      if (r.error) {
        throw new Error(
          t(`에이전트 상태를 읽지 못했습니다 — ${r.error}`, `couldn't load agent state — ${r.error}`),
        );
      }
      agentAddr = r.agentAddress ?? null;
      jusdAddr = r.jusd ?? null;
      if (agentAddr) setAgent(agentAddr);
      if (jusdAddr) setJusd(jusdAddr);
    }
    if (!agentAddr)
      throw new Error(
        "agent address missing from /api/agent/mandate — is AGENT_PRIVATE_KEY set on the server?",
      );
    if (!jusdAddr) throw new Error("no jUSD address from verex — is the market API up?");

    const client = createWalletClient({ transport: custom(window.ethereum as never) }).extend(
      erc7715ProviderActions(),
    );
    // startTime 은 벽시계가 아니라 **체인의 시간**으로 (jay, 2026-09-02). 포크의 블록
    // 시간은 채굴 전까지 벽시계보다 뒤처지고, 지갑의 권한은 ERC20PeriodTransferEnforcer
    // 로 강제되므로 startTime 이 블록 시간보다 미래면 상환이 전부
    // "transfer-not-started" 로 거절된다. 체인에 물어보면 갈라질 수 없다.
    const latest = (await eth().request({
      method: "eth_getBlockByNumber",
      params: ["latest", false],
    })) as { timestamp: string };
    const now = parseInt(latest.timestamp, 16);
    const granted = await client.requestExecutionPermissions([
      {
        chainId,
        expiry: Math.floor(new Date(expiresAt).getTime() / 1000),
        to: agentAddr as `0x${string}`,
        permission: {
          type: "erc20-token-allowance",
          data: {
            tokenAddress: jusdAddr as `0x${string}`,
            allowanceAmount: BigInt(Math.round(Number(cap) * 1e6)),
            startTime: now,
            justification: `rabbit agent mandate — up to ${cap} jUSD until ${expiresAt}`,
          },
          isAdjustmentAllowed: false,
        },
      },
    ]);

    const res = await fetchJson<{ error?: string }>("/api/agent/mandate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        owner,
        capJusd: Number(cap),
        expiresAt,
        delegation: {
          kind: "erc7715",
          context: granted[0].context,
          delegationManager: granted[0].delegationManager,
          // MetaMask 는 권한을 주기 전에 U 를 7702 로 업그레이드한다 — 위임자는 U 자신이다.
          delegatorKind: "7702",
        },
      }),
    });
    if (res.error) throw new Error(res.error);

    setNote(
      t(
        `지갑이 권한을 발급했습니다 — DelegationManager ${short(granted[0].delegationManager)} (우리가 아니라 지갑이 알려준 주소)`,
        `The wallet issued the permission — DelegationManager ${short(granted[0].delegationManager)} (its address came from the wallet, not from us)`,
      ),
    );
    await reload();
    onChanged();
  }

  /// 서버가 만든 구조체에 소유자가 직접 서명하는 경로. `"hybrid"` 는 31337 의 새 주소
  /// 스마트 계정, `"7702"` 는 업그레이드된 소유자 주소 자신이 위임자다.
  async function grantSigned(delegatorKind: DelegatorKind, expiresAt: string) {
    // 1) 서버가 위임자를 준비하고(hybrid 는 배포, 7702 는 업그레이드 확인), 자금을 넣고,
    //    구조체를 만든다.
    const prep = await fetchJson<Prepared>("/api/agent/mandate/prepare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ owner, capJusd: Number(cap), expiresAt, delegatorKind }),
    });
    if (prep.error) throw new Error(prep.error);

    // 2) 지갑이 서명한다. 평범한 eth_signTypedData_v4 라 어느 체인에서든 된다.
    const signature = (await eth().request({
      method: "eth_signTypedData_v4",
      params: [owner, JSON.stringify(prep.typedData, (_k, v) => (typeof v === "bigint" ? v.toString() : v))],
    })) as string;

    // 3) 서명과 위임자 종류를 채워 기록한다.
    const res = await fetchJson<{ error?: string }>("/api/agent/mandate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        owner,
        capJusd: Number(cap),
        expiresAt,
        delegation: { ...prep.delegation, signature, delegatorKind: prep.delegatorKind },
      }),
    });
    if (res.error) throw new Error(res.error);

    const sa = prep.smartAccount;
    setNote(
      prep.delegatorKind === "7702"
        ? t(
            `위임자는 7702 로 업그레이드된 소유자 주소 ${short(sa.address)} 자신, 잔고 ${sa.jusd ?? "?"} jUSD`,
            `The delegator is your own address ${short(sa.address)}, upgraded with 7702 — balance ${sa.jusd ?? "?"} jUSD`,
          )
        : t(
            `소유자 스마트 계정 ${short(sa.address)}${sa.justDeployed ? " (방금 배포됨)" : ""}, 잔고 ${sa.jusd ?? "?"} jUSD`,
            `Owner smart account ${short(sa.address)}${sa.justDeployed ? " (just deployed)" : ""}, balance ${sa.jusd ?? "?"} jUSD`,
          ),
    );
    await reload();
    onChanged();
  }

  async function grant() {
    if (!owner) return;
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      const expiresAt = new Date(Date.now() + Number(minutes) * 60_000).toISOString();

      // 31337 에는 MetaMask 의 표준 배포가 없어 지갑이 ERC-7715 에 답하지 않는다
      // (2026-08-31 측정) — Hybrid 계정 + typed-data 서명으로 간다.
      const chainIdHex = (await eth().request({ method: "eth_chainId" })) as string;
      const chainId = parseInt(chainIdHex, 16);
      if (chainId === 31337) {
        await grantSigned("hybrid", expiresAt);
        return;
      }
      // 표준 배포가 있는 체인에서는 **지갑 종류**로 갈린다 (2026-12-02). MetaMask 는 직접
      // 권한을 만들고 자기 UI 로 보여 준다 — 사용자가 날것의 구조체 대신 "최대 10 jUSD,
      // 60분"을 읽는 지점. ERC-7715 가 없는 다른 지갑은 7702 로 업그레이드된 U 가 직접 서명한다.
      if (isMetaMaskWallet()) {
        await grantVia7715(chainId, expiresAt);
        return;
      }
      await grantSigned("7702", expiresAt);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  /// 지갑이 보낸 트랜잭션이 채굴될 때까지 지갑의 RPC 로 기다린다.
  async function waitForReceipt(hash: string): Promise<void> {
    for (let i = 0; i < 90; i++) {
      const r = (await eth().request({ method: "eth_getTransactionReceipt", params: [hash] })) as { status?: string } | null;
      if (r?.status) {
        if (r.status !== "0x1") throw new Error(`disableDelegation reverted (tx ${hash})`);
        return;
      }
      await new Promise((ok) => setTimeout(ok, 1000));
    }
    throw new Error(`no receipt for ${hash} after 90 s`);
  }

  /// U 가 `DelegationManager.disableDelegation(delegation)` 을 보내고, 서버가
  /// `disabledDelegations(hash)` 로 그것이 체인에 닿았는지 확인한다.
  async function disableOnChain(call: OnChainRevoke) {
    const accounts = (await eth().request({ method: "eth_requestAccounts" })) as string[] | undefined;
    const from = accounts?.[0];
    if (!from || from.toLowerCase() !== call.from.toLowerCase()) {
      throw new Error(
        t(
          `온체인 취소는 위임자 ${short(call.from)} 만 보낼 수 있습니다 — 지갑에서 그 계정을 선택하세요 (지금 ${short(from)}).`,
          `Only the delegator ${short(call.from)} can disable it on-chain — select that account in the wallet (now ${short(from)}).`,
        ),
      );
    }
    const txHash = (await eth().request({
      method: "eth_sendTransaction",
      params: [{ from, to: call.to, data: call.data }],
    })) as string;
    await waitForReceipt(txHash);

    const c = await fetchJson<{ error?: string; disabledOnChain?: boolean }>(
      `/api/agent/mandate?confirm=${encodeURIComponent(call.mandateId)}`,
      { method: "DELETE" },
    );
    if (c.error) throw new Error(c.error);
    if (!c.disabledOnChain) {
      throw new Error(`tx ${short(txHash)} mined, but DelegationManager still reports the delegation as enabled`);
    }
    setPending(null);
    setNote(
      t(
        `온체인에서도 취소됨 — tx ${short(txHash)}, DelegationManager.disabledDelegations = true. 이제 체인이 모든 인출을 거절합니다.`,
        `Disabled on-chain too — tx ${short(txHash)}, DelegationManager.disabledDelegations = true. The chain now refuses every draw.`,
      ),
    );
  }

  async function revoke() {
    setBusy(true);
    setErr(null);
    setNote(null);
    // 닫기 전에 만료를 잡아 둔다 — reload() 뒤에는 이 행이 화면에서 사라진다.
    const revokedExpiresAt = mandate?.expiresAt ?? null;
    // 만료된 위임은 체인이 이미 거절한다 — 행만 닫고 지갑에는 묻지 않는다. (취소 버튼은 만료 전에만 보이므로
    // 이 경로는 「중지하고 반환」에서만 온다.)
    const alreadyExpired = Boolean(mandate?.expired);
    try {
      // 1) DB 행을 닫는다 — 에이전트는 지금 멈춘다.
      const r = await fetchJson<{ error?: string; onChain?: OnChainRevoke | null; onChainNote?: string | null }>(
        "/api/agent/mandate",
        { method: "DELETE" },
      );
      if (r.error) throw new Error(r.error);
      await reload();
      onChanged();
      if (!r.onChain) {
        if (r.onChainNote) setNote(r.onChainNote);
        return;
      }
      if (alreadyExpired) {
        setNote(
          t(
            "만료된 위임이라 DB 행만 닫았습니다 — 체인은 이미 모든 인출을 거절합니다.",
            "The mandate had expired, so only the DB row was closed — the chain already refuses every draw.",
          ),
        );
        return;
      }
      // 2) 위임이 체인에 있으면 U 가 지갑으로 끈다. 실패해도 다시 보낼 수 있게 남겨 둔다
      //    (localStorage 까지 — 새로고침해도 버튼이 돌아온다).
      setPending({ ...r.onChain, expiresAt: revokedExpiresAt });
      await disableOnChain(r.onChain);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  /// 「중지하고 반환」(plan S5, spec 7.2): 서버가 스케줄러를 멈추고, 미체결 주문을 취소하고, 토큰과 쓰지 않은 jUSD 를
  /// 소유자에게 보낸다. 모든 단계가 성공했을 때만 기존의 취소 흐름(DB 행 닫기 → 지갑으로 온체인 끄기)을 이어서 돌린다.
  /// 한 단계라도 실패하면 위임을 그대로 두고 알린다 — 원인을 고친 뒤 다시 누를 수 있게.
  /// 위임이 이미 닫혔으면(「다시 반환」) 서버는 그새 도착한 토큰만 보내고, 취소 흐름은 돌지 않는다.
  async function stopAndReturn() {
    setBusy(true);
    setErr(null);
    setNote(null);
    const hadMandate = Boolean(mandate);
    let allOk = false;
    try {
      const r = await fetchJson<{ error?: string; steps?: StopStep[] }>("/api/agent/stop", { method: "POST" });
      if (r.steps) setStopSteps(r.steps);
      onChanged();
      if (r.error) throw new Error(r.error);
      const failed = (r.steps ?? []).filter((s) => !s.ok);
      allOk = Boolean(r.steps?.length) && failed.length === 0;
      if (!allOk && hadMandate) {
        setErr(
          t(
            `${failed.length}개 단계가 실패해서 위임은 그대로 두었습니다 — 아래 ✗ 줄을 보고 원인을 고친 뒤 다시 누르세요.`,
            `${failed.length} step(s) failed, so the mandate was left as it is — check the ✗ lines below, fix the cause, and press again.`,
          ),
        );
      }
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    }
    setBusy(false);
    if (hadMandate && allOk) await revoke();
  }

  async function retryDisable() {
    if (!pendingDisable) return;
    setBusy(true);
    setErr(null);
    try {
      await disableOnChain(pendingDisable);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  /// c1 프로브 — 지갑이 ERC-7715 를 **어느 체인에서** 지원하는지 직접 묻는다.
  /// 11155111 포크에서 MetaMask 의 부여는 이미 이 경로다(`grantVia7715`). 31337 이
  /// 목록에 없다면, 그 체인이 Hybrid 계정 + typed-data 서명으로 가는 이유가 화면에 증명된다.
  async function probeErc7715() {
    setProbe(null);
    try {
      if (!window.ethereum) throw new Error("no injected wallet");
      const client = createWalletClient({ transport: custom(window.ethereum) }).extend(erc7715ProviderActions());
      const supported = await client.getSupportedExecutionPermissions();
      setProbe(JSON.stringify(supported, null, 1));
    } catch (e) {
      setProbe(String(e instanceof Error ? e.message : e));
    }
  }

  const secsLeft = mandate ? Math.floor((new Date(mandate.expiresAt).getTime() - Date.now()) / 1000) : 0;
  const pctDrawn = mandate && mandate.capJusd > 0 ? Math.min(100, (mandate.drawnJusd / mandate.capJusd) * 100) : 0;

  return (
    <>
    <div className="panel" style={{ marginTop: 24 }}>
      <strong>{t("1 · 위임 (R-A)", "1 · Mandate (R-A)")}</strong>
      <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
        {t(
          "상한과 만료 두 경계만 서명합니다. 무엇을 살지는 강제하지 않습니다 — 얼마나 가질 수 있는지만 강제합니다.",
          "You sign two boundaries: an amount and a deadline. Nothing constrains what it buys — only how much it can ever hold.",
        )}
      </p>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 12 }}>
        {!owner ? (
          <button onClick={connect} disabled={busy}>{t("지갑 연결", "Connect wallet")}</button>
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
        {/* 부여와 취소는 동시에 보이지 않는다 (jay, 2026-09-02). 살아 있는 mandate 가
            있으면 할 일은 취소뿐이고(부여는 어차피 이전 것을 자동 revoke 하므로 두 버튼은
            같은 자리를 다툰다), 없거나 만료됐으면 취소할 것이 없다. */}
        {mandate && !mandate.expired ? (
          <button onClick={revoke} disabled={busy} className="trash">
            {busy ? "…" : t("취소", "Revoke")}
          </button>
        ) : (
          <button onClick={grant} disabled={!owner || busy}>
            {busy ? "…" : t("위임 부여", "Grant mandate")}
          </button>
        )}
        {/* 중지와 반환 (plan S5). 살아 있는 위임 행이 있으면(만료됐어도) 누를 수 있고, 한 번 돌린 뒤에는 늦게 도착한
            토큰을 위해 「다시 반환」이 된다. */}
        {mandate ? (
          <button onClick={stopAndReturn} disabled={busy} className="trash">
            {busy ? "…" : t("중지하고 반환", "Stop and return")}
          </button>
        ) : (
          stopSteps && (
            <button onClick={stopAndReturn} disabled={busy}>
              {busy ? "…" : t("다시 반환", "Return again")}
            </button>
          )
        )}
      </div>

      {stopSteps && (
        <div style={{ marginTop: 12 }}>
          <ul style={{ paddingLeft: 0, listStyle: "none", fontSize: 13 }}>
            {stopSteps.map((s, i) => (
              <li key={i} style={{ padding: "3px 0", fontFamily: "ui-monospace, monospace", fontSize: 12.5 }}>
                <span style={{ color: s.ok ? "#166534" : "#991b1b" }}>{s.ok ? "✓" : "✗"}</span> {s.step} — {s.detail}
              </li>
            ))}
          </ul>
          <p className="sub" style={{ marginTop: 4, fontSize: 12 }}>
            {t(
              "체결은 주문이 맞은 직후 체인에서 정산됩니다. 아직 정산되지 않은 체결의 토큰은 에이전트 잔고에 없어서 이번에 보내지 못합니다 — 몇 초 뒤 「다시 반환」을 누르세요. 새로 온 것이 없으면 아무것도 보내지 않습니다.",
              "A fill settles on chain a moment after it matches. Tokens of a fill that has not settled are not in the agent's balance yet and were not sent — press “Return again” in a few seconds. With nothing new, it sends nothing.",
            )}
          </p>
        </div>
      )}

      {agent && (
        <p className="sub" style={{ marginTop: 10, fontSize: 12 }}>
          {t("에이전트", "agent")} <code>{short(agent)}</code> —{" "}
          {t(
            "개인키는 서버에 있습니다 (testnet-grade). 안전 주장은 키가 아니라 금액에 있습니다.",
            "its private key lives on the server (testnet-grade). The safety claim rests on the amount, not on custody.",
          )}
        </p>
      )}

      {mandate && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <span>
              <strong>{mandate.drawnJusd.toFixed(2)}</strong> / {mandate.capJusd.toFixed(2)} jUSD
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
            <div style={{ height: 6, width: `${pctDrawn}%`, background: "#0ea5e9", borderRadius: 3 }} />
          </div>
          {mandate.delegator && (
            <p className="sub" style={{ marginTop: 6, fontSize: 12 }}>
              {t("위임자(스마트 계정)", "delegator (smart account)")} <code>{short(mandate.delegator)}</code>
            </p>
          )}
        </div>
      )}

      {pendingStillLive(pendingDisable) && (
        <p className="sub" style={{ marginTop: 10, fontSize: 13 }}>
          {t(
            `DB 에서는 취소됐지만 위임 ${short(pendingDisable.delegationHash)} 은 아직 온체인에서 살아 있습니다 (만료까지).`,
            `Revoked in the DB, but delegation ${short(pendingDisable.delegationHash)} is still live on-chain until it expires.`,
          )}{" "}
          <button onClick={retryDisable} disabled={busy}>
            {busy ? "…" : t("온체인에서 끄기", "Disable on-chain")}
          </button>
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

      <details style={{ marginTop: 14 }}>
        <summary className="sub" style={{ cursor: "pointer", fontSize: 13 }}>
          {t("이 지갑이 ERC-7715 를 지원하나 (직접 물어보기)", "Does this wallet support ERC-7715? (ask it)")}
        </summary>
        <p className="sub" style={{ marginTop: 8, fontSize: 13 }}>
          {t(
            "11155111 에서 MetaMask 는 wallet_requestExecutionPermissions(ERC-7715)로 권한을 발급하고, DelegationManager 주소도 응답으로 직접 알려줍니다. 그 밖의 주입 지갑(Jayverse Wallet 등)은 서버가 만든 위임에 7702 로 업그레이드된 소유자 주소가 직접 서명합니다. 31337 에는 표준 배포가 없어 Hybrid 스마트 계정을 씁니다. 아래 버튼은 지갑에게 지원 체인 목록을 그대로 물어봅니다.",
            "On 11155111, MetaMask grants the permission through wallet_requestExecutionPermissions (ERC-7715) and supplies the DelegationManager address itself. Other injected wallets (Jayverse Wallet and the like) sign the server-built delegation directly from the 7702-upgraded owner address. 31337 has no canonical deployment, so it uses a Hybrid smart account. The button below asks the wallet for its supported chains.",
          )}
        </p>
        <button onClick={probeErc7715} style={{ marginTop: 8 }}>
          {t("지원 체인 물어보기", "Ask the wallet")}
        </button>
        {probe && (
          <pre className="sub" style={{ marginTop: 8, fontSize: 12, overflowX: "auto", maxHeight: 220 }}>{probe}</pre>
        )}
      </details>
    </div>
    {/* 위임으로 뽑은 돈이 무엇이 되었나 (P4). 콘솔과 같은 박자로 다시 읽는다. */}
    <AgentPositions refreshKey={refreshKey} />
    </>
  );
}
