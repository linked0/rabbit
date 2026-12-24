// 마켓의 결과를 정하는 요청 (2026-12-24). 운영자의 일 가운데 이 사이트가 넘기는 것은 이것 하나뿐이다.
//
// Verex API 는 "0번 계좌"라는 숫자만 보고 운영자로 여긴다. 그래서 lib/verex-gate.ts 는 0번을 가리키는 요청을 모두 막고,
// 여기서는 대신 서명을 본다: Verex 의 /config 가 운영자라고 말하는 주소가 아래의 글에 서명했을 때만 우리 서버가 0번으로 넘긴다.
// 글에는 마켓, 결과, 사이트, 체인, 기한이 모두 들어 있어서 한 서명을 다른 결과나 다른 마켓, 다른 사이트에 쓸 수 없다.
// 화면과 서버가 같은 함수로 글을 만든다.
import { verifyMessage, type Address, type Hex } from "viem";

export type Resolvable = { slug: string; title: string; conditionId: string; groupId?: string | null };
export type Side = "Yes" | "No";
export type ResolveAsk = { slug: string; outcome: Side; deadline: number; signature: Hex };

/// 화면이 서명에 적는 기한(초). 서버는 방문자의 시계가 조금 빨라도 받도록 그 두 배까지 받는다.
export const RESOLVE_WINDOW_S = 300;

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

/// 지갑이 보여 주고 서명하는 글.
export function resolveMessage({ site, chainId, market, outcome, deadline }: {
  site: string; chainId: number; market: Resolvable; outcome: Side; deadline: number;
}): string {
  return [
    "Verex: resolve this market",
    "",
    `Question: ${oneLine(market.title)}`,
    `Result: ${outcome}`,
    ...(market.groupId ? ["Every other answer in its group: No"] : []),
    "",
    "This can't be undone.",
    "",
    `Market: ${market.slug}`,
    `Condition: ${market.conditionId}`,
    `Site: ${site}`,
    `Chain: ${chainId}`,
    `Valid until: ${new Date(deadline * 1000).toISOString()}`,
  ].join("\n");
}

/// 본문을 읽는다. 모양이 하나라도 다르면 null.
export function readResolveAsk(raw: string): ResolveAsk | null {
  let x: Partial<ResolveAsk> | null;
  try {
    x = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!x || typeof x.slug !== "string" || !/^[\w-]{1,200}$/.test(x.slug)) return null;
  if (x.outcome !== "Yes" && x.outcome !== "No") return null;
  if (typeof x.deadline !== "number" || !Number.isSafeInteger(x.deadline) || Math.abs(x.deadline) > 1e11) return null;
  if (typeof x.signature !== "string" || !/^0x[0-9a-f]{130}$/i.test(x.signature)) return null;
  return { slug: x.slug, outcome: x.outcome, deadline: x.deadline, signature: x.signature };
}

export type ResolveVerdict = { ok: true; target: string; body: string } | { ok: false; status: 400 | 403 | 409; error: string };
const no = (status: 400 | 403 | 409, error: string): ResolveVerdict => ({ ok: false, status, error });

/// 서명을 확인하고 Verex 에 보낼 요청을 만든다. `operator`, `chainId`, `market` 은 방금 Verex 에서 읽은 것이다.
export async function judgeResolve(ask: ResolveAsk, { site, operator, chainId, market, now = Date.now() / 1000 }: {
  site: string; operator: string | null | undefined; chainId: number; now?: number;
  market: Resolvable & { status: string; oracleType?: string | null; group?: { slug: string } | null };
}): Promise<ResolveVerdict> {
  if (ask.deadline <= now || ask.deadline > now + RESOLVE_WINDOW_S * 2) return no(403, "this signature has expired, sign again");
  const signed = !!operator && await verifyMessage({
    address: operator as Address,
    message: resolveMessage({ site, chainId, market, outcome: ask.outcome, deadline: ask.deadline }),
    signature: ask.signature,
  }).catch(() => false);
  if (!signed) return no(403, "only the operator's wallet can resolve this market");

  if (market.status !== "OPEN") return no(409, "this market is already resolved");
  if (market.oracleType === "UMA") return no(400, "this market is resolved by the UMA oracle, not by the operator");
  const slug = encodeURIComponent(market.slug);
  if (!market.groupId) return { ok: true, target: `/markets/${slug}/resolve`, body: JSON.stringify({ outcome: ask.outcome, accountIndex: 0 }) };
  // 묶음의 답은 하나만 맞는다. 이긴 답을 고르면 Verex 가 나머지를 모두 No 로 정한다.
  if (ask.outcome !== "Yes" || !market.group) return no(400, "pick the answer that won, and the rest of the group resolves as No");
  return { ok: true, target: `/market-groups/${encodeURIComponent(market.group.slug)}/resolve`, body: JSON.stringify({ winnerSlug: market.slug, accountIndex: 0 }) };
}
