// 아고라의 대화가 목표로 나아가게 하는 것 (jay, 2026-12-31: "They say the same thing in their turn after one round … make the conversation the progress into the goal, not repeating the same opinion").
//
// 그 전에는 "앞말을 받아 빠진 것을 보태라"는 규칙뿐이어서, 한 바퀴가 지나면 모델마다 앞사람의 말을 되풀이했다. 무엇이 정해졌고 무엇이 남았는지를 아무도 적어 두지 않았기 때문이다. 그래서:
//   - 말마다 맡은 일이 하나 있다(AIMS). 여섯이 한 바퀴이고, 마지막이 바로 시작할 수 있는 계획이다. 누가 말하든 다음 일은 차례대로 온다. 두 번째 바퀴부터는 그 계획을 더 낫게 고친다.
//   - 모델은 말과 함께 이번에 새로 정한 것(settled)과 다음 사람이 답할 물음(open)을 적는다. 둘은 말과 함께 저장하고, 다음 사람의 프롬프트에 정해진 것을 모두 싣는다: 거기 있는 것은 다시 말하지 않는다.
//   - 앨리스나 Jay 가 말하면 그다음 한 마디는 그 말에 답하느라 일을 맡지 않는다(aim 이 null). 바퀴는 그 뒤에 이어진다.
// 화면에는 맡은 일의 이름만 말한 이 옆에 작게 보인다. 새 창은 없다 (jay: "너무 많은 정보창을 혼란을 주지").
import type { Lang } from "../i18n";

/** `job` is what the line does, and `next` how the question that leads to it is described to whoever speaks before. */
type Aim = { ko: string; en: string; job: string; next: string };
export const AIMS: Aim[] = [
  { ko: "목표", en: "Goal", next: "what the goal is", job: "Set the goal. Say what this team will have when the topic is solved, as something anybody could see or count, and name the one obstacle that stands most in the way." },
  { ko: "첫걸음", en: "First step", next: "what to change first", job: "Choose the first change the team makes against that obstacle. One choice, stated as a decision, with the reason it comes before the others." },
  { ko: "하루", en: "In practice", next: "how that works on an ordinary day", job: "Walk through one ordinary day with that change in place: who does what, when, and one real task from this topic as the example." },
  { ko: "걸림돌", en: "Risk", next: "what will most likely go wrong with it", job: "Name the one thing most likely to go wrong with this in practice, and the guard the team puts in place against it." },
  { ko: "확인", en: "Check", next: "how the team will know that it works", job: "Decide how the team will know it works: the one thing to look at, how good is good enough, and the day they decide to keep it or drop it." },
  { ko: "결론", en: "Plan", next: "what the whole plan is", job: "Close the round with the plan: what the team does on Monday, what it does every day after that, and when it decides. Put the settled things together in their order, so that somebody who heard only this line could start. This line may have up to 80 words, and its sketch is of the kind \"steps\"." },
];
/** From the second round on: the plan is there, so each line makes it better. */
export const LATER: Aim[] = [
  { ko: "약한 곳", en: "Weak spot", next: "where the plan is weakest", job: "Find the weakest spot of the plan, one that nobody has named yet, and change the plan so that it holds." },
  { ko: "어려운 날", en: "Hard case", next: "what happens on a bad day", job: "Put the plan through a day that goes badly, with one concrete case, and say what the team does differently then." },
  { ko: "맡길 일", en: "Hand over", next: "what to hand over next", job: "Choose the next thing the team hands to agents or lets run by itself, and what stays with people." },
  { ko: "그만둘 일", en: "Stop", next: "what the team can stop doing", job: "Choose one thing the team stops doing because of this plan, and what that frees up." },
  { ko: "한 달 뒤", en: "In a month", next: "what is different a month from now", job: "Say what the team can do a month from now that it can't do today, and the one decision that waits until then." },
  { ko: "새 결론", en: "New plan", next: "what the better plan is", job: "Close the round with the better plan: what stays, what changed in this round, and the very next step. This line may have up to 80 words, and its sketch is of the kind \"steps\"." },
];

/** What a line did for the goal: the job it had (its place in the talk, counted from 0; null for an answer to somebody at the table), what it settled, and the question it left. */
export type Step = { aim: number | null; settled: string; open: string };
export const aimOf = (n: number): Aim => (n < AIMS.length ? AIMS[n] : LATER[(n - AIMS.length) % LATER.length]);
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
  settled: { type: "string", description: "The one new thing that this line decides, as a short statement of the decision itself, at most 14 words. Nothing that is already settled." },
  open: { type: "string", description: "The question the next speaker has to answer, at most 16 words." },
};
