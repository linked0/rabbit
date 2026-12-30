import Anthropic from "@anthropic-ai/sdk";
import { notifyAiLimit } from "./visitor-notify";

// LLM 제공자 — 키 하나, 엔드포인트 하나, 모델 하나. 소비자 둘이 같은 것을 읽는다.
//
// **왜 하나로 두나** (jay, 2026-08-12 의 "키는 AI_API_KEY 하나로 통일" 을 이어받아
// 2026-08-28 에 엔드포인트와 모델까지 같은 이름 아래로). 소비자는 Jay Chat 과
// 에이전트 추정(R-D) 둘이고, 둘 다 OpenAI 호환 `chat/completions` 를 부른다.
// 키만 공유하고 엔드포인트를 각자 박아 두면 `AI_API_ENDPOINT` 가 **절반만 참인
// 이름**이 된다 — 바꿨는데 한쪽만 따라오는 설정이야말로 오늘 하루 종일 쫓아다닌
// 실패 형태다.
//
// **셋은 언제나 함께 움직인다.** 엔드포인트만 바꾸고 키를 두면 401 이 난다:
// DashScope 키를 OpenAI 는 모르고, 반대도 같다.
//
// 비워 두면 DashScope(Model Studio, 국제판) + qwen-flash — 지금까지의 동작 그대로다.
const DEFAULT_ENDPOINT = "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions";
const DEFAULT_MODEL = "qwen-flash";

export type AiProvider = {
  endpoint: string;
  model: string;
  key: string | undefined;
  /// 에러 메시지가 **실제로 부른 곳**을 말하게 하려고 뽑아 둔다. "DashScope 키가
  /// 아니다"를 하드코딩하면 OpenAI 로 바꾼 순간 그 문장이 거짓이 된다.
  host: string;
  /// 이 주소로 가는 요청만 거쳐 갈 HTTP 프록시 (Cloud Run 의 Tailscale, openModel 참고). 없으면 바로 부른다.
  proxy?: string;
};

export function aiProvider(): AiProvider {
  const endpoint = process.env.AI_API_ENDPOINT || DEFAULT_ENDPOINT;
  let host = endpoint;
  try {
    host = new URL(endpoint).host;
  } catch {
    // 형식이 깨진 값이면 URL 을 그대로 보여준다 — 그 자체가 진단이다.
  }
  return {
    endpoint,
    model: process.env.AI_API_MODEL || DEFAULT_MODEL,
    key: process.env.AI_API_KEY,
    host,
  };
}

/// 응답이 "한도"인지 가른다. 제공자마다 문구가 달라 **상태 코드 하나로는 안 된다**:
/// OpenAI 는 소진도 스로틀도 429 로 오고 `code` 로만 갈린다. DashScope 는 연체를
/// `Arrearage`/`AllocationQuota` 로 부른다. 그래서 코드와 본문을 함께 본다.
///
/// null 이면 한도가 아니다 — 401(키 문제)이나 500(제공자 장애)은 여기서 걸러진다.
/// 그 둘까지 텔레그램으로 보내면 알림이 소음이 되고, 정작 돈을 넣어야 하는
/// 한 건이 묻힌다.
export function classifyLimit(status: number, body: string): "quota" | "rate" | null {
  const b = body.toLowerCase();
  const quotaWords = ["insufficient_quota", "exceeded your current quota", "billing", "arrearage", "allocationquota"];
  if (status === 402 || quotaWords.some((w) => b.includes(w))) return "quota";
  if (status === 429) return "rate";
  return null;
}

/// 실패 응답 하나를 보고, 한도라면 텔레그램으로 알린다. 던지지 않는다 —
/// 호출부는 원래의 에러를 그대로 던져야 하고, 알림 실패가 그것을 가리면 안 된다.
///
/// 프라미스를 돌려주지만 거부(reject)하지 않는다. 방문자 경로는 기다리지 않고,
/// 한도 점검 프로브(/api/jay-chat/health)는 텔레그램 전송이 끝날 때까지 기다린다.
export async function reportIfLimited(llm: AiProvider, status: number, body: string): Promise<void> {
  const kind = classifyLimit(status, body);
  if (!kind) return;
  try {
    await notifyAiLimit({ kind, host: llm.host, model: llm.model, status, detail: body });
  } catch (e) {
    console.error("ai-provider: limit notify failed", e);
  }
}

