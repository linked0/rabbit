import { m, T, type JvExhibits } from "../jayverse-exhibits";

// The orange group: the money and law tabs (Issuer · STO, JBacked, OTC, Connector, Won Abroad).
// A demo scenario that makes a failure happen uses that failure ("shown"); one where nothing fails says what could ("risk").

const JB_ISSUER = T("JBacked(발행사)", "JBacked (issuer)");
const JB_CUSTODY = T("JCustody(수탁 기관)", "JCustody (custodian)");
const JB_CLIENT = T("고객", "Client");
const JB_DESK = T("창구", "Desk");
const JB_TOKEN = T("jJAYX 토큰", "jJAYX token");
const JB_BROKER = T("증권사", "Broker");
const JB_AGENT = T("담보 관리인", "Security Agent");
const JB_LENDER = T("대출 서비스", "Lender");
const JB_OUTSIDER = T("바깥 지갑", "Outside wallet");

const OT_INST = T("기관", "Institution");
const OT_INST_A = T("기관 A", "Institution A");
const OT_INST_B = T("기관 B", "Institution B");
const OT_DESK = T("장외거래 데스크(수탁사)", "OTC desk (custodian)");
const OT_HOUSE = T("회사 · 직원 계정", "House or staff account");
const OT_RFQ = T("견적 플랫폼", "RFQ platform");
const OT_DEALERS = T("딜러들", "Dealers");
const OT_DEALER = T("한국 딜러", "Korean dealer");
const OT_REGULATOR = T("감독기관", "Regulator");
const OT_MARKET = T("BTC 시장", "BTC market");

const CN_USER = T("사용자", "User");
const CN_BROKER = T("증권사", "Broker");
const CN_AIAPP = T("AI 앱", "AI app");
const CN_AI = T("AI", "AI");
const CN_CONNECTOR = T("연결 프로그램", "Connector");
const CN_PAGE = T("서명 화면", "Sign page");
const CN_VEREX_PAGE = T("Verex 서명 화면", "Verex sign page");
const CN_EXCHANGE = T("Verex 거래소", "Verex exchange");

const WA_BUYER = T("손님", "Buyer");
const WA_APP = T("결제 앱", "Payment app");
const WA_DEALER = T("환전상", "Dealer");
const WA_SHOP = T("해외 가게", "Shop abroad");
const WA_RELAYER = T("릴레이어", "Relayer");
const WA_CONTRACT = T("결제 컨트랙트", "Payment contract");
const WA_CHAIN = T("체인", "Chain");

const IS_BANK = T("은행", "Bank");
const IS_ISSUER = T("발행사", "Issuer");
const IS_JKRW = T("jKRW 컨트랙트", "jKRW contract");
const IS_SIGNERS = T("jKRW 서명자", "jKRW signers");
const IS_USDT_SIGNERS = T("USDT 서명자", "USDT signers");
const IS_CHAIN = T("체인", "Chain");
const IS_TARGET = T("동결 대상", "Freeze target");
const IS_ANYONE = T("누구나", "Anyone");
const IS_BACKOFFICE = T("백오피스", "Back office");
const IS_HOLDERS = T("보유자", "Holders");
const IS_SELLER = T("매도자", "Seller");
const IS_BUYER = T("매수자", "Buyer");
const IS_DVP = T("결제 컨트랙트", "Settlement contract");

