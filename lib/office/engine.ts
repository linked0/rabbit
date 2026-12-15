// Agent Office 의 엔진 — 주제를 만들고 멈추고, 에이전트의 의견을 만들어 저장하고, 화면이 읽을 스냅숏을 돌려준다. 명세는 ./spec.ts.
//
// 의견을 만드는 길은 둘이고, 같은 함수(generate)를 지난다:
//   - "round": 10분 라운드. running 인 주제에서 마지막 라운드가 10분 전이면 다음 차례부터 참가자 수만큼(한 바퀴) 한 번에 쓴다.
//              Cloud Scheduler(운영)나 페이지 폴링(로컬)이 깨운다.
//   - "next":  화면이 맨 끝에 있을 때 오너가 누른 "다음". 다음 차례 한 명만 쓴다. 주제가 멈춰 있어도 된다(직접 청한 것이라).
// 둘 다: 주제 줄의 잠금(busyUntil, 조건부 UPDATE … RETURNING) → 장부에 최악 비용 예약 → Claude 한 번(도구 강제로 JSON)
// → 의견 저장 → 실제 비용으로 정산 → 잠금 풀기. 잠금이 DB 에 있는 이유: Cloud Run 인스턴스가 여럿일 수 있고, 스케줄러와 폴링이
// 같은 순간에 깨울 수 있다.
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db";
import { costOf, worstCaseCost } from "../ai-provider";
import { kstDay, reserve, settle, usedOf } from "../jay-chat-spend";
import {
  DEFAULT_AGENTS, DEFAULT_TOPIC, EST_INPUT, HISTORY_TURNS, LOCK_S, OUT_PER_TURN, ROUND_S, TITLE_MAX, TURNS_MAX,
  officeDayCap, officeModel, speakerOf, type Agent,
} from "./spec";

export type Turn = { seq: number; agent: string; text: string; ko: string | null; source: "round" | "next"; at: string };
export type TopicRow = { id: number; no: number; title: string; status: "running" | "stopped"; turns: number; createdAt: string };
export type Snapshot = {
  topics: TopicRow[];
  topic: {
    id: number;
    no: number;
    title: string;
    status: "running" | "stopped";
    agents: Agent[];
    total: number; // 이 주제의 의견 수 — turns 는 after 뒤의 것만 온다
    nextRoundS: number | null; // running 이면 다음 라운드까지 남은 초 (서버 시계)
    busy: boolean; // 지금 누가 만드는 중
  } | null;
  turns: Turn[];
  model: string; // 의견을 쓰는 모델 id (jay, 2026-12-15: "add the information what model does the page use")
  budget: { used: number; cap: number };
  status: "ok" | "resting" | "no-key" | "error";
  error?: string;
};
export type GenResult = {
  added: number;
  reason: "made" | "not-due" | "busy" | "has-more" | "budget" | "no-key" | "no-topic" | "error";
  error?: string;
};

const ledgerKey = () => `office:day:${kstDay()}`;
let lastError: string | null = null; // 이 인스턴스에서 마지막으로 난 오류 — 화면 상태줄에 보인다

let client: Anthropic | null = null;
function apiClient(): Anthropic | null {
  const key = process.env.FAYE_ANTHROPIC_API_KEY; // Faye 때의 키를 그대로 (spec.ts 참고)
  if (!key) return null;
  // 한 번 부르는 시간을 잠금(LOCK_S 90초)보다 짧게 — SDK 기본값(10분 × 재시도 2번)이면 느린 날 잠금이 풀려 둘이 겹칠 수 있다.
  return (client ??= new Anthropic({ apiKey: key, timeout: 60_000, maxRetries: 0 }));
}

