import { Suspense } from "react";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import Nav from "../../../Nav";
import BackLink from "../../../BackLink";
import AutoRefresh from "../../chains/AutoRefresh";
import TrackerChart from "./TrackerChart";
import UpdateButton, { type Updated } from "./UpdateButton";
import s from "./tracker.module.css";
import { getLang } from "@/lib/lang";
import { pick, type Lang } from "@/lib/i18n";
import { CHANGES, CHANGES_UNTIL } from "@/lib/hacker-changes";
import { HISTORY } from "@/lib/hacker-history";
import { FBI_WALLETS, SPLIT_WALLETS } from "@/lib/hacker-wallets";
import {
  currentBlock, dailyTotals, ethPrice, kstDate, pullForward, readChanges, readHoldings, readMoves,
  type Change, type DayPoint, type Holdings, type WalletRow,
} from "@/lib/hacker-tracker";

// 바이낸스 해커 지갑 추적 — Markets 의 하위 페이지 (jay, 2026-12-15: "market의 sub item으로 이 주소의 변화량이나 트랜잭션을
// 추적하는 페이지를 하나 만들어줘"). 출발점은 Lookonchain 의 그날 글(24시간에 26,487 ETH 매도).
// 주소는 lib/hacker-wallets.ts, 체인을 읽는 코드는 lib/hacker-tracker.ts, 지난 날의 합계는 lib/hacker-history.ts.
// 여기서 센 것은 "추적 지갑을 떠난 ETH"다. 팔렸는지는 이 데이터로 알 수 없으므로 화면에서도 팔았다고 쓰지 않는다.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Binance hacker wallets",
  description: "How much ETH is left in the wallets behind the October 2026 Binance hack, how much leaves each day, and the latest transactions, read from Ethereum.",
};

const T0 = "2026-11-02"; // 들어오던 ETH 가 멈춘 날 (합계가 가장 컸던 자정)
const MOVED = -1; // 1 ETH 넘게 줄었을 때만 "빠졌다"로 본다
const PEAK = Math.max(...HISTORY.map((d) => d.eth));
// Lookonchain(Arkham 목록)이 우리보다 더 세는 양. 11월 17일 매도 직전에는 602,402 − 551,613 = 50,789, 12월 15일 13:45(한국 시간)에는
// 158,872 − 107,971 = 50,901 이었다. 한 달 내내 거의 같으니 우리 목록에 없는 지갑에 그대로 있는 양으로 본다. 추정이라 천 단위로만 쓴다.
const ARKHAM_EXTRA = 51_000;