// ── Claude (T1, jay 2026-10-28) ───────────────────────────────────────
// `AI_PROVIDER=anthropic` 이면 세 소비자(Jay Chat · 헬스 프로브 · 에이전트 추정)가
// 위의 OpenAI 호환 경로 대신 Anthropic Messages API(@anthropic-ai/sdk)를 쓴다.
// **OpenAI 경로를 지우지 않는 이유:** jay 의 API 크레딧은 2026-11-05(UTC)에 만료되는
// $200 프로모션뿐이고 카드가 없다. 만료되면 env 하나(`AI_PROVIDER=openai`)로 코드 배포
// 없이 되돌아가야 한다 (docs/tasks/current-plan.md §1.4 0단계).
// 키는 `ANTHROPIC_API_KEY` — SDK 가 스스로 읽는다. OpenAI 키(`AI_API_KEY`)와 이름을
// 나누는 것도 같은 이유다: 전환 기간엔 두 키가 함께 살아 있어야 한다.
export type ProviderKind = "anthropic" | "openai";

export function providerKind(): ProviderKind {
  return process.env.AI_PROVIDER === "anthropic" ? "anthropic" : "openai";
}

/// D1 결정 (jay, 2026-10-28): 기본값은 **Sonnet 5.5**. 같은 날 세 모델을 모두 실제로
/// 시험한 뒤(Opus → Haiku → Sonnet → Haiku → Sonnet) 정했다: 질문당 ~$0.014, 답 ~2–7초로
/// Haiku(~$0.001)보다 답이 낫고 Opus(~$0.03)보다 빠르고 싸다. 시간당 예산 기본값은 120k
/// (악용 시 최악 ~$280/월, jay-chat.ts defaultHourlyBudget).
/// 바꾸려면 `AI_MODEL=claude-haiku-5-5` 또는 `claude-opus-5-5` 한 줄이면 된다.
export function claudeModel(): string {
  return process.env.AI_MODEL || "claude-sonnet-5-5";
}

let claudeClient: Anthropic | null = null;
export function claude(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY가 설정되지 않았습니다.");
  return (claudeClient ??= new Anthropic());
}

/// 서버 측 거절 폴백 — 정책 거절이 나면 같은 호출 안에서 다른 모델이 이어 받는다.
/// Opus/Fable/Sonnet 5.5 에만 있다(Haiku 5.5 는 서버 측 폴백이 없다).
export function claudeFallbacks(model: string): { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } {
  return /^claude-(opus|fable|sonnet)-/.test(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }
    : {};
}

/// Claude 실패를 "quota / rate / 그 외"로 가른다. 문구 대신 **SDK 의 오류 타입과
/// 상태 코드**를 본다: 429 `RateLimitError` = 스로틀(기다리면 풀림), 402
/// `billing_error` = 크레딧 소진(돈을 넣어야 풀림). 크레딧 소진이 402 가 아니라
/// 400 "credit balance" 문구로 올 가능성도 있어 그 문구도 quota 로 본다 —
/// 처음 실제로 소진될 때 어느 쪽인지 확인할 것 (current-plan §1.3).
export function classifyClaudeError(e: unknown): { kind: "quota" | "rate" | null; status: number; detail: string } {
  if (e instanceof Anthropic.APIError) {
    const status = e.status ?? 0;
    const detail = e.message ?? "";
    if (status === 402 || /credit balance|billing/i.test(detail)) return { kind: "quota", status, detail };
    if (e instanceof Anthropic.RateLimitError) return { kind: "rate", status, detail };
    return { kind: null, status, detail };
  }
  return { kind: null, status: 0, detail: String(e instanceof Error ? e.message : e) };
}

/// 한도면 텔레그램으로 알린다. 던지지 않는다 — reportIfLimited 와 같은 약속.
export async function reportClaudeLimit(e: unknown): Promise<void> {
  const c = classifyClaudeError(e);
  if (!c.kind) return;
  try {
    await notifyAiLimit({ kind: c.kind, host: "api.anthropic.com", model: claudeModel(), status: c.status, detail: c.detail });
  } catch (err) {
    console.error("ai-provider: limit notify failed", err);
  }
}

