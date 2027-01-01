"use client";

// 스토어 계산대 — 가격·재고, Buy, 내 아이템. 사는 일은 전부 손님의 지갑이 한다(approve → buy). 서버는 읽기만 한다.
// 지갑을 찾고 연결하고, 다른 네트워크면 멈추는 일은 lib/store-wallet.ts 가 한다.
import { useCallback, useEffect, useRef, useState } from "react";
import { formatUnits, type Address, type Hash } from "viem";
import { useLang } from "../LangContext";
import { pick } from "@/lib/i18n";
import { CARROT, JUSD_ABI, JUSD_DECIMALS, STORE_ABI, type StoreView } from "@/lib/store-items";
import { explain, offDetail, openWallet, settled, useWallet, type Wallet } from "@/lib/store-wallet";
import GoldenCarrot from "./GoldenCarrot";
import s from "./store.module.css";

type Live = Extract<StoreView, { ok: true }>;
type Status = { kind: "busy" | "done" | "error"; text: string; hash?: Hash };

const REFRESH_MS = 10_000;
const TEST_JUSD = 100n * 10n ** BigInt(JUSD_DECIMALS);
const money = (v: string | bigint) => Number(formatUnits(BigInt(v), JUSD_DECIMALS)).toLocaleString("en-US", { maximumFractionDigits: 2 });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function StoreCounter({ first }: { first: StoreView }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const [view, setView] = useState<StoreView>(first);
  const { wallets, wallet, account, connect } = useWallet();
  const [status, setStatus] = useState<Status | null>(null);
  const busy = status?.kind === "busy";

  // 늦게 온 응답이 새 계정의 숫자를 덮지 않도록, 지금 계정에 대한 답만 받는다.
  const current = useRef<Address | null>(null);
  current.current = account;
  const refresh = useCallback(async () => {
    const who = current.current;
    try {
      const r = await fetch(`/api/store${who ? `?buyer=${who}` : ""}`);
      if (r.ok && who === current.current) setView((await r.json()) as StoreView);
    } catch {
      /* rabbit 이 잠깐 답하지 않으면 마지막으로 읽은 화면을 둔다 */
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => { if (!document.hidden) void refresh(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh, account]);

  useEffect(() => setStatus(null), [account]);

  async function pickWallet(w: Wallet) {
    setStatus(null);
    try {
      await connect(w, lang);
    } catch (e) {
      setStatus({ kind: "error", text: explain(e, lang) });
    }
  }

  async function run(work: (v: Live, w: Wallet, from: Address) => Promise<Status>) {
    if (!view.ok || !wallet || !account || busy) return;
    setStatus({ kind: "busy", text: t("지갑을 확인하는 중입니다.", "Checking your wallet.") });
    try {
      setStatus(await work(view, wallet, account));
    } catch (e) {
      setStatus({ kind: "error", text: explain(e, lang) });
    }
    void refresh();
  }

  const buy = () => run(async (v, w, from) => {
    const { read, write } = await openWallet(w, from, v, lang);
    const price = BigInt(v.price); // 화면에서 본 가격. 이보다 오르면 스토어가 거절한다
    const jusd = { address: v.token, abi: JUSD_ABI } as const;
    const allowed = await read.readContract({ ...jusd, functionName: "allowance", args: [from, v.store] });
    if (allowed < price) {
      setStatus({ kind: "busy", text: t(`1/2 · NFT 시장이 ${money(price)} jUSD를 가져가도록 지갑에서 허용해 주세요.`, `1 of 2 · Let the NFT Market take ${money(price)} jUSD, in your wallet.`) });
      await settled(read, await write.writeContract({ ...jusd, functionName: "approve", args: [v.store, price] }), lang);
    }
    const step = allowed < price ? ["2/2 · ", "2 of 2 · "] : ["", ""];
    setStatus({ kind: "busy", text: t(`${step[0]}지갑에서 구매를 확인해 주세요.`, `${step[1]}Confirm the purchase in your wallet.`) });
    // 먼저 돌려 본다. 그래야 거절 이유가 지갑의 가스 추정 에러에 묻히지 않는다.
    const { request } = await read.simulateContract({ address: v.store, abi: STORE_ABI, functionName: "buy", args: [BigInt(CARROT.id), 1n, price], account: from });
    const hash = await write.writeContract(request);
    setStatus({ kind: "busy", text: t("구매를 보냈습니다. 블록에 들어가기를 기다립니다.", "Purchase sent. Waiting for the block."), hash });
    await settled(read, hash, lang);
    return { kind: "done", text: t("샀습니다. 황금 당근이 내 계정에 들어왔습니다.", "Bought. The Golden Carrot is in your account."), hash };
  });

  const getTestJusd = () => run(async (v, w, from) => {
    const { read, write } = await openWallet(w, from, v, lang);
    setStatus({ kind: "busy", text: t("지갑에서 확인해 주세요.", "Confirm it in your wallet.") });
    const hash = await write.writeContract({ address: v.token, abi: JUSD_ABI, functionName: "mint", args: [from, TEST_JUSD] });
    await settled(read, hash, lang);
    return { kind: "done", text: t(`시험용 ${money(TEST_JUSD)} jUSD를 받았습니다.`, `You got ${money(TEST_JUSD)} test jUSD.`), hash };
  });

  const name = t(CARROT.ko, CARROT.en);
  const me = view.ok && view.buyer && view.buyer.address === account ? view.buyer : null;
  const soldOut = view.ok && view.stock === "0";
  // 이미 허용해 둔 돈. 손으로 사면 이 허용량을 같이 쓰므로, 쇼핑 에이전트의 예산이 줄거나 없어진다.
  const allowed = me ? BigInt(me.allowance) : 0n;
  const left = view.ok && allowed > BigInt(view.price) ? allowed - BigInt(view.price) : 0n;
  const poor = view.ok && me ? BigInt(me.jusd) < BigInt(view.price) : false;

  return (
    <>
      <section className="panel">
        <div className={s.item}>
          <GoldenCarrot className={s.picture} label={name} />
          <div>
            <h2>{name}</h2>
            <p className={s.about}>{t(CARROT.aboutKo, CARROT.aboutEn)}</p>
            <p className={s.price}>
              <b>{view.ok ? money(view.price) : CARROT.regularPrice} jUSD</b>
              {view.ok && (
                <span>
                  {!view.active ? t("지금은 팔지 않음", "Not on sale right now")
                    : soldOut ? t("품절", "Sold out")
                    : t(`${Number(view.stock).toLocaleString("en-US")}개 남음`, `${Number(view.stock).toLocaleString("en-US")} left`)}
                </span>
              )}
            </p>

            {!view.ok ? (
              <p className={s.off}>
                {t("구매는 jay의 로컬 체인에서만 됩니다. 여기서는 구경만 할 수 있습니다.", "Buying works only on jay's local chain. Here you can only look.")}
                {offDetail(view.reason, lang) && <small>{offDetail(view.reason, lang)}</small>}
              </p>
            ) : !account ? (
              <>
                <div className={s.actions}>
                  {wallets.map((w) => (
                    <button key={w.id} onClick={() => pickWallet(w)}>{w.name ? t(`${w.name} 연결`, `Connect ${w.name}`) : t("지갑 연결", "Connect wallet")}</button>
                  ))}
                </div>
                <p className={s.note}>
                  {wallets.length
                    ? t("지갑을 연결하면 살 수 있습니다.", "Connect a wallet to buy.")
                    : t("이 브라우저에는 지갑이 없습니다. 사려면 지갑 확장 프로그램이 필요합니다.", "This browser has no wallet. You need a wallet extension to buy.")}
                </p>
              </>
            ) : (
              <>
                <div className={s.actions}>
                  <button onClick={buy} disabled={busy || !me || !view.active || soldOut || poor || !me.hasGas}>
                    {soldOut ? t("품절", "Sold out") : t(`${money(view.price)} jUSD에 사기`, `Buy for ${money(view.price)} jUSD`)}
                  </button>
                  {poor && me?.hasGas && <button className="ghost" onClick={getTestJusd} disabled={busy}>{t(`시험용 ${money(TEST_JUSD)} jUSD 받기`, `Get ${money(TEST_JUSD)} test jUSD`)}</button>}
                </div>
                <p className={s.note}>
                  {me && !me.hasGas ? t("이 계정에는 로컬 체인에서 가스로 낼 ETH가 없습니다.", "This account has no ETH on the local chain to pay for gas.")
                    : poor ? t("jUSD가 모자랍니다. 이 체인의 jUSD는 시험용이라 누구나 받을 수 있습니다.", "You don't have enough jUSD. On this chain it's a test token, so anyone can get some.")
                    : allowed >= BigInt(view.price) ? t("이미 허용해 둔 금액으로 사므로 트랜잭션은 한 번입니다.", "There is one transaction, because the amount you already allowed covers it.")
                    : t("트랜잭션은 두 번입니다. 먼저 딱 이 가격만큼만 NFT 시장에 허용하고, 그다음에 삽니다.", "There are two transactions. The first lets the NFT Market take exactly this price, and the second buys.")}
                  {view.symbol !== "jUSD" && ` ${t(`이 체인의 jUSD는 예전 버전이라 지갑에는 ${view.symbol}로 보입니다.`, `Your wallet shows this jUSD as ${view.symbol}, because it's an older version.`)}`}
                </p>
                {allowed > 0n && !soldOut && (
                  <p className={s.shared}>
                    {t(
                      `이 계정은 NFT 시장에 ${money(allowed)} jUSD를 이미 허용해 두었습니다. 쇼핑 에이전트에게 준 예산이라면, 여기서 손으로 사는 것도 그 예산을 씁니다. 사고 나면 에이전트에게 ${money(left)} jUSD가 남습니다.`,
                      `This account already lets the NFT Market take ${money(allowed)} jUSD. If that's your shopping agent's budget, buying here uses it too and leaves the agent ${money(left)} jUSD.`,
                    )}
                  </p>
                )}
              </>
            )}
            {status && (
              <p className={s.status} data-kind={status.kind} role="status">
                {status.text}{status.hash && <> <code title={status.hash}>{short(status.hash)}</code></>}
              </p>
            )}
          </div>
        </div>
      </section>

      {view.ok && (
        <section className="panel">
          <h2>{t("내 아이템", "My items")}</h2>
          {!account ? (
            <p className={s.note} style={{ marginTop: 0 }}>{t("지갑을 연결하면 내 아이템이 보입니다.", "Connect a wallet to see your items.")}</p>
          ) : !me ? (
            <p className={s.note} style={{ marginTop: 0 }}>{t("읽는 중입니다.", "Reading your account.")}</p>
          ) : (
            <>
              {me.carrots === "0" ? (
                <p className={s.note} style={{ marginTop: 0 }}>{t("아직 없습니다.", "Nothing yet.")}</p>
              ) : (
                <div className={s.mine}>
                  <GoldenCarrot className={s.thumb} />
                  <div><strong>{name}</strong><span>{t(`${me.carrots}개`, `× ${me.carrots}`)}</span></div>
                </div>
              )}
              <p className={s.wallet}>{t(`${short(account)} · 남은 돈 ${money(me.jusd)} jUSD`, `${short(account)} · ${money(me.jusd)} jUSD left`)}</p>
            </>
          )}
        </section>
      )}
    </>
  );
}
