// Faye 의 엔진 — 한 묶음(BATCH 턴)을 만들어 저장하고, 페이지가 읽을 스냅숏을 돌려준다. 명세는 ./spec.ts.
//
// 흐름: 요청(페이지의 "아직 보고 있어요") → claim() 으로 잠금 + 10분 창 + 간격 확인 → 장부에 최악 비용 예약
// → Claude 한 번(도구 강제로 JSON 받기) → 턴 저장 → 장부를 실제 비용으로 정산 → 상태 갱신.
//
// **새 시작 = 주제 고르기** (jay, 2026-12-02). start() 가 주제를 바꾸고 run 번호를 하나 올리고 runUntil 을 10분 뒤로 둔다.
// run 번호가 있는 이유: 묶음을 만드는 도중(약 5초)에 누가 다른 주제를 고르면, 그 묶음은 옛 주제의 것이다. 저장할 때와 상태를
// 되돌려 쓸 때 run 이 그대로인지 보고, 바뀌었으면 새 주제를 덮어쓰지 않는다.
//
// **왜 잠금이 DB 에 있나.** 방문자 여럿이 동시에 열어도 묶음은 하나만 생겨야 한다. Cloud Run 인스턴스가 여럿일 수 있어 메모리
// 잠금은 못 믿는다. FayeState 한 줄을 조건부 UPDATE … RETURNING 으로 잡는다 — 장부의 reserve() 와 같은 한 문장 원자성.
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db";
import { costOf, worstCaseCost } from "../ai-provider";
import { kstDay, reserve, settle, usedOf } from "../jay-chat-spend";
import { NODES } from "@/app/live/stack/jayverse";
import {
  BATCH, EST_INPUT, LEADS, LOCK_S, MAX_OUTPUT, ROLES, RUN_S, SPEAKING, START_GAP_S, START_MIN_S, TOPICS, TURNS_PER_TOPIC,
  WATCHED_GAP_S,
  fayeDayCap, fayeModel, type Role,
} from "./spec";

/** text 는 영어, ko 는 같은 말의 한국어 — 화면이 언어 스위치에 맞춰 고른다. 한국어가 생기기 전 턴은 ko 가 null. */
export type Turn = { id: number; topic: number; speaker: Role; kind: "turn" | "minutes"; text: string; ko: string | null; at: string };
export type Snapshot = {
  turns: Turn[];
  minutes: Turn | null; // 지금 주제의 가장 최근 회의록
  topic: { index: number; title: string; mode: string; turnsInTopic: number; perTopic: number };
  run: { id: number; active: boolean; secondsLeft: number }; // 10분 창 — secondsLeft 는 서버 시계로 잰 것
  budget: { used: number; cap: number };
  status: "ok" | "resting" | "no-key" | "error";
  error?: string;
};
export type TickResult = {
  added: number;
  reason: "made" | "too-soon" | "busy" | "stopped" | "switched" | "budget" | "no-key" | "error";
  error?: string;
};

const ledgerKey = () => `faye:day:${kstDay()}`;
let lastError: string | null = null; // 이 인스턴스에서 마지막으로 난 오류 — 페이지 상태줄에 보인다

let client: Anthropic | null = null;
function fayeClient(): Anthropic | null {
  const key = process.env.FAYE_ANTHROPIC_API_KEY;
  if (!key) return null;
  // 한 번 부르는 시간을 잠금(LOCK_S 90초)보다 짧게 묶는다 — SDK 기본값(10분 × 재시도 2번)이면 느린 날 잠금이 풀려
  // 두 묶음이 겹칠 수 있다. 실패하면 release(…, 60) 뒤 다음 폴링이 다시 청한다.
  return (client ??= new Anthropic({ apiKey: key, timeout: 60_000, maxRetries: 0 }));
}

