// Jay Chat — public, keyless "About Jay" persona chat (docs/features/ai-chat.md).
// 사이트의 유일한 챗 (2026-08-12): 오너 전용 일반 챗(/chat + lib/ai.ts)은 안 쓰여서 삭제됨.
// Always-on About-me persona (never general-purpose) + its own cost/abuse guardrails,
// since this endpoint is reachable by anyone with no login.

import type Anthropic from "@anthropic-ai/sdk";
import { CAPS } from "./jay-chat-spend";
import { NOTES_MARK } from "./jay-chat-prompt";
import {
  costOf,
  worstCaseCost,
  aiProvider,
  classifyLimit,
  reportIfLimited,
  providerKind,
  claude,
  claudeModel,
  claudeFallbacks,
  classifyClaudeError,
  reportClaudeLimit,
  type AiProvider,
} from "./ai-provider";
import { fetchMaybeProxied } from "./proxy-fetch";

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

// Qwen Flash via DashScope's OpenAI-compatible endpoint (2026-08-12, was gpt-4o-mini).
// Same wire format as OpenAI, ~45% cheaper per typical turn ($0.05/$0.40 vs $0.15/$0.60
// per 1M in/out) — which is what pays for the 3× budget raise below. International
// endpoint (Singapore); the mainland variant is dashscope.aliyuncs.com.
// 모델·엔드포인트·키는 `lib/ai-provider.ts` 한 곳에서 온다 (2026-08-28). 기본값은
// 여기 있던 값 그대로라 설정이 비면 동작이 바뀌지 않는다.
// 500 → 1000 → 1500 (jay, 2026-08-12): 한국어는 1–1.5자당 1토큰이라 경력 요약 같은 목록형
// 답변이 500에서 단어 중간에 잘렸다. Qwen Flash 출력 단가($0.40/M)에선 1500토큰이 $0.0006 —
// 비용 방어는 어차피 시간당 예산이 하고, 이 값은 요청 하나의 상한만 잡으면 된다.
const MAX_OUTPUT_TOKENS = 1500;

// --- Hourly global token budget ---
// In-memory, resets every hour, shared across all visitors (not per-visitor — a
// deliberate v1 simplification since real traffic is rare right now; see
// docs/features/ai-chat.md for the tradeoff). This is a soft safety net, not the
// hard guarantee — the real backstop is the provider-side spending limit
// (set in the Alibaba Cloud Model Studio console for the dedicated key below).
// 450k/hour ≈ 190+ questions with the history trimming in the route (~2.3k tokens each).
// Raised 3× from 150k on the Qwen switch (2026-08-12): the cheaper per-token price keeps
// the absolute worst-case monthly ceiling near what 150k cost on gpt-4o-mini (~$40 vs ~$27).
// History: the original 30k died at ~question 11 — the client resends the whole conversation
// every turn, so cost grew quadratically; question 20 cost 8× question 1 (measured, 2026-08-02).
// 같은 450k 로 두면 악용 시 최악이 Opus ~$2,100/월, Sonnet ~$1,050/월이다. 그래서 모델별로
// 최악을 ~$280/월에 맞춘 기본값을 둔다: Opus/Fable 60k, Sonnet 120k, Haiku·OpenAI 450k.
// env 가 있으면 env 가 이긴다 (jay, 2026-10-28; current-plan §1.2).
// 시간 상한도 **달러**다 (T1 §1.10). 토큰으로 세던 때는 모델이 바뀌면 상한의 뜻이 같이
// 바뀌었다 — Haiku 로 내려가면 같은 토큰이 20분의 1 값이다. 달러로 세면 그 문제가 없다.
// 기본값 $1/시간: 하루 $2 를 전속력으로 두 시간이면 채우는 속도 (§1.9 item 9 는 $0.50 이었고, 2027-01-01 에 jay 가 늘렸다).
let windowStart = Date.now();
let dollarsUsedThisHour = 0;

