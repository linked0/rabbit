// Telegram alerts for the site — mirroring the pattern already built for
// verex's trade/faucet/resolve events. Every message is prefixed 🐰 (this portfolio site);
// verex uses 🔮, so the two projects are distinguishable at a glance in the chat. Fire-and-forget: a Telegram hiccup must never
// affect a real page load or chat request. Reuses the same bot (@ClaudeAgentJayBot,
// same token value as verex/the Claude Code channel) — one bot, multiple use-cases.
//
// 방문 알림은 없앴다 (jay, 2026-12-10: "Remove the all the code to send a Telegram message for visiting the Rabbit site").
// 홈 방문(notifyHomeVisit), Jay Chat 시작(notifyChatStart), Jay Chat 10문항(notifyChatMilestone) 셋과 그 디바운스가
// 빠졌다. 그 가운데 **대화 시작 알림만 되살렸다** (jay, 2026-12-30: "홈에서 제이챗과 대화를 시작하거나 제이스퀘어에서 제이와 대화를
// 시작한 경우 텔레그램 메시지를 날려줘") — 아래 notifyChatStart. **원더랜드에 들어온 것도 다시 알린다** (jay, 2027-01-01, notifyVisit): 이번에는 밖에서 온 사람만이다.
// 두 알림 모두 jay 의 기기와 집, 사무실은 뺀다 (lib/own-device.ts). 사이트의 다른 페이지를 다녀간 것은 여전히 알리지 않는다.
// 나머지는 "뭔가 멈췄다·돈이 나간다"는 알림이다 — 한도·장애·데브넷·지출.

import net from "node:net";

// Node 는 한 주소에 0.25초 안에 연결되지 않으면 다음 주소(IPv6)로 넘어간다. 텔레그램 서버는 유럽에 있어 한국에서 연결에 0.26~0.31초가 걸리고, IPv6 이 없는 곳에서는
// 그대로 "fetch failed" 가 되어 알림이 사라졌다 (2026-12-30 에 찾음). 그래서 2초까지 기다린다. 프로세스 전체에 걸리는 값이지만, 느린 첫 주소를 더 기다리는 것뿐이다.
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);

// 프라미스를 돌려준다 — 대부분의 호출부는 무시하지만(fire-and-forget), 한도 점검
// 프로브는 기다려야 한다. Cloud Run 은 응답을 보낸 뒤 CPU 를 거둬 가서, 기다리지 않은
// 텔레그램 요청은 끝나지 못할 수 있다 (2026-10-09).
function send(text: string, more: object = {}, ms = 10_000): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return Promise.resolve();

  return fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, ...more }),
    signal: AbortSignal.timeout(ms),
  })
    .then((r) => { if (!r.ok) console.error("visitor-notify telegram answered", r.status); }) // 거절된 것도 로그에 남긴다
    .catch((e) => console.error("visitor-notify telegram error:", e));
}

// ── 대화 시작 (jay, 2026-12-30) ────────────────────────────────────────
// 방문자가 홈의 Jay Chat 이나 원더랜드의 Jay 에게 첫 질문을 하면 한 번 알린다. 공개 사이트에서만이다: 로컬 서버에도 같은 봇이 연결돼 있어서,
// 막지 않으면 개발하며 묻는 것까지 울린다. jay 는 부르는 쪽이 거른다 (own-device.ts isOwn).
// 같은 사람은 자리마다 30분에 한 번, 전체는 한 시간에 20번까지. 누가 스크립트로 두드려도 알림이 쏟아지지 않는다.
// 질문은 앞의 200자만 싣고 주소(IP)는 싣지 않는다. 방문자가 쓴 글이라 링크 미리보기도 끈다.
export type ChatPlace = "home" | "town";
const START_QUIET_MS = 30 * 60 * 1000, VISIT_QUIET_MS = 6 * 60 * 60 * 1000, PER_HOUR = 20;
type Told = { last: Map<string, number>; at: number; n: number };
const none = (): Told => ({ last: new Map(), at: 0, n: 0 });
let starts = none(), visits = none();
/** May `key` be announced now? Null if not. Otherwise what to add to the message, which is nothing except on the last one of this hour. */
function turn(told: Told, key: string, quiet: number, now: number): string | null {
  const prev = told.last.get(key);
  if (prev !== undefined && now - prev < quiet) return null;
  if (now - told.at >= 60 * 60 * 1000) { told.at = now; told.n = 0; }
  if (told.n >= PER_HOUR) return null;
  told.n++;
  for (const [k, t] of told.last) if (now - t >= quiet) told.last.delete(k); // 오래된 것은 버린다
  told.last.set(key, now);
  return told.n === PER_HOUR ? "\n(한 시간에 20번을 넘어서, 다음 한 시간이 될 때까지는 쉬어요.)" : "";
}
const PLACE: Record<ChatPlace, string> = { home: "홈의 Jay Chat에서", town: "원더랜드에서 Jay와" };