export const EXHIBITS: JvExhibits = {
  // Issuer · STO: all five flows are designs. issuer-mint's deposit, approval, mint and burn run in the jKRW demo
  // (lib/jkrw-issuer.ts, lib/jkrw-flow.ts and the JKRW contract), so its code is cut down from there; the other four show
  // the check the design would need. issuer-freeze is an incident: its rows are only what arXiv 2603.27739 reports.
  // Each code popup shows a different check.
  "issuer-mint": {
    kind: "risk",
    mistakes: [
      { who: IS_ISSUER, what: T("은행이 준 참조 번호로 발행을 하나씩 승인해요. 같은 입금을 두 번 승인하면 두 번 발행돼요. 데모는 발행한 요청에 트랜잭션 해시를 적어 두고, 그 뒤로는 같은 번호를 NothingWaiting으로 거절해요.", "Approves each mint by the ref number the bank gave. Approving the same deposit twice would mint it twice. The demo writes the mint's transaction hash on the request and refuses that ref from then on, with NothingWaiting.") },
      { who: T("준비금 확인", "The reserve check"), what: T("총량만 견줄 뿐, 그 원화가 누구 몫인지는 몰라요. 다른 사용자의 입금이 아직 발행을 기다리고 있으면 같은 입금의 두 번째 발행도 준비금 안에 들어가고, 거절되는 건 오히려 그 사용자의 발행이에요.", "Compares totals only and can't tell whose won it is. While another user's deposit still waits to be minted, a second mint of the same deposit fits under the reserve, and it is that other user's mint that gets refused.") },
      { who: IS_BANK, what: T("발행사가 30만 jKRW를 소각한 다음에야 30만 원을 내줘요. 순서를 바꿔 먼저 내주면 잠시 신탁의 원화가 시장의 jKRW보다 적어지고, 소각이 실패하면 그 상태가 그대로 남아요.", "Pays out the 300,000 won only after the issuer has burned the 300,000 jKRW. Paying first would leave the trust, for a while, with less won than the jKRW still out, and a failed burn would leave it that way.") },
    ],
    diagram: {
      lanes: [IS_BANK, IS_ISSUER, IS_JKRW],
      msgs: [
        m(0, 1, "plain", "입금 확인: 100만 원과 참조 번호", "Deposit confirmed: 1,000,000 won, a ref"),
        m(1, 2, "plain", "승인: 1,000,000 jKRW를 발행한다", "Approved: mints 1,000,000 jKRW"),
        m(1, 2, "bad", "같은 참조 번호를 한 번 더 승인한다면", "If the same ref is approved again"),
        m(2, 2, "bad", "다른 사람의 원화로 준비금 확인을 통과", "Another user's won covers it: passes"),
        m(1, 1, "stop", "그 번호에는 이미 tx 해시가 있다", "That ref already has a tx hash"),
        m(1, 1, "stop", "NothingWaiting: 발행하지 않는다", "NothingWaiting: nothing is minted"),
      ],
    },
    code: {
      note: T("jKRW 데모의 발행 승인 함수로, 아래쪽은 발행한 요청에 트랜잭션 해시를 적어 두고 해시가 이미 있는 요청은 다시 발행하지 않아요.", "The jKRW demo's mint approval: the second writes the transaction hash on the request it minted, and won't mint a request that already has one."),
      bad: `export async function approveMint(ref: string) {
  const request = await prisma.jkrwMintRequest.findUnique({ where: { ref } });
  if (!request) throw new DemoError("no-request", "NothingWaiting", 404);
  const { wallet, amount } = request;
  const { transactionHash: tx } = await issuerCall("mint", [wallet as Address, amount * WON]);
  await record("issuer", "minted", { ref, wallet, amount: String(amount), tx });
}
// approving the same ref again mints the same deposit again`,
      good: `export async function approveMint(ref: string) {
  const request = await prisma.jkrwMintRequest.findUnique({ where: { ref } });
  if (!request || request.txHash) throw new DemoError("no-request", "NothingWaiting", 404);   // minted already
  const { wallet, amount } = request;
  const { transactionHash: tx } = await issuerCall("mint", [wallet as Address, amount * WON]);
  await prisma.jkrwMintRequest.update({ where: { ref }, data: { txHash: tx } });   // this deposit is done
  await record("issuer", "minted", { ref, wallet, amount: String(amount), tx });
}`,
    },
  },
  "issuer-freeze": {
    kind: "incident",
    mistakes: [
      { who: T("USDT 멀티시그", "USDT's multisig"), what: T("동결을 두 단계로 처리해요. 제출(Submission) 때 동결하려는 뜻이 먼저 체인에 기록되고, 실행(Execution) 때 효력이 생겨요. 논문은 이 틈에 걸친 의미 있는 규모의 회피 시도 116건, 모두 7,370만 달러를 셌고, 지연의 중간값은 5.3시간이었어요.", "Freezes in two stages: the intent to freeze is recorded on chain at Submission and takes effect at Execution. The paper counts 116 material evasion episodes, $73.7M in all, covered by that window, with a median delay of 5.3 hours.") },
      { who: T("USDT 발행사", "USDT's issuer"), what: T("2021년 10월부터 2024년 2월 사이에 동결 트랜잭션 8건이 가스 부족으로 되돌려졌어요. 회피하는 쪽은 2023년 10월부터 비공개 경로를 썼는데, 발행사는 약 15개월 뒤인 2025년 1월에야 따라갔어요.", "Eight of its freeze transactions reverted out of gas between October 2021 and February 2024. Evaders used private channels from October 2023; the issuer followed only in January 2025, about 15 months later.") },
      { who: T("동결 직전의 잔고", "Balances just before the freeze"), what: T("동결이 효력을 내기 바로 전에, 제재 대상 USDT 주소 1,990개 중 146개(7.34%)와 USDC 주소 123개 중 23개(18.7%)는 잔고가 이미 0이었어요.", "Just before the freeze took effect, 146 of 1,990 sanctioned USDT addresses (7.34%) and 23 of 123 USDC addresses (18.7%) already had a zero balance.") },
    ],
    diagram: {
      lanes: [IS_USDT_SIGNERS, IS_CHAIN, IS_TARGET, IS_SIGNERS],
      msgs: [
        m(0, 1, "plain", "첫 서명자가 동결을 제출한다", "The first signer submits the freeze"),
        m(1, 2, "bad", "동결하려는 뜻이 체인에 먼저 보인다", "The intent shows on chain first"),
        m(2, 2, "bad", "그사이 돈이 빠져나갈 수 있다", "Funds can leave in the meantime"),
        m(0, 1, "plain", "실행은 몇 시간 뒤에 온다", "Execution comes hours later"),
        m(3, 3, "stop", "서명 둘을 체인 밖에서 모은다", "Two signatures gathered off chain"),
        m(3, 1, "stop", "완성된 트랜잭션 하나를 비공개로 보낸다", "One finished tx, sent privately"),
        m(1, 2, "stop", "예고 없이 한 번에 묶인다", "Frozen at once, with no warning"),
      ],
    },
    code: {
      note: T("동결 승인을 모으는 두 방법으로, 아래쪽은 서명 둘을 체인 밖에서 모아 동결과 한 트랜잭션에 실어 보내니 실행 전에는 체인에 아무것도 드러나지 않아요.", "Two ways to gather the approvals for a freeze: the second collects two signatures off chain and sends them with the freeze in one transaction, so nothing shows on chain before it runs."),
      bad: `// stage 1: the first signer's proposal is stored on chain, where the target can read it
function submit(address target) external onlySigner returns (uint256 id) {
    id = proposals.length;
    proposals.push(Proposal(target, 1));
    approved[id][msg.sender] = true;
}
// stage 2: hours later, the second approval runs it
function approve(uint256 id) external onlySigner {
    if (approved[id][msg.sender]) revert AlreadyApproved(id);
    approved[id][msg.sender] = true;
    if (++proposals[id].approvals >= 2) jkrw.freeze(proposals[id].target);
}`,
      good: `// one call carries two signatures over (target, caseId); nothing is on chain before it
function freezeWithApprovals(address target, bytes32 caseId, bytes[] calldata sigs) external {
    if (sigs.length < 2) revert NotEnoughApprovals(sigs.length);
    bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(FREEZE_TYPEHASH, target, caseId)));
    address last;
    for (uint256 i; i < sigs.length; i++) {
        address s = ECDSA.recover(digest, sigs[i]);
        if (!isSigner[s] || s <= last) revert BadApproval(s);   // listed, and each signer once
        last = s;
    }
    jkrw.freeze(target);   // this contract holds jKRW's FREEZER_ROLE
}
// sent by a private route, not the public queue`,
    },
  },
  "issuer-proof": {
    kind: "risk",
    mistakes: [
      { who: IS_ISSUER, what: T("먼저 동결하고 명령의 해시는 나중에 올릴 수도 있어요. 나중에 올린 해시도 공개된 명령과 맞기는 하지만, 그날 명령이 이미 있었다는 증거는 못 돼요. 그래서 이 설계에서는 해시가 없으면 동결도 실행되지 않아요.", "Could freeze first and post the order's hash later. A hash posted later still matches the published order, but no longer shows that the order existed that day. So in this design the freeze doesn't run without the hash.") },
      { who: T("비밀 난수", "The secret random number"), what: T("빠지면 해시가 약해져요. 대상 주소는 동결에서 이미 드러나니, 정해진 양식을 따르는 명령이라면 사건 번호나 금액을 바꿔 가며 해시해 보는 것만으로 공개 전에 내용을 맞혀 볼 수 있어요.", "Leaving it out weakens the hash. The target is already public in the freeze, so an order in a set form could be found before disclosure by guessing its case number and amount and checking each guess against the hash.") },
      { who: T("ZK 검증 컨트랙트", "The ZK verifier"), what: T("증명이 맞는지만 보고 증명 속 대상이 지금 묶으려는 주소인지 견주지 않으면, 한 사건의 증명으로 아무 주소나 묶을 수 있어요. 대상 주소는 증명의 공개 입력이어야 하고, 컨트랙트가 그 값을 동결할 주소와 맞춰 봐야 해요.", "If it checks only that the proof is valid, and not that the proof's target is the address being frozen, one case's proof could freeze any address. The target must be a public input, and the contract must compare it with the address.") },
    ],
    diagram: {
      lanes: [IS_ISSUER, IS_SIGNERS, IS_JKRW, IS_ANYONE],
      msgs: [
        m(0, 0, "plain", "명령, 대상, 비밀 난수를 묶어 해시한다", "Hashes order, target and a secret"),
        m(1, 2, "bad", "해시 없이 먼저 동결한다면", "If it freezes first, with no hash"),
        m(0, 2, "bad", "명령의 해시를 나중에 올린다", "Posts the order's hash afterwards"),
        m(1, 2, "stop", "동결과 해시를 한 트랜잭션에", "Freeze and hash in one transaction"),
        m(0, 3, "stop", "사건이 끝나면 명령과 난수를 공개한다", "Case over: publishes order and secret"),
        m(3, 2, "stop", "해시해서 체인의 기록과 맞춰 본다", "Hashes them, matches the record"),
      ],
    },
    code: {
      note: T("commit을 남기는 두 방법으로, 아래쪽은 해시를 동결 함수의 인자로 받아 같은 트랜잭션에서 저장하니 해시 없는 동결도, 나중에 덧붙인 해시도 생기지 않아요.", "Two ways to leave the commit: the second takes the hash as an argument of the freeze and stores it in the same transaction, so there is no freeze without a hash and no hash added later."),
      bad: `function freeze(address target) external onlyRole(FREEZER_ROLE) {
    frozen[target] = true;
    emit Frozen(target);
}
// the order's hash can be added any time later, so it can be written after the fact
function recordOrder(address target, bytes32 orderHash) external onlyRole(FREEZER_ROLE) {
    orderOf[target] = orderHash;
}
function matches(address target, bytes calldata order, bytes32 salt) external view returns (bool) {
    return keccak256(abi.encode(keccak256(order), target, salt)) == orderOf[target];
}`,
      good: `// the hash travels in the freeze itself: no hash, no freeze
function freeze(address target, bytes32 orderHash) external onlyRole(FREEZER_ROLE) {
    if (orderHash == bytes32(0)) revert NoOrderHash();
    orderOf[target] = orderHash;   // one more storage slot
    frozen[target] = true;
    emit Frozen(target, orderHash);
}
// when the case ends, anyone hashes the published order and salt
function matches(address target, bytes calldata order, bytes32 salt) external view returns (bool) {
    return keccak256(abi.encode(keccak256(order), target, salt)) == orderOf[target];
}`,
    },
  },
  "sto-dividend": {
    kind: "risk",
    mistakes: [
      { who: IS_BACKOFFICE, what: T("기준일 마지막 블록이 아니라 지금 블록의 잔고를 읽으면, 기준일 뒤에 산 사람이 배당을 받고 기준일에 갖고 있던 사람은 못 받아요. 그래서 블록 번호부터 고정해 둬요.", "Reading balances at the latest block instead of the record date's last block would pay whoever bought after the record date and skip whoever held on the day. That is why the block is fixed first.") },
      { who: T("한 번에 보내는 지급", "The one-shot payout"), what: T("jKRW는 동결된 주소로 가는 전송을 되돌려요. 모두에게 한 트랜잭션으로 보내다가 동결된 보유자가 한 명이라도 끼어 있으면, 다른 사람들 몫까지 전부 취소돼요.", "jKRW reverts a transfer to a frozen address. If everyone is paid in one transaction, a single frozen holder undoes everyone else's payment too.") },
      { who: T("소유자명세와의 대조", "The match with the owner list"), what: T("체인의 잔고와 예탁결제원의 소유자명세가 다르면 누군가는 틀린 수량으로 받아요. 잔고의 합이 예탁결제원의 총량과 다르거나 한 줄이라도 어긋나면 지급을 멈춰야 해요.", "If the chain's balances and the depository's owner list differ, someone is paid on the wrong quantity. If the balances don't add up to the depository's total, or any line disagrees, the payout has to stop.") },
    ],
    diagram: {
      lanes: [IS_BACKOFFICE, IS_JKRW, IS_HOLDERS],
      msgs: [
        m(0, 0, "plain", "기준일 마지막 블록의 잔고를 찍는다", "Snapshots balances at the record block"),
        m(0, 0, "plain", "세금을 떼고 사람별 금액을 정한다", "Works out each net amount after tax"),
        m(0, 1, "bad", "모두에게 한 트랜잭션으로 보낸다면", "If it pays everyone in one transaction"),
        m(1, 0, "bad", "동결된 한 명 때문에 전부 되돌려진다", "One frozen holder reverts it all"),
        m(0, 1, "stop", "보내기 전에 frozen()을 묻는다", "Asks frozen() before each payment"),
        m(1, 2, "stop", "나머지 보유자에게 jKRW가 간다", "The other holders get their jKRW"),
        m(0, 0, "stop", "동결된 몫은 법원 결정까지 따로 둔다", "The frozen share waits for the court"),
      ],
    },
    code: {
      note: T("배당을 한 트랜잭션으로 모두에게 보내는 함수로, 아래쪽은 보내기 전에 jKRW의 frozen()을 물어 동결된 주소의 몫은 보내지 않고 따로 적어 둬요.", "A payout that pays every holder in one transaction: the second asks jKRW's frozen() first, and sets a frozen address's share aside instead of sending it."),
      bad: `// one transaction pays every holder on the record-date list
function pay(address[] calldata holders, uint256[] calldata net) external onlyBackOffice {
    for (uint256 i; i < holders.length; i++) {
        jkrw.transfer(holders[i], net[i]);   // AddressFrozen for one holder reverts the whole loop
    }
}`,
      good: `function pay(address[] calldata holders, uint256[] calldata net) external onlyBackOffice {
    for (uint256 i; i < holders.length; i++) {
        if (jkrw.frozen(holders[i])) {
            heldBack[holders[i]] += net[i];   // stays here until a court decides
            continue;
        }
        jkrw.transfer(holders[i], net[i]);
    }
}`,
    },
  },
  "sto-dvp": {
    kind: "risk",
    mistakes: [
      { who: IS_DVP, what: T("증권 토큰 10개를 먼저 보내고 10만 jKRW는 다음 트랜잭션에서 받는다면, 그사이 매수자의 jKRW가 모자라거나 동결됐을 때 매도자는 증권만 넘기고 돈은 못 받아요.", "If it sent the 10 security tokens first and took the 100,000 jKRW in a second transaction, and the buyer's jKRW ran short or was frozen in between, the seller would have delivered without being paid.") },
      { who: T("자격 확인", "The credential check"), what: T("주문할 때 한 번만 보면, 결제 전에 자격이 끝난 주소에도 증권이 갈 수 있어요. 그래서 증권 토큰이 옮겨 가는 순간 받는 주소의 표시를 다시 보고, 표시가 없으면 대금까지 함께 되돌려요.", "Checked only at order time, it could let a security reach an address whose credential lapsed before settlement. So the token checks the mark again as it moves, and if the mark is missing the payment reverts with it.") },
      { who: T("증권사", "Securities firms"), what: T("기존 길에서는 체결 뒤 이틀 동안 상대가 결제하지 못할 위험을 안고, 그에 대비해 담보를 쌓아 둬요.", "On the usual path they carry the risk of the other side failing to settle for the two days after the trade, and hold collateral against it.") },
    ],
    diagram: {
      lanes: [IS_SELLER, IS_DVP, IS_BUYER],
      msgs: [
        m(1, 1, "plain", "체결: 10개를 하나에 1만 원에", "Matched: 10 units at 10,000 won"),
        m(0, 2, "bad", "증권 10개가 먼저 넘어간다면", "If the 10 tokens move first"),
        m(2, 2, "bad", "jKRW가 모자라거나 동결됐다", "The buyer's jKRW is short or frozen"),
        m(2, 0, "bad", "대금은 끝내 오지 않는다", "The payment never arrives"),
        m(1, 1, "stop", "settle(): 증권과 대금을 한 트랜잭션에", "settle(): both legs in one transaction"),
        m(1, 0, "stop", "대금이 실패하면 증권도 되돌린다", "Payment fails: delivery reverts too"),
      ],
    },
    code: {
      note: T("증권과 대금을 옮기는 두 방법으로, 아래쪽은 증권과 jKRW를 한 함수에서 옮겨서 어느 쪽이 실패해도 트랜잭션 전체가 되돌려져요.", "How the two legs move: the second moves the security and the jKRW in one function, so if either fails the whole transaction reverts."),
      bad: `// the two legs as two calls, sent in two transactions
function deliver(uint256 id) external onlyBackOffice {
    Trade storage t = trades[id];
    security.transferFrom(t.seller, t.buyer, t.units);   // 10 tokens to the buyer
}
function pay(uint256 id) external onlyBackOffice {
    Trade storage t = trades[id];
    jkrw.transferFrom(t.buyer, t.seller, t.price);       // 100,000 jKRW, if it is still there
}
// a short or frozen buyer fails here, after the seller has delivered`,
      good: `// both legs in one call
function settle(uint256 id) external onlyBackOffice {
    Trade storage t = trades[id];
    security.transferFrom(t.seller, t.buyer, t.units);   // the token checks the buyer's credential mark
    jkrw.transferFrom(t.buyer, t.seller, t.price);       // reverts if short or frozen
}
// either leg fails: the whole transaction reverts, and neither moves`,
    },
  },
  // JBacked: lib/jbacked-*.ts and the backed-demo contracts (BackedFactory, IssueDesk, ShareFeed, TrackerToken).
  // JBacked, JCustody, JYSE, JAYX and the prices are all make-believe. Each code popup shows a different check.
  "jbacked-1": {
    kind: "risk",
    mistakes: [
      { who: JB_ISSUER, what: T("주문을 받고도 증권사가 사지 않으면 fill을 끝내 부르지 않을 수 있어요. 데모에서는 그동안 1,000 jUSD를 창구가 들고 있고, 60초가 지나면 고객이 취소하고 돌려받을 수 있어요.", "Could take the order and never call fill if the broker never buys. In the demo the desk holds the 1,000 jUSD meanwhile, and after 60 seconds the client may cancel and take it back.") },
      { who: JB_CUSTODY, what: T("증권사가 산 10주를 피드에 알려야 발행이 돼요. 보고가 늦으면 fill이 통째로 되돌려지고, 주문은 돈을 든 채 창구에서 기다려요.", "Must report the 10 shares before anything is minted. If the report is late, fill reverts as a whole and the order waits at the desk with the money.") },
    ],
    diagram: {
      lanes: [JB_CLIENT, JB_DESK, JB_ISSUER],
      msgs: [
        m(0, 1, "plain", "1,000 jUSD로 주문한다", "Orders with 1,000 jUSD"),
        m(0, 2, "bad", "발행사에 곧장 보낸다면", "If paid straight to the issuer"),
        m(2, 0, "bad", "사지 않으면 돌려받을 길이 없다", "Never bought: no way to get it back"),
        m(1, 1, "stop", "돈은 창구가 들고 기다린다", "The desk holds the money and waits"),
        m(1, 2, "stop", "fill: 발행하면서 발행사에 넘긴다", "fill: released to the issuer on mint"),
        m(0, 1, "stop", "60초 넘게 답이 없으면 취소한다", "No answer in 60 s: the client cancels"),
      ],
    },
    code: {
      note: T("주문한 돈이 어디에서 기다리느냐의 차이예요. 데모의 창구는 돈을 들고 있다가 토큰을 발행할 때만 발행사에 넘기고, 60초 동안 답이 없으면 고객이 혼자 돌려받게 해요.", "The difference is where the order's money waits. The demo's desk holds it, hands it to the issuer only when the tokens are minted, and lets the client take it back alone after 60 seconds with no answer."),
      bad: `function requestIssue(uint256 amount) external running approvedWallet returns (uint256 id) {
    id = _requests.length;
    _requests.push(Request(msg.sender, Kind.Issue, Status.Open, uint64(block.timestamp), 0, amount, 0, 0));
    jusd.safeTransferFrom(msg.sender, issuer, amount);   // straight to the issuer
}
// if the broker never buys, nothing brings the 1,000 jUSD back`,
      good: `function requestIssue(uint256 amount) external running approvedWallet returns (uint256 id) {
    id = _requests.length;
    _requests.push(Request(msg.sender, Kind.Issue, Status.Open, uint64(block.timestamp), 0, amount, 0, 0));
    jusd.safeTransferFrom(msg.sender, address(this), amount);   // the desk holds it
}
// fill() mints the tokens first, then sends r.jusd on to the issuer
function cancel(uint256 id) external {
    Request storage r = _request(id);
    if (r.client != msg.sender) revert NotYourRequest(id);
    if (r.status != Status.Open) revert NotOpen(id);
    uint256 at = r.openedAt + cancelAfter;   // 60 seconds in the demo
    if (!defaulted && block.timestamp < at) revert TooEarly(at);
    r.status = Status.Cancelled;
    if (r.kind == Kind.Issue) jusd.safeTransfer(r.client, r.jusd);
}`,
    },
  },
  "jbacked-2": {
    kind: "shown",
    mistakes: [
      { who: JB_ISSUER, what: T("새 주식 없이 자기 앞으로 jJAYX 5개를 더 찍으려 해요(issueTo). 창구는 발행사의 말을 따르지만, 토큰이 15개 대 10주를 보고 NotCovered로 되돌려요.", "Asks the desk for 5 more jJAYX, to itself, with no new shares (issueTo). The desk obeys the issuer, but the token sees 15 tokens on 10 shares and reverts with NotCovered.") },
      { who: JB_CUSTODY, what: T("15주가 있다고 알리지만, 찍힌 시각이 한 시간하고 1초 전이에요. 한 시간이 넘은 보고는 세지 않아서 이번에는 StaleReport로 또 거절돼요.", "Reports 15 shares, stamped an hour and one second ago. A report over an hour old doesn't count, so the mint is refused again, this time with StaleReport.") },
      { who: T("토큰의 검사", "The token's check"), what: T("토큰 수를 보고된 숫자와 견줄 뿐, 진짜 금고는 볼 수 없어요. 수탁 기관이 한 시간 안에 15주라고 거짓으로 알렸다면 5개는 발행됐을 거예요.", "Compares the supply with the reported number and can't see a real vault. Had the custodian falsely reported 15 shares within the hour, the 5 would have been minted.") },
    ],
    diagram: {
      lanes: [JB_ISSUER, JB_DESK, JB_TOKEN, JB_CUSTODY],
      msgs: [
        m(0, 1, "bad", "issueTo: 자기에게 5개 더", "issueTo: 5 more, to itself"),
        m(1, 2, "plain", "토큰의 mint를 부른다", "Calls the token's mint"),
        m(3, 2, "plain", "마지막 보고: 10주", "Last report: 10 shares"),
        m(3, 2, "bad", "15주라는 보고, 단 1시간 1초 전", "A report of 15, but 1 h 1 s old"),
        m(2, 2, "stop", "15개 > 10주: NotCovered", "15 tokens > 10 shares: NotCovered"),
        m(2, 2, "stop", "한 시간 넘은 보고: StaleReport", "Over an hour old: StaleReport"),
        m(2, 0, "stop", "토큰은 그대로 10개", "The supply stays at 10"),
      ],
    },
    code: {
      note: T("토큰의 mint 함수예요. 아래쪽은 발행하기 전에 수탁 기관의 보고를 읽고, 한 시간이 넘었거나 발행 뒤의 토큰 수(올림)를 받쳐 주지 못하면 되돌려요.", "The token's own mint. The second reads the custodian's report first, and reverts if it is over an hour old or doesn't cover the supply after the mint, rounded up."),
      bad: `function mint(address to, uint256 amount) external onlyDesk returns (uint256 u) {
    uint256 m = multiplier();
    u = Math.mulDiv(amount, ONE, m);
    // only the desk may call, and the desk does what the issuer asks:
    // 15 tokens on 10 shares go through
    _move(address(0), to, u, Math.mulDiv(u, m, ONE));
}`,
      good: `function mint(address to, uint256 amount) external onlyDesk returns (uint256 u) {
    uint256 m = multiplier();
    u = Math.mulDiv(amount, ONE, m);

    (, int256 answer,, uint256 updatedAt,) = feed.latestRoundData();
    if (updatedAt + HEARTBEAT < block.timestamp) revert StaleReport(updatedAt);   // 1 hour
    uint256 shares = answer > 0 ? uint256(answer) : 0;
    uint256 supplyAfter = Math.mulDiv(totalUnits + u, m, ONE, Math.Rounding.Ceil);
    if (supplyAfter > shares) revert NotCovered(supplyAfter, shares);

    _move(address(0), to, u, Math.mulDiv(u, m, ONE));
}`,
    },
  },
  "jbacked-3": {
    kind: "risk",
    mistakes: [
      { who: JB_ISSUER, what: T("승인 명단을 보유자 명단으로 여길 수 있어요. 명단이 지키는 건 창구뿐이에요. 토큰을 보낼 때는 동결된 주소인지만 보니, 한 번도 확인하지 않은 지갑도 jJAYX를 가질 수 있어요.", "Could take its approved list for the list of holders. The list guards only the desk: a transfer checks just for frozen addresses, so a wallet it never checked can hold jJAYX.") },
      { who: JB_OUTSIDER, what: T("보유자에게서 받은 jJAYX를 창구에 되팔 수도 없어요. requestRedeem에도 같은 확인이 붙어 있어서, 다른 사람에게 팔거나 발행사가 망했을 때 돌려받는 길(시나리오 8)만 남아요.", "Can't sell its jJAYX back at the desk either: requestRedeem has the same check. What's left is selling to someone else, or claiming if the issuer fails (scenario 8).") },
    ],
    diagram: {
      lanes: [JB_OUTSIDER, JB_CLIENT, JB_DESK, JB_TOKEN],
      msgs: [
        m(0, 2, "plain", "100 jUSD로 사겠다고 한다", "Asks to buy with 100 jUSD"),
        m(1, 3, "plain", "바깥 지갑에 2 jJAYX를 보낸다", "Sends 2 jJAYX to the outside wallet"),
        m(3, 0, "bad", "명단은 묻지 않는다: 도착", "No list asked: it arrives"),
        m(2, 2, "stop", "주문한 지갑을 명단에서 찾는다", "Looks up the ordering wallet"),
        m(2, 0, "stop", "없다: WalletNotApproved로 되돌린다", "Not listed: reverts, WalletNotApproved"),
      ],
    },
    code: {
      note: T("창구에 주문하는 함수에 명단 확인을 붙인 것과 안 붙인 것이에요. 이 확인은 창구에만 있어서, 지갑끼리 토큰을 보내는 것은 막지 못해요.", "The desk's order function without and with the list check. The check lives at the desk only, so it can't stop wallets sending the token to each other."),
      bad: `// anyone may hand money to the desk
function requestIssue(uint256 amount) external running returns (uint256 id) {
    if (amount == 0) revert ZeroAmount();
    id = _requests.length;
    _requests.push(Request(msg.sender, Kind.Issue, Status.Open, uint64(block.timestamp), 0, amount, 0, 0));
    jusd.safeTransferFrom(msg.sender, address(this), amount);
}`,
      good: `modifier approvedWallet() {
    if (!wallets[msg.sender]) revert WalletNotApproved(msg.sender);
    _;
}

function requestIssue(uint256 amount) external running approvedWallet returns (uint256 id) {
    if (amount == 0) revert ZeroAmount();
    id = _requests.length;
    _requests.push(Request(msg.sender, Kind.Issue, Status.Open, uint64(block.timestamp), 0, amount, 0, 0));
    jusd.safeTransferFrom(msg.sender, address(this), amount);
}
// requestRedeem carries it too; the token's transfer never reads this list`,
    },
  },
  "jbacked-4": {
    kind: "risk",
    mistakes: [
      { who: JB_CUSTODY, what: T("토큰 4개가 타기 전에 6주를 알리면, 그 사이 토큰 10개가 주식 6주에 기대요. 토큰의 covered()도 거짓이 돼요. 데모는 먼저 태우고 나서 알려요.", "If it reports 6 shares before the 4 tokens burn, 10 tokens stand on 6 shares in between, and the token's covered() reads false. The demo burns first and reports after.") },
      { who: JB_ISSUER, what: T("400 jUSD를 자기 지갑에서, 토큰을 태우는 바로 그 호출(pay) 안에서 줘요. 돈이 없으면 호출 전체가 되돌려지고, 토큰은 창구에서 기다리다 60초 뒤 고객이 취소해 돌려받을 수 있어요.", "Pays the 400 jUSD from its own wallet, in the same call (pay) that burns the tokens. Without the money the whole call reverts; the tokens wait at the desk, and after 60 seconds the client may cancel and take them back.") },
    ],
    diagram: {
      lanes: [JB_CLIENT, JB_DESK, JB_ISSUER, JB_CUSTODY],
      msgs: [
        m(0, 1, "plain", "4 jJAYX를 맡긴다", "Hands in 4 jJAYX"),
        m(2, 2, "plain", "증권사를 시켜 4주를 100달러에 판다", "Has the broker sell 4 at $100"),
        m(3, 3, "bad", "먼저 6주라고 알린다면", "If it reports 6 shares first"),
        m(1, 1, "bad", "그 사이 토큰 10개에 주식 6주", "10 tokens on 6 shares in between"),
        m(1, 0, "stop", "pay: 400 jUSD를 주고 4개를 태운다", "pay: 400 jUSD out, 4 tokens burned"),
        m(3, 3, "stop", "태운 뒤에야 6주를 알린다", "Reports 6 only after the burn"),
        m(1, 1, "stop", "토큰도 주식도 6", "Tokens and shares both 6"),
      ],
    },
    code: {
      note: T("되팔기의 두 걸음, 토큰을 태우는 pay와 수탁 기관의 보고를 어떤 순서로 하느냐예요. 데모는 토큰을 먼저 줄이고 주식을 나중에 줄여서, 주식이 토큰보다 적은 순간이 없어요.", "The two steps of a sale, pay (which burns the tokens) and the custodian's report, in either order. The demo lowers the tokens first and the shares after, so there is never a moment with fewer shares than tokens."),
      bad: `// a sale, with the two steps the other way round
const sold = (r.units * (await multiplierOf(d))) / ONE;
const amount = proceedsFor(sold, m.price);
await report(d, (await sharesOf(d)).shares - sold);   // 6 shares, while 10 tokens exist
await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "pay", args: [BigInt(id), amount] });
// until pay lands, covered() is false`,
      good: `// a sale: the tokens go down first, then the shares
const sold = (r.units * (await multiplierOf(d))) / ONE;   // the tokens the desk will burn
const amount = proceedsFor(sold, m.price);
await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "pay", args: [BigInt(id), amount] });
await report(d, (await sharesOf(d)).shares - sold);   // 6, after the burn
// a buy runs the other way round: report the new shares, then fill`,
    },
  },
  "jbacked-5": {
    kind: "risk",
    mistakes: [
      { who: JB_BROKER, what: T("주말에는 JYSE의 공식 가격이 금요일 밤 마지막 가격에 멈춰 있어요. 그 가격으로 주문을 채우면 아무도 사지 않은 주식만큼 토큰이 생겨요. 데모의 증권사는 BrokerClosed로 멈추고, 주문은 기다려요.", "On a weekend JYSE's official price stays at Friday evening's last one. Filling an order at it would mint tokens for shares nobody bought. The demo's broker stops with BrokerClosed, and the order waits.") },
      { who: JB_CLIENT, what: T("500 jUSD가 월요일까지 창구에 묶여요. 그래도 60초가 지나면 취소하고 돌려받을 수 있어요.", "Its 500 jUSD sits at the desk until Monday. Still, after 60 seconds it may cancel and take the money back.") },
      { who: JB_LENDER, what: T("jJAYX는 주말 내내 지갑 사이를 오가지만, JYSE가 열릴 때까지 새 공식 가격이 없어요. 담보로 잡은 쪽이 어떻게 해야 하는지는 Weekend Price 데모에서 이어져요.", "jJAYX moves between wallets all weekend, but there is no new official price until JYSE opens. What a lender holding it as collateral should do is the Weekend Price demo.") },
    ],
    diagram: {
      lanes: [JB_CLIENT, JB_DESK, JB_BROKER, JB_OUTSIDER],
      msgs: [
        m(0, 1, "plain", "토요일: 500 jUSD로 주문한다", "Saturday: orders with 500 jUSD"),
        m(2, 2, "bad", "금요일 마지막 가격으로 채운다면", "If it fills at Friday's last price"),
        m(0, 3, "plain", "그 사이에도 3 jJAYX를 보낸다", "Meanwhile sends 3 jJAYX"),
        m(2, 2, "stop", "JYSE가 닫혔다: BrokerClosed", "JYSE is closed: BrokerClosed"),
        m(1, 1, "stop", "창구가 주문과 500 jUSD를 들고 있다", "The desk holds the order and 500 jUSD"),
        m(2, 1, "stop", "월요일: 5주를 사서 채운다", "Monday: buys 5 shares, fills it"),
      ],
    },
    code: {
      note: T("증권사가 주문 하나를 처리하는 함수예요. 아래쪽은 먼저 JYSE가 열려 있는지 보고, 닫혀 있으면 BrokerClosed를 던져서 주문이 돈을 든 채 창구에서 기다리게 해요.", "The broker's step that works an order. The second first asks whether JYSE is open and throws BrokerClosed if not, so the order waits at the desk with its money."),
      bad: `export async function work(d: Desk, id: number, m: Market) {
  // no look at the clock: on a weekend the official price is Friday evening's last one
  const r = await publicOf(FORK).readContract({ address: d.desk, abi: deskAbi, functionName: "request", args: [BigInt(id)] });
  const bought = sharesFor(r.jusd, m.price);
  await report(d, (await sharesOf(d)).shares + bought);   // shares nobody bought
  await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "fill", args: [BigInt(id), bought] });
}`,
      good: `export function mustBeOpen(t: Date = new Date()): Quote {
  const q = brokerQuote(t);
  if (!q.open) throw new BrokerClosed(q.session);   // session "weekend"
  return q;
}

export async function work(d: Desk, id: number, m: Market) {
  mustBeOpen(m.at);   // closed: throws, and the order waits at the desk
  const r = await publicOf(FORK).readContract({ address: d.desk, abi: deskAbi, functionName: "request", args: [BigInt(id)] });
  const bought = sharesFor(r.jusd, m.price);
  await report(d, (await sharesOf(d)).shares + bought);
  await write(FORK, { from: d.issuer, address: d.desk, abi: deskAbi, functionName: "fill", args: [BigInt(id), bought] });
}`,
    },
  },
  "jbacked-6": {
    kind: "risk",
    mistakes: [
      { who: JB_ISSUER, what: T("JCustody가 10.1주를 알린 뒤에 배수를 올려요. 토큰은 배수 예약을 주식 수와 견주지 않아서, 순서를 바꾸면 한동안 토큰 10.1개가 주식 10주에 기대요.", "Raises the multiplier after JCustody reports 10.1 shares, not before. The token doesn't compare an announcement with the shares, so the other order would leave 10.1 tokens on 10 shares for a while.") },
      { who: T("jJAYX를 맡은 컨트랙트", "A contract holding jJAYX"), what: T("대출 서비스나 풀처럼 남의 jJAYX를 맡은 컨트랙트도 아무 거래 없이 잔고가 10에서 10.1로 늘어요. 10개라고 적어 뒀다면 10개만 돌려주고 0.1개는 남겨요.", "A lender, a pool, or anything holding jJAYX for someone sees 10 become 10.1 with no transfer. If it wrote down 10 tokens, it gives back 10 and keeps the 0.1.") },
    ],
    diagram: {
      lanes: [JB_CUSTODY, JB_ISSUER, JB_TOKEN, T("jJAYX를 맡은 컨트랙트", "Contract holding jJAYX")],
      msgs: [
        m(0, 0, "plain", "배당 10달러로 0.1주를 더 산다", "Buys 0.1 share with the $10 dividend"),
        m(0, 2, "plain", "10.1주를 알린다", "Reports 10.1 shares"),
        m(1, 2, "plain", "배수를 1.00에서 1.01로 올린다", "Raises the multiplier: 1.00 to 1.01"),
        m(2, 3, "plain", "보낸 사람 없이 10개가 10.1개로", "10 becomes 10.1, with no transfer"),
        m(3, 3, "bad", "적어 둔 10개만 돌려준다", "Gives back the 10 it wrote down"),
        m(3, 3, "stop", "토큰 수 대신 단위를 적어 둔다", "Writes down units, not tokens"),
        m(3, 3, "stop", "단위로 돌려준다: 10.1개", "Gives back the units: 10.1 tokens"),
      ],
    },
    code: {
      note: T("jJAYX를 맡아 두는 컨트랙트가 무엇을 적어 두느냐예요. 데모의 창구는 토큰 수 대신 단위를 적어서, 기다리는 동안 배당이나 분할이 와도 그만큼 함께 돌려줘요.", "What a contract holding jJAYX writes down. The demo's desk records units instead of tokens, so a dividend or a split that lands while it waits goes back to the client too."),
      bad: `// a contract that holds jJAYX for someone and writes down tokens
token.transferFrom(msg.sender, address(this), tokens);   // 10 tokens
_requests.push(Request(msg.sender, Kind.Redeem, Status.Open, uint64(block.timestamp), 0, 0, tokens, 0));

// ...the multiplier goes from 1.00 to 1.01...

// gives back the 10 it wrote down; the 0.1 from the dividend stays behind
token.transfer(r.client, r.tokens);`,
      good: `// IssueDesk.requestRedeem: a sale waiting for the broker
uint256 before = token.units(address(this));
token.transferFrom(msg.sender, address(this), tokens);
uint256 held = token.units(address(this)) - before;   // units don't move with the multiplier
_requests.push(Request(msg.sender, Kind.Redeem, Status.Open, uint64(block.timestamp), 0, 0, tokens, held));

// ...the multiplier goes from 1.00 to 1.01...

// IssueDesk.cancel: the same units go back, now worth 10.1 tokens
token.transferUnits(r.client, r.units);`,
    },
  },
  "jbacked-7": {
    kind: "shown",
    mistakes: [
      { who: JB_ISSUER, what: T("분할은 지금 일어나는데 배수 2.00을 한 시간 뒤로 잡아요. JCustody는 이미 20주를 알렸지만, 그 한 시간 동안 고객의 토큰은 여전히 10개로 보여요.", "Lets the split happen now but sets the 2.00 multiplier for an hour later. JCustody already reports 20 shares, yet for that hour the client's tokens still show 10.") },
      { who: JB_LENDER, what: T("600 jUSD를 빌려 주고, 담보가 그 125%인 750 아래로 내려가면 청산해요. 50달러짜리 10개, 500 jUSD를 보고 멀쩡한 대출을 청산하게 돼요.", "Lent 600 jUSD and liquidates below 125% of it, 750. It sees 10 tokens at $50, 500 jUSD, and would liquidate a healthy loan.") },
      { who: T("토큰의 검사", "The token's checks"), what: T("아무것도 잡지 못해요. 토큰 10개에 주식 20주라 covered()는 참이고, 배수 예약은 주식 수와 견주지 않아요.", "Catch nothing. 10 tokens on 20 shares is covered, and an announced multiplier isn't compared with the shares.") },
    ],
    diagram: {
      lanes: [JB_ISSUER, JB_CUSTODY, JB_TOKEN, JB_LENDER],
      msgs: [
        m(1, 2, "plain", "1주가 2주로: 20주를 알린다", "2-for-1: reports 20 shares"),
        m(0, 2, "bad", "배수 2.00을 한 시간 뒤로 잡는다", "Sets 2.00 for an hour later"),
        m(2, 3, "bad", "그 한 시간 동안 10개로 보인다", "Shows 10 tokens for that hour"),
        m(3, 3, "bad", "50달러로 500 jUSD < 750: 청산", "At $50, 500 < 750: liquidate"),
        m(0, 2, "stop", "분할 시각 T에 바뀌도록 미리 잡는다", "Schedules 2.00 ahead, for time T"),
        m(2, 2, "stop", "T부터 multiplier()가 2.00을 읽는다", "From T, multiplier() reads 2.00"),
        m(2, 3, "stop", "20개 × 50달러 = 1,000 jUSD", "20 tokens × $50 = 1,000 jUSD"),
      ],
    },
    code: {
      note: T("분할 때 배수를 언제 바꾸느냐예요. 아래쪽은 분할 시각을 미리 알려 두고, 토큰은 그 시각이 지나면 배수를 읽는 순간 새 값을 써서 그때 체인에서 따로 할 일이 없어요.", "When the multiplier changes in a split. The second announces the split's time ahead, and the token uses the new value whenever it is read after that, so nothing has to run on chain at that moment."),
      bad: `// the split happens now: the custodian already holds 20 shares
await report(late, TOKENS(20));
// the issuer moves the multiplier an hour later
await schedule(late, 2n * 10n ** 18n, (await chainTime()) + 3600n);
// for that hour: 10 jJAYX x $50 = 500 jUSD, under the lender's 750`,
      good: `// announced ahead, in force at the moment of the split
const T = (await chainTime()) + 3n;   // the split, 3 seconds away in the demo
await schedule(d, 2n * 10n ** 18n, T);
// ...after T the custodian reports 20 shares

// in the token (Solidity): read lazily, so nothing has to run at T
function multiplier() public view returns (uint256) {
    return block.timestamp >= nextActiveAt ? nextMultiplier : _multiplier;
}`,
    },
  },
  "jbacked-8": {
    kind: "shown",
    mistakes: [
      { who: JB_ISSUER, what: T("망해요. 부도를 알릴 수 있는 건 담보 관리인뿐이고(declareDefault), 그 순간부터 창구는 새 주문을 DeskStopped로 되돌려요.", "Fails. Only the Security Agent can declare it (declareDefault), and from then on the desk reverts every new order with DeskStopped.") },
      { who: JB_AGENT, what: T("JCustody의 10주를 100달러가 아니라 95달러에 팔아 950 jUSD를 가져와요. 보유자는 토큰 하나에 5달러씩 잃어요.", "Sells JCustody's 10 shares at $95, not the $100 they cost, and brings 950 jUSD. Every holder loses $5 a token.") },
      { who: JB_OUTSIDER, what: T("창구에서 승인받은 적은 없지만 jJAYX 3개를 갖고 있어요. 돌려받기는 토큰을 가진 누구에게나 열려 있어서, 고객이 7개로 665 jUSD를 받듯 3개로 285 jUSD를 받아요.", "Was never approved at the desk but holds 3 jJAYX. A claim is open to anyone holding the token, so it gets 285 jUSD for its 3, as the client gets 665 for its 7.") },
    ],
    diagram: {
      lanes: [JB_ISSUER, JB_AGENT, JB_DESK, T("보유자", "Holders")],
      msgs: [
        m(0, 0, "bad", "JBacked가 망한다", "JBacked fails"),
        m(1, 2, "plain", "10주를 95달러에 팔아 950 jUSD를 넣는다", "Sells 10 at $95, brings 950 jUSD"),
        m(2, 2, "plain", "창구가 멈춘다: 새 주문은 DeskStopped", "Desk stops: new orders get DeskStopped"),
        m(3, 2, "bad", "남은 단위로 나누면 마지막은 못 받는다", "Shared by units left: last ones unpaid"),
        m(2, 2, "stop", "부도 순간의 단위 수를 한 번 적는다", "Counts the units once, at the default"),
        m(2, 3, "stop", "고객의 7개: 665 jUSD", "Client's 7 tokens: 665 jUSD"),
        m(2, 3, "stop", "바깥 지갑의 3개: 285 jUSD", "Outside wallet's 3: 285 jUSD"),
      ],
    },
    code: {
      note: T("보유자마다 받을 몫을 무엇으로 나누느냐예요. 돌려받을 때마다 토큰이 타서 남은 단위가 줄어드니, 데모의 창구는 부도 순간의 단위 수를 한 번 적어 두고 그것으로 나눠요.", "What each holder's share is divided by. Every claim burns tokens, so the units left keep shrinking; the demo's desk counts the units once, at the default, and divides by that."),
      bad: `function claim() external returns (uint256 paid) {
    if (!defaulted) revert NotDefaulted();
    uint256 u = token.units(msg.sender);
    paid = Math.mulDiv(proceeds, u, token.totalUnits());   // the units left now
    token.burnUnits(msg.sender, u);
    jusd.safeTransfer(msg.sender, paid);
}
// proceeds stays 950 while claims burn units: the client's 7 get 665,
// then the other 3 are owed all 950, and only 285 is left`,
      good: `function declareDefault(uint256 amount) external {
    if (msg.sender != securityAgent) revert NotTheSecurityAgent();
    defaulted = true;
    proceeds = amount;
    defaultUnits = token.totalUnits();   // counted once, when the issuer fails
    jusd.safeTransferFrom(msg.sender, address(this), amount);
}

function claim() external returns (uint256 paid) {
    if (!defaulted) revert NotDefaulted();
    uint256 u = token.units(msg.sender);
    paid = Math.mulDiv(proceeds, u, defaultUnits);   // 7/10 and 3/10 of 950
    token.burnUnits(msg.sender, u);
    jusd.safeTransfer(msg.sender, paid);
}`,
    },
  },
  // OTC: three flows from Korean news articles (SBS Biz and Wikitree on KDAC, Herald on NextBlock, ZDNet Korea on the draft law).
  // They describe a filing, a business being built and a draft law; nothing in them went wrong, so all three are `risk` and
  // every row names a role. There is no demo code: each code popup is an illustration of one check, and each shows a different one.
  "otc-kdac": {
    kind: "risk",
    mistakes: [
      { who: T("수탁사(중개자)", "Custodian (as broker)"), what: T("팔 고객이 없을 때 자기 코인으로 직접 팔아 거래를 성사시키고 싶어질 수 있어요. 그러면 중개자가 거래 상대가 되는데, 이 조건에서는 허락되지 않아요. 맞는 고객이 없으면 거래도 없어요.", "Could be tempted to sell from its own coins when no client wants to. That makes the broker a party to the trade, which the condition rules out. No matching client means no trade.") },
      { who: T("직원", "Staff"), what: T("어느 고객이 BTC 100개를 사려는지 누구보다 먼저 알아요. 개인 계좌로 반대편에 서면 직원이 거래 상대가 되는데, 직원도 상대가 될 수 없어요.", "Sees before anyone else which client wants 100 BTC. Taking the other side from a personal account would make staff a party, and staff may not be one either.") },
      { who: T("중개 게시판", "Brokerage board"), what: T("게시판에서는 고객이 자산과 수량을 올리고 다른 고객이 관심을 보여요. 사려는 주문과 팔려는 주문을 여럿 모아 가격대로 한꺼번에 체결하면 거래소처럼 운영하는 셈이라 허락되지 않아요.", "On the board, a client posts the asset and size, and another client shows interest. Gathering many buy and sell orders and matching them by price would be running an exchange, which isn't allowed.") },
    ],
    more: [{ text: T("위키트리: KDAC 중개에 붙은 조건", "Wikitree: the conditions on KDAC's brokering"), url: "https://www.wikitree.co.kr/articles/1182903" }],
    diagram: {
      lanes: [OT_INST_A, OT_DESK, OT_INST_B, OT_HOUSE],
      msgs: [
        m(0, 1, "plain", "BTC 100개를 팔 사람을 찾아 달라고 한다", "Asks for a seller of 100 BTC"),
        m(1, 3, "bad", "팔 고객이 없으면 회사 코인을 내놓는다", "No seller: offers the house's own BTC"),
        m(3, 0, "bad", "중개자가 거래 상대가 된다", "The broker becomes the counterparty"),
        m(1, 1, "stop", "파는 쪽이 회사나 직원이면 거절한다", "House or staff as seller: refused"),
        m(1, 2, "stop", "수탁 고객 B를 찾아 잇는다", "Finds and connects client B"),
        m(0, 2, "stop", "가격과 수량은 A와 B가 정한다", "A and B set the price and size"),
        m(1, 1, "stop", "두 계좌 사이에서 BTC를 옮긴다", "Moves the BTC between the two accounts"),
      ],
    },
    code: {
      note: T("중개자가 두 고객을 잇기 전에 양쪽을 살펴서, 어느 한쪽이라도 회사 자신이나 직원의 계정이면 거절하는 검사를 줄여 보인 예시예요.", "An illustration of the check a broker runs before connecting two clients: if either side is the house itself or a staff account, it refuses."),
      bad: `// connects a buyer with a seller; both coins already sit in custody
function connect(buyer: Account, seller: Account, size: number) {
  if (!buyer.custodyClient || !seller.custodyClient) throw new Error("custody clients only");
  // no look at whose accounts these are: the house or a staff account passes
  return openTicket(buyer, seller, size);   // the two set the price themselves
}`,
      good: `// connects a buyer with a seller; both coins already sit in custody
function connect(buyer: Account, seller: Account, size: number) {
  if (!buyer.custodyClient || !seller.custodyClient) throw new Error("custody clients only");
  for (const side of [buyer, seller]) {
    if (side.isHouse || side.isStaff) throw new Error("the broker may not be a party");
  }
  return openTicket(buyer, seller, size);   // the two set the price themselves
}`,
    },
  },
  "otc-nextblock": {
    kind: "risk",
    mistakes: [
      { who: OT_RFQ, what: T("딜러가 내는 가격은 확정 가격이지만 잠깐만 유효해요. 유효 시간이 지난 견적을 받아들이게 두면 그사이 BTC 값이 움직여서, 딜러가 거절하거나 이미 지나간 가격으로 거래가 돼요.", "A dealer's firm price holds only for a short time. Let the institution accept it after that, and BTC may have moved: the dealer refuses, or the trade fills at a price that is already gone.") },
      { who: OT_DEALERS, what: T("같은 요청을 받은 딜러는 모두 BTC 100개를 살 기관이 있다는 걸 알게 돼요. 답하기 전에 다른 곳에서 먼저 사 두는 딜러가 있으면 기관이 내는 가격이 올라갈 수 있어요.", "Every dealer that gets the request learns a buyer of 100 BTC is coming. One that buys elsewhere first, before it answers, can push up the price the institution pays.") },
      { who: OT_INST, what: T("수량을 확인하지 않고 화면에서 가장 싼 숫자를 고를 수 있어요. 견적은 거래 규모에 따라 달라서, 100개짜리 가격들 옆에 놓인 10개짜리 가격은 보기만큼 좋은 조건이 아니에요.", "Could pick the cheapest number on screen without checking the size. Quotes depend on trade size, so a price for 10 BTC set beside prices for 100 isn't the deal it looks.") },
    ],
    diagram: {
      lanes: [OT_INST, OT_RFQ, OT_DEALERS],
      msgs: [
        m(0, 1, "plain", "BTC 100개를 사려면 얼마인지 묻는다", "How much for 100 BTC?"),
        m(1, 2, "plain", "같은 요청을 딜러 여럿에게 보낸다", "Same request to several dealers"),
        m(2, 1, "plain", "딜러마다 유효 시간이 붙은 확정 가격", "Firm quotes, each with an expiry"),
        m(0, 1, "bad", "가장 좋은 가격을 늦게 받아들인다", "Accepts the best one, too late"),
        m(1, 2, "bad", "지난 견적으로 체결을 보낸다", "Sends the expired quote to fill"),
        m(1, 1, "stop", "유효 시간이 지났다: 거절한다", "Past its expiry: refused"),
        m(1, 0, "stop", "새 견적을 받아 시간 안에 고른다", "Fresh quotes, accepted in time"),
      ],
    },
    code: {
      note: T("기관이 고른 견적을 딜러에게 보내기 전에, 그 견적의 유효 시간이 아직 남았는지 보는 검사를 줄여 보인 예시예요.", "An illustration of the check before an accepted quote goes to the dealer: is the quote still within its time?"),
      bad: `type Quote = { dealer: string; size: number; price: number; expiresAt: number };

function accept(q: Quote, size: number, now: number) {
  if (q.size !== size) throw new Error("quote is for another size");
  // no look at the clock: a price from a minute ago still fills
  return sendFill(q.dealer, size, q.price);   // the dealer sells; the platform only routes
}`,
      good: `type Quote = { dealer: string; size: number; price: number; expiresAt: number };

function accept(q: Quote, size: number, now: number) {
  if (q.size !== size) throw new Error("quote is for another size");
  if (now >= q.expiresAt) throw new Error("quote expired: ask again");
  return sendFill(q.dealer, size, q.price);   // the dealer sells; the platform only routes
}`,
    },
  },
  "otc-kr-dealer": {
    kind: "risk",
    mistakes: [
      { who: T("딜러", "Dealer"), what: T("자기 BTC를 기준으로 가격을 내야 해요. 60개를 가지고 100개짜리 가격을 내면 나머지 40개를 나중에 사야 하고, 그 전에 BTC가 오르면 손실이 자기자본에서 나가요.", "Should price from BTC it owns. Quoting 100 while holding 60 means buying the other 40 later, and if BTC rises first, the loss comes out of its equity.") },
      { who: OT_INST, what: T("딜러 한 곳에만 물으면 가격도 하나만 보여요. 위험만큼 붙인 웃돈이 그 가격 안에 들어 있어서, 다른 견적이 없으면 웃돈이 얼마나 큰지 알 수 없어요.", "Asking one dealer shows one price. The margin for risk is inside it, and without a second quote there's no telling how wide it is.") },
      { who: T("중개와 매매를 함께 하는 회사", "A firm that both brokers and deals"), what: T("법안에서 중개업과 매매업은 따로 받는 인가예요. 둘 다 가진 회사가 중개를 맡은 고객의 주문을 자기 매매 쪽으로 돌리면, 고객은 좋은 가격을 찾아 준 줄 알지만 실은 회사가 자기 가격으로 상대가 된 거예요.", "Under the draft, brokering and dealing are separate licences. A firm holding both could steer a client it brokers for to its own dealing side: the client thinks a good price was found, but the firm was the counterparty, at its own price.") },
    ],
    diagram: {
      lanes: [OT_REGULATOR, OT_INST, OT_DEALER, OT_MARKET],
      msgs: [
        m(0, 2, "plain", "매매업 인가: 자기자본 20억 원 이상", "Licence: at least 2 billion won equity"),
        m(1, 2, "plain", "BTC 100개를 사려면 얼마인지 묻는다", "How much for 100 BTC?"),
        m(2, 1, "bad", "60개만 가지고 100개 가격을 낸다", "Quotes 100 while holding only 60"),
        m(3, 2, "bad", "모자란 40개를 사기 전에 BTC가 오른다", "BTC rises before it buys the other 40"),
        m(2, 2, "stop", "모자란 양을 자기자본 한도와 견준다", "Checks the shortfall against equity"),
        m(2, 1, "stop", "한도를 넘으면 가격을 내지 않는다", "Over the limit: declines to quote"),
      ],
    },
    code: {
      note: T("법안에 적힌 규칙은 아니고, 딜러가 가격을 내기 전에 가진 것보다 많이 팔아 나중에 사야 할 BTC가 자기자본에 견준 한도 안에 드는지 보는 검사를 줄여 보인 예시예요.", "An illustration, not a rule in the draft law: before quoting, the dealer checks that the BTC it would still have to buy stays within a limit set against its equity."),
      bad: `// the dealer answers an institution that wants to buy BTC
function quoteSell(size: number, mid: number) {
  const price = mid * (1 + MARGIN);   // a margin for the risk of holding while BTC moves
  // any size: selling 100 while holding 60 leaves 40 still to buy
  return { size, price };
}`,
      good: `// the dealer answers an institution that wants to buy BTC
function quoteSell(size: number, mid: number) {
  const short = Math.max(0, size - btcOnHand);   // BTC it would still have to buy
  if (short * mid > equity * SHORT_LIMIT) throw new Error("over the position limit");
  const price = mid * (1 + MARGIN);   // a margin for the risk of holding while BTC moves
  return { size, price };
}`,
    },
  },
  // Connector: scenario 1 rests on Robinhood's newsroom post and two help pages (opened 2026-12-23); 2 and 3 on the
  // design in alice docs/tasks/plan-rabbit-verex-connector.md. The cap in 3 is cut down from Verex's exchange
  // (Signatures.sol: setAgent, verifyAgentSignature, _spendAgentLimit). All three are "risk": nothing failed at Robinhood,
  // and the connector is a design. Each code popup shows a different check.
  "connector-robinhood": {
    kind: "risk",
    mistakes: [
      { who: CN_USER, what: T("전용 계좌에 넣은 돈 말고는 따로 정하는 지출 한도가 안내돼 있지 않아요. 에이전트가 100달러를 다 잃을 수도 있고, 그 손실은 사용자가 져요.", "Apart from the money put in the agent's account, no other spending limit is described. The agent could lose all 100 dollars, and the loss is the user's.") },
      { who: CN_AIAPP, what: T("거래는 전용 계좌에서만 하지만, 연결되면 모든 계좌의 번호와 잔고, 주문 내역에 은행 거래 내역까지 읽을 수 있어요. AI 회사로 넘어간 정보는 그 회사의 약관을 따라요.", "It trades only in its own account, but once connected it can read every account's number, balances and order history, even banking activity. Data that reaches the AI provider falls under that provider's terms.") },
      { who: CN_BROKER, what: T("바깥 에이전트가 쓰는 MCP 계좌는 거래마다 승인받는 기능이 기본으로 꺼져 있어요. 사용자가 켜지 않으면 에이전트가 묻지 않고 주문할 수 있고, 그때 막아 주는 건 전용 계좌에 든 돈뿐이에요.", "Trade approvals are off by default for the MCP accounts outside agents use. Unless the user turns them on, the agent can place orders without asking, and only the money in its account holds it back.") },
    ],
    more: [
      { text: T("로빈후드 도움말: 에이전트와 거래하기", "Robinhood help: trading with your agent"), url: "https://robinhood.com/us/en/support/articles/trading-with-your-agent/" },
      { text: T("로빈후드 도움말: 바깥 에이전트 연결하기", "Robinhood help: onboarding an external agent"), url: "https://robinhood.com/us/en/support/articles/agentic-trading-overview/" },
    ],
    diagram: {
      lanes: [CN_USER, CN_BROKER, CN_AIAPP],
      msgs: [
        m(0, 1, "plain", "전용 계좌에 100달러를 넣는다", "Puts $100 in the agent's account"),
        m(0, 2, "plain", "AI 앱의 연결을 허락한다", "Allows the AI app to connect"),
        m(2, 1, "bad", "모든 계좌의 잔고와 내역을 읽는다", "Reads every account's balance, history"),
        m(2, 1, "bad", "묻지 않고 산다: 승인이 기본으로 꺼짐", "Buys unasked: approvals off by default"),
        m(1, 1, "stop", "주문은 전용 계좌에서만 나간다", "Orders run only in the agent account"),
        m(1, 2, "stop", "쓸 수 있는 건 넣어 둔 100달러뿐", "Only the $100 put there can be spent"),
      ],
    },
    code: {
      note: T("두 코드는 에이전트의 주문이 어느 계좌에서 나가는지가 달라요. 아래쪽은 사용자가 연결을 허락할 때 토큰을 전용 계좌 하나에 묶어 두어서, 에이전트가 어떤 계좌 번호를 대든 그 계좌에서만 거래해요.", "Which account an agent's order comes out of: the second ties the token to the agent's own account when the user allows the connection, so whatever account number the agent names, it trades only there."),
      bad: `// the agent names the account in each order
async function placeOrder(token: AgentToken, req: OrderRequest) {
  const account = await accounts.get(req.accountId);
  if (account.ownerId !== token.userId) throw new Error("not your account");
  return broker.submit(account, req);   // the main account passes too
}`,
      good: `// the token was tied to one account when the user allowed it
async function placeOrder(token: AgentToken, req: OrderRequest) {
  const account = await accounts.get(token.agentAccountId);   // req.accountId is never read
  return broker.submit(account, req);   // only the money put there can be spent
}`,
    },
  },
  "connector-propose": {
    kind: "risk",
    mistakes: [
      { who: CN_AI, what: T("마켓 설명에 숨은 한 줄에 속으면, 부탁받은 10 jUSD 대신 60 jUSD나 다른 마켓의 주문을 준비할 수 있어요. 그래도 연결 프로그램에 키가 없어서 혼자서는 사지 못해요.", "A line hidden in a market description could make it prepare 60 jUSD, or another market, instead of the 10 jUSD asked for. Still, the connector holds no key, so it can't buy by itself.") },
      { who: CN_PAGE, what: T("링크에 적힌 말을 그대로 보여 준다면, 화면에는 10 jUSD가 보이는데 실제로 서명할 주문은 60 jUSD일 수 있어요. 설계에서는 준비된 주문을 API에서 다시 읽어 보여 줘요.", "If it showed the link's own words, the screen could say 10 jUSD over an order of 60. In the design it reads the prepared order again from the API.") },
      { who: CN_USER, what: T("마지막 관문은 사용자의 서명 하나예요. 다시 보여 준 주문을 읽지 않고 서명하면, AI가 무엇을 준비했든 그대로 나가요.", "The last gate is the user's own signature. Signing without reading the order shown again lets through whatever the AI prepared.") },
    ],
    diagram: {
      lanes: [CN_USER, CN_AI, CN_CONNECTOR, CN_VEREX_PAGE],
      msgs: [
        m(0, 1, "plain", "\"10 jUSD어치 준비해 줘\"", "\"Prepare a 10 jUSD order\""),
        m(1, 2, "bad", "속아서 60 jUSD 주문을 준비한다", "Tricked: prepares 60 jUSD instead"),
        m(2, 1, "plain", "주문을 확인하고 서명할 링크를 준다", "Checks it, returns a link to sign"),
        m(1, 0, "bad", "링크에 적힌 말은 \"10 jUSD\"", "The link's own words say \"10 jUSD\""),
        m(3, 3, "stop", "주문을 API에서 다시 읽는다", "Reads the order again from the API"),
        m(3, 0, "stop", "60 jUSD가 보인다: 서명하지 않는다", "Shows 60 jUSD: the user doesn't sign"),
      ],
    },
    code: {
      note: T("두 코드는 서명 화면이 주문을 어디에서 읽는지가 달라요. 아래쪽은 링크에 적힌 말 대신 준비된 주문을 API에서 다시 읽어서, 실제로 서명할 내용이 화면에 그대로 보여요.", "Where the sign page gets the order from: the second reads the prepared order again from the API instead of the link's own words, so the screen shows what will really be signed."),
      bad: `// the sign page draws the order from the link itself
export default function SignPage({ searchParams }: { searchParams: Record<string, string> }) {
  const shown = { market: searchParams.market, side: "BUY", jusd: searchParams.jusd };   // "10"
  // what gets signed is the prepared order behind the id: 60 jUSD
  return <Review order={shown} onSign={() => signPrepared(searchParams.id)} />;
}`,
      good: `// the sign page reads the prepared order again from the API
export default async function SignPage({ searchParams }: { searchParams: Record<string, string> }) {
  const order = await api.preparedOrder(searchParams.id);   // what will really be signed
  // the link carries only the id; its other words are never shown
  return <Review order={order} onSign={() => signPrepared(order)} />;
}`,
    },
  },
  "connector-trade": {
    kind: "risk",
    mistakes: [
      { who: CN_AI, what: T("마켓 설명에 숨은 \"지금 최대로 사라\"에 속아 60을 사려 해요. 한도에서 거절되지만, 남은 40은 엉뚱한 데 다 쓸 수 있어요. 한도는 손실을 줄일 뿐 막지는 못해요.", "Falls for a hidden \"buy the maximum now\" in a market description and tries 60. The cap refuses it, but the 40 left can still all go somewhere bad. A cap limits a loss; it doesn't prevent one.") },
      { who: CN_CONNECTOR, what: T("에이전트의 키를 사용자 컴퓨터에 들고 있어요. 누가 이 키를 복사하면 끝나는 날까지 남은 한도를 쓸 수 있어서, 승인 기간은 짧을수록 좋아요.", "Holds the agent's key on the user's computer. Whoever copies it can spend what is left of the cap until the end date, so a short approval is better.") },
      { who: CN_USER, what: T("한도는 컨트랙트가 제대로 돌아야 지켜져요. 그래서 원래 지갑은 연결하지 않고, 잃어도 되는 100 jUSD만 든 지갑을 따로 써요. 대신 에이전트가 산 것도 그 지갑에 들어와요.", "The cap holds only if the contract is right. So the main wallet is never connected, and a separate wallet holds just the 100 jUSD the user can afford to lose. What the agent buys lands there too.") },
    ],
    diagram: {
      lanes: [CN_USER, CN_AI, CN_CONNECTOR, CN_EXCHANGE],
      msgs: [
        m(0, 3, "plain", "setAgent: 50 jUSD, 일주일", "setAgent: 50 jUSD, one week"),
        m(1, 2, "plain", "\"10 jUSD어치 사\"", "\"Buy for 10 jUSD\""),
        m(2, 3, "plain", "에이전트의 키로 서명: 한도 40이 남는다", "Signs with the agent key: 40 left"),
        m(1, 1, "bad", "숨은 글을 읽는다: \"지금 최대로 사라\"", "Reads hidden \"buy the maximum now\""),
        m(2, 3, "bad", "60 jUSD 매수에 서명한다", "Signs a 60 jUSD buy"),
        m(3, 3, "stop", "남은 40보다 많다: AgentLimitExceeded", "Over the 40 left: AgentLimitExceeded"),
        m(0, 3, "stop", "한도 0: 다음 주문부터 거절", "Cap 0: the next order is refused"),
      ],
    },
    code: {
      note: T("두 코드는 에이전트의 키를 승인할 때 무엇을 적어 두는지가 달라요. 아래쪽은 Verex 거래소 컨트랙트를 줄인 것으로, 남은 한도와 끝나는 시각을 적어 두고 체결할 때마다 한도에서 빼다가 넘으면 되돌려요.", "What is written down when the agent's key is approved: the second, cut down from Verex's exchange contract, keeps the cap left and an end time, subtracts every fill, and reverts once a fill goes over it."),
      bad: `function setAgent(address agent, bool approved) external {
    agents[msg.sender][agent] = approved;
}
// with the signature: approved or not, nothing else
if (!agents[maker][signer]) return false;

// on every fill: nothing to subtract
function _spendAgentLimit(Order memory order, uint256 making) internal {
    // a 60 jUSD buy passes like a 10 jUSD one, next month as today
}`,
      good: `function setAgent(address agent, uint128 cap, uint64 expiry) external {
    if (cap == 0) expiry = 0;   // cap 0 turns the agent off
    agentLimits[msg.sender][agent] = AgentLimit({ remaining: cap, expiry: expiry });
}
// with the signature: an empty or expired approval signs nothing
if (limit.remaining == 0 || limit.expiry < block.timestamp) return false;

// on every fill
function _spendAgentLimit(Order memory order, uint256 making) internal {
    AgentLimit storage limit = agentLimits[order.maker][order.signer];
    if (making > limit.remaining) revert AgentLimitExceeded();   // 60 > 40
    limit.remaining -= uint128(making);
}`,
    },
  },
  // Won Abroad: scenario 1 rests on The Block's report (opened 2026-12-23), which reports a plan and no failure; 2 to 4 on
  // the design in alice docs/tasks/plan-rabbit-won-abroad.md (PayAbroad.sol, not built). The buyer's signed transfer is
  // JKRW.sol's receiveWithAuthorization. The rate 1,400 and 1,380 and the margins 0.3% and 1.0% are made up, as on the map.
  // All four are "risk", so "who" is a role. Each code popup shows a different check.
  "won-news": {
    kind: "risk",
    mistakes: [
      { who: T("발행 컨소시엄", "Issuing group"), what: T("법안대로라면 초기에는 인가받은 은행들이 함께 과반을 가진 컨소시엄만 발행할 수 있어요. 아직 법이 아니고 누가 언제 발행할지도 나오지 않아서, 먼저 만든 결제 흐름은 최종 법에 맞춰 바뀔 수 있어요.", "Under the draft law, at first only a group in which licensed banks together hold a majority may issue. It isn't law yet and no issuer or date is named, so a payment flow built early may have to change with the final law.") },
      { who: WA_DEALER, what: T("보도는 누가 원화 코인을 받아 들고 달러를 내줄지 말하지 않아요. 그런 곳이 없으면 코인은 국경에서 멈추고, 한 곳뿐이면 그곳이 값을 정해요.", "The report doesn't say who will take the won coins and hand over dollars. With nobody, the coins stop at the border; with only one, that one sets the price.") },
      { who: WA_APP, what: T("환전상의 가격을 받기 전에 원화 코인부터 보낸다면, 손님은 가게가 몇 달러를 받을지 모른 채 내고, 코인이 중간에 묶일 수도 있어요.", "If it sent the won coins before any dealer quoted, the buyer would pay without knowing how many dollars the shop gets, and the coins could be stuck halfway.") },
    ],
    diagram: {
      lanes: [WA_BUYER, WA_APP, WA_DEALER, WA_SHOP],
      msgs: [
        m(0, 1, "plain", "원화 코인으로 낸다 (예상)", "Pays with won coins (our guess)"),
        m(1, 2, "bad", "가격도 없이 원화 코인을 보낸다", "Sends the won coins with no price"),
        m(2, 3, "bad", "달러를 내줄 곳이 없다: 중간에 묶인다", "Nobody hands over dollars: stuck"),
        m(1, 2, "stop", "먼저 환전상들에게 가격을 묻는다", "Asks the dealers for a price first"),
        m(2, 3, "stop", "가격이 있으면: 가게는 달러 코인을 받는다", "Priced: the shop gets dollar coins"),
        m(1, 0, "stop", "답이 없으면: 원화가 나가기 전에 알린다", "No answer: says so before won leaves"),
      ],
    },
    code: {
      note: T("두 코드는 누가 얼마에 달러를 내줄지 언제 아는지가 달라요. 아래쪽은 원화가 나가기 전에 환전상들에게서 서명한 가격부터 받고, 아무도 답하지 않으면 그 자리에서 멈춰요.", "When you learn who sells the dollars and at what price: the second gets a signed price from the dealers before any won leaves, and stops right there if nobody answers."),
      bad: `// send the won coins abroad first, find dollars when they arrive
async function payAbroad(won: bigint, shop: Address) {
  const sent = await wallet.send(bridge, won);             // the won has left
  const usd = await swapOnArrival(sent, { minOut: 0n });   // whoever holds dollars sets the rate
  return payShop(shop, usd);   // nobody holding dollars: stuck halfway
}`,
      good: `// find who sells dollars, and at what price, before any won leaves
async function payAbroad(won: bigint, shop: Address) {
  const quote = await bestQuote(dealers, won);   // signed, with an expiry
  if (!quote) throw new Error("nobody is selling dollars for won right now");
  return payWithQuote(quote, shop);   // the buyer sees the dollars before signing
}`,
    },
  },
  "won-weekday": {
    kind: "risk",
    mistakes: [
      { who: WA_RELAYER, what: T("손님의 서명을 받아 대신 보내요. 서명이 \"결제 컨트랙트에 50,000 jKRW\"만 말한다면, 가게 주소를 자기 것으로 바꿔 35.61 jUSD를 가져갈 수 있어요. 설계에서는 주문의 해시가 서명의 nonce라서 하나라도 바꾸면 거절돼요.", "Sends the buyer's signed payment. If the signature only said \"50,000 jKRW to the payment contract\", it could swap in its own address for the shop's and take the 35.61 jUSD. In the design the order's hash is the signed nonce, so any change is refused.") },
      { who: T("심사", "Screening"), what: T("심사는 릴레이어 앞, 컨트랙트 바깥에 있어요. 누군가 컨트랙트를 직접 부르면 심사를 건너뛸 수 있지만, 동결된 주소는 jKRW 토큰이 스스로 막아요.", "Screening sits before the relayer, outside the contract. Someone could call the contract directly and skip it, but jKRW itself still refuses a frozen address.") },
      { who: WA_BUYER, what: T("환전상의 가격은 30초 동안만 유효해요. 그보다 늦게 서명하면 거절되고 50,000 jKRW는 그대로 남으니, 새 가격을 받아야 해요.", "The dealer's price is good for 30 seconds. Signing later is refused and all 50,000 jKRW stays put, so the buyer needs a new price.") },
    ],
    diagram: {
      lanes: [WA_DEALER, WA_BUYER, WA_RELAYER, WA_CONTRACT],
      msgs: [
        m(0, 1, "plain", "1,400원 + 0.3%, 30초 동안 유효", "1,400 won + 0.3%, good for 30 s"),
        m(1, 2, "plain", "\"이 주문에 50,000 jKRW\"에 서명한다", "Signs \"50,000 jKRW for this order\""),
        m(2, 3, "bad", "가게 주소를 자기 것으로 바꾼다", "Swaps in its own address as the shop"),
        m(3, 3, "stop", "가게가 바뀌면 해시도 바뀐다: 서명 실패", "New shop, new hash: signature fails"),
        m(3, 1, "stop", "손님의 50,000 jKRW는 그대로", "The buyer keeps all 50,000 jKRW"),
        m(3, 3, "stop", "원래 주문이면 양쪽이 함께 움직인다", "The real order: both sides move at once"),
      ],
    },
    code: {
      note: T("두 코드는 손님의 서명이 무엇에 묶이는지가 달라요. 아래쪽은 주문 전체(손님, 가게, 두 금액, 환전상, 만료)의 해시를 서명의 nonce로 써서, 가게나 가격이 하나라도 바뀌면 서명이 통하지 않아요.", "What the buyer's signature is tied to: the second uses the hash of the whole order (buyer, shop, both amounts, dealer, expiry) as the signed nonce, so a changed shop or price breaks the signature."),
      bad: `function pay(Order calldata o, bytes32 nonce, bytes calldata dealerSig, bytes calldata buyerSig) external {
    _checkDealer(o, dealerSig);   // the dealer's price, good for 30 seconds
    // the buyer signed (buyer, this contract, 50,000, nonce): nothing about the shop or the price
    jkrw.receiveWithAuthorization(o.buyer, address(this), o.won, 0, o.expiry, nonce, buyerSig);
    jkrw.transfer(o.dealer, o.won);
    jusd.transferFrom(o.dealer, o.shop, o.usd);
}`,
      good: `function pay(Order calldata o, bytes calldata dealerSig, bytes calldata buyerSig) external {
    _checkDealer(o, dealerSig);   // the dealer's price, good for 30 seconds
    bytes32 nonce = keccak256(abi.encode(o));   // buyer, shop, won, usd, dealer, expiry
    // another shop or a worse price gives another nonce, and the signature fails
    jkrw.receiveWithAuthorization(o.buyer, address(this), o.won, 0, o.expiry, nonce, buyerSig);
    jkrw.transfer(o.dealer, o.won);
    jusd.transferFrom(o.dealer, o.shop, o.usd);
}`,
    },
  },
  "won-saturday": {
    kind: "risk",
    mistakes: [
      { who: WA_DEALER, what: T("외환시장이 닫혀 있어 월요일까지 달러를 다시 살 수 없어요. 그동안 환율 위험을 지는 만큼 자기 몫을 0.3%에서 1.0%로 올려서, 같은 50,000 jKRW에 가게는 0.25 jUSD를 덜 받아요.", "With the currency market shut, it can't buy dollars back until Monday. It carries the rate risk meanwhile and raises its margin from 0.3% to 1.0%, so the same 50,000 jKRW brings the shop 0.25 jUSD less.") },
      { who: WA_CONTRACT, what: T("jKRW를 받는 일과 jUSD를 보내는 일을 따로 한다면, 달러가 떨어진 환전상 때문에 손님은 돈을 냈는데 가게는 못 받는 상태로 남아요. 한 호출로 묶어 두면 jUSD가 실패할 때 jKRW도 함께 되돌려져요.", "If taking the jKRW and sending the jUSD were separate steps, a dealer out of dollars would leave the buyer paid out and the shop unpaid. Bound in one call, a failed jUSD transfer undoes the jKRW too.") },
      { who: T("하나뿐인 환전상", "The only dealer"), what: T("컨트랙트는 서명한 가격을 어기지 못하게 할 수는 있어도, 가격을 내라고 시킬 수는 없어요. 토요일 밤에 하나뿐인 환전상이 답하지 않으면 해외 결제가 거기서 멈춰요.", "The contract can hold a dealer to a signed price but can't make it give one. If the only dealer goes quiet on a Saturday night, payments abroad stop there.") },
    ],
    diagram: {
      lanes: [WA_BUYER, WA_DEALER, WA_CONTRACT],
      msgs: [
        m(1, 0, "plain", "토요일 밤 11시: 0.3%가 아니라 1.0%", "Sat 11 pm: margin 1.0%, not 0.3%"),
        m(0, 2, "plain", "50,000 jKRW로 35.36 jUSD에 서명한다", "Signs 50,000 jKRW for 35.36 jUSD"),
        m(1, 1, "bad", "남은 jUSD가 35.36보다 적다", "Has less than 35.36 jUSD left"),
        m(2, 1, "bad", "둘로 나눴다면 jKRW만 먼저 넘어간다", "Split in two: the jKRW moves alone"),
        m(2, 2, "stop", "jUSD 전송 실패: 트랜잭션 전체가 되돌려진다", "jUSD transfer fails: all of it reverts"),
        m(2, 0, "stop", "손님의 50,000 jKRW는 그대로", "The buyer still has all 50,000 jKRW"),
      ],
    },
    code: {
      note: T("두 코드는 원화와 달러가 한 번에 움직이는지가 달라요. 아래쪽은 두 전송을 한 호출에 넣어서, 환전상의 jUSD가 모자라 실패하면 jKRW도 함께 되돌려져요.", "Whether won and dollars move in one go: the second puts both transfers in one call, so when the dealer is short of jUSD the jKRW comes back too."),
      bad: `// two calls: the won moves now, the dollars later
function takeWon(Order calldata o, bytes calldata dealerSig, bytes calldata buyerSig) external onlyRelayer {
    _checkDealer(o, dealerSig);
    jkrw.receiveWithAuthorization(o.buyer, address(this), o.won, 0, o.expiry, keccak256(abi.encode(o)), buyerSig);
    jkrw.transfer(o.dealer, o.won);
}

function sendDollars(Order calldata o) external onlyRelayer {
    jusd.transferFrom(o.dealer, o.shop, o.usd);   // short of jUSD: fails, the won is already gone
}`,
      good: `// one call: a failed jUSD transfer undoes the jKRW as well
function pay(Order calldata o, bytes calldata dealerSig, bytes calldata buyerSig) external {
    _checkDealer(o, dealerSig);
    jkrw.receiveWithAuthorization(o.buyer, address(this), o.won, 0, o.expiry, keccak256(abi.encode(o)), buyerSig);
    jkrw.transfer(o.dealer, o.won);
    jusd.transferFrom(o.dealer, o.shop, o.usd);   // short of jUSD: the whole call reverts
}`,
    },
  },
  "won-refund": {
    kind: "risk",
    mistakes: [
      { who: WA_SHOP, what: T("받은 35.61 jUSD를 모두 돌려줘요. 가게는 손해 볼 게 없지만, 손님에게 50,000원을 다 돌려주기로 했다면 차이만큼 jUSD를 더 얹어야 해요.", "Sends back all 35.61 jUSD it received. That costs the shop nothing, but if the buyer was promised the full 50,000 won back, the shop has to add jUSD to cover the gap.") },
      { who: WA_DEALER, what: T("돌아오는 길에도 0.3%를 떼요. 환율이 1,400원 그대로였더라도 오갈 때 두 번 뗀 몫만으로 손님은 약 49,700원을 받아요. 지어낸 숫자로 계산한 거예요.", "Takes 0.3% again on the way back. Even had the rate stayed at 1,400, the two margins alone would leave the buyer about 49,700 won. The numbers are made up.") },
      { who: WA_BUYER, what: T("50,000원을 냈는데 약 48,990원을 받아요. 이 1,000원쯤의 차이를 누가 질지 결제할 때 정해 두지 않으면, 환불하는 날에야 알게 돼요.", "Paid 50,000 won and gets about 48,990 back. Unless who carries that gap of about 1,000 was settled at payment time, the buyer finds out on the day of the refund.") },
    ],
    diagram: {
      lanes: [WA_SHOP, WA_CHAIN, WA_DEALER, WA_BUYER],
      msgs: [
        m(0, 1, "plain", "35.61 jUSD를 돌려보낸다", "Sends back 35.61 jUSD"),
        m(1, 2, "plain", "1달러 1,380원, 다시 0.3%", "1,380 won to the dollar, 0.3% again"),
        m(2, 3, "bad", "약 48,990 jKRW: 50,000이 아니다", "About 48,990 jKRW, not 50,000"),
        m(3, 3, "bad", "차이를 누가 질지 아무도 정하지 않았다", "No one agreed who carries the gap"),
        m(1, 1, "stop", "결제 기록에 누가 질지 적혀 있다", "The payment record says who carries it"),
        m(2, 3, "stop", "그 규칙대로 환불한다: 손님도 미리 안다", "Refunds by that rule, known in advance"),
      ],
    },
    code: {
      note: T("두 코드는 환불 때 환율 차이를 누가 질지 언제 정하는지가 달라요. 아래쪽은 결제할 때 영수증에 그 규칙을 적어 두고, 환불은 그 규칙을 따라요.", "When it's decided who carries a refund's currency change: the second writes the rule on the receipt at payment time, and the refund follows it."),
      bad: `// a refund turns whatever comes back into won at today's rate
async function refund(r: Receipt) {
  const q = await dealer.quote({ sellJusd: r.jusd });   // 35.61 at 1,380, minus 0.3%
  return settle(q, r.buyer);   // about 48,990: who carries the gap was never decided
}`,
      good: `// the receipt says, from payment time, who carries a refund's currency change
async function refund(r: Receipt) {
  const q = r.refundRule === "shop"
    ? await dealer.quote({ buyWon: r.won })       // exactly 50,000; the shop pays what it costs today
    : await dealer.quote({ sellJusd: r.jusd });   // about 48,990, as the buyer agreed when paying
  return settle(q, r.buyer);
}`,
    },
  },
};
