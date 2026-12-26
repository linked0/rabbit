import { NextRequest, NextResponse } from "next/server";
import { createWalletClient, defineChain, erc20Abi, formatEther, getAddress, http, isAddress, parseEther, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { clientIp, ipPrefix } from "@/lib/client-ip";
import { DEVNET_CHAIN_ID, DEVNET_RPC, devnetRead, fetchRegistry, fetchStatus } from "@/lib/devnet";

export const dynamic = "force-dynamic";

// J-Town 의 토끼가 주는 JYVE (jay, 2026-12-26: "새로운 사용자가 오면 새로운 월릿을 사용해서 레빗을 통해서 펀딩을 받을 수 있도록",
// "레빗 앞으로 갔을 때 … 새로운 자이브 토큰 펀딩 해줘"). Jayverse devnet(313370) 에서만 준다. 거기 토큰은 시험용이라 값이 없다.
//
//   GET  ?address=0x…  → 그 주소의 devnet ETH 와 JYVE.
//   POST { address }   → JYVE 1,000 을 보낸다. 가스로 쓸 ETH 가 모자라면 0.05 ETH 도 같이 보낸다.
//
// 주는 쪽은 devnet 에서 JYVE 를 배포한 계정이다(Anvil #0, 키가 공개된 시험용 계정). 키는 TOWN_FUNDER_KEY, 없으면
// ANVIL_FIRST_PRIVATE_KEY 에서 읽는다. 로그인 없이 누구나 부를 수 있으므로 한 번에 주는 양, 이미 가진 양, IP 와 주소마다 횟수를 막는다.

const GIFT = parseEther("1000");
const ENOUGH = parseEther("5000"); // 이만큼 있으면 더 주지 않는다
const GAS = parseEther("0.05"), LOW_GAS = parseEther("0.01");
const PER_IP_HOUR = 6, ADDRESS_GAP_MS = 5 * 60_000;

const byIp = new Map<string, number[]>();
const byAddress = new Map<string, number>();

const devnet = defineChain({
  id: DEVNET_CHAIN_ID,
  name: "Jayverse Devnet",
  nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [DEVNET_RPC] } },
});

/** The JYVE contract on the devnet, from its Registry: the address changes when the devnet is reset. */
async function jyveAddress(): Promise<Address | null> {
  const status = await fetchStatus();
  const registry = status.registry?.registry;
  if (!registry || !isAddress(registry)) return null;
  const { book } = await fetchRegistry(registry as Address, ["JYVE"]);
  return book.JYVE ?? null;
}

async function balances(who: Address, jyve: Address) {
  const [eth, tokens] = await Promise.all([
    devnetRead.getBalance({ address: who }),
    devnetRead.readContract({ address: jyve, abi: erc20Abi, functionName: "balanceOf", args: [who] }),
  ]);
  return { eth, jyve: tokens };
}

const shown = (b: { eth: bigint; jyve: bigint }) => ({ eth: formatEther(b.eth), jyve: formatEther(b.jyve) });

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") ?? "";
  if (!isAddress(address)) return NextResponse.json({ error: "address must be an address" }, { status: 400 });
  try {
    const jyve = await jyveAddress();
    if (!jyve) return NextResponse.json({ error: "devnet_off" }, { status: 503 });
    return NextResponse.json({ chainId: DEVNET_CHAIN_ID, token: jyve, ...shown(await balances(getAddress(address), jyve)) });
  } catch {
    return NextResponse.json({ error: "devnet_off" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { address?: string } | null;
  if (!body?.address || !isAddress(body.address)) return NextResponse.json({ error: "address must be an address" }, { status: 400 });
  const to = getAddress(body.address);

  const now = Date.now(), ip = ipPrefix(clientIp(req));
  const recent = (byIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_IP_HOUR) return NextResponse.json({ error: "too_often" }, { status: 429 });
  if (now - (byAddress.get(to) ?? 0) < ADDRESS_GAP_MS) return NextResponse.json({ error: "too_soon" }, { status: 429 });

  const key = (process.env.TOWN_FUNDER_KEY ?? process.env.ANVIL_FIRST_PRIVATE_KEY)?.trim();
  if (!key) return NextResponse.json({ error: "no_funder" }, { status: 503 });

  try {
    const jyve = await jyveAddress();
    if (!jyve) return NextResponse.json({ error: "devnet_off" }, { status: 503 });
    const before = await balances(to, jyve);
    if (before.jyve >= ENOUGH) return NextResponse.json({ error: "enough", ...shown(before) }, { status: 409 });

    recent.push(now); byIp.set(ip, recent); byAddress.set(to, now);
    const funder = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as `0x${string}`);
    const wallet = createWalletClient({ account: funder, chain: devnet, transport: http(DEVNET_RPC, { timeout: 15_000 }) });
    const hashes: `0x${string}`[] = [];
    if (before.eth < LOW_GAS) hashes.push(await wallet.sendTransaction({ to, value: GAS }));
    hashes.push(await wallet.writeContract({ address: jyve, abi: erc20Abi, functionName: "transfer", args: [to, GIFT] }));
    for (const hash of hashes) {
      const r = await devnetRead.waitForTransactionReceipt({ hash, timeout: 30_000 });
      if (r.status !== "success") return NextResponse.json({ error: "reverted", hash }, { status: 502 });
    }
    return NextResponse.json({ ok: true, gave: formatEther(GIFT), gas: before.eth < LOW_GAS, hash: hashes.at(-1), ...shown(await balances(to, jyve)) });
  } catch (e) {
    console.error("town fund failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
