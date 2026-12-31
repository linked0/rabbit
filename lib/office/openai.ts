// 아고라의 OpenAI 에이전트 — 서버 전용 (2026-12-30). 부르는 곳이 하나뿐이라 SDK 를 넣지 않고 Responses API 를 그대로 부른다.
// 답의 꼴은 Claude 와 같은 스키마로 강제한다(engine.ts 의 OPINION). store: false — 대화를 OpenAI 쪽에 남겨 두지 않는다.
import type { Usage } from "../ai-provider";
import type { Opinion } from "./local-model";
import { SKETCH_SCHEMA, sketchOf } from "./sketch";
import { STEP_SCHEMA, stepOf } from "./steps";
import { API_TIMEOUT_MS, openAiEffort, type Effort } from "./spec";

const URL = "https://api.openai.com/v1/responses";
const SCHEMA = { type: "object", properties: { ...STEP_SCHEMA, text: { type: "string", description: "The opinion in English. 1-3 sentences, at most 60 words." }, ko: { type: "string", description: "The same opinion in natural spoken Korean (해요체), not a word-for-word translation." }, sketch: SKETCH_SCHEMA }, required: ["settled", "open", "text", "ko", "sketch"], additionalProperties: false };

type Reply = {
  status?: string; incomplete_details?: { reason?: string } | null; error?: { message?: string } | null;
  output?: { type: string; content?: { type: string; text?: string }[] }[];
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number } };
};

/** One opinion. `op` is null when the model declined. Throws when the call failed or the answer was cut off. No message it throws has the key in it. */
export async function askOpenAi(key: string, { model, effort, system, user, maxOut }: { model: string; effort: Effort; system: string; user: string; maxOut: number },
  doFetch: (url: string, init: RequestInit) => Promise<Response> = fetch): Promise<{ op: Opinion | null; usage: Usage }> {
  const res = await doFetch(URL, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(API_TIMEOUT_MS),
    body: JSON.stringify({ model, store: false, instructions: system, input: user, max_output_tokens: maxOut, reasoning: { effort: openAiEffort(model, effort) }, text: { format: { type: "json_schema", name: "opinion", strict: true, schema: SCHEMA } } }),
  });
  const r = (await res.json().catch(() => ({}))) as Reply;
  if (!res.ok) throw new Error(`OpenAI answered HTTP ${res.status}${res.status === 401 ? "" : `: ${(r.error?.message ?? "").slice(0, 160)}`}`); // 401 의 설명에는 키의 앞뒤가 들어 있다
  const { cached_tokens: cacheRead = 0, cache_write_tokens: cacheWrite = 0 } = r.usage?.input_tokens_details ?? {};
  const usage = { input: Math.max(0, (r.usage?.input_tokens ?? 0) - cacheRead - cacheWrite), cacheRead, cacheWrite, output: r.usage?.output_tokens ?? 0 };
  const said = (r.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
  if (r.incomplete_details?.reason === "content_filter" || said.some((c) => c.type === "refusal")) return { op: null, usage };
  if (r.status !== "completed") throw new Error(`the answer was cut off (${r.incomplete_details?.reason ?? r.status ?? "no status"})`);
  const got = JSON.parse(said.find((c) => c.type === "output_text")?.text ?? "{}") as Partial<Opinion>, { text = "", ko = null, sketch } = got, { settled, open } = stepOf(got)!;
  return { op: { text, ko, sketch: sketchOf(sketch), settled, open }, usage };
}
