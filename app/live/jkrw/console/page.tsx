import Link from "next/link";
import { auth, isOwnerEmail } from "@/auth";
import { isLocal } from "@/lib/demo-local";
import { bi } from "@/lib/demo-scenarios";
import { pick } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import Frame from "../Frame";
import Desk from "./Desk";

// N8. 운영 콘솔 — 소유자만 (2026-12-19). 자료와 행동을 막는 것은 /api/jkrw/console 이고, 여기서는 로그인 길을 보여 준다.
export const dynamic = "force-dynamic";

export default async function ConsolePage() {
  const lang = getLang();
  const owner = isLocal() && isOwnerEmail((await auth())?.user?.email);
  return (
    <Frame title={bi("jKRW operations console", "jKRW 운영 콘솔")} sub={bi("The issuer's operator approves mints, answers the review queue, freezes addresses and checks the audit log.", "발행사의 운영자가 발행을 승인하고, 검토 대기를 처리하고, 주소를 동결하고, 감사 기록을 검증합니다.")}>
      {owner ? <Desk /> : (
        <div className="panel">
          <p style={{ margin: 0, fontSize: 14 }}>
            {pick(lang, "사이트 소유자만 쓸 수 있습니다.", "Only the site's owner can use this.")}{" "}
            <Link href="/login?callbackUrl=/live/jkrw/console" style={{ textDecoration: "underline" }}>{pick(lang, "로그인", "Sign in")}</Link>
          </p>
        </div>
      )}
    </Frame>
  );
}
