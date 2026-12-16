import { NextRequest, NextResponse } from "next/server";
import { isAddress } from "viem";
import { readStore } from "@/lib/store-chain";

// 스토어의 지금 가격·재고와, `?buyer=` 를 주면 그 주소의 아이템과 jUSD. 읽기 전용 공개 라우트 — /store 가 쓴다.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const buyer = req.nextUrl.searchParams.get("buyer");
  if (buyer && !isAddress(buyer)) return NextResponse.json({ error: "buyer must be an address" }, { status: 400 });
  return NextResponse.json(await readStore(buyer ? (buyer as `0x${string}`) : undefined));
}
