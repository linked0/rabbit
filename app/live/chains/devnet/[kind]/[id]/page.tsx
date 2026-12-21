import Link from "next/link";
import { notFound } from "next/navigation";
import { BlockNotFoundError, TransactionNotFoundError, formatEther, formatGwei, type Address, type Hash } from "viem";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { DEVNET_PAGES, devnetPage } from "@/lib/devnet-public";
import { devnetRead } from "@/lib/devnet";
import ServicePage from "../../../../_sepolia/ServicePage";
import s from "../../../../_sepolia/ui.module.css";
import Search from "../../Search";

// 데브넷의 블록, 트랜잭션, 주소 하나 (2026-12-20). 예전에는 다른 주소의 탐색기로 보냈다.
export const metadata = { title: "Jayverse Devnet" };
export const dynamic = "force-dynamic";

type Tx = { hash: Hash; from: Address; to: Address | null; value: bigint };
type Row = [label: Bi, value: React.ReactNode];
type View = { title: Bi; rows: Row[]; txs?: Tx[]; none?: Bi };

const To = ({ kind, id }: { kind: "block" | "tx" | "address"; id: string | bigint }) => <Link href={`${DEVNET_PAGES}/${kind}/${id}`} className={s.mono}>{String(id)}</Link>;
const eth = (v: bigint) => `${formatEther(v)} ETH`;
const when = (sec: bigint) => `${new Date(Number(sec) * 1000).toISOString().slice(0, 19).replace("T", " ")} UTC`;

async function block(id: string): Promise<View> {
  const b = await devnetRead.getBlock({ blockNumber: BigInt(id), includeTransactions: true });
  const n = b.number!;
  return {
    title: bi(`Block ${n}`, `블록 ${n}`),
    rows: [
      [bi("Time", "시각"), when(b.timestamp)],
      [bi("Hash", "해시"), b.hash],
      [bi("Gas used", "쓴 가스"), b.gasUsed.toLocaleString()],
      [bi("Next to it", "앞뒤 블록"), <>{n > 0n && <To kind="block" id={n - 1n} />} · <To kind="block" id={n + 1n} /></>],
    ],
    txs: b.transactions,
    none: bi("No transactions in this block. The devnet makes a block every 12 seconds even when nothing happens.", "이 블록에는 트랜잭션이 없습니다. 데브넷은 아무 일이 없어도 12초마다 블록을 만듭니다."),
  };
}

async function tx(hash: Hash): Promise<View> {
  const [x, r] = await Promise.all([devnetRead.getTransaction({ hash }), devnetRead.getTransactionReceipt({ hash }).catch(() => null)]);
  return {
    title: bi("Transaction", "트랜잭션"),
    rows: [
      [bi("Hash", "해시"), hash],
      [bi("Result", "결과"), !r ? <Say b={bi("Waiting for a block", "블록을 기다리는 중")} /> : r.status === "success" ? <span className={s.okText}><Say b={bi("Succeeded", "성공")} /></span> : <span className={s.badText}><Say b={bi("Reverted", "되돌려짐")} /></span>],
      ...(x.blockNumber === null ? [] : [[bi("Block", "블록"), <To key="b" kind="block" id={x.blockNumber} />] as Row]),
      [bi("From", "보낸 주소"), <To key="f" kind="address" id={x.from} />],
      x.to ? [bi("To", "받은 주소"), <To key="t" kind="address" id={x.to} />] : [bi("Contract it made", "만든 컨트랙트"), r?.contractAddress ? <To key="c" kind="address" id={r.contractAddress} /> : "—"],
      [bi("Amount", "보낸 양"), eth(x.value)],
      ...(r ? [[bi("Fee", "수수료"), `${eth(r.gasUsed * r.effectiveGasPrice)} (${r.gasUsed.toLocaleString()} gas × ${formatGwei(r.effectiveGasPrice)} gwei)`] as Row, [bi("Events", "이벤트"), String(r.logs.length)] as Row] : []),
      ...(x.input !== "0x" ? [[bi("Function it called", "부른 함수"), x.to ? x.input.slice(0, 10) : "—"] as Row] : []),
    ],
  };
}

