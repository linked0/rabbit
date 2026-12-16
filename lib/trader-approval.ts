import { createPublicClient, erc20Abi, formatUnits, getAddress, http, parseEventLogs, type Address, type Hex } from "viem";
import { VerexCTFExchangeAbi, exchange as exchangeReads, isAllowedEoaCode } from "@verex/sdk";
import { agentAddressOrNull, agentKeyIsPersistent } from "./agent-wallet";
import { prisma } from "./db";
import { appMode } from "./mode";
import { verex, type VerexConfig } from "./verex-client";

// Trading Agent (/live/trader) 의 승인 — 서버 전용. 읽고 기록만 한다. 서명도 트랜잭션도 없다.
//
// 승인은 소유자의 지갑이 거래소에 보내는 트랜잭션 하나다: `setAgent(agent, cap, expiry)`. 남은 한도와 만료의 진실은
// 거래소의 `agentLimits` 이고, TraderApproval 행은 "언제 얼마를 승인했나"의 기록이다. 그래서 여기서는 한도를 세지 않고
// 체인에서 읽는다. 스펙: alice docs/tasks/plan-rabbit-trading-agent-owner-account/session-key-process.md (B4).

const RPC = process.env.ANVIL_RPC_URL ?? "http://127.0.0.1:8545";

/// 조작판을 쓸 수 없는 이유.
///   cloud    배포된 사이트다. 이 거래소는 jay 의 로컬 체인에만 있다.
///   key      서버에 에이전트 키가 없다.
///   verex    Verex API 가 답하지 않거나 거래소가 아직 없다.
///   noagents 활성 거래소가 에이전트 주문(타입 4)을 받지 않는다.
///   chain    체인이 답하지 않거나, 그 주소에 거래소가 없다.
export type TraderOff = "cloud" | "key" | "verex" | "noagents" | "chain";

export type TraderOwner = {
  address: Address;
  /// 6자리 정수의 문자열. 이 거래소가 소유자에게서 더 가져갈 수 있는 jUSD 가 allowance 다.
  jusd: string;
  allowance: string;
  hasGas: boolean;
  /// 코드가 없거나 MetaMask 의 7702 delegate 인가. 아니면 Verex 가 매수를 받지 않는다.
  accountOk: boolean;
  /// 거래소의 `agentLimits(owner, agent)`. expiry 는 유닉스 초, 0 이면 승인이 없다.
  remaining: string;
  expiry: number;
  /// 지금 체인에 있는 승인의 기록. 이 페이지 밖에서 한 승인이면 null 이다.
  recorded: { id: string; capJusd: number } | null;
  /// false 면 기록(데이터베이스)을 읽지 못했다. 체인의 값은 맞으므로 해제는 할 수 있어야 한다.
  dbOk: boolean;
};

export type TraderView =
  | { ok: false; reason: TraderOff }
  | { ok: true; chainId: number; exchange: Address; jusd: Address; agent: Address; agentKeyIsPersistent: boolean; owner: TraderOwner | null };

/// 화면에 그대로 보일 거절. status 는 HTTP 상태다.
export class TraderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// Next 14 는 서버 라우트의 POST 도 저장해 두므로, 끄지 않으면 예전 잔고와 한도가 지금 값인 것처럼 돌아온다.
const client = () => createPublicClient({ transport: http(RPC, { timeout: 4000, retryCount: 0, fetchOptions: { cache: "no-store" } }) });

/// 거래소와 에이전트, 체인을 읽는 클라이언트. 틱도 같은 것을 쓴다.
export async function openTrader() {
  if (appMode() === "cloud") return { ok: false, reason: "cloud" } as const;
  const agent = agentAddressOrNull();
  if (!agent) return { ok: false, reason: "key" } as const;

  let cfg: VerexConfig & { agentOrders?: boolean };
  try {
    cfg = await verex.config();
  } catch {
    return { ok: false, reason: "verex" } as const;
  }
  if (!cfg.exchange || !cfg.jusd) return { ok: false, reason: "verex" } as const;
  if (!cfg.agentOrders) return { ok: false, reason: "noagents" } as const;
  return { ok: true, read: client(), chainId: cfg.chainId, exchange: getAddress(cfg.exchange), jusd: getAddress(cfg.jusd), agent } as const;
}

