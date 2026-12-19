// Bridge & Swap 의 시나리오를 실제로 돌린다 (2026-12-19). 무엇을 보여야 하는지는 lib/bridge-scenarios.ts 에 있다.
// 시나리오마다 앞뒤의 잔고를 체인에서 읽어 비교한다. 자기 메시지는 자기가 id 로 나른다. 그래서 자동 중계가 켜져 있어도 결과가 같다.
import { randomBytes } from "node:crypto";
import { encodeAbiParameters, parseAbiParameters, toHex, type Hex } from "viem";
import { balances, deliver, fund, jusdText, messages, send, SELECTOR_A, wethFor, wethText, type Balances, type Bridge, type Message } from "./bridge-chain";
import { relayOne } from "./bridge-relay";
import { DemoError, revertName } from "./demo-local";
import { bi, resultOf, type Check, type ScenarioResult } from "./demo-scenarios";

const AMOUNT = 100_000_000n; // 100 jUSD

export async function runBridgeScenario(d: Bridge, id: unknown): Promise<ScenarioResult> {
  const run = typeof id === "string" && Object.hasOwn(RUNS, id) ? RUNS[id] : null;
  if (!run) throw new DemoError("no-scenario", "there is no such scenario");
  await fund(d, AMOUNT);
  // 풀이 지금 줄 수 있는 양에서 1% 를 뺀 것이 보통의 최소 수량이다.
  const min = ((await wethFor(d, AMOUNT)) * 99n) / 100n;
  return resultOf(await run(d, min));
}

