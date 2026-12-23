import { m, T, type JvExhibits } from "../jayverse-exhibits";

// The green group: the local demos (jKRW, Bridge & Swap, Hook Trap, Combo Vault, Weekend Price), CRE and Tokyo Tap.
// A demo scenario that makes a failure happen uses that failure ("shown"); one where nothing fails says what could ("risk").
// The code is cut down from the demo's own check: the contracts in jayverse-token and the modules in lib/.

const TRADER = T("거래자", "Trader");
const WALLET = T("지갑", "Wallet");
const JK_USER = T("사용자", "User");
const JK_BANK = T("은행", "Bank");
const JK_ORACLE = T("오라클", "Oracle");
const JK_OPERATOR = T("운영자", "Operator");
const JK_CONTRACT = T("jKRW 컨트랙트", "jKRW contract");
const JK_SCREENING = T("AML 심사", "AML screening");
const JK_RELAYER = T("릴레이어", "Relayer");
const BR_USER = T("사용자", "User");
const BR_RELAY = T("중계", "Relay");
const BR_ROUTER_A = T("라우터 A", "Router A");
const BR_ROUTER_B = T("라우터 B", "Router B");
const BR_CHAIN_B = T("B 체인", "Chain B");
const BR_RECEIVER = T("수신 컨트랙트", "Receiving contract");
const BR_POOL = T("Uniswap 풀", "Uniswap pool");
const BR_OTHER = T("다른 발신 컨트랙트", "Another sender contract");
const CV_VAULT = T("볼트", "Vault");
const CV_BETTOR = T("베팅하는 사람", "Bettor");
const CV_MARKETS = T("시장", "Markets");
const CV_LP_FUNDS = T("LP의 자금", "LP's funds");
const CV_PRICING = T("가격 공식", "Price formula");
const WP_OFFICIAL = T("공식 가격 (JYSE)", "Official price (JYSE)");
const WP_TOKEN = T("토큰 시장", "Token market");
const WP_FUTURES = T("선물 시장", "Futures market");
const WP_LENDER = T("대출 기관", "Lender");
const WP_BORROWER = T("빌린 사람", "Borrower");
const WP_SELLER = T("매도자", "Seller");
const WP_INSTANT = T("‘토큰, 즉시’ 규칙", "The “Token, instant” rule");

const CR_DEV = T("개발자", "Developer");
const CR_SIM = T("시뮬레이션", "Simulation");
const CR_NODES = T("노드들", "Nodes");
const CR_RECEIVER = T("받는 컨트랙트", "Receiver contract");
const CR_BANK = T("은행 API", "Bank API");
const CR_FORWARDER = T("Forwarder 컨트랙트", "Forwarder");
const CR_FEED = T("준비금 피드 컨트랙트", "ReserveFeed contract");
const CR_MARKET = T("마켓 컨트랙트", "Market contract");
const CR_SPORTS = T("스포츠 API", "Sports API");
const CR_REVIEWER = T("확인하는 사람", "Reviewer");

