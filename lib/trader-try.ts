import { BaseError, ContractFunctionRevertedError, getAddress, type Address } from "viem";
import { Side, ExchangeRevertError, VerexCTFExchangeAbi, exchange as exchangeReads, signOrder, type Order } from "@verex/sdk";
import { agentAccount } from "./agent-wallet";
import { TraderError, openTrader } from "./trader-approval";
import { postOrder, signAgentBuy, within, type Spot } from "./trader-order";
import { YES, buyTerms } from "./trader-rule";
import { cancelAgentOrder, verex } from "./verex-client";

// 시나리오 패널의 버튼들 (B6, 2026-12-16). 서버 전용.
// 에이전트의 틱은 안 될 주문을 미리 건너뛰므로, Verex 와 거래소가 실제로 거절하는 모습은 화면에 나오지 않는다.
// 여기서는 그 검사를 건너뛰고 주문을 내 본다. 사는 값이 0.01 이라 체결되지 않고, 받아들여지면 곧바로 취소한다.
// 트랜잭션은 보내지 않는다. 거래소에 묻는 것은 eth_call 이다.

/// null 은 "거절하지 않았다"다. exchange 는 거래소에 물었을 때만 있다.
export type Tried = { verex?: string | null; exchange?: string | null; agent?: { jusd: number; yes: number } };

const LOW = 0.01;
// 남겨 둔 주문. 해제한 뒤 거래소에 다시 물어보려면 서명된 원본이 있어야 한다. 서버가 다시 시작하면 사라진다.
const left: Map<string, Order> = ((globalThis as { __traderLeft?: Map<string, Order> }).__traderLeft ??= new Map());

export async function tryScenario(what: unknown, ownerIn: Address, slug: string): Promise<Tried> {
  const owner = getAddress(ownerIn);
  const c = await within(openTrader(), "Verex");
  if (!c.ok) throw new TraderError(`the Trading Agent isn't available (${c.reason})`, 503);
  const { read, exchange, chainId } = c;

  if (what === "askLeft") {
    const order = left.get(owner);
    if (!order) throw new TraderError("leave an order first", 400);
    const refused = await exchangeReads.validateOrder(read, exchange, order).then(() => null, (e) => {
      if (e instanceof ExchangeRevertError) return e.errorName;
      throw e;
    });
    return { exchange: refused };
  }

  const market = await within(verex.market(slug), "Verex's market");
  const yes = market.outcomes.find((o) => o.label === YES);
  if (!yes) throw new TraderError("this market has no YES", 400);

  if (what === "agentHolds") {
    const w = await within(verex.wallet(c.agent), "Verex's wallet");
    return { agent: { jusd: w.jusd, yes: w.positions.find((p) => p.slug === slug && p.outcome === YES)?.tokens ?? 0 } };
  }

  const nonce = await exchangeReads.nonces(read, exchange, owner);
  const buy = await signAgentBuy({ owner, tokenId: yes.tokenId, ...buyTerms(1, LOW), nonce, chainId, exchange });
  /// 내 본다. 받아들여졌으면 keep 이 아닌 한 곧바로 취소한다.
  const offer = async (o: Order, at: Spot, keep = false): Promise<string | null> => {
    const p = await postOrder(o, at);
    if (!p.ok) {
      if (p.refused) return p.why;
      throw new TraderError(`Verex didn't answer: ${p.why}`, 502);
    }
    if (!keep) await cancelAgentOrder({ id: p.orderId, exchange });
    return null;
  };

  if (what === "buy") return { verex: await offer(buy, { slug, outcome: YES, price: LOW }) };
  if (what === "leave") {
    const refused = await offer(buy, { slug, outcome: YES, price: LOW }, true);
    if (!refused) left.set(owner, buy);
    return { verex: refused };
  }
  if (what === "sell") {
    // 같은 서명자, 같은 소유자, 방향만 반대: YES 한 개를 0.99 에 판다.
    const sell = await signOrder(
      { ...buy, side: Side.SELL, makerAmount: 1_000_000n, takerAmount: 990_000n, signature: "0x" },
      { chainId, verifyingContract: exchange },
      agentAccount(),
    );
    const { operator } = await within(verex.config(), "Verex");
    if (!operator) throw new TraderError("Verex names no operator", 503);
    // 체결은 오퍼레이터만 할 수 있다. 그 주소로 흉내만 내면 되고, 열쇠는 필요 없다.
    const asked = read.simulateContract({ address: exchange, abi: VerexCTFExchangeAbi, functionName: "fillOrder", args: [sell, 1_000_000n], account: operator });
    const refused = await asked.then(() => null, (e) => {
      const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
      if (r instanceof ContractFunctionRevertedError) return r.data?.errorName ?? r.reason ?? "reverted";
      throw e;
    });
    return { verex: await offer(sell, { slug, outcome: YES, price: 0.99 }), exchange: refused };
  }
  throw new TraderError("there is no such try", 400);
}
