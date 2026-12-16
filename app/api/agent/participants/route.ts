import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createPublicClient, formatEther, type Address } from "viem";
import { freshHttp } from "@/lib/store-rpc";
import { privateKeyToAccount } from "viem/accounts";
import { agentAddress } from "@/lib/agent-wallet";
import { readStore } from "@/lib/store-chain";
import { toJusd } from "@/lib/store-pay";

export const dynamic = "force-dynamic";

// J2 — 참여자 잔고 (jay, 2026-09-02). 세 역할이 한 화면에 없으면 "돈이 어디 있지"가
// 매번 cast 조회가 된다: store(돈을 받는 스토어), user(위임하는 소유자), agent.
// 주소의 출처는 각자 다르다 — store 는 스토어 모듈이, user 는 .env 의
// USER_PRIVATE_KEY(없으면 브라우저의 지갑)가, agent 는 이 서버가 안다.
//
// jUSD 는 **스토어가 받는** jUSD 다(2026-12-15, ST4). Verex 의 jUSD 는 다른 컨트랙트라 스토어에서 쓸 수 없다. 예전의 operator(verex 배포자) 줄은 스토어와 상관이 없어서 store 로 바꿨다.

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // 사용자 주소의 출처는 둘이고 env 가 이긴다 (jay, 2026-09-02): USER_PRIVATE_KEY 가
  // 설정돼 있으면 지갑을 연결하기 전에도 잔고와 펀딩 버튼이 살아 있어야 한다.
  const fromEnv = process.env.USER_PRIVATE_KEY?.trim();
  let userAddr: Address | null = null;
  if (fromEnv) {
    try {
      userAddr = privateKeyToAccount(fromEnv as `0x${string}`).address;
    } catch {
      // 잘못 붙여넣은 키는 조용히 무시하지 않는다 — user 행이 왜 비었는지 말해야 한다.
      return NextResponse.json({ error: "USER_PRIVATE_KEY is set but not a valid 0x… private key" }, { status: 500 });
    }
  }
  const owner = userAddr ?? (new URL(req.url).searchParams.get("owner") as Address | null);

  try {
    const shop = await readStore();
    const pub = createPublicClient({ transport: freshHttp(RPC) });
    const chainId = await pub.getChainId();

    const balancesOf = async (address: Address) => {
      const eth = await pub.getBalance({ address }).then((v) => Number(formatEther(v))).catch(() => null);
      const v = shop.ok ? await readStore(address) : null;
      return { eth, jusd: v?.ok && v.buyer ? toJusd(v.buyer.jusd) : null };
    };

    const rows: { role: string; address: Address | null; eth: number | null; jusd: number | null }[] = [];
    rows.push(
      shop.ok
        ? { role: "store", address: shop.store, ...(await balancesOf(shop.store)) }
        : { role: "store", address: null, eth: null, jusd: null },
    );
    rows.push(owner ? { role: "user", address: owner, ...(await balancesOf(owner)) } : { role: "user", address: null, eth: null, jusd: null });
    rows.push({ role: "agent", address: agentAddress(), ...(await balancesOf(agentAddress())) });

    return NextResponse.json({ chainId, rows });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e);
    return NextResponse.json({ error: `participants failed: ${message}` }, { status: 500 });
  }
}
