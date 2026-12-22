"use client";

import { useEffect, useRef } from "react";
import type { Txt } from "./std";
import type { JvExhibit } from "./jayverse-exhibits";

export type ExhibitView = "diagram" | "code";

// The diagram and code popup under a scenario (jay, 2026-12-22; on every tab since the same day). A native <dialog>, so the
// browser handles Esc and focus.
export function ExhibitDialog({ title, exhibit, view, onView, onClose, t, tx }: {
  title: string; exhibit: JvExhibit; view: ExhibitView; onView: (v: ExhibitView) => void; onClose: () => void;
  t: (ko: string, en: string) => string; tx: (x: Txt) => string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const { lanes, msgs } = exhibit.diagram;
  const firstStop = msgs.findIndex((x) => x.kind === "stop");
  return (
    <dialog ref={ref} className="jv-dialog" aria-label={title} onClose={onClose}
      onClick={(ev) => { if (ev.target === ref.current) ref.current?.close(); }}>
      <div className="jv-dialog-in">
        <div className="jv-dialog-h">
          <strong>{title}</strong>
          <button type="button" className="jv-dialog-x" aria-label={t("닫기", "Close")} onClick={() => ref.current?.close()}>×</button>
        </div>
        <div className="jv-ex-btns" role="group" aria-label={t("보기 고르기", "Choose a view")}>
          <button type="button" className={`jv-ex-btn${view === "diagram" ? " on" : ""}`} aria-pressed={view === "diagram"} onClick={() => onView("diagram")}>{t("그림", "Diagram")}</button>
          <button type="button" className={`jv-ex-btn${view === "code" ? " on" : ""}`} aria-pressed={view === "code"} onClick={() => onView("code")}>{t("코드", "Code")}</button>
        </div>
        {view === "diagram" ? (
          <div className="jv-seq-scroll">
            <div className="jv-seq" style={{ minWidth: lanes.length * 150 }}>
              <div className="jv-seq-row jv-seq-heads" style={{ gridTemplateColumns: `repeat(${lanes.length}, 1fr)` }}>
                {lanes.map((l, i) => <div key={i} className="jv-seq-head">{tx(l)}</div>)}
              </div>
              <div className="jv-seq-body">
                {lanes.map((_, i) => <i key={i} className="jv-seq-line" style={{ left: `${((i + 0.5) / lanes.length) * 100}%` }} aria-hidden />)}
                {msgs.map((x, i) => {
                  const lo = Math.min(x.from, x.to), hi = Math.max(x.from, x.to), span = hi - lo + 1;
                  const self = lo === hi;
                  return (
                    <div key={i}>
                      {i === firstStop && <div className="jv-seq-cut"><span>{t("점검이 있었다면", "With the check in place")}</span></div>}
                      <div className="jv-seq-row" style={{ gridTemplateColumns: `repeat(${lanes.length}, 1fr)` }}>
                        <div className={`jv-seq-msg ${x.kind}${self ? " self" : x.to > x.from ? " right" : " left"}`}
                          style={{ gridColumn: `${lo + 1} / ${hi + 2}`, marginInline: self ? 6 : `${50 / span}%` }}>
                          <span>{x.kind === "bad" ? "✕ " : x.kind === "stop" ? "✓ " : ""}{tx(x.text)}
                            <span className="jv-sr">{self ? "" : ` (${tx(lanes[x.from])} → ${tx(lanes[x.to])})`}</span></span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            <p>{tx(exhibit.code.note)}</p>
            <div className="jv-code-k bad">✕ {t("문제가 되는 쪽", "The weak way")}</div>
            <pre className="jv-code bad" tabIndex={0}>{exhibit.code.bad}</pre>
            <div className="jv-code-k stop">✓ {t("고친 쪽", "The safer way")}</div>
            <pre className="jv-code stop" tabIndex={0}>{exhibit.code.good}</pre>
            <p className="sub" style={{ fontSize: 12 }}>{t("생각을 보이려고 줄인 코드예요. 어느 회사의 실제 코드도 아니에요. 우리 데모의 시나리오라면 데모의 코드를 줄인 것이에요.", "Shortened to show the idea. It is never a company's own code. For one of our demos, it is cut down from the demo's code.")}</p>
          </>
        )}
      </div>
    </dialog>
  );
}
