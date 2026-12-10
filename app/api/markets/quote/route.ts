import { NextResponse } from "next/server";
import { verex, quoteBet } from "@/lib/verex-client";
import { verexUrl } from "@/lib/verex";

export const dynamic = "force-dynamic";

// Jayverse AA — 베팅 견적. 설계: docs/features/jayverse-rabbit.md §3·§6.
//
// 견적을 서버에서 내는 이유: verex 주소들(/config)은 VEREX_API_URL 뒤에 있다(콘솔의
// /api/agent/markets 와 같은 이유 — CORS·서버 설정). 인증이 없는 이유: 공개 마켓
// 데이터로 계산할 뿐이다.
//
// calldata 는 더 이상 내려주지 않는다 (2026-12-02). 예전의 approve + `fillOrder` 배치는
// `fillOrder` 가 오퍼레이터 전용이라 언제나 되돌아갔다. verex 의 베팅은 서명된 주문으로만
// 들어가므로, 드로어는 견적과 함께 그 주문을 낼 verex 마켓 페이지 링크를 보여 준다.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug") ?? "";
  const outcome = url.searchParams.get("outcome") ?? "";
  const jusd = Number(url.searchParams.get("jusd"));
  if (!slug || !outcome || !(jusd > 0)) {
    return NextResponse.json({ error: "slug, outcome, jusd(>0) are required" }, { status: 400 });
  }
  try {
    const [cfg, quote] = await Promise.all([verex.config(), quoteBet(slug, outcome, jusd)]);
    const base = verexUrl(req.headers.get("host")).replace(/\/$/, "");
    return NextResponse.json({
      quote,
      exchange: cfg.exchange,
      jusdAddress: cfg.jusd,
      verexMarketUrl: `${base}/market/${encodeURIComponent(slug)}`,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e instanceof Error ? e.message : e) }, { status: 503 });
  }
}
