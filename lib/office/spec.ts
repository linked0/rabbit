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
//   - **차례는 에이전트 의견 수로 정한다.** 에이전트 의견 k 번째의 화자는 agents[k % 참가자 수] (Jay 의 말은 세지 않는다).
//   - **Jay 도 탁자에 앉는다** — 비관론자 옆자리(그런 이름이 없으면 맨 끝). 입력칸은 말을 보태고 싶을 때만 연다.
//   - **running 인 주제는 하나.** Start 가 다른 주제를 멈춘다 — 화면은 한 대화만 본다.
//   - **쓰기는 오너만** (Start · Stop · ▶ 로 청하기 · Jay 의 말). 페이지는 공개라 방문자도 다시 돌려 볼 수 있지만, 자유 입력
//     주제로 돈을 쓰게 둘 수는 없다.
//   - 키·모델·하루 상한은 Faye 의 환경 변수를 그대로 쓴다(FAYE_ANTHROPIC_API_KEY · FAYE_MODEL · FAYE_CAP_DAY) — deploy.sh 의
//     rabbit-faye-key 시크릿이 그대로 이어지게. 장부 줄만 새 이름 office:day:<KST>.
//
// 이 파일만 고치면 기본 참가자·간격·예산이 바뀐다.

/** desc 는 영어(프롬프트에 들어간다). descKo 는 기본 참가자의 화면용 한국어 — 직접 적은 참가자에는 없다. */
export type Agent = { key: string; name: string; nameKo: string; desc: string; descKo?: string };

export const DEFAULT_AGENTS: Agent[] = [
  {
    key: "coordinator",
    name: "Coordinator",
    nameKo: "조율자",
    desc: "Frames the question, keeps the discussion on track, sums up where the others agree and disagree, and names the next question.",
    descKo: "질문을 세우고, 이야기가 옆으로 새지 않게 잡고, 어디서 같고 어디서 다른지 정리한 뒤 다음 질문을 던져요.",
  },
  {
    key: "optimist",
    name: "Optimist",
    nameKo: "낙관론자",
    desc: "Looks for the upside: what could go right, the opportunity, and the boldest plan that is still reasonable.",
    descKo: "잘될 쪽을 봐요. 무엇이 잘 풀릴 수 있는지, 어떤 기회가 있는지, 무리하지 않는 선에서 가장 과감한 계획은 무엇인지.",
  },
  {
    key: "pessimist",
    name: "Pessimist",
    nameKo: "비관론자",
    desc: "Looks for what could go wrong: risks, costs, hidden assumptions and failure cases. Disagrees on purpose, but always with a reason.",
    descKo: "잘못될 쪽을 봐요. 위험, 비용, 숨은 전제, 실패하는 경우. 일부러 반대하지만 늘 이유를 대요.",
  },
  {
    key: "realist",
    name: "Realist",
    nameKo: "현실론자",
    desc: "Weighs both sides against facts and constraints, and proposes the practical next step.",
    descKo: "양쪽 말을 사실과 제약에 비춰 보고, 실제로 할 수 있는 다음 걸음을 내놓아요.",
  },
];

// 기본 주제 (jay, 2026-12-15: "You can add one default topic like …"). 주제 표가 비어 있으면 엔진이 이것을 멈춘 채로 하나 넣는다 —
// 페이지가 빈 채로 열리지 않게. 멈춘 채인 이유: 배포만으로 돈이 나가지 않게. 오너가 고르고 Start 를 누르면 그때 돈다.
export const DEFAULT_TOPIC = "AI에 대한 과도한 투자는 향후 2년 동안 어떻게 전개될 것인가?";
export const DEFAULT_TOPIC_EN = "How will the heavy investment in AI play out over the next two years?";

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

/** 기본 참가자 그대로인가 — 왼쪽 칸의 "use default setting" 체크를 주제에 맞춰 보이려고. */
export const isDefaultSet = (agents: Agent[]) =>
  agents.length === DEFAULT_AGENTS.length && agents.every((a, i) => a.key === DEFAULT_AGENTS[i].key);