/// 지금 실제로 도는 모델의 사람용 이름 — Jay Chat 안내 문구에 쓴다. 하드코딩했던
/// "Qwen Flash"는 운영이 gpt-4o-mini 로 바뀐 뒤에도 남아 거짓말을 하고 있었다
/// (jay, 2026-10-28). 이제 설정에서 나오므로 모델을 바꾸면 문구도 따라간다.
export function aiModelLabel(): string {
  if (providerKind() === "anthropic") {
    const [, family, ...ver] = claudeModel().split("-");
    return family ? `Claude ${family[0].toUpperCase()}${family.slice(1)} ${ver.join(".")}`.trim() : claudeModel();
  }
  const m = aiProvider().model;
  const known: Record<string, string> = { "gpt-4o-mini": "GPT-4o mini", "qwen-flash": "Qwen Flash" };
  return known[m] ?? m;
}

/// 헬스 체크·알림이 "어디를 불렀는지" 말할 때 쓴다.
export function activeModelInfo(): { host: string; model: string } {
  return providerKind() === "anthropic"
    ? { host: "api.anthropic.com", model: claudeModel() }
    : { host: aiProvider().host, model: aiProvider().model };
}

// ── 모델별 단가, 달러 (T1 §1.10, jay 2026-10-30: "10 dollar in a week") ─────────
// 상한을 **토큰이 아니라 달러로** 센다. 토큰으로 세면 `AI_MODEL` 이 바뀌는 순간 상한의
// 뜻이 달라진다 — Haiku 5.5 는 Sonnet 5.5 보다 입력이 20배 싸다. 캐시 읽기도 제값(1/10)으로
// 쳐야 상한이 현실과 맞는다.
//
// 단위: 100만 토큰당 달러.
//   input / output      — Anthropic 공개 요금
//   cacheRead           — 공개된 값이 있으면 그대로, 없으면 input 의 0.1배
//   cacheWrite(5분)     — 공개 표에 따로 없어 input 의 1.25배로 둔다(표준 비율)
// 파생값은 아래 주석에 표시했다. **모델을 바꿀 때 요금 페이지와 대조할 것.**
export type ModelPrice = { input: number; cacheWrite: number; cacheRead: number; output: number };

