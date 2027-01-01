import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeFunctionData, erc20Abi, HttpRequestError, parseEther, RpcRequestError, TimeoutError, UnknownRpcError, type Address } from "viem";

// 카페의 지불과 토끼 카드의 셈 (2026-12-27): 서버가 전하는 송금은 계산서와 똑같은 것뿐이고, "지금 여기"와 할 일은 앨리스가 있는 곳을 따른다.
// 실행: NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/town-pay.test.mts
const { paysBill, tillOf, unanswered } = await import("../lib/town-money.ts");
const { CAKES, DRINKS, mealKey, mealOf, treatOf } = await import("../app/live/town/menu.ts");
const { SHOWN, nearby } = await import("../app/live/town/nearby.ts");
const { sentences } = await import("../app/live/town/voice.ts");
const { npcOf } = await import("../app/live/town/npcs.ts");
const { CAFE, JAY, PLACES, START, doorOf, seatAt } = await import("../app/live/town/places.ts"), { LIFT, VIEWS, toGround } = await import("../app/live/town/ground.ts");

const token = `0x${"11".repeat(20)}` as Address, till = `0x${"22".repeat(20)}` as Address, other = `0x${"33".repeat(20)}` as Address;
const pays = (to: Address, n: string) => encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, parseEther(n)] });
const bill = { token, till, price: 14 }, good = { chainId: 313370, to: token, value: 0n, data: pays(till, "14") };

test("the site passes on the café's bill and no other transaction", () => {
  assert.ok(paysBill(good, bill));
  const bad: [string, object][] = [["another chain", { chainId: 11155111 }], ["no chain", { chainId: undefined }], ["another token", { to: other }], ["a new contract", { to: null }], ["ETH along with it", { value: 1n }],
    ["to somebody else", { data: pays(other, "14") }], ["too little", { data: pays(till, "13.999") }], ["too much", { data: pays(till, "15") }], ["no data", { data: undefined }], ["not a call", { data: "0x1234" }],
    ["an approval", { data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [till, parseEther("14")] }) }]];
  for (const [why, x] of bad) assert.equal(paysBill({ ...good, ...x }, bill), false, why);
});
test("the robot has a wallet of its own, always the same one", () => {
  const a = `0x${"ab".repeat(32)}` as const, b = `0x${"cd".repeat(32)}` as const;
  assert.equal(tillOf(a), tillOf(a)); assert.notEqual(tillOf(a), tillOf(b));
});
test("a payment that got no answer may have been taken; one the chain refused was not", () => {
  const to = { body: {}, url: "http://localhost" }, refused = new RpcRequestError({ ...to, error: { code: -32000, message: "insufficient funds for gas" } });
  assert.ok(unanswered(new TimeoutError(to))); assert.ok(unanswered(new HttpRequestError({ url: to.url, details: "socket hang up" }))); assert.ok(unanswered(new UnknownRpcError(new TimeoutError(to))));
  for (const e of [refused, new UnknownRpcError(refused), new Error("something else"), null]) assert.equal(unanswered(e), false);
});
test("the menu knows its own treats only", () => { for (const t of [...DRINKS, ...CAKES]) assert.equal(treatOf(t.key), t); for (const k of ["tea", "", null, undefined, "constructor"]) assert.equal(treatOf(k), undefined); });

test("an order is one drink and one cake or bake, at the price of the two", () => {
  for (const d of DRINKS) for (const c of CAKES) { const m = mealOf(mealKey(d.key, c.key)); assert.equal(m?.price, d.price + c.price); assert.equal(m?.drink, d); assert.equal(m?.cake, c); for (const l of ["ko", "en"] as const) assert.ok(m!.name[l].includes(d.name[l]) && m!.name[l].includes(c.name[l])); }
  for (const k of ["latte", "croissant", "latte+", "+croissant", "croissant+latte", "latte+latte", "latte+croissant+muffin", "latte+croissant+", "latte+constructor", "", null, undefined, 7, ["latte", "croissant"]]) assert.equal(mealOf(k), undefined, String(k));
});

