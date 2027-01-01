import { concat, createPublicClient, decodeFunctionData, defineChain, erc20Abi, formatEther, getAddress, http, isAddress, isAddressEqual, keccak256, parseEther, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { DEVNET_CHAIN_ID, DEVNET_RPC, devnetRead, fetchRegistry, fetchStatus } from "./devnet";

// 원더랜드에서 JYVE 가 오가는 두 길이 같이 쓰는 것: 토끼가 주는 길(/api/town/fund)과 카페에서 내는 길(/api/town/pay). 서버에서만 쓴다.
// 모두 Jayverse devnet(313370)의 시험용 토큰이라 값이 없다.

export const townChain = defineChain({
  id: DEVNET_CHAIN_ID,
  name: "Jayverse Devnet",
  nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [DEVNET_RPC] } },
});

/** The JYVE contract on the devnet and the pool that swaps it for jUSD, from the Registry: the addresses change when the devnet is reset. */
export async function townContracts(): Promise<{ jyve: Address | null; pool: Address | null }> {
  const status = await fetchStatus();
  const registry = status.registry?.registry;
  if (!registry || !isAddress(registry)) return { jyve: null, pool: null };
  const { book } = await fetchRegistry(registry as Address, ["JYVE", "Exchange"]);
  return { jyve: book.JYVE ?? null, pool: book.Exchange ?? null };
}
export const jyveAddress = async () => (await townContracts()).jyve;

export async function balances(who: Address, jyve: Address) {
  const [eth, tokens] = await Promise.all([
    devnetRead.getBalance({ address: who }),
    devnetRead.readContract({ address: jyve, abi: erc20Abi, functionName: "balanceOf", args: [who] }),
  ]);
  return { eth, jyve: tokens };
}
export const shown = (b: { eth: bigint; jyve: bigint }) => ({ eth: formatEther(b.eth), jyve: formatEther(b.jyve) });

/** The devnet account that hands out JYVE (it deployed the token), or null where none is set up. The key is TOWN_FUNDER_KEY, or else ANVIL_FIRST_PRIVATE_KEY. */
export function funderKey(): Hex | null {
  const key = (process.env.TOWN_FUNDER_KEY ?? process.env.ANVIL_FIRST_PRIVATE_KEY)?.trim();
  return key ? ((key.startsWith("0x") ? key : `0x${key}`) as Hex) : null;
}
/** The robot barista's own wallet, where the café's JYVE goes. Its key is worked out from the funder's, so what it earns can be sent back one day without keeping one more secret. */
export const tillOf = (funder: Hex): Address => privateKeyToAccount(keccak256(concat([funder, toHex("j-square barista")]))).address;

/** Is this transaction exactly the café's bill: `price` JYVE to the till on the devnet, and nothing else? The site passes on no other transaction. */
export function paysBill(tx: { chainId?: number; to?: Address | null; value?: bigint; data?: Hex }, bill: { token: Address; till: Address; price: number }): boolean {
  if (tx.chainId !== DEVNET_CHAIN_ID || !tx.to || !isAddressEqual(tx.to, bill.token) || (tx.value ?? 0n) !== 0n || !tx.data) return false;
  try {
    const call = decodeFunctionData({ abi: erc20Abi, data: tx.data });
    return call.functionName === "transfer" && isAddressEqual(getAddress(call.args[0]), bill.till) && call.args[1] === parseEther(String(bill.price));
  } catch { return false; }
}

/** Did sending fail without an answer? Then the chain may have taken the payment all the same. A refusal by the chain (no gas, a used number) is an answer. */
export function unanswered(e: unknown): boolean {
  for (let x = e; x instanceof Error; x = x.cause) if (x.name === "TimeoutError" || x.name === "HttpRequestError") return true;
  return false;
}

const sender = createPublicClient({ chain: townChain, transport: http(DEVNET_RPC, { timeout: 15_000, retryCount: 0 }) });
/** Passes a signed payment on and gives its hash. The hash comes from the payment itself, so one that got no answer can still be looked for: she must not hear "it failed" about JYVE that has left her wallet. */
export async function passOn(raw: Hex): Promise<Hex> {
  try { await sender.request({ method: "eth_sendRawTransaction", params: [raw] }); } catch (e) { if (!unanswered(e)) throw e; }
  return keccak256(raw);
}
