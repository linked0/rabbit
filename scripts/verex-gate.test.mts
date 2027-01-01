// Verex 로 가는 문의 규칙 (lib/verex-gate.ts, app/api/verex). 실행: npx tsx --test scripts/verex-gate.test.mts
// 진짜 Verex 는 부르지 않는다. 받은 요청을 그대로 적어 두는 가짜 API 를 이 프로세스 안에 띄운다.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";

type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string };
const seen: Seen[] = [];
let api: Server;
let call: (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<{ status: number; json: any; res: Response }>;

before(async () => {
  api = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push({ method: req.method!, url: req.url!, headers: req.headers, body });
      res.writeHead(200, { "content-type": "application/json", "x-internal": "secret", "set-cookie": "a=b" }).end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));
  process.env.VEREX_API_URL = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  const route = (await import("../app/api/verex/[...path]/route")) as Record<string, (r: Request) => Promise<Response>>;
  call = async (method, path, body, headers = {}) => {
    const res = await route[method](
      new Request(`http://site.test/api/verex${path}`, {
        method,
        ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
        headers: { host: "site.test", ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
      }),
    );
    return { status: res.status, json: await res.clone().json().catch(() => null), res };
  };
});
after(() => api.close());

const passed = async (n: number, what: () => Promise<{ status: number }>, status: number) => {
  const before = seen.length;
  const r = await what();
  assert.equal(r.status, status);
  assert.equal(seen.length - before, n, n ? "it should reach Verex" : "it must not reach Verex");
};
const ME = "0x00000000000000000000000000000000000000Aa";

test("a listed read passes, with its query", async () => {
  await passed(1, () => call("GET", "/markets?category=tech&q=a%20b"), 200);
  assert.equal(seen.at(-1)!.url, "/markets?category=tech&q=a+b");
  for (const p of ["/config", "/markets/some-slug/book?outcome=Yes", `/wallet/${ME}`, "/wallet/3/history", "/orders?accountIndex=3", `/orders?owner=${ME}`, "/jobs/abc", "/relayer/status", `/funding/balance/${ME}`]) {
    await passed(1, () => call("GET", p), 200);
  }
});

test("an unlisted path or method gets 404 and goes nowhere", async () => {
  for (const [m, p] of [["GET", "/health"], ["GET", "/"], ["GET", "/nothing"], ["POST", "/webhooks/stripe"], ["DELETE", "/markets/x"], ["POST", "/config"], ["GET", "/config/"], ["PATCH", "/orders/1"], ["GET", "/wallet/abc"]] as const) {
    await passed(0, () => call(m, p, m === "GET" ? undefined : {}), 404);
  }
});

test("a path that can be read two ways goes nowhere", async () => {
  for (const p of ["/markets/..%2Fadmin%2Fmm", "/markets/%2e%2e%2fadmin", "/markets/a%5Cb", "/markets/a%252Fb", "/markets/%", "/markets//x", "/markets/a%3FaccountIndex=0", "/markets/a%00"]) {
    await passed(0, () => call("GET", p), 404);
  }
});

test("operator paths get 403", async () => {
  const paths: [string, string][] = [
    ["GET", "/admin/mm?accountIndex=0"], ["GET", "/admin/mm"], ["POST", "/admin/mm/config"], ["POST", "/market-groups"], ["PATCH", "/markets/x"], ["PATCH", "/market-groups/x"],
    ["POST", "/markets/x/resolve"], ["POST", "/market-groups/x/resolve"], ["POST", "/funding/settle"], ["GET", "/wallet/0"], ["GET", "/wallet/00/history"], ["GET", "/funding/balance/0"],
    ...["resolve", "propose", "dispute", "vote", "finalize"].map((a): [string, string] => ["POST", `/markets/x/uma-${a}`]),
  ];
  for (const [m, p] of paths) await passed(0, () => call(m, p, m === "GET" ? undefined : { accountIndex: 3 }), 403);
});

