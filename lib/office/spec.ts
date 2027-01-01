// Agent Office 의 명세 (jay, 2026-12-15 — 손으로 그린 화면 한 장: "I'd like to reset all the features of Agent Office. So you
// can reset all data. Can you implement as I described in the screenshot"). 2026-12-01·02 의 Faye(고정 주제 여덟, 10분 창, 10초에
// 한 줄)는 이 날 통째로 지웠다.
//
// 그림에 적힌 것:
//   - 위: Topic 입력칸 + Start · Stop. 오른쪽에 지금까지의 Topics 목록(1. 2. 3. …).
//   - participants (agents): "use default setting" 체크박스. 켜면 기본 참가자(coordinator · optimist · pessimist …), 끄면
//     "이름 : 설명" 을 직접 적는다 — "it depends on the previous checkbox".
//   - 가운데: 둥근 탁자에 에이전트들. 각자 말풍선에 previous 와 current 두 줄, 지금 차례는 빨간 테두리(그림의 빗금은 뺐다).
//   - 아래: |◀ 처음 · ◀ 이전 · ▶ 다음 · ▶| 끝, 그리고 "conversation current position" 진행 막대.
//   - #requirement 2. 나는 보면서 다음 버튼으로 다시 돌려 본다.
//                  3. 지금 말이 맨 끝이면, 다음 버튼이 에이전트에게 의견을 내게 한다.
//   - (requirement 1, "백그라운드에서 10분마다 한 마디씩"은 같은 날 뺐다: "We don't need to background conversation because the
//     proceeding with the next button is enough … so that I can follow the conversation as my pace".)
//
// 그 뒤 정한 것 (2026-12-15, jay 와의 대화):
//   - **버튼**: New = 새 대화 설정(왼쪽 칸을 비움), Start = 새 대화를 시작하거나 멈춘 대화를 다시, Stop = 대화를 멈춤.
//     running 인 주제만 ▶ 로 이어 가고 Jay 가 말을 보탤 수 있다. 멈춘 주제는 다시 돌려 보기만.
//   - **의견은 ▶ 로만 생긴다.** 새 주제의 Start 가 첫 차례 한 명을 부르고, 그 뒤로는 맨 끝에서 누른 ▶ 마다 다음 차례 한 명.
//   - **Jay 도 탁자에 앉는다** — 비관론자 옆자리(그런 이름이 없으면 맨 끝). 입력칸은 말을 보태고 싶을 때만 연다.
//   - **running 인 주제는 하나.** Start 가 다른 주제를 멈춘다 — 화면은 한 대화만 본다.
//   - **쓰기는 오너만** (Start · Stop · ▶ 로 청하기 · Jay 의 말). 페이지는 공개라 방문자도 다시 돌려 볼 수 있지만, 자유 입력
//     주제로 돈을 쓰게 둘 수는 없다.
//   - 키·모델·하루 상한은 Faye 의 환경 변수를 그대로 쓴다(FAYE_ANTHROPIC_API_KEY · FAYE_MODEL · FAYE_CAP_DAY) — deploy.sh 의
//     rabbit-faye-key 시크릿이 그대로 이어지게. 장부 줄만 새 이름 office:day:<KST>.
//
// 2026-12-30 에 아고라가 되었다 (jay: "we create advisors for our team which is the team already we have as agent office but we upgrade that feature with
// multiple different LLM models from various companies like OpenAI, Anthropic, and Qwen", "we name the place where advisors is called agora"). 표와 API 의
// 이름(Office…, /api/office)은 그대로 둔다. 위의 설명과 달라진 것:
//   - 참가자는 에이전트이고, 저마다 다른 회사의 모델로 말한다. 화면에 보이는 이름은 말하는 모델의 이름이다 (shownName). 맡은 역할은 없고, 셋이 같은 목표를 향해 앞말을 이어 간다.
//   - **차례가 없다. 누른 에이전트가 말한다** ("The way advisor converse is for them to say with a user's click. I mean user click gemini advisor, and it say
//     something"). ▶ 와 ◀ 는 지난 말을 넘겨 보기만 한다 ("the conversation the advisor talks could be replayed by prev/next button").
//   - **앨리스의 말은 앨리스를 움직이는 사람이 직접 적는다** (jay, 2026-12-31: "대화시 앨리스는 입력하도록 해줘, 자동으로 말하지 말고, 왜냐면 앨리스는 유저를 대변하는 것이므로"). 모델은 앨리스의
//     말을 쓰지 않는다 (12월 30일 하루 동안은 썼다). 차례는 없고 하고 싶은 말이 있을 때만이다. 앨리스가 말한 뒤에 누른 에이전트가 앨리스에게 답한다.
//   - Start · Stop 과 running · stopped 가 없다. 어느 주제든 골라서 바로 이어 간다. 오너는 대화를 비우고 새로 시작할 수 있다 ("대화 리셋 버튼도 만들어줘"). 지난 대화는 표에 남고, 새 말이
//     나오기 전까지는 되돌릴 수 있다 (engine.ts resetTopic).
//   - 말마다 게시판에 그릴 작은 그림이 함께 온다 (sketch.ts).
//   - 말마다 목표로 가는 일을 하나씩 맡는다: 목표, 첫걸음, 하루, 걸림돌, 확인, 그리고 결론. 정해진 것은 적어 두어 되풀이하지 않는다 (steps.ts, jay, 2026-12-31).
//   - 대화에는 끝이 있다. 결론은 요약이 아니라 바로 쓸 수 있는 글이고, 네 마디 더 가면 마지막 결론이다. 앞말과 거의 같은 말은 받지 않고, 끝난 뒤에는 앨리스나 Jay 가 물을 때만 이어진다
//     (steps.ts, engine.ts compose, jay, 2027-01-01: "이들의 대화가 반복되지 않고, 결과를 향해서 나아갈 수 있도록 해야할 것 같아").
//   - 주제 목록에 누구나 질문을 더할 수 있다 (jay, 2027-01-01: "아고라 주제 목록에 사용자가 질문을 추가할 수 있는 기능"). 적은 질문은 앨리스의 첫마디가 되고, 누른 에이전트가 거기에 답한다. 오너의
//     질문은 모두가 보는 목록에 들어가고, 방문자의 질문은 그 사람의 브라우저에만 남는다: 공개된 목록에 아무나 글을 올리는 일은 없다. 아무도 답하지 않은 질문은 목록에서 뺄 수 있다.
//   - 모두가 보는 대화에 새 말을 더하는 것은 여전히 오너만. 방문자가 에이전트를 누르면 그가 이 주제에서 한 말을 차례로 들려준다. 방문자가 앨리스로 말을 걸면 그때부터는 에이전트가 정말로
//     답한다. 그 대화는 방문자의 브라우저에만 있고 저장하지 않는다 (engine.ts reply). 드는 돈은 VISIT_CAP 과 VISITORS_CAP 안에서, 하루 상한에 함께 센다.
//
// 이 파일만 고치면 기본 참가자·간격·예산이 바뀐다.

