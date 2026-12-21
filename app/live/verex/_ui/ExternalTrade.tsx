"use client";

// 스스로 서명하는 지갑(MetaMask, Jayverse Wallet, Verex 지갑)의 거래판 (2026-12-20, Verex 웹사이트의 ExternalTradePanel 을 옮긴 것).
// 주문은 모두 지정가이고 주인이 하나씩 서명한다. 주문에는 가스가 들지 않고, 처음 한 번의 승인에만 든다.
// 서명할 내용을 만드는 일과 서명은 @verex/wallet 이 한다. 여기는 화면이다.
import * as React from "react";
import { useRouter } from "next/navigation";
import { formatUnits, type PublicClient } from "viem";
import { getBookSnapshot, getConfig, postSignedOrder, type Market, type PlaceOrderResult } from "@verex/wallet/api";
import { approvalShortfall, approveAmountE6 } from "@verex/wallet/approval";
import { MAX_ORDER_SHARES, limitOrderJusdE6 } from "@verex/wallet/order-size";
import { verexReadClient } from "@verex/wallet/trading-account";
import {
  APPROVE_JUSD_E6, accountKey, actionErrorText, adapterFor, canSignFor, capabilitiesFor, kindConfig, kindContext, probeAtomic, setupButtonKey,
  type AtomicStatus, type SetupProgress, type SetupState,
} from "@verex/wallet/wallet-kinds";
import { buildLimitOrderFor, orderToWire, walletPublicClient } from "@verex/wallet/wallet-signing";
import { ensureChain, readChainId, shortAddress } from "@verex/wallet/wallets";
import { useVerex } from "./Provider";
import { Note, Settlement } from "./bits";
import { sideOf } from "./format";
import OpenOrders from "./OpenOrders";
import { Outcomes, TradeHead, useBlocked, type Label, type Side } from "./TradePanel";
import { DevnetEth } from "./WalletPanel";
import s from "./verex.module.css";

const clampCents = (price: number) => Math.min(99, Math.max(1, Math.round(price * 100)));

/// 지금 바로 체결되는 지정가(센트). 원하는 수량이 다 채워지는 호가까지 내려가고, 모자라면 가장 깊은 호가를 쓴다.
async function priceToFill(slug: string, outcome: Label, side: Side, shares: number): Promise<number | null> {
  const book = await getBookSnapshot(slug, outcome);
  const levels = (side === "BUY" ? book?.asks : book?.bids) ?? [];
  let left = shares;
  let price: number | null = null;
  for (const l of levels) {
    price = l.price;
    left -= l.size;
    if (left <= 0) break;
  }
  if (price === null) return null;
  const c = side === "BUY" ? Math.ceil(price * 100 - 1e-9) : Math.floor(price * 100 + 1e-9);
  return Math.min(99, Math.max(1, c));
}

