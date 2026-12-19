"use client";

// jKRW 의 세 화면(테스트 페이지 · 운영 콘솔 · 준비금 공시)이 함께 쓰는 조각 (2026-12-19).
import type { ReactNode } from "react";
import { useLang } from "../../LangContext";
import { pick } from "@/lib/i18n";
import type { Bi } from "@/lib/demo-scenarios";
import { MISSING, SAYS, WALLETS } from "@/lib/jkrw-scenarios";
import type { JkrwConsole, JkrwState } from "@/lib/jkrw-state";

export const won = (n: number | string) => `₩${Number(n).toLocaleString("en-US")}`;
export const short = (hex: string) => `${hex.slice(0, 8)}…${hex.slice(-4)}`;

export function useWords() {
  const { lang } = useLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const tx = (b: Bi) => pick(lang, b.ko, b.en);
  return {
    t, tx,
    /// 서버가 쓰는 짧은 이름 → 사람의 말. 모르는 것은 그대로 보인다.
    say: (code: string) => (SAYS[code] ? tx(SAYS[code]) : code),
    who: (address: string, redemption: string) => {
      const w = WALLETS.find((x) => x.address === address);
      return w ? tx(w.name) : address === redemption ? t("발행사", "Issuer") : short(address);
    },
    ago: (seconds: number) => {
      const s = Math.max(0, seconds);
      if (s < 60) return t(`${s}초 전`, `${s} s ago`);
      if (s < 3600) return t(`${Math.floor(s / 60)}분 전`, `${Math.floor(s / 60)} min ago`);
      return t(`${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분 전`, `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min ago`);
    },
    clock: (iso: string) => new Date(iso).toLocaleTimeString(lang === "ko" ? "ko-KR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
  };
}

/// 데모가 아직 설 수 없을 때: 왜 그런지와 실행할 명령.
export function Missing({ code }: { code: string }) {
  const { tx } = useWords();
  const { text, command } = MISSING[code];
  return (
    <div className="panel">
      <p style={{ margin: 0, fontSize: 14 }}>{tx(text)}</p>
      {command && <pre style={{ margin: "10px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 13 }}>{command}</pre>}
    </div>
  );
}

function Stat({ label, value, under, bad }: { label: string; value: string; under: string; bad?: boolean }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div className="sub" style={{ margin: 0, fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 600, overflowWrap: "anywhere" }}>{value}</div>
      <div className="sub" style={{ margin: 0, fontSize: 12, color: bad ? "var(--red)" : undefined }}>{under}</div>
    </div>
  );
}

export function ReservePanel({ s, title, children }: { s: JkrwState | JkrwConsole; title: string; children?: ReactNode }) {
  const { t, ago } = useWords();
  const { bank, feed, supply, now } = s;
  return (
    <div className="panel">
      <h2>{title}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 16 }}>
        <Stat label={t("은행의 신탁 계좌", "Trust account at the bank")} value={won(bank.trust)} bad={!bank.running}
          under={bank.running ? (bank.asOf ? t(`${ago(now - bank.asOf)} 서명`, `signed ${ago(now - bank.asOf)}`) : t("아직 서명 없음", "not signed yet")) : t("은행이 멈춤", "the bank is stopped")} />
        <Stat label={t("체인의 준비금 피드", "Reserve feed on the chain")} value={won(feed.reserve)} bad={feed.stale}
          under={feed.updatedAt ? `${ago(now - feed.updatedAt)} · ${feed.stale ? t("오래됨, 발행 멈춤", "stale, no minting") : t("한 시간 안", "within the hour")}` : t("아직 올린 값 없음", "nothing posted yet")} />
        <Stat label={t("발행된 jKRW", "jKRW in circulation")} value={supply.toLocaleString("en-US")} under={t("1 jKRW = 1원", "1 jKRW = 1 won")} />
        <Stat label={t("준비금 비율", "Reserve ratio")} value={supply ? `${((feed.reserve / supply) * 100).toFixed(2)}%` : "–"} under={t("피드 ÷ 발행량", "feed ÷ supply")} bad={supply > feed.reserve} />
      </div>
      {children}
    </div>
  );
}

type Row = JkrwState["records"][number];

/// 감사 기록. button 을 주면 줄마다 붙는다(운영 콘솔의 "고치기").
export function AuditTable({ records, redemption, button }: { records: Row[]; redemption: string; button?: (r: Row) => ReactNode }) {
  const { t, say, who, clock } = useWords();
  const detail = (p: Record<string, string | number>) => [
    p.from ? `${who(String(p.from), redemption)} → ${who(String(p.to), redemption)}` : null,
    p.wallet || p.account ? who(String(p.wallet ?? p.account), redemption) : null,
    p.amount ? won(p.amount) : p.balance ? won(p.balance) : null,
    p.ref ?? null,
    p.rule || p.reason ? say(String(p.rule ?? p.reason)) : null,
    p.tx ? short(String(p.tx)) : null,
  ].filter(Boolean).join(" · ");
  return (
    <table className="jv-table" style={{ tableLayout: "fixed" }}>
      <thead><tr><th style={{ width: 92 }}># · {t("시각", "Time")}</th><th>{t("누가 무엇을", "Who did what")}</th><th style={{ width: 104 }}>{t("해시", "Hash")}</th></tr></thead>
      <tbody>
        {records.map((r) => (
          <tr key={r.seq}>
            <td>#{r.seq}<span className="jv-sub">{clock(r.at)}</span></td>
            <td style={{ overflowWrap: "anywhere" }}>
              <strong>{say(r.actor)}</strong> {say(r.action)}
              <span className="jv-sub" style={{ color: r.edited ? "var(--red)" : undefined }}>{detail(r.payload as Record<string, string | number>)}{r.edited && ` · ${t("고쳐진 기록", "edited")}`}</span>
              {button?.(r)}
            </td>
            <td><code style={{ fontSize: 11 }}>{r.hash.slice(0, 10)}</code><span className="jv-sub" style={{ fontSize: 11 }}>← {r.prevHash.slice(0, 8)}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