/** `who` tells one visitor from another (the ticket cookie, or the network they come from). It is only a key here and isn't sent. */
export function notifyChatStart({ place, who, question }: { place: ChatPlace; who: string; question: string }, now = Date.now()): Promise<void> {
  if (process.env.APP_MODE !== "cloud") return Promise.resolve();
  const last = turn(starts, `${place}:${who}`, START_QUIET_MS, now); if (last === null) return Promise.resolve();
  const q = question.replace(/\s+/g, " ").trim(), short = q.length > 200 ? `${q.slice(0, 200)}…` : q;
  return send(`🐰 💬 방문자가 ${PLACE[place]} 대화를 시작했어요.\n“${short}”${last}`, { link_preview_options: { is_disabled: true } }, 3000);
}

// ── 원더랜드 방문 (jay, 2027-01-01: "정말 외부 사용자에 의해서 클라우드 원더랜드에 접속한 사람에 대한 텔레그램 메시지를 받고 싶으니까") ──
// 같은 사람은 여섯 시간에 한 번, 전체는 한 시간에 20번까지. 진짜 손님인지 가늠할 만큼만 싣는다: 어떤 기기인지, 어느 말로 보는지, 전에도 왔는지.
const DEVICES: [RegExp, string][] = [[/iPhone/, "아이폰"], [/iPad/, "아이패드"], [/Android/, "안드로이드"], [/Macintosh/, "맥"], [/Windows/, "윈도우 PC"], [/CrOS/, "크롬북"], [/Linux|X11/, "리눅스"]];
const deviceOf = (ua: string) => DEVICES.find(([r]) => r.test(ua))?.[1] ?? "모르는 기기";

/** Somebody who isn't jay has come into Wonderland. `who` is only a key here and isn't sent. */
export function notifyVisit({ who, ua, lang, again }: { who: string; ua: string; lang: "ko" | "en"; again: boolean }, now = Date.now()): Promise<void> {
  if (process.env.APP_MODE !== "cloud") return Promise.resolve();
  const last = turn(visits, who, VISIT_QUIET_MS, now); if (last === null) return Promise.resolve();
  return send(`🐰 👋 방문자가 원더랜드에 들어왔어요.\n${deviceOf(ua)} · ${lang === "en" ? "영어" : "한국어"} 화면 · ${again ? "다시 온 사람" : "처음 온 사람"}${last}`, {}, 3000);
}

/** One of jay's devices is known from now on. He sees at once that signing in on it has worked. The home page asks twice as it opens, so the same kind of device is told once a minute. */
const marks = new Map<string, number>();
export function notifyOwnDevice(ua: string, now = Date.now()): Promise<void> {
  const device = deviceOf(ua); if (process.env.APP_MODE !== "cloud" || now - (marks.get(device) ?? 0) < 60_000) return Promise.resolve();
  marks.set(device, now);
  return send(`🐰 🏠 이 기기(${device})를 기억했어요. 이제 여기서 원더랜드에 들어가거나 대화를 시작해도 알림이 오지 않아요.`, {}, 3000);
}

/** For tests: forget who has been announced. */
export function _resetChatStarts() { starts = none(); visits = none(); marks.clear(); }

