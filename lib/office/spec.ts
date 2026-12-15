// Agent Office 의 명세 (jay, 2026-12-15 — 손으로 그린 화면 한 장: "I'd like to reset all the features of Agent Office. So you
// can reset all data. Can you implement as I described in the screenshot"). 2026-12-01·02 의 Faye(고정 주제 여덟, 10분 창, 10초에
// 한 줄)는 이 날 통째로 지웠다.
//
// 그림에 적힌 것:
//   - 위: Topic 입력칸 + Start · Stop. 오른쪽에 지금까지의 Topics 목록(1. 2. 3. …).
//   - participants (agents): "use default setting" 체크박스. 켜면 기본 참가자(coordinator · optimist · pessimist …), 끄면
//     "이름 : 설명" 을 직접 적는다 — "it depends on the previous checkbox".
//   - 가운데: 둥근 탁자에 에이전트들. 각자 말풍선에 previous 와 current 두 줄, 지금 차례의 current 는 빨간 빗금.
//   - 아래: |◀ 처음 · ◀ 이전 · ▶ 다음 · ▶| 끝, 그리고 "conversation current position" 진행 막대.
//   - #requirement 1. 백그라운드에서 에이전트마다 10분에 한 번 의견을 낸다.
//                  2. 나는 보면서 다음 버튼으로 다시 돌려 본다.
//                  3. 지금 말이 맨 끝이면, 다음 버튼이 에이전트에게 의견을 내게 한다.
//
// 그림에 없어서 정한 것 (2026-12-15):
//   - **차례는 seq 로 정한다.** 의견 seq 번째의 화자는 agents[seq % 참가자 수]. 10분 라운드는 다음 차례부터 한 바퀴(참가자 수만큼)를
//     한 번에 쓰고, 맨 끝의 "다음"은 다음 차례 한 명만 쓴다. 그래서 둘이 섞여도 차례가 꼬이지 않는다.
//   - **running 인 주제는 하나.** Start 가 다른 주제를 멈춘다 — 둘을 함께 돌리면 돈이 두 배로 들고 화면은 하나만 본다.
//   - **쓰기는 오너만** (Start · Stop · 맨 끝의 "다음"). 페이지는 공개라 방문자도 다시 돌려 볼 수 있지만, 자유 입력 주제로 돈을
//     쓰게 둘 수는 없다. 10분 라운드는 오너 버튼이 아니라 시계가 돌린다(아래 "백그라운드").
//   - **백그라운드**: 운영은 Cloud Scheduler 가 10분마다 POST {action:"tick"} (deploy.sh, X-Health-Secret). 로컬에는 스케줄러가
//     없어서 페이지가 열려 있는 동안 폴링(GET)이 대신 깨운다. 둘 다 같은 조건(running + 마지막 라운드에서 10분)과 같은 DB
//     잠금을 지나므로 라운드가 겹치지 않는다.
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

/** 기본 참가자 그대로인가 — 왼쪽 칸의 "use default setting" 체크를 주제에 맞춰 보이려고. */
export const isDefaultSet = (agents: Agent[]) =>
  agents.length === DEFAULT_AGENTS.length && agents.every((a, i) => a.key === DEFAULT_AGENTS[i].key);

/** "claude-haiku-5-5" → "Claude Haiku 5.5". 모르는 꼴이면 그대로. */
export function modelLabel(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(id);
  return m ? `Claude ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : id;
}

/** 기본 참가자를 "이름: 설명" 줄로 — 체크박스를 끄면 입력칸이 이것으로 시작한다. */
export const DEFAULT_AGENT_LINES = DEFAULT_AGENTS.map((a) => `${a.name}: ${a.desc}`).join("\n");

export const MIN_AGENTS = 2;
export const MAX_AGENTS = 6;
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
    // 기본 참가자 이름이면 한국어 이름도 이어받는다 — 설명만 고쳐 쓴 경우 화면이 여전히 "조율자" 로 보이게.
    const known = DEFAULT_AGENTS.find((a) => a.name.toLowerCase() === name.toLowerCase());
    agents.push({ key: `a${i + 1}`, name, nameKo: known?.nameKo ?? name, desc: desc.slice(0, DESC_MAX) });
  }
  return { agents };
}

export const ROUND_S = 10 * 60; // 10분마다 한 바퀴 (그림의 requirement 1: "each agent produce each opinion every 10 minutes")
export const LOCK_S = 90; // 한 번 부르는 동안 같은 주제로 다른 요청이 끼지 못하게 — API 시간 제한(60초)보다 길게
export const HISTORY_TURNS = 12; // 프롬프트에 넣는 최근 의견 수. Claude 는 호출 사이에 아무것도 기억하지 않는다
export const TURNS_MAX = 2000; // 한 주제에서 화면이 받는 의견의 상한 — 하루 종일 돌려도 576개

export const officeModel = () => process.env.FAYE_MODEL || "claude-haiku-5-5";
// 하루 상한. Haiku 5.5 는 입력 $0.1/M · 출력 $0.5/M 라 네 명 한 바퀴가 약 $0.001, 24시간(144바퀴)이어도 약 $0.15.
export const officeDayCap = () => Number(process.env.FAYE_CAP_DAY || 0.3);
export const OUT_PER_TURN = 450; // 영어 + 한국어 한 마디의 출력 여유 (한국어가 토큰을 더 먹는다)
export const EST_INPUT = 3000; // 예약용 입력 추정치 — 실제 사용량으로 정산한다

export const agentName = (a: Agent, lang: "ko" | "en") => (lang === "ko" ? a.nameKo : a.name);
export const speakerOf = (agents: Agent[], seq: number) => agents[seq % agents.length];

// 자리 색 — 탁자 둘레 순서대로.
export const SEAT_COLORS = ["#2563eb", "#16a34a", "#dc2626", "#9333ea", "#d97706", "#0891b2"];
