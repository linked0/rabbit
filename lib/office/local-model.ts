// 아고라의 Qwen 에이전트가 쓰는 로컬 모델(jayi) — 서버 전용. 명세는 ./spec.ts 의 modelOf.
//
// Claude 는 답의 꼴을 스키마로 강제한다(engine.ts 의 OPINION, output_config.format). jayi 서버는 그런 칸을 받지 않는다 —
// messages · stream · max_tokens · temperature 만 넘긴다. 그래서 여기서는 꼴을 프롬프트로 청하고(JSON_RULE), 받은 글에서
// JSON 하나를 꺼내 검사한다(parseOpinion). 꼴이 틀리거나 한국어 줄에 한자나 다른 나라 글자가 섞이면 한 번만 다시 묻는다. 그래도 안 되면 던진다 —
// 화면은 실패를 그대로 알린다. 몰래 Claude 로 넘기지 않는다 (plan-jayi-local-chat.md §6: "Do not switch silently.").
//
// 공개 사이트에서는 그 Mac 이 tailnet 안에만 있어서, Jay Chat 과 같은 길로 간다: 키를 들고 컨테이너 안의 프록시를 거친다 (jay, 2027-01-01:
// "아고라 크웬이 로컬에서 도는 qwen llm을 쓰도록"). 누가 몇 번 물을 수 있는지는 ../jayi-auto.ts 의 takeSeat 가 본다.
//
// 돈이 들지 않으므로 하루 상한(장부)에 예약도 정산도 하지 않는다. effort 도 없다 — jayi 는 생각을 끈 채로 돈다.
import type { AiProvider } from "../ai-provider";
import { fetchMaybeProxied, type ProxyInit } from "../proxy-fetch";
import { sketchOf, type Sketch } from "./sketch";
import { stepOf } from "./steps";

/** 한 번 묻는 시간. 두 번 물어도 주제 잠금(LOCK_S, 200초) 안에 끝나게. */
export const LOCAL_TIMEOUT_MS = 90_000;
/** 영어 60단어, 같은 뜻의 한국어, 작은 그림이면 수백 토큰이다. 넉넉히 두되 jayi 서버의 상한(4000)보다 작게. */
export const LOCAL_MAX_TOKENS = 1500;
/** jayi 서버가 받는 메시지 하나의 최대 글자 수 (jayi src/server.ts). 넘으면 보내기 전에 알린다. */
const MESSAGE_MAX = 60_000;

/** 시스템 프롬프트 끝에 붙이는 답의 꼴. 한자 금지는 Jay Chat 에서 Qwen 이 博爱 를 섞은 뒤로 넣는다 (2026-12-18). 해요체는 규칙 4 에 이미
 *  있는데, 첫 시험에서 Qwen 이 합니다체로 답해 여기서 한 번 더 적는다. */
export const JSON_RULE = `

Reply format: one JSON object and nothing else, exactly {"settled": "<the one new thing this line decides, in English, at most 14 words>", "open": "<the question the next speaker has to answer, in English, at most 16 words>", "text": "<the opinion in English>", "ko": "<the same opinion in Korean>", "sketch": {"kind": "steps", "title": {"en": "...", "ko": "..."}, "items": [{"icon": "🧪", "en": "...", "ko": "..."}]}}. No code fences, no words before or after it. Inside a text, quote with ‘ and ’: a double quote there breaks the object. In "ko", write Korean in Hangul only, never Chinese characters (Hanja) or Chinese words, and end sentences in the polite 해요체 (…해요, …예요), not 합니다체.`;

/** A letter that is neither Hangul nor plain Latin. Qwen now and then slips one into its Korean: a Chinese word, and since Qwen4 Turkish or Vietnamese ones too (2027-01-01). */
const STRAY = /(?![A-Za-z]|\p{Script=Hangul})\p{L}/u;

/** `sketch` is what the board draws (sketch.ts), or null when the model gave nothing that can be drawn. `settled` and `open` are what the line did for the goal (steps.ts). */
export type Opinion = { text: string; ko: string | null; sketch: Sketch | null; settled: string; open: string };

/** 모델의 답에서 의견 하나를 꺼낸다. 코드 울타리나 앞뒤 말이 붙어 있어도 첫 { 부터 마지막 } 까지를 읽는다. 꼴이 틀리면 null. */
export function parseOpinion(raw: string): Opinion | null {
  const s = raw.replace(/```(?:json)?/gi, "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let o: unknown;
  try {
    o = JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const { text, ko, sketch } = o as Record<string, unknown>, { settled, open } = stepOf(o)!;
  if (typeof text !== "string" || !text.trim()) return null;
  return { text: text.trim(), ko: typeof ko === "string" && ko.trim() ? ko.trim() : null, sketch: sketchOf(sketch), settled, open };
}

type FetchLike = (url: string, init: ProxyInit) => Promise<Response>;

/** jayi can't be reached now: the Mac sleeps, its program is off, or the way there is down. That is an empty chair, not a fault. */
export class JayiAway extends Error {}
/** jayi is writing as many answers as it can. */
export class JayiBusy extends Error {}

/** jayi 에게 의견 하나를 청한다. 꼴이 틀리면(또는 한국어 줄에 다른 나라 글자가 있으면) 한 번만 다시 묻는다. 실패하면 던진다. */
export async function askLocal(provider: AiProvider, system: string, user: string, doFetch: FetchLike = (url, init) => fetchMaybeProxied(url, init, provider.proxy)): Promise<Opinion> {
  const sys = system + JSON_RULE;
  if (sys.length > MESSAGE_MAX || user.length > MESSAGE_MAX) throw new Error("the conversation is too long for the local model");
  const messages = [
    { role: "system", content: sys },
    { role: "user", content: user },
  ];
  let last = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const signal = AbortSignal.timeout(LOCAL_TIMEOUT_MS);
    const res = await doFetch(provider.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", ...(provider.key ? { authorization: `Bearer ${provider.key}` } : {}) },
      body: JSON.stringify({ model: provider.model, messages, max_tokens: LOCAL_MAX_TOKENS, temperature: 0.7, stream: false }),
      signal,
    }).catch((e: unknown) => {
      if (signal.aborted) throw e; // 닿기는 했는데 너무 오래 걸렸다
      throw new JayiAway(e instanceof Error ? e.message : String(e));
    });
    // 프록시는 Mac 에 닿지 못하면 502 로 답한다. jayi 도 모델 서버가 꺼져 있으면 502 나 503 이다
    if (!res.ok) throw new (res.status === 429 ? JayiBusy : [502, 503, 504].includes(res.status) ? JayiAway : Error)(`the local model answered HTTP ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    last = body.choices?.[0]?.message?.content ?? "";
    const op = parseOpinion(last);
    // 두 번째에는 그런 글자가 남아 있어도 받는다 — 의견을 버리는 것보다 낫다.
    if (op && (attempt === 2 || !STRAY.test([op.ko, op.sketch?.title.ko, ...(op.sketch?.items ?? []).map((i) => i.ko)].join(" ")))) return op;
    messages.push(
      { role: "assistant", content: last.slice(0, 2000) },
      {
        role: "user",
        content: op
          ? 'The "ko" text had letters of another language. Write the same opinion again with every "ko" in Hangul only. Reply with only the JSON object.'
          : 'That was not the JSON object. Reply again, with no double quotes inside the texts, with only {"settled": "...", "open": "...", "text": "...", "ko": "...", "sketch": {...}} and nothing else.',
      },
    );
  }
  throw new Error(`the local model did not answer in the JSON form asked for: "${last.slice(0, 80)}"`);
}