/** The company whose model speaks for an advisor. */
export type Vendor = "claude" | "openai" | "qwen";
/** desc 는 영어(프롬프트에 들어간다). descKo 는 기본 참가자의 화면용 한국어 — 직접 적은 참가자에는 없다.
 *  by 가 없으면(예전 주제, 회사 이름 없이 직접 적은 참가자) 주제의 모델로 말한다. */
export type Agent = { key: string; name: string; nameKo: string; desc: string; descKo?: string; by?: Vendor };

// 회사마다 한 명. Gemini 는 키가 생기면 여기에 한 줄, Vendor 와 modelOf 에 한 줄씩 더한다 (jay: "We don't include the Gemini api key now").
// 역할은 없다 (jay, 같은 날: "낙관론자, 조율자, 비관론자 필요없고, 그냥 목표를 위해서 함께 가는 에이전트로 설정해줘"). 무엇이 다른지는 어느 회사의 모델인가뿐이고,
// 함께 일하는 법은 모두에게 같은 규칙이다 (engine.ts systemPrompt).
export const DEFAULT_AGENTS: Agent[] = [
  { key: "claude", by: "claude", name: "Claude", nameKo: "Claude", desc: "A teammate, speaking through Anthropic's model.", descKo: "Anthropic의 모델로 말하는 동료예요." },
  { key: "openai", by: "openai", name: "GPT", nameKo: "GPT", desc: "A teammate, speaking through OpenAI's model.", descKo: "OpenAI의 모델로 말하는 동료예요." },
  { key: "qwen", by: "qwen", name: "Qwen", nameKo: "Qwen", desc: "A teammate, speaking through Qwen, an open model that runs on Jay's own computer.", descKo: "Jay의 컴퓨터에서 도는 공개 모델 Qwen으로 말하는 동료예요." },
];

