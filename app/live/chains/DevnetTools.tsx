"use client";

// 데브넷에서 방문자가 할 수 있는 세 가지 (2026-12-20): 지갑에 추가하기, 시험용 ETH 받기, 블록·트랜잭션·주소 찾아보기.
// ETH 는 브라우저가 데브넷에 직접 청한다. 한도는 주소별·하루 단위라, 이 서버를 거치면 모두가 한 사람으로 세어진다.
import { useState } from "react";
import Link from "next/link";
import { requestDevnetEth } from "@verex/wallet/devnet-faucet";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { DEVNET_FOR_WALLET, DEVNET_PAGES } from "@/lib/devnet-public";
import { explain, useWallet, type Wallet } from "@/lib/store-wallet";
import s from "../_sepolia/ui.module.css";

type Note = { kind: "wait" | "ok" | "bad"; text: string; tx?: string | null };

export default function DevnetTools({ left, payout = "10" }: { left?: string; payout?: string }) {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { wallets } = useWallet();
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  async function add(w: Wallet) {
    setNote({ kind: "wait", text: t("지갑에서 확인해 주세요.", "Confirm it in your wallet.") });
    try {
      await w.provider.request({ method: "wallet_addEthereumChain", params: [DEVNET_FOR_WALLET] });
      setNote({ kind: "ok", text: t("지갑에 데브넷이 있습니다.", "The devnet is in your wallet.") });
      const [a] = (await w.provider.request({ method: "eth_accounts" })) as string[]; // 이미 이 사이트에 연결한 지갑이면 주소 칸을 채운다
      if (a) setAddress((now) => now || a);
    } catch (e) {
      setNote({ kind: "bad", text: explain(e, lang) });
    }
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const to = address.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(to)) return setNote({ kind: "bad", text: t("0x로 시작하는 42자 주소를 넣어 주세요.", "Enter an address: 0x and 40 more characters.") });
    setBusy(true);
    setNote({ kind: "wait", text: t("보내는 중입니다. 블록에 들어갈 때까지 10초쯤 걸립니다.", "Sending. It takes about 10 seconds to get into a block.") });
    const r = await requestDevnetEth(to);
    setBusy(false);
    if (r.ok) return setNote({ kind: "ok", tx: r.txHash, text: t(`시험용 ETH ${r.amountEth ?? payout}개를 보냈습니다.`, `Sent ${r.amountEth ?? payout} test ETH.`) });
    setNote({ kind: "bad", text:
      r.status === 429 ? t("오늘 한도를 다 썼습니다. 한국 시간 오전 9시에 다시 열립니다.", "Today's limit is used up. It opens again at midnight UTC.")
      : r.status === 503 ? t("지금은 나눠 줄 ETH가 없습니다.", "There is no ETH to give out right now.")
      : t(`받지 못했습니다: ${r.error}`, `It didn't work: ${r.error}`) });
  }

  return (
    <div className={s.root} style={{ padding: "6px 0 4px" }}>
      <div className={s.row}>
        {wallets.map((w) => <button key={w.id} type="button" className="ghost" onClick={() => void add(w)}>{w.name ? t(`${w.name}에 데브넷 추가`, `Add the devnet to ${w.name}`) : t("지갑에 데브넷 추가", "Add the devnet to your wallet")}</button>)}
        <Link href={DEVNET_PAGES}>{t("블록 · 트랜잭션 · 주소 찾아보기", "Look up a block, transaction or address")}</Link>
      </div>
      <form className={s.row} style={{ marginTop: 10 }} onSubmit={(e) => void ask(e)}>
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="0x…" aria-label={t("ETH를 받을 주소", "Address to receive the ETH")} spellCheck={false} autoComplete="off" />
        <button type="submit" disabled={busy}>{t(`시험용 ETH ${payout}개 받기`, `Get ${payout} test ETH`)}</button>
      </form>
      {note && (
        <div className={`${s.note} ${note.kind === "ok" ? s.ok : note.kind === "bad" ? s.bad : ""}`} role={note.kind === "bad" ? "alert" : "status"} data-note={note.kind}>
          {note.text}{note.tx && <> <Link href={`${DEVNET_PAGES}/tx/${note.tx}`}>{t("트랜잭션 보기", "See the transaction")}</Link></>}
        </div>
      )}
      <p className={s.fine}>
        {t("값이 없는 시험용 ETH입니다. 주소 하나가 하루에 한 번 받을 수 있습니다.", "This is test ETH with no value. Each address can get it once a day.")}
        {left && ` ${t(`오늘 남은 양은 ${Number(left).toLocaleString()} ETH입니다.`, `${Number(left).toLocaleString()} ETH is left for today.`)}`}
      </p>
    </div>
  );
}