/** "claude-haiku-5-5" → "Claude Haiku 5.5". 모르는 꼴이면 그대로 — 로컬 모델 "jayi" 도 그대로 "jayi". */
export function modelLabel(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(id);
  return m ? `Claude ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : id;
}

/** 기본 참가자를 "이름: 설명" 줄로 — 체크박스를 끄면 입력칸이 이것으로 시작한다. */
export const DEFAULT_AGENT_LINES = DEFAULT_AGENTS.map((a) => `${a.name}: ${a.desc}`).join("\n");

// Jay (jay, 2026-12-15: "add a new participant as Jay(me) that I can add some information or something", "Jay beside Pessimist").
// 사람 참가자 — 모든 주제의 탁자에 늘 앉아 있고(agents 에 저장하지 않는다), 차례를 돌지 않는다. 자리는 비관론자 옆. 그가 적은 말은 대화에 끼어 들어가고, 에이전트들은 다음
// 차례부터 그것을 읽고 답한다. 에이전트의 차례는 Jay 의 말을 빼고 센다(speakerOf 에 넘기는 수가 에이전트 의견 수).
export const JAY_KEY = "jay";
export const JAY = {
  name: "Jay",
  nameKo: "Jay (나)",
  desc: "The host. Joins in whenever he wants with information or a question, and can nudge the discussion in a new direction.",
  descKo: "이 자리의 주인. 아무 때나 끼어들어 정보나 질문을 보태고, 논의의 방향도 조금 바꿀 수 있어요.",
};
export const SAY_MAX = 20000; // Jay 의 말 하나의 최대 글자 수 — 기사나 메모를 통째로 붙여 넣을 수 있게 (jay, 2026-12-15: "20000자까지")
// 한 번 부를 때 프롬프트에 온전히 싣는 Jay 의 글자 합계. 새 말부터 채우므로 방금 한 말은 늘 전부 들어간다. 넘치는 옛말은 앞 JAY_STUB 자만.
// 이 상한이 없으면 긴 글 열일곱 개(최근 12 + 옛말 5)가 ▶ 한 번마다 다시 실려 간다.
export const JAY_PROMPT_MAX = 40000;
export const JAY_STUB = 400;
export const JAY_KEEP = 5; // 최근 HISTORY_TURNS 밖으로 밀려나도 프롬프트에 남기는 Jay 의 말 수 — 그가 바꾼 방향을 잊지 않게

export const MIN_AGENTS = 2;
export const MAX_AGENTS = 5; // + Jay = 탁자의 여섯 자리
export const NAME_MAX = 24;
export const DESC_MAX = 200;
export const TITLE_MAX = 200;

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
    if (name.toLowerCase() === JAY.name.toLowerCase()) return { error: `line ${i + 1}: Jay already sits at every table` };
    // 기본 참가자 이름이면 한국어 이름도 이어받는다 — 설명만 고쳐 쓴 경우 화면이 여전히 "조율자" 로 보이게.
    const known = DEFAULT_AGENTS.find((a) => a.name.toLowerCase() === name.toLowerCase());
    agents.push({ key: `a${i + 1}`, name, nameKo: known?.nameKo ?? name, desc: desc.slice(0, DESC_MAX) });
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
export type OfficeModel = { id: string; usd: number };
export const OFFICE_MODELS: OfficeModel[] = [
  { id: "claude-haiku-5-5", usd: 0.0003 },
  { id: "claude-sonnet-5-5", usd: 0.005 },
  { id: "claude-opus-5-5", usd: 0.013 },
  { id: "claude-fable-5-2", usd: 0.027 },
];
export const isOfficeModel = (id: unknown): id is string => OFFICE_MODELS.some((m) => m.id === id);

// 로컬 모델 jayi (jay, 2026-12-18: "Add selection for the LLM model in Agent Office" — 12-18 의 "we can apply the LLM model selection in
// Agent Office also that only runs in the local server" 를 잇는다). Jay Chat 과 같은 오픈 모델(lib/ai-provider.ts openModel)을 부른다:
// 오너의 Mac 에서만, 키도 요금도 없이. 그래서 OFFICE_MODELS(Claude, 하루 상한과 effort 가 있는 목록)에는 넣지 않고 따로 둔다 —
// isOfficeModel 은 계속 "Claude 이고 effort 를 받는다" 는 뜻이다. 서버가 jayi 를 받는 것은 openModel() 이 있을 때뿐(lib/office/local-model.ts).
export const LOCAL_MODEL_ID = "jayi";
export const isLocalModel = (id: unknown): id is typeof LOCAL_MODEL_ID => id === LOCAL_MODEL_ID;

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
export const isEffort = (x: unknown): x is Effort => typeof x === "string" && Object.hasOwn(EFFORT_OUT, x);

/** 기본 모델 — 모델을 고르지 않은 주제가 쓴다. */
export const officeModel = () => process.env.FAYE_MODEL || "claude-haiku-5-5";
// 하루 상한. $0.3 이면 effort low 로 Haiku 5.5 는 천 번쯤, Opus 5.5 는 스무 번쯤, Fable 5.2 는 여덟 번쯤 ▶ 를 누를 수 있다.
export const officeDayCap = () => Number(process.env.FAYE_CAP_DAY || 0.3);
export const EST_INPUT = 3000; // 예약용 입력 추정치(Jay 의 긴 글은 빼고) — 실제 사용량으로 정산한다

export const TOKENS_PER_CHAR = 1.2; // Jay 의 글 한 글자의 토큰 추정(한국어 2만 자를 재 보니 1.1 안팎) — 예약에만 쓴다

export const agentName = (a: Agent, lang: "ko" | "en") => (lang === "ko" ? a.nameKo : a.name);
/** k = 지금까지의 **에이전트** 의견 수(Jay 의 말은 빼고). 다음 차례는 agents[k % 참가자 수]. */
export const speakerOf = (agents: Agent[], k: number) => agents[k % agents.length];

// 자리 색 — 탁자 둘레 순서대로.
export const SEAT_COLORS = ["#2563eb", "#16a34a", "#dc2626", "#9333ea", "#d97706", "#0891b2"];