const PRICES: Record<string, ModelPrice> = {
  // 공개: $2 / $10, 캐시 읽기 $0.20. cacheWrite 는 파생(1.25×).
  "claude-sonnet-5-5": { input: 2.0, cacheWrite: 2.5, cacheRead: 0.2, output: 10.0 },
  "claude-sonnet-5": { input: 2.0, cacheWrite: 2.5, cacheRead: 0.2, output: 10.0 },
  "claude-sonnet-4-6": { input: 3.0, cacheWrite: 3.75, cacheRead: 0.3, output: 15.0 },
  // 공개: $0.10 / $0.50 (10만 토큰 이하 프롬프트). 그 위는 $0.50 / $2.50 — 우리 요청은
  // 꼬리를 12,000자로 묶어 두므로 늘 아래 구간이다. 캐시 값은 파생.
  "claude-haiku-5-5": { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
  "claude-haiku-4-5": { input: 1.0, cacheWrite: 1.25, cacheRead: 0.1, output: 5.0 },
  // 공개: $4 / $20, 캐시 읽기 $0.20. cacheWrite 파생.
  "claude-opus-5-5": { input: 4.0, cacheWrite: 5.0, cacheRead: 0.2, output: 20.0 },
  "claude-opus-5": { input: 5.0, cacheWrite: 6.25, cacheRead: 0.5, output: 25.0 },
  // 공개: $8 / $40, 캐시 쓰기 $10, 캐시 읽기 $0.20 (2026-12-15 요금 페이지에서 확인 — 아고라의 모델 고르기에 쓴다).
  "claude-fable-5-2": { input: 8.0, cacheWrite: 10.0, cacheRead: 0.2, output: 40.0 },
  // OpenAI (2026-12-30 에 developers.openai.com 의 요금 페이지에서 확인 — 아고라의 OpenAI 에이전트가 쓴다). 캐시 쓰기는 30분짜리 값.
  "gpt-6-luna": { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
  "gpt-6.1-terra": { input: 1.0, cacheWrite: 1.25, cacheRead: 0.05, output: 5.0 },
  "gpt-6.2-sol": { input: 2.0, cacheWrite: 2.5, cacheRead: 0.1, output: 10.0 },
  "gpt-6.3-astra": { input: 8.0, cacheWrite: 10.0, cacheRead: 0.4, output: 40.0 },
};

// 모르는 모델은 **가장 비싼 값**으로 친다. 모르는 쪽으로 틀릴 때 돈이 새지 않는 방향.
const UNKNOWN_PRICE: ModelPrice = { input: 10.0, cacheWrite: 12.5, cacheRead: 1.0, output: 50.0 };

export function priceOf(model: string): ModelPrice {
  return PRICES[model] ?? UNKNOWN_PRICE;
}

/** 저렴한 모델로 내려갈 때 쓸 이름 (§1.9 item 5). */
export const CHEAP_MODEL = process.env.JAY_CHAT_CHEAP_MODEL || "claude-haiku-5-5";

export type Usage = {
  input?: number;
  cacheWrite?: number;
  cacheRead?: number;
  output?: number;
};

/** 사용량 → 달러. */
export function costOf(model: string, u: Usage): number {
  const p = priceOf(model);
  return (
    ((u.input ?? 0) * p.input +
      (u.cacheWrite ?? 0) * p.cacheWrite +
      (u.cacheRead ?? 0) * p.cacheRead +
      (u.output ?? 0) * p.output) /
    1_000_000
  );
}

/** 호출 전 최악 비용: 입력은 추정치, 출력은 max_tokens 를 다 쓴다고 본다. */
export function worstCaseCost(model: string, estimatedInput: number, maxOutput: number): number {
  return costOf(model, { input: estimatedInput, output: maxOutput });
}

// ── 오픈 모델 (jayi) (2026-12-18, 클라우드는 2026-12-19) ─────────────────────────────
// Jay Chat 에서 Claude 대신 쓰는 두 번째 모델. jay 의 Mac 에서 도는 OpenAI 호환 서버라 요금이 없다.
// 두 설정(`OPEN_MODEL_ENDPOINT`, `OPEN_MODEL_NAME`)이 다 있어야 하고, 하나라도 비면 null 이다.
//
// **Cloud Run(`K_SERVICE` 가 있음)에서는 명시적인 스위치로만 열린다** (alice plan-rabbit-cloud-chat-via-local-llm S3).
// 예전의 두 번째 자물쇠("Cloud Run 이면 늘 null")를 그냥 지우지 않고, 셋이 다 있어야 열리는 자물쇠로 바꿨다:
//   1. `OPEN_MODEL_REMOTE=1`
//   2. `JAYI_REMOTE_KEY` — jayi 의 원격 리스너가 요구하는 Bearer 키 (32자 이상, Secret Manager 에서 온다)
//   3. `OPEN_MODEL_PROXY` — 이 컨테이너 안의 Tailscale HTTP 프록시(루프백). Mac 은 tailnet 안에서만 닿는다.
// 셋 중 하나라도 없으면 예전처럼 null 이다. 로컬에서는 바뀐 것이 없다(키와 프록시는 있으면 쓰고, 없어도 된다).
export type ChatModelId = "claude" | "jayi" | "auto";
/// jayiLabel: "자동" 선택지에만 있다 — jayi 가 쓴 답에 붙일 이름.
export type ChatModelChoice = { id: ChatModelId; label: string; jayiLabel?: string };

type Env = Record<string, string | undefined>;
const MIN_REMOTE_KEY = 32;
/** 키를 들고 가는 프록시는 이 컨테이너 안의 것뿐이어야 한다 — 다른 곳이면 키가 새어 나간다. */
const loopbackProxy = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);
  } catch {
    return false;
  }
};

