import { cookies } from "next/headers";
import LiveShell from "./LiveShell";
import { PANEL_COOKIE } from "./panel";
import { menuFor } from "../Nav";
import { liveCards, railLabel } from "@/lib/live-cards";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { auth, isOwnerEmail } from "@/auth";

// Demo section shell (jay, 2026-10-29): a card list on the left of every /live page.
// Each page still renders its own <Nav/> + <main>; .live-shell is a grid that puts the
// rail beside both, so no page had to change. Cards whose page lives outside /live
// (/market, /xyz, /til/…) are listed too, but the rail does not follow you there.
// The rail shows only under the Jayverse tab (jay, 2026-12-21); LiveShell.tsx holds that rule.
// 레일은 네 칸 (jay, 2026-12-01: "create POCS View section and move all three views under it … create a item after
// Jayverse ecosystem named Agent Office"; Protocol Stacks 는 2026-12-14):
//   ECOSYSTEM       — Jayverse Ecosystem(시스템 지도), 서비스 넷(지갑 · 거래소 · DeFi · Verex), 에이전트 셋, 로컬 데모 다섯(jKRW 아래에 준비금), Markets(시장의 원인과 결과, 2026-12-15 — 처음 이름은 Universe Ecosystem). Agent Office 는 2026-12-18 에 상단 메뉴로 옮겼다가 2026-12-24 에 메뉴에서도 뺐고(지금은 아고라이고, 원더랜드의 분수 옆에서 들어간다), Docs 는 2026-12-21 에 상단 메뉴로 옮겼고 Chains 는 같은 날 상단 탭에만 남겼다.
//                     칸 이름은 JAYVERSE 였다. 상단 메뉴의 Jayverse 와 헷갈려서 바꿨고, 상단의 데모와 콘솔 묶음도 이리로 왔다 (jay, 2026-12-20)
//   PROTOCOL STACKS — Jayverse 바깥의 프로토콜과 그 뒤의 회사들을 층으로 그린 그림. Payment Stack · Tokenization Stack
//   POCS VIEW  — Bird View(세 시나리오) · Metaverse View · Game View · Rabbit Hole · 3D street
//   POCS       — "전체 보기"와 나머지 데모 (jay, 2026-11-30: "change 전체 보기 under PoCs sections that is like JAYVERSE section text")
const VIEWS = ["agent-stack", "agent-metaverse", "agent-game"];

