// Tests for how a long answer is cut into paragraphs (lib/paragraphs.ts).
//   npx tsx --test scripts/paragraphs.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paragraphs, room } from "../lib/paragraphs.ts";

// the answer in jay's picture, 2027-01-01: "이렇게 문장이 길어지면 단락을 좀 나눠서 보여줘"
const NIETZSCHE = "만세를 부르는 말이 아니에요. 『즐거운 학문』에서 장터의 미친 사람이 하는 말인데, 유럽이 자기 가치를 떠받치던 것을 이제 정말로는 믿지 않으면서도 그게 무슨 뜻인지는 아직 모른다는 이야기예요. 받침대가 빠졌는데 그 위의 집은 그대로 서 있는 셈이죠. 위험은 아무것도 중요하지 않게 되는 허무주의예요. 그래서 할 일은 가치를 스스로 만들어 보는 거고요. 앨리스 씨는 남이 정해 준 \"이래야 한다\" 중에, 정말 자기 것이라고 느끼는 건 뭐가 있어요?";
const EN = "It isn't a cheer. In The Gay Science it is a madman who says it in the market, and he means that Europe no longer truly believes in what held its values up. The base is gone, but the house still stands on it, e.g. in our habits. The danger is that nothing matters any more. So the work is to make values of your own. Which of your rules is really yours, Alice?";

test("a long answer is cut between its sentences, and no word is lost or moved", () => {
  for (const [t, least] of [[NIETZSCHE, 3], [EN, 3]] as const) { const out = paragraphs(t); assert.ok(out.split("\n\n").length >= least, out); assert.equal(out.replace(/\n\n/g, " "), t); for (const p of out.split("\n\n")) { assert.match(p, /[.!?]["”]?$/, p); assert.doesNotMatch(p, /^in our habits/); } }
});
// jay: "한단락이 … 5줄 초과로 넘지 않도록"
test("no paragraph is longer than five lines of the narrowest box, unless it is a single sentence", () => {
  for (const t of [NIETZSCHE, EN, NIETZSCHE.repeat(3), Array(30).fill("짧은 말이에요.").join(" ")]) for (const p of paragraphs(t).split("\n\n")) assert.ok(room(p) <= 180 || !/[.!?] /.test(p), `${room(p)}: ${p}`);
});
test("short answers stay whole, and lists, existing paragraphs and **bold** stay as they are", () => {
  for (const t of ["", "네, 맞아요.", "네, 맞아요. 그건 시험용 토큰이에요. 진짜 돈이 아니에요.", "- 하나예요. 둘이에요.\n- 셋이에요.", "1. 첫째예요. 둘째예요.", "첫 단락이에요.\n\n둘째 단락이에요.", "**굵은 말.** 그다음 말이에요."]) assert.equal(paragraphs(t), t);
  assert.equal(paragraphs(paragraphs(NIETZSCHE)), paragraphs(NIETZSCHE), "cutting twice changes nothing");
});
test("every chat shows its answers that way", () => {
  assert.match(readFileSync(new URL("../app/ChatText.tsx", import.meta.url), "utf8"), /paragraphs\(text\)\.split/);
  for (const f of ["JayChatClient.tsx", "JayiFloat.tsx", "live/town/ask.tsx", "live/town/genie.tsx"]) assert.match(readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8"), /chatText\(/, f);
});