function currentHourWindow() {
  const now = Date.now();
  if (now - windowStart >= 60 * 60 * 1000) {
    windowStart = now;
    dollarsUsedThisHour = 0;
    reservedThisHour = 0;
    anonThisHour = 0; // 지난 창의 예약은 지난 창과 함께 사라진다 (아래 settle 이 창을 대조한다)
  }
  return { used: dollarsUsedThisHour, remaining: CAPS.hour - dollarsUsedThisHour - reservedThisHour };
}

export function budgetExhausted(): boolean {
  return currentHourWindow().remaining <= 0;
}

function recordCost(dollars: number) {
  currentHourWindow(); // roll the window first if needed
  dollarsUsedThisHour += dollars;
}

/** 이번 시간에 익명이 쓴 돈 — 공격 모드 판정에 쓴다 (§1.9 item 9). */
let anonThisHour = 0;
export function anonSpentThisHour(): number {
  currentHourWindow();
  return anonThisHour;
}
export function noteAnonSpend(dollars: number) {
  anonThisHour += dollars;
}

// --- 선예약 + 동시 호출 상한 (T1 §1.8, 2026-10-30) ---
// 예전 구조의 구멍: 예산은 요청이 **시작할 때** 확인하고 사용량은 스트림이 **끝난 뒤에**
// 더했다. 그래서 동시에 몰려온 요청은 전부 "아직 예산 남음"을 보고 통과했다. 인스턴스
// 하나가 최대 80 동시 요청을 받으므로, 한 번의 파도가 시간당 예산을 통째로 넘길 수 있었다.
//
// 고친 방식: 호출 **전에** (입력 추정치 + max_tokens) 만큼을 예약으로 잡아 두고, 끝나면
// 예약을 풀면서 실제 사용량으로 정산한다. 예약이 잡혀 있는 동안 다음 요청은 그만큼 줄어든
// 잔액을 본다. 추정이 빗나가도 방향이 안전한 쪽이다 — 과대 예약은 잠깐 더 거절할 뿐이고,
// 과소 예약이어야 돈이 샌다.
const MAX_IN_FLIGHT = Number(process.env.JAY_CHAT_MAX_IN_FLIGHT || 4);
/** 임대가 이 시간 안에 정산되지 않으면 추정치로 강제 정산한다 (스트림 하나가 이보다 오래 갈 일은 없다). */
const LEASE_TIMEOUT_MS = Number(process.env.JAY_CHAT_LEASE_TIMEOUT_MS || 120_000);
let inFlight = 0;
let reservedThisHour = 0;

/** 동시 호출이 상한에 닿았다 — 비용 문제가 아니라 몰림 문제라 잠시 뒤 재시도면 된다. */
export class Overloaded extends Error {
  constructor() { super("동시 요청 상한"); this.name = "Overloaded"; }
}
/** 이 요청까지 받으면 시간당 예산을 넘는다. */
export class OverBudget extends Error {
  constructor() { super("시간당 예산 초과"); this.name = "OverBudget"; }
}

export type Lease = {
  /** 실제 **비용(달러)** 으로 정산한다. 값을 모르면(usage 없이 끝났으면) 추정치를 문다.
   *  DB 를 건드리는 구현이 있으므로 프라미스를 돌려줄 수 있다 — 호출부는 스트림이
   *  닫히기 **전에** 기다려야 한다. Cloud Run 은 응답을 보낸 뒤 CPU 를 거둬 가서,
   *  기다리지 않은 쓰기는 끝나지 못하고 예약이 그대로 남는다(= 상한이 일찍 닫힌다). */
  settle(actualCost?: number): void | Promise<void>;
};

/** 보수적인 입력 토큰 추정. 한글은 한 자를 1토큰(실제 1–1.5자/토큰), 그 밖은 세 자를 1토큰(실제 ~4자/토큰)으로 친다.
 *  과소 추정이 유일하게 위험한 방향이다: 20,000자짜리 질문을 받게 되면서, 모두 2자/토큰으로 치던 것을 둘로 갈랐다 (2027-01-01). */
