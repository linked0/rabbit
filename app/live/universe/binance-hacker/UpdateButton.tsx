"use client";

import { useEffect, useState, useTransition } from "react";
import s from "./tracker.module.css";

export type Updated = "new" | "same" | "failed";

/** 5분을 기다리지 않고 지금 값을 읽는다 (jay, 2026-12-15: "업데이트 버튼 추가"). 새 화면은 action 의 응답에 함께 실려 온다. */
export default function UpdateButton({ ko, action }: { ko: boolean; action: () => Promise<Updated> }) {
  const [busy, start] = useTransition();
  const [done, setDone] = useState<Updated | null>(null);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(null), 6_000);
    return () => clearTimeout(id);
  }, [done]);

  const note: Record<Updated, string> = {
    new: ko ? "지금 값으로 바꿨습니다" : "Updated",
    same: ko ? "1분 안에 읽은 최신 값입니다" : "Already up to date (read within the last minute)",
    failed: ko ? "읽지 못했습니다. 잠시 뒤 다시 눌러 주세요" : "Couldn't read it. Try again in a moment",
  };
  return (
    <span className={s.update}>
      <button type="button" className={`ghost ${s.updateBtn}`} disabled={busy}
        onClick={() => {
          setDone(null);
          start(async () => setDone(await action().catch((): Updated => "failed")));
        }}>
        {busy ? (ko ? "읽는 중…" : "Reading…") : (ko ? "업데이트" : "Update")}
      </button>
      <span role="status">{done && !busy ? note[done] : ""}</span>
    </span>
  );
}
