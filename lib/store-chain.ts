import { createPublicClient, isAddress, type Address } from "viem";
import { freshHttp } from "./store-rpc";
import { IN_CLOUD } from "./chains";
import { CARROT, JUSD_ABI, STORE_ABI, type StoreView } from "./store-items";

// Jayverse Store 를 체인에서 읽는다 (서버 전용, 읽기만 — 키도 서명도 없다).
// 스토어는 jay 의 맥에서 도는 로컬 포크에만 있다. 배포된 rabbit 에서 ANVIL_RPC_URL 은 데브넷을 가리키므로
// (lib/chains.ts 의 설명) 거기서는 아예 묻지 않는다.
// 주소는 코드에 박지 않고 env 로 받는다. 값은 jayverse-token/addresses.fork.json 의 `store`.
const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

export async function readStore(buyer?: Address): Promise<StoreView> {
  if (IN_CLOUD) return { ok: false, reason: "cloud" };
  const store = process.env.JAYVERSE_STORE_ADDRESS?.trim();
  if (!store || !isAddress(store)) return { ok: false, reason: "unset" };

  const chain = createPublicClient({ transport: freshHttp(RPC, { timeout: 4000, retryCount: 0 }) });
  try {
    // 주소에 코드가 없으면 포크가 초기화된 것이다. 그냥 읽으면 "returned no data" 라는 뜻 모를 에러가 된다.
    if (!(await chain.getCode({ address: store }))) return { ok: false, reason: "missing" };

    const at = { address: store, abi: STORE_ABI } as const;
    const id = BigInt(CARROT.id);
    const [chainId, token, [price, stock, active]] = await Promise.all([
      chain.getChainId(),
      chain.readContract({ ...at, functionName: "token" }),
      chain.readContract({ ...at, functionName: "items", args: [id] }),
    ]);
    const jusd = { address: token, abi: JUSD_ABI } as const;
    const [symbol, mine] = await Promise.all([
      chain.readContract({ ...jusd, functionName: "symbol" }),
      buyer
        ? Promise.all([
            chain.readContract({ ...at, functionName: "balanceOf", args: [buyer, id] }),
            chain.readContract({ ...jusd, functionName: "balanceOf", args: [buyer] }),
            chain.readContract({ ...jusd, functionName: "allowance", args: [buyer, store] }),
            chain.getBalance({ address: buyer }),
          ])
        : null,
    ]);
    return {
      ok: true,
      chainId, store, token, symbol,
      price: price.toString(),
      stock: stock.toString(),
      active,
      buyer: mine && buyer
        ? { address: buyer, carrots: mine[0].toString(), jusd: mine[1].toString(), allowance: mine[2].toString(), hasGas: mine[3] > 0n }
        : null,
    };
  } catch (e) {
    console.error("[store] read", e instanceof Error ? e.name : e); // viem 의 메시지에는 RPC 주소가 들어가므로 이름만 남긴다
    return { ok: false, reason: "unreachable" };
  }
}
