// Jay Chat 의 "자동": jay 의 Mac 에서 도는 jayi 가 먼저 답하고, 안 되면 Claude 가 (2026-12-19,
// alice plan-rabbit-cloud-chat-via-local-llm S4 · plan-rabbit-jay-chat-local-first LF-2/LF-3).
//
//   1. 쓸 수 있는 사람인가 (D2, jayiAllowed)          아니면 Claude ("signed-out")
//   2. 오늘 몫이 남았나 (D3: 한 사람 하루 50번,          아니면 Claude ("daily-cap")
//      사이트 전체 하루 1,000번)                       아니면 Claude ("site-cap")
//   3. jayi 가 살아 있나 (/health, 5초 캐시)            아니면 Claude ("unhealthy")
//   4. 이미 답을 쓰는 중인가 (JAYI_QUEUE, 기본 1)        그렇다면 Claude ("busy")
//   5. 첫 글자가 20초 안에 오나                         아니면 끊고 Claude ("slow"). jayi 의 429 는 "busy", 그 밖의 실패는 "error"
//
// 첫 글자가 오면 그 뒤는 jayi 가 끝까지 쓴다 — 반쯤 쓴 답을 다른 모델로 바꾸지 않는다. 그래서 조용한 전환이 아니다:
// 답마다 쓴 모델을 헤더(X-Answered-By, 넘어갔으면 X-Jayi-Fallback)로 알리고 화면이 그것을 표시한다.
//
// JAYI_QUEUE 의 기본값이 1 인 까닭 (D3 를 S1 에서 잰 값으로 정함): Ollama 는 이 모델로 한 번에 한 답만 쓴다. 12,000자
// 시스템 프롬프트로 잰 결과, 혼자면 첫 글자 2.4초·답 23초, 같은 때 두 번째 사람은 첫 글자가 28초였다. 두 번째를 jayi
// 에 줄 세우면 20초를 기다렸다가 결국 Claude 로 가므로, 바로 Claude 로 보내는 편이 낫다. 2 로 바꾸려면 env 하나.
//
// 50 과 1,000 은 jay 가 정했다 (2026-12-20: "50 answer for a customer and total 1000 in a day"). 1,000번은 보통 길이로 Mac 이 약 6시간
// 반 일하는 양이다. 돈은 들지 않고, 한도는 한 사람이 Mac 을 독차지하거나 하루 종일 돌리는 일을 막는다.
//
// 하루 횟수(jayi 가 쓴 답, Claude 로 넘어간 답과 까닭)와 한 사람의 하루 몫은 ChatSpend 장부(lib/jay-chat-spend.ts)에
// 센다 — 표를 새로 만들지 않고, 키 앞머리 `jayi:` · `jayi-count:` 로 다른 줄과 섞이지 않는다.

import crypto from "node:crypto";
import { jayiAllowed, type AiProvider } from "./ai-provider";
import { streamJayChat, OpenModelUnavailable, type ChatMessage } from "./jay-chat";
import { ipPrefix } from "./client-ip";
import { kstDay, reserve, settle, usedOf } from "./jay-chat-spend";
import { fetchMaybeProxied } from "./proxy-fetch";

export const FALLBACK_REASONS = ["signed-out", "daily-cap", "site-cap", "unhealthy", "busy", "slow", "error"] as const;
export type FallbackReason = (typeof FALLBACK_REASONS)[number];
type Env = Record<string, string | undefined>;

const positive = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function autoSettings(env: Env = process.env) {
  return {
    firstTokenMs: positive(env.JAYI_FIRST_TOKEN_MS, 20_000),
    queue: positive(env.JAYI_QUEUE, 1),
    perUserDay: positive(env.JAYI_DAY_PER_USER, 50),
    siteDay: positive(env.JAYI_DAY_TOTAL, 1_000),
    healthTtlMs: 5_000,
  };
}
export type AutoSettings = ReturnType<typeof autoSettings>;

// ── 3. 살아 있나 ─────────────────────────────────────────────────────────────────────
let health: { endpoint: string; at: number; ok: boolean } | null = null;

export async function jayiHealthy(p: AiProvider, ttlMs = 5_000, now = Date.now()): Promise<boolean> {
  if (health && health.endpoint === p.endpoint && now - health.at < ttlMs) return health.ok;
  let ok = false;
  try {
    const r = await fetchMaybeProxied(
      new URL("/health", p.endpoint).href,
      { method: "GET", headers: p.key ? { Authorization: `Bearer ${p.key}` } : {}, signal: AbortSignal.timeout(3_000) },
      p.proxy
    );
    ok = r.ok; // jayi 는 모델이 준비됐을 때만 200 을 준다
    await r.body?.cancel().catch(() => {});
  } catch {
    // Mac 이 잠들었거나, tailnet 이 끊겼거나, jayi 가 꺼졌다
  }
  health = { endpoint: p.endpoint, at: now, ok };
  return ok;
}

