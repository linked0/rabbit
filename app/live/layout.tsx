import LiveRail from "./LiveRail";
import { liveCards, railLabel } from "@/lib/live-cards";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";

// Demo section shell (jay, 2026-10-29): a card list on the left of every /live page.
// Each page still renders its own <Nav/> + <main>; .live-shell is a grid that puts the
// rail beside both, so no page had to change. Cards whose page lives outside /live
// (/market, /xyz, /til/…) are listed too, but the rail does not follow you there.
// 레일은 네 칸 (jay, 2026-12-01: "create POCS View section and move all three views under it … create a item after
// Jayverse ecosystem named Agent Office"; Protocol Stacks 는 2026-12-14):
//   JAYVERSE        — Jayverse Ecosystem(시스템 지도), Agent Office(Faye 의 대화)
//   PROTOCOL STACKS — Jayverse 바깥의 프로토콜과 그 뒤의 회사들을 층으로 그린 그림. Payment Stack · Tokenization Stack
//   POCS VIEW  — Bird View(세 시나리오) · Metaverse View · Game View
//   POCS       — "전체 보기"와 나머지 데모 (jay, 2026-11-30: "change 전체 보기 under PoCs sections that is like JAYVERSE section text")
const VIEWS = ["agent-stack", "agent-metaverse", "agent-game"];

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  const lang = getLang();
  // Jayverse Ecosystem(시스템 지도)은 Bird View 의 하위 판이 아니라 그 **위**의 독립 항목 (jay, 2026-11-30: "Bird View — Jayverse
  // 시스템 지도 should be top before Bird View"). 같은 /live/stack 페이지를 ?s=jayverse 로 연다 — 카드는 없다.
  const MAP = { key: "jayverse-map", href: "/live/stack?s=jayverse", label: "Jayverse Ecosystem" }; // 이름 (jay, 2026-11-30: "name it Jayverse Ecosystem")
  // Agent Office — Faye 와 서브에이전트들이 Jayverse 기획·미래를 두고 나누는 대화 (lib/faye/spec.ts). 카드는 없다.
  const OFFICE = { key: "agent-office", href: "/live/office", label: "Agent Office" };
  // Chains — 상단 메뉴에서 옮겨 왔다 (jay, 2026-12-03: "Chain top menu move to the JAYVERSE section in Jayverse page").
  // 세 체인(로컬 Anvil · 데브넷 · Sepolia)의 상태와 주소록. 레일이 따라오도록 라우트도 /chains → /live/chains.
  const CHAINS = { key: "chains", href: "/live/chains", label: "Chains" };
  // Autonomous Agent — PoCs 에서 옮겨 왔다 (jay, 2026-12-10: "we move the Autonomous Payment agent under JAYVERSE section").
  // 카드(key "agent")는 lib/poc-cards.ts 와 "전체 보기" 그리드에 그대로 남고, 레일의 PoCs 목록에서만 빠진다.
  // 조작판(/live/agent/console)은 이 항목이 아니라 PoCs 의 "agent-console" 카드(쇼핑 에이전트 조작판)를 밝힌다 — LiveRail 은
  // 가장 긴 href 접두사로 현재 항목을 고르고, 그 카드의 href 가 조작판이다. spec 5.5 는 "agent" 만 옮긴다.
  const AGENT = { key: "agent", href: "/live/agent", label: "Autonomous Agent" };
  // Trading Agent — 세션 키로 Verex 에서 매수하는 에이전트. maker 는 소유자의 계정이다 (jay, 2026-12-15: Autonomous Agent 의 두 번째
  // 모드가 아니라 그 아래의 별도 페이지). 카드는 없다.
  const TRADER = { key: "trader", href: "/live/trader", label: "Trading Agent" };
  // Protocol Stacks — Jayverse 지도가 jay 의 시스템이라면, 이 섹션은 그 바깥의 프로토콜과 회사들이 어떻게 이어지는지를 층으로 그린다
  // (jay, 2026-12-14: "I want the Payment stack moved to some new title after Jayverse that will have other stack related this but
  // having a broader concept and relations of relevant entities and protocol" → 이름은 "I want more technical title because
  // universe is so abstract"). 첫 장은 지도 패널의 탭이던 Payment Stack.
  const PAYMENT_STACK = { key: "payment-stack", href: "/live/protocols/payments", label: "Payment Stack" };
  // 둘째 장: 한국 운용사의 ETF 가 토큰이 되는 길 — 한화자산운용 × 온도 파이낸스 MOU 에서 출발 (jay, 같은 날: "the new stack for Ondo
  // and Hanwha", "add new stack item after Payment stack").
  const TOKENIZATION_STACK = { key: "tokenization-stack", href: "/live/protocols/tokenization", label: "Tokenization Stack" };
  const items = liveCards().map((c) => ({
    key: c.key,
    href: c.href ?? `/poc/${c.key}`,
    label: railLabel(pick(lang, c.titleKo, c.title)),
    // Bird View 아래의 세 시나리오 (jay, 2026-11-13: "these three are under the Bird View as sub menus").
    // 각 항목은 /live/stack?s=… 로 그 시나리오의 판을 바로 펼친다.
    subs: c.key === "agent-stack" ? [
      { key: "agentic", href: "/live/stack?s=agentic", label: pick(lang, "에이전트 결제", "Agentic payment") },
      { key: "canton", href: "/live/stack?s=canton", label: "Canton" },
      { key: "relay", href: "/live/stack?s=relay", label: pick(lang, "AiTM 중계 피싱", "AiTM relay phishing") },
    ] : undefined,
  }));
  return (
    // Rail after the page in the DOM: the grid areas place it on the left (or as a strip under
    // the header on a phone), while tab and screen-reader order stay header → page → rail.
    <div className="live-shell">
      {children}
      <LiveRail
        label="Jayverse"
        closeLabel={pick(lang, "패널 닫기", "Close panel")}
        openLabel={pick(lang, "패널 열기", "Open panel")}
        sections={[
          { title: "Jayverse", items: [MAP, OFFICE, AGENT, TRADER, CHAINS] },
          { title: "Protocol Stacks", items: [PAYMENT_STACK, TOKENIZATION_STACK] },
          { title: "PoCs View", items: VIEWS.flatMap((k) => items.filter((i) => i.key === k)) },
          {
            title: "PoCs",
            all: pick(lang, "전체 보기", "All demos"),
            items: items.filter((i) => !VIEWS.includes(i.key) && i.key !== "agent"),
          },
        ]}
      />
    </div>
  );
}