const scan = (kind: "address" | "tx", id: string) => `https://etherscan.io/${kind}/${id}`;
const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`;
const n0 = (x: number) => Math.round(x).toLocaleString("en-US");
const n1 = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 1 });
const signed = (x: number) => (Math.abs(x) < 0.5 ? "0" : `${x < 0 ? "−" : "+"}${n0(Math.abs(x))}`);
const usd = (x: number, lang: Lang) =>
  lang === "ko"
    ? x >= 1e8 ? `${n1(x / 1e8)}억 달러` : `${n0(x / 1e4)}만 달러`
    : x >= 1e6 ? `$${n1(x / 1e6)}M` : `$${n0(x)}`;
const kstTime = (sec: number) => {
  const d = new Date((sec + 9 * 3600) * 1000).toISOString();
  return `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))} ${d.slice(11, 16)}`;
};

function Address({ a }: { a: string }) {
  return <a className={s.mono} href={scan("address", a)} target="_blank" rel="noreferrer" title={a}>{short(a)}</a>;
}

const Failed = ({ children }: { children: React.ReactNode }) => <section className="panel"><p className={s.note}>{children}</p></section>;

/** 업데이트 버튼이 부른다. 블록을 앞당기고 이 페이지를 다시 그려 같은 응답에 실어 보낸다. 공개 페이지라 누구나 누를 수 있지만, 많아야 1분에 한 번 읽는다. */
async function update(): Promise<Updated> {
  "use server";
  try {
    const moved = await pullForward();
    revalidatePath("/live/universe/binance-hacker");
    return moved ? "new" : "same";
  } catch (e) {
    console.error("[binance-hacker] update", e);
    return "failed";
  }
}

async function Board({ lang, all }: { lang: Lang; all: boolean }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  let h: Holdings, days: DayPoint[], block: number;
  try {
    block = await currentBlock();
    h = await readHoldings(block);
    days = await dailyTotals(HISTORY[HISTORY.length - 1].date, { block, at: h.at });
  } catch (e) {
    console.error("[binance-hacker] holdings", e);
    return <Failed>{t("지금은 이더리움 노드가 응답하지 않아 잔액을 읽지 못했습니다. 잠시 뒤 자동으로 다시 읽습니다.", "The Ethereum nodes aren't answering, so the balances couldn't be read. The page tries again by itself.")} <UpdateButton ko={lang === "ko"} action={update} /></Failed>;
  }
  const price = await ethPrice(block).catch(() => null);

  // 남은 양 ÷ 속도. 24시간과 7일 평균이 서로 많이 달라 하나로 줄이지 않고 범위로 보인다.
  const left = [h.day, h.week / 7].filter((v) => v < MOVED).map((v) => Math.max(1, Math.round(h.total / -v))).sort((a, b) => a - b);
  const range = !left.length ? "—" : left[0] === left[left.length - 1] ? `${left[0]}` : `${left[0]}${lang === "ko" ? "~" : "–"}${left[left.length - 1]}`;

  const points = [...HISTORY, ...days].filter((d) => d.date >= T0).map((d) => ({ date: d.date, eth: d.eth }));

  return (
    <>
      <div className={s.asof}>
        <span>{t(`${kstTime(h.at)} (한국 시간) 기준 · 블록 ${n0(block)} · 약 5분마다 새로 읽습니다`, `As of ${kstTime(h.at)} KST · block ${n0(block)} · re-read about every 5 minutes`)}</span>
        <UpdateButton ko={lang === "ko"} action={update} />
      </div>
      <div className={s.tiles}>
        <div className="kpi">
          <div className="label">{t("지금 남은 ETH", "ETH left now")}</div>
          <div className="value">{n0(h.total)}</div>
          <div className={s.under}>{price ? t(`약 ${usd(h.total * price, lang)} · 1 ETH ${n0(price)}달러`, `About ${usd(h.total * price, lang)} · 1 ETH $${n0(price)}`) : t("가격을 읽지 못했습니다", "Price unavailable")}</div>
        </div>
        <div className="kpi">
          <div className="label">{t("24시간 변화", "Change in 24 hours")}</div>
          <div className="value">{signed(h.day)}</div>
          <div className={s.under}>{price && h.day < MOVED ? t(`약 ${usd(-h.day * price, lang)}어치`, `About ${usd(-h.day * price, lang)}`) : " "}</div>
        </div>
        <div className="kpi">
          <div className="label">{t("7일 변화", "Change in 7 days")}</div>
          <div className="value">{signed(h.week)}</div>
          <div className={s.under}>{t(`하루 평균 ${signed(h.week / 7)}`, `${signed(h.week / 7)} a day on average`)}</div>
        </div>
        <div className="kpi">
          <div className="label">{t("이 속도라면 다 빠지기까지", "At this pace, empty in")}</div>
          <div className="value">{range === "—" ? range : t(`${range}일`, `${range} days`)}</div>
          <div className={s.under}>{t("24시간 속도와 7일 평균으로 나눈 단순 계산", "Simple division by the 24-hour and 7-day pace")}</div>
        </div>
      </div>

      <Remaining lang={lang} h={h} price={price} />

      <section className="panel">
        <h2>{t("날마다 얼마나 빠졌나", "How much goes out each day")}</h2>
        <TrackerChart ko={lang === "ko"} points={points} now={{ at: h.at, date: kstDate(h.at), eth: h.total }} />
      </section>

      <Wallets lang={lang} wallets={h.wallets} block={block} all={all} />

      <Suspense fallback={<Failed>{t("보낸 거래를 불러오는 중입니다.", "Loading the transactions.")}</Failed>}>
        <Moves lang={lang} block={block} wallets={h.wallets} />
      </Suspense>
    </>
  );
}

/** 남은 양을 한 표로 정리한다 (jay, 2026-12-15: "현재 남아 있을 것으로 추정되는 탈취된 이더리엄 갯수는 몇개야 … 정리해서 해당 페이지에 넣어줄래"). */
function Remaining({ lang, h, price }: { lang: Lang; h: Holdings; price: number | null }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const add = (split: boolean, k: "now" | "day" | "week") => h.wallets.reduce((x, w) => x + (!!w.from === split ? w[k] : 0), 0);
  const state = (split: boolean) =>
    add(split, "day") < MOVED ? t(`24시간 동안 ${signed(add(split, "day"))}`, `${signed(add(split, "day"))} in 24 hours`)
    : add(split, "week") < MOVED ? t(`7일 동안 ${signed(add(split, "week"))}`, `${signed(add(split, "week"))} in 7 days`)
    : t("7일째 그대로", "Still for 7 days");
  const high = Math.round((h.total + ARKHAM_EXTRA) / 1000) * 1000;
  const worth = (x: number) => (price ? t(`약 ${usd(x * price, lang)}`, `About ${usd(x * price, lang)}`) : "—");
  return (
    <section className="panel">
      <h2>{t("지금 얼마나 남았나", "How much is left")}</h2>
      <p className={s.note}>
        {t(
          `확인된 것만 ${n0(h.total)} ETH, 크게 잡으면 약 ${n0(high)} ETH입니다. 확인된 양은 가장 많았던 11월 초(${n0(PEAK)} ETH)의 ${Math.round((h.total / PEAK) * 100)}%입니다.`,
          `${n0(h.total)} ETH confirmed, or about ${n0(high)} on the high estimate. The confirmed amount is ${Math.round((h.total / PEAK) * 100)}% of the early-November peak (${n0(PEAK)} ETH).`,
        )}
      </p>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            <tr><th>{t("어디에 있나", "Where it is")}</th><th className={s.num}>ETH</th><th>{t("움직임 · 금액", "Movement · value")}</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>{t("나눠 담은 새 지갑", "New wallets it was split into")}<span className={s.under}>{t("FBI 목록의 큰 지갑에서 옮겨 온 돈이고, 한 지갑씩 차례로 비워집니다", "Moved from big wallets on the FBI list, and emptied one after another")}</span></td>
              <td className={s.num}>{n0(add(true, "now"))}</td>
              <td>{state(true)}</td>
            </tr>
            <tr>
              <td>{t("FBI 목록에 있는 지갑", "Wallets on the FBI list")}<span className={s.under}>{t("언제 나올지, 나오기는 할지 알 수 없습니다", "Nobody can say when, or if, it will move")}</span></td>
              <td className={s.num}>{n0(add(false, "now"))}</td>
              <td>{state(false)}</td>
            </tr>
            <tr>
              <td><b>{t("확인된 합계", "Confirmed total")}</b></td>
              <td className={s.num}><b>{n0(h.total)}</b></td>
              <td>{worth(h.total)}</td>
            </tr>
            <tr>
              <td>{t("Lookonchain이 더 세는 양", "Extra counted by Lookonchain")}<span className={s.under}>{t("11월 17일과 12월 15일의 차이가 거의 같아서, 이 목록에 없는 지갑에 그대로 있는 양으로 봅니다", "The gap was nearly the same on November 17 and December 15, so it is probably sitting still in wallets missing from this list")}</span></td>
              <td className={s.num}>{t("약 ", "~")}{n0(ARKHAM_EXTRA)}</td>
              <td>{t("추정", "Estimate")}</td>
            </tr>
            <tr>
              <td><b>{t("크게 잡은 합계", "High estimate")}</b></td>
              <td className={s.num}><b>{t("약 ", "~")}{n0(high)}</b></td>
              <td>{worth(high)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className={s.note} style={{ marginTop: 10 }}>
        {t(
          `${n0(PEAK)} ETH가 전부 ETH로 털린 것은 아닙니다. 바이낸스에서 ETH 그대로 빠져나간 것은 200,630 ETH이고, 나머지에는 훔친 USDT로 산 약 122,300 ETH와 Aave에서 빌린 약 19,760 ETH가 들어 있습니다(TRM Labs). 그래서 남은 ETH 가운데 얼마가 처음부터 ETH였는지는 나눌 수 없습니다.`,
          `Not all of the ${n0(PEAK)} ETH was stolen as ETH. 200,630 ETH left Binance as ETH; the rest includes about 122,300 ETH bought with stolen USDT and about 19,760 ETH borrowed on Aave (TRM Labs). So there is no way to say how much of what is left was ETH from the start.`,
        )}
      </p>
    </section>
  );
}

function Wallets({ lang, wallets, block, all }: { lang: Lang; wallets: WalletRow[]; block: number; all: boolean }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const rank = (w: WalletRow) => (w.day < MOVED ? 0 : 1);
  const shown = wallets.filter((w) => w.now >= 1000 || w.day < MOVED).sort((a, b) => rank(a) - rank(b) || b.now - a.now).slice(0, 15);
  const rest = wallets.filter((w) => !shown.includes(w) && w.now >= 1);
  const add = (k: "now" | "day" | "week") => rest.reduce((x, w) => x + w[k], 0);
  return (
    <section className="panel">
      <h2>{t("어느 지갑에 남아 있나", "Which wallets still hold it")}</h2>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            <tr><th>{t("지갑", "Wallet")}</th><th className={s.num}>{t("남은 ETH", "ETH left")}</th><th className={s.num}>{t("24시간 / 7일", "24 hours / 7 days")}</th></tr>
          </thead>
          <tbody>
            {shown.map((w) => (
              <tr key={w.address}>
                <td>
                  <Address a={w.address} />{" "}
                  <span className={s.chip} data-on={(w.day < MOVED && w.now >= 1) || undefined}>
                    {w.now < 1 ? t("다 비움", "Emptied") : w.day < MOVED ? t("빠지는 중", "Moving out") : w.week < MOVED ? t("이번 주에 움직임", "Moved this week") : t("7일째 그대로", "Still for 7 days")}
                  </span>
                  <span className={s.under}>{w.from ? <>{t("", "Split from ")}<Address a={w.from} />{t("에서 갈라져 나온 지갑", "")}</> : t("FBI 목록에 있는 지갑", "On the FBI list")}</span>
                </td>
                <td className={s.num}>{n0(w.now)}</td>
                <td className={s.num}>{signed(w.day)} / {signed(w.week)}</td>
              </tr>
            ))}
            <tr>
              <td>{t(`1 ETH 이상 남은 다른 지갑 ${n0(rest.length)}개`, `${n0(rest.length)} other wallets with 1 ETH or more`)}</td>
              <td className={s.num}>{n0(add("now"))}</td>
              <td className={s.num}>{signed(add("day"))} / {signed(add("week"))}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Suspense fallback={<p className={s.note} style={{ marginTop: 16 }}>{t("변화 이력을 불러오는 중입니다.", "Loading the change history.")}</p>}>
        <Log lang={lang} block={block} all={all} />
      </Suspense>
    </section>
  );
}

const LATEST = 12; // 펼치지 않아도 보이는 줄 수

/** 잔액이 움직일 때마다 한 줄 (jay, 2026-12-15: "상태가 변경되면 새로운 행을 추가하고 시간도 적어줘 … 최소 간격은 1시간 … 아무일도 없으면 안 써도 되구"). */
async function Log({ lang, block, all }: { lang: Lang; block: number; all: boolean }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  let fresh: Change[] = [], failed = false;
  try {
    fresh = await readChanges(CHANGES_UNTIL, block);
  } catch (e) {
    console.error("[binance-hacker] changes", e);
    failed = true;
  }
  const rows = [...fresh, ...CHANGES];
  const week = rows.filter((c) => c.at > Date.now() / 1000 - 7 * 86_400);
  const shown = all ? rows : week;
  const table = (list: Change[], head: boolean) => (
    <table className={s.table}>
      {head && <thead><tr><th>{t("시각 · 지갑", "Time · wallet")}</th><th className={s.num}>{t("남은 ETH", "ETH left")}</th><th className={s.num}>{t("그 시간의 변화", "Change that hour")}</th></tr></thead>}
      <tbody>
        {list.map((c) => (
          <tr key={`${c.at}-${c.address}`}>
            <td>
              <span className={s.when}>{kstTime(c.at)}</span> <Address a={c.address} />{" "}
              <span className={s.chip} data-on={(c.left >= 1 && c.delta < 0) || undefined}>{c.left < 1 ? t("다 비움", "Emptied") : c.delta < 0 ? t("빠짐", "Moved out") : t("들어옴", "Received")}</span>
            </td>
            <td className={s.num}>{n0(c.left)}</td>
            <td className={s.num}>{signed(c.delta)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div className={s.log} id="log">
      <h3>{t("변화 이력", "Change history")}</h3>
      <p className={s.note}>
        {t(
          "1 ETH 넘게 움직인 시간마다 한 줄씩, 새것부터 적습니다. 같은 지갑이 한 시간 안에 여러 번 움직이면 한 줄로 합치고 마지막 시각(한국 시간)을 씁니다.",
          "One row for each hour in which a wallet moved more than 1 ETH, newest first. Several moves by one wallet within an hour are added up, and the time is the last of them (KST).",
        )}
        {failed && <b> {t(`${kstTime(CHANGES_UNTIL.at)} 뒤의 변화는 지금 읽지 못했습니다.`, `Changes after ${kstTime(CHANGES_UNTIL.at)} couldn't be read just now.`)}</b>}
      </p>
      <div className={s.scroll}>{shown.length ? table(shown.slice(0, LATEST), true) : <p className={s.note}>{t("최근 7일 동안 변화가 없습니다.", "Nothing has moved in the last 7 days.")}</p>}</div>
      {shown.length > LATEST && (
        <details className={s.days} open={all || undefined}>
          <summary>{all ? t(`11월 2일부터 나머지 ${shown.length - LATEST}줄`, `The other ${shown.length - LATEST} rows since November 2`) : t(`최근 7일의 나머지 ${shown.length - LATEST}줄`, `The other ${shown.length - LATEST} rows of the last 7 days`)}</summary>
          <div>{table(shown.slice(LATEST), false)}</div>
        </details>
      )}
      {rows.length > week.length && (
        <p className={s.note} style={{ marginTop: 8 }}>
          <Link href={all ? "?#log" : "?history=all#log"} scroll={false}>{all ? t("최근 7일만 보기", "Show the last 7 days only") : t(`11월 2일부터 전부 보기 (${rows.length}줄)`, `Show everything since November 2 (${rows.length} rows)`)}</Link>
        </p>
      )}
    </div>
  );
}

