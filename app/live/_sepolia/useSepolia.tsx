"use client";

// 진짜 Sepolia 를 쓰는 화면들의 지갑 줄과 "보내기" (2026-12-20). 한 번에 한 가지만 보내고, 지금 무엇을 기다리는지 말한다.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Hash } from "viem";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { SEPOLIA_FAUCET, SEPOLIA_SCAN, shortAddress } from "@/lib/sepolia";
import { explainWith, openSepolia, type Hands } from "@/lib/sepolia-wallet";
import { explain, useWallet } from "@/lib/store-wallet";
import { walletList } from "@/lib/wallet-list";
import s from "./ui.module.css";

type Note = { kind: "wait" | "ok" | "bad"; text: string; hash?: Hash };
/// 일 하나. step 으로 지금 하는 일을 알리고, 끝나면 보여 줄 문장과 트랜잭션을 돌려준다.
type Job = (h: Hands, step: (text: string) => void) => Promise<{ done: string; hash?: Hash }>;

export function useSepolia(reasons: Record<string, [string, string]> = {}) {
  const { lang } = useLang();
  const { wallets, wallet, account, connect } = useWallet();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  async function send(job: Job): Promise<boolean> {
    if (!wallet || !account || busy) return false;
    setBusy(true);
    const step = (text: string) => setNote({ kind: "wait", text });
    try {
      step(pick(lang, "지갑이 어느 네트워크를 보는지 확인하는 중…", "Checking which network your wallet is on…"));
      const { done, hash } = await job(await openSepolia(wallet, account, lang), step);
      setNote({ kind: "ok", text: done, hash });
      return true;
    } catch (e) {
      setNote({ kind: "bad", text: explainWith(e, lang, reasons) });
      return false;
    } finally {
      setBusy(false);
    }
  }
  const open = useCallback((w: (typeof wallets)[number]) => {
    setNote(null);
    connect(w, lang).catch((e) => setNote({ kind: "bad", text: explain(e, lang) }));
  }, [connect, lang]);

  return { wallets, wallet, account, busy, note, setNote, send, open };
}
export type Sepolia = ReturnType<typeof useSepolia>;

export function WalletRow({ sep, why }: { sep: Sepolia; why: string }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [looked, setLooked] = useState(false);
  useEffect(() => { const id = setTimeout(() => setLooked(true), 1000); return () => clearTimeout(id); }, []);
  if (sep.account) return (
    <p className={s.fine} style={{ margin: 0 }}>
      {t("연결한 지갑", "Connected")}: <a className={s.mono} href={`${SEPOLIA_SCAN}/address/${sep.account}`} target="_blank" rel="noreferrer">{shortAddress(sep.account)} ↗</a>
      {" · "}{t("가스로 쓸 Sepolia ETH가 조금 있어야 합니다.", "You need a little Sepolia ETH for gas.")}{" "}
      <a href={SEPOLIA_FAUCET} target="_blank" rel="noreferrer">{t("무료로 받기 ↗", "Get some free ↗")}</a>
    </p>
  );
  if (sep.wallets.length) return (
    <div className={s.row}>
      {sep.wallets.map((w) => <button key={w.id} type="button" onClick={() => sep.open(w)}>{w.name ? t(`${w.name} 연결`, `Connect ${w.name}`) : t("지갑 연결", "Connect wallet")}</button>)}
      <span className={s.fine} style={{ margin: 0 }}>{why}</span>
    </div>
  );
  return <p className={s.fine} style={{ margin: 0 }} data-no-wallet={looked || undefined}>
    {looked ? t("이 브라우저에 지갑이 없습니다. MetaMask 같은 지갑을 설치하면 직접 해 볼 수 있습니다.", "There is no wallet in this browser. Install one such as MetaMask to try it yourself.") : t("지갑을 찾는 중…", "Looking for a wallet…")}
  </p>;
}

/// 지갑 고르기: 이 브라우저에 있는 지갑은 "연결", 없는 지갑은 "설치" (jay, 2026-12-24). 연결한 뒤에도 남아 있어 다른 지갑으로 바꿀 수 있다.
export function WalletPicker({ sep, why }: { sep: Sepolia; why: string }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <ul className={s.wallets} aria-label={t("지갑 고르기", "Choose a wallet")}>
        {walletList(sep.wallets).map((w) => {
          const name = w.name || t("브라우저 지갑", "Browser wallet"), on = !!sep.account && !!w.here && sep.wallet?.id === w.here.id;
          const face = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {w.icon ? <img src={w.icon} alt="" width={26} height={26} /> : <i style={{ background: w.color }} aria-hidden>{name[0]}</i>}
              <span>{name}</span>
              <small>{on ? t("연결됨", "Connected") : w.here ? t("연결", "Connect") : w.soon ? pick(lang, w.soon.ko, w.soon.en) : t("설치 ↗", "Install ↗")}</small>
            </>
          );
          return (
            <li key={w.key}>
              {w.here ? <button type="button" className={s.wallet} data-here aria-pressed={on} disabled={sep.busy} onClick={() => sep.open(w.here!)}>{face}</button>
                : w.install ? <a className={s.wallet} href={w.install} target="_blank" rel="noreferrer">{face}</a>
                : <div className={s.wallet}>{face}</div>}
            </li>
          );
        })}
      </ul>
      {sep.account ? <WalletRow sep={sep} why={why} /> : <p className={s.fine} style={{ margin: 0 }}>{why}</p>}
    </>
  );
}

export function SendNote({ sep }: { sep: Sepolia }) {
  const { lang } = useLang();
  if (!sep.note) return null;
  const { kind, text, hash } = sep.note;
  return (
    <div className={`${s.note} ${kind === "ok" ? s.ok : kind === "bad" ? s.bad : ""}`} role={kind === "bad" ? "alert" : "status"} data-note={kind}>
      {text}{hash && <> <a href={`${SEPOLIA_SCAN}/tx/${hash}`} target="_blank" rel="noreferrer">{pick(lang, "Etherscan에서 보기 ↗", "See it on Etherscan ↗")}</a></>}
    </div>
  );
}

/// 블록 하나 간격으로 다시 읽는다. 탭이 보이지 않을 때는 쉬고, key(연결한 계정)가 바뀌면 바로 다시 읽는다.
export function useEvery(read: () => Promise<void>, ms: number, key: unknown) {
  const latest = useRef(read);
  latest.current = read;
  const [failed, setFailed] = useState(false);
  const again = useCallback(() => latest.current().then(() => setFailed(false), () => setFailed(true)), []);
  useEffect(() => {
    void again();
    const id = setInterval(() => { if (!document.hidden) void again(); }, ms);
    return () => clearInterval(id);
  }, [again, ms, key]);
  return { failed, again };
}