export function openModel(env: Env = process.env): AiProvider | null {
  const base = env.OPEN_MODEL_ENDPOINT?.trim();
  const model = env.OPEN_MODEL_NAME?.trim();
  if (!base || !model) return null;
  const key = env.JAYI_REMOTE_KEY?.trim() || undefined;
  const proxy = env.OPEN_MODEL_PROXY?.trim() || undefined;
  if (env.K_SERVICE) {
    if (env.OPEN_MODEL_REMOTE !== "1") return null;
    if (!key || key.length < MIN_REMOTE_KEY) return null;
    if (!proxy) return null;
  }
  if (proxy && !loopbackProxy(proxy)) return null;
  // 기본 주소(`…/v1`)와 전체 주소(`…/v1/chat/completions`) 둘 다 받는다.
  const endpoint = /\/chat\/completions\/?$/.test(base) ? base : `${base.replace(/\/+$/, "")}/chat/completions`;
  let host = endpoint;
  try {
    host = new URL(endpoint).host;
  } catch {
    return null; // 주소가 깨졌으면 고를 수 있게 내놓지 않는다 — 고른 뒤에 실패하는 것보다 낫다
  }
  return { endpoint, model, key, host, ...(proxy ? { proxy } : {}) };
}

/// 아고라의 jayi(Qwen 에이전트)는 **로컬 서버에서만**이다 (구조화된 출력과 긴 대화라 클라우드 경로에 싣지 않는다).
/// Jay Chat 이 클라우드에서 jayi 를 쓰게 되어도 아고라는 예전의 자물쇠를 그대로 둔다.
export function localOpenModel(env: Env = process.env): AiProvider | null {
  return env.K_SERVICE ? null : openModel(env);
}

/// D2 (jay, 2026-12-19): 클라우드에서 jayi 를 쓸 수 있는 사람. 기본은 로그인한 사람만, `JAYI_FOR=everyone` 이면 모두.
export function jayiAllowed(viewer: { signedIn: boolean }, env: Env = process.env): boolean {
  return env.JAYI_FOR === "everyone" || viewer.signedIn;
}

/// 페이지가 보여 줄 선택지. **첫째가 기본값**이다: 쓸 수 있으면 언제나 jayi (jay, 2026-12-20: "jayi is default selected").
/// 하나뿐이면 고르는 단추를 그리지 않는다.
///   로컬:      jayi | Claude            (jayi 가 실패하면 그렇다고 말하고 Claude 를 권한다)
///   Cloud Run: 자동 | Claude            (자동 = jayi 먼저, 안 되면 Claude. 이름은 jayi 로 보이고, 답마다 실제로 쓴 모델이 표시된다)
/// 클라우드에서 jayi 를 쓸 수 없는 사람(D2)에게는 Claude 하나만 보인다.
export function chatModelChoices(env: Env = process.env, viewer: { signedIn: boolean } = { signedIn: false }): ChatModelChoice[] {
  const claude: ChatModelChoice = { id: "claude", label: aiModelLabel() };
  const open = openModel(env);
  if (!open) return [claude];
  const jayi = `jayi (${open.model})`;
  if (env.K_SERVICE) return jayiAllowed(viewer, env) ? [{ id: "auto", label: jayi, jayiLabel: jayi }, claude] : [claude];
  return [{ id: "jayi", label: jayi }, claude];
}

/// 요청 본문의 `model` 을 가른다. 없으면 기본값 Claude — 예전 클라이언트도 그대로 통한다.
/// `jayi` 는 로컬에서만, `auto` 는 오픈 모델이 있는 곳(로컬·클라우드)에서. 모르는 값과 쓸 수 없는 값은 거절한다
/// (손으로 보낸 요청 포함). D2(로그인)는 라우트가 본다 — 여기서는 세션을 모른다.
export function pickChatModel(
  requested: unknown,
  env: Env = process.env
):
  | { ok: true; id: "claude" }
  | { ok: true; id: "jayi" | "auto"; provider: AiProvider }
  | { ok: false; error: string } {
  if (requested === undefined || requested === null || requested === "claude") return { ok: true, id: "claude" };
  if (requested !== "jayi" && requested !== "auto") return { ok: false, error: "model 은 claude, jayi, auto 중 하나여야 합니다." };
  const provider = openModel(env);
  if (!provider || (requested === "jayi" && env.K_SERVICE)) return { ok: false, error: "이 서버에서는 오픈 모델을 쓸 수 없습니다." };
  return { ok: true, id: requested, provider };
}
