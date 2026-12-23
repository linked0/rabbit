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

export const EXHIBITS: JvExhibits = {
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
};
