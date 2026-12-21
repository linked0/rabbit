// 이 사이트로 옮겨 온 서비스 화면들의 계산 — 거래소, 공급 시뮬레이션, DeFi 연습 풀, 지갑 미리보기, 데브넷 찾아보기 (2026-12-20).
// 네트워크를 쓰지 않는다. 실행: NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/services.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAbiParameters, encodeErrorResult, pad, parseAbi, parseEther, parseUnits, type Address, type Hex } from "viem";
import { amountOut, atLeast } from "../lib/exchange";
import { SIM_START, gapOf, simulate, type Sim, type SimAction } from "../lib/supply-sim";
import { PRACTICE_START, practice, rateOf, sharesFor } from "../lib/defi";
import { read, whyReverted, type Log } from "../lib/wallet-preview";
import { devnetPage } from "../lib/devnet-public";
import { JAYVERSE } from "../lib/jayverse";
import { EXCHANGE, JYVE } from "../lib/sepolia";

test("교환 견적은 컨트랙트의 식과 같고, 수수료만큼 풀이 커진다", () => {
  const [jusd, jyve] = [parseUnits("250000", 6), parseEther("1000000")];
  const out = amountOut(parseUnits("100", 6), jusd, jyve);
  assert.equal(out, 398_641_021_960_442_175_660n); // 같은 식을 다른 언어로 따로 계산한 값
  assert.ok((jusd + parseUnits("100", 6)) * (jyve - out) > jusd * jyve);
  assert.equal(atLeast(1000n), 990n);
  assert.equal(amountOut(0n, jusd, jyve), 0n);
  assert.equal(amountOut(1n, 0n, jyve), 0n);
});

const run = (...a: SimAction[]): Sim => a.reduce(simulate, SIM_START);
test("검사가 없으면 담보 없는 토큰이 준비금을 비운다", () => {
  const s = run({ type: "lock", amount: 100 }, { type: "bug", amount: 400 }, { type: "redeem", amount: 500 });
  assert.equal(s.locked, -400);
  assert.equal(s.log.at(-1)!.kind, "bad");
});
test("검사가 먼저 돌면 브리지가 멈추고 출금은 막힌다", () => {
  const s = run({ type: "lock", amount: 100 }, { type: "bug", amount: 400 }, { type: "check" }, { type: "redeem", amount: 500 });
  assert.equal(s.halted, true);
  assert.equal(s.locked, 100);
  assert.equal(gapOf(s), 400);
});
test("정상 브리지는 검사를 통과하고, 가진 만큼만 나간다", () => {
  const s = run({ type: "lock", amount: 100 }, { type: "check" }, { type: "redeem", amount: 100 }, { type: "redeem", amount: 1 });
  assert.deepEqual([s.halted, s.locked, s.minted, s.mine, s.log.at(-1)!.kind], [false, 0, 0, 0, "warn"]);
});

test("연습 풀: 보상은 하나의 값을 올리고, 나중에 온 사람은 그 값으로 지분을 받는다", () => {
  const p = [{ type: "deposit", eth: 10 }, { type: "reward", eth: 2 }, { type: "deposit", eth: 11 }].reduce((s, m) => practice(s, m as never), PRACTICE_START);
  assert.ok(Math.abs(rateOf(p) - 1.1) < 1e-9);
  assert.ok(Math.abs(p.mine - 20) < 1e-9);
  assert.deepEqual(practice({ ...PRACTICE_START, pooled: 1.5 }, { type: "slash", eth: 1 }).pooled, 1.5); // 풀을 바닥내지 않는다
  assert.equal(sharesFor(5n, 0n, 0n), 5n);
  assert.equal(sharesFor(110n, 220n, 200n), 100n);
});

