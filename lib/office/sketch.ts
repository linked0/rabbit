// 아고라의 게시판에 그리는 작은 그림 (jay, 2026-12-30: "이야기가 시작되면 저 보드는 화자의 내용에 대한 다이어그램이 그려지면 좋을 듯").
// 말하는 모델이 말과 함께 그림의 재료를 준다: 네 가지 꼴 가운데 하나, 제목, 그리고 짧은 항목 둘에서 넷. 모양을 그리는 것은 화면이다 (app/live/town/sketch.ts).
// 그림이 틀려도 말은 버리지 않는다: 읽을 수 없는 재료면 null 이고, 게시판에는 그 말의 첫 문장이 적힌다.

export const KINDS = ["steps", "parts", "versus", "loop"] as const;
export type Kind = (typeof KINDS)[number];
export type Item = { icon: string; en: string; ko: string };
export type Sketch = { kind: Kind; title: { en: string; ko: string }; items: Item[] };

const text = (description: string) => ({ type: "string", description });
const object = <P extends object>(properties: P) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
/** The same for Claude and for OpenAI. How many items there are is asked for in words: not every API takes minItems. */
export const SKETCH_SCHEMA = object({
  kind: { type: "string", enum: [...KINDS], description: "steps, parts, versus or loop" },
  title: object({ en: text("The point of the line, at most 5 words"), ko: text("The same in Korean, at most 14 characters") }),
  items: { type: "array", description: "2 to 4 items", items: object({ icon: text("One emoji"), en: text("At most 3 words"), ko: text("The same in Korean, at most 10 characters") }) },
});

/** Goes into the system prompt as a rule of its own. */
export const SKETCH_RULE = `With every line, draw what it says for the board beside the table: \`sketch\`, a very small diagram that somebody understands at a glance while the line is spoken.
   - \`kind\`: "steps" for things done one after another (2 to 4 items), "parts" for the pieces of the thing named in the title (3 or 4), "versus" for two things set against each other (exactly 2), "loop" for steps that come round again (3 or 4). Take the one that fits this line, not the same one every time.
   - \`title\`: the point of the line, at most 5 words, in \`ko\` at most 14 characters.
   - \`items\`: each with \`icon\` (one emoji), \`en\` (at most 3 words) and \`ko\` (at most 10 characters). Short noun phrases, no sentences, no numbering. Only what the line itself says.`;

const PICTURE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const firstSign = (s: string) => { const c = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s.trim())][0]?.segment ?? ""; return PICTURE.test(c) ? c : ""; };
const short = (x: unknown, max: number) => { const s = typeof x === "string" ? x.replace(/[*`_#]+/g, "").replace(/\s+/g, " ").trim() : "", c = [...s]; return c.length > max ? `${c.slice(0, max - 1).join("").trimEnd()}…` : s; };

/** Whatever a model or the database gave, as a sketch that can be drawn, or null. A line in one language only stands for both. */
export function sketchOf(x: unknown): Sketch | null {
  if (!x || typeof x !== "object") return null;
  const { kind, title, items } = x as Record<string, unknown>, both = (o: unknown, max: number) => {
    const { en, ko } = (o && typeof o === "object" ? o : {}) as Record<string, unknown>, e = short(en, max * 2), k = short(ko, max);
    return e || k ? { en: e || k, ko: k || e } : null;
  };
  const head = both(title, 24), list = (Array.isArray(items) ? items : []).flatMap((i) => { const t = both(i, 18); return t ? [{ icon: firstSign(String((i as Item).icon ?? "")), ...t }] : []; }).slice(0, 4);
  if (!head || list.length < 2 || !KINDS.includes(kind as Kind)) return null;
  const k = kind as Kind;
  // 꼴과 개수가 맞지 않으면 순서로 그린다: 셋을 맞세우거나, 둘을 돌리거나, 둘로 나눌 수는 없다
  return { kind: (k === "versus" ? list.length === 2 : k === "steps" || list.length > 2) ? k : "steps", title: head, items: list };
}
