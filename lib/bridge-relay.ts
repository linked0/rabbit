// Bridge & Swap 데모의 중계 (2026-12-19). 진짜 CCIP 에서는 체인링크의 노드들이 하는 일을 함수 하나가 대신한다:
// A 의 라우터가 낸 MessageSent 를 읽고, 아직 B 에 닿지 않은 것을 B 의 라우터에 건넨다.
// 무엇을 날랐는지 기억하지 않고 두 체인의 이벤트만 본다. 그래서 서버가 다시 떠도, 두 번 돌아도 결과가 같다.
import type { Hex } from "viem";
import { deliver, routerLogs, sentLogs, type Bridge, type Message } from "./bridge-chain";
import { DemoError, revertName } from "./demo-local";

/// 기다리는 메시지를 모두 나르고 그 id 를 돌려준다. B 가 실패로 적은 메시지는 건너뛴다. 이 데모에서 실패는 모르는 발신자뿐이라 다시 날라도 같다.
export async function relayAll(d: Bridge): Promise<Hex[]> {
  const seen = new Set((await routerLogs(d)).map((l) => l.args.id));
  const carried: Hex[] = [];
  for (const { args } of await sentLogs(d)) {
    if (!seen.has(args.id) && (await carry(d, args.message))) carried.push(args.id);
  }
  return carried;
}

/// 메시지 하나만 나른다. 시나리오가 자기 메시지에만 쓴다.
export async function relayOne(d: Bridge, id: Hex): Promise<Message> {
  const m = (await sentLogs(d)).find((l) => l.args.id === id)?.args.message;
  if (!m) throw new DemoError("no-message", "chain A has no such message");
  await carry(d, m);
  return m;
}

/// 다른 중계가 한발 먼저 날랐으면 그냥 넘어간다. 라우터 B 가 두 번째를 거절했을 뿐이다.
async function carry(d: Bridge, m: Message): Promise<boolean> {
  try {
    await deliver(d, m);
    return true;
  } catch (e) {
    if (revertName(e) && (await routerLogs(d)).some((l) => l.args.id === m.id)) return false;
    throw e;
  }
}
