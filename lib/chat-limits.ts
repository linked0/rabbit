import type { ChatMessage } from "./jay-chat";

// 채팅에 넣을 수 있는 글의 크기 (jay, 2027-01-01: "입력되는 텍스트 크기때문에 내 로컬 llm이 뻗거나, 비용이 커지는 일이 없도록 조절해주고. 하지만, 기본적으로 많은양의 텍스트는 입력받을수 있도록 해주고").
// 화면과 서버가 같은 숫자를 쓴다. 기사 한 편을 통째로 붙여 넣을 수 있고, 커지는 것은 그 질문 한 번뿐이다: 지난 글은 줄여서 보낸다.
// 로컬 모델은 한글 30,000자(약 16,000토큰)에 첫 글자까지 4.7초였고 문맥은 262,144토큰이라, 아래 둘을 더한 32,000자는 넉넉히 들어간다.
// Claude 로는 가장 긴 질문 하나가 $0.1 안쪽이다. 하루, 한 사람, 한 시간의 상한(jay-chat-gate.ts)은 그대로 그 위에 있다.

/** How long one question may be (characters). */
export const ASK_MAX = 20_000;
/** How much of what was said before goes along with it, all together. */
export const PAST_MAX = 12_000;
/** How much of one earlier message goes along. An answer is rarely longer than this; a pasted text is. */
export const KEEP_ASKED = 6_000, KEEP_ANSWERED = 8_000;
/** How many messages go along, the question included. */
export const TURNS = 6;
/** A request bigger than this (bytes) is turned away before it is read. The pages send only the last few messages, so none of theirs is. */
export const BODY_MAX = 600_000;

/** The beginning and the end of a long text, with a line between them that says what is missing. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const end = Math.floor(max / 4), gap = (n: number) => `\n[… ${n.toLocaleString("en-US")} characters are left out here …]\n`, head = max - end - gap(text.length).length;
  return text.slice(0, head) + gap(text.length - head - end) + text.slice(text.length - end);
}

/** What goes to the model: the question whole, and as much of the talk before it as fits, the newest first. */
export function tailOf(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages.slice(-TURNS), out = recent.slice(-1); let past = 0;
  for (const m of recent.slice(0, -1).reverse()) {
    const content = shorten(m.content, m.role === "user" ? KEEP_ASKED : KEEP_ANSWERED);
    if (past + content.length > PAST_MAX) break;
    past += content.length; out.unshift(content === m.content ? m : { ...m, content });
  }
  return out;
}

const LONG = 600, LINE = 300;
/** In a long message, the visitor's own words: a short first or last line round the pasted text. Without one, a little of both ends. A short message is all theirs. */
export function askOf(text: string): string {
  if (text.length <= LONG) return text;
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean), own = [...new Set([lines[0], lines[lines.length - 1]])].filter((l) => l && l.length <= LINE);
  return own.length ? own.join("\n") : `${text.slice(0, LINE)}\n${text.slice(-LINE)}`;
}
export const isLong = (text: string) => text.length > LONG;
