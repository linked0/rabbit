// Weekend Price 데모의 시나리오 다섯 개 (2026-12-19). 번호와 뜻은 plan-rabbit-ccip-uniswap-bridge-demo.md E2 그대로.
import { bi, resultOf, type Bi, type Check, type DemoScenario, type ScenarioResult } from "./demo-scenarios";
import { LINE, REOPEN, VOLUME_BAR, WEEKENDS, hourLabel, type WeekendId } from "./weekend-data";
import { RULES, replay, type Replay, type RuleId } from "./weekend-rules";

/// weekend: 이 시나리오가 돌리는 주말. 화면은 누른 시나리오의 주말로 그림을 바꾼다.
export const WEEKEND_SCENARIOS: (DemoScenario & { weekend: WeekendId })[] = [
  { id: "1", weekend: "calm", title: bi("Calm weekend", "조용한 주말"), expect: bi("No rule liquidates.", "어느 규칙도 청산하지 않습니다.") },
  { id: "2", weekend: "drop", title: bi("One-hour drop", "한 시간짜리 하락"), expect: bi("“Token, instant” liquidates, and it was wrong. The other rules leave the loan alone.", "‘토큰, 즉시’가 청산하는데, 틀린 청산입니다. 나머지 규칙은 대출을 그대로 둡니다.") },
  { id: "3", weekend: "gap", title: bi("Real gap", "진짜 갭"), expect: bi("“Friday freeze” liquidates late, on Sunday night. The two token rules and “Two markets” act hours earlier, and they were right.", "‘금요일 고정’은 일요일 밤에야 청산합니다. 토큰 규칙 둘과 ‘두 시장’은 몇 시간 먼저 움직이고, 맞은 청산입니다.") },
  { id: "4", weekend: "thin", title: bi("Thin token", "거래가 적은 토큰"), expect: bi("Less than $1M trades, so the rules that use the token only warn. Nothing is liquidated.", "거래가 100만 달러에 못 미쳐서, 토큰을 쓰는 규칙은 경고만 합니다. 청산은 없습니다.") },
  { id: "5", weekend: "drop", title: bi("Warning", "경고"), expect: bi("“Warning only” stops new loans and withdrawals while the token is under the line. No loan is liquidated.", "‘경고만’은 토큰이 기준 아래인 동안 새 대출과 출금을 멈춥니다. 청산되는 대출은 없습니다.") },
];

const when = (h: number | null): Bi => (h === null ? bi("–", "–") : bi(`${hourLabel(h).en} (New York)`, `${hourLabel(h).ko} (뉴욕)`));
const usd = (n: number) => `$${n.toFixed(2)}`;
const line = (what: Bi, price: number) => bi(`${what.en} ${usd(price)}, line ${usd(LINE)}`, `${what.ko} ${usd(price)}, 기준 ${usd(LINE)}`);

