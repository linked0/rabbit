// 방문자의 지갑으로 진짜 Sepolia 에 보내기 (브라우저 전용, 2026-12-20). 지갑을 찾고 연결하는 일은 store-wallet.ts 의 것을 쓴다.
//
// 개발용 로컬 포크는 Sepolia 와 체인 아이디가 같고 같은 컨트랙트를 들고 있다. 그래서 아이디나 코드로는 구별되지 않는다.
// 보내기 전에 얼마 전 블록의 해시를 공개 노드와 견준다. 다르면 지갑이 다른 노드를 보고 있는 것이라 아무것도 보내지 않는다.
import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, custom, type Address, type Hash } from "viem";
import { pick, type Lang } from "./i18n";
import { SEPOLIA, SEPOLIA_RPC, SEPOLIA_SCAN, sepoliaRead } from "./sepolia";
import { Told, explain, type Wallet } from "./store-wallet";

const ID = `0x${SEPOLIA.id.toString(16)}`;

async function switchToSepolia(w: Wallet) {
  if (Number(await w.provider.request({ method: "eth_chainId" })) === SEPOLIA.id) return;
  try {
    await w.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: ID }] });
  } catch (e) {
    if ((e as { code?: number }).code !== 4902) throw e; // 4902 = 지갑이 이 체인을 모른다
    await w.provider.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId: ID, chainName: "Sepolia", nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 }, rpcUrls: [SEPOLIA_RPC], blockExplorerUrls: [SEPOLIA_SCAN] }],
    });
  }
}

/** 지갑이 공개 Sepolia 를 보고 있는지 확인한 뒤 읽고 쓰는 손을 돌려준다. */
export async function openSepolia(w: Wallet, from: Address, lang: Lang) {
  await switchToSepolia(w);
  const at = (await sepoliaRead.getBlockNumber()) - 12n; // 가장 새 블록은 노드마다 조금 다르다
  const [ours, theirs] = await Promise.all([
    sepoliaRead.getBlock({ blockNumber: at }).then((b) => b.hash),
    w.provider.request({ method: "eth_getBlockByNumber", params: [`0x${at.toString(16)}`, false] }).then((b) => (b as { hash?: Hash } | null)?.hash, () => undefined),
  ]);
  if (ours !== theirs)
    throw new Told(pick(lang,
      `지갑의 Sepolia가 공개 Sepolia와 다른 노드를 보고 있어서 아무것도 보내지 않았습니다. 지갑에서 Sepolia의 RPC 주소를 ${SEPOLIA_RPC} 로 바꿔 주세요.`,
      `Your wallet's Sepolia points at a different node from the public Sepolia, so nothing was sent. Set Sepolia's RPC URL to ${SEPOLIA_RPC} in your wallet.`,
    ));
  const transport = custom(w.provider);
  const read = createPublicClient({ chain: SEPOLIA, transport, pollingInterval: 3000 });
  return { read, write: createWalletClient({ account: from, chain: SEPOLIA, transport }) };
}
export type Hands = Awaited<ReturnType<typeof openSepolia>>;

export async function mined(h: Hands, hash: Hash, lang: Lang) {
  const r = await h.read.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Told(pick(lang, "체인이 이 트랜잭션을 되돌렸습니다.", "The chain reverted this transaction."));
  return hash;
}

/** 컨트랙트가 되돌린 이유를 화면의 말로 바꾼다. 목록에 없는 것은 공통 설명으로 넘긴다. */
export function explainWith(e: unknown, lang: Lang, reasons: Record<string, [ko: string, en: string]>): string {
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  const known = r instanceof ContractFunctionRevertedError ? reasons[r.reason ?? r.data?.errorName ?? ""] : undefined;
  return known ? pick(lang, known[0], known[1]) : explain(e, lang);
}
