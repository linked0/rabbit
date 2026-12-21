// 공급 무결성 시뮬레이션 (/live/exchange/simulation) — 브리지에서 돈이 새는 과정을 돌려 본다. jayverse-token 에서 옮겨 왔다 (2026-12-20).
//
// 문을 부수지 않아도 돈은 샌다. 발행 쪽의 버그가 "유효하지만 담보가 없는" 토큰을 만들면, 출금 문은 유효한지만 묻고 그대로 내준다.
// 막는 것은 보존 법칙(발행량 == 잠긴 양)이고, 그 검사가 경보가 아니라 자동 정지에 이어져 있어야 한다.
// 화면과 테스트가 같이 쓰는 순수 함수다.
import { bi, type Bi } from "./demo-scenarios";

export type SimAction = { type: "lock" | "bug" | "redeem"; amount: number } | { type: "check" } | { type: "reset" };
export type SimLog = { kind: "info" | "ok" | "warn" | "bad"; text: Bi };
/// locked = 원래 체인에 잠긴 양(담보), minted = 건너편에서 발행된 양, mine = 내가 내줄 것을 요구할 수 있는 양.
export type Sim = { locked: number; minted: number; mine: number; halted: boolean; log: SimLog[] };

export const SIM_START: Sim = {
  locked: 0, minted: 0, mine: 0, halted: false,
  log: [{ kind: "info", text: bi("A new bridge. Nothing is locked and nothing is minted, so the two match.", "새 브리지입니다. 잠긴 것도 발행된 것도 없으니 둘이 같습니다.") }],
};
export const gapOf = (s: Sim) => s.minted - s.locked;

export function simulate(s: Sim, a: SimAction): Sim {
  const say = (next: Sim, kind: SimLog["kind"], en: string, ko: string): Sim => ({ ...next, log: [...next.log, { kind, text: bi(en, ko) }] });
  switch (a.type) {
    case "reset": return SIM_START;
    case "lock":
      if (s.halted) return say(s, "warn", "The bridge is halted, so nothing new is minted.", "브리지가 멈춰 있어서 새로 발행하지 않습니다.");
      return say({ ...s, locked: s.locked + a.amount, minted: s.minted + a.amount, mine: s.mine + a.amount }, "ok",
        `${a.amount} locked on the source chain, and the relayer minted ${a.amount} on the other side. The two still match.`,
        `원래 체인에 ${a.amount}을 잠갔고, 릴레이어가 건너편에 ${a.amount}을 발행했습니다. 둘은 여전히 같습니다.`);
    case "bug": {
      if (s.halted) return say(s, "warn", "The bridge is halted, so the bug can't mint again.", "브리지가 멈춰 있어서 버그도 더 발행하지 못합니다.");
      const next = { ...s, minted: s.minted + a.amount, mine: s.mine + a.amount };
      return say(next, "warn",
        `A bug minted ${a.amount} with nothing locked behind them. Every check says they are valid, and the reserve did not move. ${gapOf(next)} are now unbacked.`,
        `버그가 담보 없이 ${a.amount}을 발행했습니다. 어떤 검사로 봐도 유효한 토큰이고 준비금은 그대로입니다. 담보 없는 양이 이제 ${gapOf(next)}입니다.`);
    }
    case "check": {
      const gap = gapOf(s);
      if (!gap) return say(s, "ok", `Minted equals locked (${s.minted}). Every token has something behind it.`, `발행량과 잠긴 양이 같습니다(${s.minted}). 모든 토큰에 담보가 있습니다.`);
      return say({ ...s, halted: true }, "bad",
        `Minted (${s.minted}) and locked (${s.locked}) differ by ${gap}. The bridge halted by itself, and nothing can be withdrawn. Liquid's withdrawal path had no such check.`,
        `발행량(${s.minted})과 잠긴 양(${s.locked})이 ${gap}만큼 다릅니다. 브리지가 스스로 멈췄고 이제 아무것도 나가지 않습니다. 리퀴드의 출금 경로에는 이 검사가 없었습니다.`);
    }
    case "redeem": {
      if (s.halted) return say(s, "bad",
        "Withdrawal blocked, because the bridge is halted. The gate itself would have accepted these tokens, since they are valid. Only the halt stops the drain.",
        "브리지가 멈춰 있어서 출금이 막혔습니다. 출금 문만 있었다면 통과했을 겁니다. 유효한 토큰이기 때문입니다. 돈이 새는 것을 막은 것은 정지 하나입니다.");
      if (!a.amount || s.mine < a.amount) return say(s, "warn", `There is nothing to withdraw. Your balance is ${s.mine}.`, `출금할 것이 없습니다. 내 잔고는 ${s.mine}입니다.`);
      const next = { ...s, minted: s.minted - a.amount, mine: s.mine - a.amount, locked: s.locked - a.amount };
      if (next.locked < 0) return say(next, "bad",
        `The gate accepted ${a.amount} valid tokens and paid out ${a.amount}, but ${-next.locked} of them never had anything behind them. The reserve is ${next.locked}: other people's money is gone.`,
        `출금 문이 유효한 토큰 ${a.amount}을 받고 ${a.amount}을 내줬습니다. 그중 ${-next.locked}에는 담보가 없었습니다. 준비금이 ${next.locked}이 됐습니다. 다른 사람의 돈이 나간 것입니다.`);
      return say(next, "ok", `${a.amount} burned on this side and ${a.amount} released from the reserve.`, `이쪽에서 ${a.amount}을 태우고 준비금에서 ${a.amount}을 풀어 줬습니다.`);
    }
  }
}