async function Moves({ lang, block, wallets }: { lang: Lang; block: number; wallets: WalletRow[] }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  let moves;
  try {
    moves = await readMoves(block, wallets);
  } catch (e) {
    console.error("[binance-hacker] moves", e);
    return <Failed>{t("거래 기록을 주는 Blockscout 가 응답하지 않습니다. 잠시 뒤 자동으로 다시 읽습니다.", "Blockscout, which serves the transactions, isn't answering. The page tries again by itself.")}</Failed>;
  }
  const still = Array.from(new Map(moves.filter((m) => !m.inside).map((m) => [m.to, m.left])).values()).reduce((a, b) => a + b, 0);
  return (
    <section className="panel">
      <h2>{t("최근에 보낸 거래", "Latest transactions sent")}</h2>
      {!moves.length ? <p className={s.note}>{t("최근 7일 동안 1 ETH 넘게 보낸 거래가 없습니다.", "No transaction over 1 ETH in the last 7 days.")}</p> : (
        <>
          <p className={s.note}>
            {t(
              `최근 7일에 잔액이 줄어든 지갑이 보낸 거래 가운데 새것 ${moves.length}건입니다. 이 돈을 받은 지갑들에는 지금 모두 ${n0(still)} ETH가 남아 있고, 나머지는 이미 다른 곳으로 옮겨 갔습니다.`,
              `The ${moves.length} newest transactions from wallets that shrank in the last 7 days. The receiving wallets hold ${n0(still)} ETH between them now; the rest has already moved on.`,
            )}
          </p>
          <div className={s.scroll}>
            <table className={s.table}>
              <thead>
                <tr><th>{t("시각 · 보낸 지갑", "Time · sender")}</th><th className={s.num}>ETH</th><th>{t("받은 지갑 · 지금 남은 ETH", "Receiver · ETH there now")}</th></tr>
              </thead>
              <tbody>
                {moves.map((m) => (
                  <tr key={m.hash}>
                    <td><a href={scan("tx", m.hash)} target="_blank" rel="noreferrer">{kstTime(m.at)}</a><span className={s.under}><Address a={m.from} /></span></td>
                    <td className={s.num}>{n1(m.eth)}</td>
                    <td><Address a={m.to} /><span className={s.under}>{m.inside ? t("추적 중인 해커 지갑", "Also a tracked wallet") : m.left >= 1 ? t(`${n0(m.left)} ETH 남음`, `${n0(m.left)} ETH left`) : t("비었음", "Empty")}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

const SOURCES: { href: string; ko: string; en: string }[] = [
  { href: "https://www.fbi.gov/investigate/cyber/alerts/2026/north-korea-responsible-for-6-billion-binance-attack", ko: "FBI 경보, 2026-10-31 (주소 목록)", en: "FBI alert, 2026-10-31 (the address list)" },
  { href: "https://www.trmlabs.com/resources/blog/north-korea-steals-usd-6-36-billion-from-binance-in-the-largest-hack-in-history", ko: "TRM Labs, 2026-10-30", en: "TRM Labs, 2026-10-30" },
  { href: "https://www.justice.gov/opa/pr/justice-department-announces-actions-disrupt-north-koreas-massive-theft-cryptocurrency", ko: "미국 법무부, 2026-11-12", en: "US Department of Justice, 2026-11-12" },
  { href: "https://bitquery.io/investigations/binance-hack", ko: "Bitquery 조사, 2026-12-01 기준", en: "Bitquery's investigation, as of 2026-12-01" },
  { href: "https://www.altcoinbuzz.io/binance-hacker-142-million-eth-thorchain-bitcoin", ko: "Altcoin Buzz가 옮긴 Lookonchain 글, 2026-11-17 (602,402 ETH)", en: "Lookonchain's post via Altcoin Buzz, 2026-11-17 (602,402 ETH)" },
  { href: "https://www.chaincatcher.com/en/article/2313025", ko: "ChainCatcher가 옮긴 Lookonchain 글, 2026-12-15", en: "Lookonchain's post via ChainCatcher, 2026-12-15" },
];

export default function BinanceHackerPage({ searchParams }: { searchParams: { history?: string } }) {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main className="stack-main">
        <AutoRefresh seconds={120} />
        <BackLink lang={lang} href="/live/universe" ko="Markets" en="Markets" />
        <h1>{t("바이낸스 해커 지갑", "Binance hacker wallets")}</h1>
        <p className="sub">
          {t(
            "2026년 10월 29일 무렵 바이낸스에서 60억 달러 넘는 코인이 털렸고, FBI는 북한 소행이라고 발표했습니다. 그 돈이 담긴 이더리움 지갑에서 ETH가 얼마나, 어디로 빠지는지 체인에서 직접 읽어 보여 줍니다.",
            "More than $6 billion in crypto was stolen from Binance around October 29, 2026, and the FBI attributed it to North Korea. This page reads Ethereum directly to show how much ETH is leaving the wallets that hold it, and where it goes.",
          )}
        </p>
        <Suspense fallback={<Failed>{t("이더리움에서 잔액을 읽는 중입니다. 몇 초 걸립니다.", "Reading the balances from Ethereum. This takes a few seconds.")}</Failed>}>
          <Board lang={lang} all={searchParams.history === "all"} />
        </Suspense>
        <section className="panel">
          <h2>{t("숫자를 읽을 때 알아 둘 것", "How to read these numbers")}</h2>
          <ul className={s.notes}>
            <li>{t(
              "빠져나간 ETH가 모두 팔린 것은 아닙니다. 추적 지갑을 떠난 양을 셀 뿐이고, 해커가 아직 알려지지 않은 새 지갑으로 옮겨도 똑같이 줄어듭니다.",
              "ETH that left was not necessarily sold. The page counts what leaves the tracked wallets, and a move to a new wallet nobody has listed yet looks the same.",
            )}</li>
            <li>{t(
              `지갑 ${n0(FBI_WALLETS.length + SPLIT_WALLETS.length)}개만 봅니다. FBI가 공개한 이더리움 주소 ${FBI_WALLETS.length}개와, 거기서 큰돈을 나눠 받은 지갑 ${SPLIT_WALLETS.length}개입니다. 같은 시각(12월 1일 21시)의 합계가 이 목록은 314,909 ETH, Bitquery는 319,800 ETH로 비슷했습니다. Lookonchain은 12월 15일 13:45에 158,872 ETH가 남았다고 했는데, 같은 시각 이 목록은 107,971 ETH였습니다.`,
              `It covers ${n0(FBI_WALLETS.length + SPLIT_WALLETS.length)} wallets: the ${FBI_WALLETS.length} Ethereum addresses the FBI published, and ${SPLIT_WALLETS.length} wallets that received large amounts from them. At the same moment (December 1, 21:00 KST) this list held 314,909 ETH and Bitquery counted 319,800. Lookonchain counted 158,872 ETH left on December 15 at 13:45 KST, when this list held 107,971.`,
            )}</li>
            <li>{t("비트코인과 토큰, 다른 체인에 있는 돈은 세지 않습니다.", "Bitcoin, tokens and funds on other chains are not counted.")}</li>
            <li>{t("정보일 뿐 투자 조언이 아닙니다.", "This is information, not investment advice.")}</li>
          </ul>
          <p className={s.note}>
            {t("출처: ", "Sources: ")}
            {SOURCES.map((x, i) => <span key={x.href}>{i > 0 && " · "}<a href={x.href} target="_blank" rel="noreferrer">{t(x.ko, x.en)}</a></span>)}
            {t(" · 잔액은 공개 이더리움 노드, 거래는 Blockscout, 가격은 CoinGecko", " · balances from public Ethereum nodes, transactions from Blockscout, price from CoinGecko")}
          </p>
        </section>
      </main>
    </>
  );
}
