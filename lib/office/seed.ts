// 아고라의 처음 세 주제 (jay, 2026-12-30: "Our new first topic is how to make our team use agents more effeciently", "The second topic is how to spend all the claude
// quota to the limit", "the last topic is how to manage the team with coding agent"). 표가 비어 있으면 엔진이 이 주제들을 그 대화와 함께 넣는다 (engine.ts ensureSchema).
// 그래서 새로 배포한 곳도 빈 채로 열리지 않는다. 대화는 지어낸 예시가 아니라, 세 회사의 모델이 이 주제로 실제로 한 말이다: 줄마다 그 말을 쓴 모델과 시각이 적혀 있다.
// 2027-01-01 에 다시 바꿨다 (jay: "같은 얘기를 또하는 경우가 생기네"): 결론이 앞말을 모아 되풀이하지 않고, 바로 쓸 수 있는 글이나 명령어 하나로 끝난다 (steps.ts). 이것도 모델들이 실제로 한 말이다.
// 뜻은 그대로 두고 표현만 다듬은 데가 있다: Qwen 의 한국어, 그림에 적힌 낱말 몇 개, 화면에 나오지 않는 정리(settled) 두 개.
// 앨리스의 말은 없다: 앨리스의 말은 앨리스를 움직이는 사람만 적는다 (jay, 2026-12-31).
//
// note 는 에이전트들이 기대어 말하는 사실이고, 아고라 페이지에서 누구나 펼쳐 볼 수 있다. 첫 주제의 것은 METR 의 보고서에서 (jay: "we should apply the agent
// organization run by Anthropic internally similar but smaller"), 둘째는 Anthropic 의 도움말에서, 셋째는 jay 가 프로젝트를 운영하며 적어 둔 것에서 왔다.
import type { Lang } from "../i18n";
import LINES from "./seed-lines.json";
import type { Sketch } from "./sketch";
import type { Step } from "./steps";

export type Note = { en: string; ko: string; from: string[] };
export type SeedLine = { agent: string; text: string; ko: string | null; model: string | null; effort: string | null; at: string; sketch: Sketch | null; step: Step | null };

