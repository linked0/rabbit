// 브라우저와 Verex API 사이의 문 (2026-12-20). 방문자의 브라우저는 Verex API 를 직접 부르지 않고 주소도 모른다.
// `app/api/verex/[...path]/route.ts` 가 여기의 규칙으로 요청을 하나씩 판정한 뒤 넘긴다.
//
// 규칙은 넷이다.
//   1. 목록에 있는 경로와 메서드만 넘긴다. 목록은 docs/features/one-site-verex.md 의 표와 같다.
//   2. 운영자의 일은 넘기지 않는다. Verex 는 0번 계좌를 운영자로 여기므로, 0번을 가리키는 요청도 넘기지 않는다.
//      결과 확정만은 운영자 지갑의 서명이 있을 때 다른 길로 간다 (lib/verex-resolve.ts, 2026-12-24).
//   3. 본문은 JSON 만, 정해진 크기까지만 받는다. 판정한 값을 다시 적어 보내므로 Verex 가 읽는 것은 우리가 본 것이다.
//   4. 릴레이어, 페이마스터, 포싯, 주문처럼 남의 돈을 쓰는 경로는 방문자마다 횟수를 센다. 주문은 2027-01-01 부터다: 원더랜드의 홀에서 누구나 단추 하나로 주문할 수 있게 되었다.

export const MAX_BODY_BYTES = 64 * 1024;

type Rule = {
  method: "GET" | "POST" | "DELETE";
  path: RegExp;
  /// 남의 돈을 쓰는 경로. 값은 세는 통의 이름이다.
  spends?: SpendKind;
};

const SEG = "[^/]+";
/// 1 이상의 정수. 0 은 운영자라 "00", "0x0", "1e0" 같은 다른 표기까지 통째로 거절한다.
const INDEX = "[1-9][0-9]{0,3}";
const ADDRESS = "0x[0-9a-fA-F]{40}";
const at = (path: string) => new RegExp(`^${path}$`);

const RULES: Rule[] = [
  // 읽기만 하는 화면
  { method: "GET", path: at("/config") },
  { method: "GET", path: at("/categories") },
  { method: "GET", path: at("/markets") },
  { method: "GET", path: at(`/markets/${SEG}`) },
  { method: "GET", path: at(`/markets/${SEG}/(history|trades|book|uma)`) },
  { method: "GET", path: at("/market-groups") },
  { method: "GET", path: at(`/market-groups/${SEG}`) },
  { method: "GET", path: at(`/market-groups/${SEG}/history`) },
  // 지갑, 주문, 포트폴리오
  { method: "GET", path: at(`/wallet/(${INDEX}|${ADDRESS})`) },
  { method: "GET", path: at(`/wallet/(${INDEX}|${ADDRESS})/history`) },
  { method: "GET", path: at(`/wallet/${INDEX}/redeems`) },
  { method: "GET", path: at("/redeems/pending") },
  { method: "GET", path: at("/orders") },
  { method: "POST", path: at("/orders"), spends: "order" }, // 체결된 주문을 체인에 올리는 가스는 운영자가 낸다
  { method: "DELETE", path: at(`/orders/${SEG}`) },
  { method: "POST", path: at("/trade") },
  { method: "POST", path: at("/redeem") },
  { method: "GET", path: at(`/jobs/${SEG}`) },
  // 충전
  { method: "GET", path: at(`/funding/(balance|ledger)/(${INDEX}|${ADDRESS})`) },
  { method: "POST", path: at("/funding/checkout"), spends: "faucet" },
  { method: "POST", path: at("/faucet"), spends: "faucet" },
  // 스마트 지갑
  { method: "GET", path: at("/relayer/status") },
  { method: "POST", path: at("/relayer/(7702/(setup|redeem)|safe/(create|exec))"), spends: "relayer" },
  { method: "POST", path: at("/aa/(paymaster|bundler)"), spends: "aa" },
];

/// 운영자의 일. 목록에 없으니 어차피 나가지 못하지만, 404 가 아니라 403 으로 답해 "없는 것"과 "안 되는 것"을 가른다.
const OPERATOR: { method?: string; path: RegExp }[] = [
  { path: /^\/admin(\/|$)/ },
  { method: "POST", path: at("/market-groups") },
  { method: "POST", path: at(`/(markets|market-groups)/${SEG}/resolve`) },
  { method: "POST", path: at(`/markets/${SEG}/uma-(resolve|propose|dispute|vote|finalize)`) },
  { method: "PATCH", path: at(`/(markets|market-groups)/${SEG}`) },
  { method: "POST", path: at("/funding/settle") },
  { path: /^\/wallet\/0+(\/|$)/ },
  { path: /^\/funding\/(balance|ledger)\/0+(\/|$)/ },
];

export type Refusal = { ok: false; status: 400 | 403 | 404 | 413 | 415; error: string };
export type Verdict = { ok: true; target: string; body?: string; spends?: SpendKind } | Refusal;

