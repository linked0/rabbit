import Link from "next/link";
import { headers } from "next/headers";
import { googleEnabled } from "@/auth";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { safeCallbackUrl } from "@/lib/callback-url";
import GoogleSignInButton from "./GoogleSignInButton";

export const dynamic = "force-dynamic";

// 로그인 페이지 (plan §2). Google 하나뿐 — LOCAL_PASSWORD 비밀번호 폼은 삭제했다
// (2026-07-27, jay). 오너 판정이 allowlist 전용이라 비밀번호 로그인은 아무것도 열어주지
// 못하는 죽은 경로였다. Google 버튼은 OAuth 자격증명이 있으면 로컬에서도 뜬다.
// 실제 로그인 호출은 클라이언트(GoogleSignInButton)에서 한다 — 이유는 그 파일 주석 참고.

// 로컬에서 구글이 돌려보내는 주소가 localhost 로 고정돼 있을 때, 다른 주소(Gitboard 의 Tailscale 링크
// http://100.x:3100, 127.0.0.1 …)에서 연 로그인 페이지는 그 고정 주소를 돌려준다 (jay, 2026-12-15: "the login failed").
// PKCE 쿠키는 로그인을 시작한 주소에만 붙는데 콜백은 localhost 로 오니, 거기서 시작하면 반드시
// `InvalidCheck: pkceCodeVerifier` → "Server error" 가 된다(7월의 run.app ↔ www 와 같은 병). 그래서 버튼 대신
// 고정 주소로 가는 링크를 보여 준다. 고정 주소가 localhost 일 때만 — 운영(www)은 Firebase 가 Host 를 run.app 으로
// 바꿔 넣으므로(2026-07-25 기록) 여기서 비교하면 안 된다.
function pinnedLocalOrigin(): string | null {
  const pinned = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  if (!pinned) return null;
  let u: URL;
  try { u = new URL(pinned); } catch { return null; }
  if (u.hostname !== "localhost") return null;
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host && host !== u.host ? u.origin : null;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; callbackUrl?: string };
}) {
  const google = googleEnabled();
  const lang = getLang();
  // 로그인 후 돌아갈 곳 — 미들웨어가 붙여준 원래 경로, 없으면 /summary.
  const callbackUrl = safeCallbackUrl(searchParams.callbackUrl);
  const elsewhere = pinnedLocalOrigin();

  return (
    <main>
      {/* 나가는 문 — 로그인하지 않고 빠져나올 수 있어야 한다 (2026-07-27, jay).
          callbackUrl 로 되돌리지 않고 홈으로 보낸다: 미들웨어가 보호 라우트에서 튕겨낸
          경우라면 callbackUrl 이 다시 /login 으로 리다이렉트돼 제자리걸음이 되기 때문. */}
      <p style={{ marginBottom: 8 }}>
        <Link href="/home" className="ghost">
          ← {pick(lang, "홈으로", "Back to home")}
        </Link>
      </p>
      <h1>🐇 rabbit</h1>
      <p className="sub">
        {pick(lang, "사이트 소유자 전용 입구입니다. 인증하면 보던 페이지로 돌아갑니다.", "Owner-only entrance. Once you're in, you go back to the page you came from.")}
      </p>
      <section className="panel" style={{ maxWidth: 440 }}>
        {/* "로그인"이 아니라 "관리자" — 가입 개념이 없는 1인 사이트라 (2026-07-27, jay). */}
        <h2>{pick(lang, "관리자", "Admin")}</h2>
        {google && elsewhere ? (
          <div>
            <p className="muted" style={{ marginBottom: 16 }}>
              {pick(
                lang,
                `이 로컬 서버에서는 Google 이 로그인 뒤 ${elsewhere} 로만 돌려보냅니다. 지금 주소에서 시작하면 로그인이 실패하니, 그 주소에서 계속하세요(이 Mac 에서).`,
                `On this local server Google returns you only to ${elsewhere} after login. Starting here would fail, so continue at that address (on this Mac).`,
              )}
            </p>
            <a className="ghost" href={`${elsewhere}/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}>
              {pick(lang, `${elsewhere.replace(/^https?:\/\//, "")} 에서 로그인`, `Log in at ${elsewhere.replace(/^https?:\/\//, "")}`)}
            </a>
          </div>
        ) : google ? (
          <div>
            <p className="muted" style={{ marginBottom: 16 }}>
              {pick(lang, "허용된 Google 계정 하나만 들어올 수 있습니다.", "Only one allowed Google account can get in.")}
            </p>
            <GoogleSignInButton
              callbackUrl={callbackUrl}
              label={pick(lang, "Google 계정으로 계속", "Continue with Google")}
            />
          </div>
        ) : (
          // AUTH_GOOGLE_ID/SECRET 미설정 — 예전엔 비밀번호 폼이 대신 떴지만 이제 없다.
          // 빈 패널을 내놓느니 왜 로그인할 수 없는지 알려준다.
          <p className="err">
            {pick(
              lang,
              "Google 로그인이 설정되지 않았습니다 — AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET 를 넣어주세요.",
              "Google sign-in is not configured — set AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET.",
            )}
          </p>
        )}
        {searchParams.error && (
          <p className="err">{pick(lang, "로그인 실패 — 다시 시도하세요.", "Sign-in failed — please try again.")}</p>
        )}
      </section>
    </main>
  );
}