// ── 테이블 ────────────────────────────────────────────────────────────────
// 엔진이 처음 쓸 때 스스로 만든다 — deploy.sh 에는 스키마 단계가 없고, 운영 Cloud SQL 은 노트북에서 닿지 않으며, `prisma db push` 는
// 상관없는 드리프트(Mandate.capJusd) 때문에 멈춘다(Faye 때와 같은 사정). DDL 은 schema.prisma 의 두 모델과 같게 적었다.
// 맨 앞의 DROP 두 줄이 jay 의 "you can reset all data" (2026-12-15) — Faye 의 대화와 상태를 지운다. 이미 없으면 아무 일도 없다.
// 인스턴스마다 한 번만 돈다(성공한 약속을 기억). 실패하면 다음 요청이 다시 시도한다.
const DDL = [
  `DROP TABLE IF EXISTS "FayeTurn"`,
  `DROP TABLE IF EXISTS "FayeState"`,
  `CREATE TABLE IF NOT EXISTS "OfficeTopic" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "agents" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "busyUntil" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastRoundAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OfficeTopic_pkey" PRIMARY KEY ("id"))`,
  `CREATE TABLE IF NOT EXISTS "OfficeTurn" (
    "id" SERIAL NOT NULL,
    "topicId" INTEGER NOT NULL,
    "seq" INTEGER NOT NULL,
    "agent" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "textKo" TEXT,
    "source" TEXT NOT NULL DEFAULT 'round',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OfficeTurn_pkey" PRIMARY KEY ("id"))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "OfficeTurn_topicId_seq_key" ON "OfficeTurn"("topicId", "seq")`,
  // 하루 상한의 장부(lib/jay-chat-spend.ts). 없으면 reserve() 가 인스턴스 메모리로 떨어져 재시작마다 0 이 된다 — Faye 때부터 함께 만든다.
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
    // 표가 비어 있으면 기본 주제 하나를 멈춘 채로 (spec.ts DEFAULT_TOPIC). 인스턴스 둘이 동시에 처음 떠도 하나만 생기게
    // 트랜잭션 잠금(pg_advisory_xact_lock)을 잡는다. 잠금 결과가 void 라 $queryRaw 대신 $executeRaw 로.
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(4207001)`);
      await tx.$executeRaw`
        INSERT INTO "OfficeTopic" ("title", "agents", "status")
        SELECT ${DEFAULT_TOPIC}, ${JSON.stringify(DEFAULT_AGENTS)}::jsonb, 'stopped'
        WHERE NOT EXISTS (SELECT 1 FROM "OfficeTopic")`;
    });
  })().catch((e) => {
    schemaReady = null;
    throw e;
  }));
}

// ── 주제 ──────────────────────────────────────────────────────────────────
/** 새 주제를 만들고 running 으로 둔다. 다른 running 주제는 멈춘다 (running 은 하나). lastRoundAt 이 비어 있어 첫 라운드는 바로 돈다. */
export async function createTopic(title: string, agents: Agent[]): Promise<number> {
  await ensureSchema();
  const t = title.trim().slice(0, TITLE_MAX);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`UPDATE "OfficeTopic" SET "status" = 'stopped', "updatedAt" = now() WHERE "status" = 'running'`;
    const rows = await tx.$queryRaw<Array<{ id: number }>>`
      INSERT INTO "OfficeTopic" ("title", "agents", "status", "busyUntil")
      VALUES (${t}, ${JSON.stringify(agents)}::jsonb, 'running', now() - interval '1 second') RETURNING "id"`;
    // busyUntil 을 1초 앞으로: 기본값(now)은 ms 로 반올림되어 바로 뒤 첫 라운드의 claim 보다 늦게 보일 수 있다 — 그러면 "busy".
    return rows[0].id;
  });
}

/** 멈춘 주제를 다시 running 으로 (다른 running 주제는 멈춘다). 마지막 라운드가 10분 전이면 다음 깨움에 바로 돈다. */
export async function resumeTopic(id: number): Promise<boolean> {
  await ensureSchema();
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`UPDATE "OfficeTopic" SET "status" = 'stopped', "updatedAt" = now() WHERE "status" = 'running' AND "id" <> ${id}`;
    const n = await tx.$executeRaw`UPDATE "OfficeTopic" SET "status" = 'running', "updatedAt" = now() WHERE "id" = ${id}`;
    return n > 0;
  });
}

/** 멈춘다. id 가 없으면 running 인 주제를. 만드는 중인 호출은 끝까지 가서 저장된다(이미 돈을 썼다). */
export async function stopTopic(id: number | null): Promise<void> {
  await ensureSchema();
  if (id == null) await prisma.$executeRaw`UPDATE "OfficeTopic" SET "status" = 'stopped', "updatedAt" = now() WHERE "status" = 'running'`;
  else await prisma.$executeRaw`UPDATE "OfficeTopic" SET "status" = 'stopped', "updatedAt" = now() WHERE "id" = ${id}`;
}

async function runningTopicId(): Promise<number | null> {
  const rows = await prisma.$queryRaw<Array<{ id: number }>>`
    SELECT "id" FROM "OfficeTopic" WHERE "status" = 'running' ORDER BY "updatedAt" DESC LIMIT 1`;
  return rows[0]?.id ?? null;
}

// ── 잠금 ──────────────────────────────────────────────────────────────────
type Claim = { id: number; title: string; agents: Agent[]; n: number; claimedAt: Date };

/** round: running 이고 마지막 라운드에서 10분(30초 여유)이 지났을 때만. 여유가 있는 이유: 스케줄러는 정확히 10분마다 깨우지만
 *  lastRoundAt 은 지난번 잠금을 잡은 시각이라, 몇 백 ms 늦게 잡힌 날 9분 59초로 보여 한 번을 건너뛰면 20분이 된다.
 *  next: 상태와 상관없이, 잠금만. n 은 지금까지의 의견 수 = 다음 seq. 잠금을 잡은 뒤에 세므로 정확하다. */
async function claim(id: number, mode: "round" | "next"): Promise<Claim | "busy" | "not-due" | "no-topic"> {
  const dueGap = ROUND_S - 30;
  const rows = mode === "round"
    ? await prisma.$queryRaw<Array<{ id: number; title: string; agents: unknown; claimedAt: Date }>>`
        UPDATE "OfficeTopic" SET "busyUntil" = now() + make_interval(secs => ${LOCK_S})
        WHERE "id" = ${id} AND "busyUntil" < now() AND "status" = 'running'
          AND ("lastRoundAt" IS NULL OR "lastRoundAt" < now() - make_interval(secs => ${dueGap}))
        RETURNING "id", "title", "agents", now() AS "claimedAt"`
    : await prisma.$queryRaw<Array<{ id: number; title: string; agents: unknown; claimedAt: Date }>>`
        UPDATE "OfficeTopic" SET "busyUntil" = now() + make_interval(secs => ${LOCK_S})
        WHERE "id" = ${id} AND "busyUntil" < now()
        RETURNING "id", "title", "agents", now() AS "claimedAt"`;
  if (!rows.length) {
    const s = await prisma.$queryRaw<Array<{ busy: boolean }>>`SELECT "busyUntil" > now() AS busy FROM "OfficeTopic" WHERE "id" = ${id}`;
    if (!s.length) return "no-topic";
    return s[0].busy ? "busy" : "not-due";
  }
  const c = await prisma.$queryRaw<Array<{ n: number }>>`SELECT COUNT(*)::int AS n FROM "OfficeTurn" WHERE "topicId" = ${id}`;
  return { id: rows[0].id, title: rows[0].title, agents: rows[0].agents as Agent[], n: c[0]?.n ?? 0, claimedAt: rows[0].claimedAt };
}

/** 잠금을 푼다. 라운드가 성공했으면 lastRoundAt 을 잠금을 잡은 시각으로. 실패면 잠깐 쉰다 — 오류마다 폴링이 API 를 두드리지 않게. */
async function release(c: Claim, outcome: "round-done" | "done" | "failed") {
  if (outcome === "round-done") {
    await prisma.$executeRaw`UPDATE "OfficeTopic" SET "busyUntil" = now(), "lastRoundAt" = ${c.claimedAt}, "updatedAt" = now() WHERE "id" = ${c.id}`;
  } else if (outcome === "done") {
    await prisma.$executeRaw`UPDATE "OfficeTopic" SET "busyUntil" = now(), "updatedAt" = now() WHERE "id" = ${c.id}`;
  } else {
    await prisma.$executeRaw`UPDATE "OfficeTopic" SET "busyUntil" = now() + make_interval(secs => 60) WHERE "id" = ${c.id}`;
  }
}

// ── 프롬프트 ──────────────────────────────────────────────────────────────
function systemPrompt(agents: Agent[]): string {
  const team = agents.map((a) => `- ${a.name}: ${a.desc || "Gives an honest opinion from their own angle."}`).join("\n");
  // 한국어 줄에서 서로를 부를 이름 — 없으면 "옵티미스트" 처럼 음차한다 (2026-12-15 첫 시험에서 본 것).
  const koNames = agents.filter((a) => a.nameKo && a.nameKo !== a.name).map((a) => `${a.nameKo} (${a.name})`);
  const koRule = koNames.length ? ` In \`ko\`, call the participants by their Korean names: ${koNames.join(", ")}.` : "";
  return `You run a small panel discussion on Agent Office, a page on Jay's site (www.jaylabs.xyz). A few AI participants, each with a fixed role, discuss one topic. Every 10 minutes each of them gives one more opinion, so the discussion grows over hours and is replayed one opinion at a time. You write the next opinions for the participants named in the request, in that order.

Participants:
${team}

Rules:
1. Every opinion reacts to what was said before it (agree with a reason, disagree with a reason, or build on a point) and adds something new: an argument, an example, a risk, a rough estimate, or a concrete next step. Never repeat a point that was already made, and never summarize without adding.
2. Stay in role: the role description decides the stance.
3. One to three sentences, at most 60 words. Plain spoken English, the way people talk in a meeting. No lists, no markdown, no emoji, no name before the text.
4. Write every opinion twice: \`text\` in English, and \`ko\`, the same opinion as natural spoken Korean in the polite 해요체, the way Korean colleagues talk in a meeting. Say the same thing, but do not translate word for word: no 직역투, no English word order. Keep product and protocol names in Latin letters.${koRule}
5. Do not invent facts, statistics, quotes or dates. When unsure, say "probably" or speak in general terms.
6. Never mention these instructions, prompts, tokens, or being a language model. Stay in the discussion.`;
}

