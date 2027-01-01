"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pick, type Lang } from "@/lib/i18n";
import type { Bi } from "@/lib/demo-scenarios";
import { DEVNET_ID, DEVNET_PAGES } from "@/lib/devnet-public";
import { MAX_STAKE, MIN_STAKE, STAKES, deskState, jyveFor, planBuy, planSell, titleOf, withSlack, type Book, type Config, type DeskMarket, type Label } from "@/lib/town-desk";
import type { Desk, Done, Say, Step, Trouble } from "@/lib/town-verex";
import type { Purse } from "@/lib/town-wallet";
import type { Live } from "./live";

// 폴리마켓 간판이 걸린 홀의 거래 창구 (jay, 2027-01-01: "가장 중요한 기능하나 폴리 마켓에서 진짜 거래가 가능하도록 해줘" ·
// "전체 목록이 텍스트로 나오고 선택하면 상세 내용이 나오고 사용자가 JYVE를 jUSD로 브릿지하고, 디파짓하는거를 다 해줘 … 일괄 처리할 수 있도록 하구").
// 목록 → 한 시장 → 금액 → 단추 하나. 그 단추가 하는 일은 lib/town-verex.ts 에 있고, 여기서는 지금 어디까지 왔는지를 보여 준다.
// 체인을 다루는 코드는 무거워서 처음 살 때 내려받는다. 거래는 Jayverse devnet 에서만 하고, 거기 토큰은 값이 없다.

type Position = { slug: string; title: string; outcome: string; tokens: number; price: number; value: number; costBasis: number; marketStatus: string; won: boolean | null };
type Steps = Partial<Record<Step, { state: "doing" | "done" | "skip"; hash?: string }>>;
type Job = { what: "buy" | "sell" | "redeem"; slug: string; label: Label; steps: Steps; done?: Done; why?: Trouble; hash?: string };

