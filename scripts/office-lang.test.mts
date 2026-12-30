// The Agora's talk in Korean and English (lib/office/spec.ts langOf, said). NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" npx tsx --test scripts/office-lang.test.mts
import test from "node:test";
import assert from "node:assert/strict";
import { plain } from "../app/live/town/talk";
import { langOf, said } from "../lib/office/spec";

test("a text's language is the one it is mostly written in", () => {
  assert.equal(langOf("계획의 중심은 이거예요."), "ko");
  assert.equal(langOf("The plan is simple."), "en");
  assert.equal(langOf("H1은 git reset --hard, force-push 를 막는 훅이에요"), "ko"); // Korean around English names
  assert.equal(langOf("Jay said 안녕 to everyone in the meeting room today"), "en");
  assert.equal(langOf("85% → 90%"), null);
  assert.equal(langOf(""), null);
});

test("an agent's line has both languages from the start", () => {
  const x = { text: "Costs may fall.", ko: "비용이 내려갈 수 있어요.", en: null };
  assert.deepEqual(said(x, "en"), { text: "Costs may fall.", missing: false });
  assert.deepEqual(said(x, "ko"), { text: "비용이 내려갈 수 있어요.", missing: false });
});

test("a line Jay wrote in one language is missing in the other until it is translated", () => {
  const ko = "저는 정보만 제공한 거예요.";
  assert.deepEqual(said({ text: ko }, "ko"), { text: ko, missing: false });
  assert.deepEqual(said({ text: ko }, "en"), { text: ko, missing: true });
  assert.deepEqual(said({ text: ko, en: "I only gave information." }, "en"), { text: "I only gave information.", missing: false });
  assert.deepEqual(said({ text: "Only facts." }, "ko"), { text: "Only facts.", missing: true });
});

test("a line with no words in it needs no translation", () => {
  assert.deepEqual(said({ text: "👍 100%" }, "en"), { text: "👍 100%", missing: false });
  assert.deepEqual(said({ text: "👍 100%" }, "ko"), { text: "👍 100%", missing: false });
});

test("in the game a line loses its markdown marks, but not the signs inside its sentences", () => {
  assert.equal(plain("Check Settings > Usage, and issue #12."), "Check Settings > Usage, and issue #12.");
  assert.equal(plain("## Plan\n\n> **One** step, `claude -p` and done_when"), "Plan\nOne step, claude -p and done_when");
});