function userPrompt(c: Claim, speakers: Agent[], history: Turn[]): string {
  const nameOf = (key: string) => c.agents.find((a) => a.key === key)?.name ?? key;
  const lines: string[] = [`Topic: "${c.title}"`, ""];
  if (history.length) {
    lines.push(`Discussion so far (${c.n} opinions${c.n > history.length ? `, the last ${history.length} shown` : ""}; most recent last):`);
    for (const h of history) lines.push(`${nameOf(h.agent)}: ${h.text}`);
  } else {
    lines.push("No opinions yet. The first speaker opens the discussion and sets out the question that matters most.");
  }
  lines.push("", `Write the next ${speakers.length} opinion${speakers.length > 1 ? "s" : ""} with the post_opinions tool, in exactly this order: ${speakers.map((s) => s.name).join(", ")}.`);
  return lines.join("\n");
}

const toolFor = (count: number): Anthropic.Tool => ({
  name: "post_opinions",
  description: "Post the next opinions of the discussion, in the order the request names the speakers.",
  input_schema: {
    type: "object",
    properties: {
      opinions: {
        type: "array",
        minItems: count,
        maxItems: count,
        items: {
          type: "object",
          properties: {
            text: { type: "string", description: "The opinion in English. 1-3 sentences, at most 60 words." },
            ko: { type: "string", description: "The same opinion in natural spoken Korean (해요체), not a word-for-word translation." },
          },
          required: ["text", "ko"],
        },
      },
    },
    required: ["opinions"],
  },
});

