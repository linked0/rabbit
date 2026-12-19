"use client";

// Bridge & Swap 의 조작판 (2026-12-19): 두 체인, 보내기, 중계와 메시지, 잔고. 오른쪽은 시나리오 패널이다.
// 보이는 값은 모두 GET /api/bridge/state 가 두 체인에서 새로 읽은 것이다.
import { useEffect, useState } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { BRIDGE_SCENARIOS } from "@/lib/bridge-scenarios";
import type { BridgeMessage, BridgeState, ChainState } from "@/lib/bridge-chain";
import DemoScenarios from "../_demo/DemoScenarios";
import { ask, useDemo } from "../_demo/useDemo";

const API = "/api/bridge";
type Demo = NonNullable<BridgeState["demo"]>;

export default function Console() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { state, error, reload } = useDemo<BridgeState>(`${API}/state`, 4000);
  const demo = state?.demo;

  return (
    <div className="jv-wrap jv-wide">
      <div style={{ minWidth: 0 }}>
        <div className="panel">
          <h2>{t("두 체인", "Chains")}</h2>
          {state && (
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
              <Chain name={t("A 체인", "Chain A")} what={t("보내는 쪽. 이 데모용으로 띄운 빈 체인", "Where you send from. An empty chain, started for this demo")} c={state.chains.a} />
              <Chain name={t("B 체인", "Chain B")} what={t("받는 쪽. Sepolia 테스트넷의 로컬 복사본", "Where it arrives. A local copy of the Sepolia test network")} c={state.chains.b} />
            </div>
          )}
          {state && !demo && <Missing chains={state.chains} />}
          {error && <p className="err" style={{ margin: "12px 0 0" }}>{t("상태를 읽지 못했습니다", "Couldn't read the state")}: {error}</p>}
          {!state && !error && <p className="sub" style={{ margin: 0 }}>{t("읽는 중…", "Loading…")}</p>}
        </div>
        {demo && (
          <>
            <Send demo={demo} reload={reload} />
            <Messages demo={demo} reload={reload} />
            <Balances b={demo.balances} />
          </>
        )}
      </div>
      <DemoScenarios scenarios={BRIDGE_SCENARIOS} api={API} onDone={reload} />
    </div>
  );
}

function Chain({ name, what, c }: { name: string; what: string; c: ChainState }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div style={{ flex: "1 1 220px", minWidth: 0, fontSize: 14 }}>
      <strong>{name}</strong> <span className="jv-dot" style={{ background: c.up ? "var(--green)" : "var(--red)" }} />{" "}
      {c.up ? t(`켜짐 · 블록 ${c.block}`, `Up · block ${c.block}`) : c.why ?? t("답이 없음", "Not answering")}
      <div className="sub" style={{ margin: "2px 0 0", fontSize: 13 }}>{what} (id {c.id})</div>
    </div>
  );
}

/// 빠진 것과 그것을 채우는 명령. A 체인은 멈추면 모두 잊으므로, 다시 띄운 뒤에는 배포도 다시 한다.
function Missing({ chains }: { chains: BridgeState["chains"] }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <div style={{ marginTop: 16, fontSize: 14 }}>
      {!chains.b.up && <p style={{ margin: "0 0 10px" }}>{t("먼저 Sepolia 포크를 8545 포트에 띄워 주세요.", "Start the Sepolia fork on port 8545 first.")}</p>}
      {!chains.a.up && (
        <>
          <p style={{ margin: 0 }}>{t("A 체인을 터미널 하나에 띄우고 그대로 둡니다.", "Start chain A in a terminal of its own, and leave it running:")}</p>
          <Command>anvil --port 8546 --chain-id 31338</Command>
        </>
      )}
      <p style={{ margin: 0 }}>
        {chains.a.up && chains.b.up
          ? t("두 체인에 데모의 컨트랙트가 없습니다. jayverse-token 폴더에서 배포해 주세요. 두 번 돌려도 괜찮습니다.", "The demo's contracts aren't on these chains. Deploy them from the jayverse-token folder. It is safe to run twice:")
          : t("그다음 jayverse-token 폴더에서 컨트랙트를 배포합니다. 두 번 돌려도 괜찮습니다.", "Then deploy the contracts, from the jayverse-token folder. It is safe to run twice:")}
      </p>
      <Command>bash contracts/script/bridge-demo/deploy.sh</Command>
    </div>
  );
}

