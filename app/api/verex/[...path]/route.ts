import { clientIp, foreignOrigin, ipPrefix } from "@/lib/client-ip";
import { MAX_BODY_BYTES, judge, takeSpend } from "@/lib/verex-gate";
import { VerexDown, readConfig, readMarket } from "@/lib/verex-read";
import { judgeResolve, readResolveAsk } from "@/lib/verex-resolve";

// Verex 화면의 브라우저가 부르는 문 (2026-12-20). 무엇을 넘기는지는 lib/verex-gate.ts 가 정한다.
// 브라우저의 헤더는 하나도 넘기지 않는다. 우리가 붙이는 것은 content-type 뿐이다.
export const dynamic = "force-dynamic";

const PREFIX = "/api/verex";
const DOWN = { error: "Verex is not answering right now" };

const json = (status: number, body: object, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/// 한도를 넘으면 읽기를 멈춘다. content-length 는 보낸 쪽이 적는 값이라 믿지 않는다.
async function readBody(req: Request): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/// 판정이 끝난 요청을 Verex 에 넘기고 그 답을 그대로 돌려준다.
async function forward(method: string, target: string, body?: string): Promise<Response> {
  try {
    const res = await fetch(`${process.env.VEREX_API_URL ?? "http://127.0.0.1:4000"}${target}`, {
      method,
      ...(body === undefined ? {} : { body, headers: { "content-type": "application/json" } }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    return new Response((await res.text()) || null, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") ?? "application/json", "cache-control": "no-store" },
    });
  } catch {
    // 이유에는 Verex API 의 주소가 들어 있을 수 있어 화면에 내보내지 않는다.
    return json(502, DOWN);
  }
}

/// 운영자의 일 가운데 하나, 결과 확정. 운영자 지갑의 서명이 맞을 때만 넘긴다 (lib/verex-resolve.ts).
async function resolveSigned(req: Request, raw: string): Promise<Response> {
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return json(415, { error: "send JSON" });
  const ask = readResolveAsk(raw);
  if (!ask) return json(400, { error: "the request is not complete" });
  try {
    const [config, market] = await Promise.all([readConfig(), readMarket(ask.slug)]);
    if (!config) return json(502, DOWN);
    if (!market) return json(404, { error: "no such market" });
    const v = await judgeResolve(ask, { site: req.headers.get("host") ?? "", operator: config.operator, chainId: config.chainId, market });
    return v.ok ? forward("POST", v.target, v.body) : json(v.status, { error: v.error });
  } catch (e) {
    if (e instanceof VerexDown) return json(502, DOWN);
    throw e;
  }
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (foreignOrigin(req)) return json(403, { error: "wrong origin" });

  const raw = req.method === "GET" ? "" : await readBody(req);
  if (raw === null) return json(413, { error: "the request is too large" });
  if (req.method === "POST" && url.pathname === `${PREFIX}/operator/resolve`) return resolveSigned(req, raw);

  const v = judge(req.method, url.pathname.slice(PREFIX.length), url.searchParams, raw, req.headers.get("content-type"));
  if (!v.ok) return json(v.status, { error: v.error });

  if (v.spends) {
    const took = takeSpend(v.spends, ipPrefix(clientIp(req)));
    if (!took.ok) return json(429, { error: "too many requests, try again in a few minutes" }, { "retry-after": String(took.retryAfter) });
  }
  return forward(req.method, v.target, v.body);
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