export default function ExternalTrade({ market }: { market: Market }) {
  const router = useRouter();
  const { address, provider, summary, refresh, owner, tradingAccount, t, p, intl } = useVerex();
  const acctKey = accountKey(tradingAccount);
  // 다시 그릴 때마다 같은 계정의 새 객체가 온다. acctKey 가 같으면 같은 것이다.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const account = React.useMemo(() => tradingAccount, [acctKey]);
  const canSign = canSignFor(owner, provider) && account !== null;

  const [side, setSide] = React.useState<Side>("BUY");
  const [outcome, setOutcome] = React.useState<Label>("Yes");
  const priceOf = (l: Label) => String(clampCents(Number(sideOf(market, l)?.price ?? 0.5)));
  const [amount, setAmount] = React.useState("10");
  const [priceCents, setPriceCents] = React.useState(() => priceOf("Yes"));
  const [busy, setBusy] = React.useState<"price" | "sign" | "post" | null>(null);
  const [result, setResult] = React.useState<(PlaceOrderResult & { cents: number }) | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [ordersKey, setOrdersKey] = React.useState(0);
  const [approval, setApproval] = React.useState<ApprovalKind>("checking");
  // 주문과 정산 뒤에 올라간다. 거래소가 방금 쓴 만큼 한도를 다시 읽는다.
  const [approvalKey, setApprovalKey] = React.useState(0);
  const blocked = useBlocked(market);

  const amt = Number(amount) || 0;
  const priceInt = Number(priceCents);
  const priceOk = Number.isInteger(priceInt) && priceInt >= 1 && priceInt <= 99;
  const price = priceInt / 100;
  // 서명한 주문이 약속하는 금액. API 가 검사하는 것과 같은 식이고, 낼 수 없는 주문이면 null 이다.
  const orderJusdE6 = React.useMemo(() => (priceOk ? limitOrderJusdE6(side, amt, price) : null), [amt, priceOk, price, side]);
  const requiredJusdE6 = side === "BUY" && orderJusdE6 !== null ? orderJusdE6 : BigInt(0);
  const held = summary?.positions.find((q) => q.slug === market.slug && q.outcome === outcome)?.tokens ?? 0;

  const fillNow = async () => {
    setBusy("price");
    setError(null);
    const c = await priceToFill(market.slug, outcome, side, amt);
    setBusy(null);
    if (c === null) setError(p("지금은 바로 체결할 상대 호가가 없습니다.", "There is no order on the other side to fill against right now."));
    else setPriceCents(String(c));
  };

  const submit = async () => {
    const selected = sideOf(market, outcome);
    if (!canSign || !owner || !account || !selected || approvalBlocks(approval)) return;
    setBusy("sign");
    setError(null);
    setResult(null);
    try {
      const ctx = await kindContext({ owner, provider, tradingAccount: account });
      const unsigned = await buildLimitOrderFor(ctx.signer, { tokenId: selected.tokenId, side, amount: amt, price });
      const { order, owner: orderOwner } = await adapterFor(account, capabilitiesFor(owner)).signOrder(ctx, unsigned);
      setBusy("post");
      const r = await postSignedOrder({
        slug: market.slug, outcome, side, amount: amt, price,
        signedOrder: orderToWire(order),
        ...(orderOwner ? { owner: orderOwner } : {}),
      });
      setResult({ ...r, cents: priceInt });
      setOrdersKey((k) => k + 1);
      await refresh();
      router.refresh();
    } catch (e) {
      setError(actionErrorText(e, t));
    } finally {
      setBusy(null);
      setApprovalKey((k) => k + 1);
    }
  };

  return (
    <section className="panel" data-verex-trade="external">
      <TradeHead side={side} onSide={setSide} />
      <ApproveTrading side={side} requiredJusdE6={requiredJusdE6} reloadKey={approvalKey} onStatus={setApproval} />
      <Outcomes market={market} value={outcome} onPick={(l) => { setOutcome(l); setPriceCents(priceOf(l)); }} />
      <div className={s.pair}>
        <label className={s.field}>
          {t("market.shares", { outcome })}
          <input type="number" min="0" step="1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className={s.field}>
          {t("market.limitPrice")}
          <input type="number" min="1" max="99" step="1" inputMode="numeric" value={priceCents} onChange={(e) => setPriceCents(e.target.value)} />
        </label>
      </div>
      {amt > MAX_ORDER_SHARES && <p className={s.noText} style={{ fontSize: 12, margin: "6px 0 0" }}>{t("market.maxShares", { max: MAX_ORDER_SHARES.toLocaleString(intl) })}</p>}
      <div className={s.quick}>
        {[10, 50, 100].map((v) => <button key={v} type="button" onClick={() => setAmount(String(v))}>{v}</button>)}
        {side === "SELL" && held > 0 && <button type="button" onClick={() => setAmount(String(Math.floor(held)))}>{t("market.max")}</button>}
        <button type="button" disabled={busy !== null || amt <= 0} onClick={() => void fillNow()}>{p("바로 체결되는 가격", "Price that fills now")}</button>
      </div>
      <hr className={s.sep} />
      {side === "SELL" && <div className={s.kv}><span>{t("market.youHold")}</span><span>{held.toFixed(2)}</span></div>}
      <div className={`${s.kv} ${s.strong}`}>
        <span>{t(side === "BUY" ? "market.limitCost" : "market.limitProceeds")}</span>
        <span>{orderJusdE6 === null ? "—" : `$${Number(formatUnits(orderJusdE6, 6)).toFixed(2)}`}</span>
      </div>
      {side === "BUY" && <div className={s.kv}><span>{t("market.payoutIfWins", { outcome })}</span><span className={s.yesText}>${amt > 0 ? amt.toFixed(2) : "0.00"}</span></div>}
      <button
        type="button"
        className={s.submit}
        disabled={busy !== null || !canSign || orderJusdE6 === null || blocked !== null || approvalBlocks(approval)}
        onClick={() => void submit()}
      >
        {!canSign ? t("wallet.notReady")
          : busy === "sign" ? t("market.signing")
          : busy === "post" ? t("market.matching")
          : t(side === "BUY" ? "market.signBuy" : "market.signSell", { outcome })}
      </button>
      {blocked && <Note tone="warn">{blocked}</Note>}
      {result && (
        <Note tone="ok">
          {result.totalTokens > 0 && (
            <p><strong>
              {t("market.filledLine", { side: t(result.side === "BUY" ? "market.buy" : "market.sell"), tokens: result.totalTokens.toFixed(2), outcome: result.outcome, jusd: result.totalJusd.toFixed(2) })}
              {result.avgPrice != null && t("market.avgPrice", { price: Math.round(result.avgPrice * 100) })}
            </strong></p>
          )}
          {result.restingSize > 0 && <p>{t("market.restingLine", { tokens: result.restingSize.toFixed(2), outcome: result.outcome, price: result.cents })}</p>}
          {result.jobId && <p><Settlement jobId={result.jobId} onSettled={() => { void refresh(); setApprovalKey((k) => k + 1); }} /></p>}
        </Note>
      )}
      {error && <Note tone="err">{error}</Note>}
      <hr className={s.sep} />
      <OpenOrders slug={market.slug} reloadKey={ordersKey} onChanged={() => void refresh()} />
      <p className={s.fine}>
        {t("market.externalNote", { address: address ? shortAddress(address) : "—" })}
        {owner && address && owner.address.toLowerCase() !== address.toLowerCase() && ` · ${t("wallet.owner")} ${shortAddress(owner.address)}`}
        {summary && ` · $${summary.jusd.toLocaleString(intl, { maximumFractionDigits: 0 })} jUSD`}
      </p>
    </section>
  );
}