// ── 4·5. 줄과 첫 글자 ─────────────────────────────────────────────────────────────────
let inFlight = 0;

export type JayiTry = { ok: true; stream: ReadableStream<Uint8Array> } | { ok: false; reason: FallbackReason };

/** jayi 에게 묻는다. 첫 글자가 온 스트림을 돌려주거나, 못 한 까닭을 돌려준다. */
export async function tryJayi(
  messages: ChatMessage[],
  provider: AiProvider,
  opts: { signal?: AbortSignal; settings?: AutoSettings } = {}
): Promise<JayiTry> {
  const s = opts.settings ?? autoSettings();
  if (!(await jayiHealthy(provider, s.healthTtlMs))) return { ok: false, reason: "unhealthy" };
  if (inFlight >= s.queue) return { ok: false, reason: "busy" };
  inFlight++;
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      inFlight--;
    }
  };
  const ctrl = new AbortController();
  const gone = () => ctrl.abort(); // 방문자가 나가면 jayi 도 멈춘다
  opts.signal?.addEventListener("abort", gone, { once: true });
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    ctrl.abort();
  }, s.firstTokenMs);
  const fail = (reason: FallbackReason): JayiTry => {
    clearTimeout(timer);
    ctrl.abort();
    release();
    opts.signal?.removeEventListener("abort", gone);
    return { ok: false, reason: slow ? "slow" : reason };
  };

  let reader: ReadableStreamDefaultReader<Uint8Array>;
  try {
    reader = (await streamJayChat(messages, undefined, { provider, signal: ctrl.signal })).getReader();
  } catch (e) {
    return fail(e instanceof OpenModelUnavailable && /HTTP 429/.test(e.message) ? "busy" : "error");
  }
  let first: ReadableStreamReadResult<Uint8Array>;
  try {
    first = await reader.read(); // streamJayChat 은 빈 조각을 내보내지 않는다 — 첫 조각이 곧 첫 글자다
  } catch {
    return fail("error");
  }
  if (first.done || !first.value?.length) return fail("error");
  clearTimeout(timer);
  const head = first.value;

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(head);
    },
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          release();
          c.close();
        } else c.enqueue(value);
      } catch (e) {
        release();
        c.error(e);
      }
    },
    cancel() {
      release();
      ctrl.abort();
      return reader.cancel().catch(() => {});
    },
  });
  return { ok: true, stream };
}

// ── 2. 한 사람의 하루 몫, 그리고 하루 횟수 ───────────────────────────────────────────────
/** 하루 몫을 셀 사람. 로그인한 사람은 이메일의 해시(이메일 자체는 장부에 쓰지 않는다), 아니면 입장권 쿠키, 그것도 없으면 IP 대역. */
export function whoKey(v: { email?: string | null; cookieId?: string | null; ip: string }): string {
  if (v.email) return `u:${crypto.createHash("sha256").update(v.email.toLowerCase()).digest("hex").slice(0, 16)}`;
  if (v.cookieId) return `ck:${v.cookieId}`;
  return `ip:${ipPrefix(v.ip)}`;
}

/** 하루 몫에서 한 번을 잡는다. 다 썼으면 null, 아니면 "돌려주기" (jayi 가 못 쓰고 Claude 로 넘어갈 때 부른다). */
export async function takeTurn(who: string, perDay: number, now = Date.now()): Promise<null | (() => Promise<void>)> {
  const key = `jayi:${who}:${kstDay(now)}`;
  if ((await reserve(key, perDay, 1)) === null) return null;
  return () => settle(key, 1, 0);
}

// ChatSpend 의 숫자 칸은 numeric(12,6) 이라 999,999 를 넘을 수 없다 — 하루 횟수로는 넉넉하다.
const COUNT_CAP = 999_999;
const countKey = (day: string, kind: string) => `jayi-count:${day}:${kind}`;

export async function count(kind: "jayi" | `claude:${FallbackReason}`, now = Date.now()): Promise<void> {
  await reserve(countKey(kstDay(now), kind), COUNT_CAP, 1).catch(() => null);
}

/** 아침 리포트용: 그날 jayi 가 쓴 답의 수와, Claude 로 넘어간 답의 수를 까닭별로. */
export async function dailyCounts(day: string): Promise<{ day: string; jayi: number; fallbacks: Record<FallbackReason, number> }> {
  const kinds = ["jayi", ...FALLBACK_REASONS.map((r) => `claude:${r}`)];
  const seen = (await usedOf(kinds.map((k) => countKey(day, k)))) ?? {};
  const n = (k: string) => seen[countKey(day, k)]?.used ?? 0;
  return {
    day,
    jayi: n("jayi"),
    fallbacks: Object.fromEntries(FALLBACK_REASONS.map((r) => [r, n(`claude:${r}`)])) as Record<FallbackReason, number>,
  };
}

