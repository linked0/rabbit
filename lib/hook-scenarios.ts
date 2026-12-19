// Hook Trap 데모의 시나리오 여섯 개와, 화면과 서버가 함께 쓰는 상태의 모양 (2026-12-19). 클라이언트에서도 읽는다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md C3. 실행은 lib/hook-run.ts.
import { bi, type DemoScenario } from "./demo-scenarios";

export const HOOK_SCENARIOS: DemoScenario[] = [
  {
    id: "1",
    title: bi("Control pool", "훅이 없는 풀"),
    expect: bi("The quote and the trade agree. Both show the pool's 0.3% fee.", "견적과 거래가 같습니다. 둘 다 풀의 수수료 0.3%가 빠진 금액입니다."),
  },
  {
    id: "2",
    title: bi("Quote trap, careless quote", "견적 함정, 허술한 견적"),
    expect: bi("The quote says the fee is 0%. The trade pays 20%.", "견적은 수수료가 0%라고 합니다. 거래에서는 20%를 냅니다."),
  },
  {
    id: "3",
    title: bi("Quote trap, careful quote", "견적 함정, 꼼꼼한 견적"),
    expect: bi(
      "Quoted with the trade's own sender and gas limit, over three blocks, the 20% shows before anything is signed.",
      "거래를 보낼 계정과 가스 한도를 그대로 넣어 세 블록에 걸쳐 견적을 내면, 서명하기 전에 20%가 보입니다.",
    ),
  },
  {
    id: "4",
    title: bi("Minimum output", "최소 수령액"),
    expect: bi(
      "The trader sets a minimum from the careless quote. The trapped trade reverts, and only the gas is lost.",
      "허술한 견적을 보고 최소 수령액을 정해 둡니다. 함정에 걸린 거래는 되돌려지고, 가스비 말고는 잃는 것이 없습니다.",
    ),
  },
  {
    id: "5",
    title: bi("Honeypot", "허니팟"),
    expect: bi(
      "Buying works. Selling returns a tenth. The quote shows the same cut, so comparing a quote with the trade doesn't catch it.",
      "사는 것은 됩니다. 팔면 10분의 1만 돌아옵니다. 견적도 똑같이 깎여 나오므로, 견적과 거래를 비교해서는 잡을 수 없습니다.",
    ),
  },
  {
    id: "6",
    title: bi("Family block", "같은 코드 차단"),
    expect: bi(
      "The block list starts without this code. After one bad sell, a second pool with the same hook code is refused before the trade.",
      "처음에는 차단 목록에 이 코드가 없습니다. 나쁜 매도가 한 번 나온 뒤에는, 훅 코드가 같은 두 번째 풀이 거래 전에 거절됩니다.",
    ),
  },
];

export type PoolName = "control" | "trap" | "honeypot" | "twin";

/// 견적 하나: 받을 금액과, 풀의 가격에서 빠진 몫.
export type Quoted = { out: string; missing: string };
/// GET /api/hooks/state 의 답. 금액은 소수 둘째 자리까지의 글자다.
export type HookState = {
  trader: { address: string; cash: string; meme: string };
  /// 지금 tMEME 100개를 팔 때의 두 견적. family 는 훅 바이트코드의 해시이고, 훅이 없으면 null.
  pools: { name: PoolName; hook: string | null; family: string | null; blocked: boolean; careless: Quoted; careful: Quoted }[];
  blocked: { family: string; hook: string; paidOut: string; got: string; tx: string }[];
};
