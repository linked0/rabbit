import { NextRequest, NextResponse } from "next/server";
import { createWalletClient, encodeFunctionData, erc20Abi, parseAbi, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { auth, isOwnerEmail } from "@/auth";
import { prisma } from "@/lib/db";
import { isLoopbackUrl } from "@/lib/agent-move-ask";
import type { ScenarioHelper } from "@/lib/agent-test-scenarios";
import { agentAddress } from "@/lib/agent-wallet";
import { brief, parseStoredMandate, publicClientFor, simulateMandateCall } from "@/lib/delegation";
import { readStore } from "@/lib/store-chain";
import { CARROT, JUSD_DECIMALS, type StoreView } from "@/lib/store-items";
import { simulatePurchase } from "@/lib/store-pay";
import { freshHttp } from "@/lib/store-rpc";

export const dynamic = "force-dynamic";

// POST /api/agent/scenario { do } — 시나리오 패널의 도우미 버튼 (2026-12-16, 스토어 ST6).
//   • startSale · endSale · sellOut · restock: 스토어 주인(anvil #0)으로 황금 당근의 가격이나 재고를 바꾼다.
//   • tryPurchase · tryTransfer: 에이전트가 할 호출을 **보내지 않고** 체인에 물어보기만 하고, 체인의 답을 그대로 돌려준다.
//
// 소유자만 쓸 수 있고, 체인이 이 기계에 있을 때만 돈다. 공유 체인의 가게를 버튼 하나로 바꾸면 안 된다.

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";
const KEEPER_ABI = parseAbi([
  "function owner() view returns (address)",
  "function setPrice(uint256 id, uint128 price)",
  "function setItem(uint256 id, uint128 price, uint64 stock, bool active)",
]);

type Shop = Extract<StoreView, { ok: true }>;

/** 화면에 그대로 보여 줄 거절. */
class No extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const jusd = (x: string) => parseUnits(x, JUSD_DECIMALS);

/** 스토어 주인으로 가격이나 재고를 바꾸고, 블록에 들어갈 때까지 기다린다. */
async function asKeeper(shop: Shop, change: { price: string } | { stock: number }) {
  const key = process.env.ANVIL_FIRST_PRIVATE_KEY?.trim();
  if (!key) throw new No(503, "ANVIL_FIRST_PRIVATE_KEY is not set (.env §17), so nothing can act as the Store's owner");
  const account = privateKeyToAccount(key as `0x${string}`);
  const pub = publicClientFor(shop.chainId);
  const at = { address: shop.store, abi: KEEPER_ABI } as const;
  const owner = await pub.readContract({ ...at, functionName: "owner" });
  if (owner !== account.address) throw new No(409, `the Store belongs to ${owner}, not to the account in ANVIL_FIRST_PRIVATE_KEY`);

  const id = BigInt(CARROT.id);
  const wallet = createWalletClient({ account, chain: pub.chain, transport: freshHttp(RPC) });
  const hash =
    "price" in change
      ? await wallet.writeContract({ ...at, functionName: "setPrice", args: [id, jusd(change.price)] })
      : await wallet.writeContract({ ...at, functionName: "setItem", args: [id, BigInt(shop.price), BigInt(change.stock), true] });
  const { status } = await pub.waitForTransactionReceipt({ hash });
  if (status !== "success") throw new No(502, `the chain reverted the change (${hash})`);
}

/** 가장 최근 위임으로 물어본다. **이미 끈 위임도** 쓴다: 끈 뒤에 체인이 정말 거절하는지 보려는 것이다. */
async function askChain(shop: Shop, what: "tryPurchase" | "tryTransfer") {
  const agent = agentAddress();
  const mandate = await prisma.mandate.findFirst({ where: { agent }, orderBy: { createdAt: "desc" } });
  const stored = parseStoredMandate(mandate?.delegation);
  if (!mandate?.store || stored?.kind !== "signed-delegation") throw new No(400, "no Store mandate yet — grant one first");

  if (what === "tryTransfer") {
    const callData = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [agent, jusd("1")] });
    return simulateMandateCall(stored.delegation, { target: shop.token, callData });
  }
  const rule = await prisma.agentRule.findFirst({ where: { mandateId: mandate.id, itemId: CARROT.id }, orderBy: { createdAt: "desc" } });
  if (!rule) throw new No(400, "this mandate has no rule — add one first");
  return simulatePurchase({
    mandate: stored.delegation, store: shop.store, itemId: CARROT.id,
    quantity: rule.quantity ?? 1, maxPrice: jusd(Number(rule.threshold).toFixed(JUSD_DECIMALS)),
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isOwnerEmail(session.user.email)) return NextResponse.json({ error: "owner only" }, { status: 403 });
  if (!isLoopbackUrl(RPC)) return NextResponse.json({ error: "this helper only runs against a chain on this machine" }, { status: 403 });

  const what = ((await req.json().catch(() => null)) as { do?: ScenarioHelper } | null)?.do;
  try {
    const shop = await readStore();
    if (!shop.ok) throw new No(503, `the Store can't be read: ${shop.reason}`);
    switch (what) {
      case "tryPurchase":
      case "tryTransfer": {
        const r = await askChain(shop, what);
        return NextResponse.json({ refused: r.ok ? null : r.reason });
      }
      case "startSale": await asKeeper(shop, { price: CARROT.salePrice }); break;
      case "endSale": await asKeeper(shop, { price: CARROT.regularPrice }); break;
      case "sellOut": await asKeeper(shop, { stock: 0 }); break;
      case "restock": await asKeeper(shop, { stock: CARROT.openingStock }); break;
      default: throw new No(400, "unknown helper");
    }
    const now = await readStore();
    if (!now.ok) throw new No(503, `the change went through, but the Store can't be read back: ${now.reason}`);
    return NextResponse.json({ before: { price: shop.price, stock: shop.stock }, now: { price: now.price, stock: now.stock } });
  } catch (e) {
    if (e instanceof No) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[agent/scenario]", brief(e)); // brief: viem 의 긴 메시지에는 RPC 주소가 들어 있다
    return NextResponse.json({ error: `that didn't work: ${brief(e)}` }, { status: 502 });
  }
}
