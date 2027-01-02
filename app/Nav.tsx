import Link from "next/link";
import { auth, isOwnerEmail } from "@/auth";
import ThemeToggle from "./ThemeToggle";
import LangToggle from "./LangToggle";
import UserMenu from "./UserMenu";
import SignInLink from "./SignInLink";
import { Suspense } from "react";
import NavLinks, { type NavItem } from "./NavLinks";
import NavLinksLive from "./NavLinksLive";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { jayverse } from "@/lib/jayverse";
import { HOME } from "@/lib/landing";
import { isLocal } from "@/lib/mode";

// Target IA 최상단 메뉴 (docs/features/README.md).
// `pub` 항목(홈·프로젝트·PoCs)만 비로그인 방문자에게 보인다. 나머지는 오너(= ALLOWED_EMAILS
// 의 구글 계정) 로그인 시에만 노출되고, 미들웨어도 같은 기준으로 진입을 막는다
// (2026-07-25, jay — 운영 서버 1대 체제). 라벨은 ko/en 둘 다 — 언어 토글로 전환.

const MENU: NavItem[] = [
  // role 은 탭에 마우스를 올리면 아래에 뜨는 말이다 (jay, 2026-12-24: "when a mouse point is hovering over a topmenu it should show the role?
  // or general noun like Prediction Market for Verex"). 이름만으로는 무엇인지 알기 어려우니, 누구나 아는 말로 짧게 쓴다.
  // 탭 이름은 한 언어로만 (jay, 2026-12-21: "unify the top menu all Korean and all English"). 한국어 화면에서는 이름까지 한국어로 쓴다:
  // 제이버스(홈 페이지의 "제이버스 생태계"), 베렉스(프로필), 토끼굴(JYSE 의 "토끼굴광업"). JYSE 는 옆의 코인 거래소와 갈리게 증권거래소. 코인 거래소는 "거래소"였다가 jay 의 말로 분명히 했다 (2026-12-30: "거래소도 명확해야할 것 같은데, 브릿지인지, 코인거래소인지").
  // 홈 탭 제거 (2026-12-20, jay: "Top menu only have Jayverse, Agent Office, Store, JYSE, each site, each monitoring"). 홈으로 가는 길은
  // 메뉴 왼쪽의 로고(아래 nav-home)가 맡는다. 그래서 ALLOW_HOME 은 이제 아무 메뉴도 제어하지 않는다.
  // 지식(Knowledge) 카테고리는 일시 제거 — 콘텐츠는 docs/know.html (로컬 file:// 열람). 필요 시 복원.
  // 포트폴리오 메뉴 제거 (2026-09-10, jay) — Portfolio 는 rabbit 을 떠나 독립 프로젝트
  // jayverse-number(number.jaylabs.xyz, 관리자 전용)로 분리한다. 메뉴 항목을 먼저 지우고,
  // /portfolio·/invest·/dashboard·/simulate 라우트와 코드는 number 가 호스팅한 뒤 이전한다
  // — 그 전까지 코드는 남겨 둔다. 설계: docs/features/jayverse-number.md.
  // 제이 챗은 홈 페이지에 통합됨 — 별도 메뉴/페이지 제거 (2026-08-01, jay).
  // 프로젝트 메뉴 제거 (2026-12-03, jay) — 홈 인사말 옆 🔗 링크가 진입점이 됐다. 인사말의
  // 짧은 소개(L1 엔진, DAO, NFT 마켓, 예측 시장)를 펼친 것이 /projects 라, 그 문장 바로
  // 옆에서 들어가는 편이 상단바의 탭 하나보다 맥락이 맞다.
  // **라우트는 그대로다** — /projects 는 미들웨어에서도 여전히 공개. 되살리려면 이 줄만 복원:
  //   { href: "/projects", ko: "프로젝트", en: "Projects", code: "PROJECTS", pub: true },
  // Chains — 세 체인(로컬 Anvil · 데브넷 · Sepolia)의 상태와 온체인 주소록.
  // 원래 Projects 바로 뒤였다 — 프로젝트들이 "무엇을 만들었나"라면 이 페이지는
  // "그것들이 지금 어디서 돌고 있나"라서. Projects 탭이 빠진 지금은 홈 바로 뒤다.
  // `pub`: 읽기 전용이라 키도 서명도 트랜잭션도 없다 — 로그인 뒤에 둘 이유가 없다.
  //
  // **데브넷 → 체인 (jay, 2026-09-16.)** Jayverse 는 세 네트워크 위에서 돌아간다:
  // 로컬 Anvil(개발 루프), 데브넷(클라우드 서비스의 공유 상태), Sepolia(살아 있는
  // 오라클과 MetaMask ERC-7715 팝업). 메뉴가 그중 하나만 가리키고 있었다.
  //
  // ⚠️ `ALLOW_CHAINS=true` 가 있어야 뜬다 — .env 에 넣었고, deploy.sh 가 ALLOW_* 를
  // 전부 Cloud Run env 로 넘기므로 배포 시 따라간다. `ALLOW_DEVNET` 은 배포가 확인될
  // 때까지 .env 에 남겨 둔다(어느 메뉴도 제어하지 않지만, 롤백 시 이 줄만 되돌리면
  // 되도록). /devnet 은 next.config.js 에서 /chains 로 리다이렉트된다.
  //
  // **체인 메뉴 제거 → Jayverse 레일로 (2026-12-03, jay: "Chain top menu move to the JAYVERSE section in Jayverse
  // page").** 페이지는 /live/chains 로 옮겨 레일(JAYVERSE 칸: Ecosystem · Agent Office · Chains)과 함께 뜬다.
  // /chains 는 /live/chains 로 영구 이동(app/chains/page.tsx). 되살리려면 이 줄을 복원(href 는 새 주소로):
  //   { href: "/live/chains", ko: "체인", en: "Chains", code: "CHAINS", pub: true },
  // 단 그러면 상단 Jayverse 탭(match "/live")과 겹쳐 둘 다 켜진다 — 그때는 match 를 따로 줘야 한다.
  // 오너 전용이라, 방문자에겐 탭 자체가 없고 오너에게만 보이는 상태였다. 관전 전용이고
  // 서명도 지갑도 없는 화면이라 라우트 쪽 결정에 메뉴를 맞춘다.
  // 마켓·XYZ 는 별도 메뉴에서 PoCs 허브 카드로 통합 (2026-08-03, jay) — 라우트(/market, /xyz)는
  // 그대로 살아있고 진입점만 바뀜. 설계: docs/tasks/current-plan.md §7.
  // 라우트는 /etc → /poc 로 옮겼지만(2026-08-05) `code` 는 URL 이 아니라 env 키(`ALLOW_ETC`)다.
  // 여기서 함께 바꾸면 배포 환경(Cloud Run)의 env 도 같은 시점에 바꿔야 하고, 안 바꾸면 메뉴가
  // 조용히 사라진다 — 실패가 눈에 안 띄는 종류라 URL 이동과 분리했다. 이름을 맞추고 싶으면
  // `ALLOW_POC` 을 배포 env 에 먼저 넣은 뒤 이 값을 "POC" 로 바꿀 것.
  // PoCs 메뉴 제거 (2026-08-26, jay) — "rabbit 사이트에 PoCs 는 필요 없다".
  // 2026-08-11 에는 PoCs 가 라이브보다 앞이었다("이 사이트의 성격은 무엇을 만들고 있나가
  // 먼저"). 그 판단이 뒤집힌 것이므로 근거를 남긴다.
  //
  // **라우트는 지우지 않았다.** `/poc`, `/poc/[key]`, `/live/aa` 같은 상세는 그대로 살아 있고
  // 미들웨어에서도 여전히 공개다 — 라이브 카드가 `/poc/<key>` 상세로 들어가므로 지우면
  // 라이브가 깨진다. 사라진 것은 **진입점 하나**뿐이다.
  //
  // 되살리려면 이 줄만 복원하면 된다:
  //   { href: "/poc", ko: "PoCs", en: "PoCs", code: "ETC", pub: true },
  // 배포 env 의 `ALLOW_ETC` 는 이제 아무 메뉴도 제어하지 않는다(지워도 무해).
  //
  // 토끼굴 탭 → J-Town (jay, 2026-12-21, 손그림: "Rabbit Hole to J-Town") → J-Square → 원더랜드 (jay, 2026-12-30: "Our ecosystem is jverse but the game is worderland"). 서비스마다 건물이 있는 동네이고, Unity 토끼굴(/live/hole)과
  // 3D 거리(/live/street)는 그 안의 건물이다. 두 화면은 왼쪽 패널에도 그대로 있다.
  // 사이트의 첫 화면이라서 맨 앞에 둔다 (jay, 2027-01-01: "원더랜드 탭을 제이버스 앞으로").
  { href: "/live/town", ko: "원더랜드", en: "Wonderland", role: bi("3D square of the services", "서비스를 모은 3D 광장"), code: "LIVE", pub: true },
  // 원더랜드+ 는 로컬 서버에서만 보인다 (jay, 2027-01-02: "Wonderland+ using Unity as a game engine, which is only shown on the local server"). 배포된 사이트에는 페이지도 Unity 파일도 없다.
  { href: "/live/town-plus", ko: "원더랜드+", en: "Wonderland+", role: bi("Wonderland in Unity", "Unity로 만나는 원더랜드"), code: "LIVE", pub: true, localOnly: true },
  // 라이브 — 실제로 돌아가는 카드만. 이제 카드로 들어가는 **유일한** 메뉴다.
  // ⚠️ 새 메뉴는 `ALLOW_LIVE=true` 가 있어야 뜬다 — .env 에 넣었고, deploy.sh 가
  // ALLOW_* 를 전부 Cloud Run env 로 전달하므로 배포 시 자동으로 따라간다.
  // 이름: 데모 → Jayverse (jay, 2026-10-29). 라우트는 /live 그대로 — 옛 /jayverse 페이지(81행)와는 별개다.
  // 탭을 누르면 Jayverse Ecosystem 지도가 기본으로 열린다 (jay, 2026-11-30: "Jayverse ecosystem should be the default
  // selection when entering the Jayverse top menu"). 카드 그리드(/live)는 레일의 POCS › 전체 보기에 있다.
  { href: "/live/stack?s=jayverse", match: "/live", ko: "제이버스", en: "Jayverse", role: bi("Map of every service", "모든 서비스의 지도"), code: "LIVE", pub: true },
  // Docs — Jayverse 를 설명하는 문서. 왼쪽 패널에서 Jayverse 바로 옆 탭으로 옮겼다 (jay, 2026-12-21: "move Docs next to Jayverse").
  // /live/docs 아래라도 켜지는 탭은 Jayverse 가 아니라 Docs 다 — litTab 이 가장 길게 맞는 탭을 고른다.
  { href: "/live/docs", ko: "문서", en: "Docs", role: bi("Guide to how it all works", "어떻게 움직이는지 설명한 글"), code: "LIVE", pub: true },
  // 에이전트 — 내 계정으로 대신 사는 자율 쇼핑 에이전트 (jay, 2026-12-24: "remove topmenu 'Agent Office' and add instead Autonomous Agent",
  // 이어서 "Autonomous Agent is too long. Just Agent"). 왼쪽 패널에는 "Autonomous Agent" 그대로 있고 ?from=live 로 열린다.
  // Agent Office(/office)는 2026-12-18 부터 이 자리의 탭이었다. 2026-12-30 에 아고라(/agora)가 되어 원더랜드의 분수 옆 아고라에서 들어간다.
  { href: "/live/agent", ko: "에이전트", en: "Agent", role: bi("AI shopping agent", "AI 쇼핑 에이전트"), code: "LIVE", pub: true },
  // 스토어 — 황금 당근을 파는 가게 (jay, 2026-12-15: 상단 메뉴 "Store"). `ALLOW_STORE=true` 가 있어야 뜬다. 이름은 스토어였다 (jay, 2027-01-01: "스토어에를 RWA 시장 이라고 해줘", 이어서 "NFT 시장이 맞겠지?" — 황금 당근은 실물을 담은 토큰이 아니라 수집품 토큰이다).
  { href: "/store", ko: "NFT 시장", en: "NFT Market", role: bi("Digital collectibles shop", "디지털 수집품 가게"), code: "STORE", pub: true },
  // JYSE — 지어낸 증권거래소 (jay, 2026-12-19: "The site can be shown in top menu"). code 는 Jayverse 와 같은 ALLOW_LIVE 를 쓴다.
  // 이름 뒤의 "(가짜)" 는 뺐다 (jay, 같은 날: "가짜 제거"). 지어낸 곳이라는 말은 페이지가 한다.
  { href: "/jyse", ko: "증권거래소", en: "JYSE", role: bi("Stock exchange", "주식 거래소"), code: "LIVE", pub: true },
  // JYSE 옆의 회사들 (jay, 2026-12-23: "we can create the missing entities in the top menu--also the server--and diagram"). 순서는 주식이
  // 거래소에서 토큰으로 가는 길이다: 증권사가 사고, 수탁 기관이 보관하고, 발행사가 토큰을 만든다. 스펙: alice docs/tasks/plan-rabbit-stock-token-entities.md.
  // code 는 JYSE 처럼 ALLOW_LIVE. 새 code 를 만들면 .env 와 배포 환경에 넣기 전까지 탭이 조용히 사라진다.
  // JBacked 는 /live 아래라 Verex·체인처럼 제 탭이 켜지고, 왼쪽 패널의 JBacked 는 ?from=live 로 열린다 (app/live/LiveShell.tsx).
  { href: "/jbroker", ko: "증권사", en: "JBroker", role: bi("Stock broker", "주식을 사고파는 증권사"), code: "LIVE", pub: true },
  { href: "/jcustody", ko: "수탁기관", en: "JCustody", role: bi("Stock custodian", "주식을 보관하는 기관"), code: "LIVE", pub: true },
  { href: "/live/jbacked", ko: "제이백트", en: "JBacked", role: bi("Stock token issuer", "주식 토큰 발행사"), code: "LIVE", pub: true },
  // JLex — 토큰증권과 스테이블코인을 다루는 한국과 해외의 법과 법안을 정리한 지어낸 연구소 (jay, 2026-12-23: "탑메뉴에도 넣어주고"). 원더랜드의
  // 건물이기도 하다. 위 회사들이 따라야 할 규칙이라 그 뒤에 둔다. 한국어 이름은 하는 일(규제연구소), 영어 이름은 회사 이름이다. code 는 같은 ALLOW_LIVE.
  { href: "/live/jlex", ko: "규제연구소", en: "JLex", role: bi("Crypto law institute", "토큰과 스테이블코인 법 연구소"), code: "LIVE", pub: true },
  // Hot demos(AA / 정산 에이전트 / 오디터) 최상단 메뉴는 제거 (2026-09-15, jay).
  // 2026-09-10 에 "자주 쓰는 데모는 한 번에"라며 셋을 올렸는데, 데모로 들어가는 문이
  // 데모 메뉴와 각자의 메뉴로 둘씩 생겨 상단바가 길어졌다. 이제 전부 /live 카드로 들어간다.
  //
  // **라우트는 그대로다.** /live/aa, /live/agent/console, /live/auditor 셋 다 살아 있고
  // 미들웨어에서도 공개다 — 사라진 것은 진입점뿐이다. 되살리려면 이 세 줄만 복원하면 된다:
  //   { href: "/live/aa", ko: "AA", en: "AA", code: "AA", pub: true },
  //   { href: "/live/agent/console", ko: "정산 에이전트", en: "Settlement Agent", code: "AGENTCONSOLE", pub: true },
  //   { href: "/live/auditor", ko: "오디터", en: "Auditor", code: "AUDITOR", pub: true },
  // 배포 env 의 ALLOW_AA / ALLOW_AGENTCONSOLE / ALLOW_AUDITOR 는 이제 아무 메뉴도
  // 제어하지 않는다(지워도 무해).
  // 알고리즘 상단 메뉴는 제거 (2026-08-11, jay) — 수학·알고리즘 노트는 데모가 아니라 문서라,
  // 문서 색인(docs/index.html)의 Algorithms 섹션이 정본이 됐다. 카드는 /poc 로 돌아온다.
  // TIL 메뉴는 제거 — /poc 안의 섹션으로 흡수했다 (2026-08-11, jay). /til 은 /poc 로
  // 리다이렉트하고, 상세(/til/lmsr-hybrid-amm)는 그대로 살아 있다.
  // AP2(Stripe 정산 데모)도 마켓·XYZ와 같은 이유로 PoCs 허브 카드로 통합 (2026-08-04, jay) —
  // /live/ap2 라우트는 그대로 공개, 진입점만 /poc 카드로. 설계: docs/tasks/current-plan.md §2.
  // JayVerse 제거 (2026-08-11, jay) — 메뉴와 PoC 카드 둘 다. /jayverse 라우트는 남아 있지만
  // 어디서도 링크하지 않는다. 되살리려면 이 줄과 카드를 함께 복원할 것.
  //
  // 사이트와 모니터링 페이지도 하나씩 탭으로 둔다. 펼침 메뉴로 묶지 않는다 (jay, 2026-12-20: "Remove category in topmenu,
  // which is the reason why I use "each" in the first requirement"). 데모와 콘솔 페이지는 왼쪽 패널의 Ecosystem 칸에 있다
  // (app/live/layout.tsx).
  site("wallet", "지갑", "Wallet", bi("Crypto wallet", "암호화폐 지갑")),
  site("token", "코인 거래소", "Coin Exchange", bi("Decentralized exchange (DEX) for JYVE and jUSD", "JYVE와 jUSD를 바꾸는 탈중앙 거래소(DEX)")),
  site("defi", "디파이", "DeFi", bi("Liquid staking", "유동 스테이킹")),
  site("verex", "베렉스", "Verex", bi("Prediction market", "예측 시장")),
  // 체인은 상단 탭에만 있다. 왼쪽 패널에서는 뺐다 (jay, 2026-12-21: "We don't need Chains in Ecosystem which is already on topmenu").
  { href: "/live/chains", ko: "체인", en: "Chains", role: bi("Blockchain networks", "블록체인 네트워크"), code: "LIVE", pub: true },
  // jKRW 준비금은 탭이 아니라 왼쪽 패널의 jKRW 아래에 있다 (jay, 2026-12-21: "jKRW 준비금 to Ecosystem"). app/live/layout.tsx.
];

