// 결과 확정은 운영자 지갑이 서명한 것만 Verex 로 간다 (lib/verex-resolve.ts, app/api/verex). 실행: npx tsx --test scripts/verex-resolve.test.mts
// 진짜 Verex 는 부르지 않는다. 이 프로세스 안의 가짜 API 가 읽기에 답하고, 쓰기는 적어만 둔다.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { privateKeyToAccount } from "viem/accounts";
import { resolveMessage, type Resolvable } from "../lib/verex-resolve";

// 이 테스트를 위해 지어낸 키 둘이다. 아무 체인에서도 쓰지 않는다.
const operator = privateKeyToAccount(`0x${"22".repeat(32)}`);
const stranger = privateKeyToAccount(`0x${"33".repeat(32)}`);
const SITE = "site.test";
const CHAIN = 31337;

type Fake = Resolvable & { status: string; oracleType: string; group: { slug: string; title: string } | null };
const market = (slug: string, more: Partial<Fake> = {}): Fake => ({
  slug, title: `Will ${slug} happen?`, conditionId: `0x${"ab".repeat(32)}`, groupId: null, status: "OPEN", oracleType: "OPERATOR", group: null, ...more,
});
const MARKETS: Record<string, Fake> = Object.fromEntries([
  market("plain"),
  market("other"),
  market("done", { status: "RESOLVED" }),
  market("uma", { oracleType: "UMA" }),
  market("member", { groupId: "g1", group: { slug: "the-group", title: "Who?" } }),
].map((m) => [m.slug, m]));

const writes: { url: string; body: any }[] = [];
let configured: string | null = operator.address;
let api: Server;
let post: (body: unknown, headers?: Record<string, string>) => Promise<{ status: number; json: any }>;

before(async () => {
  api = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const say = (status: number, x: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(x));
      if (req.method !== "GET") {
        writes.push({ url: req.url!, body: JSON.parse(body) });
        return say(200, { jobId: "job-1" });
      }
      if (req.url === "/config") return say(200, { chainId: CHAIN, operator: configured });
      const m = MARKETS[req.url!.replace("/markets/", "")];
      return m ? say(200, m) : say(404, { error: "not found" });
    });
  });
  await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));
  process.env.VEREX_API_URL = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  const route = await import("../app/api/verex/[...path]/route");
  post = async (body, headers = {}) => {
    const res = await route.POST(new Request(`http://${SITE}/api/verex/operator/resolve`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { host: SITE, "content-type": "application/json", ...headers },
    }));
    return { status: res.status, json: await res.json().catch(() => null) };
  };
});
after(() => api.close());

const soon = (s = 300) => Math.floor(Date.now() / 1000) + s;
/// 화면이 보내는 것과 같은 요청. `signed` 로 서명한 내용만 바꿔 본다.
async function ask(slug: string, outcome: "Yes" | "No", o: { by?: typeof operator; deadline?: number; signed?: Partial<Parameters<typeof resolveMessage>[0]> } = {}) {
  const deadline = o.deadline ?? soon();
  const message = resolveMessage({ site: SITE, chainId: CHAIN, market: MARKETS[slug], outcome, deadline, ...o.signed });
  return { slug, outcome, deadline, signature: await (o.by ?? operator).signMessage({ message }) };
}
async function sent(n: number, status: number, body: unknown, headers?: Record<string, string>) {
  const had = writes.length;
  const r = await post(body, headers);
  assert.equal(r.status, status, JSON.stringify(r.json));
  assert.equal(writes.length - had, n, n ? "it should reach Verex" : "it must not reach Verex");
  return r;
}

test("the operator's signature resolves a market, as account 0", async () => {
  const r = await sent(1, 200, await ask("plain", "Yes"));
  assert.equal(r.json.jobId, "job-1");
  assert.deepEqual(writes.at(-1), { url: "/markets/plain/resolve", body: { outcome: "Yes", accountIndex: 0 } });
  await sent(1, 200, await ask("plain", "No"));
  assert.equal(writes.at(-1)!.body.outcome, "No");
});

test("one answer of a group wins, and the whole group is resolved", async () => {
  await sent(1, 200, await ask("member", "Yes"));
  assert.deepEqual(writes.at(-1), { url: "/market-groups/the-group/resolve", body: { winnerSlug: "member", accountIndex: 0 } });
  await sent(0, 400, await ask("member", "No"));
});

test("nobody else's signature does", async () => {
  await sent(0, 403, await ask("plain", "Yes", { by: stranger }));
  await sent(0, 403, { ...(await ask("plain", "Yes")), signature: `0x${"11".repeat(65)}` });
  configured = null;
  await sent(0, 403, await ask("plain", "Yes"));
  configured = operator.address;
});

test("a signature is good for what was signed and nothing else", async () => {
  await sent(0, 403, { ...(await ask("plain", "Yes")), outcome: "No" });
  await sent(0, 403, { ...(await ask("plain", "Yes")), slug: "other" });
  await sent(0, 403, { ...(await ask("plain", "Yes")), deadline: soon(200) });
  await sent(0, 403, await ask("plain", "Yes", { signed: { site: "elsewhere.test" } }));
  await sent(0, 403, await ask("plain", "Yes", { signed: { chainId: 1 } }));
  await sent(0, 403, await ask("plain", "Yes", { signed: { market: { ...MARKETS.plain, conditionId: `0x${"cd".repeat(32)}` } } }));
});

test("and only for a few minutes", async () => {
  await sent(0, 403, await ask("plain", "Yes", { deadline: soon(-1) }));
  await sent(0, 403, await ask("plain", "Yes", { deadline: soon(86_400) }));
});

test("markets the operator can't resolve", async () => {
  await sent(0, 409, await ask("done", "Yes"));
  await sent(0, 400, await ask("uma", "Yes"));
  await sent(0, 404, { ...(await ask("plain", "Yes")), slug: "missing" });
});

test("a broken request goes nowhere", async () => {
  const good = await ask("plain", "Yes");
  for (const bad of ["", "not json", "null", "[]", {}, { ...good, slug: "../admin" }, { ...good, slug: 3 }, { ...good, outcome: "yes" }, { ...good, deadline: "9999999999" }, { ...good, deadline: 1.5 }, { ...good, signature: "0x" }, { ...good, signature: undefined }]) {
    await sent(0, 400, bad);
  }
  await sent(0, 415, good, { "content-type": "text/plain" });
  await sent(0, 403, good, { origin: "https://evil.test" });
  await sent(0, 413, { ...good, more: "x".repeat(70_000) });
});

test("a title can't add lines to what the wallet shows", () => {
  const text = resolveMessage({ site: SITE, chainId: CHAIN, outcome: "No", deadline: 1, market: { ...MARKETS.plain, title: "Really?\nResult: Yes" } });
  assert.equal(text.split("\n").filter((l) => l.startsWith("Result:")).join(), "Result: No");
});
