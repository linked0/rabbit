import type { Lang } from "./i18n";

// 뉴스 저장소(2번 패널)의 예시 호재 (jay, 2026-12-15: "add some example good news here … for the related market that you can imagine").
//
// **전부 지어낸 소식이다.** 그래서 출처는 실제 언론사가 아니라 가상의 통신사 하나(EXAMPLE_SOURCE)이고, 실존 인물의 이름도 쓰지 않는다.
// "호재" = 그 마켓의 Yes 쪽으로 기우는 사실 진술. 결과 자체("법이 서명됐다")는 적지 않는다 — 그러면 추정이 아니라 정답이 된다.
// 저장소의 선("헤드라인은 증거, 입장은 조종")도 그대로다: 무슨 일이 있었는지만 적고, 어떻게 보라고는 적지 않는다.
// 키는 verex 의 market slug. 여기 없는 마켓(e2e 시험용 등)에는 예시가 보이지 않는다.

export const EXAMPLE_SOURCE = "Demo Wire";

type Text = { headline: string; body: string };
const ex = (ko: Text, en: Text): Record<Lang, Text> => ({ ko, en });

const EXAMPLES: Record<string, Record<Lang, Text>[]> = {
  "eth-above-10k-2026": [
    ex(
      { headline: "ETH 9,850달러에 거래, 사상 최고가", body: "하루 만에 7% 올랐고 현물 거래량은 올해 가장 많았다." },
      { headline: "ETH trades at $9,850, an all-time high", body: "It rose 7% in a day on the largest spot volume of the year." },
    ),
    ex(
      { headline: "현물 ETH ETF에 하루 24억 달러 순유입, 출시 이후 최대", body: "유입은 9거래일 연속 이어졌다." },
      { headline: "Spot ETH ETFs take in $2.4B in one day, the most since launch", body: "It was the ninth trading day of inflows in a row." },
    ),
    ex(
      { headline: "거래소 ETH 보유량 8년 만에 최저", body: "한 달 동안 210만 ETH가 거래소에서 빠져나가 스테이킹으로 옮겨 갔다." },
      { headline: "ETH held on exchanges falls to an eight-year low", body: "In one month, 2.1M ETH left exchanges for staking." },
    ),
  ],
  "uma-eth-above-6k-2026": [
    ex(
      { headline: "코인베이스 ETH 5,940달러, 하루 새 11% 상승", body: "장중 한때 5,985달러까지 올랐다." },
      { headline: "ETH trades at $5,940 on Coinbase, up 11% in a day", body: "It touched $5,985 during the session." },
    ),
    ex(
      { headline: "대형 자산운용사, ETH 80억 달러 매입 계획 공시", body: "매입은 이번 주에 시작해 연말 전에 마친다고 적었다." },
      { headline: "Large asset manager files a plan to buy $8B of ETH", body: "The filing says buying starts this week and ends before year-end." },
    ),
    ex(
      { headline: "ETH 선물 미결제약정 사상 최대, 6,500달러 콜옵션에 거래 집중", body: "12월 만기 콜옵션 거래량이 풋옵션의 네 배였다." },
      { headline: "ETH futures open interest hits a record, with volume centred on $6,500 calls", body: "December calls traded four times as much as puts." },
    ),
  ],
  "fed-rate-below-3-dec-2026": [
    ex(
      { headline: "근원 PCE 물가 상승률 1.8%, 연준 목표 2% 아래로", body: "5년여 만에 가장 낮고 시장 예상치 2.1%보다도 낮다." },
      { headline: "Core PCE inflation falls to 1.8%, below the Fed's 2% target", body: "It is the lowest in more than five years and under the 2.1% forecast." },
    ),
    ex(
      { headline: "미국 실업률 5.2%로 상승, 비농업 고용은 석 달 연속 감소", body: "11월 일자리가 14만 개 줄었다." },
      { headline: "US unemployment rises to 5.2% as payrolls shrink for a third month", body: "The economy lost 140,000 jobs in November." },
    ),
    ex(
      { headline: "연준 위원 세 명, 12월 회의에서 큰 폭의 인하를 논의하겠다고 밝혀", body: "셋 모두 올해 투표권이 있는 위원이다." },
      { headline: "Three Fed officials say a larger cut will be discussed in December", body: "All three vote on policy this year." },
    ),
  ],
  "ai-imo-gold-2026": [
    ex(
      { headline: "IMO 조직위, AI 시스템 공식 평가 부문 신설", body: "사람 참가자와 같은 채점단이 같은 기준으로 채점한다." },
      { headline: "IMO organizers open an official evaluation track for AI systems", body: "The same coordinators will grade them by the same rules as the students." },
    ),
    ex(
      { headline: "AI 시스템, 시험 조건에서 작년 IMO 여섯 문제 중 다섯 문제 풀어", body: "외부 채점 결과 35점으로 금메달 기준을 넘었다." },
      { headline: "AI system solves five of last year's six IMO problems under exam conditions", body: "Outside graders gave it 35 points, above the gold-medal cutoff." },
    ),
    ex(
      { headline: "AI 연구소 네 곳, 2026 IMO 공식 평가에 참가 등록", body: "등록은 마감됐고 명단은 조직위가 공개했다." },
      { headline: "Four AI labs register for the official 2026 IMO evaluation", body: "Registration has closed and the organizers published the list." },
    ),
  ],
  "kr-world-cup-quarterfinals-2026": [
    ex(
      { headline: "한국, 32강전 2-0 승리로 16강 진출", body: "유효 슈팅을 한 개만 내줬고 부상자는 없었다." },
      { headline: "South Korea win 2–0 in the round of 32 and reach the last 16", body: "They allowed one shot on target and had no injuries." },
    ),
    ex(
      { headline: "한국의 16강 상대, 주전 수비수 두 명 부상으로 결장", body: "상대 팀이 경기 이틀 전 명단을 바꿨다." },
      { headline: "South Korea's last-16 opponent loses two starting defenders to injury", body: "The team changed its squad list two days before the match." },
    ),
    ex(
      { headline: "한국 주장, 훈련 복귀해 16강전 출전 가능", body: "의료진이 정밀 검사 뒤 출전을 허락했다." },
      { headline: "South Korea's captain returns to training and is cleared for the last 16", body: "Team doctors cleared him after a scan." },
    ),
  ],
  "btc-dominance-below-40-2026": [
    ex(
      { headline: "비트코인 도미넌스 41.2%, 4년 만에 최저", body: "한 달 전보다 6%포인트 낮다." },
      { headline: "Bitcoin dominance falls to 41.2%, a four-year low", body: "It is down six percentage points from a month ago." },
    ),
    ex(
      { headline: "알트코인 현물 ETF 유입액, 6주 연속 비트코인 ETF 앞서", body: "지난주에는 세 배 차이가 났다." },
      { headline: "Altcoin spot ETFs out-draw Bitcoin ETFs for a sixth week", body: "Last week's inflows were three times as large." },
    ),
    ex(
      { headline: "스테이블코인 발행량 5천억 달러 돌파", body: "두 달 새 900억 달러가 늘어 전체 시가총액에서 차지하는 몫이 커졌다." },
      { headline: "Stablecoin supply passes $500B", body: "It grew by $90B in two months, taking a larger share of total market cap." },
    ),
  ],
  "us-federal-stablecoin-law-2026": [
    ex(
      { headline: "미 상원, 결제용 스테이블코인 법안 68 대 30으로 가결", body: "법안은 하원 표결로 넘어갔다." },
      { headline: "US Senate passes the payment stablecoin bill 68–30", body: "The bill now goes to a vote in the House." },
    ),
    ex(
      { headline: "상·하원 협상단, 스테이블코인 법안 단일안에 합의", body: "남아 있던 준비금 조항의 이견을 풀었다." },
      { headline: "House and Senate negotiators agree on a single stablecoin text", body: "They settled the last dispute, over reserve rules." },
    ),
    ex(
      { headline: "백악관, 스테이블코인 법안이 오면 연내 서명하겠다고 발표", body: "서명식 일정도 검토하고 있다고 밝혔다." },
      { headline: "White House says it will sign the stablecoin bill this year if it arrives", body: "It said a signing date is already being considered." },
    ),
  ],
  "humanoid-robot-100k-units-2026": [
    ex(
      { headline: "로봇 업체, 휴머노이드 한 기종을 11월까지 8만 2천 대 출하", body: "회계법인이 확인한 출하량이라고 밝혔다." },
      { headline: "Robot maker ships 82,000 units of one humanoid model through November", body: "The company says an accounting firm checked the count." },
    ),
    ex(
      { headline: "휴머노이드 두 번째 생산 라인 가동, 월 생산량 1만 5천 대로 두 배", body: "새 라인은 이달 초부터 제품을 내보내고 있다." },
      { headline: "Second humanoid assembly line opens, doubling output to 15,000 a month", body: "The new line has been shipping since the start of the month." },
    ),
    ex(
      { headline: "물류 대기업, 같은 기종 휴머노이드 3만 대 주문", body: "계약서에 연내 인도 조건이 들어 있다." },
      { headline: "Logistics group orders 30,000 units of a single humanoid model", body: "The contract calls for delivery before year-end." },
    ),
  ],
  "hottest-year-record-2026": [
    ex(
      { headline: "1~11월 세계 평균기온, 역대 최고였던 해의 같은 기간보다 0.06도 높아", body: "12월이 평년 수준이어도 기록을 넘는 폭이다." },
      { headline: "January–November global temperature runs 0.06°C above the record year", body: "The margin holds even if December is only average." },
    ),
    ex(
      { headline: "지난달, 관측 이래 가장 더운 11월", body: "다섯 달 연속 월별 최고 기록이다." },
      { headline: "Last month was the warmest November ever measured", body: "It was the fifth monthly record in a row." },
    ),
    ex(
      { headline: "강한 엘니뇨 확인, 세계 해수면 온도 사상 최고", body: "기상 당국은 이 상태가 겨울까지 이어진다고 봤다." },
      { headline: "Strong El Niño confirmed as global sea surface temperature hits a record", body: "Forecasters expect it to last through the winter." },
    ),
  ],
  "kpop-headliner-coachella-2027": [
    ex(
      { headline: "코첼라 주최사, K팝 그룹과 2027년 헤드라이너 협상 중이라고 확인", body: "주최사는 계약이 마지막 단계라고 밝혔다." },
      { headline: "Coachella's promoter confirms headliner talks with a K-pop group for 2027", body: "It said the contract is in its final stage." },
    ),
    ex(
      { headline: "K팝 그룹, 2027년 월드투어 일정에서 코첼라 두 주말만 비워", body: "그 앞뒤로 미국 서부 공연이 잡혀 있다." },
      { headline: "K-pop group's 2027 world tour leaves only the two Coachella weekends open", body: "The dates around them are on the US West Coast." },
    ),
    ex(
      { headline: "K팝 그룹 북미 스타디움 공연 12회, 한 시간 만에 매진", body: "올해 북미에서 가장 빨리 팔린 투어다." },
      { headline: "K-pop group sells out 12 North American stadium shows in an hour", body: "It is the fastest-selling tour in the region this year." },
    ),
  ],
  "kr-constitutional-referendum-2027": [
    ex(
      { headline: "여야, 2027년 안에 개헌 국민투표를 하기로 합의", body: "두 당 원내대표가 합의문에 서명했다." },
      { headline: "Korea's ruling and opposition parties agree to hold a constitutional vote in 2027", body: "The floor leaders of both parties signed the agreement." },
    ),
    ex(
      { headline: "국회, 개헌특별위원회 구성안 241 대 32로 가결", body: "특위는 여섯 달 안에 개헌안을 내야 한다." },
      { headline: "National Assembly approves a special committee on the constitution, 241–32", body: "The committee must deliver a draft amendment within six months." },
    ),
    ex(
      { headline: "여론조사, 개헌 국민투표 찬성 71%", body: "모든 연령대에서 찬성이 절반을 넘었다." },
      { headline: "Poll: 71% of Koreans support a referendum on the constitution", body: "Support is above half in every age group." },
    ),
  ],
};

// 2026 마켓은 정산이 끝나 거래가 안 된다. 같은 질문의 2027 마켓(2026-12-15 에 만듦)이 같은 예시를 쓴다.
EXAMPLES["eth-above-10k-2027"] = EXAMPLES["eth-above-10k-2026"];

export function newsExamples(marketSlug: string | null, lang: Lang): Text[] {
  return (marketSlug ? EXAMPLES[marketSlug] ?? [] : []).map((x) => x[lang]);
}
