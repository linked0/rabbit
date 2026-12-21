"use client";

// 내 지갑이 호가창에 걸어 둔 주문들. 취소도 주인이 서명한다 (2026-12-20). 시험 계좌는 시장가만 쓰므로 이 목록이 없다.
import * as React from "react";
import Link from "next/link";
import { cancelOrderSigned, getOpenOrdersByAddress, type OpenOrder } from "@verex/wallet/api";
import { accountKey, actionErrorText, adapterFor, canSignFor, capabilitiesFor, kindContext } from "@verex/wallet/wallet-kinds";
import { useVerex } from "./Provider";
import { Sk } from "./bits";
import s from "./verex.module.css";

type Props = { slug?: string; reloadKey?: number; onChanged?: () => void };

/// 거래 계정과 마켓마다 하나의 목록. 바꾼 뒤에 끝난 일은 사라진 목록에 떨어진다.
export default function OpenOrders(props: Props) {
  const { address } = useVerex();
  return <List key={`${address ?? ""}|${props.slug ?? ""}`} {...props} />;
}

function List({ slug, reloadKey = 0, onChanged }: Props) {
  const { address, provider, owner, tradingAccount, t } = useVerex();
  const [orders, setOrders] = React.useState<OpenOrder[] | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<{ ok: boolean; text: string } | null>(null);
  const acctKey = accountKey(tradingAccount);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const account = React.useMemo(() => tradingAccount, [acctKey]);
  const canSign = canSignFor(owner, provider) && account !== null;

  const seq = React.useRef(0);
  const load = React.useCallback(async () => {
    if (!address) return;
    const id = ++seq.current;
    const rows = await getOpenOrdersByAddress(address, slug);
    if (id === seq.current) setOrders(rows);
  }, [address, slug]);
  React.useEffect(() => void load(), [load, reloadKey]);

  const cancel = async (o: OpenOrder) => {
    if (!canSign || !owner || !account) return;
    setBusyId(o.id);
    setNote(null);
    try {
      const ctx = await kindContext({ owner, provider, tradingAccount: account });
      // 그 주문이 서명된 거래소의 이름으로, 주인이 서명한다.
      const { address: signedBy, signature, deadline } = await adapterFor(account, capabilitiesFor(owner)).signCancel(ctx, o);
      const r = await cancelOrderSigned(o.id, { address: signedBy, signature, deadline });
      setNote({ ok: true, text: r.sizeFilled > 0 ? t("orders.cancelledPartly", { filled: r.sizeFilled.toFixed(2), cancelled: r.cancelledSize.toFixed(2) }) : t("orders.cancelled") });
      onChanged?.();
    } catch (e) {
      const refused = e as { orderStatus?: string; settlementPending?: boolean } | null;
      if (refused?.orderStatus === "FILLED") {
        // 취소보다 체결이 빨랐다. 오류가 아니라 포지션이 바뀐 것이다.
        setNote({ ok: true, text: t(refused.settlementPending ? "orders.filledSettling" : "orders.alreadyFilled") });
        onChanged?.();
      } else {
        setNote({ ok: false, text: actionErrorText(e, t) });
      }
    } finally {
      setBusyId(null);
      await load();
    }
  };

  return (
    <div data-verex-orders>
      {slug ? <div className={s.field} style={{ marginBottom: 8 }}>{t("orders.title")}</div> : <h2>{t("orders.title")}</h2>}
      {orders === null ? <Sk block /> : orders.length === 0 ? <p className={s.fine} style={{ margin: 0 }}>{t("market.noOrders")}</p> : (
        <ul className={s.rows}>
          {orders.map((o) => (
            <li key={o.id}>
              <div className={s.grow}>
                {!slug && <Link href={`/live/verex/market/${o.market.slug}`} style={{ display: "block" }}>{o.market.title}</Link>}
                <strong className={o.side === "BUY" ? s.yesText : s.noText}>{t(o.side === "BUY" ? "market.buy" : "market.sell")}</strong>{" "}
                {t("orders.row", { outcome: o.outcome.label, size: Number(o.size).toFixed(2), price: Math.round(Number(o.price) * 100) })}
                {Number(o.sizeFilled) > 0 && <span className={s.muted}> · {t("orders.filled", { n: Number(o.sizeFilled).toFixed(2) })}</span>}
                {o.parked && <span className={s.fine} style={{ display: "block", margin: "2px 0 0" }}>{t("orders.parked")}</span>}
              </div>
              <button type="button" className={`ghost ${s.small}`} disabled={busyId !== null || !canSign} onClick={() => void cancel(o)}>
                {t(busyId === o.id ? "orders.cancelling" : "orders.cancel")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p role="status" className={note.ok ? s.muted : s.noText} style={{ fontSize: 12.5, margin: "8px 0 0", overflowWrap: "anywhere" }}>{note.text}</p>}
    </div>
  );
}
