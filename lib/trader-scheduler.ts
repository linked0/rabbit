import type { Address } from "viem";
import { cancelWaiting } from "./trader-order";
import { runTraderTick } from "./trader-tick";

// Trading Agent 의 스케줄러 (B5, 2026-12-16). 서버의 타이머 하나라서 탭을 닫아도 돈다. 서버가 다시 시작하면 멈춘다.
// lib/agent-scheduler.ts 와는 따로다. 그쪽은 쇼핑 에이전트의 것이고, 둘이 함께 돌아도 서로 모른다.
// globalThis 에 두는 이유: Next dev 는 라우트마다 모듈을 따로 만들고, 고칠 때마다 다시 만든다.

export type TraderRun = {
  running: boolean;
  approvalId: string | null;
  owner: Address | null;
  intervalSec: number;
  startedAt: string | null;
  runs: number;
  lastRunAt: string | null;
  lastError: string | null;
  /// 스스로 멈춘 이유. rules: 볼 규칙이 없다. approval: 승인이 끝났다.
  ended: "rules" | "approval" | null;
};
type Store = TraderRun & { timer: ReturnType<typeof setInterval> | null; inflight: Promise<void> | null };

const g = globalThis as { __traderScheduler?: Store };
const store: Store = (g.__traderScheduler ??= {
  running: false, approvalId: null, owner: null, intervalSec: 15, startedAt: null, runs: 0, lastRunAt: null, lastError: null, ended: null,
  timer: null, inflight: null,
});

function halt() {
  if (store.timer) clearInterval(store.timer);
  store.timer = null;
  store.running = false;
}

/// 앞의 틱이 아직 돌고 있으면 건너뛴다.
function tick() {
  if (store.inflight || !store.approvalId) return;
  const id = store.approvalId;
  store.inflight = (async () => {
    try {
      const { over } = await runTraderTick(id);
      store.lastError = null;
      if (!over) return;
      halt();
      store.ended = over;
      // 승인이 끝난 뒤에 남은 주문은 체결될 수 없고, 다시 승인하면 되살아난다. 그래서 거둬들인다.
      if (over === "approval" && store.owner) {
        const { failed } = await cancelWaiting(store.owner);
        if (failed) store.lastError = `${failed} waiting order(s) couldn't be cancelled`;
      }
    } catch (e) {
      store.lastError = String(e instanceof Error ? e.message : e).slice(0, 300);
      console.error("[trader] tick", e instanceof Error ? e.name : e);
    }
  })().finally(() => {
    store.runs += 1;
    store.lastRunAt = new Date().toISOString();
    store.inflight = null;
  });
}

/// 시작하자마자 한 번 돌고, 그 뒤로 간격마다 돈다. 이미 돌고 있으면 false.
export async function startTrader(a: { approvalId: string; owner: Address; intervalSec: number }): Promise<boolean> {
  await store.inflight; // 멈춘 실행의 마지막 틱이 새 실행의 상태를 건드리지 않게
  if (store.running) return false;
  Object.assign(store, { ...a, running: true, startedAt: new Date().toISOString(), runs: 0, lastRunAt: null, lastError: null, ended: null });
  tick();
  store.timer = setInterval(tick, a.intervalSec * 1000);
  return true;
}

/// 타이머를 멈추고 → 돌고 있던 틱이 끝나기를 기다리고 → 이 소유자의 미체결 주문을 취소한다.
/// 기다리지 않으면 취소가 끝난 뒤에 그 틱이 주문을 낼 수 있다. 이미 멈춰 있어도 취소는 한다(서버가 다시 시작했을 수 있다).
export async function stopTrader(owner: Address): Promise<{ cancelled: number; failed: number }> {
  if (store.owner?.toLowerCase() === owner.toLowerCase()) halt();
  await store.inflight;
  return cancelWaiting(owner);
}

export function traderRun(): TraderRun {
  const { timer: _t, inflight: _i, ...run } = store;
  return run;
}