export function runWeekendScenario(id: string): ScenarioResult | null {
  const scenario = WEEKEND_SCENARIOS.find((s) => s.id === id);
  if (!scenario) return null;
  const weekend = WEEKENDS.find((w) => w.id === scenario.weekend)!;
  const run = Object.fromEntries(RULES.map((r) => [r.id, replay(r.id, weekend)])) as Record<RuleId, Replay>;
  const open = weekend.hours[REOPEN].official;
  const reopens = bi("reopens at", "다시 열린 공식 가격");
  const name = (rule: RuleId) => RULES.find((r) => r.id === rule)!.name;

  const untouched = (rule: RuleId): Check => ({
    ok: run[rule].liquidatedAt === null,
    label: bi(`“${name(rule).en}” leaves the loan alone`, `‘${name(rule).ko}’ 규칙은 대출을 그대로 둔다`),
    detail: line(bi("lowest price it acted on", "이 규칙이 본 가장 낮은 가격"), Math.min(...run[rule].steps.map((s) => s.price))),
  });
  const early = (rule: RuleId): Check => ({
    ok: run[rule].right === true && run[rule].liquidatedAt! < REOPEN,
    label: bi(`“${name(rule).en}” liquidates ${REOPEN - (run[rule].liquidatedAt ?? REOPEN)} hours before the reopening, and it was right`, `‘${name(rule).ko}’ 규칙이 다시 열리기 ${REOPEN - (run[rule].liquidatedAt ?? REOPEN)}시간 전에 청산했고, 맞았다`),
    detail: when(run[rule].liquidatedAt),
  });

  switch (scenario.id) {
    case "1":
      return resultOf(RULES.map((r) => untouched(r.id)));
    case "2":
      return resultOf([
        { ok: run.instant.liquidatedAt !== null, label: bi("“Token, instant” liquidates", "‘토큰, 즉시’가 청산한다"), detail: when(run.instant.liquidatedAt) },
        { ok: run.instant.right === false, label: bi("It was wrong: the official price reopens above the line", "틀린 청산이다. 공식 가격은 기준보다 높게 다시 열린다"), detail: line(reopens, open) },
        ...(["freeze", "smoothed", "two", "warning"] as const).map(untouched),
      ]);
    case "3":
      return resultOf([
        { ok: run.freeze.liquidatedAt === REOPEN && run.freeze.right === true, label: bi("“Friday freeze” liquidates only when the official price is back", "‘금요일 고정’은 공식 가격이 돌아온 뒤에야 청산한다"), detail: when(run.freeze.liquidatedAt) },
        ...(["instant", "two", "smoothed"] as const).map(early),
      ]);
    case "4": {
      const traded = weekend.hours.reduce((sum, h) => sum + h.volume, 0);
      const noBar = replay("instant", weekend, 0);
      return resultOf([
        { ok: traded < VOLUME_BAR, label: bi("The whole weekend trades less than the bar", "주말 전체 거래량이 기준에 못 미친다"), detail: `$${Math.round(traded).toLocaleString("en-US")} / $${VOLUME_BAR.toLocaleString("en-US")}` },
        ...(["instant", "smoothed", "two"] as const).map((rule): Check => {
          const hours = run[rule].steps.filter((s) => s.stopped).length;
          return { ok: run[rule].liquidatedAt === null && hours > 0, label: bi(`“${name(rule).en}” only warns: no liquidation, new loans stopped`, `‘${name(rule).ko}’ 규칙은 경고만 한다. 청산은 없고 새 대출만 멈춘다`), detail: bi(`for ${hours} hours`, `${hours}시간 동안`) };
        }),
        { ok: noBar.right === false, label: bi("Without the bar, “Token, instant” would have liquidated, and wrongly", "기준이 없었다면 ‘토큰, 즉시’가 잘못 청산했을 것이다"), detail: when(noBar.liquidatedAt) },
      ]);
    }
    default: {
      const { steps, liquidatedAt } = run.warning;
      const under = weekend.hours.slice(0, REOPEN).flatMap((h, i) => (h.token <= LINE ? [i] : []));
      const [first, last] = [under[0], under[under.length - 1]];
      return resultOf([
        { ok: !steps[first - 1].stopped, label: bi("The hour before, new loans and withdrawals are open", "한 시간 전에는 새 대출과 출금이 열려 있다"), detail: when(first - 1) },
        { ok: under.every((h) => steps[h].stopped), label: bi("They stop while the token is under the line", "토큰이 기준 아래인 동안 멈춘다"), detail: when(first) },
        { ok: !steps[last + 1].stopped, label: bi("They open again when the token is back", "토큰이 돌아오면 다시 열린다"), detail: when(last + 1) },
        { ok: liquidatedAt === null, label: bi("The loan is not liquidated, not even after the reopening", "대출은 공식 가격이 다시 열린 뒤에도 청산되지 않는다"), detail: line(reopens, open) },
      ]);
    }
  }
}
