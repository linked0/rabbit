import { NextRequest, NextResponse } from "next/server";
import { erc20Abi, getAddress, isAddress, isHash, isHex, parseEther, parseTransaction, recoverTransactionAddress, type Address, type Hex, type TransactionSerialized } from "viem";
import { clientIp, ipPrefix } from "@/lib/client-ip";
import { DEVNET_CHAIN_ID, devnetRead } from "@/lib/devnet";
import { balances, funderKey, jyveAddress, passOn, paysBill, shown, tillOf } from "@/lib/town-money";
import { mealOf } from "@/app/live/town/menu";

export const dynamic = "force-dynamic";

// 카페에서 JYVE 로 값을 낸다 (jay, 2026-12-27: "처음으로 카페에서 돈이 지불되는 구조로 해줘", "메뉴를 선택하는 순간 돈이 자동적으로 에이전트 배로 들어가는 식").
// 제이스퀘어에서 돈이 실제로 지불되는 첫 자리다. Jayverse devnet(313370)의 시험용 토큰이라 진짜 돈은 아니다.
//
//   GET  ?address=0x…&item=latte%2Bcroissant   → 계산서: 어느 토큰을 어디로 얼마나, 그리고 서명에 필요한 번호와 가스. 모자라면 enough: false.
//   POST { item, raw }             → 방문자의 브라우저가 서명한 송금을 devnet 에 전하고, 블록에 들어갈 때까지 기다린다.
//   POST { item, hash }            → Jayverse Wallet 이 직접 보낸 송금을 확인만 한다.
//
// 키는 방문자의 것이고 여기로 오지 않는다. 서버는 고른 음료와 케이크의 값만큼 로봇의 지갑으로 가는 JYVE 송금만 전한다 (paysBill).

const PER_IP_MINUTE = 20;
const byIp = new Map<string, number[]>();
const no = (error: string, status: number, more = {}) => NextResponse.json({ error, ...more }, { status });

/** What the café asks for `item`, or null while the devnet isn't there or nobody is set up to take the money. */
async function billOf(price: number) {
  const key = funderKey(), token = key && (await jyveAddress());
  return key && token ? { token, till: tillOf(key), price } : null;
}

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") ?? "", item = mealOf(req.nextUrl.searchParams.get("item"));
  if (!isAddress(address) || !item) return no("bad_request", 400);
  try {
    const bill = await billOf(item.price), from = getAddress(address);
    if (!bill) return no("devnet_off", 503);
    const [has, fees, nonce] = await Promise.all([balances(from, bill.token), devnetRead.estimateFeesPerGas(), devnetRead.getTransactionCount({ address: from, blockTag: "pending" })]);
    const amount = parseEther(String(item.price)), out = { chainId: DEVNET_CHAIN_ID, ...bill, ...shown(has) };
    if (has.jyve < amount) return NextResponse.json({ ...out, enough: false });
    const gas = ((await devnetRead.estimateContractGas({ account: from, address: bill.token, abi: erc20Abi, functionName: "transfer", args: [bill.till, amount] })) * 13n) / 10n;
    return NextResponse.json({ ...out, enough: has.eth >= gas * fees.maxFeePerGas, nonce, gas: String(gas), maxFeePerGas: String(fees.maxFeePerGas), maxPriorityFeePerGas: String(fees.maxPriorityFeePerGas) });
  } catch {
    return no("devnet_off", 503);
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { item?: string; raw?: string; hash?: string } | null, item = mealOf(body?.item);
  if (!item || !(isHex(body?.raw) || isHash(body?.hash ?? ""))) return no("bad_request", 400);
  const now = Date.now(), ip = ipPrefix(clientIp(req)), recent = (byIp.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_IP_MINUTE) return no("too_often", 429);
  recent.push(now); byIp.set(ip, recent);

  let hash = isHex(body!.raw) ? undefined : (body!.hash as Hex), from: Address | undefined;
  try {
    const bill = await billOf(item.price);
    if (!bill) return no("devnet_off", 503);
    if (isHex(body!.raw)) {
      const raw = body!.raw as TransactionSerialized;
      let tx; try { tx = parseTransaction(raw); from = await recoverTransactionAddress({ serializedTransaction: raw as never }); } catch { return no("not_the_bill", 400); }
      if (!paysBill(tx, bill)) return no("not_the_bill", 400);
      hash = await passOn(raw);
    }
    const r = await devnetRead.waitForTransactionReceipt({ hash: hash!, timeout: 30_000, pollingInterval: 400 });
    if (!from) {
      const tx = await devnetRead.getTransaction({ hash: hash! });
      if (!paysBill({ chainId: DEVNET_CHAIN_ID, to: tx.to, value: tx.value, data: tx.input }, bill)) return no("not_the_bill", 400);
      from = tx.from;
    }
    if (r.status !== "success") return no("reverted", 502, { hash });
    return NextResponse.json({ ok: true, hash, paid: item.price, till: bill.till, ...shown(await balances(from, bill.token)) });
  } catch (e) {
    console.error("town pay failed:", e instanceof Error ? e.message.split("\n")[0] : e);
    return hash ? no("unconfirmed", 504, { hash }) : no("failed", 502); // 이미 보낸 뒤라면 나갔는지 아직 모르는 것이다. 실패했다고 말하지 않는다
  }
}