// 한영 전환 (jay, 2026-12-24: "한영 전환 가능하게 해줘"). 에이전트의 말은 처음부터 두 언어로 쓰지만, Jay 의 말과 주제 제목은 적은 그대로 한 언어뿐이다.
// 다른 언어로 처음 볼 때 오너의 화면이 번역을 청하고(engine.ts translate), 저장해 두어 방문자도 본다.
export type Said = { text: string; ko?: string | null; en?: string | null };
/** The language a text is mostly written in, or null when it has no letters. A Hangul letter is a whole syllable, and Korean lines here are full of English names
 *  (git reset --hard, done_when), so it counts for four. */
export function langOf(s: string): "ko" | "en" | null {
  const ko = s.match(/[ㄱ-ㅎㅏ-ㅣ가-힣]/g)?.length ?? 0, en = s.match(/[a-z]/gi)?.length ?? 0;
  return !ko && !en ? null : ko * 4 >= en ? "ko" : "en";
}
/** What was said, in `lang`. `missing`: there is no version in it yet, so this is the original. */
export function said(x: Said, lang: "ko" | "en"): { text: string; missing: boolean } {
  const own = langOf(x.text), other = own === lang ? null : lang === "ko" ? x.ko : x.en;
  return other ? { text: other, missing: false } : { text: x.text, missing: own !== null && own !== lang };
}

/** What a visitor and the agents have said in the visitor's own talk, as it comes from their browser. Null when it isn't that: Alice has to have spoken, and every line is short. */
export function visitLines(x: unknown): { agent: string; text: string }[] | null {
  if (!Array.isArray(x) || !x.length || x.length > VISIT_LINES) return null;
  const out = x.map((l) => ({ agent: l?.agent, text: typeof l?.text === "string" ? l.text.trim() : "" }));
  return out.every((l) => typeof l.agent === "string" && l.agent !== JAY_KEY && l.text && l.text.length <= (l.agent === ALICE.key ? ALICE_MAX : LINE_MAX)) && out.some((l) => l.agent === ALICE.key) ? out : null;
}

/** A question somebody puts on the list of topics, on one line, or null when it can't be one. */
export function questionOf(x: unknown): string | null {
  const s = typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "";
  return s && s.length <= TITLE_MAX ? s : null;
}

/** The next line `who` said after line `now`, or -1. What a visitor hears when they click someone. It never goes back to the start: what was heard isn't said again (jay, 2027-01-01: "같은 얘기를 또하는 경우가 생기네"). */
export const nextBy = (lines: { agent: string }[], now: number, who: string): number => lines.findIndex((l, i) => i > now && l.agent === who);

/** 기본 참가자 그대로인가 — 왼쪽 칸의 "use default setting" 체크를 주제에 맞춰 보이려고. */
export const isDefaultSet = (agents: Agent[]) =>
  agents.length === DEFAULT_AGENTS.length && agents.every((a, i) => a.key === DEFAULT_AGENTS[i].key);

const cap1 = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "claude-haiku-5-5" → "Claude Haiku 5.5", "gpt-6.1-terra" → "GPT-6.1 Terra", "qwen3.8:27b" → "Qwen3.8 27B". 얼마나 줄인 파일인지(-nvfp4, -q4_K_M)는 이름에서 뺀다. 모르는 꼴이면 그대로 — 로컬 모델 "jayi" 도 그대로 "jayi". */
export function modelLabel(id: string): string {
  const c = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(id), g = /^gpt-([\d.]+)-([a-z]+)$/.exec(id), q = /^qwen([\d.]+):([\w-]+?)(?:-(?:nvfp|fp|bf|int|q)\d\w*)?$/i.exec(id);
  return c ? `Claude ${cap1(c[1])} ${c[2]}.${c[3]}` : g ? `GPT-${g[1]} ${cap1(g[2])}` : q ? `Qwen${q[1]} ${q[2].toUpperCase()}` : id;
}

/** 기본 참가자를 "이름: 설명" 줄로 — 체크박스를 끄면 입력칸이 이것으로 시작한다. */
export const DEFAULT_AGENT_LINES = DEFAULT_AGENTS.map((a) => `${a.name}: ${a.desc}`).join("\n");

