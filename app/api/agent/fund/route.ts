import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createPublicClient, createWalletClient, defineChain, isAddress, parseEther, type Address } from "viem";
import { freshHttp } from "@/lib/store-rpc";
import { privateKeyToAccount } from "viem/accounts";
import { readStore } from "@/lib/store-chain";
import { JUSD_ABI } from "@/lib/store-items";

export const dynamic = "force-dynamic";

// J2 — 참여자에게 자금 넣기 (jay, 2026-09-02). 두 종류이고 출처가 다르다:
//   • ETH  — `ANVIL_FIRST_PRIVATE_KEY`(anvil #0, .env §17)가 보내는 **진짜 전송**.
//            잔고를 마법으로 고치는 대신 자금 출처를 한 계정으로 명시한다 — 어느
//            체인에서든 그 계정에 돈이 있어야만 동작하고, 로컬 anvil 의 #0 은 늘
//            10,000 ETH 로 시작하므로 로컬에서는 항상 된다.
//   • jUSD — **스토어가 받는** jUSD 를 1000 발행한다(2026-12-15, ST4). 시험용 토큰이라 누구나 발행할 수 있고, 가스는
//            위와 같은 계정이 낸다. 예전의 verex `/faucet` 은 Verex 의 jUSD 라 스토어에서 쓸 수 없다.

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const ETH_TOPUP = parseEther("1");
const JUSD_TOPUP = 1000_000000n; // 6자리

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { to?: string; what?: "eth" | "jusd" } | null;
  if (!body?.to || !isAddress(body.to)) return NextResponse.json({ error: "to must be an address" }, { status: 400 });
  if (body.what !== "eth" && body.what !== "jusd") {
    return NextResponse.json({ error: 'what must be "eth" or "jusd"' }, { status: 400 });
  }
  const to = body.to as Address;

  try {
    const sourceKey = process.env.ANVIL_FIRST_PRIVATE_KEY?.trim();
    if (!sourceKey) {
      return NextResponse.json({ error: "ANVIL_FIRST_PRIVATE_KEY is not set (.env §17) — no fund source" }, { status: 503 });
    }
    const source = privateKeyToAccount(sourceKey as `0x${string}`);
    const pub = createPublicClient({ transport: freshHttp(RPC) });
    const chainId = await pub.getChainId();
    const chain = defineChain({
      id: chainId,
      name: `local-${chainId}`,
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [RPC] } },
    });
    const wallet = createWalletClient({ account: source, chain, transport: freshHttp(RPC) });
    if (body.what === "jusd") {
      const shop = await readStore();
      if (!shop.ok) return NextResponse.json({ error: `the Store can't be read: ${shop.reason}` }, { status: 503 });
      const hash = await wallet.writeContract({ address: shop.token, abi: JUSD_ABI, functionName: "mint", args: [to, JUSD_TOPUP] });
      await pub.waitForTransactionReceipt({ hash });
      return NextResponse.json({ funded: "jusd", address: to, txHash: hash });
    }
    const hash = await wallet.sendTransaction({ to, value: ETH_TOPUP });
    await pub.waitForTransactionReceipt({ hash });
    const after = await pub.getBalance({ address: to });
    return NextResponse.json({ funded: "eth", address: to, from: source.address, txHash: hash, eth: Number(after) / 1e18 });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    return NextResponse.json({ error: `fund failed: ${message}` }, { status: 500 });
  }
}