// lib/jayverse.ts 의 서비스 하나. 모두 이 사이트 안의 화면이다 (2026-12-20).
function site(key: string, ko: string, en: string, role: Bi): NavItem {
  return { href: jayverse(key).url!, ko, en, role, code: "LIVE", pub: true };
}

// 메뉴 표시 제어 — 로컬·운영 동일 규칙 (2026-07-27, jay).
// 기본은 "숨김": env `ALLOW_<code>` 가 "true" 여야 후보에 오르고, 그중 `pub` 항목만
// 방문자에게 보인다. 나머지는 오너(= ALLOWED_EMAILS 의 구글 계정) 로그인 시에만.
// 설정이 없거나 나중에 추가된 메뉴는 자동으로 숨겨진다.
// 예전엔 로컬을 무조건 전체 표시로 두었지만, 그러면 로컬에서 본 메뉴가 운영과 달라
// "배포하고 나서야 빠진 걸 발견"하는 일이 생겼다. 이제 로컬도 똑같이 게이트를 통과해야 한다.
function menuVisible(item: NavItem, isOwner: boolean): boolean {
  if (!item.code || process.env[`ALLOW_${item.code}`] !== "true") return false;
  if (item.localOnly && !isLocal()) return false;
  return !!item.pub || isOwner;
}