// ── 테이블 ────────────────────────────────────────────────────────────────
// 두 테이블은 엔진이 처음 쓸 때 스스로 만든다 (2026-12-02). deploy.sh 에는 스키마 단계가 없고, 운영 Cloud SQL 은 이 노트북에서
// 닿지 않으며(프록시·psql 없음), `prisma db push` 는 이 일과 상관없는 드리프트(Mandate.capJusd) 때문에 멈춘다. 그래서 Faye 의
// 테이블만, IF NOT EXISTS 로. DDL 은 `prisma migrate diff --from-empty` 가 내는 것과 똑같이 적어 두어서, 나중에 db push 를
// 돌려도 이 둘은 바꿀 것이 없다. ADD COLUMN IF NOT EXISTS 는 먼저 만들어진 로컬 테이블에 새 열을 붙이는 몫.
// 인스턴스마다 한 번만 돈다(성공한 약속을 기억). 실패하면 다음 요청이 다시 시도한다.
const DDL = [
  `CREATE TABLE IF NOT EXISTS "FayeTurn" (
    "id" SERIAL NOT NULL,
    "topic" INTEGER NOT NULL,
    "speaker" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'turn',
    "text" TEXT NOT NULL,
    "textKo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FayeTurn_pkey" PRIMARY KEY ("id"))`,
  `CREATE INDEX IF NOT EXISTS "FayeTurn_createdAt_idx" ON "FayeTurn"("createdAt")`,
  `ALTER TABLE "FayeTurn" ADD COLUMN IF NOT EXISTS "textKo" TEXT`,
  `CREATE TABLE IF NOT EXISTS "FayeState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "topic" INTEGER NOT NULL DEFAULT 0,
    "turnsInTopic" INTEGER NOT NULL DEFAULT 0,
    "busyUntil" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastBatchAt" TIMESTAMP(3),
    "run" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "runUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FayeState_pkey" PRIMARY KEY ("id"))`,
  `ALTER TABLE "FayeState" ADD COLUMN IF NOT EXISTS "run" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "FayeState" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3)`,
  `ALTER TABLE "FayeState" ADD COLUMN IF NOT EXISTS "runUntil" TIMESTAMP(3)`,
  // 하루 상한의 장부(lib/jay-chat-spend.ts). Faye 의 돈 문은 이 테이블이다 — 없으면 reserve() 가 인스턴스 메모리로 떨어져
  // 재시작마다 0 이 된다. 운영에 있는지 이 노트북에서 확인할 길이 없어서(2026-10-30 의 db push 가 실제로 돌았는지 기록 없음)
  // Faye 의 표와 함께 만든다. 이미 있으면 아무것도 하지 않는다. (2026-12-02 배포 전 리뷰)
  `CREATE TABLE IF NOT EXISTS "ChatSpend" (
    "key" TEXT NOT NULL,
    "cap" DECIMAL(12,6) NOT NULL,
    "used" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ChatSpend_pkey" PRIMARY KEY ("key"))`,
];
let schemaReady: Promise<void> | null = null;
function ensureSchema(): Promise<void> {
  return (schemaReady ??= (async () => {
    for (const sql of DDL) await prisma.$executeRawUnsafe(sql);
  })().catch((e) => {
    schemaReady = null;
    throw e;
  }));
}

// ── 상태 줄 ───────────────────────────────────────────────────────────────
async function ensureState() {
  await ensureSchema();
  await prisma.$executeRaw`
    INSERT INTO "FayeState" ("id", "topic", "turnsInTopic", "busyUntil", "updatedAt")
    VALUES (1, 0, 0, now(), now()) ON CONFLICT ("id") DO NOTHING`;
}

export type StartResult = { ok: true; kind: "extended" | "started" } | { ok: false; waitS: number };

