// lib/hacker-history.ts 를 다시 만든다: 해킹이 있던 날부터 오늘까지, 한국 시간 자정마다 추적 지갑의 ETH 합계.
// lib/hacker-changes.ts 도 다시 만든다: 11월 2일부터 지난 정시까지, 지갑마다 잔액이 움직인 시간을 한 줄씩. 그 뒤는 페이지가 읽으므로
// 자주 돌릴 필요는 없다 — 다만 오래 안 돌리면 첫 화면이 읽을 것이 늘어난다.
// lib/hacker-wallets.ts 의 목록을 바꿨을 때 돌린다 (과거 합계가 목록에 따라 달라진다). 읽기만 하고 키는 필요 없다.
//   npx tsx scripts/hacker-history.mts
import { writeFileSync } from "node:fs";
import tracker from "../lib/hacker-tracker.ts";

import { SPLIT_WALLETS } from "../lib/hacker-wallets.ts";

const { blockAt, currentBlock, dailyTotals, readChanges, snapshot, WALLETS } = tracker;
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

const until = Math.floor(at / 3600) * 3600;
const mark = { at: until, block: await blockAt(until, { block, at }) };
const start = days.find((d) => d.date === "2026-11-02")!; // 들어오던 ETH 가 멈춘 날
const from = { at: Date.parse("2026-11-02T00:00:00+09:00") / 1000, block: start.block };
const changes = (await readChanges(from, mark.block, SPLIT_WALLETS.map((s) => s.address))).filter((c) => c.at < until);
const round = (x: number) => Math.round(x * 10) / 10;
writeFileSync(
  new URL("../lib/hacker-changes.ts", import.meta.url),
  `// scripts/hacker-history.mts 가 만든 파일 — 손으로 고치지 않는다.
// 추적 지갑의 잔액이 1 ETH 넘게 움직인 시간마다 한 줄, 새것부터. CHANGES_UNTIL 뒤는 페이지가 직접 읽는다.
import type { Change, Mark } from "./hacker-tracker";

export const CHANGES_UNTIL: Mark = { at: ${mark.at}, block: ${mark.block} };

export const CHANGES: Change[] = [
${changes.map((c) => `  { at: ${c.at}, address: "${c.address}", left: ${round(c.left)}, delta: ${round(c.delta)} },`).join("\n")}
];
`,
);
console.log(changes.length, "changes", changes[0], changes.at(-1));
