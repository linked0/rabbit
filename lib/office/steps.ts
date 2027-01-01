// 아고라의 대화가 목표로 나아가게 하는 것 (jay, 2026-12-31: "They say the same thing in their turn after one round … make the conversation the progress into the goal, not repeating the same opinion").
//
// 그 전에는 "앞말을 받아 빠진 것을 보태라"는 규칙뿐이어서, 한 바퀴가 지나면 모델마다 앞사람의 말을 되풀이했다. 무엇이 정해졌고 무엇이 남았는지를 아무도 적어 두지 않았기 때문이다. 그래서:
//   - 말마다 맡은 일이 하나 있다(AIMS). 누가 말하든 다음 일은 차례대로 온다.
//   - 모델은 말과 함께 이번에 새로 정한 것(settled)과 다음 사람이 답할 물음(open)을 적는다. 둘은 말과 함께 저장하고, 다음 사람의 프롬프트에 정해진 것을 모두 싣는다: 거기 있는 것은 다시 말하지 않는다.
//   - 앨리스나 Jay 가 말하면 그다음 한 마디는 그 말에 답하느라 일을 맡지 않는다(aim 이 null). 대화는 그 뒤에 이어진다.
// 그래도 같은 말이 남아 있었다 (jay, 2027-01-01: "이들의 대화가 반복되지 않고, 결과를 향해서 나아갈 수 있도록 해야할 것 같아", "같은 얘기를 또하는 경우가 생기네"). 세 군데였다:
//   - 결론은 일 자체가 "정해진 것을 모아 다시 말하기"였다. 이제 모은 것은 게시판의 그림이 보여 주고, 말은 바로 쓸 수 있는 것을 하나 내놓는다: 첫 카드의 글, 팀에 보낼 말, 규칙의 문구, 명령어.
//   - 앞사람이 다음 사람의 몫까지 말해 버렸다. 이제 일마다 어디서 멈출지가 적혀 있다.
//   - 끝이 없어서, 여섯 가지 일이 몇 바퀴고 돌았다. 이제 대화에는 끝이 있다: 여섯 마디에 결론, 네 마디 더 가면 마지막 결론(AIMS, LATER). 그 뒤로는 앨리스나 Jay 가 말을 걸 때만 이어지고, 그 물음에도
//     답과 보탬 둘(FOLLOW)이면 끝난다. 그래도 나온 말이 앞말과 겹치면 받지 않는다(echo, engine.ts compose).
// 화면에는 맡은 일의 이름만 말한 이 옆에 작게 보인다. 새 창은 없다 (jay: "너무 많은 정보창을 혼란을 주지").
import type { Lang } from "../i18n";

/** `job` is what the line does, and `next` how the question that leads to it is described to whoever speaks before. */
type Aim = { ko: string; en: string; job: string; next: string };
/** What the line that ends a round says and draws. */
const READY = `Somebody who leaves the table now has it in their hands. The line may have up to 80 words. The plan itself is for the board and not for the line: the sketch, of the kind "steps", shows all of it in its order, from the start to the day of the decision.`;
export const AIMS: Aim[] = [
  { ko: "목표", en: "Goal", next: "what the goal is", job: "Set the goal. Say what this team will have when the topic is solved, as something anybody could see or count, and name the one obstacle that stands most in the way. Stop there: no word yet on what to do about it." },
  { ko: "첫걸음", en: "First step", next: "what to change first", job: "Choose the first change the team makes against that obstacle. One choice, stated as a decision, and why it goes before the other change that one would think of first. Name that other one. Stop there: no word yet on how a day with it looks." },
  { ko: "하루", en: "In practice", next: "how that works on an ordinary day", job: "Tell what happens to one real piece of work from this topic with that change in place, from the moment somebody has it to the moment it is finished: who does what, at what time, and what lies there at the end. It is the story of that one piece, and not the change described once more. People in it are called by their work, such as a developer or the lead, and never by a name." },
  { ko: "걸림돌", en: "Risk", next: "what will most likely go wrong with it", job: "Name the one thing most likely to go wrong in that story, and the guard the team puts in place against it. Something nobody has named yet." },
  { ko: "확인", en: "Check", next: "how the team will know that it works", job: "Decide how the team will know it works: the one thing to look at, how good is good enough, and the day they decide to keep it or drop it." },
  { ko: "결론", en: "Result", next: "what the team can use on Monday as it is", job: `Finish with the thing itself and not with a summary. Write out the one piece of text with which the first step begins, word for word and ready to copy: the first task as somebody would type it, the message to the team, the rule in its final words, or the command, filled in with the details of one real case. It is about beginning, not about the check, which comes later. Say who sends or posts it, and when. ${READY}` },
];
/** After the result: each line takes the plan somewhere it hasn't been, and the last one ends the talk. */
export const LATER: Aim[] = [
  { ko: "그만둘 일", en: "Stop", next: "what the team can stop doing now", job: "Choose one thing the team stops doing because of this plan, and say what that frees up and for whom." },
  { ko: "맡길 일", en: "Hand over", next: "what comes after this has worked", job: "Say what the team takes on next, once this has worked: one other kind of work, and what in it stays with a person." },
  { ko: "약한 곳", en: "Weak spot", next: "what would still break all of it", job: "Name what would still break all of it, something nobody has named yet, and change the plan so that it holds." },
  { ko: "마지막 결론", en: "Last word", next: "what the last thing to settle is", job: `End the talk. Write out the one piece of text that this round adds or changes, word for word and ready to copy, and say what the team has a month from now that it doesn't have today. ${READY}` },
];
/** How many lines with a job a talk has. After them it is over, until somebody asks something. */
export const LAST = AIMS.length + LATER.length;
/** What the two lines after an answer to Alice or Jay are for, when the talk itself has no job left to give out. Then that question is done with too. */
export const FOLLOW = [
  "Alice's question has been answered above. Don't answer it again. Show that answer at work in one concrete case: who does what, and what they see happen.",
  "Alice's question has been answered above, and an example was given. Repeat neither. Give the one thing to watch out for, and the next small step.",
];