/** 새 시작. 주제를 idx 로 두고 10분 창을 연다.
 *  - 진행 중인 바로 그 주제를 다시 고르면 **연장만** 한다(runUntil 을 지금부터 10분). run 은 그대로라 만들던 묶음도 버리지 않는다.
 *  - 그 밖(다른 주제, 또는 멈춘 뒤)은 run 을 올리는 새 시작이다. 같은 주제면 라운드를 이어 가고, 다른 주제면 0 부터.
 *    새 시작은 모두 합쳐 START_MIN_S 에 한 번만 — 아니면 { ok: false, waitS }. SET 의 식들은 옛 행 값을 보므로
 *    CASE 의 "topic" 은 바꾸기 전 주제다. */
export async function start(idx: number): Promise<StartResult> {
  await ensureState();
  const ext = await prisma.$queryRaw<Array<{ run: number }>>`
    UPDATE "FayeState" SET "runUntil" = now() + make_interval(secs => ${RUN_S}), "updatedAt" = now()
    WHERE "id" = 1 AND "topic" = ${idx} AND "runUntil" > now()
    RETURNING "run"`;
  if (ext.length) return { ok: true, kind: "extended" };
  const rows = await prisma.$queryRaw<Array<{ run: number }>>`
    UPDATE "FayeState" SET
      "turnsInTopic" = CASE WHEN "topic" = ${idx} THEN "turnsInTopic" ELSE 0 END,
      "topic" = ${idx}, "run" = "run" + 1, "startedAt" = now(),
      "runUntil" = now() + make_interval(secs => ${RUN_S}), "updatedAt" = now()
    WHERE "id" = 1 AND ("startedAt" IS NULL OR "startedAt" < now() - make_interval(secs => ${START_MIN_S}))
    RETURNING "run"`;
  if (rows.length) return { ok: true, kind: "started" };
  const w = await prisma.$queryRaw<Array<{ waitS: number }>>`
    SELECT GREATEST(1, CEIL(${START_MIN_S} - EXTRACT(EPOCH FROM (now() - "startedAt"))))::int AS "waitS"
    FROM "FayeState" WHERE "id" = 1`;
  return { ok: false, waitS: w[0]?.waitS ?? START_MIN_S };
}

type Claim = { topic: number; turnsInTopic: number; run: number };

/** 잠금을 잡는다. 10분 창 밖이면 "stopped", 다른 요청이 만드는 중이면 "busy", 마지막 묶음이 간격 안이면 "too-soon".
 *  새로 시작한 뒤 아직 묶음이 없으면(lastBatchAt < startedAt) 간격은 START_GAP_S 로 짧다. */
async function claim(): Promise<Claim | "busy" | "too-soon" | "stopped"> {
  await ensureState();
  const rows = await prisma.$queryRaw<Claim[]>`
    UPDATE "FayeState"
    SET "busyUntil" = now() + make_interval(secs => ${LOCK_S}), "updatedAt" = now()
    WHERE "id" = 1 AND "busyUntil" < now() AND "runUntil" > now()
      AND ("lastBatchAt" IS NULL
        OR "lastBatchAt" < now() - make_interval(secs => ${WATCHED_GAP_S})
        OR ("lastBatchAt" < "startedAt" AND "lastBatchAt" < now() - make_interval(secs => ${START_GAP_S})))
    RETURNING "topic", "turnsInTopic", "run"`;
  if (rows.length) return rows[0];
  const s = await prisma.$queryRaw<Array<{ busy: boolean; running: boolean }>>`
    SELECT "busyUntil" > now() AS busy, COALESCE("runUntil" > now(), false) AS running FROM "FayeState" WHERE "id" = 1`;
  if (!s[0]?.running) return "stopped";
  return s[0].busy ? "busy" : "too-soon";
}

/** 잠금을 푼다. 성공이면 라운드 진행을 적되, 그 사이 누가 새로 시작했으면(run 이 바뀌었으면) 주제·라운드·lastBatchAt 은
 *  건드리지 않는다 — 새 시작의 주제를 덮어쓰거나 첫 묶음을 45초 늦추지 않게. */
