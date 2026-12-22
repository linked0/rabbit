import type { Txt } from "./std";

// Security 탭의 자세한 내용 (jay, 2026-12-22: "make the scenario table for security more detail by adding entity's mistakes and link to
// show popup of code or something and diagram"). 시나리오 id 마다 하나: 누가 무엇을 놓쳤나(표), 그림(순서도), 코드(틀린 것과 고친 것).
// 실수는 출처에 적힌 것만 쓴다. 코드는 생각을 보이려고 줄인 예이고 그 회사의 실제 코드가 아니다 — 팝업이 그렇게 말한다.
// **공개 페이지다.** 우리 쪽 상태는 적지 않는다.
export type JvMistake = { who: Txt; what: Txt };
// from 과 to 가 같으면 그 칸 안에서 일어난 일. bad = 공격이 통한 곳 · stop = 점검이 있으면 막히는 곳
export type JvFlowMsg = { from: number; to: number; text: Txt; kind: "plain" | "bad" | "stop" };
export type JvExhibit = {
  mistakes: JvMistake[];
  more?: { text: Txt; url: string }[];
  diagram: { lanes: Txt[]; msgs: JvFlowMsg[] };
  code: { note: Txt; bad: string; good: string };
};

const T = (ko: string, en: string): Txt => ({ ko, en });
const m = (from: number, to: number, kind: JvFlowMsg["kind"], ko: string, en: string): JvFlowMsg => ({ from, to, kind, text: { ko, en } });
const ATTACKER = T("공격자", "Attacker");