export default async function LiveLayout({ children }: { children: React.ReactNode }) {
  const lang = getLang();
  const isOwner = isOwnerEmail((await auth())?.user?.email);
  // Jayverse Ecosystem(시스템 지도)은 Bird View 의 하위 판이 아니라 그 **위**의 독립 항목 (jay, 2026-11-30: "Bird View — Jayverse
  // 시스템 지도 should be top before Bird View"). 같은 /live/stack 페이지를 ?s=jayverse 로 연다 — 카드는 없다.
  const MAP = { key: "jayverse-map", href: "/live/stack?s=jayverse", label: "Jayverse Ecosystem" }; // 이름 (jay, 2026-11-30: "name it Jayverse Ecosystem")
  // Docs 는 상단 메뉴의 Jayverse 옆 탭으로 옮겼다 (jay, 2026-12-21: "move Docs next to Jayverse"). app/Nav.tsx.
  // Universe Ecosystem — Jayverse 지도가 jay 의 시스템이라면 이 판은 그 바깥, 시장의 원인과 결과다. 트리거(Fed 금리 · 레버리지)에
  // 체크하고 Effect 를 누르면 주식과 코인이 어느 쪽으로 밀리는지 나온다 (jay, 2026-12-15: "a new item called Universe Ecosystem
  // after Jayverse Ecosystem which looks like Jayverse Ecosystem but runs as this picture"). 카드는 없다.
  // 2026-12-14 에 Protocol Stacks 의 제목으로는 "universe" 를 물렸지만("so abstract"), 이 이름은 다른 페이지에 jay 가 직접 골랐다.
  // 이름은 같은 날 "Market" 으로 바꿨다 (jay: "Change the name of Universe Ecosystem to Market"). 주소(/live/universe)와 파일 이름은
  // 그대로 둔다 — 이미 다른 페이지인 /market(Verex 시장 목록)이 있어서 /live/market 으로 옮기면 헷갈린다.
  // 이어서 복수형 "Markets" 로 (jay: "which is better Markets or Market? you can change as you wish"): 금리 · 주식 · 코인 · 파생상품, 여러 시장이
  // 서로 미는 그림이고, 단수는 이미 있는 /market(시장 하나의 목록)과 겹친다.
  const UNIVERSE = { key: "universe-map", href: "/live/universe", label: "Markets" };
  // Chains 는 상단 탭에만 있다 (jay, 2026-12-21: "We don't need Chains in Ecosystem which is already on topmenu").
  // Verex — 예측 시장. 다른 주소의 사이트였던 것을 이 사이트의 화면으로 옮겼다 (2026-12-20).
  const VEREX = { key: "verex", href: "/live/verex", label: "Verex" };
  // 저마다 다른 주소에 있던 서비스들 (2026-12-20, docs/features/one-site-others.md).
  const WALLET = { key: "wallet", href: "/live/wallet", label: "Wallet" };
  const EXCHANGE = { key: "exchange", href: "/live/exchange", label: "Coin Exchange" };
  const DEFI = { key: "defi", href: "/live/defi", label: "DeFi" };
  const STREETS = [{ key: "hole", href: "/live/hole", label: "Rabbit Hole" }, { key: "street", href: "/live/street", label: "3D street" }];
  // Autonomous Agent — PoCs 에서 옮겨 왔다 (jay, 2026-12-10: "we move the Autonomous Payment agent under JAYVERSE section").
  // 카드(key "agent")는 lib/poc-cards.ts 와 "전체 보기" 그리드에 그대로 남고, 레일의 PoCs 목록에서만 빠진다.
  // 조작판(/live/agent/console)은 바로 아래의 Shopping Agent 를 밝힌다 — LiveRail 은 가장 긴 href 접두사로 현재 항목을 고른다.
  const AGENT = { key: "agent", href: "/live/agent", label: "Autonomous Agent" };
  // Shopping Agent — 쇼핑 에이전트 조작판. 상단의 콘솔 묶음이 없어지면서 PoCs 목록에서 옮겨 왔다 (2026-12-20).
  const SHOPPER = { key: "agent-console", href: "/live/agent/console", label: "Shopping Agent" };
  // Trading Agent — 세션 키로 Verex 에서 매수하는 에이전트. maker 는 소유자의 계정이다 (jay, 2026-12-15: Autonomous Agent 의 두 번째
  // 모드가 아니라 그 아래의 별도 페이지). 카드는 없다.
  const TRADER = { key: "trader", href: "/live/trader", label: "Trading Agent" };
  // 로컬 데모 다섯 개 (jay, 2026-12-19: "test menu under Jayverse menu on left panel" → "You create test pages under Jayverse panel ok").
  // 인터페이스와 검사는 진짜이고 바깥 상대(체인링크, 은행, 공격자, 마켓, 가격)는 우리가 흉내 낸다. 배포된 사이트에는 설명만 있다. 카드는 없다.
  const DEMOS = [
    // 준비금은 상단 탭이던 것을 여기로 옮겼다 (jay, 2026-12-21: "jKRW 준비금 to Ecosystem"). 운영 콘솔은 오너에게만 보인다.
    { key: "demo-jkrw", href: "/live/jkrw", label: "jKRW",
      subs: [
        { key: "jkrw-reserve", href: "/live/jkrw/reserve", label: pick(lang, "준비금", "Reserve") },
        ...(isOwner ? [{ key: "jkrw-console", href: "/live/jkrw/console", label: pick(lang, "운영 콘솔", "Operations") }] : []),
      ] },
    { key: "demo-bridge", href: "/live/bridge", label: "Bridge & Swap" },
    { key: "demo-hooks", href: "/live/hooks", label: "Hook Trap" },
    { key: "demo-combo", href: "/live/combo", label: "Combo Vault" },
    { key: "demo-weekend", href: "/live/weekend", label: "Weekend Price" },
    // 주식 토큰 발행사 (2026-12-22, alice docs/tasks/plan-rabbit-jbacked.md JB4)
    { key: "demo-jbacked", href: "/live/jbacked", label: "JBacked" },
  ];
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
    <LiveShell
      label="Jayverse"
      tabs={menuFor(isOwner)}
      closed={cookies().get(PANEL_COOKIE)?.value === "closed"} // × 로 닫아 둔 패널. 서버가 처음부터 닫힌 모습으로 그린다
      sections={[
        // 순서 (jay, 2026-12-15: "The menu order is like Jayverse Ecosystem, Autonomous Agent, Agent Office, Markets, Chains")
        { title: "Ecosystem", items: [MAP, WALLET, EXCHANGE, DEFI, VEREX, AGENT, SHOPPER, TRADER, ...DEMOS, UNIVERSE] },
        { title: "Protocol Stacks", items: [PAYMENT_STACK, TOKENIZATION_STACK] },
        { title: "PoCs View", items: [...VIEWS.flatMap((k) => items.filter((i) => i.key === k)), ...STREETS] },
        {
          title: "PoCs",
          all: pick(lang, "전체 보기", "All demos"),
          items: items.filter((i) => ![...VIEWS, AGENT.key, SHOPPER.key].includes(i.key)),
        },
      ]}
    >
      {children}
    </LiveShell>
  );
}
