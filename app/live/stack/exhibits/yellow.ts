import { m, T, type JvExhibits } from "../jayverse-exhibits";

// The yellow group: Proof and Security.
// Security (jay, 2026-12-22: "make the scenario table for security more detail by adding entity's mistakes and link to show popup of
// code or something and diagram"). One per scenario id: who missed what (table), the flow (diagram), weak and safer code.
// Mistakes are only what the sources say. The code is shortened to show the idea and isn't the company's own; the popup says so.
// **Public page.** Nothing about our own setup.
const ATTACKER = T("공격자", "Attacker");

const PF_EXCHANGE = T("거래소", "Exchange");
const PF_REGULATOR = T("감독기관", "Regulator");
const PF_CHECK = T("증명 확인 컨트랙트", "Proof-check contract");
const PF_VERIFY = T("증명 확인", "Proof check");
const PF_CUSTOMER = T("고객", "Customer");
const PF_APP = T("앱", "App");
const PF_BROKER = T("중개사", "Broker");
const PF_BANK = T("은행", "Bank");
const PF_ORACLE = T("오라클", "Oracle");
const PF_AUDITOR = T("회계법인", "Accounting firm");
const PF_ACCOUNTANT = T("회계사", "Accountant");

export const EXHIBITS: JvExhibits = {
  // Proof: six scenarios, all "risk". Upbit, NextBlock and the jKRW reserve are designs; Coinbase and Kraken are real flows
  // where nothing is reported to have gone wrong; private account abstraction is a proposal. So every "who" is a role.
  // Sources opened: github.com/coinbase/verifications (the help page refused us), kraken.com/proof-of-reserves,
  // the ethresear.ch post and its replies, and EIP-8288. jKRW: lib/jkrw-oracle.ts, lib/jkrw-rules.ts and the ReserveFeed contract.
  // Each code popup shows a different check: the paying wallet, revocation, no lower quote, the bank's signature,
  // no negative balance, a salt per account.
  "proof-upbit": {
    kind: "risk",
    mistakes: [
      { who: PF_CHECK, what: T("증명이 어느 지갑의 것인지 묻지 않으면, 지난 결제에 붙은 증명을 누구나 베껴 와 그대로 낼 수 있어요. 결제 내용은 체인에 다 남거든요. 돈을 내는 지갑의 주소가 증명의 공개 입력에 들어가야 해요.", "If it never asks which wallet a proof is for, anyone can copy one from an earlier payment, which sits on chain for all to read, and pay with it. The paying wallet's address has to be one of the proof's public inputs.") },
      { who: PF_REGULATOR, what: T("인가가 취소된 거래소의 키가 명단에 남아 있으면, 그 거래소의 서명은 계속 통과해요. 체인 위의 명단도 인가가 바뀌는 날 함께 바뀌어야 해요.", "If a firm loses its licence but its key stays on the list, its signatures keep passing. The list on chain has to change on the same day as the licence.") },
      { who: PF_EXCHANGE, what: T("고객이 떠나도 마지막으로 받은 서명은 기한까지, 길면 하루 동안 쓸 수 있어요. 기한을 줄이면 그만큼 서명을 자주 해 줘야 해요.", "A customer who leaves can still use the last signature until it expires, up to a day. A shorter limit means signing more often.") },
    ],
    diagram: {
      lanes: [PF_EXCHANGE, T("고객 지갑", "Customer's wallet"), T("다른 지갑", "Another wallet"), PF_CHECK],
      msgs: [
        m(0, 1, "plain", "'우리 고객, 내일까지'에 서명한다", "Signs: our customer, until tomorrow"),
        m(1, 3, "plain", "증명을 붙여 낸다: 통과", "Pays with a proof: accepted"),
        m(2, 2, "bad", "체인에서 그 증명을 베낀다", "Copies that proof from the chain"),
        m(2, 3, "bad", "베낀 증명으로 낸다", "Pays with the copied proof"),
        m(3, 3, "stop", "다른 지갑을 위한 증명: 거절", "Proof is for another wallet: refused"),
      ],
    },
    code: {
      note: T("증명 확인 컨트랙트가 증명과 함께 넘기는 공개 입력이에요. 아래쪽은 돈을 내는 지갑의 주소도 넣어서, 다른 지갑을 위해 만든 증명은 통과하지 못해요.", "The public inputs the proof-check contract passes along with the proof. The second adds the paying wallet's address, so a proof made for another wallet fails."),
      bad: `function pay(uint256 amount, bytes calldata proof) external {
    bytes32[] memory inputs = new bytes32[](2);
    inputs[0] = licensedRoot;                 // the regulator's list of firm keys
    inputs[1] = bytes32(block.timestamp);     // the signed expiry must be later
    if (!verifier.verify(proof, inputs)) revert NoValidProof();
    // nothing ties the proof to a wallet: a copy taken from the chain works
    _pay(msg.sender, amount);
}`,
      good: `function pay(uint256 amount, bytes calldata proof) external {
    bytes32[] memory inputs = new bytes32[](3);
    inputs[0] = licensedRoot;                 // the regulator's list of firm keys
    inputs[1] = bytes32(block.timestamp);     // the signed expiry must be later
    inputs[2] = bytes32(uint256(uint160(msg.sender)));   // the firm signed for this wallet
    if (!verifier.verify(proof, inputs)) revert NoValidProof();
    _pay(msg.sender, amount);
}`,
    },
  },
  "proof-coinbase": {
    kind: "risk",
    mistakes: [
      { who: PF_APP, what: T("지갑에 증명이 있는지만 보고, 취소됐는지는 보지 않아요. 취소된 증명도 EAS에서 그대로 읽혀서, 계정이 더는 인증되지 않은 사람도 들어올 수 있어요.", "Checks that the wallet has an attestation, not whether it was revoked. A revoked attestation still reads back from EAS, so someone whose account is no longer verified could get in.") },
      { who: T("증명을 써 주는 거래소", "Attesting exchange"), what: T("증명은 발급할 때의 계정 상태를 보여 줘요. 코인베이스도 개발자 안내에, 그 뒤에 계정 상태가 바뀌어도 EAS에 바로 반영되지 않을 수 있다고 적어 두었어요.", "An attestation shows the account as it was when issued. Coinbase's notice for builders says a later change to the account may not show in EAS right away.") },
      { who: T("지갑 주인", "Wallet owner"), what: T("이름은 체인에 없지만, 이 지갑이 코인베이스 고객의 것이라는 건 누구나 봐요. 이 지갑으로 한 거래도 모두 그 사실과 함께 읽혀요.", "No name goes on chain, but anyone can see that the wallet is a Coinbase customer's, and every transaction from it reads with that fact.") },
    ],
    more: [{ text: T("코인베이스 Verifications 저장소 (GitHub)", "Coinbase Verifications repository (GitHub)"), url: "https://github.com/coinbase/verifications" }],
    diagram: {
      lanes: [PF_CUSTOMER, T("증명을 써 주는 거래소", "Attesting exchange"), T("EAS (증명 기록)", "EAS (attestations)"), PF_APP],
      msgs: [
        m(0, 1, "plain", "지갑 하나를 인증해 달라고 한다", "Asks to verify one wallet"),
        m(1, 2, "plain", "'인증된 계정' 증명을 남긴다", "Writes a Verified Account attestation"),
        m(1, 2, "plain", "나중에 그 증명을 취소한다면", "If it later revokes it"),
        m(3, 2, "bad", "증명이 있는지만 읽는다", "Reads only that one exists"),
        m(3, 0, "bad", "취소된 증명으로 들여보낸다", "Lets the wallet in on a revoked one"),
        m(3, 3, "stop", "revocationTime이 있으면 거절한다", "revocationTime set: refused"),
      ],
    },
    code: {
      note: T("베이스의 앱이 지갑을 들여보내기 전에 하는 확인이에요. 아래쪽은 증명이 취소됐는지(revocationTime)도 봐요.", "The check an app on Base makes before letting a wallet in. The second also looks at whether the attestation was revoked (revocationTime)."),
      bad: `modifier onlyVerified() {
    bytes32 uid = indexer.getAttestationUid(msg.sender, VERIFIED_ACCOUNT);
    Attestation memory a = eas.getAttestation(uid);
    if (a.uid == 0) revert AttestationNotFound();
    if (a.recipient != msg.sender) revert AttestationRecipientMismatch(a.recipient, msg.sender);
    if (a.schema != VERIFIED_ACCOUNT) revert AttestationSchemaMismatch(a.schema, VERIFIED_ACCOUNT);
    // a revoked attestation is still returned, and passes
    _;
}`,
      good: `modifier onlyVerified() {
    bytes32 uid = indexer.getAttestationUid(msg.sender, VERIFIED_ACCOUNT);
    Attestation memory a = eas.getAttestation(uid);
    if (a.uid == 0) revert AttestationNotFound();
    if (a.recipient != msg.sender) revert AttestationRecipientMismatch(a.recipient, msg.sender);
    if (a.schema != VERIFIED_ACCOUNT) revert AttestationSchemaMismatch(a.schema, VERIFIED_ACCOUNT);
    if (a.revocationTime != 0) revert AttestationRevoked(a.uid, a.revocationTime);   // no longer true
    _;
}`,
    },
  },
  "proof-nextblock": {
    kind: "risk",
    mistakes: [
      { who: PF_BROKER, what: T("가장 낮은 견적이 아니라 가까운 딜러의 견적을 넘길 수 있어요. 증명이 '서명된 견적 가운데 하나'라는 것만 보이면 그래도 통과해요. 넘긴 가격보다 낮은 견적이 없다는 것까지 증명해야 해요.", "Could pass on a friendly dealer's quote instead of the lowest. A proof that it is one of the signed quotes would still pass; it has to prove that no quote is lower.") },
      { who: PF_BROKER, what: T("딜러를 몇 곳만 묻거나, 증명을 만들기 전에 견적 하나를 빼 둘 수 있어요. 증명은 넣은 견적 가운데 가장 좋다는 것만 말하고, 충분히 물어봤는지는 말하지 못해요.", "Could ask only a few dealers, or leave a quote out before building the proof. The proof speaks only for the quotes that went in, not for whether enough dealers were asked.") },
      { who: T("딜러", "Dealer"), what: T("주문 없이 가격에만 서명하면, 그 견적이 다른 주문의 증명에 다시 쓰일 수 있어요. 서명에 이 주문이 들어가야 해요.", "If it signs only the price, without the order, the quote could be reused in another order's proof. The signature has to cover this order.") },
    ],
    diagram: {
      lanes: [T("기관", "Institution"), PF_BROKER, T("딜러들", "Dealers"), PF_VERIFY],
      msgs: [
        m(0, 1, "plain", "BTC 100개를 사겠다고 한다", "Asks to buy 100 BTC"),
        m(2, 1, "plain", "이 주문에 서명한 견적 다섯", "Five quotes, signed for this order"),
        m(1, 0, "bad", "가장 낮지 않은 견적을 넘긴다", "Passes on a quote that isn't lowest"),
        m(1, 3, "bad", "'서명된 견적'이라는 것만 증명한다", "Proves only that it's a signed quote"),
        m(3, 3, "stop", "더 낮은 견적이 있다: 증명 실패", "A lower quote exists: no proof"),
        m(3, 0, "stop", "가장 낮은 가격일 때만 통과한다", "Passes only for the lowest price"),
      ],
    },
    code: {
      note: T("중개사가 만드는 영지식 회로를 Noir로 줄여 쓴 거예요. 견적은 감춰진 채 들어가고, 아래쪽은 넘긴 가격이 어느 견적보다도 높지 않은지 확인해요.", "The broker's zero-knowledge circuit, cut down, in Noir. The quotes go in hidden; the second also checks that the price passed on is no higher than any of them."),
      bad: `// quotes stay private; the order, the price passed on and the dealer list are public
fn main(order: pub Field, passed: pub u64, dealers: pub Field, quotes: [Quote; 5]) {
    let mut found = false;
    for i in 0..5 {
        assert(listed(quotes[i].dealer, dealers));   // a known dealer
        assert(signed(quotes[i], order));            // signed by that dealer, for this order
        found = found | (quotes[i].price == passed);
    }
    assert(found);   // only: the price is one of the quotes
}`,
      good: `// quotes stay private; the order, the price passed on and the dealer list are public
fn main(order: pub Field, passed: pub u64, dealers: pub Field, quotes: [Quote; 5]) {
    let mut found = false;
    for i in 0..5 {
        assert(listed(quotes[i].dealer, dealers));   // a known dealer
        assert(signed(quotes[i], order));            // signed by that dealer, for this order
        found = found | (quotes[i].price == passed);
        assert(passed <= quotes[i].price);           // and no quote is lower
    }
    assert(found);
}`,
    },
  },
  "proof-jkrw-reserve": {
    kind: "risk",
    mistakes: [
      { who: PF_BANK, what: T("거짓 잔액에 서명하면 서명 확인은 통과하고, 피드는 그 숫자를 올리고, jKRW는 그만큼 발행을 허락해요. 코드 안의 어떤 확인도 이건 잡지 못해요.", "If it signs a false balance, the signature checks out, the feed carries the number, and jKRW allows minting up to it. No check in the code can catch this.") },
      { who: PF_ORACLE, what: T("자기 기록에 있는 잔액을 올려요. 그 잔액과 시각으로 서명한 사람을 직접 되짚어 보지 않으면, 서명 뒤에 바뀐 숫자도 피드에 올라가요.", "Posts the balance from its own records. Unless it recovers the signer from that exact balance and time, a number changed after signing reaches the feed too.") },
      { who: PF_AUDITOR, what: T("거짓 잔액을 잡을 수 있는 건 은행 원장과 맞춰 보는 회계법인뿐이에요. 다음 검사 때까지 피드는 은행이 서명한 숫자를 그대로 보여 줘요.", "Is the only one who can catch a false balance, by comparing it with the bank's own records. Until the next check, the feed shows whatever the bank signed.") },
    ],
    diagram: {
      lanes: [PF_BANK, PF_ORACLE, T("jKRW 컨트랙트", "jKRW contract"), PF_AUDITOR],
      msgs: [
        m(0, 1, "plain", "신탁 잔액과 시각에 서명한다", "Signs the trust balance and time"),
        m(1, 1, "bad", "서명 뒤에 잔액이 바뀐다", "The balance is changed after signing"),
        m(0, 1, "bad", "또는 은행이 거짓 잔액에 서명한다", "Or the bank signs a false balance"),
        m(1, 2, "bad", "피드에 올라가 그만큼 더 발행된다", "Posted: that much more can be minted"),
        m(1, 1, "stop", "서명자가 은행이 아니다: bad-statement", "Signer isn't the bank: bad-statement"),
        m(3, 0, "stop", "은행 원장과 맞춰 본다", "Compares it with the bank's ledger"),
      ],
    },
    code: {
      note: T("데모의 오라클이 잔액을 피드에 올리는 함수인데, 아래쪽은 은행이 바로 이 잔액과 시각에 서명했는지 먼저 확인해요.", "The demo oracle's step that posts the balance; the second first checks that the bank signed exactly this balance and time."),
      bad: `export async function postReserve() {
  const s = await lastStatement();
  if (!s) throw new DemoError("bad-statement", "no statement from the bank");
  const { reserveFeed } = await contracts();
  // posts the stored balance as it is, whoever wrote it
  const r = await write(RPC_URL, { from: BANK, address: reserveFeed, abi: FEED, functionName: "post", args: [s.balance * WON, BigInt(s.asOf)] });
  await record("oracle", "reserve", { balance: String(s.balance), asOf: s.asOf, tx: r.transactionHash });
}`,
      good: `export async function postReserve() {
  const s = await lastStatement();
  // recovers who signed { account, balance, asOf }: it must be the bank
  if (!s || !(await checkStatement(s, s.signature as Hex, BANK))) throw new DemoError("bad-statement", "the bank's statement isn't signed by the bank");
  const { reserveFeed } = await contracts();
  const r = await write(RPC_URL, { from: BANK, address: reserveFeed, abi: FEED, functionName: "post", args: [s.balance * WON, BigInt(s.asOf)] });
  await record("oracle", "reserve", { balance: String(s.balance), asOf: s.asOf, tx: r.transactionHash });
}
// this proves the bank said it, not that the balance is true`,
    },
  },
  "proof-kraken": {
    kind: "risk",
    mistakes: [
      { who: PF_EXCHANGE, what: T("잔고가 마이너스인 가짜 계정을 스냅숏에 끼울 수 있어요. 합계가 그만큼 작아져서, 보유량이 모자라도 덮는 것처럼 보여요. 머클 트리만으로는 이걸 막지 못해요.", "Could slip fake accounts with negative balances into the snapshot. The total shrinks by that much, so holdings that fall short still seem to cover it. A Merkle tree alone doesn't stop this.") },
      { who: T("고객", "Client"), what: T("자기 잎이 트리에 있는지만 확인해요. 빠진 잔고는 그 주인이 직접 확인해야 드러나서, 확인하는 고객이 적으면 빠진 계정은 눈에 띄지 않아요.", "Checks only that their own leaf is in the tree. A balance left out shows only when its owner checks, so if few clients check, missing accounts go unnoticed.") },
      { who: PF_ACCOUNTANT, what: T("스냅숏을 찍은 날 하루의 보유량을 봐요. 그날을 넘기려고 빌려 온 자금인지, 남에게 담보로 잡혀 있는지는 이 검토로 알 수 없다고 크라켄도 적어 두었어요.", "Looks at the holdings on the day of the snapshot. Kraken's own page says the review can't show that funds weren't borrowed to pass it, or find hidden encumbrances.") },
    ],
    diagram: {
      lanes: [T("고객", "Client"), PF_EXCHANGE, PF_ACCOUNTANT, PF_VERIFY],
      msgs: [
        m(1, 2, "plain", "그날의 고객 잔고를 넘긴다", "Hands over the day's client balances"),
        m(1, 2, "bad", "-500 BTC짜리 가짜 계정을 끼운다", "Slips in a fake account at -500 BTC"),
        m(2, 2, "bad", "합계가 500 BTC 줄어 보유량이 덮는다", "Total is 500 BTC less: holdings cover"),
        m(0, 3, "plain", "내 잎이 트리에 있는지 본다", "Checks that own leaf is in the tree"),
        m(3, 3, "stop", "0보다 작은 잔고: 증명이 안 된다", "A balance below zero: no proof"),
      ],
    },
    code: {
      note: T("부채 합계를 증명하는 회로를 Noir로 줄여 쓴 거예요. 잔고는 감춰진 채 들어가고, 아래쪽은 계정마다 0 이상인지도 확인해요.", "The liabilities circuit, cut down, in Noir. Balances go in hidden; the second also checks that each one is at least zero."),
      bad: `// balances stay private; the tree's root and the total are public
fn main(root: pub Field, total: pub i64, ids: [Field; 4], balances: [i64; 4]) {
    let mut sum: i64 = 0;
    for i in 0..4 {
        sum += balances[i];          // a -500 BTC account lowers the sum
    }
    assert(sum == total);
    assert(merkle_root(ids, balances) == root);
}`,
      good: `// balances stay private; the tree's root and the total are public
fn main(root: pub Field, total: pub i64, ids: [Field; 4], balances: [i64; 4]) {
    let mut sum: i64 = 0;
    for i in 0..4 {
        assert(balances[i] >= 0);    // no account below zero
        sum += balances[i];
    }
    assert(sum == total);
    assert(merkle_root(ids, balances) == root);
}`,
    },
  },
  "proof-private-accounts": {
    kind: "risk",
    mistakes: [
      { who: T("지갑", "Wallet"), what: T("계정마다 새 난수를 섞지 않고 규칙의 위치만 해시하면, 세 계정에 같은 값이 적혀요. 그러면 누구나 한 사람의 계정으로 묶을 수 있어요.", "If it hashes only the rule's location, with no fresh random value per account, all three accounts hold the same value, and anyone can group them as one person's.") },
      { who: T("주인", "Owner"), what: T("두 계정 사이에 돈을 바로 옮겨요. 주소와 금액, 시각이 그대로 보여서 그것만으로도 이어질 수 있어요.", "Moves money straight between two of the accounts. The addresses, amount and time show, and that alone can link them.") },
      { who: T("갱신하지 않은 계정", "An account not updated"), what: T("체인의 저장 구조가 바뀌기 전에 갱신하지 않으면 공개 출구만 남아요. 그 길로 쓰려면 난수와 규칙의 위치를 그대로 드러내야 해요.", "If the chain's storage changes before it is updated, only the public exit is left, and using it means revealing the random value and the rule's location.") },
    ],
    more: [{ text: T("EIP-8288 초안", "EIP-8288 (draft)"), url: "https://eips.ethereum.org/EIPS/eip-8288" }],
    diagram: {
      lanes: [T("주인의 지갑", "Owner's wallet"), T("계정 셋", "Three accounts"), T("규칙 저장소", "Rule store"), T("지켜보는 사람", "Onlooker")],
      msgs: [
        m(0, 2, "plain", "규칙 하나: 키 셋 중 둘", "One rule: two of three keys"),
        m(0, 1, "plain", "세 계정이 같은 규칙을 가리킨다", "All three point to that rule"),
        m(1, 1, "bad", "난수 없이: 세 계정에 같은 값", "No salt: the same value in all three"),
        m(3, 1, "bad", "한 사람의 계정으로 묶는다", "Groups them as one person's"),
        m(0, 1, "stop", "계정마다 새 난수를 섞는다", "A fresh salt for each account"),
        m(3, 3, "stop", "서로 다른 값 셋만 보인다", "Sees three unrelated values"),
      ],
    },
    code: {
      note: T("지갑이 새 계정에 규칙의 위치를 적는 방법이에요. 아래쪽은 계정마다 새 난수를 섞어서, 같은 규칙을 가리켜도 밖에서는 서로 다른 값으로 보여요.", "How the wallet writes the rule's location into each new account. The second mixes in a fresh random value per account, so the same rule looks different from outside."),
      bad: `// one rule at location H in the rule store, three accounts that use it
const H = ruleLocation(owner);
for (const name of ["salary", "savings", "investing"]) {
  const pointer = hash(H);                  // the same value in all three
  await createAccount(name, pointer);
}`,
      good: `// one rule at location H in the rule store, three accounts that use it
const H = ruleLocation(owner);
for (const name of ["salary", "savings", "investing"]) {
  const salt = randomBytes(32);             // new for every account
  const pointer = hash(salt, H);            // looks unrelated from outside
  await createAccount(name, pointer);
  await keepSecret(name, salt);             // needed for every proof, and for the public exit
}`,
    },
  },
  "sec-fake-interview": {
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
    kind: "incident",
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
