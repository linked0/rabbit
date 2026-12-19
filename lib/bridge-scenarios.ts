// Bridge & Swap 데모(/live/bridge)의 시나리오 여섯 (2026-12-19). 화면과 서버가 함께 읽는다. 실제로 돌리는 코드는 lib/bridge-run.ts 다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md A5.
import { bi, type DemoScenario } from "./demo-scenarios";

export const BRIDGE_SCENARIOS: DemoScenario[] = [
  {
    id: "1",
    title: bi("Bridge and swap", "보내서 바꾸기"),
    expect: bi(
      "100 jUSD is sent on chain A, relayed, and swapped on chain B. The user holds WETH on B, and the jUSD is locked on A.",
      "A 체인에서 보낸 100 jUSD를 중계가 나르고 B 체인에서 바꿉니다. 사용자는 B에서 WETH를 받고, jUSD는 A에 잠깁니다.",
    ),
  },
  {
    id: "2",
    title: bi("Relay off", "중계가 멈췄을 때"),
    expect: bi(
      "The message waits. Nothing changes on B until the relay runs.",
      "메시지는 기다리기만 합니다. 중계가 돌 때까지 B에서는 아무것도 바뀌지 않습니다.",
    ),
  },
  {
    id: "3",
    title: bi("Replay", "같은 메시지를 두 번"),
    expect: bi(
      "The same message is delivered a second time. Router B refuses it, and nothing more is minted.",
      "이미 전달한 메시지를 한 번 더 전달합니다. 라우터 B가 거절하고, 더 발행되는 것은 없습니다.",
    ),
  },
  {
    id: "4",
    title: bi("Wrong sender", "모르는 발신자"),
    expect: bi(
      "The message comes from a contract that isn't our sender. The receiver refuses it, the message is marked failed, and no jUSD appears on B.",
      "우리 발신 컨트랙트가 아닌 곳에서 온 메시지입니다. 수신 컨트랙트가 거절해 실패로 남고, B에는 jUSD가 생기지 않습니다.",
    ),
  },
  {
    id: "5",
    title: bi("Swap fails", "스왑이 안 될 때"),
    expect: bi(
      "The minimum is twice what the pool can give. The user gets the jUSD on B instead of WETH.",
      "최소로 받을 양을 풀이 줄 수 있는 양의 두 배로 정합니다. 사용자는 WETH 대신 jUSD를 B에서 받습니다.",
    ),
  },
  {
    id: "6",
    title: bi("Forged message", "지어낸 메시지"),
    expect: bi(
      "The relay delivers a message that was never sent on A. Router B accepts it and mints jUSD from nothing. This is what the real network's checks stop.",
      "A에서 보낸 적이 없는 메시지를 중계가 전달합니다. 라우터 B는 받아들이고 근거 없는 jUSD를 발행합니다. 진짜 네트워크의 검증이 막는 일이 이것입니다.",
    ),
  },
];
