// 로컬 데모 다섯 개(Bridge & Swap · jKRW · Hook Trap · Combo Vault · Weekend Price)가 함께 쓰는 시나리오의 모양 (2026-12-19).
// 서버 라우트, 화면(app/live/_demo), scripts/demo-e2e.mts 가 같은 타입을 쓴다. 클라이언트에서도 읽으므로 서버 코드를 넣지 않는다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md F8.
export type Bi = { ko: string; en: string };
export const bi = (en: string, ko: string): Bi => ({ en, ko });

/// 한 시나리오. id 는 계획의 번호("1" … "8")다.
export type DemoScenario = { id: string; title: Bi; expect: Bi };
/// 시나리오가 끝난 뒤 실제로 본 것 하나. detail 은 본 값이다: 숫자나 에러 이름이면 문자열, 말이 섞이면 두 언어로.
export type Check = { ok: boolean; label: Bi; detail?: string | Bi };
/// POST <api>/scenario 의 답. 검사가 하나도 없으면 통과가 아니다.
export type ScenarioResult = { ok: boolean; checks: Check[] };

export const resultOf = (checks: Check[]): ScenarioResult => ({ ok: checks.length > 0 && checks.every((c) => c.ok), checks });