export function estimateInputTokens(messages: ChatMessage[]): number {
  let wide = 0, rest = 0;
  for (const { content } of messages) { const w = content?.match(/[^\x00-\u02ff\u2000-\u2bff]/g)?.length ?? 0; wide += w; rest += (content?.length ?? 0) - w; }
  return Math.ceil(wide + rest / 3) + 200; // + 포맷 오버헤드
}

export function maxOutputTokens(): number {
  return providerKind() === "anthropic" ? CLAUDE_MAX_TOKENS : MAX_OUTPUT_TOKENS;
}

/** 호출 전에 자리와 **시간 예산(달러)** 을 함께 잡는다. 둘 중 하나라도 안 되면 던진다. */
export function acquire(estimate: number): Lease {
  currentHourWindow(); // 창을 먼저 굴린다
  if (inFlight >= MAX_IN_FLIGHT) throw new Overloaded();

  if (dollarsUsedThisHour + reservedThisHour + estimate > CAPS.hour) throw new OverBudget();

  inFlight++;
  reservedThisHour += estimate;
  const openedIn = windowStart;
  let settled = false;

  // 워치독 (중요): settle 이 **반드시** 불린다는 보장이 없다 — 방문자가 탭을 닫으면
  // TransformStream 의 flush 는 안 불리고, Transformer 에는 cancel 훅이 없다. 안 풀린
  // 임대가 쌓이면 inFlight 가 상한에 붙박여 채팅이 통째로 막힌다 — 비용 구멍을 막다가
  // 가용성 구멍을 내는 꼴이다. 그래서 상한 시간이 지나면 추정치로 자동 정산한다.
  const timer = setTimeout(() => lease.settle(), LEASE_TIMEOUT_MS);
  (timer as unknown as { unref?: () => void }).unref?.(); // 타이머가 프로세스를 붙들지 않게

  const lease: Lease = {
    settle(actualTokens?: number) {
      if (settled) return; // 중복 정산 방지 — finally·cancel·워치독이 겹칠 수 있다
      settled = true;
      clearTimeout(timer);
      inFlight--;
      // 창이 굴렀으면 이 예약도 사용량도 지난 창의 것이다. 새 창을 오염시키지 않는다.
      if (windowStart !== openedIn) return;
      reservedThisHour = Math.max(0, reservedThisHour - estimate);
      // 실제 비용을 못 받았으면 공짜로 넘기지 않고 추정치를 문다.
      dollarsUsedThisHour += actualTokens && actualTokens > 0 ? actualTokens : estimate;
    },
  };
  return lease;
}

// --- Per-IP burst guard ---
// Not a cost control (the token budget above already bounds cost regardless of
// request speed) — this is purely to stop one script hammering the server with
// simultaneous requests. Generous enough that a real human typing never hits it.
const BURST_LIMIT_PER_MINUTE = 15;
const burstMap = new Map<string, { windowStart: number; count: number }>();

export function burstLimited(ip: string): boolean {
  const now = Date.now();
  const entry = burstMap.get(ip);
  if (!entry || now - entry.windowStart >= 60 * 1000) {
    burstMap.set(ip, { windowStart: now, count: 1 });
    return false;
  }
  entry.count++;
  return entry.count > BURST_LIMIT_PER_MINUTE;
}

// --- Qwen call (streaming, with usage capture) ---
// 키는 AI_API_KEY 하나로 통일 (jay, 2026-08-12) — 원래는 공개 엔드포인트 전용 키를 따로
// 뒀지만(남용 시 단독 폐기), 유일하게 남은 다른 소비자였던 오너 전용 챗을 삭제하면서
// 격리로 얻는 게 없어졌다. 이제 이 키를 쓰는 곳은 Jay Chat 뿐이라 폐기해도 다른 기능이
// 죽지 않는다. 값은 DashScope(Model Studio) API 키.
/// `provider` 가 있으면 그 OpenAI 호환 서버를 부른다 — 로컬 오픈 모델(2026-12-18, ai-provider.ts
/// openModel). 그 경로는 키가 없어도 되고, 돈이 들지 않으므로 시간 예산에 아무것도 적지 않으며,
/// 한도 알림도 보내지 않는다. `signal` 은 방문자가 나가면 업스트림 생성도 멈추게 한다.
export type StreamOpts = { model?: string; maxTokens?: number; provider?: AiProvider; signal?: AbortSignal };

