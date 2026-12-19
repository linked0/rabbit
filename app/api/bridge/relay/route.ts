import { bridge } from "@/lib/bridge-chain";
import { relayAll } from "@/lib/bridge-relay";
import { demoRoute, oneAtATime } from "@/lib/demo-local";

// POST /api/bridge/relay {} — 기다리는 메시지를 모두 나른다. "지금 중계"와 자동 중계가 부른다.
// 시나리오와 같은 줄에 선다. 그래서 시나리오가 잔고를 비교하는 사이에 끼어들지 않는다.
export const dynamic = "force-dynamic";
export const POST = (req: Request) => demoRoute(req, () => oneAtATime("bridge", async () => ({ carried: await relayAll(await bridge()) })));