async function release(claimed: Claim, next: { turnsInTopic: number } | null, backoffS = 0) {
  if (next) {
    await prisma.$executeRaw`
      UPDATE "FayeState" SET
        "turnsInTopic" = CASE WHEN "run" = ${claimed.run} THEN ${next.turnsInTopic} ELSE "turnsInTopic" END,
        "lastBatchAt" = CASE WHEN "run" = ${claimed.run} THEN now() ELSE "lastBatchAt" END,
        "busyUntil" = now(), "updatedAt" = now()
      WHERE "id" = 1`;
  } else {
    // 실패: 잠금을 바로 풀지 않고 잠깐 쉰다 — 오류가 날 때마다 방문자 폴링이 API 를 두드리지 않게.
    await prisma.$executeRaw`
      UPDATE "FayeState" SET "busyUntil" = now() + make_interval(secs => ${backoffS}), "updatedAt" = now() WHERE "id" = 1`;
  }
}

// ── 읽기 ──────────────────────────────────────────────────────────────────
type Row = { id: number; topic: number; speaker: string; kind: string; text: string; textKo: string | null; createdAt: Date };
const toTurn = (r: Row): Turn => ({
  id: r.id, topic: r.topic, speaker: r.speaker as Role, kind: r.kind as Turn["kind"], text: r.text, ko: r.textKo ?? null,
  at: r.createdAt.toISOString(),
});

/** after 가 없으면 최근 limit 개(처음 열 때 "지난 대화"), 있으면 그 뒤의 것 중 **최근** limit 개. 회의록 줄도 함께 온다.
 *  오래 쉬던 탭이 밀린 줄을 앞에서부터 한 장씩 넘기지 않게 — 너무 밀렸으면 가운데는 건너뛰고 지금으로 온다. */
async function turnsAfter(after: number | null, limit = 30): Promise<Turn[]> {
  const rows = after == null
    ? await prisma.$queryRaw<Row[]>`SELECT * FROM (SELECT * FROM "FayeTurn" ORDER BY "id" DESC LIMIT ${limit}) t ORDER BY "id" ASC`
    : await prisma.$queryRaw<Row[]>`
        SELECT * FROM (SELECT * FROM "FayeTurn" WHERE "id" > ${after} ORDER BY "id" DESC LIMIT ${limit}) t ORDER BY "id" ASC`;
  return rows.map(toTurn);
}

/** 이 주제의 최근 회의록 n 개 (오래된 것부터). 주제를 다시 고르면 이것이 팀의 기억이다. */
async function topicMinutes(topic: number, n: number): Promise<Turn[]> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT * FROM "FayeTurn" WHERE "kind" = 'minutes' AND "topic" = ${topic} ORDER BY "id" DESC LIMIT ${n}`;
  return rows.map(toTurn).reverse();
}

/** 지금 라운드의 턴들 = 이 주제의 가장 최근 턴 n 개. 다른 주제를 골랐다 돌아오면 turnsInTopic 이 0 이 되므로
 *  (start 참고) 이 n 개는 언제나 지금 라운드 안의 것이다. */
async function roundTurns(topic: number, n: number): Promise<Turn[]> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT * FROM (SELECT * FROM "FayeTurn" WHERE "topic" = ${topic} AND "kind" = 'turn'
                   ORDER BY "id" DESC LIMIT ${n}) t ORDER BY "id" ASC`;
  return rows.map(toTurn);
}