/// 지금 상태. owner 를 주면 그 사람의 잔고, 허용량, 승인까지 읽는다.
export async function readTrader(owner?: Address): Promise<TraderView> {
  const c = await openTrader();
  if (!c.ok) return c;
  const { read, chainId, exchange, jusd, agent } = c;
  try {
    const [rpcChainId, code] = await Promise.all([read.getChainId(), read.getCode({ address: exchange })]);
    if (rpcChainId !== chainId || !code) return { ok: false, reason: "chain" };
    return {
      ok: true, chainId, exchange, jusd, agent,
      agentKeyIsPersistent: agentKeyIsPersistent(),
      owner: owner ? await readOwner(c, getAddress(owner)) : null,
    };
  } catch (e) {
    console.error("[trader] read", e instanceof Error ? e.name : e); // viem 의 메시지에는 RPC 주소가 들어가므로 이름만 남긴다
    return { ok: false, reason: "chain" };
  }
}

type Open = Extract<Awaited<ReturnType<typeof openTrader>>, { ok: true }>;

async function readOwner({ read, chainId, exchange, jusd, agent }: Open, owner: Address): Promise<TraderOwner> {
  const token = { address: jusd, abi: erc20Abi } as const;
  const [balance, allowance, gas, code, limit] = await Promise.all([
    read.readContract({ ...token, functionName: "balanceOf", args: [owner] }),
    read.readContract({ ...token, functionName: "allowance", args: [owner, exchange] }),
    read.getBalance({ address: owner }),
    read.getCode({ address: owner }),
    exchangeReads.agentLimits(read, exchange, owner, agent),
  ]);
  const expiry = Number(limit.expiry);
  let dbOk = true;
  const row = expiry
    ? await latestApproval({ owner, agent, exchange, chainId }).catch((e) => {
        console.error("[trader] db", e instanceof Error ? e.name : e);
        dbOk = false;
        return null;
      })
    : null;
  return {
    address: owner,
    jusd: balance.toString(),
    allowance: allowance.toString(),
    hasGas: gas > 0n,
    accountOk: isAllowedEoaCode(code),
    remaining: limit.remaining.toString(),
    expiry,
    recorded: row && !row.revokedAt && row.expiresAt.getTime() === expiry * 1000 ? { id: row.id, capJusd: Number(row.capJusd) } : null,
    dbOk,
  };
}

/// 새 승인은 거래소에서 앞의 승인을 덮어쓴다. 그래서 마지막 행이 지금의 승인이다.
const latestApproval = (where: { owner: Address; agent: Address; exchange: Address; chainId: number }) =>
  prisma.traderApproval.findFirst({ where, orderBy: { createdAt: "desc" } });

/// 지갑이 보낸 `setAgent` 를 기록한다. 금액과 만료는 브라우저의 말이 아니라 영수증의 `AgentSet` 이벤트에서 읽는다.
/// 같은 트랜잭션을 두 번 보내도 행은 하나다.
export async function recordApproval(txHash: Hex): Promise<{ id: string; revoked: boolean }> {
  const c = await openTrader();
  if (!c.ok) throw new TraderError(`the Trading Agent isn't available (${c.reason})`, 503);
  const { read, chainId, exchange, agent } = c;

  const receipt = await read.getTransactionReceipt({ hash: txHash }).catch(() => null);
  if (!receipt) throw new TraderError("the chain doesn't know this transaction", 404);
  const event = parseEventLogs({ abi: VerexCTFExchangeAbi, eventName: "AgentSet", logs: receipt.logs })
    .filter((l) => l.address.toLowerCase() === exchange.toLowerCase() && l.args.agent.toLowerCase() === agent.toLowerCase())
    .at(-1);
  if (!event) throw new TraderError("this transaction doesn't approve or remove this agent on the active exchange", 400);

  const owner = getAddress(event.args.maker);
  const { cap } = event.args;
  const expiry = cap === 0n ? 0n : event.args.expiry;
  // 그 뒤에 다른 승인이나 해제가 있었으면 이 트랜잭션은 지금 상태가 아니다.
  if ((await exchangeReads.agentLimits(read, exchange, owner, agent)).expiry !== expiry)
    throw new TraderError("a later transaction already replaced this one", 409);

  const key = { owner, agent, exchange, chainId };
  const latest = await latestApproval(key);
  if (cap === 0n) {
    if (!latest) throw new TraderError("there is no recorded approval to close", 404);
    if (!latest.revokedAt) await prisma.traderApproval.update({ where: { id: latest.id }, data: { revokedAt: new Date(), revokeTxHash: txHash } });
    return { id: latest.id, revoked: true };
  }
  if (latest?.setTxHash === txHash) return { id: latest.id, revoked: false };
  const row = await prisma.traderApproval.create({
    data: { ...key, capJusd: formatUnits(cap, 6), expiresAt: new Date(Number(expiry) * 1000), setTxHash: txHash },
  });
  return { id: row.id, revoked: false };
}
