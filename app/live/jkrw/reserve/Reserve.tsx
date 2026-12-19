"use client";

import { useDemo } from "../../_demo/useDemo";
import type { JkrwState } from "@/lib/jkrw-state";
import { Missing, ReservePanel, useWords } from "../parts";

export default function Reserve() {
  const { t, ago } = useWords();
  const { state: s, error } = useDemo<JkrwState | { missing: string }>("/api/jkrw/state", 5000);
  if (error) return <p className="err">{t("상태를 읽지 못했습니다.", "The state couldn't be read.")} ({error})</p>;
  if (!s) return null;
  if ("missing" in s) return <Missing code={s.missing} />;
  const { seq, hash, anchor } = s.audit;
  const hex = { overflowWrap: "anywhere", fontSize: 12 } as const;
  return (
    <>
      <ReservePanel s={s} title={t("지금의 준비금", "The reserve now")}>
        <p className="sub" style={{ margin: "16px 0 0", fontSize: 13 }}>
          {t("은행은 잔고가 바뀔 때마다 서명하고, jKRW 페이지가 열려 있는 동안에는 10분마다 다시 서명합니다. 피드가 한 시간보다 오래되면 새 발행이 멈추고, 이미 있는 jKRW의 전송은 계속됩니다.", "The bank signs at every change, and every ten minutes while a jKRW page is open. If the feed is more than an hour old, new mints stop. Transfers of existing jKRW carry on.")}
        </p>
      </ReservePanel>
      <div className="panel">
        <h2>{t("감사 기록", "Audit log")}</h2>
        <dl className="jv-dl" style={{ fontSize: 13, margin: 0 }}>
          <dt>{t("마지막 기록", "Last record")}</dt><dd>{seq ? <>#{seq} <code style={hex}>{hash}</code></> : t("아직 없음", "none yet")}</dd>
          <dt>{t("체인의 기준 해시", "Reference on the chain")}</dt><dd>{anchor.seq ? <>#{anchor.seq} <code style={hex}>{anchor.hash}</code><br />{ago(s.now - anchor.at)}</> : t("아직 없음", "none yet")}</dd>
          <dt>{t("jKRW 컨트랙트", "jKRW contract")}</dt><dd><code style={hex}>{s.jkrw}</code></dd>
        </dl>
      </div>
    </>
  );
}