test("account 0 gets 403 however it is written", async () => {
  for (const v of ["0", '"0"', '""', "null", "false", "[]", "-0", "0.0", '"0x0"', '" 0 "', '"00"', "{}", "0.5", "-1"]) {
    await passed(0, () => call("POST", "/trade", `{"slug":"x","accountIndex":${v}}`), 403);
  }
  await passed(0, () => call("POST", "/trade", '{"accountIndex":3,"accountIndex":0}'), 403);
  await passed(0, () => call("POST", "/orders", { signedOrder: { makerIndex: 0 } }), 403);
  await passed(0, () => call("POST", "/orders", { deep: [{ accountIndex: 0 }] }), 403);
  await passed(0, () => call("POST", "/nothing", { creatorIndex: 0 }), 403);
  for (const q of ["accountIndex=0", "accountIndex=", "accountIndex=3&accountIndex=0", "accountIndex=%200", "accountIndex=0x0", "accountindex=0"]) {
    await passed(0, () => call("GET", `/orders?${q}`), 403);
  }
  await passed(1, () => call("POST", "/trade", { slug: "x", accountIndex: 3 }), 200);
});

test("what is forwarded is what was checked: one key once, JSON only", async () => {
  await passed(1, () => call("POST", "/trade", '{"accountIndex":0,"accountIndex":3}'), 200);
  assert.equal(seen.at(-1)!.body, '{"accountIndex":3}');
  await passed(0, () => call("POST", "/trade", "not json"), 400);
  await passed(0, () => call("POST", "/trade", { accountIndex: 3 }, { "content-type": "text/plain" }), 415);
});

test("an oversized body gets 413, whatever its stated length", async () => {
  await passed(0, () => call("POST", "/orders", { a: "x".repeat(70_000) }), 413);
  await passed(0, () => call("POST", "/orders", { a: "x".repeat(70_000) }, { "content-length": "10" }), 413);
});

test("no browser header but the content type goes through, and none comes back", async () => {
  await passed(1, () => call("POST", "/trade", { accountIndex: 3 }, { cookie: "session=1", authorization: "Bearer x", "x-forwarded-for": "9.9.9.9", "user-agent": "me" }), 200);
  const h = seen.at(-1)!.headers;
  assert.equal(h["content-type"], "application/json");
  for (const k of ["cookie", "authorization", "x-forwarded-for", "origin", "referer"]) assert.equal(h[k], undefined, k);
  assert.notEqual(h["user-agent"], "me");
  const { res } = await call("GET", "/config");
  assert.equal(res.headers.get("x-internal"), null);
  assert.equal(res.headers.get("set-cookie"), null);
});

test("another site's page is refused", async () => {
  await passed(0, () => call("POST", "/trade", { accountIndex: 3 }, { origin: "https://elsewhere.test" }), 403);
  await passed(1, () => call("POST", "/trade", { accountIndex: 3 }, { origin: "http://site.test" }), 200);
});

test("spending paths stop at the limit, per visitor", async () => {
  const { SPEND_LIMITS } = await import("../lib/verex-gate");
  for (const [path, kind] of [["/faucet", "faucet"], ["/relayer/7702/setup", "relayer"], ["/relayer/safe/exec", "relayer"], ["/aa/bundler", "aa"], ["/orders", "order"]] as const) {
    const ip = { "x-forwarded-for": `10.${path.length}.0.1` };
    const [, each] = SPEND_LIMITS[kind];
    for (let i = 0; i < each; i++) await passed(1, () => call("POST", path, { address: ME }, ip), 200);
    const last = await call("POST", path, { address: ME }, ip);
    assert.equal(last.status, 429);
    assert.ok(Number(last.res.headers.get("retry-after")) > 0);
    // 같은 대역의 다른 주소도 같은 사람으로 센다. 지어낸 앞자리 주소는 소용이 없다.
    assert.equal((await call("POST", path, { address: ME }, { "x-forwarded-for": `1.2.3.4, 10.${path.length}.0.77` })).status, 429);
    assert.equal((await call("POST", path, { address: ME }, { "x-forwarded-for": "77.1.1.1" })).status, 200);
  }
  // 읽기는 세지 않는다.
  await passed(1, () => call("GET", "/markets", undefined, { "x-forwarded-for": "10.7.0.1" }), 200);
});

test("with Verex down the answer is JSON with 502, and does not name its address", async () => {
  const was = process.env.VEREX_API_URL;
  process.env.VEREX_API_URL = "http://127.0.0.1:9";
  const r = await call("GET", "/markets");
  process.env.VEREX_API_URL = was;
  assert.equal(r.status, 502);
  assert.match(r.json.error, /not answering/);
  assert.doesNotMatch(JSON.stringify(r.json), /127\.0\.0\.1|ECONN/);
});