export async function snapshot(after: number | null): Promise<Snapshot> {
  await ensureState();
  const [turns, st, spend] = await Promise.all([
    turnsAfter(after),
    prisma.$queryRaw<Array<{ topic: number; turnsInTopic: number; run: number; secsLeft: number | null }>>`
      SELECT "topic", "turnsInTopic", "run", EXTRACT(EPOCH FROM ("runUntil" - now()))::float8 AS "secsLeft"
      FROM "FayeState" WHERE "id" = 1`,
    usedOf([ledgerKey()]),
  ]);
  const t = st[0] ?? { topic: 0, turnsInTopic: 0, run: 0, secsLeft: null };
  const topic = TOPICS[t.topic % TOPICS.length];
  const mins = await topicMinutes(t.topic % TOPICS.length, 1);
  const left = t.secsLeft ?? 0; // claim() 의 "runUntil" > now() 와 같은 기준 — 내림하지 않는다
  const used = spend?.[ledgerKey()]?.used ?? 0;
  const cap = fayeDayCap();
  // 쉬는 중 = tick() 의 reserve() 가 거절할 때와 같은 기준 (모델을 바꿔도 맞게 — 고정 여유분으로 재지 않는다).
  const resting = used + worstCaseCost(fayeModel(), EST_INPUT, MAX_OUTPUT) > cap;
  const status: Snapshot["status"] = !process.env.FAYE_ANTHROPIC_API_KEY ? "no-key" : resting ? "resting" : lastError ? "error" : "ok";
  return {
    turns,
    minutes: mins[0] ?? null,
    topic: { index: t.topic % TOPICS.length, title: topic.title, mode: topic.mode, turnsInTopic: t.turnsInTopic, perTopic: TURNS_PER_TOPIC },
    run: { id: t.run, active: left > 0, secondsLeft: Math.max(0, Math.ceil(left)) },
    budget: { used, cap },
    status,
    ...(lastError ? { error: lastError } : {}),
  };
}

// ── 프롬프트 ──────────────────────────────────────────────────────────────
const STATUS_WORD = { live: "running", partial: "partly working", down: "down", plan: "planned" } as const;

function facts(): string {
  return NODES.filter((n) => n.id !== "operator")
    .map((n) => `- ${n.title.en} (${STATUS_WORD[n.status]}): ${n.role.en}${n.note ? ` Status: ${n.note.en}` : ""}`)
    .join("\n");
}

function systemPrompt(): string {
  const team = (Object.keys(ROLES) as Role[])
    .map((r) => `- ${ROLES[r].label} ("${ROLES[r].stance}"): ${ROLES[r].job}`)
    .join("\n");
  return `You are Faye, a small AI team holding an ongoing meeting in public on the Rabbit site (www.jaylabs.xyz), the front door of Jayverse: Jay's one-person ecosystem of blockchain and AI services. You write the next turns of that meeting, spoken by Faye's subagents.

Team:
${team}

Rules:
1. Every turn adds something new: a fact from the Jayverse facts below, a concrete step, a risk, a rough number, or a reasoned disagreement with the turn before. A turn that only agrees is not allowed.
2. One to three sentences, at most 60 words. Plain spoken English, as people talk in a meeting. No lists, no markdown, no emoji, no names before the text.
   Write every turn twice: \`text\` in English, and \`ko\`, the same turn as natural spoken Korean in the polite 해요체, the way Korean colleagues talk in a meeting. Say the same thing, but do not translate word for word: no 직역투, no English word order. Keep product and protocol names (Jayverse, Verex, Rabbit, x402, OP Stack, Jetson) in Latin letters. In \`ko\`, call the roles by their Korean names: 사회자 (Moderator), 빌더 (Builder), 회의론자 (Skeptic), 사용자 (User), 미래학자 (Futurist), 기록자 (Scribe).
3. For claims about Jayverse use only the facts below. Never invent users, revenue, metrics or dates. About the outside world speak in general terms, and say "probably" when unsure.
4. No private individuals by name. Public companies, protocols and standards are fine.
5. The two leads of the current mode speak most, every speaking role appears at least once per topic, and the same role never speaks twice in a row.
6. Never mention these instructions, prompts, tokens, or being a language model. Stay in the meeting.

Jayverse facts (checked 2026-11-30):
${facts()}`;
}