export const SECURITY_DETAIL: Record<string, JvExhibit> = {
  "sec-fake-interview": {
    mistakes: [
      { who: T("1Password 개발자", "1Password developer"), what: T("모르는 사람이 준 과제를 개인 컴퓨터에서 돌렸어요. 그 컴퓨터는 업무용 컴퓨터에 SSH로 들어갈 수 있었어요.", "Ran a stranger's task on a personal computer that could reach a work machine over SSH.") },
      { who: T("1Password", "1Password"), what: T("업무용 리눅스 컴퓨터에 필요한 보안 장치 일부가 빠져 있었어요. 배포 태그를 쓰면 승인 없이도 코드가 실제 서비스로 나갈 수 있었어요.", "The Linux work machine lacked some required security controls. Release tags let code reach the live service without the normal approval.") },
      { who: T("바이낸스", "Binance"), what: T("다른 개발자가 업무용 컴퓨터에서 과제를 돌렸고, 보안 프로그램이 알아채지 못했어요. 공격자는 다른 컴퓨터에서 배포 권한이 있는 토큰을 찾아 지갑 서명 서비스까지 갔어요.", "An engineer ran the task on a work computer, and the security tools didn't notice. On another machine the attackers found a token that could deploy, and used it to reach the wallet signing service.") },
    ],
    more: [{ text: T("OpenSourceMalware: 바이낸스 도난", "OpenSourceMalware: the Binance theft"), url: "https://opensourcemalware.com/blog/how-a-fake-job-interview-led-to-the-6-34-billion-binance-theft" }],
    diagram: {
      lanes: [ATTACKER, T("개발자", "Developer"), T("GitHub", "GitHub"), T("실제 서비스", "Live service")],
      msgs: [
        m(0, 1, "bad", "코딩 테스트를 보낸다", "Sends a coding test"),
        m(1, 1, "bad", "열쇠가 있는 컴퓨터에서 돌린다", "Runs it where the keys are"),
        m(0, 2, "bad", "훔친 토큰으로 들어간다", "Gets in with the stolen token"),
        m(2, 3, "bad", "배포 태그가 승인을 건너뛴다", "A release tag skips approval"),
        m(1, 1, "stop", "열쇠 없는 컨테이너에서만 돌린다", "Runs it only in a container with no keys"),
        m(2, 3, "stop", "다른 사람이 승인해야 나간다", "Nothing ships until a second person approves"),
      ],
    },
    code: {
      note: T("모르는 과제를 돌리는 두 가지 방법이에요. 아래쪽은 내 파일을 하나도 나누지 않고, 인터넷을 끊은 뒤에 돌려요.", "Two ways to run a stranger's task. The second shares none of your files and cuts the internet before running it."),
      bad: `cd coding-test
npm install    # install scripts run right away, as you
npm start      # can read ~/.ssh, .env and wallet files`,
      good: `docker create --name try -w /app node:22 sleep 900
docker cp ./coding-test/. try:/app
docker start try
docker exec try npm install --ignore-scripts
docker network disconnect bridge try   # no internet from here on
docker exec try npm start
docker rm -f try`,
    },
  },
  "sec-late-notice": {
    mistakes: [
      { who: T("텝스관리위원회", "TEPS committee"), what: T("12월 14일 자정쯤 시작된 유출을 17일 오후 3시쯤에야 알았어요. 유출은 16일 오전에 이미 끝나 있었어요.", "Learned at about 3 p.m. on December 17 of a leak that began around midnight on the 14th. It had already ended on the morning of the 16th.") },
      { who: T("아직 모르는 것", "Not known yet"), what: T("어떻게 들어왔는지는 우리가 읽은 기사에 나오지 않았어요. 기사 당시 관계 기관이 조사하고 있었어요.", "The report we read doesn't say how the attacker got in. The authorities were still investigating.") },
    ],
    diagram: {
      lanes: [ATTACKER, T("홈페이지", "Website"), T("운영하는 곳", "Operator"), T("회원", "Members")],
      msgs: [
        m(0, 1, "bad", "이틀 동안 회원 정보를 가져간다", "Takes member records for two days"),
        m(2, 2, "bad", "약 87시간 뒤에 안다", "Finds out about 87 hours in"),
        m(2, 3, "plain", "19일에 문자로 알린다", "Texts the members on the 19th"),
        m(1, 2, "stop", "읽는 양이 갑자기 늘면 몇 분 안에 알린다", "Alerts within minutes when reads jump"),
      ],
    },
    code: {
      note: T("기록만 남기는 것과 사람을 부르는 것의 차이예요. 텝스의 시스템이 아니라 우리가 만든 예예요.", "The difference between writing a log and calling a person. This is our own example, not TEPS's system."),
      bad: `log.info("member records read", { count });
// it is all in the log, and nobody is reading the log`,
      good: `const usual = await averagePerHour("member records read");
if (count > usual * 20) {
  await page(onDuty, \`Reads are \${Math.round(count / usual)}x normal\`);
}
// and once a month, trigger it on purpose and time it`,
    },
  },
  "sec-eighteen-seconds": {
    mistakes: [
      { who: T("속은 사람", "The person tricked"), what: T("아는 거래처에서 온 메일의 링크를 누르고 가짜 화면에서 로그인을 승인했어요. 진짜 로그인이 뒤에서 그대로 중계돼서 알아채기 어려웠어요.", "Clicked a link in an email from a known contact and approved the sign-in on a fake page. The real sign-in was being relayed behind it, so it was hard to spot.") },
      { who: T("속한 조직", "Their organisations"), what: T("중계될 수 있는 로그인 확인을 썼어요. 로그인 직후에 새 인증 앱을 등록하는 것도 막지 못했어요.", "Used a sign-in check that can be relayed, and didn't stop a new authenticator being added right after sign-in.") },
      { who: T("수습할 때의 함정", "The trap when cleaning up"), what: T("비밀번호만 바꾸면 공격자의 인증 앱은 그대로 남아요.", "Resetting only the password leaves the attacker's authenticator in place.") },
    ],
    diagram: {
      lanes: [ATTACKER, T("직원", "Employee"), T("진짜 로그인", "Real sign-in")],
      msgs: [
        m(0, 1, "bad", "가짜 로그인 화면을 보낸다", "Sends a fake sign-in page"),
        m(1, 0, "bad", "비밀번호를 넣고 승인한다", "Types the password and approves"),
        m(0, 2, "bad", "그대로 중계해 들어간다", "Relays it and gets in"),
        m(0, 2, "bad", "18초 만에 자기 인증 앱을 등록한다", "Adds its own authenticator within 18 seconds"),
        m(1, 1, "stop", "패스키는 가짜 주소에서 작동하지 않는다", "A passkey doesn't work on the fake address"),
        m(0, 2, "stop", "새 인증 앱은 믿는 기기에서만 등록된다", "A new authenticator needs a trusted device"),
      ],
    },
    code: {
      note: T("여섯 자리 숫자는 어디에 입력했는지 알 수 없어요. 패스키의 서명에는 사이트 주소가 들어 있어서, 가짜 주소에서 만든 서명은 버려져요.", "A six-digit code can't say where it was typed. A passkey's signature carries the site's address, so one made on a fake address is thrown away."),
      bad: `if (passwordOk && sixDigitCode === expected) signIn(user);
// the same code works when an attacker passes it on`,
      good: `const signed = JSON.parse(clientDataJSON);
if (signed.origin !== "https://login.example.com") reject();
if (signed.challenge !== challengeWeSent) reject();
if (!verifySignature(user.passkey, assertion)) reject();
signIn(user);`,
    },
  },
  "sec-forgotten-server": {
    mistakes: [
      { who: T("한컴위드", "Hancom With"), what: T("더는 쓰지 않는 외부 이메일 백업 서버를 데이터가 든 채로 켜 뒀어요.", "Left an outside email backup server running, with data on it, after it was no longer used.") },
      { who: T("한컴위드", "Hancom With"), what: T("처음에는 831건이라고 확인했고, 더 조사한 뒤 25,903건으로 늘었어요. 안 쓰는 서버는 무엇이 들어 있는지도 알기 어려워요.", "First confirmed 831 records, then 25,903 after a further check. It is hard to know what is on a server nobody uses.") },
    ],
    diagram: {
      lanes: [ATTACKER, T("안 쓰는 서버", "Unused server"), T("운영하는 곳", "Operator")],
      msgs: [
        m(2, 1, "plain", "쓰지 않게 됐지만 켜 둔다", "Stops using it but leaves it on"),
        m(0, 1, "bad", "11월 25~27일에 들어온다", "Gets in, November 25 to 27"),
        m(1, 0, "bad", "25,903건이 나간다", "25,903 records go out"),
        m(2, 1, "stop", "한 달에 한 번 찾아서 데이터까지 지운다", "Found once a month and removed, data included"),
      ],
    },
    code: {
      note: T("주인이 없거나 오래 안 쓴 서버를 매달 찾는 예예요.", "An example that looks for servers with no owner or no recent use, every month."),
      bad: `# servers.txt
mail-backup-old    # not used any more, delete later`,
      good: `for (const s of await listServers()) {
  if (!s.owner || daysSince(s.lastUsed) > 30) {
    await openTask(\`Remove \${s.name} and its data\`);
  }
}`,
    },
  },
  "sec-first-step": {
    mistakes: [
      { who: T("흔한 실수", "A common mistake"), what: T("감염된 그 컴퓨터에서 비밀번호를 바꿔요. 새 비밀번호도 공격자가 봐요.", "Changing passwords on the infected computer. The attacker sees the new ones too.") },
      { who: T("흔한 실수", "A common mistake"), what: T("비밀번호만 바꾸고 토큰, 열린 로그인, 새로 등록된 인증 앱은 그대로 둬요.", "Changing only the password, and leaving tokens, open sessions and newly added authenticators.") },
      { who: T("흔한 실수", "A common mistake"), what: T("증거가 사라질까 봐, 또는 부끄러워서 말을 늦게 해요. 그동안 공격자는 더 멀리 가요.", "Telling people late, out of worry or embarrassment. Meanwhile the attacker gets further.") },
    ],
    diagram: {
      lanes: [T("의심되는 컴퓨터", "Suspect computer"), T("나", "You"), T("깨끗한 기기", "Clean device"), T("계정 · 지갑", "Accounts · wallet")],
      msgs: [
        m(0, 3, "bad", "여기서 바꾸면 공격자도 본다", "Change it here and the attacker sees it"),
        m(1, 0, "stop", "인터넷을 끊는다", "Take it offline"),
        m(1, 2, "stop", "다른 기기로 옮긴다", "Move to another device"),
        m(2, 3, "stop", "토큰, 로그인, 인증 앱을 바꾼다", "Replace tokens, sessions and authenticators"),
        m(2, 3, "stop", "새 지갑으로 자금을 옮긴다", "Move funds to a new wallet"),
      ],
    },
    code: {
      note: T("종이 한 장이면 돼요. 순서가 중요해요.", "One sheet of paper is enough. The order is what matters."),
      bad: `1. Panic
2. Change the password on the same computer
3. Hope`,
      good: `1. Take the computer offline. Do not fix anything on it.
2. Pick up another device.
3. Tell the person in charge.
4. End every open session, then replace tokens and passwords.
5. Remove sign-in methods and devices you don't know.
6. If a wallet key was there, move funds to a NEW wallet.
7. Write down what you did, and when.`,
    },
  },
  "sec-drift": {
    mistakes: [
      { who: T("보안 위원 둘", "Two council members"), what: T("무엇에 서명하는지 모른 채 관리자 거래에 서명한 것으로 보여요. 피싱이나 헷갈리는 서명 요청 때문이었을 거예요.", "Appear to have signed admin transactions without knowing what they were, through phishing or misleading requests.") },
      { who: T("드리프트", "Drift"), what: T("다섯 가운데 둘만 서명하면 됐고, 기다리는 시간이 0이었어요. 관리자가 바뀌는 걸 보고 멈출 틈이 없었어요.", "Needed only two of five signatures, with no waiting period. Nobody had time to see the admin change and stop it.") },
      { who: T("드리프트", "Drift"), what: T("오래가는 논스를 쓴 서명은 만료되지 않아요. 3월 27일에 위원이 바뀌어 옛 서명이 무효가 됐는데도, 공격자는 새 서명을 다시 받아 냈어요.", "Signatures made with a durable nonce don't expire. A council change on March 27 cancelled the old ones, yet the attacker collected new ones.") },
    ],
    diagram: {
      lanes: [ATTACKER, T("보안 위원", "Council members"), T("드리프트", "Drift")],
      msgs: [
        m(0, 1, "bad", "평범해 보이는 서명을 부탁한다", "Asks for a harmless-looking signature"),
        m(1, 0, "bad", "만료 없는 서명 둘", "Two signatures that never expire"),
        m(0, 2, "bad", "4월 1일에 한꺼번에 쓴다", "Uses them together on April 1"),
        m(2, 2, "bad", "관리자가 바로 바뀐다", "The admin changes at once"),
        m(1, 0, "stop", "며칠 지난 서명은 무효", "A signature days old is no longer valid"),
        m(2, 2, "stop", "이틀 기다리는 동안 누군가 취소한다", "Someone cancels it during a two-day wait"),
      ],
    },
    code: {
      note: T("드리프트는 솔라나에 있지만, 여기서는 읽기 쉽게 솔리디티로 적었어요.", "Drift runs on Solana. The idea is shown in Solidity because more people read it."),
      bad: `function setAdmin(address next, bytes[] calldata sigs) external {
    require(validSigners(next, sigs) >= 2);
    admin = next;                 // at once, however old the signatures are
}`,
      good: `function proposeAdmin(address next, uint256 deadline, bytes[] calldata sigs) external {
    require(block.timestamp <= deadline, "expired");
    require(deadline <= block.timestamp + 1 days, "deadline too far");
    require(validSigners(next, deadline, nonce++, sigs) >= 3);
    pendingAdmin = next;
    readyAt = block.timestamp + 2 days;     // everyone can see it coming
}

function acceptAdmin() external {
    require(msg.sender == pendingAdmin && block.timestamp >= readyAt);
    admin = pendingAdmin;
    pendingAdmin = address(0);              // guardians may also cancel it
}`,
    },
  },
  "sec-resolv": {
    mistakes: [
      { who: T("리졸브", "Resolv"), what: T("얼마를 찍을지를 체인 밖의 서비스가 정했고, 그 서비스의 열쇠는 하나였어요. 여러 사람이 서명하는 지갑이 아니었어요.", "Let an off-chain service decide how much to mint, with a single key behind it instead of a wallet that needs several signers.") },
      { who: T("리졸브의 컨트랙트", "Resolv's contract"), what: T("받은 돈과 찍는 양이 맞는지 확인하지 않았고, 가장 많이 찍을 수 있는 양도 정해 두지 않았어요.", "Never checked the amount minted against the money received, and had no maximum.") },
      { who: T("감사의 범위", "The scope of the audits"), what: T("열여덟 번의 감사가 있었지만, 체인 밖의 그 서비스는 범위에 들어 있지 않았어요.", "There had been eighteen audits, but that off-chain service was outside their scope.") },
    ],
    more: [{ text: T("Halborn: 리졸브 해킹 설명", "Halborn: the Resolv hack explained"), url: "https://halborn.com/blog/post/explained-the-resolv-hack-march-2026" }],
    diagram: {
      lanes: [ATTACKER, T("클라우드의 열쇠", "Cloud key"), T("발행 컨트랙트", "Mint contract"), T("시장", "Market")],
      msgs: [
        m(0, 1, "bad", "발행 열쇠를 얻는다", "Gets the minting key"),
        m(0, 2, "plain", "10만~20만 달러를 넣는다", "Pays in $100,000 to $200,000"),
        m(1, 2, "bad", "8천만 개 발행을 승인한다", "Approves minting 80 million"),
        m(0, 3, "bad", "팔아서 약 2,500만 달러를 챙긴다", "Sells them for about $25 million"),
        m(2, 2, "stop", "받은 돈보다 많으면 거절한다", "Refuses more than was paid in"),
      ],
    },
    code: {
      note: T("열쇠를 도둑맞아도 컨트랙트가 마지막으로 막아야 해요.", "Even with a stolen key, the contract should be the last line of defence."),
      bad: `function completeSwap(uint256 id, uint256 mintAmount) external onlyService {
    require(mintAmount >= requests[id].minOut);   // a floor, but no ceiling
    usr.mint(requests[id].user, mintAmount);
}`,
      good: `function completeSwap(uint256 id, uint256 mintAmount) external onlyService {
    Request memory r = requests[id];
    delete requests[id];                                  // use it only once
    require(mintAmount >= r.minOut, "too little");
    uint256 fair = oracle.usdValue(r.token, r.paidIn);
    require(mintAmount <= fair * 101 / 100, "too much");  // at most 1% over
    mintedToday[block.timestamp / 1 days] += mintAmount;
    require(mintedToday[block.timestamp / 1 days] <= DAILY_CAP, "daily cap");
    usr.mint(r.user, mintAmount);
}`,
    },
  },
  "sec-balancer": {
    mistakes: [
      { who: T("밸런서 V2", "Balancer V2"), what: T("교환 경로 하나가 풀에 불리한 쪽으로 반올림했고, 그 코드가 몇 년 동안 그대로 있었어요.", "One swap path rounded against the pool, and the code stayed that way for years.") },
      { who: T("2021년의 경고", "The 2021 warning"), what: T("Trail of Bits가 다른 풀에서 비슷한 반올림 문제를 찾아 무작위 시험을 권했어요. 얼마나 위험한지는 '알 수 없음'으로 적혔어요.", "Trail of Bits found similar rounding in another pool type and advised fuzz testing. Its severity was marked \"undetermined\".") },
      { who: T("2022년의 감사", "The 2022 audit"), what: T("이번에 털린 종류의 풀을 검사했지만, 문제의 수학 코드는 범위에서 빠져 있었어요.", "Covered the kind of pool that was later drained, but the maths library was out of scope.") },
    ],
    diagram: {
      lanes: [ATTACKER, T("교환 계산", "Swap maths"), T("풀의 돈", "Pool funds")],
      msgs: [
        m(0, 2, "plain", "풀을 거의 비운다", "Nearly empties the pool"),
        m(0, 1, "bad", "아주 작은 교환을 한 묶음으로", "Many tiny swaps in one batch"),
        m(1, 2, "bad", "매번 조금씩 덜 받는다", "Each one charges slightly too little"),
        m(2, 0, "bad", "쌓인 차이를 빼 간다", "The sum of the errors is taken out"),
        m(1, 1, "stop", "내는 돈은 늘 올림", "What the trader pays always rounds up"),
        m(1, 1, "stop", "수천 번의 무작위 시험", "Thousands of random swaps in tests"),
      ],
    },
    code: {
      note: T("정수 나눗셈은 나머지를 버려요. 손님이 낼 돈을 계산할 때 버리면 풀이 손해를 봐요.", "Integer division drops the remainder. Drop it when working out what the trader owes, and the pool loses."),
      bad: `// how much the trader must pay for amountOut
uint256 owed = amountOut * rate / 1e18;        // rounds down
// 17 * 1.05 = 17.85, so 17 is charged`,
      good: `uint256 owed = (amountOut * rate + 1e18 - 1) / 1e18;   // rounds up: 18

// and a test that tries thousands of random tiny swaps
function testFuzz_poolNeverLoses(uint256 out, uint8 times) public {
    out = bound(out, 1, 100);
    uint256 before = pool.valuePerShare();
    for (uint256 i; i < times; i++) pool.swapGivenOut(out);
    assertGe(pool.valuePerShare(), before);
}`,
    },
  },
  "sec-cork": {
    mistakes: [
      { who: T("코크의 훅", "Cork's hook"), what: T("훅을 부른 쪽이 유니스왑의 PoolManager인지 확인하지 않았어요. 코크도 보고서에서 중요한 권한 확인이 빠져 있었다고 적었어요.", "Didn't check that Uniswap's PoolManager was the caller. Cork's own report says key authorization checks were missing.") },
      { who: T("코크", "Cork"), what: T("1월 30일에 쓴 유니스왑의 보조 코드에는 그 확인이 없었어요. 2월 6일에 유니스왑 쪽 코드에 확인이 더해졌지만, 코크가 쓰던 판에는 없었어요.", "Built on a Uniswap helper contract that lacked the check at launch on January 30. The check was added upstream on February 6, but not in the version Cork used.") },
      { who: T("가격 계산", "The pricing"), what: T("만기 직전에 거래가 적으면 거래 하나로 다음 가격이 크게 틀어질 수 있었어요.", "When few trades happened just before expiry, a single one could badly skew the next price.") },
    ],
    diagram: {
      lanes: [T("공격자의 컨트랙트", "Attacker's contract"), T("PoolManager", "PoolManager"), T("코크의 훅", "Cork's hook"), T("금고", "Vault")],
      msgs: [
        m(1, 2, "plain", "원래는 여기서만 부른다", "Normally the only caller"),
        m(0, 2, "bad", "가짜 정보로 직접 부른다", "Calls it directly with fake data"),
        m(2, 3, "bad", "믿고 토큰을 내준다", "Trusts it and releases tokens"),
        m(3, 0, "bad", "3,761 wstETH", "3,761 wstETH"),
        m(0, 2, "stop", "PoolManager가 아니면 거절", "Refused: not PoolManager"),
      ],
    },
    code: {
      note: T("onlyPoolManager 한 단어가 있고 없고의 차이예요.", "The difference is one word: onlyPoolManager."),
      bad: `function beforeSwap(address sender, PoolKey calldata key, SwapParams calldata p, bytes calldata data)
    external returns (bytes4, BeforeSwapDelta, uint24)
{
    _handle(sender, key, p, data);     // anyone can call this with any data
    ...
}`,
      good: `modifier onlyPoolManager() {
    require(msg.sender == address(poolManager), "not PoolManager");
    _;
}

function beforeSwap(address sender, PoolKey calldata key, SwapParams calldata p, bytes calldata data)
    external onlyPoolManager returns (bytes4, BeforeSwapDelta, uint24)
{
    _handle(sender, key, p, data);
    ...
}`,
    },
  },
  "sec-kiloex": {
    mistakes: [
      { who: T("킬로엑스의 전달자", "KiloEx's forwarder"), what: T("누구나 부를 수 있었고, '누구를 대신한다'는 말과 서명을 제대로 맞춰 보지 않았어요.", "Anyone could call it, and it didn't properly check the signature against the person it claimed to act for.") },
      { who: T("가격을 정하는 컨트랙트", "The price contracts"), what: T("믿는 전달자를 거쳤는지만 보고, 그 뒤에 있는 사람이 가격 담당인지는 묻지 않았어요.", "Checked only that the trusted forwarder was calling, never whether the person behind it was the price keeper.") },
    ],
    more: [{ text: T("Halborn: 킬로엑스 해킹 설명", "Halborn: the KiloEx hack explained"), url: "https://www.halborn.com/blog/post/explained-the-kiloex-hack-april-2025" }],
    diagram: {
      lanes: [ATTACKER, T("전달자", "Forwarder"), T("가격", "Price feed"), T("거래소의 돈", "Exchange funds")],
      msgs: [
        m(0, 1, "bad", "\"나는 가격 담당\"", "\"I'm the price keeper\""),
        m(1, 2, "bad", "ETH = 100달러", "ETH = $100"),
        m(0, 3, "plain", "싸게 산다", "Buys low"),
        m(1, 2, "bad", "ETH = 10,000달러", "ETH = $10,000"),
        m(3, 0, "bad", "비싸게 팔고 나간다", "Sells high and leaves"),
        m(1, 1, "stop", "서명한 사람이 다르면 거절", "Refused: the signer doesn't match"),
        m(2, 2, "stop", "한 번에 크게 바뀌면 멈춤", "A sudden jump stops trading"),
      ],
    },
    code: {
      note: T("전달자는 우체부예요. 편지를 가져왔다고 해서 편지 쓴 사람이 되는 건 아니에요.", "A forwarder is a mail carrier. Bringing the letter doesn't make it the author."),
      bad: `// in the price contract
function setPrice(uint256 price) external {
    require(msg.sender == trustedForwarder);   // who carried it, not who sent it
    ethPrice = price;
}`,
      good: `// in the forwarder
address signer = ECDSA.recover(hashOf(req), sig);
require(signer == req.from && req.nonce == nonces[req.from]++, "bad signature");

// in the price contract: _msgSender() is the verified req.from
function setPrice(uint256 price) external {
    require(_msgSender() == keeper, "not the keeper");
    require(price <= ethPrice * 110 / 100 && price >= ethPrice * 90 / 100, "jump");
    ethPrice = price;
}`,
    },
  },
  "sec-tornado": {
    mistakes: [
      { who: T("해시 회로 라이브러리", "The hash circuit library"), what: T("해시 결과를 적는 한 줄이 값을 넣기만 하고, 검증하는 쪽이 확인할 조건을 만들지 않았어요.", "The one line that sets the hash's output assigned a value but created no constraint for the verifier to check.") },
      { who: T("토네이도 캐시", "Tornado Cash"), what: T("그 라이브러리를 그대로 썼어요. 정직한 증명은 늘 맞게 나와서 보통 시험으로는 드러나지 않았어요.", "Used that library as it was. Honest proofs always came out right, so ordinary tests couldn't show the gap.") },
      { who: T("잘한 것", "What went right"), what: T("팀이 먼저 이 버그로 예금을 모두 옮겨 지키고, 고친 컨트랙트로 옮겼어요. 고친 것은 글자 두 개예요.", "The team used the bug first to move every deposit to safety, then moved users to a fixed contract. The fix was two characters.") },
    ],
    diagram: {
      lanes: [T("거짓말하는 사람", "Dishonest user"), T("회로", "Circuit"), T("검증 컨트랙트", "Verifier contract")],
      msgs: [
        m(0, 1, "bad", "해시 자리에 아무 값이나 넣는다", "Puts any value where the hash goes"),
        m(1, 2, "bad", "증명은 '맞음'으로 나온다", "The proof still checks out"),
        m(2, 0, "bad", "남의 예금을 내준다", "Pays out someone else's deposit"),
        m(1, 1, "stop", "<== 가 값과 조건을 함께 만든다", "<== sets the value and the constraint"),
        m(2, 0, "stop", "위조한 증명은 거절", "A forged proof is refused"),
      ],
    },
    code: {
      note: T("Circom 코드를 줄인 예예요. 당시 컴파일러는 =를 '값만 넣기'로 읽었고, 지금은 오류로 막아요.", "Shortened Circom. The compiler of the time read = as \"assign only\"; today it is a compile error."),
      bad: `signal output hash;
hash = lastRound.out;      // computed for the proof, never checked`,
      good: `signal output hash;
hash <== lastRound.out;    // computed AND checked by the verifier

// a test must try to cheat, not only to be honest
witness.hash = fakeHash;
expect(await verify(prove(witness))).toBe(false);`,
    },
  },
};
