import { Fragment, type ReactNode } from "react";
import { addresses } from "@/lib/chat-links";
import { paragraphs } from "@/lib/paragraphs";

// 답변의 **굵게** 와 주소만 렌더한다 (2026-10-28, 주소는 2026-12-28). 말풍선은 평문(pre-wrap)이라 Claude 가 쓰는
// `**…**` 가 별표 그대로 보였다. 마크다운 전체가 아니라 이 둘만, innerHTML 없이
// React 노드로 — 방문자 입력이 섞여도 HTML 이 주입될 길이 없다. 스트리밍 중 아직
// 닫히지 않은 `**` 는 닫힐 때까지 그대로 보인다.
// 링크는 새 탭으로 연다. 하던 이야기가 그대로 남는다.
const linked = (text: string): ReactNode => addresses(text).map((x, i) =>
  x.href ? <a key={i} className="chat-link" href={x.href} {...(x.href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })}>{x.text}</a> : <Fragment key={i}>{x.text}</Fragment>);

/** An answer in any of the chats: **bold**, links on Jay's own addresses and this site's pages, and a long one in short paragraphs. */
export const chatText = (text: string): ReactNode => paragraphs(text).split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
  part.length > 4 && part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{linked(part.slice(2, -2))}</strong> : <Fragment key={i}>{linked(part)}</Fragment>);
