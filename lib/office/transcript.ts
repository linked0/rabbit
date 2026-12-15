// Agent Office 의 대화 하나를 텍스트 파일로 (jay, 2026-12-15: "Agent Office의 대화 이력을 텍스트로 다운로드하는 기능 추가해줘").
//
// 이름·모델·언어는 화면이 이미 고른 글자로 넘겨받는다 — 여기서는 모양만 잡는다. 값 import 가 없어 node --test 가 이 파일을 그대로 읽는다
// (scripts/office-transcript.test.mts).
import type { Lang } from "../i18n";

export type Transcript = {
  lang: Lang;
  no: number;
  title: string;
  running: boolean;
  startedAt: string | null; // ISO
  savedAt: string; // ISO
  people: Array<{ name: string; desc: string }>;
  /** by = 쓴 모델과 effort. Jay 의 말에는 없다. */
  lines: Array<{ who: string; at: string; by: string | null; text: string }>;
  /** 화면이 받지 못한 앞쪽 말의 수 (TURNS_MAX 를 넘은 대화) — 빠졌으면 파일에 적는다. */
  missing: number;
};

const RULE = "=".repeat(60);

/** ISO → "2026-12-15 14:48" (KST). 보는 사람의 시간대와 상관없이 같은 파일이 나오게 KST 로 고정한다. */
export function kst(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 3600_000).toISOString();
  return `${d.slice(0, 10)} ${d.slice(11, 16)}`;
}

export function transcriptText(x: Transcript): string {
  const t = (ko: string, en: string) => (x.lang === "ko" ? ko : en);
  const head = [
    t("Agent Office 대화 기록", "Agent Office conversation"),
    "",
    `${t("주제", "Topic")} #${x.no}: ${x.title}`,
    ...(x.startedAt ? [`${t("시작", "Started")}: ${kst(x.startedAt)} KST`] : []),
    `${t("저장", "Saved")}: ${kst(x.savedAt)} KST (${x.running ? t("진행 중인 대화", "still running") : t("멈춘 대화", "stopped")})`,
    "",
    t("참가자", "Participants"),
    ...x.people.map((p) => `- ${p.name}: ${p.desc}`),
    "",
    t("AI 가 만든 대화입니다. 사실과 다를 수 있습니다.", "AI-generated discussion. It may be wrong."),
    ...(x.missing > 0 ? [t(`앞쪽 ${x.missing}마디는 화면에 없어 이 파일에도 빠졌습니다.`, `The first ${x.missing} turns were not loaded, so they are missing here.`)] : []),
  ];
  const body = x.lines.map((l, i) =>
    `[${x.missing + i + 1}] ${[l.who, kst(l.at), l.by].filter(Boolean).join(" · ")}\n${l.text.replace(/\r\n?/g, "\n").trim()}`);
  return `${head.join("\n")}\n\n${RULE}\n\n${body.join("\n\n")}\n`;
}

/** "agent-office-2-과연-이더리엄은-…-2026-12-15.txt". 파일 이름에 못 쓰는 글자는 뺀다. */
export function transcriptName(no: number, title: string, savedAt: string): string {
  const slug = Array.from(title.replace(/[\\/:*?"<>|.\p{C}]+/gu, " ").trim().replace(/\s+/g, "-")).slice(0, 50).join("").replace(/-+$/, "");
  return ["agent-office", no, slug, kst(savedAt).slice(0, 10)].filter(Boolean).join("-") + ".txt";
}
