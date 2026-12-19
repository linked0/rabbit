import { bi } from "@/lib/demo-scenarios";
import Frame from "../Frame";
import Reserve from "./Reserve";

// N9. 준비금 공시 — 로그인 없이 누구나 (2026-12-19).
export const dynamic = "force-dynamic";

export default function ReservePage() {
  return (
    <Frame title={bi("jKRW reserve disclosure", "jKRW 준비금 공시")} sub={bi("What the bank says it holds, what the chain says is issued, and the audit log's reference hash.", "은행이 가지고 있다고 서명한 금액, 체인에 발행된 양, 감사 기록의 기준 해시입니다.")}>
      <Reserve />
    </Frame>
  );
}
