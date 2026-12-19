// Agent Office 의 로컬 모델(jayi) — 서버 전용. 명세는 ./spec.ts 의 LOCAL_MODEL_ID.
//
// Claude 는 답의 꼴을 스키마로 강제한다(engine.ts 의 OPINION, output_config.format). jayi 서버는 그런 칸을 받지 않는다 —
// messages · stream · max_tokens · temperature 만 넘긴다. 그래서 여기서는 꼴을 프롬프트로 청하고(JSON_RULE), 받은 글에서
// JSON 하나를 꺼내 검사한다(parseOpinion). 꼴이 틀리거나 한국어 줄에 한자가 섞이면 한 번만 다시 묻는다. 그래도 안 되면 던진다 —
// 화면은 실패를 그대로 알리고 Claude 모델로 바꿔 보라고 권한다. 몰래 Claude 로 넘기지 않는다 (plan-jayi-local-chat.md §6:
// "If the open model fails, say so and offer Claude. Do not switch silently.").
//
// 돈이 들지 않으므로 하루 상한(장부)에 예약도 정산도 하지 않는다. effort 도 없다 — jayi 는 생각을 끈 채로 돈다.
import { localOpenModel, type AiProvider } from "../ai-provider";
import { LOCAL_MODEL_ID, isLocalModel, isOfficeModel } from "./spec";

/** 한 번 묻는 시간. 두 번 물어도 주제 잠금(LOCK_S, 200초) 안에 끝나게. */
export const LOCAL_TIMEOUT_MS = 90_000;
/** 영어 60단어 + 같은 뜻의 한국어면 수백 토큰이다. 넉넉히 두되 jayi 서버의 상한(4000)보다 작게. */
export const LOCAL_MAX_TOKENS = 1000;
/** jayi 서버가 받는 메시지 하나의 최대 글자 수 (jayi src/server.ts). 넘으면 보내기 전에 알린다. */
const MESSAGE_MAX = 60_000;

/** 시스템 프롬프트 끝에 붙이는 답의 꼴. 한자 금지는 Jay Chat 에서 Qwen 이 博爱 를 섞은 뒤로 넣는다 (2026-12-18). 해요체는 규칙 4 에 이미
 *  있는데, 첫 시험에서 Qwen 이 합니다체로 답해 여기서 한 번 더 적는다. */
export const JSON_RULE = `

Reply format: one JSON object and nothing else, exactly {"text": "<the opinion in English>", "ko": "<the same opinion in Korean>"}. No code fences, no words before or after it. In "ko", write Korean in Hangul only, never Chinese characters (Hanja) or Chinese words, and end sentences in the polite 해요체 (…해요, …예요), not 합니다체.`;

const HANJA = /[\u3400-\u9fff\uf900-\ufaff]/;

export type Opinion = { text: string; ko: string | null };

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
  const { text, ko } = o as Record<string, unknown>;
  if (typeof text !== "string" || !text.trim()) return null;
  return { text: text.trim(), ko: typeof ko === "string" && ko.trim() ? ko.trim() : null };
}

/** 요청 본문의 model 을 가른다: 없으면 null(그대로), Claude 목록의 것, 또는 이 서버에 오픈 모델이 있을 때만 jayi. */
export function pickOfficeModel(
  requested: unknown,
  env: Record<string, string | undefined> = process.env,
): { ok: true; model: string | null } | { ok: false; error: string } {
  if (requested == null) return { ok: true, model: null };
  if (isOfficeModel(requested)) return { ok: true, model: requested };
  if (isLocalModel(requested)) {
    return localOpenModel(env) ? { ok: true, model: LOCAL_MODEL_ID } : { ok: false, error: "the local model (jayi) is not available on this server" };
  }
  return { ok: false, error: "unknown model" };
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** jayi 에게 의견 하나를 청한다. 꼴이 틀리면(또는 한국어 줄에 한자가 있으면) 한 번만 다시 묻는다. 실패하면 던진다. */
export async function askLocal(provider: AiProvider, system: string, user: string, doFetch: FetchLike = fetch): Promise<Opinion> {
  const sys = system + JSON_RULE;
  if (sys.length > MESSAGE_MAX || user.length > MESSAGE_MAX) throw new Error("the conversation is too long for the local model; pick a Claude model");
  const messages = [
    { role: "system", content: sys },
    { role: "user", content: user },
  ];
  let last = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await doFetch(provider.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: provider.model, messages, max_tokens: LOCAL_MAX_TOKENS, temperature: 0.7, stream: false }),
      signal: AbortSignal.timeout(LOCAL_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`the local model answered HTTP ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    last = body.choices?.[0]?.message?.content ?? "";
    const op = parseOpinion(last);
    // 두 번째에는 한자가 남아 있어도 받는다 — 의견을 버리는 것보다 낫다.
    if (op && (attempt === 2 || !HANJA.test(op.ko ?? ""))) return op;
    messages.push(
      { role: "assistant", content: last.slice(0, 2000) },
      {
        role: "user",
        content: op
          ? 'The "ko" line had Chinese characters. Write the same opinion again with "ko" in Hangul only. Reply with only the JSON object.'
          : 'That was not the JSON object. Reply again with only {"text": "...", "ko": "..."} and nothing else.',
      },
    );
  }
  throw new Error(`the local model did not answer in the JSON form asked for: "${last.slice(0, 80)}"`);
}
