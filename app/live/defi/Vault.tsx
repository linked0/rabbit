"use client";

import { useState } from "react";
import { parseEther, zeroAddress, type Address } from "viem";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { jeEthAbi, jweEthAbi, poolAbi, sharesFor } from "@/lib/defi";
import { JEETH, JWEETH, POOL, amountText, sepoliaRead } from "@/lib/sepolia";
import { mined, type Hands } from "@/lib/sepolia-wallet";
import { SendNote, WalletRow, useEvery, useSepolia } from "../_sepolia/useSepolia";
import s from "../_sepolia/ui.module.css";

const REASONS: Record<string, [string, string]> = {
  "wrap too small": ["감싸기에는 양이 너무 적습니다.", "The amount is too small to wrap."],
  "not ready": ["아직 기다리는 시간이 끝나지 않았습니다.", "The waiting time isn't over yet."],
  "already claimed": ["이미 받은 출금입니다.", "This withdrawal has already been paid."],
};
type Pool = { rate: bigint; pooled: bigint; shares: bigint; restaking: boolean; delay: number };
type Ticket = { id: number; eth: bigint; readyAt: number; claimed: boolean };
type Mine = { of: Address; je: bigint; jwe: bigint; shares: bigint; tickets: Ticket[] };
const pool = { address: POOL, abi: poolAbi } as const;
const E18 = 10n ** 18n;