// Jay (jay, 2026-12-15: "add a new participant as Jay(me) that I can add some information or something", "Jay beside Pessimist").
// 사람 참가자 — 모든 주제의 탁자에 늘 앉아 있다(agents 에 저장하지 않는다). 그가 적은 말은 대화에 끼어 들어가고, 그다음에 말하는 이가 읽고 받는다.
export const JAY_KEY = "jay";
export const JAY = {
  name: "Jay",
  nameKo: "Jay (나)",
  desc: "The host. Joins in whenever he wants with information or a question, and can nudge the discussion in a new direction.",
  descKo: "이 자리의 주인. 아무 때나 끼어들어 정보나 질문을 보태고, 논의의 방향도 조금 바꿀 수 있어요.",
};
// 앨리스 (jay, 2026-12-30: "Alice would say something also", 12-31: "앨리스는 유저를 대변하는 것이므로"). 원더랜드에서 방문자가 움직이는 그 사람이라, 모델이 없다(by). 모든 주제의 탁자에 늘 있고, 누르면 말을 적는 칸이 열린다.
export const ALICE: Agent = {
  key: "alice", name: "Alice", nameKo: "앨리스",
  desc: "The visitor at the table: a real person, who types her own lines. Not an expert.",
  descKo: "이 자리에 온 여러분이에요. 하고 싶은 말을 직접 적으면, 다음에 누른 에이전트가 답해요.",
};
export const ALICE_MAX = 500; // 앨리스의 말 하나의 최대 글자 수
// 방문자가 앨리스로 나누는 대화 (2026-12-31). Haiku 와 Luna 로 한 마디에 $0.0003 안팎이라, 한 사람(IP 대역)이 하루에 쉰 마디쯤, 모두 합쳐 삼백 마디쯤이다.
export const VISIT_LINES = 40; // 한 대화의 말 수. 넘으면 처음부터 다시 시작한다
export const LINE_MAX = 700; // 에이전트의 말 하나의 최대 글자 수
export const VISIT_CAP = 0.02; // $ 한 IP 대역이 하루에
export const VISITORS_CAP = 0.1; // $ 방문자 모두가 하루에. 하루 상한(officeDayCap)에도 함께 센다
export const SAY_MAX = 20000; // Jay 의 말 하나의 최대 글자 수 — 기사나 메모를 통째로 붙여 넣을 수 있게 (jay, 2026-12-15: "20000자까지")
// 한 번 부를 때 프롬프트에 온전히 싣는 Jay 의 글자 합계. 새 말부터 채우므로 방금 한 말은 늘 전부 들어간다. 넘치는 옛말은 앞 JAY_STUB 자만.
// 이 상한이 없으면 긴 글 열일곱 개(최근 12 + 옛말 5)가 ▶ 한 번마다 다시 실려 간다.
export const JAY_PROMPT_MAX = 40000;
export const JAY_STUB = 400;
export const JAY_KEEP = 5; // 최근 HISTORY_TURNS 밖으로 밀려나도 프롬프트에 남기는 Jay 의 말 수 — 그가 바꾼 방향을 잊지 않게

export const MIN_AGENTS = 2;
export const MAX_AGENTS = 4; // + 앨리스 + Jay = 탁자의 여섯 자리
export const NAME_MAX = 24;
export const DESC_MAX = 200;
export const TITLE_MAX = 200;

/** The company named in a participant's name: that company's model speaks for them. */
export const vendorOf = (name: string): Vendor | undefined => (/claude|anthropic/i.test(name) ? "claude" : /openai|\bgpt|chatgpt/i.test(name) ? "openai" : /qwen/i.test(name) ? "qwen" : undefined);