/** What a line did for the goal: the job it had (its place in the talk, counted from 0; null for an answer to somebody at the table), what it settled, and the question it left. */
export type Step = { aim: number | null; settled: string; open: string };
export const aimOf = (n: number): Aim => [...AIMS, ...LATER][Math.min(n, LAST - 1)];
/** What a line ends: the way to the result ("result"), the whole talk ("talk"), or nothing. */
export const endOf = (step: Step | null | undefined): "result" | "talk" | null => (step?.aim === AIMS.length - 1 ? "result" : step?.aim === LAST - 1 ? "talk" : null);
/** The small name of a line's job, beside whoever says it. */
export const aimLabel = (step: Step | null | undefined, lang: Lang) => (step?.aim == null ? "" : aimOf(step.aim)[lang]);

const SHORT = 160; // 정해진 것 하나, 남은 물음 하나의 최대 글자 수
const tidy = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, SHORT) : "");
/** Whatever a model or the database gave, as a step, or null for a line from before there were any. */
export function stepOf(x: unknown): Step | null {
  if (!x || typeof x !== "object") return null;
  const { aim, settled, open } = x as Record<string, unknown>;
  return { aim: Number.isInteger(aim) && (aim as number) >= 0 ? (aim as number) : null, settled: tidy(settled), open: tidy(open) };
}

type Spoken = { agent: string; step: Step | null };
/** The next job in a talk: one further than the last line that had one. */
export const nextAim = (steps: (Step | null)[]) => steps.reduce((n, s) => (s?.aim == null ? n : Math.max(n, s.aim + 1)), 0);
export const SETTLED_KEEP = 24; // 프롬프트에 싣는 정해진 것의 수. 네 바퀴쯤이다
/** Where a talk stands: everything it has settled so far, in order, and the question on the table, which is the one the last line left. */
export const standing = (all: Spoken[]) => ({ settled: all.flatMap((l) => l.step?.settled || []).slice(-SETTLED_KEEP), open: all.at(-1)?.step?.open ?? "" });

/** The two fields that come before the line itself: a model that has to write down first what is new doesn't fill the line with what isn't. */
export const STEP_SCHEMA = {
  settled: { type: "string", description: "The one new thing that this line decides, as a short statement of the decision itself, at most 14 words. Nothing that is already settled, not in other words either." },
  open: { type: "string", description: "The question the next speaker has to answer, at most 16 words." },
};

// 앞말을 되풀이했는지 (2027-01-01). 모델에게 되풀이하지 말라고만 하면 지키지 않을 때가 있어서, 나온 말을 여기서 한 번 더 본다. 영어 문장의 낱말로 잰다: 모든 말에 영어가 있고, 어미가 적다.
const FILLER = new Set("a an the and or but so if then than that this these those it its they them their there we our us you your i he she his her who what which when where how why is are was were be been being do does did has have had will would can could should may might must not no nor of in on at to for from by with without into over under up down out off as too very just only also more most less least any each every all some one two first before after during while until because about per still yet already again keep make get give put use say day week month monday tuesday wednesday thursday friday morning team new next".split(" "));
const wordsOf = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9][a-z0-9%/.-]*[a-z0-9%]|\d/g) ?? []).map((w) => w.replace(/ies$/, "y").replace(/(?:ing|ed|es|s|ly)$/, "")).filter((w) => !FILLER.has(w) && (w.length > 2 || /\d/.test(w))));
/** How much of what `text` says was said before, from 0 to 1: the share of its words that are in the earlier lines. */
export function echo(text: string, earlier: string[]): number {
  const now = [...wordsOf(text)], old = new Set(earlier.flatMap((l) => [...wordsOf(l)]));
  return now.length ? now.filter((w) => old.has(w)).length / now.length : 0;
}
