import type { Lang } from "@/lib/i18n";

// 원더랜드에 누가 들어왔다고 서버에 한 번 알린다 (jay, 2027-01-01: "클라우드 원더랜드에 접속한 사람에 대한 텔레그램 메시지를 받고 싶으니까"). 누구를 알리고 누구를 뺄지는 서버가 정한다 (app/api/town/visit).
// 첫 화면이 다 그려진 뒤에 부르므로, 글만 긁어 가는 로봇은 여기까지 오지 않는다. 자동으로 움직이는 브라우저(점검 스크립트)도 부르지 않는다.
const KEY = "jtown.came", QUIET = 6 * 3_600_000; // 같은 브라우저는 여섯 시간에 한 번. 서버는 쉬는 동안 메모리를 비워서 여기서도 센다
let told = false;

/** The first picture of Wonderland is there. */
export async function came(lang: Lang) {
  if (told || navigator.webdriver) return;
  told = true;
  let last = 0; try { last = Number(localStorage.getItem(KEY)) || 0; } catch { /* 저장을 막아 둔 브라우저 */ }
  if (Date.now() - last < QUIET) return;
  try {
    await fetch("/api/jay-chat/ticket", { credentials: "same-origin" }); // 이 답으로 입장권 쿠키가 온다
    const r = await fetch("/api/town/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, again: last > 0 }), keepalive: true });
    if (r.ok) localStorage.setItem(KEY, String(Date.now()));
  } catch { /* 알림이 안 가도 놀이는 그대로다 */ }
}
