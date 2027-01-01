// 긴 대답을 단락으로 나눈다 (jay, 2027-01-01, 한 덩어리로 길게 나온 니체의 대답을 찍은 그림과 함께: "이렇게 문장이 길어지면 단락을 좀 나눠서 보여줘", "한단락이 … 5줄 초과로 넘지 않도록").
// 모델에게 부탁하면 지키기도 하고 안 지키기도 해서, 보여 줄 때 나눈다. 그래서 어느 모델이 답하든 똑같다. 문장 한가운데에서는 끊지 않는다.

/** Words that end in a full stop without ending a sentence. */
const SHORT = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|cf|approx|Mr|Mrs|Ms|Dr|St|No|U\.S|[A-Z])\.$/;
/** How much room a text takes: a Korean letter is about twice as wide as a Latin one. */
export const room = (s: string) => s.length + (s.match(/[가-힣『』「」]/g)?.length ?? 0);
/** FULL: with this much in it, a paragraph of two sentences ends. MOST: it never takes another sentence past this, which is five lines in the narrowest box, on a phone. */
const FULL = 120, MOST = 180;

/** The sentences of one paragraph, each with the space after it. */
function sentencesOf(text: string): string[] {
  const parts = text.split(/([.!?…。]+["'”’»』」)*]*\s+)/), out: string[] = []; let now = "";
  for (let i = 0; i < parts.length; i += 2) { now += parts[i] + (parts[i + 1] ?? ""); if (parts[i + 1] === undefined || !SHORT.test(now.trimEnd())) { if (now.trim()) out.push(now); now = ""; } }
  return out;
}
function cut(text: string): string {
  const out: string[][] = [[]];
  for (const s of sentencesOf(text)) { const now = out[out.length - 1], had = room(now.join("")); if (now.length && (had + room(s.trimEnd()) > MOST || (now.length > 1 && had >= FULL))) out.push([s]); else now.push(s); }
  return out.map((p) => p.join("").trimEnd()).join("\n\n");
}
/** A long answer in short paragraphs. What already has line breaks inside, such as a list, stays as it is. */
export const paragraphs = (text: string): string => text.split("\n\n").map((p) => (p.includes("\n") || /^\s*(?:[-*•]|\d+[.)])\s/.test(p) ? p : cut(p))).join("\n\n");