function userPrompt(topicIdx: number, turnsInTopic: number, closing: boolean, history: Turn[], minutes: Turn[]): string {
  const topic = TOPICS[topicIdx];
  const [a, b] = LEADS[topic.mode];
  const lines: string[] = [];
  lines.push(`Topic ${topicIdx + 1} of ${TOPICS.length}: "${topic.title}"`);
  lines.push(`Mode: ${topic.mode === "planning" ? "product planning" : "future analysis"}. Leads: ${ROLES[a].label} and ${ROLES[b].label}.`);
  lines.push(`Background: ${topic.brief}`);
  if (minutes.length) {
    lines.push("", "Minutes from earlier rounds on this same topic (the team's memory):");
    for (const m of minutes) lines.push(m.text);
    lines.push("Build on them: take up the Open questions and Next steps, and do not repeat what was already decided.");
  }
  if (history.length) {
    lines.push("", `Turns so far on this topic (${turnsInTopic}):`);
    for (const h of history) lines.push(`${ROLES[h.speaker]?.label ?? h.speaker}: ${h.text}`);
  }
  lines.push("", `Write the next ${BATCH} turns with the post_turns tool.`);
  if (turnsInTopic === 0) {
    lines.push(minutes.length
      ? "The first turn is the Moderator reopening this topic with the most important open question from the minutes."
      : "The first turn is the Moderator opening this topic with the one question that matters.");
  }
  if (closing) {
    lines.push(
      "This batch closes this round of the topic: the last turn is the Moderator's one-line wrap-up. Also fill `minutes` as the Scribe, in exactly three short lines: 'Decided: …', 'Open: …', 'Next: …'. Fill `minutes_ko` with the same three lines in natural Korean: '정한 것: …', '남은 질문: …', '다음: …'.",
    );
  }
  return lines.join("\n");
}

/** 라운드를 닫는 묶음이면 회의록을 필수로 — 빠지면 라운드의 기억이 사라진다. */
const toolFor = (closing: boolean): Anthropic.Tool => ({
  ...TOOL,
  input_schema: { ...TOOL.input_schema, required: closing ? ["turns", "minutes", "minutes_ko"] : ["turns"] }, // ko 도 필수 — 빠지면 그 라운드의 회의록이 한국어 화면에서 영영 영어 (2026-12-02 리뷰)
});

const TOOL: Anthropic.Tool = {
  name: "post_turns",
  description: "Post the next turns of the meeting, in order.",
  input_schema: {
    type: "object",
    properties: {
      turns: {
        type: "array",
        items: {
          type: "object",
          properties: {
            speaker: { type: "string", enum: SPEAKING },
            text: { type: "string", description: "What this role says, in English. 1-3 sentences, at most 60 words." },
            ko: { type: "string", description: "The same turn in natural spoken Korean (해요체), not a word-for-word translation." },
          },
          required: ["speaker", "text", "ko"],
        },
      },
      minutes: { type: "string", description: "Only when the topic closes: the Scribe's three lines (Decided / Open / Next)." },
      minutes_ko: { type: "string", description: "Only when the topic closes: the same three lines in Korean (정한 것 / 남은 질문 / 다음)." },
    },
    required: ["turns"],
  },
};