/// 오픈 모델이 응답하지 않을 때 던진다. 라우트가 이것만 골라 "Claude 로 다시 묻기"를 권한다.
export class OpenModelUnavailable extends Error {
  constructor(message: string) { super(message); this.name = "OpenModelUnavailable"; }
}

/// Claude 가 한도 때문에 답하지 못했다(크레딧이 떨어졌거나 너무 잦다). 라우트가 이것을 보고 jayi 로 넘긴다.
export class ClaudeLimited extends Error {
  constructor(message: string) { super(message); this.name = "ClaudeLimited"; }
}

export async function streamJayChat(
  messages: ChatMessage[],
  lease?: Lease,
  opts: StreamOpts = {}
): Promise<ReadableStream<Uint8Array>> {
  const local = opts.provider;
  if (!local && providerKind() === "anthropic") return streamClaude(messages, lease, opts);
  const llm = local ?? aiProvider();
  if (!local && !llm.key) throw new Error("AI_API_KEY가 설정되지 않았습니다.");

  let res: Response;
  try {
    // jayi 를 Cloud Run 에서 부를 때만 provider.proxy 가 있다 (Tailscale, lib/proxy-fetch.ts). 그 밖에는 보통의 fetch.
    res = await fetchMaybeProxied(llm.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(llm.key ? { Authorization: `Bearer ${llm.key}` } : {}),
      },
      body: JSON.stringify({
        model: llm.model,
        // 역할과 내용만 보낸다 — 클라이언트가 덧붙인 필드가 업스트림까지 가지 않게.
        messages: messages.map(({ role, content }) => ({ role, content })),
        max_tokens: MAX_OUTPUT_TOKENS,
        stream: true,
        stream_options: { include_usage: true },
      }),
      signal: opts.signal,
    }, llm.proxy);
  } catch (e) {
    if (local) throw new OpenModelUnavailable(`${llm.model} 에 연결하지 못했습니다 (${llm.host}).`);
    throw e;
  }
  if (!res.ok || !res.body) {
    // 실패 본문을 **읽고** 나서 던진다 (2026-08-28). 상태 코드만으로는 소진과
    // 스로틀이 구별되지 않는다 — OpenAI 는 둘 다 429 로 보내고 `code` 로만 갈린다.
    // 공개 엔드포인트라 이 실패는 방문자에게 그대로 보이므로, 원인이 크레딧이면
    // jay 가 로그를 뒤지기 전에 알아야 한다.
    const detail = res.body ? await res.text().catch(() => "") : "";
    if (local) {
      // 로컬 서버의 거절(바쁨 등)은 한도 알림 대상이 아니다. 서버가 준 문장을 그대로 보여 준다.
      let said = "";
      try {
        const j = JSON.parse(detail);
        said = typeof j?.error === "string" ? j.error : typeof j?.error?.message === "string" ? j.error.message : "";
      } catch {
        // 본문이 JSON 이 아니면 상태 코드만 말한다
      }
      throw new OpenModelUnavailable(`${llm.model} 오류: HTTP ${res.status}${said ? ` — ${said.slice(0, 200)}` : ""}`);
    }
    reportIfLimited(llm, res.status, detail);
    throw new Error(`${llm.model} 오류: HTTP ${res.status} (${llm.host})`);
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buf = "";
  let used = 0;
  // lease 가 있으면 정산은 **끝날 때 한 번**이다. 예전처럼 transform 안에서 바로 더하면
  // 예약과 사용량이 이중으로 잡힌다.
  const done = async () => {
    // 로컬 오픈 모델은 공짜다. `costOf` 는 모르는 모델을 가장 비싼 값으로 치므로, 여기서
    // 적으면 공짜 답이 시간 예산을 갉아먹는다 — 그래서 아무것도 적지 않는다.
    if (local) return;
    const cost = costOf(llm.model, { input: used }); // OpenAI 호환 응답은 total_tokens 하나뿐
    if (lease) await lease.settle(cost);
    else if (cost) recordCost(cost);
  };

  return res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      async flush() { await done(); },   // 정상 종료. 중간 이탈은 acquire 의 워치독이 받는다
      transform(chunk, controller) {
        buf += decoder.decode(chunk, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6);
          if (payload === "[DONE]") continue;
          try {
            const evt = JSON.parse(payload);
            const text = evt?.choices?.[0]?.delta?.content ?? "";
            if (text) controller.enqueue(encoder.encode(text));
            // Final usage chunk (choices is [] there) — record actual cost.
            if (evt?.usage?.total_tokens) used += evt.usage.total_tokens;
          } catch {
            // keep-alive / partial line — ignore
          }
        }
      },
    })
  );
}