// ── 아고라의 한마디 ───────────────────────────────────────────────────────────────────
export type Seat = { ok: true; done: (answered: boolean) => Promise<void> } | { ok: false; reason: "unhealthy" | "busy" | "daily-cap" | "site-cap" };

/** 공개 사이트에서 아고라의 Qwen 이 jayi 에게 한마디를 청하기 전에 잡는 자리 (jay, 2027-01-01). 보는 것은 "자동"과 같다: 살아 있나, 이미 쓰는 중인가, 하루 몫이
 *  남았나. 로그인(D2)은 보지 않는다: 아고라는 누구나 쓰는 자리이고, 못 쓸 때 대신 답할 모델도 없다. 답이 끝나면 꼭 done 을 부른다. 답이 없었으면 하루 몫을 돌려준다. */
export async function takeSeat(provider: AiProvider, who: string, env: Env = process.env): Promise<Seat> {
  const s = autoSettings(env);
  if (!(await jayiHealthy(provider, s.healthTtlMs))) return { ok: false, reason: "unhealthy" };
  if (inFlight >= s.queue) return { ok: false, reason: "busy" };
  inFlight++;
  let mine: Awaited<ReturnType<typeof takeTurn>> = null, site: Awaited<ReturnType<typeof takeTurn>> = null;
  try {
    mine = await takeTurn(who, s.perUserDay);
    site = mine && (await takeTurn("site", s.siteDay));
  } finally {
    if (!site) inFlight--;
  }
  if (!site) {
    await mine?.();
    return { ok: false, reason: mine ? "site-cap" : "daily-cap" };
  }
  const back = [mine, site];
  let over = false;
  return {
    ok: true,
    async done(answered) {
      if (over) return;
      over = true;
      inFlight--;
      if (!answered) await Promise.all(back.map((give) => give?.()));
    },
  };
}

// ── 전체 ─────────────────────────────────────────────────────────────────────────────
export type Viewer = { signedIn: boolean; email?: string | null; cookieId?: string | null; ip: string };

type Opts = { signal?: AbortSignal; env?: Env; firstTokenMs?: number };
/** 한 번 청한다: 쓸 수 있는 사람인지, 오늘 몫이 남았는지, 살아 있고 비어 있는지를 차례로 본다. */
async function attempt(messages: ChatMessage[], provider: AiProvider, viewer: Viewer, opts: Opts): Promise<JayiTry> {
  const env = opts.env ?? process.env;
  const settings = { ...autoSettings(env), ...(opts.firstTokenMs ? { firstTokenMs: opts.firstTokenMs } : {}) };
  let result: JayiTry;
  if (!jayiAllowed(viewer, env)) result = { ok: false, reason: "signed-out" };
  else {
    const mine = await takeTurn(whoKey(viewer), settings.perUserDay);
    const site = mine && (await takeTurn("site", settings.siteDay)); // whoKey 의 앞머리(u: · ck: · ip:)와 겹치지 않는 이름
    if (!mine) result = { ok: false, reason: "daily-cap" };
    else if (!site) result = { ok: false, reason: "site-cap" };
    else result = await tryJayi(messages, provider, { signal: opts.signal, settings });
    if (!result.ok) await Promise.all([mine?.(), site?.()]); // 하루 몫은 jayi 가 실제로 쓴 답만 센다
  }
  return result;
}

/** "자동" 한 번. jayi 가 쓰면 그 스트림을, 아니면 Claude 로 넘길 까닭을 돌려준다. 하루 횟수도 여기서 센다. */
export async function autoJayi(messages: ChatMessage[], provider: AiProvider, viewer: Viewer, opts: Opts = {}): Promise<JayiTry> {
  const result = await attempt(messages, provider, viewer, opts);
  await count(result.ok ? "jayi" : `claude:${result.reason}`);
  return result;
}

/** Claude 의 한도가 찼을 때 jayi 가 대신 답한다 (jay, 2027-01-01: "혹시 소네트 한도가 찻을때, 크웬으로 자동 전환되도록 해주고"). 막는 것은 "자동"과 같다: D2, 한 사람과 사이트의 하루 몫, 한 번에 한 답.
 *  대신할 모델이 더 없으므로 첫 글자는 더 오래(60초) 기다린다. 로컬에서는 누구인지 보지 않는다: 거기서는 jayi 를 누구나 고를 수 있다. */
export async function jayiInstead(messages: ChatMessage[], provider: AiProvider, viewer: Viewer, opts: Opts = {}): Promise<JayiTry> {
  const env = opts.env ?? process.env, result = await attempt(messages, provider, env.K_SERVICE ? viewer : { ...viewer, signedIn: true }, { firstTokenMs: 60_000, ...opts });
  if (result.ok) await count("jayi");
  return result;
}

/** 테스트용. */
export function _resetAuto() {
  health = null;
  inFlight = 0;
}
