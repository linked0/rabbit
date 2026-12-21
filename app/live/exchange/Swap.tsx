"use client";

import { useState } from "react";
import { parseUnits, type Address } from "viem";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import { JUSD_DECIMALS, JYVE_DECIMALS, amountOut, atLeast, exchangeAbi, tokenAbi } from "@/lib/exchange";
import { EXCHANGE, JUSD, JYVE, amountText, sepoliaRead } from "@/lib/sepolia";
import { mined } from "@/lib/sepolia-wallet";
import { SendNote, WalletRow, useEvery, useSepolia } from "../_sepolia/useSepolia";
import s from "../_sepolia/ui.module.css";

const SIDES = {
  buy: { pay: { address: JUSD, symbol: "jUSD", decimals: JUSD_DECIMALS }, get: { symbol: "JYVE", decimals: JYVE_DECIMALS }, fn: "swapUsdcForJyve" },
  sell: { pay: { address: JYVE, symbol: "JYVE", decimals: JYVE_DECIMALS }, get: { symbol: "jUSD", decimals: JUSD_DECIMALS }, fn: "swapJyveForUsdc" },
} as const;
const FAUCET = parseUnits("1000", JUSD_DECIMALS);
const REASONS: Record<string, [string, string]> = {
  slippage: ["서명하는 사이 가격이 1% 넘게 움직여서 거래소가 거절했습니다. 새 견적을 보고 다시 해 주세요.", "The price moved by more than 1% while you were signing, so the exchange refused. Check the new quote and try again."],
  "zero output": ["금액이 너무 작아서 받을 것이 없습니다.", "The amount is too small to get anything back."],
  ERC20InsufficientBalance: ["가진 토큰이 모자랍니다.", "You don't have enough tokens."],
};
type Pool = { price: bigint; jyve: bigint; jusd: bigint };
type Mine = { of: Address; jyve: bigint; jusd: bigint };