const Command = ({ children }: { children: string }) => (
  <pre style={{ margin: "6px 0 12px", padding: "8px 10px", background: "var(--muted-surface)", borderRadius: 6, fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><code>{children}</code></pre>
);

function Send({ demo, reload }: { demo: Demo; reload: () => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [jusd, setJusd] = useState("100");
  // 손대지 않은 동안은 지금 가격보다 1% 낮게 채워 둔다.
  const [typed, setTyped] = useState<string | null>(null);
  const about = Number(jusd) * Number(demo.rate);
  const minWeth = typed ?? (about > 0 ? (about * 0.99).toFixed(6) : "");
  const { busy, err, go } = useAct(reload);

  return (
    <div className="panel">
      <h2>{t("A 체인에서 보내기", "Send from chain A")}</h2>
      <form
        style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}
        onSubmit={(e) => {
          e.preventDefault();
          void go(() => ask(`${API}/send`, { jusd, minWeth }));
        }}
      >
        <label>
          <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("보낼 jUSD", "jUSD to send")}</span>
          <input value={jusd} onChange={(e) => setJusd(e.target.value)} inputMode="decimal" style={{ width: 130 }} />
        </label>
        <label>
          <span className="sub" style={{ display: "block", margin: "0 0 4px" }}>{t("최소로 받을 WETH", "Minimum WETH")}</span>
          <input value={minWeth} onChange={(e) => setTyped(e.target.value)} inputMode="decimal" style={{ width: 150 }} />
        </label>
        <button type="submit" disabled={busy}>{busy ? t("보내는 중…", "Sending…") : t("보내기", "Send")}</button>
      </form>
      <p className="sub" style={{ margin: "12px 0 0" }}>
        {t(
          `한 번에 1,000 jUSD까지 보낼 수 있습니다. 지금 풀에서는 WETH를 ${about > 0 ? `약 ${about.toFixed(6)}개` : "그만큼"} 받습니다. 수수료는 ${demo.fee} ETH입니다.`,
          `Up to 1,000 jUSD at a time. The pool would give about ${about > 0 ? about.toFixed(6) : "…"} WETH now. The fee is ${demo.fee} ETH.`,
        )}
      </p>
      {err && <p className="err" style={{ margin: "12px 0 0" }}>{err}</p>}
    </div>
  );
}

const AUTO_MS = 3000;

function Messages({ demo, reload }: { demo: Demo; reload: () => void }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { busy, err, go } = useAct(reload);
  const [auto, setAuto] = useState(false);
  const relay = () => go(() => ask(`${API}/relay`, {}));

  // 자동 중계는 이 탭의 타이머다. 탭을 닫으면 멈춘다. 앞의 것이 끝난 뒤에 다음을 부른다.
  useEffect(() => {
    if (!auto) return;
    let on = true;
    void (async () => {
      while (on) {
        await relay();
        await new Promise((r) => setTimeout(r, AUTO_MS));
      }
    })();
    return () => {
      on = false;
    };
    // relay 는 그릴 때마다 새로 만들어지지만 하는 일은 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return (
    <div className="panel">
      <h2>{t("중계와 메시지", "Relay and messages")}</h2>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={relay} disabled={busy || auto || demo.waiting === 0}>
          {demo.waiting > 0 ? t(`지금 중계 (${demo.waiting})`, `Relay now (${demo.waiting})`) : t("지금 중계", "Relay now")}
        </button>
        <label style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" role="switch" checked={auto} onChange={(e) => setAuto(e.target.checked)} style={{ width: "auto" }} />
          {t("자동 중계 (3초마다, 이 탭이 열려 있는 동안)", "Auto relay (every 3 seconds, while this tab is open)")}
        </label>
      </div>
      {err && <p className="err" style={{ margin: "12px 0 0" }}>{err}</p>}
      {demo.messages.length === 0 ? (
        <p className="sub" style={{ margin: "14px 0 0" }}>{t("아직 보낸 메시지가 없습니다.", "No messages yet.")}</p>
      ) : (
        <table className="jv-table" style={{ marginTop: 14, fontSize: 13 }}>
          <thead>
            <tr>
              <th style={{ width: "28%" }}>{t("메시지", "Message")}</th>
              <th style={{ width: "18%" }}>jUSD</th>
              <th>{t("상태", "State")}</th>
              <th style={{ width: "24%" }}>{t("B에서 받은 것", "Paid on B")}</th>
            </tr>
          </thead>
          <tbody>{demo.messages.map((m) => <Row key={m.id} m={m} />)}</tbody>
        </table>
      )}
    </div>
  );
}

function Row({ m }: { m: BridgeMessage }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const says = {
    waiting: t("보냄 → 기다리는 중", "Sent → waiting"),
    swapped: t("전달됨 → WETH로 바꿈", "Delivered → swapped"),
    refunded: t("전달됨 → jUSD로 돌려줌", "Delivered → refunded in jUSD"),
    failed: t("실패", "Failed"),
  }[m.state];
  const got = [Number(m.gotWeth) > 0 && `${weth(m.gotWeth)} WETH`, Number(m.gotJusd) > 0 && `${jusdOf(m.gotJusd)} jUSD`].filter(Boolean).join(" + ");
  return (
    <tr>
      <td>
        {m.at === null ? "—" : new Date(m.at * 1000).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US")}
        <span className="jv-sub" title={m.id}>{m.id.slice(0, 10)}…</span>
      </td>
      <td>{jusdOf(m.jusd)}</td>
      <td style={{ color: m.state === "failed" || m.forged ? "var(--red)" : undefined }}>
        {says}
        {m.why && <span className="jv-sub" style={{ overflowWrap: "anywhere" }}>{m.why}</span>}
        {m.forged && <span className="jv-sub">{t("A에서 보낸 적이 없다", "Never sent on A")}</span>}
      </td>
      <td>{got || "—"}</td>
    </tr>
  );
}

function Balances({ b }: { b: Demo["balances"] }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const forged = Number(b.forged) > 0;
  const rows: [string, string, boolean?][] = [
    [t("A 체인의 사용자", "The user on chain A"), `${jusdOf(b.aJusd)} jUSD`],
    [t("라우터 A에 잠긴 것", "Locked in router A"), `${jusdOf(b.locked)} jUSD`],
    [t("B 체인의 사용자", "The user on chain B"), `${weth(b.weth)} WETH, ${jusdOf(b.bJusd)} jUSD`],
    [t("라우터 B가 발행한 것", "Minted by router B"), `${jusdOf(b.minted)} jUSD`],
    ...(forged ? [[t("그중 A에 잠긴 것이 없는 양", "Of that, with nothing locked on A"), `${jusdOf(b.forged)} jUSD`, true] as [string, string, boolean]] : []),
  ];
  return (
    <div className="panel">
      <h2>{t("잔고", "Balances")}</h2>
      <table style={{ fontSize: 14 }}>
        <tbody>{rows.map(([who, what, bad]) => <tr key={who} style={{ color: bad ? "var(--red)" : undefined }}><td>{who}</td><td>{what}</td></tr>)}</tbody>
      </table>
      <p className="sub" style={{ margin: "12px 0 0", fontSize: 13 }}>
        {t("사용자는 시험용 계정이고 jUSD와 WETH는 돈이 아닙니다. A의 jUSD가 모자라면 보낼 때 저절로 채웁니다.", "The user is a test account, and this jUSD and WETH are worth nothing. When the jUSD on A runs short, it is topped up as you send.")}
      </p>
    </div>
  );
}

/// 버튼 하나가 하는 일: 누르는 동안 막고, 실패하면 이유를 보이고, 끝나면 상태를 다시 읽는다.
function useAct(reload: () => void) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setErr(await work().then(() => null, (e) => (e instanceof Error ? e.message : String(e))));
    setBusy(false);
    reload();
  };
  return { busy, err, go };
}

const weth = (x: string) => Number(x).toFixed(6);
const jusdOf = (x: string) => Number(x).toLocaleString("en-US", { maximumFractionDigits: 2 });