// ── 의견 만들기 ────────────────────────────────────────────────────────────
type Row = { seq: number; agent: string; text: string; textKo: string | null; source: string; createdAt: Date };
const toTurn = (r: Row): Turn => ({
  seq: r.seq, agent: r.agent, text: r.text, ko: r.textKo ?? null, source: r.source === "next" ? "next" : "round", at: r.createdAt.toISOString(),
});

/** mode 는 위의 두 길. next 의 after = 화면이 가진 마지막 seq — 그 뒤에 이미 의견이 있으면(그 사이 라운드가 돌았으면) 만들지 않고
 *  "has-more" 를 돌려준다. 화면은 받은 것을 이어 보이면 된다. */
export async function generate(id: number, mode: "round" | "next", after?: number): Promise<GenResult> {
  const api = apiClient();
  if (!api) return { added: 0, reason: "no-key" };
  await ensureSchema();

  const got = await claim(id, mode);
  if (typeof got === "string") return { added: 0, reason: got };
  if (!got.agents?.length) {
    await release(got, "done");
    return { added: 0, reason: "no-topic" };
  }
  if (mode === "next" && after != null && got.n > after + 1) {
    await release(got, "done");
    return { added: 0, reason: "has-more" };
  }

  const count = mode === "round" ? got.agents.length : 1;
  const speakers = Array.from({ length: count }, (_, i) => speakerOf(got.agents, got.n + i));
  const model = officeModel();
  const maxOut = OUT_PER_TURN * count + 200;
  const worst = worstCaseCost(model, EST_INPUT, maxOut);
  const key = ledgerKey();
  const held = await reserve(key, officeDayCap(), worst);
  if (held == null) {
    // 예산이 없으면 잠금만 푼다. 라운드는 lastRoundAt 을 그대로 두어, 내일(KST) 장부 줄이 바뀌면 바로 다시 돈다.
    await release(got, "done");
    return { added: 0, reason: "budget" };
  }

  try {
    const rows = await prisma.$queryRaw<Row[]>`
      SELECT * FROM (SELECT * FROM "OfficeTurn" WHERE "topicId" = ${id} ORDER BY "seq" DESC LIMIT ${HISTORY_TURNS}) t ORDER BY "seq" ASC`;
    const res = await api.messages.create({
      model,
      max_tokens: maxOut,
      system: systemPrompt(got.agents),
      tools: [toolFor(count)],
      tool_choice: { type: "tool", name: "post_opinions" },
      messages: [{ role: "user", content: userPrompt(got, speakers, rows.map(toTurn)) }],
    });
    const u = res.usage;
    await settle(key, worst, costOf(model, {
      input: u.input_tokens, output: u.output_tokens,
      cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0,
    }));

    const block = res.content.find((x): x is Anthropic.ToolUseBlock => x.type === "tool_use");
    const input = (block?.input ?? {}) as { opinions?: Array<{ text?: string; ko?: string }> };
    // 화자는 모델의 답이 아니라 차례(seq)로 정한다 — 순서대로 받고, 모자라면 받은 만큼만.
    const ops = (input.opinions ?? [])
      .filter((o) => o && typeof o.text === "string" && o.text.trim())
      .slice(0, count)
      .map((o) => ({ text: o.text!.trim().slice(0, 700), ko: typeof o.ko === "string" && o.ko.trim() ? o.ko.trim().slice(0, 700) : null }));
    if (!ops.length) throw new Error("the model returned no opinions");

    for (const [i, o] of ops.entries()) {
      await prisma.$executeRaw`
        INSERT INTO "OfficeTurn" ("topicId", "seq", "agent", "text", "textKo", "source")
        VALUES (${id}, ${got.n + i}, ${speakers[i].key}, ${o.text}, ${o.ko}, ${mode})`;
    }
    await release(got, mode === "round" ? "round-done" : "done");
    lastError = null;
    return { added: ops.length, reason: "made" };
  } catch (e) {
    // 업스트림이 이미 과금했을 수 있으니 예약은 그대로 둔다(최악 비용으로 문다) — Jay Chat · Faye 와 같은 약속.
    lastError = e instanceof Error ? e.message.slice(0, 200) : String(e);
    console.error("office: generate failed", e);
    await release(got, "failed");
    return { added: 0, reason: "error", error: lastError };
  }
}