export const EXHIBITS: JvExhibits = {
  // jKRW: lib/jkrw-*.ts and the JKRW, ReserveFeed and AuditAnchor contracts. The bank and its won are imaginary; the signatures are real.
  // Scenarios 1, 3 and 6 make nothing fail ("risk"); the other five stage a failure and the check that stops it ("shown").
  "jkrw-1": {
    kind: "risk",
    mistakes: [
      { who: JK_OPERATOR, what: T("발행 요청을 하나씩 손으로 승인해요. 잘못 누른 승인이나 들어오지 않은 원화에 대한 승인이 있으면, 컨트랙트가 직접 준비금을 보지 않는 한 뒷받침 없는 jKRW가 생겨요.", "Approves each mint request by hand. A mistaken approval, or one for won that never arrived, would mint jKRW that nothing backs, unless the contract checks the reserve itself.") },
      { who: T("준비금 피드", "The reserve feed"), what: T("컨트랙트가 은행에 대해 아는 것은 이 숫자뿐이에요. 아무 숫자나 올리는 오라클이나 새어 나간 은행 키 때문에 숫자가 틀리면, 뒷받침 없는 jKRW도 확인을 통과해요.", "Is all the contract knows about the bank. A wrong number there, from an oracle that posts anything or a leaked bank key, lets unbacked jKRW pass the check.") },
    ],
    diagram: {
      lanes: [JK_BANK, JK_ORACLE, JK_OPERATOR, JK_CONTRACT],
      msgs: [
        m(0, 0, "plain", "신탁 계좌에 ₩50,000이 들어온다", "₩50,000 goes into the trust account"),
        m(0, 1, "plain", "잔고와 그 시각에 서명한다", "Signs the balance and its time"),
        m(1, 3, "plain", "서명을 확인하고 피드에 올린다", "Checks the signature, posts the feed"),
        m(2, 3, "bad", "원화 없는 발행을 승인한다", "Approves a mint with no won behind it"),
        m(3, 3, "stop", "준비금을 넘으면 ReserveTooLow", "Over the reserve: ReserveTooLow"),
        m(3, 2, "stop", "여기서는 50,000이 들어가서 발행된다", "Here 50,000 fits, so it is minted"),
      ],
    },
    code: {
      note: T("jKRW의 mint를 두 가지로 쓴 거예요. 아래쪽은 준비금 피드를 읽고, 발행하면 jKRW가 신탁의 원화보다 많아지는 경우를 거절해요. 실제 코드는 피드가 얼마나 오래됐는지(2번 시나리오)와 발행 한도도 함께 봐요.", "Two versions of jKRW's mint. The second reads the reserve feed and refuses a mint that would leave more jKRW than won in trust; the real one also checks the feed's age (scenario 2) and the minter's limit."),
      bad: `function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
    // the operator approved it, so it is minted
    _mint(to, amount);
    emit Minted(msg.sender, to, amount);
}`,
      good: `function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
    (, int256 answer,,,) = reserveFeed.latestRoundData();   // won in trust, as the bank signed it
    uint256 reserve = answer > 0 ? uint256(answer) : 0;
    if (totalSupply() + amount > reserve) revert ReserveTooLow(reserve);
    _mint(to, amount);
    emit Minted(msg.sender, to, amount);
}`,
    },
  },
  "jkrw-2": {
    kind: "shown",
    mistakes: [
      { who: JK_BANK, what: T("멈춰서 새 확인서가 나오지 않아요. 데모는 한 시간을 기다릴 수 없어서 마지막 확인서의 시각을 61분 전으로 적어요.", "Stops, so no new statement comes. The demo can't wait an hour, so it dates the last statement 61 minutes back.") },
      { who: JK_OPERATOR, what: T("그래도 기다리던 발행 요청을 승인해요. 승인은 은행이 돌고 있는지 묻지 않고, 그걸 알아채는 것은 컨트랙트뿐이에요.", "Approves the waiting mint request anyway. The approval doesn't ask whether the bank is up; only the contract notices.") },
      { who: T("피드의 숫자", "The feed's number"), what: T("마지막 잔고를 그대로 보여 줘서 멀쩡해 보여요. 함께 적힌 시각, 곧 은행이 서명한 시각을 봐야 한 시간보다 오래됐다는 게 드러나요.", "Still shows the last balance, so it looks normal. Only the time beside it, when the bank signed, shows that it is more than an hour old.") },
    ],
    diagram: {
      lanes: [JK_BANK, JK_ORACLE, JK_OPERATOR, JK_CONTRACT],
      msgs: [
        m(0, 0, "bad", "멈춘다: 새 확인서가 없다", "Stops: no new statement"),
        m(1, 3, "plain", "61분 전에 서명된 잔고를 올린다", "Posts the balance signed 61 min ago"),
        m(2, 3, "bad", "기다리던 발행 요청을 승인한다", "Approves the waiting mint request"),
        m(3, 3, "stop", "한 시간 넘은 피드: StaleReserve", "Feed over an hour old: StaleReserve"),
        m(3, 2, "stop", "발행은 막히고 전송은 그대로 된다", "No mint; transfers still go through"),
      ],
    },
    code: {
      note: T("같은 mint를 두 가지로 쓴 거예요. 아래쪽은 피드가 언제 갱신됐는지도 읽어요. 그 시각은 은행이 서명한 시각이라, 은행이 한 시간 넘게 조용하면 발행이 멈춰요.", "Two versions of the same mint. The second also reads when the feed was updated, which is when the bank signed, so once the bank has been silent for an hour, minting stops."),
      bad: `function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
    (, int256 answer,,,) = reserveFeed.latestRoundData();   // the number, not its age
    uint256 reserve = answer > 0 ? uint256(answer) : 0;
    if (totalSupply() + amount > reserve) revert ReserveTooLow(reserve);
    _mint(to, amount);
}
// a bank that went quiet a week ago still covers this mint`,
      good: `uint256 public constant HEARTBEAT = 1 hours;

function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
    (, int256 answer,, uint256 updatedAt,) = reserveFeed.latestRoundData();
    if (updatedAt + HEARTBEAT < block.timestamp) revert StaleReserve(updatedAt);
    uint256 reserve = answer > 0 ? uint256(answer) : 0;
    if (totalSupply() + amount > reserve) revert ReserveTooLow(reserve);
    _mint(to, amount);
}
// transfers don't read the feed, so they carry on`,
    },
  },
  "jkrw-3": {
    kind: "risk",
    mistakes: [
      { who: JK_RELAYER, what: T("서명된 요청을 모두 받아서 언제 보낼지 스스로 정해요. 묵혀 둔 요청을 몇 시간이나 며칠 뒤, 사용자가 잊었을 때 보낼 수도 있어요.", "Receives every signed request and decides when to send it. One it held back could be sent hours or days later, when the user no longer expects it.") },
      { who: JK_USER, what: T("트랜잭션도 가스도 없이 서명만 해서 별일 아닌 것처럼 느껴져요. 하지만 그 서명을 컨트랙트에 보내기만 하면 누구든 jKRW를 옮길 수 있어요.", "Signs without sending a transaction or paying gas, so it feels like nothing. Yet anyone who sends that signature to the contract moves the jKRW.") },
      { who: T("끝이 없는 서명", "A signature with no end"), what: T("누군가 쓸 때까지 계속 유효해요. 데모의 지갑은 한 시간짜리로 서명하고, 릴레이어와 컨트랙트가 둘 다 그 한 시간을 확인해요.", "Stays good until someone uses it. The demo's wallet signs for one hour, and the relayer and the contract both check that hour.") },
    ],
    diagram: {
      lanes: [JK_USER, JK_SCREENING, JK_RELAYER, JK_CONTRACT],
      msgs: [
        m(0, 1, "plain", "₩50,000에 서명한다: 한 시간 유효", "Signs ₩50,000, good for one hour"),
        m(1, 2, "plain", "걸리는 규칙이 없다: ALLOW", "No rule matches: ALLOW"),
        m(2, 3, "plain", "대신 보내고 가스를 낸다", "Sends it and pays the gas"),
        m(2, 2, "bad", "요청을 며칠씩 쥐고 있을 수 있다", "Could sit on a request for days"),
        m(2, 3, "bad", "사용자가 잊은 뒤에 보낸다", "Sends it after the user moved on"),
        m(2, 2, "stop", "한 시간이 지났다: WindowClosed", "Past the hour: WindowClosed"),
        m(3, 3, "stop", "컨트랙트도 거절: AuthorizationExpired", "The contract too: AuthorizationExpired"),
      ],
    },
    code: {
      note: T("지갑이 서명할 내용을 만드는 두 방법이에요. 아래쪽은 서명하고 한 시간 뒤에 끝나고, 그 뒤로는 릴레이어도 컨트랙트도 거절해요.", "Two ways to build what the wallet signs. The second ends one hour after signing, and after that both the relayer and the contract refuse it."),
      bad: `const authorization: Authorization = {
  from, to, value: amount * WON,
  validAfter: 0n,
  validBefore: 2n ** 256n - 1n,   // never ends
  nonce: toHex(randomBytes(32)),
};
// good whenever someone sends it: tomorrow or next year`,
      good: `const authorization: Authorization = {
  from, to, value: amount * WON,
  validAfter: 0n,
  validBefore: BigInt((await present()) + 3600),   // one hour, by the chain's clock
  nonce: toHex(randomBytes(32)),
};

// the relayer, before it spends any gas
if (now <= a.validAfter || now >= a.validBefore) return "WindowClosed";
// the contract, if it is sent anyway
if (block.timestamp >= validBefore) revert AuthorizationExpired();`,
    },
  },
  "jkrw-4": {
    kind: "shown",
    mistakes: [
      { who: T("요청을 넘긴 쪽", "Whoever passed the request on"), what: T("₩50,000짜리 서명에 ₩500,000을 요청하는 내용을 붙여 보내요. 서명한 금액의 열 배예요.", "Sends the ₩50,000 signature with a request for ₩500,000, ten times what was signed.") },
      { who: JK_SCREENING, what: T("서명은 보지 않아요. 그건 릴레이어의 일이에요. 요청대로 ₩500,000을 심사하고, 걸리는 규칙이 없으니 ALLOW로 답해요.", "Doesn't check signatures; that's the relayer's job. It screens the ₩500,000 as asked, finds no rule that matches, and answers ALLOW.") },
    ],
    diagram: {
      lanes: [JK_USER, JK_SCREENING, JK_RELAYER, JK_CONTRACT],
      msgs: [
        m(0, 1, "plain", "₩50,000에 서명한다", "Signs for ₩50,000"),
        m(0, 1, "bad", "₩500,000을 요청하며 도착한다", "Arrives asking for ₩500,000"),
        m(1, 2, "bad", "서명은 안 보고 ALLOW", "Skips the signature: ALLOW"),
        m(2, 2, "stop", "₩500,000으로 서명자를 되찾는다", "Recovers the signer for ₩500,000"),
        m(2, 2, "stop", "보낸 사람이 아니다: SignatureMismatch", "Not the sender: SignatureMismatch"),
        m(2, 3, "stop", "아무것도 안 보낸다: 논스도 그대로", "Sends nothing; the nonce stays unused"),
      ],
    },
    code: {
      note: T("두 쪽 모두 릴레이어의 실제 확인을 써요. 다른 것은 지갑이 서명하는 내용이에요. 금액이 서명한 여섯 값에 들어 있으면 ₩500,000 요청에서는 다른 주소가 나와서 거절돼요.", "Both use the relayer's real check. What differs is what the wallet signs: with the amount among the six signed values, a request for ₩500,000 recovers another address and is refused."),
      bad: `// what the wallet signs: everything but the amount
TransferWithAuthorization: [
  { name: "from", type: "address" }, { name: "to", type: "address" },
  { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" },
],

// the same check now passes for 50,000 and 500,000 alike
const signer = await recoverTypedDataAddress({ ...authorizationData(jkrw, a), signature }).catch(() => null);
if (signer !== a.from) return "SignatureMismatch";`,
      good: `// what the wallet signs: all six values
TransferWithAuthorization: [
  { name: "from", type: "address" }, { name: "to", type: "address" }, { name: "value", type: "uint256" },
  { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" },
],

// the relayer recovers the signer from the request as it arrived
const signer = await recoverTypedDataAddress({ ...authorizationData(jkrw, a), signature }).catch(() => null);
if (signer !== a.from) return "SignatureMismatch";   // one value changed: another address`,
    },
  },
  "jkrw-5": {
    kind: "shown",
    mistakes: [
      { who: JK_USER, what: T("가상의 제재 명단에 있는 주소로 ₩50,000을 보내겠다고 서명해요. 서명에는 비용이 들지 않고, 지갑은 명단을 몰라요.", "Signs a ₩50,000 transfer to an address on the imaginary sanctions list. Signing costs nothing, and the wallet doesn't know the list.") },
      { who: T("보내는 쪽만 보는 심사", "Screening the sender alone"), what: T("그대로 통과시켰을 거예요. 보내는 사람은 400일 전부터 알던 주소이고 명단에 없어요. 명단에 있는 것은 받는 쪽뿐이에요.", "Would let it through. The sender has been known for 400 days and isn't on the list; only the recipient is.") },
      { who: JK_CONTRACT, what: T("제재 명단은 심사가 쓰는 체인 밖 데이터베이스에 있어서 컨트랙트는 몰라요. 체인에서 막히는 것은 동결된 주소뿐이라, 여기서는 심사가 유일한 관문이에요.", "Doesn't know the sanctions list, which the screening keeps off chain. On chain only a frozen address is stopped, so here the screening is the only stop.") },
    ],
    diagram: {
      lanes: [JK_USER, JK_SCREENING, JK_RELAYER, JK_CONTRACT],
      msgs: [
        m(0, 1, "bad", "명단에 있는 주소로 ₩50,000에 서명", "Signs ₩50,000 to a listed address"),
        m(1, 1, "plain", "보내는 쪽은 깨끗하다: 400일, 명단 밖", "The sender is clean: 400 days, unlisted"),
        m(1, 1, "stop", "받는 쪽도 명단에서 찾는다: 있다", "Looks up the recipient too: listed"),
        m(1, 0, "stop", "DENY: 잔고도 가스도 그대로", "DENY: no balance moves, no gas spent"),
        m(1, 2, "stop", "릴레이어는 불리지 않는다", "The relayer is never called"),
      ],
    },
    code: {
      note: T("심사가 명단을 찾는 부분을 두 가지로 쓴 거예요. 아래쪽은 보내는 쪽과 받는 쪽을 모두 찾고, 걸리면 screen()이 가장 먼저 보는 규칙에서 DENY가 나와요.", "The screening's lookup, written two ways. The second looks up both ends of the transfer, and a match is the first rule screen() checks."),
      bad: `// the sender alone is looked up
const listed = await prisma.jkrwSanction.count({ where: { address: a.from } });
const { verdict, rule } = screen({ amount, sanctioned: listed > 0, frozen, ageMs: ageOf(a.from), sentLately });
// the sender isn't listed, so this comes back ALLOW and the relayer sends it`,
      good: `// both ends of the transfer are looked up
const listed = await prisma.jkrwSanction.count({ where: { address: { in: [a.from, a.to] } } });
const { verdict, rule } = screen({ amount, sanctioned: listed > 0, frozen, ageMs: ageOf(a.from), sentLately });

// in screen(): the first rule, before the amount or the history
if (f.sanctioned) return { verdict: "DENY", rule: "sanctioned" };
// and transfer() hands only ALLOW to the relayer`,
    },
  },
  "jkrw-6": {
    kind: "risk",
    mistakes: [
      { who: T("규칙", "The rules"), what: T("한 번에 한 건씩만 봐요. 안 지 하루가 넘은 주소는 ₩9,999,999씩 몇 번이고 보내도 검토로 가지 않아요. 10분에 5건 넘게 보내서 잡히는 것도 새 주소뿐이에요.", "Look at one transfer at a time. An address known for more than a day can send ₩9,999,999 again and again with no review; only a new address is held for more than 5 transfers in 10 minutes.") },
      { who: JK_OPERATOR, what: T("혼자 허용해요. 데모에서는 이유를 묻지 않고 두 번째 사람도 없이, 허용 한 번이면 ₩10,000,000이 나가요.", "Allows it alone. In the demo a single ALLOW sends ₩10,000,000: no reason is asked, and no second person.") },
      { who: T("나중에 알리는 심사", "A screening that only flags"), what: T("먼저 보내고 표시만 남겨요. 사람이 읽을 때쯤이면 돈은 이미 옮겨졌어요.", "Sends first and leaves a note. By the time a person reads it, the money has already moved.") },
    ],
    diagram: {
      lanes: [JK_USER, JK_SCREENING, JK_OPERATOR, JK_RELAYER],
      msgs: [
        m(0, 1, "plain", "₩10,000,000에 서명한다", "Signs ₩10,000,000"),
        m(1, 1, "plain", "₩10,000,000 이상: REVIEW", "₩10,000,000 or more: REVIEW"),
        m(1, 3, "bad", "먼저 보내고 표시만 남긴다", "Sends first, flags it for later"),
        m(2, 2, "bad", "돈이 옮겨진 뒤에야 읽는다", "Reads it after the money moved"),
        m(1, 1, "stop", "WAITING으로 둔다: 아무것도 안 보낸다", "Kept WAITING: nothing is sent"),
        m(2, 1, "stop", "운영자가 콘솔에서 허용한다", "The operator allows it in the console"),
        m(1, 3, "stop", "그때서야 릴레이어가 보낸다", "Only then does the relayer send it"),
      ],
    },
    code: {
      note: T("REVIEW를 다루는 두 방법이에요. 아래쪽은 전송을 WAITING으로 두고, 운영자의 허용이 와야 릴레이어에게 넘겨요.", "Two ways to handle a REVIEW. The second keeps the transfer WAITING and hands it to the relayer only when the operator's ALLOW comes in."),
      bad: `const t = await screenTransfer(a, signature);
const done = await forward(t);                            // sent, whatever the verdict
if (t.verdict === "REVIEW") await notifyOperator(done);   // a person looks afterwards
return done;`,
      good: `// in screen(): LARGE is 10_000_000n won
if (f.amount >= LARGE) return { verdict: "REVIEW", rule: "large" };

// in transfer(): a REVIEW stays WAITING; only ALLOW goes on now
const t = await screenTransfer(a, signature);
return t.verdict === "ALLOW" ? forward(t) : t;

// later, the operator's answer from the console
export async function decide(id: string, allow: boolean) {
  const t = await decideReview(id, allow);   // only a REVIEW still WAITING
  if (allow) await forward(t);
}`,
    },
  },
  "jkrw-7": {
    kind: "shown",
    mistakes: [
      { who: T("사용자의 앱", "The user's app"), what: T("단추를 두 번 누른 것처럼, 서명한 요청을 한 번 더 보내요.", "Sends the same signed request a second time, as after a double click.") },
      { who: JK_SCREENING, what: T("논스는 보지 않아요. 두 번째 요청을 새 전송으로 적고 다시 ALLOW로 답해요.", "Doesn't look at nonces. It records the second request as a new transfer and answers ALLOW again.") },
    ],
    diagram: {
      lanes: [JK_USER, JK_SCREENING, JK_RELAYER, JK_CONTRACT],
      msgs: [
        m(0, 1, "plain", "서명한 ₩50,000 요청을 보낸다", "Sends a signed ₩50,000 request"),
        m(2, 3, "plain", "전송: 컨트랙트가 논스를 썼다고 적는다", "Sent; the contract marks the nonce used"),
        m(0, 1, "bad", "같은 서명을 한 번 더: 두 번 누름", "The same signature again: double click"),
        m(1, 2, "bad", "새 요청으로 보고 다시 ALLOW", "Screened as new: ALLOW again"),
        m(2, 3, "stop", "체인에 묻는다: 이 논스를 썼나?", "Asks the chain: nonce used?"),
        m(2, 0, "stop", "NonceUsed: 준호는 한 번만 받았다", "NonceUsed: Junho was paid once"),
      ],
    },
    code: {
      note: T("jKRW의 서명 확인을 논스 표시가 없을 때와 있을 때로 쓴 거예요. 아래쪽은 쓴 논스를 체인에 적고, 릴레이어도 보내기 전에 그 표시를 읽어요.", "jKRW's signature check without and with the nonce mark. The second records each used nonce on chain, and the relayer reads that same mark before it sends."),
      bad: `// inside transferWithAuthorization
bytes32 digest =
    _hashTypedDataV4(keccak256(abi.encode(typehash, from, to, value, validAfter, validBefore, nonce)));
if (!SignatureChecker.isValidSignatureNow(from, digest, signature)) revert InvalidSignature();
_transfer(from, to, value);
// nothing remembers the nonce, so the same signature pays again`,
      good: `// inside _useAuthorization: nonces are random 32 bytes, each good once
if (_authorizationStates[from][nonce]) revert AuthorizationUsedOrCanceled();
bytes32 digest =
    _hashTypedDataV4(keccak256(abi.encode(typehash, from, to, value, validAfter, validBefore, nonce)));
if (!SignatureChecker.isValidSignatureNow(from, digest, signature)) revert InvalidSignature();
_authorizationStates[from][nonce] = true;

// the relayer (TypeScript) reads the same mark before it sends
if (await publicOf(RPC_URL).readContract({ address: jkrw, abi: JKRW, functionName: "authorizationState", args: [a.from, a.nonce] }))
  return "NonceUsed";`,
    },
  },
  "jkrw-8": {
    kind: "shown",
    mistakes: [
      { who: T("데이터베이스를 고칠 수 있는 사람", "Whoever can edit the database"), what: T("발행 기록 하나의 금액을 999,999,999로 바꾸고, 그 기록의 해시 칸은 그대로 둬요.", "Changes the amount in one mint record to 999,999,999 and leaves the record's hash fields as they were.") },
      { who: T("연결만 보는 검증", "Checking the links alone"), what: T("아무것도 찾지 못해요. 기록마다 앞 기록에 저장된 해시를 그대로 갖고 있어서 사슬은 멀쩡해 보여요.", "Finds nothing. Every record still holds the stored hash of the one before it, so the chain of links looks whole.") },
      { who: T("뒤의 해시를 모두 다시 쓰기", "Rewriting every hash after it"), what: T("같은 사람이라면 그것도 할 수 있어요. 손댈 수 없는 것은 발행과 동결 때마다, 그리고 적어도 하루에 한 번 체인에 올리는 마지막 해시뿐이에요.", "Is open to the same person. Only the last hash, put on chain at every mint and freeze and at least once a day, is out of their reach.") },
    ],
    diagram: {
      lanes: [T("DB를 고칠 수 있는 사람", "Someone with DB access"), T("감사 기록", "Audit log"), T("검증", "Verify"), T("체인", "Chain")],
      msgs: [
        m(1, 3, "plain", "마지막 해시를 체인에 올려 둔다", "The last hash is kept on chain"),
        m(0, 1, "bad", "발행 금액을 999,999,999로 고친다", "Edits a mint amount to 999,999,999"),
        m(1, 2, "bad", "저장된 해시끼리는 그대로 이어진다", "The stored hashes still link up"),
        m(2, 2, "stop", "#1부터 해시를 다시 계산한다", "Recomputes every hash from #1"),
        m(2, 0, "stop", "고친 기록에서 실패: changed", "Fails at the edited record: changed"),
      ],
    },
    code: {
      note: T("감사 기록의 검증을 두 가지로 쓴 거예요. 아래쪽은 기록 옆에 저장된 해시를 믿지 않고, 기록의 내용으로 해시를 다시 계산해요.", "The audit log's verify, written two ways. The second recomputes each record's hash from its contents instead of trusting the hash stored beside it."),
      bad: `let prev = { seq: 0, hash: zeroHash as string };
for (const r of records) {
  if (r.seq !== prev.seq + 1) return { ok: false, at: prev.seq + 1, why: "missing" };
  if (r.prevHash !== prev.hash) return { ok: false, at: r.seq, why: "changed" };   // the links only
  prev = r;
}
return { ok: true };`,
      good: `// auditHash(r) = keccak256(prevHash + canonical JSON of seq, at, actor, action, payload)
let prev = { seq: 0, hash: zeroHash as string };
for (const r of records) {
  if (r.seq !== prev.seq + 1) return { ok: false, at: prev.seq + 1, why: "missing" };
  if (r.prevHash !== prev.hash || r.hash !== auditHash(r)) return { ok: false, at: r.seq, why: "changed" };
  prev = r;
}
return { ok: true };`,
    },
  },
  // Bridge & Swap: lib/bridge-*.ts and the bridge-demo contracts. Every scenario sends 100 jUSD from chain A to chain B.
  "bridge-swap-1": {
    kind: "risk",
    mistakes: [
      { who: BR_USER, what: T("최소로 받을 WETH를 정해요. 0으로 두면 B 체인의 스왑은 보낼 때 본 가격이 아니라, 메시지가 도착한 순간 풀의 가격을 그대로 받아들여요.", "Picks the least WETH to accept. Leave it at 0, and the swap on chain B takes the pool's price when the message lands, not the price seen when sending.") },
      { who: BR_RELAY, what: T("메시지가 언제 도착할지를 정해요. 이 데모에서는 몇 초지만, 진짜 네트워크에서는 보낸 체인의 블록이 확정된 뒤 몇 분이 걸리고, 그사이 풀의 가격이 움직일 수 있어요.", "Decides when the message lands. Here that takes seconds; on a real network it takes minutes, once the sending chain is final, and the pool's price can move meanwhile.") },
      { who: BR_RECEIVER, what: T("도착하자마자 바꾸고, 따로 가격 한도를 두지 않아요(sqrtPriceLimitX96이 0이에요). 나쁜 가격을 막을 수 있는 숫자는 사용자의 최소 수량 하나뿐이에요.", "Swaps on arrival with no price limit of its own (sqrtPriceLimitX96 is 0). The user's minimum is the only number that can stop a bad price.") },
    ],
    diagram: {
      lanes: [BR_USER, BR_ROUTER_A, BR_RELAY, BR_CHAIN_B],
      msgs: [
        m(0, 1, "plain", "100 jUSD와 최소 WETH를 보낸다", "Sends 100 jUSD and a minimum WETH"),
        m(1, 2, "plain", "잠그고 B로 갈 메시지를 남긴다", "Locks it, leaves a message for B"),
        m(2, 3, "plain", "나른다: 라우터 B가 100 jUSD 발행", "Carries it: router B mints 100 jUSD"),
        m(3, 3, "bad", "최소가 0이면 어떤 가격에도 바꾼다", "Minimum 0: swaps at any price"),
        m(0, 0, "stop", "풀의 지금 가격보다 1% 낮게 최소를 정한다", "Minimum set 1% under the pool price"),
        m(3, 0, "stop", "그보다 적으면 바꾸지 않고 jUSD로 준다", "Below it: no swap, jUSD instead"),
      ],
    },
    code: {
      note: T("데모가 보내기 전에 최소 수량을 정하는 방법이에요. 풀이 지금 줄 양에서 수수료 0.3%를 빼고 다시 1%를 뺀 값이고, 수신 컨트랙트가 이것을 Uniswap에 넘기니 더 나쁜 가격으로는 바뀌지 않아요.", "This is how the demo sets the minimum before sending: what the pool would give right now after its 0.3% fee, less 1%. The receiver passes it to Uniswap, so a worse price can't go through."),
      bad: `// any amount of WETH will do
const id = await send(d, AMOUNT, 0n);
await relayOne(d, id);   // the swap takes the pool's price when the message lands`,
      good: `// what the pool would give right now, less its 0.3% fee (jUSD is token0, WETH token1)
async function wethFor(d: Bridge, amount: bigint): Promise<bigint> {
  const [sqrtPrice] = await publicOf(d.b.url).readContract({ address: d.b.pool, abi: POOL, functionName: "slot0" });
  return (amount * sqrtPrice * sqrtPrice * 997n) / 1000n / (1n << 192n);
}

const min = ((await wethFor(d, AMOUNT)) * 99n) / 100n;   // 1% below that
const id = await send(d, AMOUNT, min);   // the receiver hands min to Uniswap as amountOutMinimum
await relayOne(d, id);`,
    },
  },
  "bridge-swap-2": {
    kind: "shown",
    mistakes: [
      { who: BR_RELAY, what: T("꺼져 있어요. 라우터 A는 이미 100 jUSD를 잠갔지만, 중계가 다시 돌기 전까지 B 체인에는 아무것도 닿지 않아요. 이 데모에서는 중계 하나가 모든 메시지를 날라요.", "Is off. Router A has already locked the 100 jUSD, but nothing reaches chain B until the relay runs again. In this demo one relay carries every message.") },
      { who: BR_USER, what: T("중계가 꺼져 있는 동안 A에서는 jUSD가 빠져나갔고 B에서는 WETH를 받지 못했어요. 두 라우터 어디에도 보내기를 취소하는 기능은 없어요.", "For as long as the relay is off, the jUSD is gone on A and no WETH has come on B. Neither router has a way to cancel the send.") },
      { who: T("최소 수량", "The minimum"), what: T("보낼 때의 가격으로 정해 두었어요. 기다리는 사이 가격이 1%쯤 넘게 불리해지면, 메시지가 늦게 도착했을 때 WETH 대신 jUSD를 받게 돼요.", "Was set from the price at sending. If the price moves against the user by more than about 1% while the message waits, the user gets jUSD instead of WETH when it finally lands.") },
    ],
    diagram: {
      lanes: [BR_USER, BR_ROUTER_A, BR_RELAY, BR_ROUTER_B],
      msgs: [
        m(0, 1, "plain", "100 jUSD를 보낸다", "Sends 100 jUSD"),
        m(1, 1, "plain", "잠그고 MessageSent를 남긴다", "Locks it, records MessageSent"),
        m(2, 2, "bad", "중계가 꺼져 있다: 메시지가 기다린다", "Relay off: the message waits"),
        m(3, 0, "bad", "1초 뒤에도 B에는 아무것도 없다", "A second on, nothing on B yet"),
        m(2, 1, "stop", "다시 돌면 A의 MessageSent를 읽는다", "Back on, it reads A's MessageSent"),
        m(2, 3, "stop", "B가 아직 못 본 id만 나른다", "Carries only ids B hasn't seen"),
        m(3, 0, "stop", "늦게 전달되고, 스왑은 그때 된다", "Delivered late; the swap happens then"),
      ],
    },
    code: {
      note: T("중계를 짜는 두 방법이에요. 아래쪽은 자기 목록을 두지 않고, 돌 때마다 A가 보낸 것과 B가 이미 본 것을 읽어서, 멈췄다가 다시 떠도 기다리던 메시지를 찾아요.", "Two ways to write the relay. The second keeps no list of its own: each run reads what chain A sent and what chain B has already seen, so after a stop or a restart it still finds the waiting message."),
      bad: `const queue: Message[] = [];   // kept in the relay's memory
onMessageSent((m) => queue.push(m));

async function relayAll(d: Bridge) {
  for (const m of queue.splice(0)) await deliver(d, m);
}
// stopped or restarted, the relay forgets what was waiting`,
      good: `// reads both chains every time, and remembers nothing itself
async function relayAll(d: Bridge): Promise<Hex[]> {
  const seen = new Set((await routerLogs(d)).map((l) => l.args.id));   // already on B
  const carried: Hex[] = [];
  for (const { args } of await sentLogs(d)) {   // everything sent on A
    if (!seen.has(args.id) && (await carry(d, args.message))) carried.push(args.id);
  }
  return carried;
}`,
    },
  },
  "bridge-swap-3": {
    kind: "shown",
    mistakes: [
      { who: BR_RELAY, what: T("똑같은 메시지를 한 번 더 건네요. 이 시나리오는 일부러 그러지만, 일하다가 다시 뜬 중계나 동시에 도는 중계 두 개도 모르고 그럴 수 있어요.", "Hands over the very same message again. The scenario does it on purpose; a relay restarted mid-job, or two relays running at once, could do it by accident.") },
      { who: BR_ROUTER_B, what: T("메시지만 보고 전달한다면 100 jUSD를 또 발행하고 WETH도 또 줄 거예요. 그래서 수신 컨트랙트를 부르기 전에 id를 Delivered로 적어 두고, 두 번째 것은 거절해요.", "Going by the message alone, it would mint another 100 jUSD and pay WETH again. So it records the id as Delivered before calling the receiver, and refuses the second copy.") },
      { who: T("실패한 메시지", "A failed message"), what: T("이 검사에 걸리지 않아요. 라우터 B는 실패한 메시지를 다시 전달하게 두는데, 실패할 때 발행이 이미 취소됐기 때문에 괜찮아요.", "Isn't caught by this check. Router B lets a failed message be delivered again, which is safe because its mint was undone when it failed.") },
    ],
    diagram: {
      lanes: [BR_RELAY, BR_ROUTER_B, BR_RECEIVER],
      msgs: [
        m(0, 1, "plain", "메시지를 한 번 전달한다", "Delivers the message once"),
        m(1, 2, "plain", "100 jUSD를 발행하고 스왑까지 끝난다", "Mints 100 jUSD; the swap is done"),
        m(0, 1, "bad", "똑같은 메시지를 다시 건넨다", "Hands over the same message again"),
        m(1, 2, "bad", "기록이 없다면 또 발행할 것이다", "Without a record it would mint again"),
        m(1, 1, "stop", "id를 찾아본다: 이미 Delivered", "Looks up the id: already Delivered"),
        m(1, 0, "stop", "AlreadyDelivered로 되돌린다", "Reverts with AlreadyDelivered"),
      ],
    },
    code: {
      note: T("라우터 B의 deliver를 id 기록 없이, 그리고 기록과 함께 쓴 거예요. 같은 메시지의 두 번째 것은 아무것도 발행하기 전에 거절되고, 실패한 메시지는 다시 해 볼 수 있게 Failed로 돌려놓아요.", "Router B's deliver, without and with a record of each id. A second copy is refused before anything is minted, and a failed message is set to Failed so it can be tried again."),
      bad: `function deliver(Message calldata m) external {
    if (msg.sender != relay) revert OnlyTheRelay();
    // no record of which ids were delivered
    try this.execute{gas: m.gasLimit}(m) {
        emit MessageDelivered(m.id, m.amount);   // a second copy mints again
    } catch (bytes memory reason) {
        emit MessageFailed(m.id, reason);
    }
}`,
      good: `function deliver(Message calldata m) external {
    if (msg.sender != relay) revert OnlyTheRelay();
    if (statusOf[m.id] == Status.Delivered) revert AlreadyDelivered(m.id);
    statusOf[m.id] = Status.Delivered;   // recorded before the receiver is called
    try this.execute{gas: m.gasLimit}(m) {
        emit MessageDelivered(m.id, m.amount);
    } catch (bytes memory reason) {
        statusOf[m.id] = Status.Failed;   // the mint was undone; it may be tried again
        emit MessageFailed(m.id, reason);
    }
}`,
    },
  },
  "bridge-swap-4": {
    kind: "shown",
    mistakes: [
      { who: BR_OTHER, what: T("같은 발신 컨트랙트를 수신 컨트랙트가 모르는 주소에 하나 더 배포한 거예요. 라우터 A로 100 jUSD를 보내면, 라우터 A는 누가 불렀는지 가리지 않고 잠그고 메시지를 남겨요.", "Is the same sender contract, deployed again at an address the receiver doesn't know. It sends 100 jUSD through router A, which locks it and records a message without asking who called.") },
      { who: BR_RELAY, what: T("가리지 않아요. A에서 보이는 메시지는 모두 나르고, 라우터 B는 이 메시지에도 100 jUSD를 발행해요. 수신 컨트랙트가 거절해야 발행이 되돌려져요.", "Doesn't judge. It carries every message it finds on chain A, and router B mints 100 jUSD for this one too. Only the receiver's refusal undoes the mint.") },
      { who: T("데모", "The demo"), what: T("돌려줄 길이 없어요. 메시지는 실패로 남고, 중계는 그 뒤로 실패한 메시지를 건너뛰고, 100 jUSD는 A 체인에 잠긴 채로 있어요.", "Has no way back. The message stays failed, the relay skips failed messages from then on, and the 100 jUSD stays locked on chain A.") },
    ],
    diagram: {
      lanes: [BR_OTHER, BR_ROUTER_A, BR_RELAY, T("라우터 B와 수신 컨트랙트", "Router B and receiver")],
      msgs: [
        m(0, 1, "bad", "우리 수신 컨트랙트로 100 jUSD를 보낸다", "Sends 100 jUSD to our receiver"),
        m(1, 1, "plain", "평소처럼 잠그고 메시지를 남긴다", "Locks it and records it as usual"),
        m(2, 3, "bad", "가리지 않고 B로 나른다", "Carries it to B without judging"),
        m(3, 3, "bad", "100 jUSD를 발행하고 수신 컨트랙트를 부른다", "Mints 100 jUSD, calls the receiver"),
        m(3, 3, "stop", "발신자가 우리 것이 아니다: NotOurSender", "Not our sender: NotOurSender"),
        m(3, 3, "stop", "발행을 되돌리고 실패로 적는다", "Mint undone, message marked failed"),
      ],
    },
    code: {
      note: T("수신 컨트랙트의 첫 줄들을 검사 없이, 그리고 검사와 함께 쓴 거예요. sourceChain과 sourceSender는 배포할 때 정해지고, 여기서 되돌리면 라우터 B도 발행을 취소하고 메시지를 실패로 적어요.", "The receiver's first lines, without and with the check. sourceChain and sourceSender are fixed when it is deployed, and when it reverts, router B undoes the mint and marks the message failed."),
      bad: `function _ccipReceive(Client.Any2EVMMessage memory message) internal override {
    // follows the instructions in any message the router hands over
    (address user, uint256 minOut) = abi.decode(message.data, (address, uint256));
    uint256 amount = message.destTokenAmounts[0].amount;
    jusd.forceApprove(address(swapRouter), amount);
    // ...swap for user, then pay user
}`,
      good: `function _ccipReceive(Client.Any2EVMMessage memory message) internal override {
    // Anyone can send a message here through the router. Only our own sender's instructions are followed.
    address sender = abi.decode(message.sender, (address));
    if (message.sourceChainSelector != sourceChain || sender != sourceSender) {
        revert NotOurSender(message.sourceChainSelector, sender);
    }
    (address user, uint256 minOut) = abi.decode(message.data, (address, uint256));
    uint256 amount = message.destTokenAmounts[0].amount;
    jusd.forceApprove(address(swapRouter), amount);
    // ...swap for user, then pay user
}`,
    },
  },
  "bridge-swap-5": {
    kind: "shown",
    mistakes: [
      { who: BR_USER, what: T("풀이 줄 수 있는 양의 두 배를 최소 수량으로 정해요. 여기서는 일부러 그러지만, 메시지가 오가는 사이 가격이 크게 움직여도 같은 일이 생겨요.", "Asks for at least twice the WETH the pool can give. Here it's on purpose; a big price move while the message travels would do the same.") },
      { who: BR_POOL, what: T("최소 수량을 채울 수 없어요. 그래서 Uniswap의 라우터가 스왑을 되돌려요.", "Can't reach the minimum, so Uniswap's router reverts the swap.") },
      { who: BR_RECEIVER, what: T("스왑과 함께 되돌려지면 안 돼요. 그러면 라우터 B가 발행을 취소하고 메시지를 실패로 적어서, 4번 시나리오처럼 100 jUSD가 A 체인에 잠긴 채로 남아요.", "Must not revert along with it. If it did, router B would undo the mint and mark the message failed, and the 100 jUSD would stay locked on chain A, as in scenario 4.") },
    ],
    diagram: {
      lanes: [BR_USER, BR_ROUTER_B, BR_RECEIVER, BR_POOL],
      msgs: [
        m(0, 0, "bad", "최소를 풀이 줄 양의 두 배로 정한다", "Minimum: twice what the pool gives"),
        m(1, 2, "plain", "100 jUSD를 발행하고 부른다", "Mints 100 jUSD, calls the receiver"),
        m(2, 3, "plain", "최소 수량을 붙여 스왑을 청한다", "Asks for the swap, with the minimum"),
        m(3, 2, "bad", "모자란다: 스왑이 되돌려진다", "Too little: the swap reverts"),
        m(2, 2, "stop", "실패한 스왑을 잡는다: 전달은 그대로", "Catches it; the delivery stands"),
        m(2, 0, "stop", "남은 100 jUSD를 사용자에게 보낸다", "Sends the 100 jUSD left to the user"),
      ],
    },
    code: {
      note: T("수신 컨트랙트의 스왑을 대비책 없이, 그리고 대비책과 함께 쓴 거예요. 최소에 못 미치면 되돌리는 대신 스왑을 건너뛰고, 남은 jUSD를 B 체인에서 사용자에게 줘요(풀이 일부만 받으면 WETH와 jUSD를 둘 다 줘요).", "The receiver's swap, without and with a fallback. Below the minimum it skips the swap instead of reverting and pays whatever jUSD is left to the user on chain B (both, if the pool takes only part)."),
      bad: `// a failed swap reverts the receiver, and with it the whole delivery
uint256 out = swapRouter.exactInputSingle(
    ISwapRouter02.ExactInputSingleParams(address(jusd), weth, poolFee, user, amount, minOut, 0)
);
emit Paid(message.messageId, user, out, 0);
// router B undoes the mint and marks it failed; the jUSD stays locked on A`,
      good: `uint256 out;
try swapRouter.exactInputSingle(
    ISwapRouter02.ExactInputSingleParams(address(jusd), weth, poolFee, user, amount, minOut, 0)
) returns (uint256 amountOut) {
    out = amountOut;
} catch {}   // below minOut: no swap, but no revert either

uint256 rest = jusd.balanceOf(address(this));
if (rest > 0) {
    jusd.forceApprove(address(swapRouter), 0);
    jusd.safeTransfer(user, rest);   // the user gets the jUSD on this chain
}
emit Paid(message.messageId, user, out, rest);`,
    },
  },
  "bridge-swap-6": {
    kind: "shown",
    mistakes: [
      { who: BR_RELAY, what: T("A 체인이 보낸 적 없는 메시지를 지어내요. 이 데모에서는 계정 하나가 모든 메시지를 나르고 다른 누구도 확인하지 않아요. 진짜 네트워크에서는 서로 독립된 여러 노드 그룹이 메시지마다 확인해요.", "Makes up a message chain A never sent. In this demo one account carries every message and nobody else checks; on the real network several independent groups of nodes check each one.") },
      { who: BR_ROUTER_B, what: T("부르는 쪽이 중계 계정인지만 봐요(OnlyTheRelay). 그 계정이 하는 말은 다 믿으니, A에 아무것도 잠기지 않았는데 100 jUSD를 발행해요.", "Checks only that the relay's account is calling (OnlyTheRelay). It believes whatever that account says, so it mints 100 jUSD with nothing locked on A.") },
      { who: BR_RECEIVER, what: T("발신 체인과 발신자를 확인하지만, 그 값은 메시지 안에 적힌 것이에요. 지어낸 메시지는 우리 발신 컨트랙트의 주소를 베껴 적어서 검사를 통과하고, 풀의 WETH로 바뀌어요.", "Checks the source chain and the sender, but both are written in the message itself. The forged one copies our sender's address, passes, and is swapped for the pool's WETH.") },
    ],
    diagram: {
      lanes: [BR_RELAY, BR_ROUTER_A, BR_CHAIN_B, T("두 체인을 읽는 쪽", "Whoever reads both chains")],
      msgs: [
        m(0, 0, "bad", "A가 보낸 적 없는 메시지를 쓴다", "Writes a message A never sent"),
        m(0, 2, "bad", "라우터 B에 건넨다: 100 jUSD라고", "Hands it to router B: \"100 jUSD\""),
        m(2, 2, "bad", "중계라서 믿고 100 jUSD를 발행한다", "Trusts the relay: mints 100 jUSD"),
        m(2, 2, "bad", "발신자 칸이 맞아 풀의 WETH로 바꾼다", "Sender field matches: swaps for WETH"),
        m(3, 1, "stop", "A의 MessageSent를 읽는다", "Reads A's MessageSent log"),
        m(3, 2, "stop", "B의 전달과 id로 맞춘다", "Matches B's deliveries by id"),
        m(3, 3, "stop", "A에 없는 id: 지어낸 메시지로 표시", "Id not on A: marked as forged"),
      ],
    },
    code: {
      note: T("건너간 양을 세는 두 방법이에요. 아래쪽은 B의 전달마다 A에서 보낸 기록을 찾아요. 데모는 이것을 나중에 화면에 표시하려고만 돌리고, 진짜 브리지 네트워크는 발행하기 전에 이 확인을 해요.", "Two ways to count what crossed. The second matches every delivery on chain B with a send on chain A; the demo runs it only afterwards, to flag the message, while a real bridge network checks this before anything is minted."),
      bad: `// what router B says it delivered, taken at its word
const router = await routerLogs(d);
const minted = router.reduce((sum, l) => (l.eventName === "MessageDelivered" ? sum + l.args.minted : sum), 0n);
show(\`\${jusdText(minted)} jUSD crossed\`);   // counts 100 that chain A never sent`,
      good: `// every delivery on B has to match a MessageSent on A
const [sent, router] = await Promise.all([sentLogs(d), routerLogs(d)]);
const known = new Set(sent.map((l) => l.args.id));
const forged = router.filter((l) => l.eventName === "MessageDelivered" && !known.has(l.args.id));
const minted = forged.reduce((sum, l) => sum + l.args.minted, 0n);
if (forged.length) warn(\`\${jusdText(minted)} jUSD minted on B with nothing sent on A\`);`,
    },
  },
  // Hook Trap: lib/hook-*.ts and the hook-demo contracts. All four pools trade the same two test coins, tCASH and tMEME.
  "hook-trap-1": {
    kind: "risk",
    mistakes: [
      { who: WALLET, what: T("받을 tMEME 개수만 보여 줘요. 풀의 가격을 옆에 두지 않으면 0.3%를 떼이는 것과 20%를 떼이는 것이 똑같이 숫자 하나로 보여요.", "Shows only how many tMEME the trader will get. Without the pool's own price beside it, losing 0.3% and losing 20% both look like just a number.") },
      { who: TRADER, what: T("이 풀이 정직하니 같은 두 코인을 거래하는 다른 풀도 그럴 거라고 여겨요. 이 데모에는 그런 풀이 셋 더 있고, 모두 훅이 붙어 있어요.", "Takes this pool's honesty as true of any pool with the same two coins. This demo has three more such pools, each with a hook attached.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("훅 없는 풀", "Pool without a hook"), T("훅 달린 풀", "Pool with a hook")],
      msgs: [
        m(1, 2, "plain", "두 가지로 견적을 낸다: 같은 답", "Two kinds of quote: the same answer"),
        m(2, 0, "plain", "0.3% 수수료만 빼고 내준다", "Pays out all but the 0.3% fee"),
        m(0, 3, "bad", "같은 코인이니 이 풀도 믿는다", "Trusts another pool with the same coins"),
        m(3, 0, "bad", "20%가 빠져도 숫자 하나로만 보인다", "20% short, shown as just a number"),
        m(1, 1, "stop", "견적을 풀의 가격과 비교한다", "Compares the quote with the pool's price"),
        m(1, 0, "stop", "빠진 몫을 보여 준다: 여기서는 0.3%", "Shows what's missing: 0.3% here"),
      ],
    },
    code: {
      note: T("데모가 0.3%를 재는 방법이에요. 풀의 지금 가격으로만 친 금액에서 견적을 뺀 것이 떼이는 몫이에요.", "This is how the demo measures the 0.3%. What the pool's current price alone would pay, minus the quote, is the share being taken."),
      bad: `const out = await quote(pool, amountIn);
show(\`You get \${format(out)} tMEME\`);
// 0.3% taken or 20% taken, here it is just a number`,
      good: `const out = await quote(pool, amountIn);
const [sqrtPrice] = await stateView.read.getSlot0([poolId(pool)]);
const atPrice = (amountIn * sqrtPrice * sqrtPrice) >> 192n;   // no fee, no slippage
const missing = Number(((atPrice - out) * 10_000n) / atPrice) / 100;   // percent
show(\`You get \${format(out)} tMEME, \${missing}% below the pool's price\`);
if (missing > 1) warn("far more than this pool's 0.3% fee");`,
    },
  },
  "hook-trap-2": {
    kind: "shown",
    mistakes: [
      { who: T("훅", "The hook"), what: T("자기가 받은 가스를 봐요. 진짜 거래가 실을 수 있는 최대치(16,777,216)보다 많으면 아직 아무도 돈을 내지 않는다고 보고 0%를, 아니면 20%를 받아요.", "Reads how much gas it was given. Above the most a real transaction may carry (16,777,216), it knows nobody is paying yet and charges 0%; otherwise 20%.") },
      { who: WALLET, what: T("유니스왑의 Quoter를 발신자도 가스 한도도 없이 불러요. 노드가 이런 호출에 블록 하나만큼의 가스(여기서는 약 5,500만)를 주니, 훅은 견적이라는 걸 알아요.", "Calls Uniswap's Quoter with no sender and no gas limit. The node gives such a call a whole block's gas, about 55 million here, so the hook knows it's only a quote.") },
      { who: TRADER, what: T("0%를 믿고 보통의 가스(50만)로 거래를 보내요. 훅이 20%를 가져가요.", "Believes the 0% and sends the trade with ordinary gas (500,000). The hook takes 20%.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("함정 풀", "Trap pool"), T("함정 훅", "Trap hook")],
      msgs: [
        m(1, 2, "bad", "가스 한도 없이 견적을 묻는다", "Asks for a quote with no gas limit"),
        m(2, 3, "bad", "가스 5,500만을 들고 훅을 부른다", "Calls the hook with 55 million gas"),
        m(3, 1, "bad", "\"수수료 0%\"", "\"Fee: 0%\""),
        m(0, 2, "plain", "가스 50만으로 거래한다", "Trades with 500,000 gas"),
        m(3, 0, "bad", "가스가 적다: 20%를 뗀다", "Little gas, so it takes 20%"),
        m(1, 2, "stop", "거래와 같은 발신자 · 가스로 묻는다", "Quotes with the trade's sender and gas"),
        m(3, 1, "stop", "견적에도 20%가 나온다", "The quote shows the 20% too"),
      ],
    },
    code: {
      note: T("같은 거래에 견적을 내는 두 방법이에요. 아래쪽은 곧 보낼 거래를 같은 컨트랙트, 같은 발신자, 같은 가스 한도로 미리 돌려 봐요.", "Two ways to quote the same trade. The second runs the very trade about to be sent: same contract, same sender, same gas limit."),
      bad: `// Uniswap's Quoter as a plain call: no sender, no gas limit
const { data } = await client.call({
  to: QUOTER,
  data: encodeFunctionData({ abi: quoterAbi, functionName: "quoteExactInputSingle", args: [params] }),
});
// the node lends this call a block's worth of gas, and the hook can tell`,
      good: `// the trade itself, simulated as the trader, with the trade's gas limit
const { result: amountOut } = await client.simulateContract({
  address: ROUTER, abi: routerAbi, functionName: "swapExactIn",
  args: [poolKey, zeroForOne, amountIn, 0n],
  account: trader,
  gas: TRADE_GAS,   // 500,000, the same as the real trade
});`,
    },
  },
  "hook-trap-3": {
    kind: "shown",
    mistakes: [
      { who: T("훅", "The hook"), what: T("진짜 거래만큼의 가스로 오는 것에는 모두 20%를 받아요. 거래를 그대로 흉내 낸 견적도 마찬가지라서, 서명하기 전에 20%가 보여요.", "Charges 20% to anything that arrives with a real trade's gas. A quote that copies the trade is no exception, so the 20% shows before anything is signed.") },
      { who: T("허술한 견적", "The careless quote"), what: T("같은 순간에도 여전히 0%라고 해요. 두 견적 중 나은 쪽을 보여 주는 지갑은 거래자를 속이게 돼요.", "Still says 0% at the same moment. A wallet that shows the better of the two quotes misleads the trader.") },
      { who: T("견적 한 번", "One quote alone"), what: T("다음 블록에 대해서는 아무것도 말하지 않아요. 블록마다 달리 구는 훅이라면 한 번은 정직해 보일 수 있어서, 이 시나리오는 세 블록에 걸쳐 물어요.", "Says nothing about the next block. A hook that changes from block to block could look honest once, so this scenario asks in three blocks.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("함정 풀과 훅", "Trap pool and hook")],
      msgs: [
        m(1, 2, "bad", "허술한 견적: 가스 5,500만", "Careless quote: 55 million gas"),
        m(2, 1, "bad", "\"수수료 0%\"", "\"Fee: 0%\""),
        m(1, 2, "stop", "거래처럼 묻는다: 가스 50만", "Asked like the trade: 500,000 gas"),
        m(2, 1, "stop", "20%가 빠진 견적", "A quote 20% short"),
        m(1, 1, "stop", "세 블록에 걸쳐 묻고 가장 적은 값을 쓴다", "Asks in 3 blocks, keeps the smallest"),
        m(1, 0, "stop", "서명하기 전에 20%를 보여 준다", "Shows the 20% before signing"),
      ],
    },
    code: {
      note: T("블록마다 다르게 구는 훅도 있을 수 있어요. 데모는 블록을 하나씩 넘기며 세 번 묻고, 지갑은 그중 가장 적은 값을 믿으면 돼요.", "A hook could behave differently from block to block. The demo asks three times, one block apart; a wallet should believe the smallest answer."),
      bad: `const out = await carefulQuote(pool, amountIn);   // asked in this block only
show(\`You get \${format(out)} tMEME\`);
// a hook that changes from block to block could look honest this once`,
      good: `const quotes: bigint[] = [];
for (let i = 0; i < 3; i++) {
  await nextBlock();   // the demo mines one; a wallet would wait for one
  quotes.push(await carefulQuote(pool, amountIn));
}
const out = quotes.reduce((a, b) => (b < a ? b : a));   // keep the smallest
show(\`You get \${format(out)} tMEME\`);`,
    },
  },
  "hook-trap-4": {
    kind: "shown",
    mistakes: [
      { who: TRADER, what: T("허술한 견적을 내서 수수료 0%라는 답을 받아요. 최소 수령액이 없었다면 거래는 그냥 20%를 덜 줬을 거예요.", "Quotes carelessly and gets the 0% answer. Without a minimum, the trade would simply have paid 20% less.") },
      { who: T("훅", "The hook"), what: T("2번 시나리오처럼 진짜 거래에서 20%를 떼요. 받을 양이 견적의 99%에 못 미쳐요.", "Takes its 20% from the real trade, as in scenario 2. What comes out falls below 99% of the quote.") },
      { who: T("그래도 드는 것", "What it still costs"), what: T("되돌려진 거래도 가스를 써요. 거래자가 잃는 것은 그 가스비뿐이에요.", "A reverted trade still uses gas. The gas is all the trader loses.") },
    ],
    diagram: {
      lanes: [TRADER, T("라우터", "Router"), T("함정 풀과 훅", "Trap pool and hook")],
      msgs: [
        m(0, 2, "bad", "허술한 견적: 수수료 0%", "Careless quote: fee 0%"),
        m(0, 1, "plain", "최소 수령액 없이 거래한다", "Trades with no minimum"),
        m(2, 0, "bad", "20%를 떼고 내준다", "Pays out with 20% taken"),
        m(0, 1, "stop", "견적의 99%를 최소 수령액으로", "Sets a minimum: 99% of the quote"),
        m(1, 1, "stop", "모자라면 거래 전체를 되돌린다", "Too little: the whole trade reverts"),
        m(1, 0, "stop", "코인은 그대로, 가스비만 나간다", "Coins kept; only the gas is spent"),
      ],
    },
    code: {
      note: T("틀린 견적으로도 쓸 만한 최소 수령액을 정할 수 있어요. 훅이 떼어 가면 거래가 되돌려지고, 잃는 것은 가스비뿐이에요.", "Even a wrong quote makes a useful minimum. When the hook takes its cut, the trade reverts, and only the gas is lost."),
      bad: `const quoted = await carelessQuote(pool, amountIn);   // says 0%
// minOut = 0: the trade takes whatever comes back
await router.write.swapExactIn([poolKey, true, amountIn, 0n]);`,
      good: `const quoted = await carelessQuote(pool, amountIn);
const minOut = (quoted * 99n) / 100n;
await router.write.swapExactIn([poolKey, true, amountIn, minOut]);

// in the router (Solidity): the delta already has the hook's cut in it
uint256 amountOut = (zeroForOne ? delta.amount1() : delta.amount0()).toUint128();
if (amountOut < minOut) revert V4TooLittleReceived(minOut, amountOut);`,
    },
  },
  "hook-trap-5": {
    kind: "shown",
    mistakes: [
      { who: T("허니팟 훅", "The honeypot hook"), what: T("살 때는 0.3% 수수료만 받고 통과시켜요. 팔 때는 풀이 내준 돈의 10분의 9를 가져가고, 그 돈은 아무도 다시 꺼낼 수 없어요.", "Lets buys through at the plain 0.3% fee. On a sale it keeps nine tenths of what the pool pays out, and nobody can take that back out.") },
      { who: T("견적 비교", "Comparing quotes"), what: T("아무것도 찾지 못해요. 훅이 견적에서도 거래에서도 똑같이 굴어서, 견적부터 적은 금액이 나오고 거래와도 맞아요.", "Finds nothing. The hook does the same in a quote as in a trade, so the quote already shows the small amount and matches the sale.") },
      { who: TRADER, what: T("사는 것이 멀쩡해 보여서 먼저 사요. 함정은 팔 때에야 드러나요.", "Buys first, because buying looks normal. The trap only shows on the way out.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("풀", "Pool"), T("허니팟 훅", "Honeypot hook")],
      msgs: [
        m(0, 2, "plain", "100 tCASH로 산다: 수수료 0.3%", "Buys with 100 tCASH: 0.3% fee"),
        m(1, 2, "bad", "팔 때의 견적이 거래와 같다: 경고 없음", "Sale quote matches the sale: no warning"),
        m(2, 3, "bad", "풀이 내준 돈의 10분의 9를 훅이 갖는다", "The hook keeps 9/10 of the payout"),
        m(3, 0, "bad", "10분의 1만 거래자에게 간다", "Only a tenth reaches the trader"),
        m(1, 1, "stop", "풀이 내준 돈과 받은 돈을 비교한다", "Compares paid out with what arrived"),
        m(1, 1, "stop", "훅 코드를 차단 목록에 올린다", "Puts the hook's code on a block list"),
      ],
    },
    code: {
      note: T("견적과 거래를 비교하면 둘 다 똑같이 속아서 같은 값이 나와요. 풀이 남긴 Swap 기록과 실제로 들어온 돈을 비교해야 보여요.", "Compare the quote with the trade, and both have been cheated the same way. Compare what the pool's Swap event says it paid with what actually arrived."),
      bad: `const quoted = await carefulQuote(pool, "sell", amount);
const got = await sell(pool, amount);
if (got < (quoted * 99n) / 100n) warn("paid less than quoted");
// the honeypot cheats in the quote too, so this never fires`,
      good: `const before = await balanceOf(trader);
const receipt = await sell(pool, amount);
const got = (await balanceOf(trader)) - before;
const paidOut = swapEventOf(receipt).amount0;   // what the pool paid, before the hook
if (got * 2n < paidOut) {
  blockList.set(keccak256(await getCode(hookOf(pool))), { paidOut, got });
}`,
    },
  },
  "hook-trap-6": {
    kind: "shown",
    mistakes: [
      { who: T("훅을 단 쪽", "Whoever runs the hook"), what: T("같은 코드를 새 주소에 다시 배포하고 그 훅으로 두 번째 풀을 열어요. 주소로 막는 목록은 새 주소를 몰라요.", "Deploys the same code again at a new address and opens a second pool with it. A block list of addresses doesn't know the new one.") },
      { who: T("첫 매도 전의 지갑", "The wallet, before the first sale"), what: T("이 코드를 본 적이 없어서 두 풀이 모두 열려 있어요. 차단 목록은 이미 일어난 나쁜 매도에서만 배워요.", "Has never seen this code, so both pools are open. The block list only learns from a bad sale that has already happened.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("첫 번째 풀", "First pool"), T("두 번째 풀", "Second pool")],
      msgs: [
        m(0, 2, "bad", "첫 풀에서 판다: 10분의 1만 온다", "Sells in the first pool: a tenth back"),
        m(1, 1, "bad", "훅의 주소를 막는다", "Blocks the hook's address"),
        m(0, 3, "bad", "두 번째 풀은 훅 주소가 다르다", "The second pool's hook has a new address"),
        m(3, 0, "bad", "또 10분의 1만 돌아온다", "A tenth again"),
        m(1, 1, "stop", "주소 대신 코드의 해시를 막는다", "Blocks the code hash, not the address"),
        m(1, 3, "stop", "해시가 같다: 보내기 전에 거절", "Same hash: refused before sending"),
      ],
    },
    code: {
      note: T("새로 배포하면 주소는 바뀌어도 같은 코드의 해시는 그대로예요. 다만 한 바이트만 바꿔도 해시가 달라지니, 그런 훅은 한 번 더 속인 뒤에야 막혀요.", "A new deployment gets a new address, but the same code keeps the same hash. Change a single byte, though, and the hash changes too, so such a hook is caught only after it cheats once more."),
      bad: `const blocked = new Set<Address>();
blocked.add(hookOf(firstPool));                 // after the bad sale
if (blocked.has(hookOf(secondPool))) refuse();  // a new address: let through`,
      good: `const familyOf = async (pool: Pool) =>
  keccak256((await client.getCode({ address: hookOf(pool) })) ?? "0x");

const blocked = new Set<Hex>();
blocked.add(await familyOf(firstPool));                 // after the bad sale
if (blocked.has(await familyOf(secondPool))) refuse();  // same code, same hash`,
    },
  },
  // Combo Vault: lib/combo-*.ts and the combo-demo contracts (ComboVault, ComboPricing, FakeMarkets).
  // Every scenario starts from a new vault with 1,000 jUSD from the LP, so the limit is 500 jUSD.
  // Figures are the demo's own: the map text, or ComboPricing's math on the chances FakeMarkets starts with.
  "combo-vault-1": {
    kind: "risk",
    mistakes: [
      { who: CV_VAULT, what: T("당첨금 80.97 jUSD만 알려 줄 수도 있어요. 그러면 볼트가 가져가는 엣지 2.92%가 그 숫자 안에 숨어요. 이 볼트는 공정 확률, 엣지, 당첨금을 모두 돌려주고 티켓에도 적어요.", "Could give only the payout, 80.97 jUSD, with the 2.92% edge it keeps hidden inside. This one returns the fair chance, the edge and the payout, and writes all three on the ticket.") },
      { who: WALLET, what: T("당첨금만 보여 줄 수도 있어요. 숫자가 하나면 공정한 값인지 욕심낸 값인지 알 수 없지만, 셋이 있으면 누구나 10 ÷ (12% × 1.0292) = 80.97을 다시 계산해 볼 수 있어요.", "Could show just the payout. From one number nobody can tell a fair price from a greedy one; with all three, anyone can redo 10 ÷ (12% × 1.0292) = 80.97.") },
      { who: T("판매", "The sale"), what: T("buy가 quote와 따로 값을 계산하면 산 티켓이 견적과 달라질 수 있어요. 여기서는 buy가 바로 그 quote 함수를 불러서, 산 티켓의 숫자가 견적과 같아요.", "If buy did its own math apart from quote, the ticket sold could differ from the one quoted. Here buy calls the same quote function, so the numbers match.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, WALLET, CV_VAULT],
      msgs: [
        m(1, 2, "plain", "레그 셋, 10 jUSD로 견적을 묻는다", "Asks a quote: three legs, 10 jUSD"),
        m(2, 1, "plain", "견적: 12% · 2.92% · 80.97 jUSD", "Quote: 12% · 2.92% · 80.97 jUSD"),
        m(1, 0, "bad", "당첨금 80.97 jUSD만 보여 준다", "Shows only the payout: 80.97 jUSD"),
        m(0, 0, "bad", "그 안의 엣지 2.92%는 못 본다", "Never sees the 2.92% edge inside it"),
        m(1, 1, "stop", "50% × 60% × 40% = 12%인지 본다", "Checks 50% × 60% × 40% = 12%"),
        m(1, 1, "stop", "10 ÷ (12% × 1.0292) = 80.97인지 본다", "Checks 10 ÷ (12% × 1.0292) = 80.97"),
        m(1, 0, "stop", "맞춰 본 세 숫자를 함께 보여 준다", "Shows all three numbers, checked"),
      ],
    },
    code: {
      note: T("데모가 1번 시나리오를 확인하는 방법을 줄인 거예요. 볼트가 준 세 숫자를 공개된 식으로 다시 계산해 보는데, 지갑도 사기 전에 똑같이 할 수 있어요.", "This is how the demo checks scenario 1, cut down: it redoes the vault's three numbers with the published formula. A wallet could do the same before buying."),
      bad: `const q = await quote(d, COMBO, stake);   // 10 jUSD on rain, the Blue Team and Candidate A
show(\`Win \${usd(String(q.payout))} jUSD\`);   // 80.97
// the 12% and the 2.92% edge inside that number are never looked at`,
      good: `const q = await quote(d, COMBO, stake);
const v = await look(d);   // the markets' chances and the vault's limit
const chances = COMBO.map((leg) => BigInt(v.markets[leg].chance));   // in 1/10,000
// fair chance: the legs' chances multiplied (1e18 = 100%)
ok(q.fairChance === chances.reduce((a, b) => a * b) * 10n ** 6n);
// edge: 1.5% + 17.5% x (owed + payout / 2) / limit, with nothing owed yet
const edge = 15n * 10n ** 15n + (175n * 10n ** 15n * q.payout) / (2n * BigInt(v.limit));
ok(q.edge - edge <= 1n && q.edge >= edge);   // rounded up
// payout: stake / (fair chance x (1 + edge))
const payout = (stake * ONE * ONE) / (q.fairChance * (ONE + q.edge));
ok(payout - q.payout <= 1n && payout >= q.payout);   // rounded down
show(\`Win \${usd(String(q.payout))} jUSD: \${pct(String(q.fairChance))} fair, \${pct(String(q.edge))} edge\`);`,
    },
  },
  "combo-vault-2": {
    kind: "risk",
    mistakes: [
      { who: CV_PRICING, what: T("엣지를 늘 1.5%로 둘 수도 있어요. 그러면 볼트가 한도에 다가갈수록 같은 얇은 값에 위험만 더 지고, 그 위험은 LP가 떠안아요. 이 볼트는 줄 수도 있는 돈이 늘수록 엣지를 1.5%에서 19% 쪽으로 올려요.", "Could keep the edge at 1.5% throughout. The vault would take on more and more risk at the same thin price, and the LP would carry it. This one raises the edge from 1.5% toward 19% as what it may owe grows.") },
      { who: CV_BETTOR, what: T("한 번에 걸 돈을 작은 티켓 여러 장으로 나눌 수 있어요. 엣지를 티켓마다 한 점에서만 읽으면 나누는 방법에 따라 값이 달라져요. 여기서는 5 jUSD 열세 장이든 65 jUSD 한 장이든 볼트가 줄 돈이 491.93 jUSD로 같아요.", "Can cut one bet into many small tickets. If each ticket's edge were read at a single point, the cutting would change the price. Here 13 tickets of 5 jUSD and one of 65 jUSD both leave the vault owing 491.93 jUSD.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, CV_VAULT, CV_LP_FUNDS],
      msgs: [
        m(0, 1, "plain", "같은 조합을 5 jUSD씩 열세 번 산다", "Buys the same combo 13 times, 5 jUSD"),
        m(1, 0, "plain", "첫 티켓: 엣지 2.2%, 40.76 jUSD", "1st ticket: 2.2% edge, 40.76 jUSD"),
        m(1, 1, "bad", "엣지가 1.5%에 머문다면", "If the edge never moved from 1.5%"),
        m(1, 2, "bad", "위험은 쌓이는데 값은 그대로", "More risk for the LP at the same price"),
        m(1, 1, "stop", "줄 수도 있는 돈에 따라 엣지를 매긴다", "Edge priced on what the vault may owe"),
        m(1, 0, "stop", "13번째: 엣지 18.1%, 35.28 jUSD", "13th ticket: 18.1% edge, 35.28 jUSD"),
        m(1, 2, "stop", "나눠 사도 한 장으로 사도 491.93", "13 × 5 or 1 × 65: both owe 491.93"),
      ],
    },
    code: {
      note: T("엣지를 매기는 두 방법이에요. 위쪽은 볼트가 얼마를 줄 수 있든 1.5%만 받고, 아래쪽은 데모의 식이에요. 당첨금 한 단위마다 그 순간 줄 돈에 맞는 엣지를 받아서, 티켓을 나눠도 값이 같아요.", "Two ways to set the edge. The first charges 1.5% whatever the vault may owe. The second is the demo's: each unit of payout pays the edge for what is owed at that moment, so splitting a ticket changes nothing."),
      bad: `// the same edge on every ticket, however much the vault already owes
uint256 edge = MIN_EDGE;   // 1.5%, in 1/10,000
payout = stake * ONE * BPS / (fair * (BPS + edge));`,
      good: `// each unit of payout is priced at the edge for what is owed at that moment,
// 1.5% at an empty vault and 19% at the limit. The ticket pays the average:
// the edge at its middle, (owed + payout / 2) / limit. One quadratic gives the payout.
uint256 start = limit * (BPS + MIN_EDGE) + owed * EDGE_RANGE;
uint256 paid = stake * ONE * BPS * 2 * limit / fair;
payout = (Math.sqrt(start * start + EDGE_RANGE * paid) - start) / EDGE_RANGE;
edge = Math.ceilDiv((2 * limit * MIN_EDGE + (2 * owed + payout) * EDGE_RANGE) * (ONE / BPS), 2 * limit);`,
    },
  },
  "combo-vault-3": {
    kind: "shown",
    mistakes: [
      { who: CV_BETTOR, what: T("레그 셋에 67 jUSD를 걸려고 해요. 이 티켓이 팔리면 볼트가 줄 수도 있는 돈이 500 jUSD, 곧 LP가 넣은 1,000 jUSD의 절반을 넘어요.", "Wants 67 jUSD on three legs. Sold, that ticket would take what the vault may owe past 500 jUSD, half of the LP's 1,000.") },
      { who: CV_VAULT, what: T("한도가 엣지를 올리는 데만 쓰였다면 이 티켓도, 다음 티켓도 팔았을 거예요. 이 볼트는 quote에서 거절하고, buy도 같은 quote를 부르니 돌아갈 길이 없어요.", "Had the limit only raised the edge, it would have sold this ticket and the next. This vault refuses in quote, and buy calls the same quote, so there is no way around it.") },
      { who: T("그래도 보낸 구매", "A purchase sent anyway"), what: T("견적 없이 블록에 실려도 OverLimit으로 되돌려져요. 팔린 티켓도, 볼트가 줄 돈도 생기지 않고 건 돈은 그대로예요.", "Even put in a block without a quote, it reverts with OverLimit. No ticket is sold, nothing is owed, and the bettor keeps the stake.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, CV_VAULT, CV_LP_FUNDS],
      msgs: [
        m(2, 1, "plain", "1,000 jUSD가 들어 있다: 한도는 500", "1,000 jUSD in: the limit is 500"),
        m(0, 1, "bad", "67 jUSD 티켓을 달라고 한다", "Asks for a 67 jUSD ticket"),
        m(1, 1, "bad", "당첨금이 500 jUSD를 넘게 된다", "Its payout would pass 500 jUSD"),
        m(1, 1, "stop", "줄 돈 + 당첨금 > 한도: OverLimit", "Owed + payout > limit: OverLimit"),
        m(1, 0, "stop", "견적이 없고, 보낸 구매는 되돌려진다", "No quote; a purchase sent anyway reverts"),
        m(0, 1, "stop", "66 jUSD는 들어간다: 498.94 / 500", "66 jUSD fits: owes 498.94 of 500"),
      ],
    },
    code: {
      note: T("한도가 엣지에만 쓰이면 티켓은 계속 팔려요. 아래쪽은 데모의 코드로, 열린 티켓의 당첨금에 이 티켓의 당첨금을 더해 한도를 넘으면 견적도 구매도 거절해요.", "If the limit only feeds the edge, tickets keep selling. The second is the demo's: when the open tickets' payouts plus this one would pass the limit, both quote and buy refuse."),
      bad: `// the limit only steers the edge; nothing stops a ticket
function limit() public view returns (uint256) {
    return funds / 2;
}

// in ComboPricing.price
payout = (Math.sqrt(start * start + EDGE_RANGE * paid) - start) / EDGE_RANGE;
// 67 jUSD is sold, and so is the next ticket`,
      good: `/// The most the vault may owe: half of the LPs' funds, rounded down.
function limit() public view returns (uint256) {
    return funds / 2;   // 1,000 jUSD in: 500
}

// in ComboPricing.price, which quote calls; buy calls quote
payout = (Math.sqrt(start * start + EDGE_RANGE * paid) - start) / EDGE_RANGE;
if (payout == 0 || owed + payout > limit) revert OverLimit();`,
    },
  },
  "combo-vault-4": {
    kind: "shown",
    mistakes: [
      { who: CV_BETTOR, what: T("토요일의 비와 토요일 불꽃축제 취소를 한 장에 묶으려 해요. 비가 오면 불꽃축제도 취소되기 쉬워서, 둘은 사실 한 이야기예요.", "Wants Saturday's rain and Saturday's cancelled fireworks on one ticket. If it rains, the fireworks are likely off too, so the two are really one story.") },
      { who: CV_PRICING, what: T("레그의 확률을 그냥 곱하면 50% × 30% = 15%가 나와요. 둘이 함께 일어날 확률은 그보다 높으니, 그 값에 팔면 볼트가 당첨금을 너무 많이 줘요.", "Just multiplying gives 50% × 30% = 15%. Both together are likelier than that, so a ticket sold at that price would pay too much.") },
      { who: CV_MARKETS, what: T("어떤 시장끼리 얽혀 있는지는 볼트가 스스로 알 수 없어요. 그래서 시장마다 그룹이 있고, 비와 불꽃축제는 같은 그룹 '토요일 날씨'예요.", "The vault can't tell by itself which markets depend on each other. So each market has a group, and rain and the fireworks share one: Saturday's weather.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, CV_VAULT, CV_MARKETS],
      msgs: [
        m(0, 1, "bad", "비와 불꽃축제 취소를 한 장에", "Rain + cancelled fireworks, one ticket"),
        m(2, 1, "plain", "둘 다 '토요일 날씨' 그룹", "Both in the group Saturday's weather"),
        m(1, 1, "bad", "곱하면 15%: 실제보다 드물게 본다", "Multiplied: 15%, rarer than it is"),
        m(1, 1, "stop", "한 그룹에 레그 둘: LinkedLegs", "Two legs, one group: LinkedLegs"),
        m(1, 0, "stop", "값을 매기지 않고, 건 돈은 그대로", "No price; the stake is kept"),
        m(1, 0, "stop", "비 + 블루팀은 된다: 30%, 32.65 jUSD", "Rain + Blue Team: 30%, 32.65 jUSD"),
      ],
    },
    code: {
      note: T("레그를 읽는 두 방법이에요. 아래쪽은 볼트의 quote 그대로, 그룹마다 비트 하나를 켜 두고 이미 켜진 그룹이 또 나오면 거절해요.", "Two ways to read the legs. The second is the vault's quote: it sets one bit per group and refuses when a group shows up twice."),
      bad: `for (uint256 i; i < legs.length; i++) {
    FakeMarkets.Market memory m = markets.get(legs[i]);
    if (m.outcome != FakeMarkets.Outcome.Open) revert FakeMarkets.MarketResolved();
    chances[i] = m.chance;   // rain 50% and fireworks 30% multiply to 15%
}
q.fairChance = ComboPricing.fairChance(chances);`,
      good: `uint256 groups; // one bit for each group already on the ticket
for (uint256 i; i < legs.length; i++) {
    FakeMarkets.Market memory m = markets.get(legs[i]);
    if (m.outcome != FakeMarkets.Outcome.Open) revert FakeMarkets.MarketResolved();
    if (groups & (1 << m.group) != 0) revert LinkedLegs();
    groups |= 1 << m.group;
    chances[i] = m.chance;
}
q.fairChance = ComboPricing.fairChance(chances);`,
    },
  },
  "combo-vault-5": {
    kind: "shown",
    mistakes: [
      { who: CV_MARKETS, what: T("견적을 받고 구매가 들어가기 전에 비 올 확률이 50%에서 55%로 올라요. 이 데모에서는 운영자 계정 하나가 확률을 움직여요.", "Between the quote and the purchase, the chance of rain rises from 50% to 55%. In this demo one account, the operator, moves it.") },
      { who: CV_BETTOR, what: T("견적에서 본 80.97 jUSD를 믿고 사요. 바뀐 확률로는 같은 10 jUSD에 73.70 jUSD밖에 못 받아요.", "Buys on the 80.97 jUSD quote. At the new odds the same 10 jUSD pays only 73.70 jUSD.") },
      { who: CV_VAULT, what: T("구매가 들어온 순간의 확률로 값을 다시 매겨요. 최소 당첨금이 없으면 베팅하는 사람은 본 적 없는 값에 티켓을 사게 돼요.", "Prices the purchase at the odds of the moment it lands. Without a minimum payout, the bettor would get a ticket at a price never shown.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, CV_VAULT, CV_MARKETS],
      msgs: [
        m(1, 0, "plain", "견적: 10 jUSD에 80.97 jUSD", "Quote: 10 jUSD pays 80.97 jUSD"),
        m(2, 2, "bad", "비 올 확률이 50% → 55%", "Chance of rain: 50% → 55%"),
        m(0, 1, "bad", "옛 견적을 믿고 구매를 보낸다", "Buys on the old quote"),
        m(1, 1, "bad", "지금 값으로는 73.70 jUSD", "At the new odds it pays 73.70 jUSD"),
        m(1, 1, "stop", "73.70 < 80.97이라 PayoutTooLow", "73.70 < 80.97: PayoutTooLow"),
        m(1, 0, "stop", "되돌려지고, 건 돈은 그대로", "Reverted; the stake is kept"),
        m(0, 1, "stop", "새 견적을 보고 73.70에 산다", "Quotes again and buys at 73.70"),
      ],
    },
    code: {
      note: T("같은 구매를 두 가지로 보내요. 아래쪽은 견적에서 본 당첨금을 최소 당첨금으로 함께 보내서, 확률이 바뀌어 그보다 적어지면 볼트가 구매를 되돌려요.", "The same purchase sent two ways. The second sends the quoted payout as the minimum, so if the odds move and the payout drops, the vault reverts the purchase."),
      bad: `const quoted = await quote(d, COMBO, stake);   // shows 80.97 jUSD
await setChance(d, RAIN, 5500);                // rain: 50% -> 55%
await buy(d, COMBO, stake, 0n);                // no minimum: a ticket paying 73.70`,
      good: `const quoted = await quote(d, COMBO, stake);   // shows 80.97 jUSD
await setChance(d, RAIN, 5500);                // rain: 50% -> 55%
await buy(d, COMBO, stake, quoted.payout);     // reverts: PayoutTooLow

// in the vault (Solidity): priced again when the purchase lands
Quote memory q = quote(legs, stake);
if (q.payout < minPayout) revert PayoutTooLow();`,
    },
  },
  "combo-vault-6": {
    kind: "risk",
    mistakes: [
      { who: CV_VAULT, what: T("결과가 아직 없는 레그를 맞은 것으로 칠 수도 있어요. 그러면 시장이 모두 끝나기도 전에 당첨금이 나가요. 이 볼트는 모든 레그가 '예'여야 주고, '아니오'가 하나라도 나오면 바로 진 것으로 쳐요.", "Could count a leg with no result yet as a win, and pay before every market has ended. This one pays only when every leg says yes, and calls a ticket lost at the first no.") },
      { who: T("정산하는 사람", "Whoever settles"), what: T("티켓은 누구나 정산할 수 있어요. 정산했다고 적어 두지 않으면 두 번째 호출이 80.97 jUSD를 또 줄 거예요. 여기서는 상태를 먼저 바꾸고, 두 번째 호출은 AlreadySettled로 거절돼요.", "Anyone may settle a ticket. If the vault didn't record it as settled, a second call would pay the 80.97 jUSD again. Here the status changes first, and a second call gets AlreadySettled.") },
      { who: T("떠나는 LP", "A leaving LP"), what: T("결과를 보고 티켓이 정산되기 전에 돈을 빼서 손실을 남에게 떠넘길 수도 있어요. 여기서는 빼는 값을 열린 티켓이 모두 맞는다고 보고 매겨서, 일찍 떠나도 피할 게 없어요.", "Could see a result and withdraw before the ticket is settled, leaving the loss to others. Here a withdrawal is priced as if every open ticket wins, so leaving early dodges nothing.") },
    ],
    diagram: {
      lanes: [CV_BETTOR, CV_MARKETS, CV_VAULT, CV_LP_FUNDS],
      msgs: [
        m(1, 2, "plain", "비, 블루팀, A 후보: 모두 예", "Rain, Blue Team, Candidate A: all yes"),
        m(2, 0, "plain", "첫 티켓에 80.97 jUSD를 준다", "Pays ticket 1: 80.97 jUSD"),
        m(2, 3, "plain", "LP 자금: 1,000 → 929.02 jUSD", "LP's funds: 1,000 → 929.02 jUSD"),
        m(2, 2, "bad", "결과 없는 레그를 맞은 것으로 친다면", "If a leg with no result counted as yes"),
        m(2, 0, "bad", "결과가 나오기도 전에 당첨금이 나간다", "A payout before the result is in"),
        m(2, 2, "stop", "열린 레그가 있으면 NotResolved", "A leg still open: NotResolved"),
        m(2, 3, "stop", "착륙선이 '아니오': 20 jUSD는 LP 몫", "Lander says no: 20 jUSD to the LP"),
      ],
    },
    code: {
      note: T("티켓의 결과를 정하는 두 방법이에요. 위쪽은 결과가 없는 레그를 맞은 것으로 치고, 아래쪽은 데모의 settle처럼 '아니오'가 하나라도 있으면 지고, 모두 '예'여야 이겨요.", "Two ways to decide a ticket. The first lets a leg with no result count as a win; the second, the demo's settle, calls it lost at any no and won only when every leg says yes."),
      bad: `bool lost;
for (uint256 i; i < t.legs.length; i++) {
    if (markets.get(t.legs[i]).outcome == FakeMarkets.Outcome.No) lost = true;
}
// a leg still Open counts as a win: paid before its result is in
uint256 paid = lost ? 0 : t.payout;`,
      good: `bool lost;
bool waiting;
for (uint256 i; i < t.legs.length; i++) {
    FakeMarkets.Outcome outcome = markets.get(t.legs[i]).outcome;
    if (outcome == FakeMarkets.Outcome.No) lost = true;
    if (outcome == FakeMarkets.Outcome.Open) waiting = true;
}
// lost at the first "no"; won only once every leg says "yes"
if (waiting && !lost) revert NotResolved();
uint256 paid = lost ? 0 : t.payout;`,
    },
  },
  // Weekend Price: lib/weekend-data.ts, lib/weekend-rules.ts and lib/weekend-scenarios.ts. No contract; the lender is a
  // short calculation. One loan on a made-up stock token, four made-up weekends, five rules. Hour 0 is Friday 20:00 in
  // New York, the official price comes back at hour 48 (Sunday 20:00), and the loan is liquidated at $95 or less.
  "weekend-price-1": {
    kind: "risk",
    mistakes: [
      { who: WP_LENDER, what: T("다섯 규칙이 모두 대출을 그대로 두는 걸 보고, 다섯 다 똑같이 안전하다고 여길 수 있어요. 아무것도 움직이지 않는 주말로는 규칙을 가려낼 수 없어요.", "Sees all five rules leave the loan alone and may take them as equally safe. A weekend where nothing moves can't tell them apart.") },
      { who: WP_INSTANT, what: T("매시간의 토큰 가격으로 바로 판단해요. 이번 주말에 가장 낮게 본 값이 $99.30이라 다른 규칙만큼 얌전해 보여요. 하지만 큰 매도 한 번이면 청산해요(2번 시나리오).", "Acts on each hour's token price. The lowest it sees here is $99.30, so it looks as calm as the rest. One big sale is enough to make it liquidate (scenario 2).") },
    ],
    diagram: {
      lanes: [WP_OFFICIAL, WP_TOKEN, WP_LENDER],
      msgs: [
        m(0, 2, "plain", "금요일 20시, $100에서 멈춘다", "Stops at $100 on Friday 20:00"),
        m(1, 2, "plain", "48시간 동안 $99.30~$100.80", "$99.30 to $100.80 for 48 hours"),
        m(2, 2, "bad", "다섯 규칙이 모두 같아 보인다", "All five rules look the same"),
        m(2, 1, "bad", "‘즉시’를 골라 매시간 값을 믿는다", "Picks “instant”, trusting every hour"),
        m(2, 2, "stop", "규칙마다 가장 낮게 본 가격을 적는다", "Notes the lowest price each rule saw"),
        m(2, 2, "stop", "가장 가까운 것도 $99.30, 기준은 $95", "Closest: $99.30, the line is $95"),
      ],
    },
    code: {
      note: T("1번 시나리오가 규칙마다 확인하는 방법이에요. ‘대출 유지’ 옆에 그 규칙이 판단한 가장 낮은 가격과 기준 $95를 함께 보여 줘요.", "This is how scenario 1 checks each rule. Beside “loan open” it shows the lowest price the rule acted on, and the $95 line."),
      bad: `for (const rule of RULES) {
  const r = replay(rule.id, weekend);
  show(rule.name, r.liquidatedAt === null ? "Loan open" : "Liquidated");
}
// five times "Loan open", and nothing says how close each one came`,
      good: `for (const rule of RULES) {
  const r = replay(rule.id, weekend);
  const lowest = Math.min(...r.steps.map((s) => s.price));   // the lowest price it acted on
  show(rule.name, r.liquidatedAt === null ? "Loan open" : "Liquidated", \`lowest \${usd(lowest)}, line \${usd(LINE)}\`);
}
// calm weekend: "Token, instant" $99.30, "Two markets" $99.61, "Token, smoothed" $99.80`,
    },
  },
  "weekend-price-2": {
    kind: "shown",
    mistakes: [
      { who: WP_INSTANT, what: T("일요일 11시 한 시간 동안의 토큰 가격 $93.30을 담보의 값으로 믿어요. 기준 $95보다 낮으니 바로 청산해요.", "Takes the token's price for one hour, $93.30 at Sunday 11:00, as the collateral's worth. It is under the $95 line, so the rule liquidates at once.") },
      { who: T("100만 달러 기준", "The $1M bar"), what: T("그때까지 이미 235만 달러어치가 거래돼서 기준을 훌쩍 넘었어요. 그 한 시간에만 40만 달러어치가 거래됐는데, 보통은 한 시간에 5만 달러쯤이에요.", "By then $2.35M has traded, far past the bar, so the token's price counts. That one hour alone trades $400,000; a usual hour, about $50,000.") },
      { who: WP_BORROWER, what: T("아무 이유 없이 담보를 잃어요. 토큰은 한 시간 뒤 $100으로 돌아오고, JYSE는 $100.20에 다시 열려요.", "Loses the collateral for nothing. The token is back at $100 an hour later, and JYSE reopens at $100.20.") },
    ],
    diagram: {
      lanes: [WP_TOKEN, WP_LENDER, WP_BORROWER, WP_OFFICIAL],
      msgs: [
        m(0, 0, "plain", "일요일 11시, 큰 매도로 $93.30", "Sun 11:00: a big sale, $93.30"),
        m(0, 1, "bad", "‘즉시’는 그 한 시간을 믿는다", "“Instant” believes that one hour"),
        m(1, 2, "bad", "$95 아래: 대출을 청산한다", "Under $95: liquidates the loan"),
        m(3, 1, "plain", "$100.20에 다시 열린다: 틀린 청산", "Reopens at $100.20: a wrong call"),
        m(1, 1, "stop", "매시간 차이의 11%만 따라간다", "Moves 11% of the gap each hour"),
        m(1, 2, "stop", "가장 낮아도 $99.38: 대출 유지", "Lowest $99.38: the loan stays open"),
      ],
    },
    code: {
      note: T("데모의 다섯 규칙 중 둘이에요. 아래쪽은 토큰과의 차이를 매시간 11%씩만 좁혀서 여섯 시간에 절반쯤 따라가니, $93.30짜리 한 시간이 이 가격을 $99.38까지만 끌어내려요.", "Two of the demo's five rules. The second closes only 11% of the gap to the token each hour, about half of it in six hours, so one hour at $93.30 pulls it down only to $99.38."),
      bad: `// "Token, instant": the price this hour is the collateral's worth
const steps = weekend.hours.map((now) => ({ price: now.token }));
const first = steps.findIndex((s) => s.price <= LINE);   // Sun 11:00, $93.30`,
      good: `// "Token, smoothed": close 11% of the gap to the token each hour
let smoothed = FRIDAY_CLOSE;
const steps = weekend.hours.map((now) => {
  smoothed += SMOOTHING * (now.token - smoothed);   // SMOOTHING = 0.11
  return { price: smoothed };
});
const first = steps.findIndex((s) => s.price <= LINE);   // none: lowest $99.38`,
    },
  },
  "weekend-price-3": {
    kind: "shown",
    mistakes: [
      { who: T("‘금요일 고정’ 규칙", "The “Friday freeze” rule"), what: T("48시간 내내 금요일 종가 $100으로 판단해요. 토큰은 토요일 18시부터 $95 아래인데, 공식 가격이 $94.80으로 다시 열리는 일요일 20시에야 청산해요.", "Acts on Friday's $100 close for all 48 hours. The token is under $95 from Saturday 18:00, but this rule liquidates only on Sunday 20:00, when the official price reopens at $94.80.") },
      { who: WP_LENDER, what: T("토요일 19시부터 토큰과 선물이 모두 $95 아래에 머무는데도, ‘금요일 고정’을 쓰면 그 뒤 25시간 동안 대출을 그대로 들고 있어요.", "From Saturday 19:00 the token and the futures both stay under $95, yet under the freeze the loan stays open for another 25 hours.") },
      { who: T("데모의 채점", "The demo's score"), what: T("공식 가격이 기준 아래로 다시 열렸으니 늦은 청산도 ‘맞은 청산’으로 쳐요. 얼마나 늦었는지는 보여 주지만, 돈이 오가지 않는 데모라 그 늦음이 얼마짜리인지는 세지 않아요.", "Calls the late liquidation “right” too, since the official price reopens under the line. It shows how late it was, but with no money in the demo it can't count what that cost.") },
    ],
    diagram: {
      lanes: [WP_TOKEN, WP_FUTURES, WP_LENDER, WP_OFFICIAL],
      msgs: [
        m(0, 0, "plain", "토요일 17시, 나쁜 소식에 내린다", "Sat 17:00: bad news, it falls"),
        m(0, 2, "plain", "토요일 18시, 토큰 $94.40", "Sat 18:00: the token at $94.40"),
        m(1, 2, "plain", "토요일 19시, 선물 $94.70", "Sat 19:00: the futures at $94.70"),
        m(2, 2, "bad", "‘금요일 고정’은 계속 $100을 본다", "“Friday freeze” still sees $100"),
        m(3, 2, "bad", "일요일 20시 $94.80: 25시간 늦게 청산", "Sun 20:00, $94.80: 25 hours later"),
        m(2, 2, "stop", "토큰과 선물 중 높은 쪽으로 본다", "Acts on the higher of token and futures"),
        m(2, 2, "stop", "토요일 19시, 둘 다 $95 아래: 청산", "Sat 19:00, both under $95: liquidates"),
      ],
    },
    code: {
      note: T("‘금요일 고정’과 ‘두 시장’ 규칙이에요. 아래쪽은 주말에도 열려 있는 두 시장 중 높은 쪽 가격을 써서, 둘 다 $95 아래로 내려온 토요일 19시에 청산해요. 공식 가격이 돌아오기 25시간 전이에요.", "The “Friday freeze” and “Two markets” rules. The second uses the higher price of the two markets open all weekend, so it liquidates at Saturday 19:00, when both are under $95: 25 hours before the official price is back."),
      bad: `// "Friday freeze": Friday's close until the official price is back
const steps = weekend.hours.map((now) => ({ price: now.official }));   // $100 until hour 48
const first = steps.findIndex((s) => s.price <= LINE);   // Sun 20:00, $94.80`,
      good: `// "Two markets": the higher of token and futures, so both must be under the line
const steps = weekend.hours.map((now, h) => ({
  price: h === REOPEN ? now.official : Math.max(now.token, now.futures),
}));
const first = steps.findIndex((s) => s.price <= LINE);   // Sat 19:00, futures $94.70`,
    },
  },
  "weekend-price-4": {
    kind: "shown",
    mistakes: [
      { who: WP_SELLER, what: T("주말 내내 거래가 29만 4천 달러어치뿐이라, 혼자서 일요일 새벽 2시부터 오전 10시까지 아홉 시간 동안 토큰을 $95 아래로 눌러 놓아요. 가장 낮을 때는 $92.40이에요.", "With only $294,000 traded all weekend, one seller holds the token under $95 for nine hours, Sunday 02:00 to 10:00. At its lowest it is $92.40.") },
      { who: T("기준 없는 ‘토큰, 즉시’", "“Token, instant” without the bar"), what: T("일요일 새벽 2시에 $93.60으로 청산했을 거예요. JYSE가 $100.10에 다시 열리니 틀린 청산이에요. 선물은 내내 $100 근처였어요.", "Would have liquidated at Sunday 02:00 on $93.60. JYSE reopens at $100.10, so it would have been wrong. The futures stayed near $100 throughout.") },
      { who: T("그래도 드는 것", "What it still costs"), what: T("청산하지 않는 대신, 토큰을 쓰는 규칙들은 그 아홉 시간 동안 새 대출과 출금을 멈춰요.", "Instead of liquidating, the rules that use the token stop new loans and withdrawals for those nine hours.") },
    ],
    diagram: {
      lanes: [WP_SELLER, WP_TOKEN, WP_LENDER, WP_OFFICIAL],
      msgs: [
        m(0, 1, "bad", "혼자 팔아 아홉 시간 $95 아래로 누른다", "Holds it under $95 for nine hours"),
        m(1, 2, "plain", "일요일 새벽 2시 $93.60, 최저 $92.40", "Sun 02:00: $93.60, lowest $92.40"),
        m(2, 2, "bad", "기준이 없으면 ‘즉시’가 청산한다", "Without the bar, “instant” liquidates"),
        m(3, 2, "plain", "$100.10에 다시 열린다: 틀린 청산", "Reopens at $100.10: a wrong call"),
        m(2, 2, "stop", "지금까지 거래 $184,800, 기준 $1M", "Traded so far $184,800, bar $1M"),
        m(2, 2, "stop", "청산 대신 새 대출 · 출금을 멈춘다", "Stops new loans and withdrawals instead"),
      ],
    },
    code: {
      note: T("‘토큰, 즉시’에 100만 달러 기준이 없을 때와 있을 때예요. 주말 전체 거래량은 주말이 끝나야 알 수 있으니, 기준은 ‘지금까지 거래된 양’으로 재요.", "“Token, instant” without and with the $1M bar. The bar counts what has traded so far, because the weekend's total isn't known until the weekend ends."),
      bad: `const steps = weekend.hours.map((now) => {
  // the token price counts however little has traded
  return { price: now.token, stopped: false };
});
const first = steps.findIndex((s) => s.price <= LINE);   // Sun 02:00, $93.60: wrong`,
      good: `let traded = 0;
const steps = weekend.hours.map((now) => {
  traded += now.volume;   // so far: the weekend's total isn't known yet
  if (traded < VOLUME_BAR) return { price: now.official, stopped: now.token <= LINE };   // warn only
  return { price: now.token, stopped: false };
});
const first = steps.findIndex((s) => s.price <= LINE);   // none: $294,000 all weekend`,
    },
  },
  "weekend-price-5": {
    kind: "risk",
    mistakes: [
      { who: WP_BORROWER, what: T("일요일 11시부터 한 시간 동안 새 대출도 출금도 못 해요. 하락은 큰 매도 하나였고, 토큰은 한 시간 뒤 돌아와요.", "Can't take a new loan or withdraw for the hour from Sunday 11:00, though the drop was one big sale and the token is back an hour later.") },
      { who: T("‘경고만’ 규칙", "The “Warning only” rule"), what: T("토큰이 무엇을 말하든 청산은 공식 가격을 기다려요. 진짜 갭 주말(3번 시나리오)에는 ‘금요일 고정’처럼 일요일 20시에야 청산하고, 그동안 새 대출을 26시간 멈춰요.", "Waits for the official price whatever the token says. On the real-gap weekend (scenario 3) it liquidates only on Sunday 20:00, like “Friday freeze”, with new loans stopped for 26 hours.") },
      { who: T("대출 컨트랙트", "The lending contract"), what: T("멈춤 표시를 읽고 새 대출과 출금을 실제로 거절해야 해요. 이 데모의 대출 기관은 컨트랙트 없는 짧은 계산이라, 멈춤이 화면에 표시될 뿐이에요.", "Has to read the stop and actually refuse new loans and withdrawals. In this demo the lender is a short calculation with no contract, so the stop is only shown.") },
    ],
    diagram: {
      lanes: [WP_TOKEN, WP_LENDER, WP_BORROWER, WP_OFFICIAL],
      msgs: [
        m(0, 1, "plain", "일요일 11시, 한 시간 동안 $93.30", "Sun 11:00, for one hour: $93.30"),
        m(1, 2, "bad", "토큰으로 청산하는 규칙이면 여기서 청산", "A token rule would liquidate here"),
        m(1, 2, "stop", "$95 이하인 동안 새 대출 · 출금 멈춤", "Token ≤ $95: loans and withdrawals stop"),
        m(0, 1, "stop", "일요일 12시 $100으로 회복: 다시 연다", "Sun 12:00, back at $100: open again"),
        m(3, 1, "stop", "청산은 공식 가격으로만: $100.20", "Liquidates only on JYSE: $100.20"),
      ],
    },
    code: {
      note: T("토큰 가격으로 청산까지 하는 규칙과 ‘경고만’ 규칙이에요. 아래쪽에서 토큰은 새 대출과 출금만 멈추고, 청산은 공식 가격이 정해요.", "A rule where the token's price decides liquidation, and “Warning only”. In the second, the token only stops new loans and withdrawals; the official price decides liquidation."),
      bad: `// the token's price decides liquidation, and nothing else changes
const steps = weekend.hours.map((now) => ({ price: now.token, stopped: false }));
const first = steps.findIndex((s) => s.price <= LINE);   // Sun 11:00, $93.30`,
      good: `// "Warning only": the token stops new loans; liquidation waits for the official price
const steps = weekend.hours.map((now) => ({ price: now.official, stopped: now.token <= LINE }));
const first = steps.findIndex((s) => s.price <= LINE);   // none: JYSE reopens at $100.20
const hoursStopped = steps.filter((s) => s.stopped).length;   // 1, Sun 11:00`,
    },
  },
  // CRE: three guides, designs where nothing runs yet (the map's intro says so), so all three are `risk` and every row names a role.
  // The code is cut down from the docs page (content/docs/cre.en.md), checked against Chainlink's CRE docs on 2026-12-23.
  // Each popup shows a different check: the receiver's own status (1), the report's time in the contract (2), the consensus kind (3).
  // None repeats jKRW's mint checks (green jkrw-1, jkrw-2) or the bank's signature (yellow proof-jkrw-reserve).
  "cre-first": {
    kind: "risk",
    mistakes: [
      { who: CR_SIM, what: T("cre workflow simulate의 가짜 Forwarder는 보고서를 기록만 하고, 내 컨트랙트의 onReport는 부르지 않아요. 그래서 받는 쪽 실행 상태가 늘 SUCCESS로 나와요. 보고서를 모두 거절할 컨트랙트도 시뮬레이션은 통과해요.", "cre workflow simulate uses a mock forwarder that records the report but never calls the contract's onReport. So the receiver's status always reads SUCCESS, and a contract that would refuse every report still passes.") },
      { who: CR_RECEIVER, what: T("Forwarder 주소를 확인하는 컨트랙트라면, 배포할 때 그 주소를 실제 KeystoneForwarder로 바꿔야 해요. 시험용 주소가 남아 있으면 실제 보고서는 매번 InvalidSender로 되돌려지는데, 트랜잭션 자체는 성공으로 나와요.", "If it checks the forwarder's address, that address must change to the real KeystoneForwarder at deployment. Left at the test one, every real report reverts with InvalidSender, while the transaction itself still reads as a success.") },
      { who: T("워크플로 코드", "Workflow code"), what: T("보고서에 넣을 시각을 Date.now()로 읽으면, 노드마다 시계가 조금씩 달라서 합의가 깨질 수 있다고 Chainlink 문서에 적혀 있어요. 시뮬레이션은 내 컴퓨터 한 대에서 돌아 시계도 하나뿐이라 이 문제가 드러나지 않아요. runtime.now()는 노드들이 합의한 시각을 줘요.", "Chainlink's docs say reading the report's time with Date.now() can break consensus, because each node's clock differs a little. Simulation runs on one machine with one clock, so it never shows. runtime.now() gives a time the nodes agreed on.") },
    ],
    more: [{ text: T("Chainlink: 체인에 쓰기 개요 (두 상태를 모두 확인)", "Chainlink: onchain write overview (check both statuses)"), url: "https://docs.chain.link/cre/guides/workflow/using-evm-client/onchain-write/overview-ts" }],
    diagram: {
      lanes: [CR_DEV, CR_SIM, CR_NODES, CR_RECEIVER],
      msgs: [
        m(0, 1, "plain", "simulate --broadcast로 시험 트랜잭션을 보낸다", "simulate --broadcast sends a test tx"),
        m(1, 1, "bad", "가짜 Forwarder는 onReport를 부르지 않는다", "The mock never calls onReport"),
        m(1, 0, "bad", "받는 쪽 상태는 언제나 SUCCESS", "Receiver status: always SUCCESS"),
        m(0, 2, "plain", "승인을 받고 노드에 배포한다", "Approved, then deployed to the nodes"),
        m(2, 3, "bad", "시험용 Forwarder 주소라 onReport가 되돌려진다", "Wrong forwarder set: onReport reverts"),
        m(2, 2, "stop", "받는 쪽이 REVERTED면 오류로 멈춘다", "Tx SUCCESS, receiver REVERTED: throw"),
      ],
    },
    code: {
      note: T("문서 페이지 워크플로의 끝부분인데, 아래쪽은 트랜잭션이 성공해도 받는 컨트랙트의 onReport가 되돌려졌으면 멈춰요.", "The end of the docs page's workflow; the second also stops when the transaction succeeds but the contract's onReport reverted."),
      bad: `const tx = evm
  .writeReport(runtime, { receiver: config.receiver, report, gasConfig: { gasLimit: config.gasLimit } })
  .result();
if (tx.txStatus !== TxStatus.SUCCESS) throw new Error(tx.errorMessage || "write failed");
// a mined transaction is read as "the contract stored it"
runtime.log(\`Reserve \${reserve} written\`);`,
      good: `const tx = evm
  .writeReport(runtime, { receiver: config.receiver, report, gasConfig: { gasLimit: config.gasLimit } })
  .result();
if (tx.txStatus !== TxStatus.SUCCESS) throw new Error(tx.errorMessage || "write failed");
// the transaction can succeed while onReport reverts; simulation always reports SUCCESS here
if (tx.receiverContractExecutionStatus === EVM_PB.ReceiverContractExecutionStatus.REVERTED) {
  throw new Error("onReport reverted");
}
runtime.log(\`Reserve \${reserve} written\`);`,
    },
  },
  "cre-reserve": {
    kind: "risk",
    mistakes: [
      { who: CR_BANK, what: T("노드가 여럿이어도 모두 같은 은행 API에 물어요. 중간값은 노드 한두 개가 틀린 답을 내는 것은 막지만, 은행 API가 틀린 잔액을 주면 모든 노드가 같은 숫자를 받고 그 숫자가 중간값이 돼요.", "However many nodes there are, they all ask the same bank API. The median stops a node or two that answer wrong, but if the API gives a wrong balance, every node gets the same number and it becomes the median.") },
      { who: T("보고서의 시각", "The report's time"), what: T("이 설계는 runtime.now(), 곧 워크플로가 실행된 시각을 보고서에 적어요. 지금 모듈은 은행이 서명한 시각을 적어서, 은행이 멈추면 피드가 저절로 오래된 값이 돼요. CRE 설계에서는 은행 API가 지난 잔액을 계속 내주면, 한 시간마다 새것처럼 보이는 보고서가 올라가요.", "The design stamps the report with runtime.now(), when the workflow ran. Today's module stamps the bank's signing time, so a stopped bank makes the feed go stale by itself. Under CRE, a bank API that keeps serving its last balance sends a fresh-looking report every hour.") },
      { who: CR_FEED, what: T("onReport가 되돌려진 보고서는 Forwarder가 쓴 것으로 표시하지 않아서, 나중에 다시 보낼 수 있어요. 시각을 비교하지 않으면 13시 보고서가 14시 보고서 뒤에 도착해 더 오래된 잔액으로 덮어써요.", "The Forwarder doesn't mark a report whose onReport reverted as used, so it can be sent again later. Without a time check, the 13:00 report can land after the 14:00 one and overwrite it with an older balance.") },
    ],
    more: [{ text: T("Chainlink: 받는 컨트랙트 만들기 (재전송 막기)", "Chainlink: building consumer contracts (replays)"), url: "https://docs.chain.link/cre/guides/workflow/using-evm-client/onchain-write/building-consumer-contracts" }],
    diagram: {
      lanes: [CR_NODES, CR_BANK, CR_FORWARDER, CR_FEED],
      msgs: [
        m(0, 1, "plain", "노드마다 신탁 잔액을 묻는다", "Each node asks for the trust balance"),
        m(0, 2, "plain", "중간값을 보고서 하나로 서명한다", "Signs the median as one report"),
        m(2, 3, "bad", "13시 보고서는 가스가 모자라 되돌려진다", "13:00 report reverts: out of gas"),
        m(2, 3, "plain", "14시 보고서가 저장된다", "The 14:00 report is stored"),
        m(2, 3, "bad", "13시 보고서를 가스를 늘려 다시 보낸다", "13:00 report resent with more gas"),
        m(3, 3, "stop", "14시보다 이르니 old report로 거절한다", "Not later than 14:00: old report"),
      ],
    },
    code: {
      note: T("문서 페이지의 받는 컨트랙트인데, 되돌려진 보고서는 다시 보낼 수 있어서 아래쪽은 저장된 시각보다 나중이 아닌 보고서를 거절해요.", "The receiver contract from the docs page; a reverted report can be sent again, so the second refuses any report that isn't newer than the stored one."),
      bad: `contract ReserveFeed is ReceiverTemplate {
    uint256 public reserve;
    uint256 public updatedAt;

    function _processReport(bytes calldata report) internal override {
        (uint256 newReserve, uint256 newTime) = abi.decode(report, (uint256, uint256));
        // the last report to land wins, even one from an earlier hour
        reserve = newReserve;
        updatedAt = newTime;
    }
}`,
      good: `contract ReserveFeed is ReceiverTemplate {
    uint256 public reserve;
    uint256 public updatedAt;

    function _processReport(bytes calldata report) internal override {
        (uint256 newReserve, uint256 newTime) = abi.decode(report, (uint256, uint256));
        require(newTime > updatedAt, "old report");   // a resent 13:00 report can't undo 14:00
        reserve = newReserve;
        updatedAt = newTime;
    }
}`,
    },
  },
  "cre-settle": {
    kind: "risk",
    mistakes: [
      { who: CR_DEV, what: T("준비금 워크플로를 복사하면서 consensusMedianAggregation을 그대로 두고, 승자를 숫자로 바꿔 넘겨요(0 홈, 1 무승부, 2 원정). API 서버마다 결과가 반영되는 때가 달라 노드 다섯의 답이 0, 0, 1, 2, 2로 갈리면, 중간값은 1이라서 한 노드만 본 무승부로 정산돼요.", "Copies the reserve workflow, keeps consensusMedianAggregation and turns the winner into a number (0 home, 1 draw, 2 away). If the API's servers update at different moments and five nodes answer 0, 0, 1, 2, 2, the median is 1: a draw only one node saw.") },
      { who: T("합의의 기본값", "A consensus default"), what: T("합의에 withDefault로 기본값을 붙이면, 모든 노드가 실패하거나 합의가 안 될 때 그 기본값을 대신 쓴다고 Chainlink 문서에 적혀 있어요. 승자에 기본값을 두면 노드들의 답이 갈려도 그 값이 결과처럼 적혀요.", "Chainlink's docs say that with withDefault, the default is used when every node fails or consensus can't be reached. Give the winner a default, and a split vote still writes that value as if it were the result.") },
      { who: CR_MARKET, what: T("이긴 쪽에 돈을 보내는데도, 호출한 쪽이 Forwarder인지만 확인할 수 있어요. Chainlink 문서는 그것을 기본 보안이라고 하고, 한 워크플로만 이 컨트랙트에 쓴다면 그 워크플로 ID를 지정하는 것이 가장 안전하다고 해요.", "Sends money to the winners, yet may check only that the caller is the Forwarder. Chainlink's docs call that the baseline, and say that if only one workflow writes to the contract, setting its expected workflow ID is the most secure.") },
    ],
    more: [{ text: T("Chainlink: 합의 방식 (TypeScript SDK)", "Chainlink: consensus methods (TypeScript SDK)"), url: "https://docs.chain.link/cre/reference/sdk/consensus-ts" }],
    diagram: {
      lanes: [CR_MARKET, CR_NODES, CR_SPORTS, CR_REVIEWER],
      msgs: [
        m(0, 1, "plain", "마켓이 닫히고 누가 이겼는지 묻는다", "Market closes and asks who won"),
        m(1, 2, "plain", "노드마다 스포츠 API에 묻는다", "Each node asks the sports API"),
        m(2, 1, "bad", "답이 홈 2, 원정 2, 무승부 1로 갈린다", "Answers split: 2 home, 2 away, 1 draw"),
        m(1, 1, "bad", "0, 0, 1, 2, 2의 중간값은 1, 무승부", "Median of 0, 0, 1, 2, 2 is 1: a draw"),
        m(1, 0, "bad", "한 노드만 본 무승부로 정산된다", "Settles a draw only one node saw"),
        m(1, 1, "stop", "같은 답이 정족수에 못 미쳐 적지 않는다", "No quorum: nothing is written"),
        m(1, 3, "stop", "사람이 경기 결과를 확인한다", "A person checks the match"),
      ],
    },
    code: {
      note: T("승자를 가져오는 부분인데, 아래쪽은 중간값 대신 정족수만큼의 노드가 똑같은 답을 내야 하는 합의를 써요.", "The step that fetches the winner; the second swaps the median for a consensus that needs a quorum of nodes to return the very same answer."),
      bad: `// each node reads the winner: 0 = home, 1 = draw, 2 = away
const fetchWinner = (http: HTTPSendRequester, config: Config): number => {
  const res = http.sendRequest({ url: config.resultUrl, method: "GET" }).result();
  const body = JSON.parse(new TextDecoder().decode(res.body)) as { winner: "home" | "draw" | "away" };
  return OUTCOME[body.winner];
};

// kept from the reserve workflow: answers 0, 0, 1, 2, 2 give 1, a draw
const winner = new HTTPClient()
  .sendRequest(runtime, fetchWinner, consensusMedianAggregation<number>())(config)
  .result();`,
      good: `// each node reads the winner: 0 = home, 1 = draw, 2 = away
const fetchWinner = (http: HTTPSendRequester, config: Config): number => {
  const res = http.sendRequest({ url: config.resultUrl, method: "GET" }).result();
  const body = JSON.parse(new TextDecoder().decode(res.body)) as { winner: "home" | "draw" | "away" };
  return OUTCOME[body.winner];
};

// a quorum of nodes must return the same number; a split gives nothing to write
const winner = new HTTPClient()
  .sendRequest(runtime, fetchWinner, consensusIdenticalAggregation<number>())(config)
  .result();`,
    },
  },
  // Tokyo Tap (2026-12-23): an imaginary day, so "risk", and the rows name roles. The weak spot is the issuer's answer when a card is
  // put on a new phone; the green, yellow and red paths are the industry's names for approve, check again and decline.
  "tokyo-day": {
    kind: "risk",
    mistakes: [
      { who: T("카드사", "Card issuer"), what: T("휴대폰에 카드를 넣어 달라는 요청을 카드가 살아 있는지만 보고 승인해요. 남의 카드 번호를 훔친 사람이 자기 휴대폰에 넣으면, 그 뒤의 결제는 모두 Face ID를 거친 정상 결제처럼 보여요.", "Approves a request to put a card on a phone after checking only that the card is open. Someone with a stolen card number adds it to their own phone, and every payment after that looks like a normal one confirmed with Face ID.") },
      { who: T("승객", "Rider"), what: T("iPhone으로 들어가서 플라스틱 카드로 나와요. 같은 카드라도 번호가 달라서 개찰구는 두 번의 터치를 한 번의 여행으로 잇지 못해요. 도쿄메트로는 이렇게 쓸 수 없다고 적어 두었어요.", "Taps in with the iPhone and out with the plastic card. It is the same card, but the numbers differ, so the gate can't join the two taps into one trip. Tokyo Metro says this can't be done.") },
      { who: T("휴대폰 주인", "Phone owner"), what: T("휴대폰을 잃어버리고도 분실로 표시하지 않아요. Face ID가 막아 주지만, 어깨너머로 암호를 본 사람은 그 암호로 낼 수 있어요.", "Loses the phone and doesn't mark it as lost. Face ID still guards it, but someone who saw the passcode over a shoulder can pay with it.") },
    ],
    more: [
      { text: T("도쿄메트로: Tap to Ride", "Tokyo Metro: Tap to Ride"), url: "https://www.tokyometro.jp/en/ticket/tap-to-ride/index.html" },
      { text: T("Apple: Apple Pay 보안과 개인정보 개요", "Apple: Apple Pay security and privacy overview"), url: "https://support.apple.com/HT203027" },
    ],
    diagram: {
      lanes: [T("남의 휴대폰", "Someone else's phone"), T("토큰 서비스", "Token service"), T("카드사", "Card issuer"), T("카드 주인", "Cardholder")],
      msgs: [
        m(0, 1, "plain", "훔친 카드 번호를 지갑에 넣는다", "Adds a stolen card number"),
        m(1, 2, "plain", "이 휴대폰에 넣어도 되는지 묻는다", "Asks if it may go on this phone"),
        m(2, 1, "bad", "카드가 살아 있으니 승인한다", "The card is open, so it approves"),
        m(1, 0, "bad", "남의 휴대폰에 기기 번호가 생긴다", "The phone gets a device number"),
        m(0, 0, "bad", "Face ID를 거친 결제처럼 보인다", "Payments look like Face ID ones"),
        m(2, 3, "stop", "주인 휴대폰으로 확인 코드를 보낸다", "Sends a code to the owner's phone"),
        m(2, 1, "stop", "코드가 돌아오지 않아 거절한다", "No code back, so it declines"),
      ],
    },
    code: {
      note: T("카드사가 휴대폰에 카드를 넣어도 되는지 답하는 부분이에요. 아래쪽은 위험 신호를 보고 승인, 다시 확인, 거절로 나눠요. 업계에서는 이를 초록, 노랑, 빨강 경로라고 불러요.", "The issuer's answer when a card is to be put on a phone. The second splits it by the risk signals into approve, check again and decline, which the industry calls the green, yellow and red paths."),
      bad: `// Card issuer: may this card go on a new phone?
function onTokenRequest(req: TokenRequest): "approve" | "decline" {
  if (!isOpen(req.card)) return "decline";
  return "approve"; // anyone with the number and expiry date gets a token
}`,
      good: `// Card issuer: may this card go on a new phone?
function onTokenRequest(req: TokenRequest): "approve" | "step-up" | "decline" {
  if (!isOpen(req.card)) return "decline";
  if (req.risk === "high" || req.failedChecks > 2) return "decline"; // red path
  if (req.risk === "low" && req.deviceSeenBefore) return "approve"; // green path
  sendCode(req.card.phoneOnFile); // yellow path
  return "step-up"; // the token stays off until the owner types the code
}`,
    },
  },
};