const none = new Set<string>(), jay = { jay: { x: JAY[0], z: JAY[1] } }, at = (x: number, z: number) => ({ x, z });
const ids = (n: { todo: { id: string }[] }) => n.todo.map((t) => t.id);
test("the card says where Alice is", () => {
  assert.match(nearby(at(...START), {}, null, none).key, /^square:/);
  assert.equal(nearby(at(CAFE.order[0], CAFE.order[1]), jay, null, none).key, "cafe:counter");
  assert.equal(nearby(at(JAY[0] + 1.5, JAY[1]), jay, null, none).key, "who:jay");
  for (const p of PLACES) { const [x, z] = toGround(...doorOf(p)), n = nearby(at(x, z), {}, null, none); assert.equal(n.key, `door:${p.key}`); assert.ok(n.lines.every((l) => l.ko && l.en), p.key); assert.equal(n.todo[0].id, "now:enter"); assert.equal(n.todo[0].key, p.key); }
  for (const v of VIEWS) { const n = nearby(at(...v.at), {}, null, none); assert.equal(n.key, `view:${v.key}`); assert.ok(n.lines.every((l) => l.ko && l.en)); assert.ok(!ids(n).includes(`view:${v.key}`), "she isn't sent where she is"); }
  assert.equal(nearby(at(...LIFT.low), {}, null, none).key, "grass"); assert.equal(nearby(at(0, -200), {}, null, none).key, "top");
});
test("sitting at a table she isn't at the counter, however near that is, and isn't sent there", () => {
  const { at: [x, z], chair } = seatAt(0), n = nearby({ x, z, seat: chair }, {}, null, none); assert.equal(nearby(at(x, z), {}, null, none).key, "cafe:counter", "the first table is that near"); assert.equal(n.key, "cafe:in"); assert.ok(!ids(n).includes("now:cafe") && !ids(n).includes("now:barista"));
});
test("at the café it follows the order", () => {
  const c = at(CAFE.order[0], CAFE.order[1]);
  for (const stage of ["checking", "gift", "paying", "making", "bringing", "served"] as const) { const n = nearby(c, {}, { item: "latte+croissant", stage }, none); assert.equal(n.key, `cafe:latte+croissant:${stage}`); assert.equal(n.lines.length, 1); for (const l of ["ko", "en"] as const) assert.match(n.lines[0][l], /18 JYVE\. \S/, stage); assert.ok(!/undefined/.test(n.lines[0].ko + n.lines[0].en)); }
  assert.equal(nearby(c, {}, { item: "latte+croissant", stage: "done" }, none).key, "cafe:counter");
});
test("three things to do, none twice, and none already done", () => {
  const spots = [at(...START), at(CAFE.order[0], CAFE.order[1]), at(JAY[0] + 1.5, JAY[1]), ...PLACES.map((p) => at(...toGround(...doorOf(p))))];
  for (const s of spots) { const l = ids(nearby(s, jay, null, none)); assert.equal(l.length, SHOWN); assert.equal(new Set(l).size, l.length); }
  assert.deepEqual(ids(nearby(at(...START), {}, null, none)), ["order", "ask:jay", "enter:verex"]);
  assert.deepEqual(ids(nearby(at(...START), {}, null, new Set(["order", "ask:jay"]))), ["enter:verex", "agora", "enter:exchange"]);
  const all = new Set(["order", "ask:jay", "agora", ...VIEWS.map((v) => `view:${v.key}`), ...PLACES.map((p) => `enter:${p.key}`)]);
  assert.deepEqual(ids(nearby(at(...START), {}, null, all)), []);
});
test("everybody out on the square but the barista and the rabbit says who they are, in both languages", () => { for (const k of ["jay", "bot-market", "bot-assets", "bot-money", "bot-chain"]) { const a = npcOf(k)?.about; assert.ok(a?.ko && a.en, k); assert.match(a.ko, /[가-힣]/); assert.doesNotMatch(a.en, /[가-힣]/); } });

test("an answer is read a sentence at a time while it is still coming", () => {
  assert.deepEqual(sentences("안녕하세요. 여기는", 0, false), [["안녕하세요."], 6]);
  assert.deepEqual(sentences("안녕하세요. 여기는 카페예요.", 6, false), [[], 6]); // 마침표 뒤에 무엇이 올지 아직 모른다
  assert.deepEqual(sentences("안녕하세요. 여기는 카페예요.", 6, true), [["여기는 카페예요."], 16]);
  assert.deepEqual(sentences("It costs 1.5 JYVE. **Good** one!", 0, true)[0], ["It costs 1.5 JYVE.", "Good one!"]);
  assert.deepEqual(sentences("끝. ☕", 0, true)[0], ["끝."]); // 읽을 글자가 없는 조각은 읽지 않는다
});