const no = (status: Refusal["status"], error: string): Refusal => ({ ok: false, status, error });
const OPERATOR_ONLY = "this belongs to the operator and is not available here";

/// 계좌 번호를 담는 이름. Verex 는 빠진 값이나 빈 글자를 0 으로 읽는 곳이 있어서, 1 이상의 정수가 아니면 모두 운영자로 본다.
const INDEX_NAME = /^(account|creator|maker|taker)index$/i;
const isVisitorIndex = (v: unknown) =>
  typeof v === "number" ? Number.isInteger(v) && v >= 1 : typeof v === "string" && new RegExp(`^${INDEX}$`).test(v);

function namesOperator(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(namesOperator);
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(([k, v]) => (INDEX_NAME.test(k) ? !isVisitorIndex(v) : namesOperator(v)));
}

/// 주소의 경로를 조각으로 나눈다. 풀어 쓴 조각에 `/`, `\`, `%` 가 남거나 `.`, `..` 이면 다른 경로로 읽힐 수 있어 받지 않는다.
function cleanPath(raw: string): string | null {
  const parts: string[] = [];
  for (const p of raw.split("/").filter((x, i) => i > 0 || x !== "")) {
    let s: string;
    try {
      s = decodeURIComponent(p);
    } catch {
      return null;
    }
    if (!s || s === "." || s === ".." || /[/\\%?#\u0000-\u001f]/.test(s)) return null;
    parts.push(s);
  }
  return `/${parts.join("/")}`;
}

/// 요청 하나를 판정한다. `rawPath` 는 `/api/verex` 를 뗀 나머지, `rawBody` 는 본문이 없으면 "".
export function judge(method: string, rawPath: string, query: URLSearchParams, rawBody: string, contentType: string | null): Verdict {
  const path = cleanPath(rawPath);
  if (!path) return no(404, "no such path");

  if (OPERATOR.some((o) => (!o.method || o.method === method) && o.path.test(path))) return no(403, OPERATOR_ONLY);
  for (const [k, v] of query) if (INDEX_NAME.test(k) && !isVisitorIndex(v)) return no(403, OPERATOR_ONLY);

  const rule = RULES.find((r) => r.method === method && r.path.test(path));

  let body: string | undefined;
  if (method !== "GET" && rawBody) {
    if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) return no(413, "the request is too large");
    // 양식 전송(text/plain 등)은 다른 사이트가 확인 요청 없이 보낼 수 있다. JSON 만 받으면 브라우저가 먼저 묻는다.
    if (!/^application\/json\b/i.test(contentType ?? "")) return no(415, "send JSON");
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return no(400, "the body is not valid JSON");
    }
    if (namesOperator(parsed)) return no(403, OPERATOR_ONLY);
    body = JSON.stringify(parsed);
  }
  if (!rule) return no(404, "no such path");

  const qs = query.toString();
  return {
    ok: true,
    target: path.split("/").map(encodeURIComponent).join("/") + (qs ? `?${qs}` : ""),
    ...(body === undefined ? {} : { body }),
    ...(rule.spends ? { spends: rule.spends } : {}),
  };
}

// ── 남의 돈을 쓰는 경로의 횟수 ────────────────────────────────────────────

export type SpendKind = "relayer" | "aa" | "faucet" | "order";

/// [창의 길이(초), 방문자 한 사람, 사이트 전체]. 스마트 계정 거래 한 번이 aa 를 열 번 남짓 부르므로 그 통만 넉넉하다.
/// 메모리에 센다. rabbit 은 인스턴스가 하나이고, Verex API 도 소유자마다의 횟수와 하루 예산을 따로 지킨다.
export const SPEND_LIMITS: Record<SpendKind, [number, number, number]> = {
  relayer: [600, 10, 100],
  aa: [600, 120, 1200],
  faucet: [600, 5, 100],
  order: [600, 30, 300],
};

const used = new Map<string, number[]>();

/// 한 번 쓴다. 남은 것이 없으면 다시 해도 되는 때까지의 초를 돌려준다.
export function takeSpend(kind: SpendKind, visitor: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
  const [seconds, each, all] = SPEND_LIMITS[kind];
  const since = now - seconds * 1000;
  for (const [k, times] of used) if (times[times.length - 1] <= now - 3_600_000) used.delete(k);

  const buckets: [string, number][] = [[`${kind}:${visitor}`, each], [`${kind}:*`, all]];
  const live = buckets.map(([k]) => (used.get(k) ?? []).filter((t) => t > since));
  for (let i = 0; i < buckets.length; i++) {
    if (live[i].length >= buckets[i][1]) return { ok: false, retryAfter: Math.max(1, Math.ceil((live[i][0] - since) / 1000)) };
  }
  buckets.forEach(([k], i) => used.set(k, [...live[i], now]));
  return { ok: true };
}
