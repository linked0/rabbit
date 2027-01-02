"use client";

import { useCallback, useMemo, useState } from "react";
import { pick, type Lang } from "@/lib/i18n";
import type { ChatModelChoice } from "@/lib/ai-provider";
import { modelLabel } from "@/lib/office/spec";

// 누가 답할지 고르는 단추 (jay, 2027-01-01: "위에서 보기 메뉴 옆에 기본모델 설정을 해줄래? … 아고라는 현재대로 유지하고, 나머지 에이전트나, 제이, 철학자들에 대한
// 기본 설정"). Jay, 어깨의 토끼, 로봇, 카페의 네 사람이 고른 모델로 답한다. 아고라에서는 저마다 제 회사의 모델로 말하므로 이 단추를 따르지 않는다.
// 고를 것이 하나면 현재 모델 이름만 보인다. 고른 것은 이 브라우저에 남는다.
const KEY = "jtown.model.v1";
const readPick = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };

/** The visitor's choice wins in both renderers. On first visit or after a
 *  permission change, prefer Claude (Sonnet) regardless of menu order. */
export function pickFirst(models: ChatModelChoice[], id: string) {
  const first = models.find((x) => x.id === id) ?? models.find((x) => x.id === "claude");
  return first && first !== models[0] ? [first, ...models.filter((x) => x !== first)] : models;
}
/** "jayi (qwen4:35b-a3b-nvfp4)" → "Qwen4", "Claude Sonnet 5.5" → "Sonnet 5.5". */
export const shortOf = ({ label }: ChatModelChoice) => { const own = /\((.+)\)$/.exec(label)?.[1]; return own ? modelLabel(own).split(" ")[0] : label.replace(/^Claude /, ""); };

/** What this server offers, with the visitor's pick first, and how to pick another. */
export function useModels(offered: ChatModelChoice[]): [ChatModelChoice[], (id: string) => void] {
  const [id, setId] = useState(readPick);
  const models = useMemo(() => pickFirst(offered, id), [offered, id]);
  return [models, useCallback((x: string) => { setId(x); try { localStorage.setItem(KEY, x); } catch { /* 저장할 수 없는 브라우저에서는 이번 방문 동안만 */ } }, [])];
}

/** `offered` keeps its own order, so the two never change places. */
export function ModelPick({ offered, now, onPick, lang }: { offered: ChatModelChoice[]; now: string; onPick: (id: string) => void; lang: Lang }) {
  if (!offered.length) return null;
  const why = pick(lang, "Jay와 토끼, 로봇, 카페의 철학자들이 이 모델로 답해요. 아고라는 그대로예요.", "Jay, the rabbit, the robots and the café's philosophers answer with this model. The Agora keeps its own.");
  return <span className="jt-model" role="group" aria-label={pick(lang, "기본 모델", "Default model")} title={why}>
    <span aria-hidden>🧠 <i>{pick(lang, "기본 모델", "Model")}</i></span>
    {offered.length === 1 ? <strong title={offered[0].label}>{shortOf(offered[0])}</strong> : offered.map((m) => <button key={m.id} type="button" title={m.label} aria-label={m.label} aria-pressed={m.id === now} onClick={() => onPick(m.id)}>{shortOf(m)}</button>)}
  </span>;
}