// 이 방문자에게 보이는 탭들. /live 의 왼쪽 패널도 이 목록으로 제 탭이 있는 페이지를 가린다 (app/live/LiveShell.tsx).
export function menuFor(isOwner: boolean): NavItem[] {
  return MENU.filter((m) => menuVisible(m, isOwner));
}

// 공통 상단바: Target IA 메뉴 + 언어/테마 토글 + 로그인/로그아웃
export default async function Nav() {
  const session = await auth();
  const loggedIn = !!session?.user;
  const isOwner = isOwnerEmail(session?.user?.email);
  const items = menuFor(isOwner);
  const lang = getLang();

  return (
    <header className="site-header">
      {/* 로고 | 메뉴 | 단추 세 칸. 바깥 두 칸의 너비가 같아서 메뉴가 화면 가운데에 온다 (jay, 2026-12-21). globals.css 의 .topbar */}
      <div className="topbar">
        {/* 로고 옆에 글자로도 "Home" (jay, 2026-12-21: "Add the text "Home" next to Jay logo"). 보이는 글자가 이름이라 aria-label 은 뺐다. */}
        <Link href={HOME} className="nav-home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="" width={24} height={24} />
          <span>{pick(lang, "홈", "Home")}</span>
        </Link>
        {/* useSearchParams 는 Suspense 경계를 요구한다 — 없으면 정적 렌더링 라우트
            (/poc/[key] 등)가 빌드에서 걸린다. fallback 은 훅을 쓰지 않는 NavLinks 라
            파라미터를 읽기 전에도 메뉴가 그대로 보인다(경로 기준 강조). BackLink 와 같은 처리. */}
        <Suspense fallback={<NavLinks items={items} />}>
          <NavLinksLive items={items} />
        </Suspense>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="seg">
            <LangToggle />
            <ThemeToggle />
          </div>
          {/* 로그인 버튼은 로컬·클라우드 모두 노출한다 (2026-07-27, jay).
              2026-07-25 엔 클라우드에서 숨겼는데(오너 전용 입구라 방문자에게 보일 이유가
              없다는 이유), 그러면 오너가 매번 /login 을 직접 쳐야 메뉴가 열린다. 접근 통제는
              allowlist(ALLOWED_EMAILS)+미들웨어가 하지 버튼 숨김이 하는 게 아니다.
              로그아웃은 로그인 상태의 UserMenu 안에 그대로 있다.
              라벨은 "로그인"이 아니라 "관리자" — 이 사이트엔 가입이란 개념이 없고
              ALLOWED_EMAILS 의 오너 한 명만 들어올 수 있는 입구라서, "로그인"은 방문자에게
              계정을 만들 수 있다는 오해를 준다. */}
          {loggedIn ? (
            <UserMenu email={session?.user?.email ?? ""} />
          ) : (
            <SignInLink label={pick(lang, "관리자", "Admin")} />
          )}
        </div>
      </div>
    </header>
  );
}