// ── LLM 제공자 한도 (jay, 2026-08-28) ─────────────────────────────────
// **왜 이것을 알리나.** 이건 **기능이 멈췄다**는 나쁜 소식이다(예전에 함께 있던 방문
// 알림 셋은 "누가 왔다"는 좋은 소식이었고, 2026-12-10 에 없앴다). 크레딧이 떨어지면 Jay Chat(공개)과
// 에이전트 추정이 동시에 죽는데, 그 사실은 지금 서버 로그에만 남는다 — 아무도
// 안 보는 곳이다. 사이트가 조용히 반쯤 죽은 채로 며칠 가는 것이 실제 위험이다.
//
// 소진(quota)과 스로틀(rate)은 **다른 사건**이라 문구를 나눈다: 하나는 돈을
// 넣어야 풀리고, 하나는 기다리면 풀린다. 같은 문장으로 뭉개면 받는 사람이
// 지갑을 열지 기다릴지 정할 수 없다.
const LIMIT_DEBOUNCE_MS = 30 * 60 * 1000;
const lastLimit = new Map<string, number>();

export function notifyAiLimit(args: {
  kind: "quota" | "rate";
  host: string;
  model: string;
  status: number;
  detail: string;
}): Promise<void> {
  // 소진 상태는 몇 시간씩 이어진다. 5분 디바운스로는 틱마다 같은 비명을 지른다.
  const key = `ai:${args.kind}:${args.host}`;
  const now = Date.now();
  const prev = lastLimit.get(key);
  if (prev !== undefined && now - prev < LIMIT_DEBOUNCE_MS) return Promise.resolve();
  lastLimit.set(key, now);

  const head =
    args.kind === "quota"
      ? `🐰 🚨 Rabbit — ${args.host} quota exhausted (top up)`
      : `🐰 ⏳ Rabbit — ${args.host} rate limited (will recover)`;
  return send(
    `${head}\nmodel ${args.model} · HTTP ${args.status}\n${args.detail.slice(0, 300)}\n` +
      `Jay Chat and the agent tick are both down until this clears.`,
  );
}

// 한도가 아닌 실패 — 키 오류(401), 제공자 장애(5xx), 네트워크 오류 (jay, 2026-10-09).
// 방문자 경로에선 이걸 알리지 않는다(소음). 매시간 도는 한도 점검 프로브만 부른다 —
// 한 시간에 한 번이라 디바운스 없이도 조용하고, 고쳐질 때까지 매시간 다시 울리는 게 맞다.
export function notifyJayChatDown(args: { host: string; model: string; status: number; detail: string }): Promise<void> {
  const what = args.status === 0 ? "unreachable" : `HTTP ${args.status}`;
  return send(
    `🐰 🛑 Rabbit — Jay Chat health check failed (${what})\n` +
      `${args.host} · model ${args.model}\n${args.detail.slice(0, 300)}\n` +
      `Not a quota issue — check the key (401) or the provider (5xx).`,
  );
}

// Jayverse Devnet 상태 (jay, 2026-10-09). 같은 날 devnet VM 부트 디스크가 가득 차서
// anvil 이 5일 동안 재시작만 반복했는데, 아무도 몰랐다 — /chains 페이지는 "unreachable"
// 을 보여 줬지만 아무도 그 페이지를 보지 않았다. Jay Chat 과 같은 매시간 점검이 부른다.
export function notifyDevnetDown(problem: string, statusUrl: string): Promise<void> {
  return send(`🐰 ⛓️ Rabbit — Jayverse Devnet health check failed\n${problem}\n${statusUrl}`);
}

// 지출 알림 (T1 §1.9 item 6, §1.10). 임계값마다 한 번씩만 — 같은 창에서 반복하면
// 소음이 되고, 정작 봐야 할 한 건이 묻힌다. 중복 제거는 호출부(jay-chat-gate)가 한다.
export function notifySpend(text: string, topPrefixes: Array<{ key: string; used: number }> = []): Promise<void> {
  const top = topPrefixes.length
    ? "\n상위 대역: " + topPrefixes.map((t) => `${t.key.split(":")[1]} $${t.used.toFixed(3)}`).join(", ")
    : "";
  return send(`🐰 ${text}${top}`);
}

