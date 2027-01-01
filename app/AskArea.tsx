"use client";

import { useEffect, useRef, type CSSProperties, type Ref } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { ASK_MAX } from "@/lib/chat-limits";

// 질문을 적는 칸 (jay, 2027-01-01: "기본적으로 많은양의 텍스트는 입력받을수 있도록 해주고"). 한 줄로 시작해 글만큼 커지고, 어느 높이부터는 그 안에서 구른다. 한 줄짜리 input 은 붙여 넣은 글의 줄바꿈을 지웠다.
// Enter 는 보내기, Shift+Enter 는 줄바꿈이다. 한글을 조합하는 중의 Enter 는 글자를 마치는 것이라 보내지 않는다. 너무 긴 글은 말없이 자르지 않고, 보낼 때 몇 자인지 알려 준다.
const SEND = { enterKeyHint: "send" }; // 이 판의 React 형은 textarea 에 이 이름이 있는 것을 모른다
export function AskArea({ value, onText, lang, tall = 132, area, ...rest }: {
  value: string; onText: (text: string) => void; lang: Lang; tall?: number; area?: Ref<HTMLTextAreaElement>;
  placeholder: string; "aria-label"?: string; readOnly?: boolean; disabled?: boolean; className?: string; style?: CSSProperties; onFocus?: () => void; onBlur?: () => void;
}) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const e = own.current; if (!e) return;
    e.style.height = "auto"; const line = e.offsetHeight - e.clientHeight; e.style.height = `${Math.min(tall, e.scrollHeight + line)}px`; e.style.overflowY = e.scrollHeight + line > tall ? "auto" : "hidden";
    const n = value.trim().length;
    e.setCustomValidity(n > ASK_MAX ? pick(lang, `한 번에 ${ASK_MAX.toLocaleString()}자까지 보낼 수 있어요. 지금은 ${n.toLocaleString()}자예요.`, `You can send up to ${ASK_MAX.toLocaleString()} characters at a time. This is ${n.toLocaleString()}.`) : "");
  }, [value, tall, lang]);
  return <textarea {...rest} rows={1} value={value} {...SEND} style={{ resize: "none", ...rest.style }}
    ref={(e) => { own.current = e; if (typeof area === "function") area(e); else if (area) (area as { current: HTMLTextAreaElement | null }).current = e; }}
    onChange={(e) => onText(e.target.value)}
    onKeyDown={(e) => { if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return; e.preventDefault(); e.currentTarget.form?.requestSubmit(); }} />;
}

/** A question as it is shown above its answer: a long one is cut, and says how long it was. */
export const shown = (q: string, lang: Lang, max = 280) => (q.length > max ? `${q.slice(0, max).trimEnd()}… ${pick(lang, `(모두 ${q.length.toLocaleString()}자)`, `(${q.length.toLocaleString()} characters)`)}` : q);
