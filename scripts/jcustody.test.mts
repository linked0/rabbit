// JCustody 의 장부 규칙 (2026-12-23, alice docs/tasks/plan-rabbit-stock-token-entities.md E1).
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/jcustody.test.mts
// 체인은 부르지 않는다. 체인에 쓰는 일은 scripts/jbacked-e2e.mts 가 본다.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { place } from "../lib/jbroker";
import { afterFill, JCUSTODY, type Account } from "../lib/jcustody";

const SHARE = 10n ** 18n;
const DAY = { at: new Date("2026-12-16T15:00:00Z"), price: 100 };
const empty = (): Account => ({ held: 0n, seen: new Set(), log: [] });
const code = (e: unknown) => (e as { message?: string }).message;

test("a JBroker fill adds the shares it bought, and a sale takes them away", () => {
  const a = empty();
  const buy = place({ desk: "0xc1", id: 0, scenario: true }, "buy", 1000n * 10n ** 6n, DAY);
  a.held = afterFill(a, buy.id, buy);
  a.seen.add(buy.id);
  assert.equal(a.held, 10n * SHARE);
  const sell = place({ desk: "0xc1", id: 1, scenario: true }, "sell", 4n * SHARE, DAY);
  assert.equal(afterFill(a, sell.id, sell), 6n * SHARE);
});

test("the same fill is never counted twice", () => {
  const a = empty();
  const buy = place({ desk: "0xc2", id: 0, scenario: true }, "buy", 1000n * 10n ** 6n, DAY);
  a.held = afterFill(a, buy.id, buy);
  a.seen.add(buy.id);
  assert.throws(() => afterFill(a, buy.id, buy), (e) => code(e) === "SameFill");
  assert.equal(a.held, 10n * SHARE);
});

test("a fill JBroker doesn't know, or a sale of more than is held, is refused", () => {
  const a = empty();
  assert.throws(() => afterFill(a, "F999999", undefined), (e) => code(e) === "UnknownFill");
  const sell = place({ desk: "0xc3", id: 0, scenario: true }, "sell", SHARE, DAY);
  assert.throws(() => afterFill(a, sell.id, sell), (e) => code(e) === "NotHeld");
});

test("no JBacked file uses the custodian's wallet or writes to the share feed", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
  const jbacked = [...readdirSync("lib").filter((f) => f.startsWith("jbacked")).map((f) => path.join("lib", f)), ...files("app/api/jbacked"), ...files("app/live/jbacked")];
  assert.ok(jbacked.length >= 8, String(jbacked.length));
  for (const f of jbacked) {
    const s = readFileSync(f, "utf8");
    assert.ok(!s.toLowerCase().includes(JCUSTODY.toLowerCase()), `${f} holds the custodian's address`);
    assert.ok(!/function report(At)?\(/.test(s), `${f} can write to the share feed`);
  }
});

test("the routes: JBroker's state locally, and every JBroker and JCustody route answers 403 on the deployed site", async () => {
  const broker = await import("../app/api/jbroker/state/route.ts");
  const custody = await import("../app/api/jcustody/state/route.ts");
  const act = await import("../app/api/jcustody/act/route.ts");
  const post = () => act.POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "over" }) }));
  const before = process.env.APP_MODE;
  try {
    process.env.APP_MODE = "local";
    const ok = await broker.GET(new Request("http://localhost/x"));
    assert.equal(ok.status, 200);
    assert.ok(Array.isArray((await ok.json()).fills));
    process.env.APP_MODE = "cloud";
    assert.equal((await broker.GET(new Request("http://localhost/x"))).status, 403);
    assert.equal((await custody.GET(new Request("http://localhost/x"))).status, 403);
    assert.equal((await post()).status, 403);
  } finally {
    if (before === undefined) delete process.env.APP_MODE; else process.env.APP_MODE = before;
  }
});