/** "이름: 설명" 줄들을 참가자로. 빈 줄은 건너뛴다. 틀리면 이유(영어 한 줄)를 돌려준다 — 화면과 서버가 같은 규칙을 쓴다. */
export function parseAgentLines(text: string): { agents: Agent[] } | { error: string } {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < MIN_AGENTS) return { error: `at least ${MIN_AGENTS} participants` };
  if (lines.length > MAX_AGENTS) return { error: `at most ${MAX_AGENTS} participants` };
  const agents: Agent[] = [];
  for (const [i, line] of lines.entries()) {
    const at = line.indexOf(":");
    const name = (at >= 0 ? line.slice(0, at) : line).trim();
    const desc = (at >= 0 ? line.slice(at + 1) : "").trim();
    if (!name) return { error: `line ${i + 1}: a name before ":"` };
    if (name.length > NAME_MAX) return { error: `line ${i + 1}: name longer than ${NAME_MAX} characters` };
    if (agents.some((a) => a.name.toLowerCase() === name.toLowerCase())) return { error: `line ${i + 1}: "${name}" twice` };
    if ([JAY.name, ALICE.name].some((n) => n.toLowerCase() === name.toLowerCase())) return { error: `line ${i + 1}: ${name} already sits at every table` };
    // 기본 참가자 이름이면 한국어 이름도 이어받는다 — 설명만 고쳐 쓴 경우 화면의 이름이 바뀌지 않게.
    const known = DEFAULT_AGENTS.find((a) => a.name.toLowerCase() === name.toLowerCase()), by = vendorOf(name);
    if (/gemini/i.test(name)) return { error: `line ${i + 1}: Gemini has no key here yet` }; // 다른 회사의 모델이 그 이름으로 말하게 두지 않는다
    agents.push({ key: `a${i + 1}`, name, nameKo: known?.nameKo ?? name, desc: desc.slice(0, DESC_MAX), ...(by ? { by } : {}) });
  }
  return { agents };
}

export const LOCK_S = 200; // 한 번 부르는 동안 같은 주제로 다른 요청이 끼지 못하게 — API 시간 제한(API_TIMEOUT_MS)보다 길게
export const API_TIMEOUT_MS = 180_000; // effort 가 높으면 한 마디에 1분 넘게 생각할 수 있다
export const HISTORY_TURNS = 12; // 프롬프트에 넣는 최근 의견 수. Claude 는 호출 사이에 아무것도 기억하지 않는다
export const TURNS_MAX = 2000; // 한 주제에서 화면이 받는 말의 상한

// 고를 수 있는 모델과 effort (jay, 2026-12-15: "모델을 선택할 수 있도록 해줘" → "모델과 Effort를 따로 선택할 수 있게 해줘"). 주제마다 저장하고
// (OfficeTopic.model · effort), 대화 중에도 바꿀 수 있다 — 다음 ▶ 부터. 무엇으로 한 말인지는 말마다 남는다(OfficeTurn.model · effort).
//   usd: effort low 로 의견 하나에 든 값(2026-12-15 에 잰 것) — 고르는 칸에 "부터" 로 보인다. effort 를 올리거나 Jay 의 긴 글이 있으면 더 든다.
//   openai: 같은 급의 OpenAI 모델. 한 번 고르면 두 회사의 에이전트가 함께 바뀐다 (2026-12-30). 어느 급에서든 토큰 값이 Claude 와 같거나 싸다.
export type OfficeModel = { id: string; usd: number; openai: string };
export const OFFICE_MODELS: OfficeModel[] = [
  { id: "claude-haiku-5-5", usd: 0.0003, openai: "gpt-6-luna" },
  { id: "claude-sonnet-5-5", usd: 0.005, openai: "gpt-6.1-terra" },
  { id: "claude-opus-5-5", usd: 0.013, openai: "gpt-6.2-sol" },
  { id: "claude-fable-5-2", usd: 0.027, openai: "gpt-6.3-astra" },
];
export const isOfficeModel = (id: unknown): id is string => OFFICE_MODELS.some((m) => m.id === id);

export const isOpenAiModel = (id: unknown): id is string => OFFICE_MODELS.some((m) => m.openai === id);

/** The model that speaks for one participant in a topic set to `level`: their own company's, of the same class. Someone without a company is on Claude.
 *  null for Qwen: that is jayi, the open model on Jay's own computer (lib/ai-provider.ts), which is free and has no classes. */
export function modelOf(a: Pick<Agent, "by">, level: string): string | null {
  if (a.by === "qwen") return null;
  const m = OFFICE_MODELS.find((x) => x.id === level);
  return a.by === "openai" ? (m ?? OFFICE_MODELS[0]).openai : level;
}

