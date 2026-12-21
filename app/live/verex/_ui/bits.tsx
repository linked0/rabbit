"use client";

// Verex 화면이 함께 쓰는 작은 조각들 (2026-12-20).
import * as React from "react";
import { useRouter } from "next/navigation";
import { getJob } from "@verex/wallet/api";
import { useVerex } from "./Provider";
import s from "./verex.module.css";

/// 원을 네 조각으로 나눈 Verex 의 표식. 색은 거래판의 예/아니오 색을 따른다.
export function VerexMark() {
  return (
    <svg viewBox="0 0 40 40" className={s.mark} aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="none" stroke="var(--s1)" strokeWidth="3.5" />
      <path d="M20 5 A15 15 0 0 1 35 20 L20 20 Z M20 35 A15 15 0 0 1 5 20 L20 20 Z" fill="var(--yes)" />
      <path d="M5 20 A15 15 0 0 1 20 5 L20 20 Z M35 20 A15 15 0 0 1 20 35 L20 20 Z" fill="var(--no)" />
    </svg>
  );
}

export const Sk = ({ block }: { block?: boolean }) => <span className={block ? `${s.sk} ${s.skBlock}` : s.sk} aria-hidden />;

/// Verex API 가 답하지 않을 때의 화면 한 장.
export function Down() {
  const { p } = useVerex();
  const router = useRouter();
  const [busy, start] = React.useTransition();
  return (
    <div className={`panel ${s.down}`} role="status" data-verex-down>
      <p>
        <strong>{p("Verex가 지금 답하지 않습니다.", "Verex is not answering right now.")}</strong>
        <br />
        <span className={s.muted}>{p("잠시 뒤에 다시 열어 주세요. 맡긴 주문과 잔고는 그대로입니다.", "Try again in a moment. Your orders and balances are unchanged.")}</span>
      </p>
      <button type="button" className="ghost" disabled={busy} onClick={() => start(() => router.refresh())}>
        {p("다시 시도", "Try again")}
      </button>
    </div>
  );
}

export function CopyText({ text, short }: { text: string; short?: string }) {
  const { p } = useVerex();
  const [done, setDone] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // 클립보드가 막힌 브라우저. 글자는 그대로 고를 수 있다.
    }
  };
  return (
    <button type="button" className={`${s.link} ${s.mono}`} onClick={() => void copy()} title={p("복사", "Copy")}>
      {done ? p("복사했습니다", "Copied") : (short ?? text)}
    </button>
  );
}

/// 트랜잭션 번호. 탐색기는 다른 주소에 있으므로 링크를 걸지 않고 복사만 한다.
export const Tx = ({ hash }: { hash: string }) => <CopyText text={hash} short={`${hash.slice(0, 10)}…${hash.slice(-6)}`} />;

/// 체결은 즉시 보이고 체인의 정산은 뒤따라온다. 그 정산을 2초마다 묻는 한 줄.
export function Settlement({ jobId, onSettled }: { jobId: string; onSettled?: (status: "CONFIRMED" | "FAILED") => void }) {
  const { t } = useVerex();
  const [status, setStatus] = React.useState<"PENDING" | "CONFIRMED" | "FAILED">("PENDING");
  const [tx, setTx] = React.useState<string | null>(null);
  const onSettledRef = React.useRef(onSettled);
  onSettledRef.current = onSettled;

  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const poll = async () => {
      const job = await getJob(jobId);
      if (!alive) return;
      const hashes = (job?.result as { txHashes?: string[]; txHash?: string } | undefined) ?? {};
      const hash = hashes.txHashes?.[0] ?? hashes.txHash;
      if (hash) setTx(hash);
      if (job?.status === "CONFIRMED" || job?.status === "FAILED") {
        setStatus(job.status);
        onSettledRef.current?.(job.status);
        return;
      }
      timer = setTimeout(() => void poll(), 2_000);
    };
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [jobId]);

  return (
    <span className={status === "FAILED" ? s.noText : s.muted} data-settlement={status}>
      {status === "FAILED" ? `✕ ${t("market.settleFailed")}` : status === "CONFIRMED" ? `✓ ${t("market.settled")}` : `◌ ${t("market.settling")}`}
      {tx && <> · <Tx hash={tx} /></>}
    </span>
  );
}

/// 단추를 누르면 아래에 펼쳐지는 판. 바깥을 누르거나 Esc 로 닫힌다.
export function Pop({ label, title, children, open, onOpen }: {
  label: React.ReactNode; title: string; children: React.ReactNode; open: boolean; onOpen: (open: boolean) => void;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) onOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpen(false);
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onOpen]);
  return (
    <div className={s.popWrap} ref={root}>
      <button type="button" className={`ghost ${s.small}`} aria-expanded={open} aria-label={title} onClick={() => onOpen(!open)}>{label}</button>
      {open && <div className={s.pop} role="dialog" aria-label={title}>{children}</div>}
    </div>
  );
}

/// 시각. 서버와 첫 그림은 UTC 로 같게 그리고, 브라우저에서는 방문자의 시간대로 바꾼다.
export function When({ at }: { at: string }) {
  const { intl } = useVerex();
  const [local, setLocal] = React.useState(false);
  React.useEffect(() => setLocal(true), []);
  return (
    <time dateTime={at}>
      {new Date(at).toLocaleString(intl, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: local ? undefined : "UTC" })}
    </time>
  );
}

/// 설명이 붙은 알림 상자. 읽어 주는 프로그램에도 알린다.
export const Note = ({ tone, children }: { tone?: "ok" | "err" | "warn"; children: React.ReactNode }) => (
  <div role="status" className={[s.note, tone === "ok" ? s.okNote : tone === "err" ? s.errNote : tone === "warn" ? s.warnNote : ""].join(" ")}>{children}</div>
);