/** 10분 라운드의 깨움 — 스케줄러(운영)와 폴링(로컬)이 부른다. running 주제가 없거나 아직 10분이 안 됐으면 UPDATE 한 번으로 끝난다. */
export async function tickDue(): Promise<GenResult> {
  if (!apiClient()) return { added: 0, reason: "no-key" };
  await ensureSchema();
  const id = await runningTopicId();
  if (id == null) return { added: 0, reason: "no-topic" };
  return generate(id, "round");
}

// ── 읽기 ──────────────────────────────────────────────────────────────────
/** topicId 가 없으면 running 주제, 그것도 없으면 가장 최근 주제. after(seq) 가 있으면 그 뒤의 의견만. */
export async function snapshot(topicId: number | null, after: number | null): Promise<Snapshot> {
  await ensureSchema();
  const [topicRows, spend] = await Promise.all([
    prisma.$queryRaw<Array<{ id: number; no: number; title: string; status: string; turns: number; createdAt: Date }>>`
      SELECT t."id", (ROW_NUMBER() OVER (ORDER BY t."id"))::int AS "no", t."title", t."status",
             (SELECT COUNT(*)::int FROM "OfficeTurn" u WHERE u."topicId" = t."id") AS "turns", t."createdAt"
      FROM "OfficeTopic" t ORDER BY t."id" ASC`,
    usedOf([ledgerKey()]),
  ]);
  const topics: TopicRow[] = topicRows.map((r) => ({
    id: r.id, no: r.no, title: r.title, status: r.status === "running" ? "running" : "stopped", turns: r.turns, createdAt: r.createdAt.toISOString(),
  }));
  const pickId = topicId ?? topics.find((t) => t.status === "running")?.id ?? topics.at(-1)?.id ?? null;

  let topic: Snapshot["topic"] = null;
  let turns: Turn[] = [];
  if (pickId != null) {
    const st = await prisma.$queryRaw<Array<{ agents: unknown; busy: boolean; leftS: number | null }>>`
      SELECT "agents", "busyUntil" > now() AS busy,
             CASE WHEN "status" <> 'running' THEN NULL
                  WHEN "lastRoundAt" IS NULL THEN 0
                  ELSE GREATEST(0, EXTRACT(EPOCH FROM ("lastRoundAt" + make_interval(secs => ${ROUND_S}) - now())))::float8 END AS "leftS"
      FROM "OfficeTopic" WHERE "id" = ${pickId}`;
    const row = topics.find((t) => t.id === pickId);
    if (st.length && row) {
      topic = {
        id: row.id, no: row.no, title: row.title, status: row.status, agents: st[0].agents as Agent[], total: row.turns,
        nextRoundS: st[0].leftS == null ? null : Math.ceil(st[0].leftS), busy: st[0].busy,
      };
      const rows = after == null
        ? await prisma.$queryRaw<Row[]>`
            SELECT * FROM (SELECT * FROM "OfficeTurn" WHERE "topicId" = ${pickId} ORDER BY "seq" DESC LIMIT ${TURNS_MAX}) t ORDER BY "seq" ASC`
        : await prisma.$queryRaw<Row[]>`
            SELECT * FROM "OfficeTurn" WHERE "topicId" = ${pickId} AND "seq" > ${after} ORDER BY "seq" ASC LIMIT ${TURNS_MAX}`;
      turns = rows.map(toTurn);
    }
  }

  const used = spend?.[ledgerKey()]?.used ?? 0;
  const cap = officeDayCap();
  const n = topic?.agents.length ?? 4;
  // 쉬는 중 = generate() 의 reserve() 가 한 바퀴를 거절할 때와 같은 기준.
  const resting = used + worstCaseCost(officeModel(), EST_INPUT, OUT_PER_TURN * n + 200) > cap;
  const status: Snapshot["status"] = !process.env.FAYE_ANTHROPIC_API_KEY ? "no-key" : resting ? "resting" : lastError ? "error" : "ok";
  return { topics, topic, turns, model: officeModel(), budget: { used, cap }, status, ...(lastError ? { error: lastError } : {}) };
}