// effort = 답하기 전에 얼마나 생각하나. 이름은 화면 언어와 상관없이 영어 그대로 (jay: "Effort 부분은 영어로 써줘. 헤깔리거든").
// 값 = 그 effort 의 max_tokens. 생각도 여기에 들어가므로 높을수록 넉넉히 — 예약도 이 값으로 하니, 크게 잡으면 비싼 모델이 하루 상한에 먼저 막힌다.
// "max" 는 뺐다: Haiku 로 세 번 불러 두 번을 생각만 하다 잘렸다(6000 에서도, 16000 에서도 — 64초, 답 없이 돈만). 60단어 한 마디에는 과하다.
// 비싼 모델의 최대 비용이 하루 상한을 넘으면(지금은 Fable 의 xhigh) "over-cap" 으로 막고 그렇게 알린다.
export const EFFORT_OUT = { low: 2000, medium: 4000, high: 6000, xhigh: 8000 } as const;
export type Effort = keyof typeof EFFORT_OUT;
export const EFFORTS = Object.keys(EFFORT_OUT) as Effort[];
export const DEFAULT_EFFORT: Effort = "low"; // 한 마디는 60단어 안팎이라 얕은 생각이면 된다
/** low 에서는 생각을 끈다 — 끌 수 있는 모델만, 끄는 법도 모델마다 다르다(Opus 5.5 · Fable 5.2 는 끌 수 없다). 켜 두면 Haiku 가 긴 기사가
 *  든 대화에서 low 로도 생각만 하다 잘린다 (2026-12-15). */
export const noThinking = (model: string, effort: Effort): { type: "disabled" } | { type: "between_tools" } | null =>
  effort !== "low" ? null : model === "claude-haiku-5-5" ? { type: "disabled" } : model === "claude-sonnet-5-5" ? { type: "between_tools" } : null;
/** OpenAI 에 보내는 effort. low 는 Claude 처럼 생각을 끄는데, Sol 과 Astra 는 끌 수 없어 low 그대로 보낸다. */
export const openAiEffort = (model: string, effort: Effort): "none" | Effort => (effort === "low" && !/-(sol|astra)$/.test(model) ? "none" : effort);
export const isEffort = (x: unknown): x is Effort => typeof x === "string" && Object.hasOwn(EFFORT_OUT, x);

/** 기본 모델 — 모델을 고르지 않은 주제가 쓴다. */
export const officeModel = () => process.env.FAYE_MODEL || "claude-haiku-5-5";
// 하루 상한. $0.3 이면 effort low 로 Haiku 5.5 는 천 번쯤, Opus 5.5 는 스무 번쯤, Fable 5.2 는 여덟 번쯤 ▶ 를 누를 수 있다.
export const officeDayCap = () => Number(process.env.FAYE_CAP_DAY || 0.3);
export const EST_INPUT = 4500; // 예약용 입력 추정치(Jay 의 긴 글은 빼고) — 실제 사용량으로 정산한다

export const TOKENS_PER_CHAR = 1.2; // Jay 의 글 한 글자의 토큰 추정(한국어 2만 자를 재 보니 1.1 안팎) — 예약에만 쓴다

export const agentName = (a: Agent, lang: "ko" | "en") => (lang === "ko" ? a.nameKo : a.name);
/** One of the site's own three, and not somebody the owner named. */
export const isOwn = (a: Pick<Agent, "key" | "by">) => DEFAULT_AGENTS.some((d) => d.key === a.key && d.by === a.by);
/** The name on screen. For the site's own agents it is the model that speaks for them (jay, 2026-12-30: "이제 역할을 이렇게 안나누기로 햇으니 이름을 그냥 모델명으로 해줘"):
 *  the one a line came from, or the one that would write the next. Anybody the owner named keeps their name. */
export const shownName = (a: Agent, lang: "ko" | "en", model?: string | null) => (model && isOwn(a) ? modelLabel(model) : agentName(a, lang));
/** The model that speaks for `a` now. Qwen's is only known from what it said before: which open model runs on Jay's computer is up to that computer. */
export const modelNow = (a: Agent, level: string, turns: { agent: string; model?: string | null }[]): string | null => modelOf(a, level) ?? turns.findLast((t) => t.agent === a.key && t.model)?.model ?? null;
// 자리 색 — 회사마다 하나, 회사가 없는 참가자는 탁자 둘레 순서대로.
export const VENDOR_COLORS: Record<Vendor, string> = { claude: "#c2603d", openai: "#0f8a6c", qwen: "#6d4ae0" };
export const SEAT_COLORS = ["#2563eb", "#16a34a", "#dc2626", "#9333ea", "#d97706", "#0891b2"];
export const ALICE_COLOR = "#2f7fd6";
export const colorOf = (a: Pick<Agent, "by" | "key">, i: number) => (a.key === ALICE.key ? ALICE_COLOR : a.by ? VENDOR_COLORS[a.by] : SEAT_COLORS[i % SEAT_COLORS.length]);