const SITE = "https://www.jaylabs.xyz/";
const LABELS: Label[] = ["Yes", "No"];
const api: Desk["api"] = async (method, path, body) => {
  const r = await fetch(`/api/verex${path}`, { method, cache: "no-store", ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const cents = (p: number) => `${Math.round(p * 100)}¢`, two = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Alice's wallet and the two things a trade needs to know: where Verex trades, and the pool that turns JYVE into jUSD. */
function useAccount(purse: Purse) {
  const me = purse.wallet?.address, [config, setConfig] = useState<Config | null>(null), [pool, setPool] = useState<{ pool: string; jyve: string; jusd: string; has: { jyve: bigint; jusd: bigint } } | null>(null);
  const [asked, setAsked] = useState(false), [mine, setMine] = useState<{ jusd: number; positions: Position[] } | null>(null);
  const refresh = useCallback(async () => { if (!me) return; const r = await api("GET", `/wallet/${me}`).catch(() => null); if (r?.status === 200) setMine(r.json as { jusd: number; positions: Position[] }); }, [me]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!me) return; let on = true;
    void (async () => {
      const c = await api("GET", "/config").catch(() => null), conf = c?.status === 200 ? (c.json as Config) : null; if (on) setConfig(conf);
      if (conf?.chainId === DEVNET_ID) {
        const f = await fetch(`/api/town/fund?address=${me}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { token: string; pool: string | null } | null;
        if (f?.pool) {
          const [{ createPublicClient, http, parseAbi }, { townDevnet }, { reserves }] = await Promise.all([import("viem"), import("@/lib/town-wallet"), import("@/lib/town-verex")]), read = createPublicClient({ chain: townDevnet, transport: http() }), address = f.pool as `0x${string}`;
          const got = await Promise.all([read.readContract({ address, abi: parseAbi(["function jusd() view returns (address)"]), functionName: "jusd" }), reserves(read, address)]).catch(() => null);
          if (on && got) setPool({ pool: address, jyve: f.token, jusd: got[0], has: got[1] });
        }
      }
      if (on) setAsked(true);
    })();
    return () => { on = false; };
  }, [me]);
  return { config, pool, mine, refresh, state: asked ? deskState(config, pool, DEVNET_ID) : "asking" as const };
}

export function TradingDesk({ lang, markets, purse, picked, onPick, open, onOpen, onReplay }: {
  lang: Lang; markets: Live<DeskMarket[]>; purse: Purse; picked: string; onPick: (slug: string) => void; open: boolean; onOpen: (open: boolean) => void; onReplay: () => void;
}) {
  const t = (ko: string, en: string) => pick(lang, ko, en), tx = (b: Bi) => pick(lang, b.ko, b.en);
  const { config, pool, mine, refresh, state } = useAccount(purse), [tab, setTab] = useState<"all" | "mine">("all"), [job, setJob] = useState<Job | null>(null), busy = !!job && !job.done && !job.why;
  const list = Array.isArray(markets) ? markets : [], m = list.find((x) => x.slug === picked), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [picked, tab]);
  const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "short", day: "numeric" }) : t("정해지지 않음", "not set"));

  /** Runs one of the three jobs with her wallet, and keeps its steps on screen. */
  const run = async (what: Job["what"], slug: string, label: Label, go: (v: typeof import("@/lib/town-verex"), d: Desk, say: Say) => Promise<Done>) => {
    if (busy || !config || !pool) return;
    setJob({ what, slug, label, steps: {} });
    const say: Say = (step, st, hash) => setJob((j) => j && { ...j, steps: { ...j.steps, [step]: { state: st, hash } } });
    try {
      const [v, { createPublicClient, http }, { townDevnet }] = await Promise.all([import("@/lib/town-verex"), import("viem"), import("@/lib/town-wallet")]);
      const read = createPublicClient({ chain: townDevnet, transport: http() });
      const done = await purse.lend((wallet, me) => go(v, { config, pool: pool.pool as `0x${string}`, jyve: pool.jyve as `0x${string}`, me, wallet, read: read as Desk["read"], api, gift: async () => (await purse.fund()).ok }, say));
      setJob((j) => j && { ...j, done });
    } catch (e) { const d = e as { why?: Trouble; hash?: string }; setJob((j) => j && { ...j, why: d.why ?? "failed", hash: d.hash }); }
    void refresh();
  };
  const close = () => { if (picked) onPick(""); else onOpen(false); };

  if (!open) return <button type="button" className="jt-go jt-desk-open" data-kind="ask" onClick={() => onOpen(true)}>📋 {t("시장 목록", "Markets")}{busy ? " ⏳" : ""}</button>;
  const has = purse.off ? null : purse.money;
  return (
    <section className="jt-desk" data-scroll data-view={m ? "market" : tab} role="region" aria-label={t("Verex 거래 창구", "The Verex trading desk")} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } e.stopPropagation(); }}>
      <header>
        <b>{t("Verex 거래 창구", "Verex trading desk")}</b><i>{t("시험용 토큰", "test tokens")}</i>
        <button type="button" aria-label={t("닫기", "Close")} onClick={() => onOpen(false)}>×</button>
      </header>
      <p className="jt-desk-purse">👛 {has ? <><b>{two(Number(has.jyve))}</b> JYVE · <b>{two(mine?.jusd ?? 0)}</b> jUSD</> : purse.off ? t("devnet이 지금 답하지 않아요.", "The devnet isn't answering right now.") : t("지갑을 보는 중…", "Looking at your wallet…")}</p>
      <div className="jt-desk-in" ref={box}>
        {m ? <Market key={m.slug} {...{ lang, m, state, job, day }} busy={busy} cash={mine?.jusd ?? 0} pool={pool?.has ?? null} back={() => onPick("")} onBuy={(label, stake, shown) => void run("buy", m.slug, label, (v, d, say) => v.buy(d, m, label, stake, shown, say))} /> : <>
          <div className="jt-desk-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>{t("시장 목록", "All markets")} {list.length || ""}</button>
            <button type="button" role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>{t("내가 산 것", "What I hold")} {mine?.positions.length || ""}</button>
          </div>
          {tab === "mine" ? <Mine {...{ lang, job, list }} busy={busy || state !== "on"} held={mine?.positions ?? null}
            onSell={(x, label, shares, shown) => void run("sell", x.slug, label, (v, d, say) => v.sell(d, x, label, shares, shown, say))} onRedeem={(slug, label) => void run("redeem", slug, label, (v, d, say) => v.redeem(d, slug, say))} />
            : markets === "off" ? <p className="jt-desk-n">{t("지금은 Verex가 답하지 않아요.", "Verex isn't answering right now.")}</p> : markets === null ? <p className="jt-desk-n">{t("시장을 읽는 중…", "Reading the markets…")}</p> : <>
              {[true, false].map((on) => { const rows = list.filter((x) => x.open === on); return rows.length > 0 && <div key={String(on)} className="jt-desk-list" data-on={on || undefined}>
                <h3>{on ? t(`지금 살 수 있는 시장 ${rows.length}개`, `${rows.length} open markets`) : t(`마감된 시장 ${rows.length}개`, `${rows.length} closed markets`)}</h3>
                <ul>{rows.map((x) => <li key={x.slug}><button type="button" data-slug={x.slug} onClick={() => onPick(x.slug)}><b>{tx(x.title)}</b><span><em data-side="Yes">{t("예", "Yes")} {cents(x.sides.Yes.price)}</em><em data-side="No">{t("아니요", "No")} {cents(x.sides.No.price)}</em><small>{on ? t(`${day(x.closes)}까지`, `until ${day(x.closes)}`) : t("마감", "closed")}</small></span></button></li>)}</ul>
              </div>; })}
            </>}
          <p className="jt-desk-n">{t("우리가 만든 예측 시장 Verex의 진짜 시장이에요. 쓰는 돈은 시험용 토큰이라 값이 없고, polymarket.com과는 관계없어요.", "These are live markets on Verex, the prediction market we built. The money is test tokens with no value, and none of this is connected with polymarket.com.")}</p>
          <button type="button" className="jt-desk-replay" onClick={onReplay}>🤖 {t("에이전트가 거래하는 모습 다시 보기 (지어낸 예시)", "Watch the agent trade (a made-up replay)")}</button>
        </>}
      </div>
    </section>
  );
}

/** One market: what it asks, both prices, an amount, and the one button. */
function Market({ lang, m, state, job, busy, cash, pool, day, back, onBuy }: {
  lang: Lang; m: DeskMarket; state: ReturnType<typeof deskState> | "asking"; job: Job | null; busy: boolean; cash: number; pool: { jyve: bigint; jusd: bigint } | null; day: (iso: string) => string;
  back: () => void; onBuy: (label: Label, stake: number, shown: number) => void;
}) {
  const t = (ko: string, en: string) => pick(lang, ko, en), tx = (b: Bi) => pick(lang, b.ko, b.en), [label, setLabel] = useState<Label>("Yes"), [stake, setStake] = useState("50"), [books, setBooks] = useState<Partial<Record<Label, Book>>>({});
  const mine = job?.slug === m.slug && job.what === "buy" ? job : null, ended = !!(mine?.done || mine?.why);
  // 호가는 10초마다, 그리고 거래가 끝난 바로 뒤에 다시 읽는다
  useEffect(() => {
    if (!m.open) return; let on = true;
    const read = () => LABELS.forEach((l) => void api("GET", `/markets/${encodeURIComponent(m.slug)}/book?outcome=${l}`).then((r) => { if (on && r.status === 200) setBooks((b) => ({ ...b, [l]: r.json as Book })); }, () => {}));
    read(); const id = setInterval(() => { if (document.visibilityState === "visible") read(); }, 10_000);
    return () => { on = false; clearInterval(id); };
  }, [m.slug, m.open, ended]);
  const want = Number(stake), ok = want >= MIN_STAKE && want <= MAX_STAKE, book = books[label], plan = ok && book ? planBuy(book.asks, want) : null, name = (l: Label) => (l === "Yes" ? t("예", "Yes") : t("아니요", "No"));
  const pays = plan?.thin ? plan.cost : want || 0; // 물량이 모자라면 단추에도 실제로 나갈 돈을 적는다
  const need = plan && pool ? jyveFor(BigInt(Math.ceil(Math.max(0, plan.most - cash) * 1e6)), pool) : null, jyve = need === null ? null : need ? Number(withSlack(need) / 10n ** 15n) / 1000 : 0;
  return (<>
    <button type="button" className="jt-desk-back" onClick={back}>← {t("목록으로", "All markets")}</button>
    <h3 className="jt-desk-q">{tx(m.title)}</h3>
    <p className="jt-desk-t"><i>{tx(m.topic)}</i> {m.open ? t(`${day(m.closes)}까지 살 수 있어요`, `open until ${day(m.closes)}`) : t(`${day(m.closes)}에 마감`, `closed on ${day(m.closes)}`)}</p>
    <p className="jt-desk-rule">{tx(m.rule)}</p>
    {!m.open ? <p className="jt-desk-n">{t("마감된 시장이라 더 사고팔 수 없어요. 결과가 정해지면 이긴 쪽 한 주가 1달러가 돼요.", "This market is closed, so nothing more can be bought or sold. Once the result is in, each winning share pays $1.")}</p> : <>
      <div className="jt-desk-sides" role="radiogroup" aria-label={t("어느 쪽", "Which side")}>{LABELS.map((l) => { const ask = books[l]?.asks[0]?.price; return <button key={l} type="button" role="radio" aria-checked={label === l} data-side={l} disabled={busy} onClick={() => setLabel(l)}><b>{name(l)}</b> {cents(ask ?? m.sides[l].price)}</button>; })}</div>
      <div className="jt-desk-stake"><label>{t("걸 금액", "Amount")} <input type="number" inputMode="decimal" min={MIN_STAKE} max={MAX_STAKE} value={stake} disabled={busy} onChange={(e) => setStake(e.target.value)} /> jUSD</label>
        <span>{STAKES.map((n) => <button key={n} type="button" aria-pressed={want === n} disabled={busy} onClick={() => setStake(String(n))}>{n}</button>)}</span></div>
      {!ok ? <p className="jt-desk-n">{t(`${MIN_STAKE}에서 ${MAX_STAKE.toLocaleString("en-US")} 사이로 적어 주세요.`, `Give an amount from ${MIN_STAKE} to ${MAX_STAKE.toLocaleString("en-US")}.`)}</p> : !book ? <p className="jt-desk-n">{t("호가를 읽는 중…", "Reading the order book…")}</p> : !plan ? <p className="jt-desk-n">{t("지금은 팔겠다는 사람이 없어요.", "Nobody is selling right now.")}</p> : <dl className="jt-desk-sum">
        <div><dt>{t("살 수 있는 몫", "You get")}</dt><dd>{t(`${two(plan.shares)}주`, `${two(plan.shares)} shares`)} <small>{t(`한 주에 ${cents(plan.cost / plan.shares)}쯤`, `about ${cents(plan.cost / plan.shares)} each`)}</small></dd></div>
        <div><dt>{t(`‘${name(label)}’가 맞으면`, `If ${name(label)} is right`)}</dt><dd data-good>{two(plan.shares)} jUSD</dd></div>
        <div><dt>{t("틀리면", "If it's wrong")}</dt><dd>0 jUSD</dd></div>
        {jyve !== null && <div><dt>{t("지갑에서 나가는 돈", "From your wallet")}</dt><dd>{jyve > 0 ? <>{two(jyve)} JYVE{cash >= 0.01 && <> + {two(Math.min(cash, plan.most))} jUSD</>}</> : `${two(plan.cost)} jUSD`}</dd></div>}
      </dl>}
      {plan?.thin && <p className="jt-desk-n">{t("지금 나와 있는 물량이 모자라서 여기까지만 살 수 있어요.", "That is all there is on sale right now.")}</p>}
      {state === "elsewhere" ? <p className="jt-desk-n">{t("이 주소의 Verex는 다른 체인에서 돌고 있어서, 원더랜드의 JYVE로는 살 수 없어요. 공개 사이트에서는 진짜로 거래돼요.", "Verex at this address runs on another chain, so Wonderland's JYVE can't buy here. On the public site the trades are real.")} <a href={SITE} target="_blank" rel="noreferrer">www.jaylabs.xyz ↗</a></p>
        : state === "off" || state === "paused" ? <p className="jt-desk-n">{t("지금은 거래가 멈춰 있어요. 값은 볼 수 있어요.", "Trading is paused right now. You can still read the prices.")}</p> : null}
      <button type="button" className="jt-desk-go" data-side={label} disabled={busy || !plan || state !== "on"} onClick={() => plan && onBuy(label, want, plan.price)}>{busy ? t("하는 중…", "Working…") : state === "asking" ? t("준비하는 중…", "Getting ready…") : t(`${two(pays)} jUSD로 ‘${name(label)}’ 사기`, `Buy ${name(label)} with ${two(pays)} jUSD`)}</button>
      {!mine && <p className="jt-desk-n">{t("이 단추 하나로 JYVE를 jUSD로 바꾸고, Verex에 디파짓하고, 주문까지 해요. JYVE가 모자라면 토끼에게서 받아 와요.", "This one button swaps your JYVE for jUSD, deposits it with Verex and places the order. If you're short of JYVE, it gets some from the rabbit.")}</p>}
      {mine && <Progress lang={lang} job={mine} />}
      {book && <details className="jt-desk-book"><summary>{t("호가 보기", "The order book")}</summary><table><thead><tr><th>{t("사겠다는 값", "Bids")}</th><th>{t("팔겠다는 값", "Asks")}</th></tr></thead><tbody>{[0, 1, 2, 3].map((i) => (book.bids[i] || book.asks[i]) && <tr key={i}>{[book.bids[i], book.asks[i]].map((l, k) => <td key={k}>{l ? <><b>{cents(l.price)}</b> {t(`${two(l.size)}주`, `${two(l.size)} sh`)}</> : ""}</td>)}</tr>)}</tbody></table></details>}
    </>}
  </>);
}

const STEPS: Record<Job["what"], Step[]> = { buy: ["gift", "swap", "deposit", "order", "settle"], sell: ["deposit", "order", "settle"], redeem: ["settle"] };
/** Where the job is: each step with its state, then what came of it. It scrolls itself into view when it starts and when it ends. */
function Progress({ lang, job }: { lang: Lang; job: Job }) {
  const box = useRef<HTMLDivElement>(null), ended = !!(job.done || job.why);
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest" }); }, [ended]);
  const t = (ko: string, en: string) => pick(lang, ko, en), buying = job.what === "buy", hash = job.done?.hash ?? job.hash, side = job.label === "Yes" ? t("예", "Yes") : t("아니요", "No");
  const text: Record<Step, string> = { gift: t("JYVE와 가스 확인하기", "Check JYVE and gas"), swap: t("JYVE를 jUSD로 바꾸기", "Swap JYVE for jUSD"), deposit: buying ? t("Verex에 디파짓하기", "Deposit with Verex") : t("Verex가 내 몫을 옮기도록 허락하기", "Let Verex move your shares"), order: t("주문에 서명해 보내기", "Sign and send the order"), settle: job.what === "redeem" ? t("당첨금을 jUSD로 받기", "Collect the winnings in jUSD") : t("체인에서 정산하기", "Settle on the chain") };
  const why: Record<Trouble, string> = {
    short: t("JYVE나 가스가 모자라요. 금액을 줄이거나, 5분 뒤에 다시 해 보세요. 토끼는 5분에 한 번 JYVE를 줘요.", "There isn't enough JYVE or gas. Try a smaller amount, or again in five minutes: the rabbit gives JYVE once every five minutes."),
    moved: t("그사이 값이 바뀌어서 멈췄어요. 새 값을 보고 다시 눌러 주세요.", "The price changed, so I stopped. Look at the new price and press again."),
    thin: buying ? t("지금은 팔겠다는 사람이 없어요.", "Nobody is selling right now.") : t("지금은 사겠다는 사람이 없어요.", "Nobody is buying right now."),
    refused: t("지갑에서 서명하지 않아 멈췄어요.", "The wallet didn't sign, so I stopped."),
    unsettled: t("주문은 들어갔는데 체인의 정산이 아직이에요. 잠시 뒤에 ‘내가 산 것’을 보세요.", "The order is in, but the chain hasn't settled it yet. Look at “What I hold” in a moment."),
    failed: t("거래가 되지 않았어요. 잠시 뒤에 다시 해 보세요.", "The trade didn't go through. Try again in a moment."),
    busy: t("주문이 너무 잦아요. 몇 분 뒤에 다시 해 주세요.", "Too many orders. Try again in a few minutes."),
    closed: job.what === "redeem" ? t("아직 체인에 결과가 올라오지 않았어요.", "The result isn't on the chain yet.") : t("이 시장은 지금 주문을 받지 않아요.", "This market isn't taking orders right now."),
    nothing: t("바꿀 몫이 남아 있지 않아요.", "There is nothing left to collect."), off: t("지금은 Verex가 답하지 않아요.", "Verex isn't answering right now."),
  };
  return (
    <div ref={box} className="jt-desk-job" role="status" data-end={job.done ? "done" : job.why ? "stop" : undefined}>
      <ol>{STEPS[job.what].map((k) => { const s = job.steps[k]; return <li key={k} data-state={s?.state === "doing" && job.why ? "stop" : s?.state}><span aria-hidden>{s?.state === "done" ? "✓" : s?.state === "skip" ? "–" : s?.state === "doing" ? (job.why ? "!" : "…") : "·"}</span>{text[k]}{s?.state === "skip" && <small>{k === "gift" ? t("넉넉해요", "enough") : t("이미 됐어요", "already done")}</small>}</li>; })}</ol>
      {job.done && <p><b>{job.what === "buy" ? t(`‘${side}’ ${two(job.done.shares)}주를 ${two(job.done.jusd)} jUSD에 샀어요!`, `You bought ${two(job.done.shares)} ${side} shares for ${two(job.done.jusd)} jUSD!`) : job.what === "sell" ? t(`‘${side}’ ${two(job.done.shares)}주를 팔아 ${two(job.done.jusd)} jUSD를 받았어요.`, `You sold ${two(job.done.shares)} ${side} shares for ${two(job.done.jusd)} jUSD.`) : t(`${two(job.done.jusd)} jUSD를 받았어요.`, `You collected ${two(job.done.jusd)} jUSD.`)}</b>{job.done.cut && ` ${t("그사이 물량이 줄어서, 나머지 주문은 취소했어요.", "Part of it was gone by then, so the rest of the order was cancelled.")}`}</p>}
      {job.why && <p>{why[job.why]}{buying && job.steps.swap?.state === "done" && job.why !== "unsettled" && ` ${t("바꿔 둔 jUSD는 지갑에 그대로 있어요.", "The jUSD you swapped is still in your wallet.")}`}</p>}
      {hash && <a href={`${DEVNET_PAGES}/tx/${hash}`} target="_blank" rel="noreferrer">{t("체인에 남은 기록 보기", "See it on the chain")} ↗</a>}
    </div>
  );
}

/** Her shares: what each is worth now, a button to sell them, and one to collect after the result. */
function Mine({ lang, held, list, job, busy, onSell, onRedeem }: {
  lang: Lang; held: Position[] | null; list: DeskMarket[]; job: Job | null; busy: boolean; onSell: (m: DeskMarket, label: Label, shares: number, shown: number) => void; onRedeem: (slug: string, label: Label) => void;
}) {
  const t = (ko: string, en: string) => pick(lang, ko, en), [asking, setAsking] = useState(""), [offer, setOffer] = useState<{ price: number; cost: number; shares: number } | null | "none">(null);
  /** Before selling, the price that would be paid right now is shown, and the second press sells. */
  const ask = async (p: Position) => { setAsking(`${p.slug}/${p.outcome}`); setOffer(null); const r = await api("GET", `/markets/${encodeURIComponent(p.slug)}/book?outcome=${p.outcome}`).catch(() => null), plan = r?.status === 200 ? planSell((r.json as Book).bids, p.tokens) : null; setOffer(plan ?? "none"); };
  if (!held) return <p className="jt-desk-n">{t("내가 산 것을 읽는 중…", "Reading what you hold…")}</p>;
  return (<>
    {!held.length && !job && <p className="jt-desk-n">{t("아직 산 것이 없어요. 시장 목록에서 하나 골라 보세요.", "Nothing yet. Pick a market from the list.")}</p>}
    <ul className="jt-desk-mine">{held.map((p) => { const key = `${p.slug}/${p.outcome}`, m = list.find((x) => x.slug === p.slug), label = p.outcome as Label, name = label === "Yes" ? t("예", "Yes") : t("아니요", "No"), over = p.won !== null && p.won !== undefined, gain = p.value - p.costBasis; return <li key={key}>
      <b>{pick(lang, titleOf(p.slug, p.title).ko, titleOf(p.slug, p.title).en)}</b>
      <span><em data-side={label}>{name}</em> {t(`${two(p.tokens)}주`, `${two(p.tokens)} shares`)}{over ? <> · {p.won ? t("맞았어요", "right") : t("틀렸어요", "wrong")}</> : <> · {t("지금 값", "worth")} {two(p.value)} jUSD{p.costBasis > 0 && <small data-good={gain >= 0 || undefined}> {gain >= 0 ? "+" : "−"}{two(Math.abs(gain))}</small>}</>}</span>
      {over ? p.won && <button type="button" disabled={busy} onClick={() => onRedeem(p.slug, label)}>{t(`${two(p.tokens)} jUSD 받기`, `Collect ${two(p.tokens)} jUSD`)}</button>
        : m?.open && (asking !== key ? <button type="button" disabled={busy} onClick={() => void ask(p)}>{t("팔기", "Sell")}</button>
          : offer === null ? <small>{t("값을 묻는 중…", "Asking for a price…")}</small> : offer === "none" ? <small>{t("지금은 사겠다는 사람이 없어요.", "Nobody is buying right now.")}</small>
          : <button type="button" disabled={busy} data-sure onClick={() => { const o = offer; setAsking(""); onSell(m, label, o.shares, o.price); }}>{t(`${two(offer.shares)}주를 ${two(offer.cost)} jUSD쯤에 팔기`, `Sell ${two(offer.shares)} for about ${two(offer.cost)} jUSD`)}</button>)}
    </li>; })}</ul>
    {job && job.what !== "buy" && <Progress lang={lang} job={job} />}
  </>);
}