// ── 한 묶음 ──────────────────────────────────────────────────────────────
/** 페이지를 보고 있는 방문자의 요청. 10분 창 안일 때만 묶음을 만든다. */
export async function tick(): Promise<TickResult> {
  const api = fayeClient();
  if (!api) return { added: 0, reason: "no-key" };

  const got = await claim();
  if (typeof got === "string") return { added: 0, reason: got };

  const model = fayeModel();
  const worst = worstCaseCost(model, EST_INPUT, MAX_OUTPUT);
  const key = ledgerKey();
  const held = await reserve(key, fayeDayCap(), worst);
  if (held == null) {
    await release(got, null, 0); // 예산이 없으면 잠금만 풀고 쉰다 — 내일(KST) 장부 줄이 바뀌면 다시 돈다
    return { added: 0, reason: "budget" };
  }

  const topicIdx = got.topic % TOPICS.length;
  const closing = got.turnsInTopic + BATCH >= TURNS_PER_TOPIC;
  try {
    // 기억 = 이 주제의 앞선 회의록 둘 + 지금 라운드의 턴들. 다른 주제의 이야기는 섞지 않는다.
    const minutes = await topicMinutes(topicIdx, 2);
    const history = got.turnsInTopic ? await roundTurns(topicIdx, Math.min(got.turnsInTopic, TURNS_PER_TOPIC)) : [];

    const res = await api.messages.create({
      model,
      max_tokens: MAX_OUTPUT,
      system: systemPrompt(),
      tools: [toolFor(closing)],
      tool_choice: { type: "tool", name: "post_turns" },
      messages: [{ role: "user", content: userPrompt(topicIdx, got.turnsInTopic, closing, history, minutes) }],
    });
    const u = res.usage;
    await settle(key, worst, costOf(model, {
      input: u.input_tokens, output: u.output_tokens,
      cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0,
    }));

    const block = res.content.find((c): c is Anthropic.ToolUseBlock => c.type === "tool_use");
    const input = (block?.input ?? {}) as { turns?: Array<{ speaker?: string; text?: string; ko?: string }>; minutes?: string; minutes_ko?: string };
    const turns = (input.turns ?? [])
      .filter((t) => t && SPEAKING.includes(t.speaker as Role) && typeof t.text === "string" && t.text.trim())
      .slice(0, BATCH + 2)
      .map((t) => ({
        speaker: t.speaker as Role,
        text: t.text!.trim().slice(0, 600),
        ko: typeof t.ko === "string" && t.ko.trim() ? t.ko.trim().slice(0, 600) : null, // 빠지면 화면이 영어로 보인다
      }));
    if (!turns.length) throw new Error("the model returned no turns");

    // 만드는 사이에 누가 새로 시작했으면(run 이 바뀌었으면) 옛 주제의 묶음은 버린다 — 새 주제를 고른 사람 앞에
    // 옛 주제의 말이 1분 더 흐르지 않게. 돈은 이미 정산했다. (확인과 INSERT 사이 몇 ms 의 틈은 받아들인다.)
    const now = await prisma.$queryRaw<Array<{ run: number }>>`SELECT "run" FROM "FayeState" WHERE "id" = 1`;
    if (now[0]?.run !== got.run) {
      await release(got, null, 0);
      lastError = null;
      return { added: 0, reason: "switched" };
    }

    for (const t of turns) {
      await prisma.$executeRaw`INSERT INTO "FayeTurn" ("topic", "speaker", "kind", "text", "textKo") VALUES (${topicIdx}, ${t.speaker}, 'turn', ${t.text}, ${t.ko})`;
    }
    const mins = closing && input.minutes?.trim() ? input.minutes.trim().slice(0, 900) : null;
    if (mins) {
      const minsKo = input.minutes_ko?.trim() ? input.minutes_ko.trim().slice(0, 900) : null;
      await prisma.$executeRaw`INSERT INTO "FayeTurn" ("topic", "speaker", "kind", "text", "textKo") VALUES (${topicIdx}, 'scribe', 'minutes', ${mins}, ${minsKo})`;
    }
    // 주제는 그대로 — 라운드가 끝나면(회의록) 같은 주제로 0 부터 (jay, 2026-12-02: 돌리지도 섞지도 않는다).
    // 회의록이 실제로 남았을 때만 0 으로 — 빠졌으면 다음 묶음이 다시 닫으며 회의록을 쓴다(그 라운드를 잊지 않게).
    const next = { turnsInTopic: closing && mins ? 0 : got.turnsInTopic + turns.length };
    await release(got, next);
    lastError = null;
    return { added: turns.length + (mins ? 1 : 0), reason: "made" };
  } catch (e) {
    // 업스트림이 이미 과금했을 수 있으니 예약은 그대로 둔다(최악 비용으로 문다) — Jay Chat 과 같은 약속.
    lastError = e instanceof Error ? e.message.slice(0, 200) : String(e);
    console.error("faye: tick failed", e);
    await release(got, null, 60);
    return { added: 0, reason: "error", error: lastError };
  }
}