export default function Vault() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const sep = useSepolia(REASONS);
  const { account } = sep;
  const [p, setPool] = useState<Pool | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [amount, setAmount] = useState("0.01");

  const { failed, again } = useEvery(async () => {
    const [rate, pooled, shares, avs, delay, queued] = await Promise.all([
      sepoliaRead.readContract({ ...pool, functionName: "exchangeRate" }),
      sepoliaRead.readContract({ ...pool, functionName: "totalPooledETH" }),
      sepoliaRead.readContract({ ...pool, functionName: "totalShares" }),
      sepoliaRead.readContract({ ...pool, functionName: "avs" }),
      sepoliaRead.readContract({ ...pool, functionName: "WITHDRAW_DELAY" }),
      sepoliaRead.readContract({ ...pool, functionName: "withdrawQueueLength" }),
    ]);
    setPool({ rate, pooled, shares, restaking: avs !== zeroAddress, delay: Number(delay) });
    if (!account) return;
    const [je, held, jwe, ...queue] = await Promise.all([
      sepoliaRead.readContract({ address: JEETH, abi: jeEthAbi, functionName: "balanceOf", args: [account] }),
      sepoliaRead.readContract({ address: JEETH, abi: jeEthAbi, functionName: "sharesOf", args: [account] }),
      sepoliaRead.readContract({ address: JWEETH, abi: jweEthAbi, functionName: "balanceOf", args: [account] }),
      // 대기열은 모두의 것이 한 줄로 서 있어서 다 읽고 내 것만 고른다.
      ...Array.from({ length: Number(queued) }, (_, id) => sepoliaRead.readContract({ ...pool, functionName: "withdrawQueue", args: [BigInt(id)] })),
    ]);
    const tickets = queue.map(([user, eth, readyAt, claimed], id) => ({ user, id, eth, readyAt: Number(readyAt), claimed })).filter((q) => q.user.toLowerCase() === account.toLowerCase());
    setMine({ of: account, je, jwe, shares: held, tickets });
  }, 12_000, account);

  const own = mine && mine.of === account ? mine : null;
  const eth = (v: bigint) => amountText(v, 18);
  let put = 0n;
  try { put = amount ? parseEther(amount) : 0n; } catch { /* "0." 처럼 쓰는 중인 값 */ }

  /// 먼저 지갑의 노드에서 미리 돌려 보고(거절될 거래는 여기서 이유가 나온다), 그다음 지갑에 서명을 청한다.
  const go = (label: string, done: string, job: (h: Hands) => Promise<`0x${string}`>) =>
    sep.send(async (h, step) => { step(`${label} ${t("지갑에서 확인해 주세요.", "Confirm it in your wallet.")}`); return { done, hash: await mined(h, await job(h), lang) }; }).then(again);

  const deposit = () => go(t("ETH를 맡깁니다.", "Depositing ETH."), t("맡겼습니다. jeETH가 들어왔습니다.", "Deposited. You now hold jeETH."), async (h) => {
    const { request } = await h.read.simulateContract({ ...pool, account: h.write.account, functionName: "deposit", value: put });
    return h.write.writeContract(request);
  });
  const wrap = () => go(t("jeETH를 jweETH로 감쌉니다. 지갑이 두 번 물을 수 있습니다.", "Wrapping jeETH into jweETH. The wallet may ask twice."), t("jweETH로 감쌌습니다.", "Wrapped into jweETH."), async (h) => {
    const me = h.write.account.address;
    const all = await h.read.readContract({ address: JEETH, abi: jeEthAbi, functionName: "balanceOf", args: [me] });
    if (await h.read.readContract({ address: JEETH, abi: jeEthAbi, functionName: "allowance", args: [me, JWEETH] }) < all)
      await mined(h, await h.write.writeContract({ address: JEETH, abi: jeEthAbi, functionName: "approve", args: [JWEETH, all] }), lang);
    const { request } = await h.read.simulateContract({ account: h.write.account, address: JWEETH, abi: jweEthAbi, functionName: "wrap", args: [all] });
    return h.write.writeContract(request);
  });
  const unwrap = () => go(t("jweETH를 다시 jeETH로 풉니다.", "Unwrapping jweETH back into jeETH."), t("jeETH로 풀었습니다.", "Unwrapped into jeETH."), async (h) => {
    const { request } = await h.read.simulateContract({ account: h.write.account, address: JWEETH, abi: jweEthAbi, functionName: "unwrap", args: [own!.jwe] });
    return h.write.writeContract(request);
  });
  const leave = () => go(t("출금을 신청합니다.", "Requesting a withdrawal."), t("신청했습니다. 기다리는 시간이 끝나면 아래에서 받을 수 있습니다.", "Requested. You can collect it below when the wait is over."), async (h) => {
    const { request } = await h.read.simulateContract({ ...pool, account: h.write.account, functionName: "requestWithdraw", args: [own!.shares] });
    return h.write.writeContract(request);
  });
  const claim = (id: number) => go(t("출금한 ETH를 받습니다.", "Collecting the ETH."), t("ETH를 받았습니다.", "You got your ETH."), async (h) => {
    const { request } = await h.read.simulateContract({ ...pool, account: h.write.account, functionName: "claim", args: [BigInt(id)] });
    return h.write.writeContract(request);
  });

  const hours = p ? p.delay / 3600 : 24;
  return (
    <div className={s.root}>
      <div className="panel">
        <h2>{t("진짜 풀(Sepolia)", "The real pool, on Sepolia")}</h2>
        <div className={s.stats}>
          <div><span>{t("지분 하나의 값", "Value of 1 share")}</span><b data-rate>{p ? `${amountText(p.rate, 18, 6)} ETH` : "…"}</b></div>
          <div><span>{t("풀에 모인 ETH", "ETH in the pool")}</span><b data-pooled>{p ? eth(p.pooled) : "…"}</b></div>
          <div><span>{t("나눠 준 지분", "Shares given out")}</span><b>{p ? eth(p.shares) : "…"}</b></div>
          <div><span>{t("리스테이킹", "Restaking")}</span><b>{p ? (p.restaking ? t("켜짐", "On") : t("꺼짐", "Off")) : "…"}</b></div>
        </div>
        {p?.shares === 0n && <p className={s.fine} data-empty>{t("아직 아무도 맡기지 않아 풀이 비어 있습니다. 처음 맡기는 사람에게는 1 ETH에 지분 하나를 줍니다.", "The pool is empty, because nobody has deposited yet. The first depositor gets one share per ETH.")}</p>}
        {failed && <div className={`${s.note} ${s.bad}`} role="alert">{t("Sepolia를 읽지 못했습니다. 잠시 뒤에 다시 읽습니다.", "Sepolia isn't answering. The page will try again in a moment.")}</div>}
      </div>

      <div className="panel">
        <h2>{t("직접 해 보기", "Try it")}</h2>
        <WalletRow sep={sep} why={t("풀의 값은 지갑 없이도 보입니다.", "You can see the pool without a wallet.")} />
        {own && p && (
          <>
            <div className={s.stats} style={{ margin: "14px 0" }}>
              <div><span>jeETH</span><b data-je>{eth(own.je)}</b></div>
              <div><span>jweETH</span><b data-jwe>{eth(own.jwe)}</b></div>
              <div><span>{t("모두 ETH로 치면", "Worth in ETH")}</span><b>{eth(own.je + (own.jwe * p.rate) / E18)}</b></div>
            </div>
            <div className={s.row}>
              <input inputMode="decimal" aria-label={t("맡길 ETH", "ETH to deposit")} value={amount} onChange={(e) => setAmount(e.target.value.trim())} />
              <button type="button" disabled={sep.busy || put === 0n} onClick={() => void deposit()}>{t("ETH 맡기기", "Deposit ETH")}</button>
            </div>
            {put > 0n && <p className={s.fine}>{t(`지금 맡기면 지분 ${eth(sharesFor(put, p.pooled, p.shares))}을 받습니다.`, `You would get ${eth(sharesFor(put, p.pooled, p.shares))} shares now.`)}</p>}
            <div className={s.row} style={{ marginTop: 12 }}>
              <button type="button" className="ghost" disabled={sep.busy || own.je === 0n} onClick={() => void wrap()}>{t("전부 jweETH로 감싸기", "Wrap all into jweETH")}</button>
              <button type="button" className="ghost" disabled={sep.busy || own.jwe === 0n} onClick={() => void unwrap()}>{t("전부 jeETH로 풀기", "Unwrap all into jeETH")}</button>
              <button type="button" className="ghost" disabled={sep.busy || own.shares === 0n} onClick={() => void leave()}>{t("전부 출금 신청", "Request to withdraw all")}</button>
            </div>
            <p className={s.fine}>{t(`jeETH는 보상이 들어오면 잔고의 숫자가 늘어납니다. jweETH는 개수가 그대로이고 하나의 값이 오릅니다. 출금은 신청할 때 지분을 태우고, ${hours}시간 뒤에 ETH를 줍니다.`, `Your jeETH balance grows when rewards arrive. With jweETH the count stays the same and each one becomes worth more. A withdrawal burns the shares at once and pays the ETH ${hours} hours later.`)}</p>
            {own.tickets.length > 0 && (
              <table className="jv-table" style={{ marginTop: 12, fontSize: 13 }} data-tickets>
                <thead><tr><th>{t("출금", "Withdrawal")}</th><th>ETH</th><th>{t("상태", "Status")}</th></tr></thead>
                <tbody>{own.tickets.map((q) => (
                  <tr key={q.id}><td>#{q.id}</td><td>{eth(q.eth)}</td><td>
                    {q.claimed ? t("받았습니다", "Paid") : q.readyAt * 1000 <= Date.now()
                      ? <button type="button" disabled={sep.busy} onClick={() => void claim(q.id)}>{t("받기", "Collect")}</button>
                      : t(`${new Date(q.readyAt * 1000).toLocaleString("ko-KR")}부터 받을 수 있습니다`, `Ready from ${new Date(q.readyAt * 1000).toLocaleString("en-US")}`)}
                  </td></tr>
                ))}</tbody>
              </table>
            )}
          </>
        )}
        <SendNote sep={sep} />
      </div>
    </div>
  );
}