async function address(a: Address): Promise<View> {
  const [code, balance, nonce, found] = await Promise.all([
    devnetRead.getCode({ address: a }), devnetRead.getBalance({ address: a }), devnetRead.getTransactionCount({ address: a }),
    // 주소로 거래를 찾는 것은 표준 RPC 에 없다. 노드가 주는 ots_ 조회를 쓰고, 없으면 목록만 뺀다.
    (devnetRead.request as (r: { method: string; params: unknown[] }) => Promise<unknown>)({ method: "ots_searchTransactionsBefore", params: [a, 0, 20] }).catch(() => null),
  ]);
  const txs = (found as { txs?: { hash: Hash; from: Address; to: Address | null; value: string }[] } | null)?.txs;
  return {
    title: bi("Address", "주소"),
    rows: [
      [bi("Address", "주소"), a],
      [bi("Kind", "종류"), <Say key="k" b={!code ? bi("An account with a key", "키로 쓰는 계정") : code.startsWith("0xef0100") ? bi("An account that runs a contract's code (EIP-7702)", "컨트랙트 코드로 움직이는 계정 (EIP-7702)") : bi("A contract", "컨트랙트")} />],
      [bi("Balance", "잔고"), eth(balance)],
      [bi("Transactions it sent", "보낸 트랜잭션 수"), String(nonce)],
    ],
    txs: txs?.map((x) => ({ ...x, value: BigInt(x.value) })),
    none: bi("No transactions found for this address.", "이 주소의 트랜잭션을 찾지 못했습니다."),
  };
}

function Say({ b }: { b: Bi }) {
  return <>{pick(getLang(), b.ko, b.en)}</>;
}

export default async function DevnetOne({ params: { kind, id } }: { params: { kind: string; id: string } }) {
  const lang = getLang();
  if (devnetPage(id) !== `${DEVNET_PAGES}/${kind}/${id}`) notFound(); // 종류와 값이 맞지 않는 주소
  let view: View | null = null, missing = false;
  try {
    view = await (kind === "block" ? block(id) : kind === "tx" ? tx(id as Hash) : address(id as Address));
  } catch (e) {
    missing = e instanceof BlockNotFoundError || e instanceof TransactionNotFoundError;
  }
  return (
    <ServicePage
      title={view?.title ?? bi("Look up the devnet", "데브넷 찾아보기")}
      sub={bi("On the Jayverse devnet, chain 313370. Everything here is test money.", "Jayverse 데브넷(체인 313370)입니다. 여기 있는 것은 모두 시험용입니다.")}
      back={{ href: "/live/chains", label: bi("Chains", "체인") }}
    >
      <Search lang={lang} />
      {!view && (
        <p role="alert">{missing
          ? pick(lang, "데브넷에 없습니다. 체인을 초기화하면 예전 기록은 사라집니다.", "It isn't on the devnet. Older records disappear when the chain is reset.")
          : pick(lang, "데브넷이 응답하지 않습니다. 잠시 뒤 다시 열어 주세요.", "The devnet isn't answering. Try again in a moment.")}</p>
      )}
      {view && (
        <div className={`panel ${s.root}`}>
          {view.rows.map(([label, value]) => <div key={label.en} className={s.kv}><span><Say b={label} /></span><span>{value}</span></div>)}
        </div>
      )}
      {view?.none && (
        <section className="panel" style={{ marginTop: 14 }}>
          <h2 style={{ marginTop: 0, fontSize: 16 }}>{pick(lang, "트랜잭션", "Transactions")}</h2>
          {view.txs?.length ? (
            <ul className={s.log}>
              {view.txs.map((x) => (
                <li key={x.hash}>
                  <To kind="tx" id={x.hash} />
                  <div className={s.fine} style={{ margin: 0 }}>{x.from} → {x.to ?? pick(lang, "새 컨트랙트", "a new contract")} · {eth(x.value)}</div>
                </li>
              ))}
            </ul>
          ) : <p className={s.fine} style={{ margin: 0 }}><Say b={view.none} /></p>}
        </section>
      )}
    </ServicePage>
  );
}