export default function Swap() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const sep = useSepolia(REASONS);
  const { account } = sep;
  const [pool, setPool] = useState<Pool | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [side, setSide] = useState<keyof typeof SIDES>("buy");
  const [amount, setAmount] = useState("");
  const { pay, get, fn } = SIDES[side];

  const { failed, again } = useEvery(async () => {
    const at = { address: EXCHANGE, abi: exchangeAbi } as const;
    const held = (token: Address) => (account ? sepoliaRead.readContract({ address: token, abi: tokenAbi, functionName: "balanceOf", args: [account] }) : 0n);
    const [price, jyve, jusd, myJyve, myJusd] = await Promise.all([
      sepoliaRead.readContract({ ...at, functionName: "getPrice" }),
      sepoliaRead.readContract({ ...at, functionName: "jyveReserve" }),
      sepoliaRead.readContract({ ...at, functionName: "usdcReserve" }),
      held(JYVE), held(JUSD),
    ]);
    setPool({ price, jyve, jusd });
    if (account) setMine({ of: account, jyve: myJyve, jusd: myJusd });
  }, 12_000, account);

  let paid = 0n;
  try { paid = amount ? parseUnits(amount, pay.decimals) : 0n; } catch { /* "0." 처럼 쓰는 중인 값 */ }
  const quote = pool ? (side === "buy" ? amountOut(paid, pool.jusd, pool.jyve) : amountOut(paid, pool.jyve, pool.jusd)) : 0n;
  const own = mine && mine.of === account ? mine : null;
  const short = own !== null && paid > (side === "buy" ? own.jusd : own.jyve);
  const say = (v: bigint, d: number, sym: string) => `${amountText(v, d)} ${sym}`;

  const swap = () => sep.send(async (h, step) => {
    const from = h.write.account.address;
    const allowed = await h.read.readContract({ address: pay.address, abi: tokenAbi, functionName: "allowance", args: [from, EXCHANGE] });
    if (allowed < paid) {
      step(t(`거래소가 ${say(paid, pay.decimals, pay.symbol)}를 가져가도록 허용합니다. 지갑에서 확인해 주세요.`, `Letting the exchange take ${say(paid, pay.decimals, pay.symbol)}. Confirm it in your wallet.`));
      await mined(h, await h.write.writeContract({ address: pay.address, abi: tokenAbi, functionName: "approve", args: [EXCHANGE, paid] }), lang);
    }
    // 지갑을 열기 전에 미리 돌려 본다. 거절될 거래라면 가스를 쓰기 전에 이유가 나온다.
    const { request } = await h.read.simulateContract({ account: h.write.account, address: EXCHANGE, abi: exchangeAbi, functionName: fn, args: [paid, atLeast(quote)] });
    step(t("교환합니다. 지갑에서 확인해 주세요.", "Swapping. Confirm it in your wallet."));
    const hash = await mined(h, await h.write.writeContract(request), lang);
    return { done: t("교환이 끝났습니다.", "The swap is done."), hash };
  }).then((ok) => { if (ok) setAmount(""); return again(); });

  const faucet = () => sep.send(async (h, step) => {
    step(t("시험용 jUSD 1,000을 받습니다. 지갑에서 확인해 주세요.", "Getting 1,000 test jUSD. Confirm it in your wallet."));
    const hash = await mined(h, await h.write.writeContract({ address: JUSD, abi: tokenAbi, functionName: "mint", args: [h.write.account.address, FAUCET] }), lang);
    return { done: t("시험용 jUSD 1,000을 받았습니다.", "You got 1,000 test jUSD."), hash };
  }).then(again);

  return (
    <div className={s.root}>
      <div className="panel">
        <div className={s.stats}>
          <div><span>{t("JYVE 하나의 값", "Price of 1 JYVE")}</span><b data-price>{pool ? say(pool.price, JUSD_DECIMALS, "jUSD") : "…"}</b></div>
          <div><span>{t("풀에 있는 JYVE", "JYVE in the pool")}</span><b>{pool ? amountText(pool.jyve, JYVE_DECIMALS, 2) : "…"}</b></div>
          <div><span>{t("풀에 있는 jUSD", "jUSD in the pool")}</span><b>{pool ? amountText(pool.jusd, JUSD_DECIMALS, 2) : "…"}</b></div>
          {own && <div><span>{t("내 JYVE", "Your JYVE")}</span><b data-my-jyve>{amountText(own.jyve, JYVE_DECIMALS)}</b></div>}
          {own && <div><span>{t("내 jUSD", "Your jUSD")}</span><b data-my-jusd>{amountText(own.jusd, JUSD_DECIMALS, 2)}</b></div>}
        </div>
        {failed && <div className={`${s.note} ${s.bad}`} role="alert">{t("Sepolia를 읽지 못했습니다. 잠시 뒤에 다시 읽습니다.", "Sepolia isn't answering. The page will try again in a moment.")}</div>}
      </div>

      <div className="panel">
        <div className={s.seg}>
          <button type="button" aria-pressed={side === "buy"} onClick={() => { setSide("buy"); setAmount(""); }}>{t("JYVE 사기", "Buy JYVE")}</button>
          <button type="button" aria-pressed={side === "sell"} onClick={() => { setSide("sell"); setAmount(""); }}>{t("JYVE 팔기", "Sell JYVE")}</button>
        </div>
        <label className={s.field}>{t(`낼 ${pay.symbol}`, `${pay.symbol} to pay`)}
          <input inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value.trim())} />
        </label>
        <div className={s.kv}><span>{t("받을 양(수수료 0.30% 뺀 값)", "You get (after the 0.30% fee)")}</span><strong data-quote>{say(quote, get.decimals, get.symbol)}</strong></div>
        <div className={s.kv}><span>{t("적어도 이만큼은 받습니다", "You get at least")}</span><span>{say(atLeast(quote), get.decimals, get.symbol)}</span></div>
        <div style={{ marginTop: 14 }}><WalletRow sep={sep} why={t("가격과 견적은 지갑 없이도 보입니다.", "You can see the price and the quote without a wallet.")} /></div>
        {account && (
          <div className={s.row} style={{ marginTop: 12 }}>
            <button type="button" disabled={sep.busy || quote === 0n || short} onClick={() => void swap()}>{short ? t(`${pay.symbol}가 모자랍니다`, `Not enough ${pay.symbol}`) : t("교환하기", "Swap")}</button>
            <button type="button" className="ghost" disabled={sep.busy} onClick={() => void faucet()}>{t("시험용 jUSD 1,000 받기", "Get 1,000 test jUSD")}</button>
          </div>
        )}
        <SendNote sep={sep} />
      </div>
    </div>
  );
}
