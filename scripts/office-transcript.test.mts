// Tests for lib/office/transcript.ts — the text file Agent Office saves (2026-12-15).
//   node --test scripts/office-transcript.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { kst, transcriptName, transcriptText, type Transcript } from "../lib/office/transcript.ts";

const base: Transcript = {
  lang: "ko", no: 2, title: "이더리엄은 언제까지?", running: true,
  startedAt: "2026-12-15T05:47:57.207Z", savedAt: "2026-12-15T16:10:00.000Z",
  people: [{ name: "진행자", desc: "대화를 연다" }, { name: "Jay", desc: "주인" }],
  lines: [
    { who: "진행자", at: "2026-12-15T05:48:03.317Z", by: "Claude Opus 5.5 · medium", text: "첫 의견" },
    { who: "Jay", at: "2026-12-15T05:48:26.848Z", by: null, text: "  기사 하나\r\n\r\n- 둘째 줄  " },
  ],
  missing: 0,
};

test("1 times are KST, and the day rolls over", () => {
  assert.equal(kst("2026-12-15T05:48:03.317Z"), "2026-12-15 14:48");
  assert.equal(kst("2026-12-15T16:10:00.000Z"), "2026-12-16 01:10");
});

test("2 every turn is there, in order, with who · when · model", () => {
  const out = transcriptText(base);
  assert.ok(out.includes("주제 #2: 이더리엄은 언제까지?"));
  assert.ok(out.includes("[1] 진행자 · 2026-12-15 14:48 · Claude Opus 5.5 · medium\n첫 의견\n"));
  assert.ok(out.indexOf("[1]") < out.indexOf("[2]"));
});

test("3 Jay's line has no model, and keeps its line breaks", () => {
  assert.ok(transcriptText(base).endsWith("[2] Jay · 2026-12-15 14:48\n기사 하나\n\n- 둘째 줄\n"));
});

test("4 missing turns are said, and the numbering starts after them", () => {
  const out = transcriptText({ ...base, missing: 40 });
  assert.ok(out.includes("앞쪽 40마디"));
  assert.ok(out.includes("[41] 진행자"));
  assert.ok(!transcriptText(base).includes("앞쪽"));
});

test("5 English file has no Korean labels", () => {
  const out = transcriptText({ ...base, lang: "en", title: "x", people: [], lines: [] });
  assert.ok(!/[가-힣]/.test(out));
});

test("6 file name: no forbidden characters, short, dated", () => {
  assert.equal(transcriptName(2, "과연 이더리엄은 언제까지 떨어질 것인가?", base.startedAt!), "agent-office-2-과연-이더리엄은-언제까지-떨어질-것인가-2026-12-15.txt");
  assert.equal(transcriptName(3, "../a\\b:c*?\"<>|\n", base.startedAt!), "agent-office-3-a-b-c-2026-12-15.txt");
  assert.equal(transcriptName(4, "???", base.startedAt!), "agent-office-4-2026-12-15.txt");
  assert.ok(Array.from(transcriptName(5, "가".repeat(200), base.startedAt!)).length < 85);
});