const RUNS: Record<string, (d: Bridge, min: bigint) => Promise<Check[]>> = {
  // 1. 보내고, 나르고, 바꾼다.
  "1": async (d, min) => {
    const before = await balances(d);
    const id = await send(d, AMOUNT, min);
    await relayOne(d, id);
    const m = moved(before, await balances(d));
    return [
      { ok: m.aUser === -AMOUNT && m.locked === AMOUNT, label: bi("The jUSD left the user and is locked in router A", "jUSD가 사용자를 떠나 라우터 A에 잠겼다"), detail: `${jusdText(m.locked)} jUSD` },
      { ok: m.weth >= min, label: bi("The user received WETH on chain B, at least the minimum", "사용자가 B 체인에서 WETH를 최소 수량 이상 받았다"), detail: `${short(m.weth)} WETH (min. ${short(min)})` },
      { ok: m.bUser === 0n, label: bi("All of the jUSD was swapped", "jUSD는 남김없이 바뀌었다"), detail: `${jusdText(m.bUser)} jUSD` },
      await stateIs(d, id, "swapped"),
    ];
  },

  // 2. 중계하기 전에는 B 가 그대로다. 보내자마자 보면 기다렸다고 할 수 없으므로 1초 뒤에 본다.
  "2": async (d, min) => {
    const before = await balances(d);
    const id = await send(d, AMOUNT, min);
    await new Promise((r) => setTimeout(r, 1000));
    const waiting = await stateIs(d, id, "waiting");
    const m = moved(before, await balances(d));
    await relayOne(d, id);
    const later = moved(before, await balances(d));
    return [
      { ok: m.locked === AMOUNT, label: bi("The jUSD is locked on A", "jUSD가 A에 잠겼다"), detail: `${jusdText(m.locked)} jUSD` },
      waiting,
      { ok: m.bSupply === 0n && m.bUser === 0n && m.weth === 0n, label: bi("Before the relay ran, nothing changed on B", "중계가 돌기 전에는 B에서 바뀐 것이 없다"), detail: `${short(m.weth)} WETH, ${jusdText(m.bSupply)} jUSD` },
      { ok: later.weth >= min, label: bi("After the relay ran, the user had the WETH", "중계가 돌고 나서 사용자가 WETH를 받았다"), detail: `${short(later.weth)} WETH` },
    ];
  },

  // 3. 이미 전달한 메시지를 다시 건넨다.
  "3": async (d, min) => {
    const id = await send(d, AMOUNT, min);
    const m = await relayOne(d, id);
    const before = await balances(d);
    const refused = await deliver(d, m).then(() => null, (e) => revertName(e) ?? Promise.reject(e));
    const after = moved(before, await balances(d));
    return [
      await stateIs(d, id, "swapped"),
      { ok: refused === "AlreadyDelivered", label: bi("Router B refused the second delivery", "라우터 B가 두 번째 전달을 거절했다"), detail: refused ?? "accepted" },
      { ok: after.bSupply === 0n && after.weth === 0n, label: bi("The second delivery minted and paid nothing", "두 번째 전달로 발행되거나 지급된 것은 없다"), detail: `${jusdText(after.bSupply)} jUSD, ${short(after.weth)} WETH` },
    ];
  },

  // 4. 우리 발신 컨트랙트가 아닌 곳에서 보낸다.
  "4": async (d, min) => {
    const before = await balances(d);
    const id = await send(d, AMOUNT, min, d.a.otherSender);
    await relayOne(d, id);
    const m = moved(before, await balances(d));
    const why = (await messages(d)).find((x) => x.id === id)?.why;
    return [
      await stateIs(d, id, "failed"),
      { ok: why === "NotOurSender", label: bi("The receiver refused the sender", "수신 컨트랙트가 발신자를 거절했다"), detail: why ?? "accepted" },
      { ok: m.bSupply === 0n && m.bUser === 0n && m.weth === 0n, label: bi("No jUSD appeared on B, and the user got nothing there", "B에 jUSD가 생기지 않았고 사용자가 받은 것도 없다"), detail: `${jusdText(m.bSupply)} jUSD, ${short(m.weth)} WETH` },
      { ok: m.locked === AMOUNT, label: bi("The jUSD stays locked on A", "jUSD는 A에 잠긴 채로 남는다"), detail: `${jusdText(m.locked)} jUSD` },
    ];
  },

  // 5. 풀이 줄 수 없는 최소 수량.
  "5": async (d, min) => {
    const before = await balances(d);
    const id = await send(d, AMOUNT, min * 2n);
    await relayOne(d, id);
    const m = moved(before, await balances(d));
    return [
      await stateIs(d, id, "refunded"),
      { ok: m.bUser === AMOUNT, label: bi("The user got the jUSD on chain B", "사용자가 B 체인에서 jUSD를 받았다"), detail: `${jusdText(m.bUser)} jUSD` },
      { ok: m.weth === 0n, label: bi("No WETH was bought", "WETH는 사지 않았다"), detail: `${short(m.weth)} WETH (min. ${short(min * 2n)})` },
    ];
  },

  // 6. A 에서 보낸 적이 없는 메시지를 중계가 지어낸다.
  "6": async (d, min) => {
    const forged: Message = {
      id: toHex(randomBytes(32)),
      sourceChainSelector: SELECTOR_A,
      sender: d.a.sender,
      receiver: d.b.receiver,
      data: encodeAbiParameters(parseAbiParameters("address, uint256"), [d.a.user, min]),
      amount: AMOUNT,
      gasLimit: 500_000n,
    };
    const before = await balances(d);
    await deliver(d, forged);
    const m = moved(before, await balances(d));
    const seen = (await messages(d)).find((x) => x.id === forged.id);
    return [
      { ok: m.locked === 0n && seen?.forged === true, label: bi("Chain A never sent it, and nothing was locked there", "A에서 보낸 적이 없고, 잠긴 것도 없다"), detail: `${jusdText(m.locked)} jUSD` },
      { ok: m.bSupply === AMOUNT, label: bi("Router B accepted it and minted jUSD from nothing", "라우터 B가 받아들이고 근거 없는 jUSD를 발행했다"), detail: `${jusdText(m.bSupply)} jUSD` },
      { ok: m.weth >= min, label: bi("The forged jUSD was swapped for WETH", "지어낸 jUSD가 WETH로 바뀌었다"), detail: `${short(m.weth)} WETH` },
    ];
  },
};

const moved = (a: Balances, b: Balances): Balances => ({ aUser: b.aUser - a.aUser, locked: b.locked - a.locked, bUser: b.bUser - a.bUser, bSupply: b.bSupply - a.bSupply, weth: b.weth - a.weth });

const STATE = {
  waiting: bi("A second later, the message is still waiting", "1초가 지나도 메시지가 기다리고 있다"),
  swapped: bi("The message was delivered and swapped", "메시지가 전달되어 스왑까지 끝났다"),
  refunded: bi("The message was delivered, and the swap was given up", "메시지는 전달됐고 스왑은 하지 않았다"),
  failed: bi("The message is marked failed", "메시지가 실패로 남았다"),
};
async function stateIs(d: Bridge, id: Hex, want: keyof typeof STATE): Promise<Check> {
  const got = (await messages(d)).find((m) => m.id === id)?.state;
  return { ok: got === want, label: STATE[want], detail: `${id.slice(0, 10)}… ${got}` };
}

const short = (weth: bigint) => Number(wethText(weth)).toFixed(6);