// --- 한도 점검 프로브 (jay, 2026-10-09) ---
// 위 스트림 경로의 reportIfLimited 는 **방문자가 이미 실패한 뒤에야** 울린다. 아무도
// 채팅하지 않는 동안 크레딧이 떨어지면, 첫 방문자가 깨진 채팅을 보는 순간까지 아무도
// 모른다. 그래서 Cloud Scheduler 가 매시간 이 함수를 불러 같은 키·엔드포인트·모델로
// 1토큰짜리 요청을 보낸다 — 한 번에 ~15토큰, 하루 ~360토큰이라 비용은 사실상 0이다.
// 한도(소진·스로틀)면 방문자 경로와 **같은** 텔레그램 알림이 나간다.
export type ProbeResult =
  | { ok: true; model: string; host: string; tokens: number }
  | { ok: false; model: string; host: string; status: number; limit: "quota" | "rate" | null; detail: string };

export async function probeJayChat(): Promise<ProbeResult> {
  if (providerKind() === "anthropic") return probeClaude();
  const llm = aiProvider();
  if (!llm.key) {
    return { ok: false, model: llm.model, host: llm.host, status: 0, limit: null, detail: "AI_API_KEY 없음" };
  }
  const res = await fetch(llm.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${llm.key}` },
    body: JSON.stringify({
      model: llm.model,
      messages: [{ role: "user", content: "ping" }],
      max_tokens: 1,
    }),
  });
  const body = await res.text().catch(() => "");
  if (!res.ok) {
    await reportIfLimited(llm, res.status, body);
    return {
      ok: false,
      model: llm.model,
      host: llm.host,
      status: res.status,
      limit: classifyLimit(res.status, body),
      detail: body.slice(0, 300),
    };
  }
  let tokens = 0;
  try {
    tokens = JSON.parse(body)?.usage?.total_tokens ?? 0;
  } catch {
    // 200 인데 JSON 이 아니면 토큰 수만 모른다 — 프로브는 성공이다.
  }
  if (tokens) recordCost(costOf(llm.model, { input: tokens }));
  return { ok: true, model: llm.model, host: llm.host, tokens };
}

// --- Claude 경로 (T1, 2026-10-28) ---
// 라우트와 JayChatClient 가 기대하는 계약은 그대로다: 평문 텍스트 스트림.

// Opus 5.5 는 생각(thinking)을 끌 수 없고, 생각 토큰도 max_tokens 안에서 쓴다.
// 1,500 은 생각 + 답에 빠듯해서 Claude 경로만 넉넉히 둔다 — 비용 상한은 어차피
// 시간당 예산이 잡는다.
const CLAUDE_MAX_TOKENS = 4000;

/// 시스템 프롬프트를 [고정 페르소나 | 질문마다 바뀌는 RAG 컨텍스트]로 자른다.
/// 앞쪽만 cache_control 을 달아 두 번째 질문부터 캐시에서 읽게 한다.
function claudeSystem(messages: ChatMessage[]): Anthropic.TextBlockParam[] {
  const sys = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const cut = sys.indexOf(NOTES_MARK);
  if (cut <= 0) return [{ type: "text", text: sys }];
  return [
    { type: "text", text: sys.slice(0, cut), cache_control: { type: "ephemeral" } },
    { type: "text", text: sys.slice(cut) },
  ];
}

/// Claude 는 첫 메시지가 user 여야 한다. 라우트가 히스토리 꼬리(6개)만 보내서
/// assistant 로 시작할 수 있으므로, 앞쪽의 assistant 를 떼어 낸다.
function claudeTurns(messages: ChatMessage[]): Anthropic.MessageParam[] {
  const turns = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  while (turns.length && turns[0].role !== "user") turns.shift();
  return turns;
}

async function streamClaude(messages: ChatMessage[], lease?: Lease, opts: StreamOpts = {}): Promise<ReadableStream<Uint8Array>> {
  // 게이트가 모델을 내렸으면(§1.9 item 5) 그 모델로 부른다.
  const model = opts.model || claudeModel();
  const maxOut = opts.maxTokens ?? CLAUDE_MAX_TOKENS;
  let events: AsyncIterable<Anthropic.Beta.BetaRawMessageStreamEvent>;
  try {
    // `stream: true` 로 부르면 HTTP 오류가 여기서(스트림 시작 전에) 던져진다 — 그래야
    // 라우트가 502 를 돌려줄 수 있다. 스트림 도중에 터지면 방문자는 빈 말풍선만 본다.
    events = await claude().beta.messages.create({
      model,
      max_tokens: maxOut,
      system: claudeSystem(messages),
      messages: claudeTurns(messages),
      output_config: { effort: "low" },
      stream: true,
      ...claudeFallbacks(model),
    });
  } catch (e) {
    // 스트림이 시작도 못 했다 — 라우트가 502 를 주고 정산은 여기서 끝낸다.
    lease?.settle();
    await reportClaudeLimit(e);
    const c = classifyClaudeError(e);
    throw new (c.kind ? ClaudeLimited : Error)(`${model} 오류: HTTP ${c.status} (api.anthropic.com)`);
  }

  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      // 항목별로 모은다. 전부 더해 버리면 캐시 읽기(입력의 1/10 값)가 제값보다 비싸게
      // 계산되어 상한이 실제보다 빨리 닫힌다.
      const usage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
      try {
        for await (const ev of events) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(ev.delta.text));
          } else if (ev.type === "message_start") {
            const u = ev.message.usage;
            usage.input += u.input_tokens ?? 0;
            usage.cacheWrite += u.cache_creation_input_tokens ?? 0;
            usage.cacheRead += u.cache_read_input_tokens ?? 0;
          } else if (ev.type === "message_delta") {
            usage.output += ev.usage.output_tokens ?? 0;
            if (ev.delta.stop_reason === "refusal") {
              controller.enqueue(encoder.encode("\n\n(이 질문에는 답할 수 없습니다. / I can't answer that one.)"));
            }
          }
        }
      } catch (e) {
        await reportClaudeLimit(e);
        console.error("jay-chat: claude stream failed", e);
      } finally {
        const cost = costOf(model, usage);
        if (lease) await lease.settle(cost); // 스트림을 닫기 전에 끝낸다 (위 주석)
        else if (cost) recordCost(cost);
        controller.close();
      }
    },
    cancel() {
      // 방문자가 중간에 나갔다. 업스트림은 이미 과금됐을 수 있으므로 추정치로 문다.
      lease?.settle();
    },
  });
}

async function probeClaude(): Promise<ProbeResult> {
  const model = claudeModel();
  try {
    const r = await claude().beta.messages.create({
      model,
      max_tokens: 16,
      messages: [{ role: "user", content: "ping" }],
      output_config: { effort: "low" },
      ...claudeFallbacks(model),
    });
    const tokens = (r.usage.input_tokens ?? 0) + (r.usage.output_tokens ?? 0);
    if (tokens) recordCost(costOf(model, { input: tokens }));
    return { ok: true, model, host: "api.anthropic.com", tokens };
  } catch (e) {
    await reportClaudeLimit(e);
    const c = classifyClaudeError(e);
    return { ok: false, model, host: "api.anthropic.com", status: c.status, limit: c.kind, detail: c.detail.slice(0, 300) };
  }
}