// ── 거래 승인 ──

type ApprovalKind = "checking" | "ok" | "needed" | "wrongChain" | "wrongRpc" | "error";
/// 승인이 필요한 동안과, 확인 자체가 실패한 동안에는 서명을 받지 않는다. 읽지 못한 계정은 준비됐다고 말할 수 없다.
const approvalBlocks = (kind: ApprovalKind) => kind === "needed" || kind === "error";

type ApprovalState =
  | { kind: "checking" }
  | ({ kind: "read"; atomic?: AtomicStatus } & SetupState)
  | { kind: "wrongChain"; active: number; expected: number }
  | { kind: "wrongRpc"; address: string }
  | { kind: "error"; text: string };

/// 거래 계정마다 한 번의 승인. 사려면 jUSD 한도가, 팔려면 결과 토큰을 옮길 허락이 있어야 하고, 둘 다 계정만 줄 수 있다.
/// 브라우저 지갑은 그 지갑을 통해 읽는다: 읽은 체인이 곧 보낼 체인이다. Verex 지갑은 Verex 의 RPC 로 읽고 체인을 확인한다.
function ApproveTrading({ side, requiredJusdE6, reloadKey, onStatus }: {
  side: Side; requiredJusdE6: bigint; reloadKey: number; onStatus: (kind: ApprovalKind) => void;
}) {
  const { provider, owner, tradingAccount, walletChainId, refreshAccount, t } = useVerex();
  const [state, setState] = React.useState<ApprovalState>({ kind: "checking" });
  const [busy, setBusy] = React.useState<SetupProgress | null>(null);
  const [waiting, setWaiting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const acctKey = accountKey(tradingAccount);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const account = React.useMemo(() => tradingAccount, [acctKey]);
  const canSign = canSignFor(owner, provider) && account !== null;
  // 확인이 겹칠 수 있다. 마지막에 시작한 것만 화면에 쓴다.
  const seq = React.useRef(0);

  const read = state.kind === "read" ? state : null;
  const short = read ? approvalShortfall(read, side, requiredJusdE6) : null;
  const undeployed = !!read && !read.deployed;
  const kind: ApprovalKind = state.kind !== "read" ? state.kind : undeployed || short?.blocking ? "needed" : "ok";
  // 서명을 막는 것은 지금 거래하는 쪽의 승인뿐이다. 다른 쪽이 빠져 있으면 막지 않고 안내만 남긴다.
  const missing = undeployed || (!!short && (short.jusd || short.ctf));
  const caps = owner ? capabilitiesFor(owner, read?.atomic) : null;
  const adapter = account && caps ? adapterFor(account, caps) : null;
  const batches = caps?.atomic === "ready" || caps?.atomic === "supported";

  React.useEffect(() => onStatus(kind), [kind, onStatus]);

  const check = React.useCallback(async () => {
    if (!owner || !account || (owner.kind === "provider" && !provider)) return;
    const mine = ++seq.current;
    const put = (next: ApprovalState) => {
      if (mine === seq.current) setState(next);
    };
    try {
      const config = kindConfig(await getConfig());
      if (!config) return put({ kind: "error", text: t("wallet.noChain") });
      let pc: PublicClient;
      let atomic: AtomicStatus | undefined;
      if (owner.kind === "provider" && provider) {
        const active = await readChainId(provider);
        if (active !== config.chainId) return put({ kind: "wrongChain", active, expected: config.chainId });
        const wpc = walletPublicClient(provider, config.chainId);
        pc = wpc;
        // 체인 번호는 같은데 RPC 가 다른 지갑이 있다 (MetaMask 의 Sepolia 는 로컬 포크가 아니다). 승인이 엉뚱한 체인에 가지 않게 여기서 멈춘다.
        // 로컬을 리셋할 때마다 새로 배포되는 jUSD 까지 봐야 구별된다.
        const contracts = [config.exchange, config.ctf, config.jusd];
        const codes = await Promise.all(contracts.map((a) => wpc.getCode({ address: a })));
        const absent = contracts.find((_, i) => !codes[i] || codes[i] === "0x");
        if (absent) return put({ kind: "wrongRpc", address: absent });
        if (account.kind === "eoa" || account.kind === "7702") {
          atomic = await probeAtomic(provider, owner.address, config.chainId).catch(() => undefined);
        }
      } else {
        if (!config.rpcUrl || !/^https?:\/\//.test(config.rpcUrl)) return put({ kind: "error", text: t("wallet.noRpc") });
        pc = verexReadClient({ chainId: config.chainId, rpcUrl: config.rpcUrl });
        const active = await pc.getChainId();
        if (active !== config.chainId) return put({ kind: "error", text: t("wallet.rpcWrongChain", { active, expected: config.chainId }) });
      }
      const setup = await adapterFor(account, capabilitiesFor(owner, atomic)).needsSetup({ config, tradingAccount: account, publicClient: pc });
      put({ kind: "read", ...setup, atomic });
    } catch (e) {
      put({ kind: "error", text: actionErrorText(e, t) });
    }
  }, [owner, provider, account, t]);

  React.useEffect(() => {
    seq.current++;
    setState({ kind: "checking" });
    void check();
  }, [check, walletChainId]);
  // 주문이나 정산 뒤에는 보이던 것을 그대로 두고 다시 읽는다.
  React.useEffect(() => {
    if (reloadKey > 0) void check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const approve = async () => {
    if (!canSign || !owner || !account || !adapter || !short || !missing) return;
    setError(null);
    // 지금 거래하는 쪽의 승인을 먼저. 나머지가 거절돼도 이 주문은 막히지 않는다.
    const order: ("jusd" | "ctf")[] = side === "SELL" ? ["ctf", "jusd"] : ["jusd", "ctf"];
    try {
      const ctx = await kindContext({ owner, provider, tradingAccount: account });
      await adapter.setup(ctx, setBusy, { steps: order.filter((k) => short[k]), jusdAmountE6: approveAmountE6(requiredJusdE6, APPROVE_JUSD_E6) });
      if (account.kind !== "eoa" || adapter.kind !== "eoa") await refreshAccount();
    } catch (e) {
      setError(actionErrorText(e, t));
    } finally {
      setBusy(null);
      await check();
    }
  };
  const again = async (first?: () => Promise<unknown>) => {
    setWaiting(true);
    setError(null);
    try {
      await first?.();
    } catch (e) {
      setError(actionErrorText(e, t));
    } finally {
      await check();
      setWaiting(false);
    }
  };

  if (!canSign || kind === "checking" || (kind === "ok" && !missing)) return null;
  return (
    <div className={s.setup} data-verex-approve={kind}>
      {read && missing && short && adapter && caps && (
        <>
          <strong>{t("approve.title")}</strong>
          {!undeployed && !short.blocking && <p>{t(side === "BUY" ? "approve.optionalBuy" : "approve.optionalSell")}</p>}
          {!undeployed && short.allowanceLow && (
            <p>{t("approve.allowanceLow", { have: Number(formatUnits(read.allowance, 6)).toFixed(2), need: Number(formatUnits(requiredJusdE6, 6)).toFixed(2) })}</p>
          )}
          {!adapter.gasless && (!short.allowanceLow || short.ctf) && <p className={s.muted}>{t("approve.note", { count: batches ? 1 : Number(short.jusd) + Number(short.ctf) })}</p>}
          {!adapter.gasless && read.noGas && <p className={s.noText}>{t("approve.noGas")}</p>}
          {!adapter.gasless && <DevnetEth needed={read.noGas} onFunded={() => void check()} />}
          <button type="button" className={s.small} disabled={busy !== null} onClick={() => void approve()}>
            {busy ? (busy.phase === "step" ? t("approve.busy", { step: busy.step, total: busy.total }) : t("setup.pending")) : t(setupButtonKey(adapter, caps, read))}
          </button>
        </>
      )}
      {state.kind === "wrongChain" && (
        <>
          <p>{t("wallet.wrongChain", { active: state.active, expected: state.expected })}</p>
          <button
            type="button"
            className={`ghost ${s.small}`}
            disabled={waiting}
            onClick={() => void again(async () => {
              if (provider) await ensureChain(provider, owner?.kind === "provider" ? owner.rdns : "", { ...(await getConfig()), chainId: state.expected });
            })}
          >
            {t("approve.switch")}
          </button>
        </>
      )}
      {state.kind === "wrongRpc" && <p>{t("approve.wrongRpc", { address: shortAddress(state.address) })}</p>}
      {state.kind === "error" && (
        <>
          <p className={s.noText}>{state.text}</p>
          <button type="button" className={`ghost ${s.small}`} disabled={waiting} onClick={() => void again()}>{t("approve.retry")}</button>
        </>
      )}
      {error && <p className={s.noText}>{error}</p>}
    </div>
  );
}
