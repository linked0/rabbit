import { ALICE, DEFAULT_AGENTS, VISIT_LINES, questionOf } from "@/lib/office/spec";
import { sketchOf } from "@/lib/office/sketch";
import { stepOf } from "@/lib/office/steps";
import type { Turn } from "./talk";

// 방문자가 아고라의 주제 목록에 스스로 더한 질문 (jay, 2027-01-01: "아고라 주제 목록에 사용자가 질문을 추가할 수 있는 기능"). 질문과 그 대화는 그 사람의 브라우저에만 있다. 서버에는 아무것도 남지
// 않고 다른 사람에게는 보이지 않는다: 공개된 목록에 아무나 글을 올리는 일은 없다. 오너가 더한 질문은 여기가 아니라 모두가 보는 목록에 들어간다 (talk.ts 의 ask).
// 질문이 앨리스의 첫마디다. 그래서 대화는 늘 그 말로 시작하고, 처음부터 다시 해도 그 말은 남는다.

/** One question of the visitor's own, and the talk about it. */
export type Mine = { id: number; title: string; turns: Turn[] };
export const MINE_MAX = 5;
const KEY = "jtown.topics.v1", FIRST = -1000; // 표의 주제는 1부터, 읽지 못했을 때 보이는 처음 세 주제는 -1부터 -3까지다 (talk.ts 의 kept)
export const isMine = (id: number | undefined): id is number => id !== undefined && id <= FIRST;

/** A new question, with Alice asking it. */
export const mineOf = (title: string, list: Mine[]): Mine => ({ id: Math.min(FIRST, ...list.map((m) => m.id)) - 1, title, turns: [{ seq: -1, agent: ALICE.key, text: title, ko: null }] });

const str = (x: unknown) => (typeof x === "string" && x ? x : null);
/** What the browser kept, as far as it is still a list of questions. */
export function readMine(kept: string | null): Mine[] {
  let all: unknown; try { all = JSON.parse(kept ?? "[]"); } catch { return []; }
  const out: Mine[] = [];
  for (const m of (Array.isArray(all) ? all : []) as (Partial<Mine> | null)[]) {
    const title = questionOf(m?.title); if (!title || out.length >= MINE_MAX) continue;
    const turns = (Array.isArray(m!.turns) ? m!.turns : []).filter((t) => str(t?.text) && (t.agent === ALICE.key || DEFAULT_AGENTS.some((a) => a.key === t.agent))).slice(0, VISIT_LINES)
      .map((t, i): Turn => ({ seq: -1 - i, agent: t.agent, text: t.text, ko: str(t.ko), model: str(t.model), sketch: sketchOf(t.sketch), step: stepOf(t.step) }));
    const made = mineOf(title, out); out.push(turns[0]?.agent === ALICE.key ? { ...made, turns } : made);
  }
  return out;
}
export const keptMine = (): Mine[] => { try { return readMine(localStorage.getItem(KEY)); } catch { return []; } }; // 저장소를 막아 둔 브라우저에서는 이 화면에만 있다
export const keepMine = (list: Mine[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* the same */ } };