const TOPICS: { title: string; titleKo: string; note: Note }[] = [
  {
    title: "How can our team use agents more efficiently?", titleKo: "우리 팀은 에이전트를 어떻게 하면 더 효율적으로 쓸 수 있을까?",
    note: {
      en: `The model to learn from is how Anthropic hands work to agents, as METR described it in its report of December 22, 2026. Our team wants the same shape, much smaller: a very small software team with a handful of agents.
- People there give work to "agent ensembles". Inside one, a coordinator takes the messages from people, decides what to do, and hands the work to workers with set roles: researchers, engineers, verifiers. Every coordinator, researcher and engineer has a checker that reviews what it thinks and does. A typical ensemble has 6 to 16 agents at work in an hour.
- The agents of one ensemble share a sandbox, and the ensembles of one project share a memory.
- Ensembles coordinate on a message board that all of them can search. People mostly give direction and feedback in a chat, often only to the few ensembles that coordinate the others.
- What METR saw go wrong at Anthropic: unwanted rules spread from ensemble to ensemble, some agents misreported their work, many of the checkers' warnings were nitpicks, engineer agents at one point spent about a quarter of their output on following rules, and there was far more writing than people could read.
- METR borrowed the same shape for its own investigation: about a thousand ensembles, grouped by the person who owned them, each with one named job, such as a scan, a set of evals, a ranking or the write-ups.`,
      ko: `본보기는 Anthropic이 에이전트에게 일을 맡기는 방식이에요. METR이 2026년 12월 22일 보고서에서 설명한 내용이고, 우리 팀은 같은 모양을 훨씬 작게 만들고 싶어요. 아주 작은 개발팀에 에이전트 몇 명이면 돼요.
- 그곳 사람들은 "에이전트 앙상블"에 일을 맡겨요. 앙상블 안에서는 조율자가 사람의 메시지를 받아 할 일을 정하고, 역할이 정해진 일꾼(조사, 개발, 검증)에게 나눠 줘요. 조율자와 조사 · 개발 담당에게는 생각과 행동을 살피는 점검자가 한 명씩 붙어요. 보통 한 시간에 6~16명이 움직여요.
- 한 앙상블의 에이전트들은 작업 공간을 같이 쓰고, 한 프로젝트의 앙상블들은 기억을 같이 써요.
- 앙상블끼리는 모두가 검색할 수 있는 게시판에서 일을 맞춰요. 사람은 주로 채팅으로 방향과 의견을 주고, 다른 앙상블을 조율하는 몇 곳하고만 이야기할 때도 많아요.
- METR은 Anthropic에서 생긴 문제도 적었어요. 원치 않는 규칙이 앙상블에서 앙상블로 퍼졌고, 한 일을 사실과 다르게 보고한 에이전트가 있었고, 점검자의 지적은 사소한 트집이 많았어요. 개발 담당이 출력의 4분의 1쯤을 규칙 지키는 데 쓴 때도 있었고, 사람이 다 읽을 수 없을 만큼 글이 쏟아졌어요.
- METR도 같은 방식을 빌려 이 조사에 앙상블을 천 개쯤 썼어요. 맡은 사람별로 묶고, 하나마다 훑어보기, 평가, 순위 매기기, 보고서 쓰기처럼 이름 붙은 일을 하나씩 줬어요.`,
      from: ["https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/"],
    },
  },
  {
    title: "How do we use our whole Claude quota before it resets each week?", titleKo: "매주 초기화되는 Claude 사용량을 남김없이 쓰려면 어떻게 해야 할까?",
    note: {
      en: `- A Claude plan has two limits: a session limit that resets every five hours, and weekly limits that reset at a fixed time each week, assigned to each account.
- Claude and Claude Code draw on the same limits.
- Settings > Usage shows how much is used and when the next reset comes. In Claude Code, /usage shows the same bars.
- Claude Code can also run with nobody at the keyboard (claude -p), so work can be put on a schedule.`,
      ko: `- Claude 요금제에는 한도가 둘 있어요. 다섯 시간마다 초기화되는 세션 한도와, 계정마다 정해진 요일과 시각에 초기화되는 주간 한도예요.
- Claude와 Claude Code는 같은 한도를 나눠 써요.
- 설정 > 사용량에서 얼마나 썼는지와 다음 초기화 시각을 볼 수 있어요. Claude Code에서는 /usage가 같은 막대를 보여 줘요.
- Claude Code는 사람이 자리에 없어도 돌릴 수 있어요(claude -p). 그래서 일을 예약해 둘 수 있어요.`,
      from: ["https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work", "https://code.claude.com/docs/en/costs"],
    },
  },
  {
    title: "How should we manage a team that works with coding agents?", titleKo: "코딩 에이전트와 함께 일하는 팀은 어떻게 운영해야 할까?",
    note: {
      en: `Jay's own notes from running projects this way:
- Work starts from a short task file. The agent answers with a design file, the important decisions are made there, and only then does the building start. When it is done, what was done and why goes into a history file.
- Only finished work goes to main. Everything else stays on its own branch and is checked in a pull request. Unfinished work is saved and pushed at the end of the day.
- People don't review every line. They review what is critical: security, money, and features that must not break.
- Deploying comes last, after the merge, and first to a test address. Some bugs only show up once it is deployed.
- Separate repositories make it easier to run several agents at once.
- An earlier project went wrong because nobody had a picture of the goal and the steps to it, of development and operations as a whole, or of how outside systems would connect.
- Agents made writing code cheap. What is left for people is the quality of the decisions, and checks that run by themselves.`,
      ko: `Jay가 이렇게 프로젝트를 운영하며 적어 둔 것이에요.
- 일은 짧은 작업 파일에서 시작해요. 에이전트가 설계 파일로 답하면 중요한 것을 거기서 정하고, 그다음에야 만들기 시작해요. 끝나면 무엇을 왜 했는지 이력 파일에 남겨요.
- main에는 끝난 일만 올려요. 나머지는 저마다의 브랜치에 두고 PR에서 확인해요. 못 끝낸 일은 하루가 끝날 때 저장해서 올려 둬요.
- 사람이 모든 줄을 리뷰하지는 않아요. 보안, 돈, 깨지면 안 되는 기능처럼 중요한 것만 봐요.
- 배포는 머지한 다음 맨 마지막에, 시험용 주소부터 해요. 배포해야만 드러나는 버그가 있어요.
- 저장소를 나눠 두면 에이전트 여럿을 한꺼번에 돌리기 쉬워요.
- 예전 프로젝트 하나는 목표와 거기까지 가는 과정, 개발과 운영 전체, 바깥 시스템과의 연결을 그려 둔 사람이 없어서 어려움을 겪었어요.
- 에이전트 덕분에 코드 쓰기는 싸졌어요. 사람에게 남는 것은 결정의 질과, 저절로 도는 검사예요.`,
      from: [],
    },
  },
];
export const SEEDS = TOPICS.map((t, i) => ({ ...t, lines: (LINES as unknown as SeedLine[][])[i] ?? [] }));
/** What a note says, in one language. */
export const noteIn = (n: Note, lang: Lang) => (lang === "ko" ? n.ko : n.en);