const me = "0x1111111111111111111111111111111111111111" as Address, other = "0x2222222222222222222222222222222222222222" as Address;
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", APPROVAL = "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925";
const log = (topic: Hex, a: Address, b: Address, v: bigint, address: Address = JYVE): Log => ({ address, topics: [topic, pad(a), pad(b)], data: encodeAbiParameters([{ type: "uint256" }], [v]) });
const tokens = { [JYVE.toLowerCase()]: { symbol: "JYVE", decimals: 18 } };
const titles = (r: ReturnType<typeof read>) => r.warnings.map((w) => w.title.en);

test("미리보기: 나가기만 하면 묻고, 들어오는 것이 있으면 묻지 않는다", () => {
  const out = read([log(TRANSFER, me, other, parseEther("3"))], me, 0n, tokens);
  assert.deepEqual(out.deltas.map((d) => `${d.text} ${d.symbol}`), ["−3 JYVE"]);
  assert.deepEqual(titles(out), ["You get nothing back"]);
  const swap = read([log(TRANSFER, other, me, parseEther("3"))], me, parseEther("1"), tokens);
  assert.deepEqual(swap.deltas.map((d) => `${d.text} ${d.symbol}`), ["−1 ETH", "+3 JYVE"]);
  assert.deepEqual(titles(swap), []);
});
test("미리보기: 허용은 한도와 상대를 보고 경고한다", () => {
  assert.deepEqual(titles(read([log(APPROVAL, me, other, 2n ** 256n - 1n)], me, 0n, tokens)), ["Unlimited approval"]);
  assert.deepEqual(titles(read([log(APPROVAL, me, other, 5n)], me, 0n, tokens)), ["Approval to an unknown address"]);
  assert.deepEqual(titles(read([log(APPROVAL, me, EXCHANGE, 5n)], me, 0n, tokens)), []);
  assert.deepEqual(titles(read([log(APPROVAL, me, other, 0n)], me, 0n, tokens)), []); // 허용을 거두는 것
  assert.deepEqual(titles(read([log(APPROVAL, other, me, 2n ** 256n - 1n)], me, 0n, tokens)), []); // 남의 허용
});
test("미리보기: NFT 와 ETH 를 흉내 낸 기록은 세지 않는다", () => {
  const nft: Log = { address: other, topics: [TRANSFER, pad(me), pad(other), pad("0x07")], data: "0x" };
  const eth = log(TRANSFER, me, other, 5n, "0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF".toLowerCase().replace(/f$/, "e") as Address);
  assert.deepEqual(read([nft, eth], me, 5n, tokens).deltas.map((d) => d.symbol), ["ETH"]);
});
test("되돌린 이유를 읽는다", () => {
  const abi = parseAbi(["error Error(string reason)", "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)"]);
  assert.equal(whyReverted(encodeErrorResult({ abi, errorName: "Error", args: ["slippage"] })), "slippage");
  assert.match(whyReverted(encodeErrorResult({ abi, errorName: "ERC20InsufficientBalance", args: [me, 1n, 2n] })), /^ERC20InsufficientBalance\(/);
  assert.equal(whyReverted(undefined), "no reason given");
  assert.equal(whyReverted("0x12345678"), "unknown error 0x12345678");
});

test("데브넷 찾아보기는 블록, 트랜잭션, 주소만 알아본다", () => {
  assert.equal(devnetPage(" 12 "), "/live/chains/devnet/block/12");
  assert.equal(devnetPage("007"), "/live/chains/devnet/block/7");
  assert.equal(devnetPage(`0x${"a".repeat(64)}`), `/live/chains/devnet/tx/0x${"a".repeat(64)}`);
  assert.equal(devnetPage(me), `/live/chains/devnet/address/${me}`);
  for (const bad of ["", "hello", "0x11", "-1", "1/../x", `0x${"g".repeat(40)}`]) assert.equal(devnetPage(bad), null, bad);
});
test("서비스 카드는 이 사이트 안으로만 이어진다", () => {
  for (const p of JAYVERSE) assert.ok(p.url === undefined || p.url.startsWith("/"), `${p.key}: ${p.url}`);
});
