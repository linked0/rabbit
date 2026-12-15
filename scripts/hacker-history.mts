// lib/hacker-history.ts 를 다시 만든다: 해킹이 있던 날부터 오늘까지, 한국 시간 자정마다 추적 지갑의 ETH 합계.
// lib/hacker-wallets.ts 의 목록을 바꿨을 때 돌린다 (과거 합계가 목록에 따라 달라진다). 읽기만 하고 키는 필요 없다.
//   npx tsx scripts/hacker-history.mts
import { writeFileSync } from "node:fs";
import tracker from "../lib/hacker-tracker.ts";

const { currentBlock, dailyTotals, snapshot, WALLETS } = tracker;
const block = await currentBlock();
const { at } = await snapshot(block);
const days = await dailyTotals("2026-10-27", { block, at });
writeFileSync(
  new URL("../lib/hacker-history.ts", import.meta.url),
  `// scripts/hacker-history.mts 가 만든 파일 — 손으로 고치지 않는다.
// 한국 시간 자정마다 추적 지갑 ${WALLETS.length}개가 가진 ETH 의 합. 그 뒤의 날은 페이지가 직접 읽는다.
import type { DayPoint } from "./hacker-tracker";

export const HISTORY: DayPoint[] = [
${days.map((d) => `  { date: "${d.date}", block: ${d.block}, eth: ${d.eth} },`).join("\n")}
];
`,
);
console.log(days.length, "days", days[0], days.at(-1));
