// Jayverse 지도의 데모 탭 다섯 (jay, 2026-12-19: "Add all the related scenarios using these new features in this table").
// 로컬 데모가 실제로 돌리는 시나리오를 모두 싣는다. 제목과 결과 한 줄은 데모 페이지가 쓰는 lib/*-scenarios.ts 에서 그대로 가져오고,
// 여기에는 지도에서 지나는 칸과 단계만 적는다. 데모에 시나리오가 생기면 scripts/jayverse-demos.test.mts 가 여기 없다고 알려 준다.
// 다른 시나리오 탭은 앞으로 만들 모습을 그린 설계지만, 이 다섯은 지금 도는 것이다. 숫자도 데모의 숫자다.
import { BRIDGE_SCENARIOS } from "@/lib/bridge-scenarios";
import { SCENARIOS as COMBO_SCENARIOS } from "@/lib/combo-scenarios";
import { bi, type DemoScenario } from "@/lib/demo-scenarios";
import { HOOK_SCENARIOS } from "@/lib/hook-scenarios";
import { SCENARIOS as JBACKED_SCENARIOS } from "@/lib/jbacked-scenarios";
import { JKRW_SCENARIOS } from "@/lib/jkrw-scenarios";
import { WEEKEND_SCENARIOS } from "@/lib/weekend-scenarios";
import type { JvScenario, JvStep } from "./jayverse-scenarios";
import type { JvId } from "./jayverse";
import type { Txt } from "./std";

export type JvDemo = { id: string; label: string; href: string; intro: Txt; scenarios: JvScenario[] };

const step = (path: JvId[], title: Txt, what: Txt, actor?: Txt): JvStep => ({ path, title, what, actor });
/// 데모의 시나리오에 지도의 단계를 붙인다. 단계를 안 적은 시나리오는 빈 목록으로 남고, 테스트가 잡는다.
const onMap = (tab: string, list: DemoScenario[], steps: Record<string, JvStep[]>): JvScenario[] =>
  list.map((s) => ({ id: `${tab}-${s.id}`, title: bi(`${s.id}. ${s.title.en}`, `${s.id}. ${s.title.ko}`), summary: s.expect, steps: steps[s.id] ?? [] }));

const USER = bi("User", "사용자");
const TRADER = bi("Trader", "거래자");
const BETTOR = bi("Bettor", "베팅하는 사람");
const RELAY = bi("Relay", "중계");
const OPERATOR = bi("Operator", "운영자");

const SEND = (what: Txt) => step(["visitors", "rabbit", "bridge"], bi("Send", "보낸다"), what, USER);
const LOCK = step(["bridge", "devnet"], bi("Lock on chain A", "A 체인에서 잠근다"),
  bi("Router A locks the 100 jUSD and leaves a message for chain B.", "라우터 A가 100 jUSD를 잠그고 B 체인으로 갈 메시지를 남깁니다."));

const BRIDGE: JvDemo = {
  id: "bridge-swap", label: "Bridge & Swap", href: "/live/bridge",
  intro: bi(
    "A user sends jUSD on chain A and gets WETH on chain B. The message that travels with the jUSD says how to swap it on arrival. The demo uses Chainlink CCIP's interface, but a relay we wrote carries the messages instead of Chainlink's network. On this map the devnet box stands for chain A and the Sepolia box for chain B; in the demo both are test chains on one computer.",
    "사용자가 A 체인에서 jUSD를 보내고 B 체인에서 WETH를 받습니다. jUSD와 함께 가는 메시지에 도착하면 어떻게 바꿀지가 적혀 있습니다. Chainlink CCIP의 인터페이스를 쓰지만, 메시지는 Chainlink의 네트워크 대신 우리가 만든 중계가 나릅니다. 지도에서는 데브넷 칸이 A 체인, Sepolia 칸이 B 체인 자리이고, 데모에서는 둘 다 한 컴퓨터 안의 시험 체인입니다."),
  scenarios: onMap("bridge-swap", BRIDGE_SCENARIOS, {
    "1": [
      SEND(bi("The user picks how much jUSD to send and the least WETH to accept.", "보낼 jUSD와 최소로 받을 WETH를 정합니다.")),
      LOCK,
      step(["bridge", "sepolia"], bi("Carry the message", "메시지를 나른다"), bi("The relay hands the message to router B, which mints the same 100 jUSD on chain B.", "중계가 메시지를 라우터 B에 전하면, 라우터 B가 B 체인에서 같은 100 jUSD를 발행합니다."), RELAY),
      step(["sepolia"], bi("Swap on Uniswap", "Uniswap에서 바꾼다"), bi("The receiving contract checks who sent the message and swaps the jUSD for WETH at once.", "수신 컨트랙트가 누가 보낸 메시지인지 확인하고 jUSD를 바로 WETH로 바꿉니다.")),
      step(["bridge", "rabbit", "visitors"], bi("Get WETH", "WETH를 받는다"), bi("The WETH lands at the user's address. On chain B the user signed nothing and paid no gas.", "WETH가 사용자의 주소로 들어옵니다. B 체인에서 사용자는 서명도 하지 않았고 가스도 내지 않았습니다.")),
    ],
    "2": [
      SEND(bi("The same 100 jUSD, but the relay is off.", "똑같이 100 jUSD를 보내는데, 중계가 꺼져 있습니다.")),
      LOCK,
      step(["bridge"], bi("Wait", "기다린다"), bi("The message stays in line. Chain B has no new jUSD and the user has no WETH yet.", "메시지가 줄을 서 있습니다. B 체인에는 새 jUSD가 없고, 사용자도 아직 WETH를 받지 못했습니다.")),
      step(["bridge", "sepolia"], bi("The relay comes back", "중계가 다시 돈다"), bi("The waiting message is delivered, and the swap happens then. Nothing was lost, only late.", "기다리던 메시지가 전달되고 그때 스왑됩니다. 늦었을 뿐 잃은 것은 없습니다."), RELAY),
    ],
    "3": [
      step(["bridge", "sepolia"], bi("Deliver once", "한 번 전달한다"), bi("The message arrives and the jUSD is swapped as usual.", "메시지가 도착하고 jUSD는 평소처럼 바뀝니다."), RELAY),
      step(["bridge", "sepolia"], bi("Deliver it again", "한 번 더 전달한다"), bi("The relay hands over the very same message a second time.", "중계가 똑같은 메시지를 다시 건넵니다."), RELAY),
      step(["sepolia"], bi("Refuse it", "거절한다"), bi("Router B remembers every message it has accepted, so it answers AlreadyDelivered. Nothing more is minted or paid.", "라우터 B는 받은 메시지를 모두 기억하므로 AlreadyDelivered로 답합니다. 더 발행되거나 지급되는 것은 없습니다.")),
    ],
    "4": [
      step(["devnet", "bridge"], bi("Another contract sends", "다른 컨트랙트가 보낸다"), bi("100 jUSD is sent through a contract that isn't ours. Router A locks it and leaves a message as usual.", "우리 것이 아닌 컨트랙트로 100 jUSD를 보냅니다. 라우터 A는 평소처럼 잠그고 메시지를 남깁니다.")),
      step(["bridge", "sepolia"], bi("Carry the message", "메시지를 나른다"), bi("The relay doesn't judge. It delivers every message it finds.", "중계는 가리지 않습니다. 보이는 메시지는 모두 전달합니다."), RELAY),
      step(["sepolia"], bi("Refuse the sender", "발신자를 거절한다"), bi("The receiving contract sees an unknown sender and answers NotOurSender. The message is marked failed and no jUSD appears on chain B.", "수신 컨트랙트가 모르는 발신자를 보고 NotOurSender로 답합니다. 메시지는 실패로 남고 B 체인에는 jUSD가 생기지 않습니다.")),
      step(["devnet"], bi("It stays locked", "잠긴 채로 남는다"), bi("The 100 jUSD is still locked on chain A. The demo has no way to give it back.", "100 jUSD는 A 체인에 그대로 잠겨 있습니다. 데모에는 이것을 돌려주는 길이 없습니다.")),
    ],
    "5": [
      SEND(bi("The user asks for at least twice the WETH the pool can give.", "풀이 줄 수 있는 양의 두 배를 최소 수량으로 정합니다.")),
      step(["bridge", "sepolia"], bi("Carry the message", "메시지를 나른다"), bi("Router B mints 100 jUSD, and the receiving contract tries the swap.", "라우터 B가 100 jUSD를 발행하고 수신 컨트랙트가 스왑을 시도합니다."), RELAY),
      step(["sepolia"], bi("Give up the swap", "스왑을 그만둔다"), bi("The pool can't reach the minimum, so nothing is swapped. The delivery itself doesn't fail.", "풀이 최소 수량을 채우지 못해 스왑하지 않습니다. 그래도 전달 자체는 실패하지 않습니다.")),
      step(["bridge", "rabbit", "visitors"], bi("Get jUSD instead", "대신 jUSD를 받는다"), bi("The user gets all 100 jUSD on chain B and can decide what to do next.", "사용자는 B 체인에서 100 jUSD를 그대로 받고, 다음에 무엇을 할지 스스로 정합니다.")),
    ],
    "6": [
      step(["bridge"], bi("Make up a message", "메시지를 지어낸다"), bi("The relay writes a message saying that 100 jUSD was sent. Chain A has no record of it.", "중계가 100 jUSD를 보냈다는 메시지를 만들어 냅니다. A 체인에는 그런 기록이 없습니다."), RELAY),
      step(["bridge", "sepolia"], bi("Router B believes it", "라우터 B가 믿는다"), bi("This router trusts whoever runs the relay, so it mints 100 jUSD that nothing backs.", "이 라우터는 중계를 돌리는 쪽을 믿습니다. 그래서 근거 없는 100 jUSD를 발행합니다.")),
      step(["sepolia"], bi("Real WETH leaves the pool", "풀에서 WETH가 나간다"), bi("The made-up jUSD is swapped for the pool's WETH.", "지어낸 jUSD가 풀에 있던 WETH로 바뀝니다.")),
      step(["devnet"], bi("Nothing is locked", "잠긴 것이 없다"), bi("Chain A's locked jUSD didn't grow, so the two sides no longer match. Checking every message against the first chain is the job of a real bridge network, and it is the part this demo leaves out.", "A 체인에 잠긴 jUSD는 늘지 않았으니 두 체인의 숫자가 어긋납니다. 메시지를 첫 체인과 맞춰 보는 것이 진짜 브리지 네트워크가 하는 일이고, 이 데모에 빠져 있는 부분입니다.")),
    ],
  }),
};

const SIGN = (what: Txt) => step(["wallet", "aml"], bi("Sign a transfer", "송금에 서명한다"), what, USER);

const JKRW: JvDemo = {
  id: "jkrw", label: "jKRW", href: "/live/jkrw",
  intro: bi(
    "A won stablecoin with an imaginary bank, reserve oracle, issuer, AML screening and relayer around it. The contract and the signatures work for real on a test chain; the won is only numbers in a database. On this map the devnet box stands for that test chain. The contract can freeze an address; how a freeze order is handled, dividends and settlement are still designs, under the Issuer · STO tab.",
    "원화 스테이블코인과, 그 둘레의 가상 은행, 준비금 오라클, 발행사, AML 심사, 릴레이어입니다. 컨트랙트와 서명은 시험 체인에서 진짜로 움직이고, 원화는 데이터베이스의 숫자일 뿐입니다. 지도에서는 데브넷 칸이 그 시험 체인 자리입니다. 컨트랙트는 주소를 동결할 수 있고, 동결 명령을 다루는 절차와 배당, 결제는 아직 설계라서 Issuer · STO 탭에 있습니다."),
  scenarios: onMap("jkrw", JKRW_SCENARIOS, {
    "1": [
      step(["visitors", "bank"], bi("Deposit won", "원화를 넣는다"), bi("₩50,000 moves into the bank's trust account.", "은행의 신탁 계좌로 ₩50,000이 들어갑니다."), USER),
      step(["bank", "oracle"], bi("Sign the balance", "잔고에 서명한다"), bi("The bank signs a statement of the trust balance with its time.", "은행이 신탁 잔고와 그 시각을 적은 확인서에 서명합니다.")),
      step(["oracle", "devnet"], bi("Post the reserve", "준비금을 올린다"), bi("The oracle checks the signature and writes the balance to the feed on chain.", "오라클이 서명을 확인하고 잔고를 체인의 피드에 적습니다.")),
      step(["issuer", "devnet"], bi("Approve and mint", "승인하고 발행한다"), bi("The operator approves the request. The contract checks that the feed is fresh and covers the new supply, then mints 50,000 jKRW.", "운영자가 요청을 승인합니다. 컨트랙트는 피드가 오래되지 않았는지, 발행한 뒤에도 준비금이 모자라지 않는지 확인하고 50,000 jKRW를 발행합니다."), OPERATOR),
      step(["issuer", "auditlog", "devnet"], bi("Record it", "기록한다"), bi("Each step leaves a line in the audit log, and the log's last hash goes on chain.", "단계마다 감사 기록이 한 줄씩 남고, 마지막 해시가 체인에 올라갑니다.")),
    ],
    "2": [
      step(["bank"], bi("The bank stops", "은행이 멈춘다"), bi("No new statement comes. The demo dates the last one 61 minutes back instead of waiting an hour.", "새 확인서가 나오지 않습니다. 데모는 한 시간을 기다리는 대신 마지막 확인서의 시각을 61분 전으로 적습니다.")),
      step(["issuer", "devnet"], bi("Minting is refused", "발행이 거절된다"), bi("The operator approves a request, but the feed is more than an hour old and the contract answers StaleReserve.", "운영자가 요청을 승인해도, 피드가 한 시간보다 오래돼서 컨트랙트가 StaleReserve로 거절합니다."), OPERATOR),
      step(["wallet", "aml", "relayer", "devnet"], bi("Transfers still work", "송금은 그대로 된다"), bi("jKRW that already exists can move. Only new jKRW needs a fresh reserve.", "이미 나온 jKRW는 옮길 수 있습니다. 새로 발행할 때만 새 준비금 확인이 필요합니다."), USER),
      step(["bank", "oracle", "devnet"], bi("The bank is back", "은행이 돌아온다"), bi("A new statement refreshes the feed, and the same request is minted.", "새 확인서로 피드가 갱신되고, 거절됐던 그 요청이 발행됩니다.")),
    ],
    "3": [
      SIGN(bi("The user signs the recipient, ₩50,000, a time window and a one-time number. It isn't a transaction, so it costs no gas.", "받는 주소, ₩50,000, 유효 시간, 한 번만 쓰는 번호(논스)에 서명합니다. 트랜잭션이 아니라서 가스가 들지 않습니다.")),
      step(["aml"], bi("Screen it", "심사한다"), bi("No rule matches, so the answer is ALLOW.", "걸리는 규칙이 없어서 ALLOW로 답합니다.")),
      step(["aml", "relayer"], bi("Check the signature", "서명을 확인한다"), bi("The relayer compares the request with what was signed.", "릴레이어가 요청이 서명한 내용과 같은지 봅니다.")),
      step(["relayer", "devnet"], bi("Send it", "대신 보낸다"), bi("The relayer sends the transaction and pays the gas. The contract checks the signature once more and moves the jKRW.", "릴레이어가 트랜잭션을 보내고 가스를 냅니다. 컨트랙트가 서명을 한 번 더 확인하고 jKRW를 옮깁니다.")),
      step(["relayer", "auditlog"], bi("Record it", "기록한다"), bi("The verdict and the transaction hash each get a line in the audit log.", "판정과 트랜잭션 해시가 감사 기록에 한 줄씩 남습니다.")),
      step(["devnet", "wallet"], bi("It shows in the wallet", "지갑에 보인다"), bi("The recipient has ₩50,000 more. The sender's ETH hasn't changed.", "받은 사람의 잔고가 ₩50,000 늘었습니다. 보낸 사람의 ETH는 그대로입니다.")),
    ],
    "4": [
      SIGN(bi("The user signs for ₩50,000.", "₩50,000에 서명합니다.")),
      step(["aml", "relayer"], bi("The amount is changed", "금액이 바뀌어 있다"), bi("The request that arrives with that signature asks for ₩500,000.", "그 서명과 함께 온 요청에는 ₩500,000이 적혀 있습니다.")),
      step(["relayer"], bi("Refuse it", "거절한다"), bi("The signature doesn't fit the request, so the relayer answers SignatureMismatch and sends nothing.", "서명이 요청과 맞지 않습니다. 릴레이어는 SignatureMismatch로 답하고 아무것도 보내지 않습니다.")),
      step(["wallet"], bi("The signature is still good", "서명은 아직 쓸 수 있다"), bi("No balance changed and the one-time number is unused, so the real ₩50,000 request can still go through.", "잔고는 그대로이고 논스도 쓰이지 않았습니다. 원래의 ₩50,000 요청은 여전히 보낼 수 있습니다.")),
    ],
    "5": [
      SIGN(bi("The user signs a ₩50,000 transfer to an address on the imaginary sanctions list.", "가상의 제재 명단에 있는 주소로 ₩50,000을 보내겠다고 서명합니다.")),
      step(["aml"], bi("Deny it", "거절한다"), bi("The address is on the list, so the answer is DENY.", "명단에 있는 주소라서 DENY로 답합니다.")),
      step(["aml"], bi("It ends here", "여기서 끝난다"), bi("The relayer is never called. No balance changes and no gas is spent.", "릴레이어는 불리지도 않습니다. 잔고도 그대로이고 가스도 쓰지 않습니다.")),
    ],
    "6": [
      SIGN(bi("The user signs a ₩10,000,000 transfer.", "₩10,000,000을 보내겠다고 서명합니다.")),
      step(["aml"], bi("Hold it for review", "검토로 넘긴다"), bi("₩10,000,000 or more needs a person, so the answer is REVIEW. Nothing moves while it waits.", "₩10,000,000부터는 사람이 봐야 해서 REVIEW로 답합니다. 기다리는 동안에는 아무것도 옮겨지지 않습니다.")),
      step(["aml", "relayer"], bi("Allow it", "허용한다"), bi("The operator reads the request in the console and allows it.", "운영자가 콘솔에서 요청을 보고 허용합니다."), OPERATOR),
      step(["relayer", "devnet"], bi("Send it", "보낸다"), bi("From here it is an ordinary signed transfer.", "여기서부터는 보통의 서명한 송금과 같습니다.")),
    ],
    "7": [
      step(["wallet", "aml", "relayer", "devnet"], bi("The first request", "첫 번째 요청"), bi("A signed ₩50,000 transfer is screened and sent. Its one-time number is now used on chain.", "서명한 ₩50,000 송금이 심사를 거쳐 전송됩니다. 이 논스는 이제 체인에서 쓴 것이 됩니다."), USER),
      step(["wallet", "aml", "relayer"], bi("The same request again", "같은 요청을 다시"), bi("The same signature arrives a second time, as it would after a double click.", "단추를 두 번 눌렀을 때처럼 똑같은 서명이 한 번 더 옵니다."), USER),
      step(["relayer"], bi("Refuse it", "거절한다"), bi("The relayer answers NonceUsed. The recipient was paid once.", "릴레이어가 NonceUsed로 답합니다. 받는 사람은 한 번만 받았습니다.")),
    ],
    "8": [
      step(["auditlog"], bi("Records are linked", "기록은 이어져 있다"), bi("Each record carries the hash of the one before it. Verify passes from the first to the last.", "기록마다 앞 기록의 해시를 담고 있습니다. 처음부터 끝까지 검증이 통과합니다.")),
      step(["auditlog"], bi("One record is edited", "기록 하나를 고친다"), bi("The scenario changes one mint record directly in the database.", "시나리오가 데이터베이스에서 발행 기록 하나를 직접 고칩니다.")),
      step(["auditlog"], bi("Verify fails there", "검증이 거기서 실패한다"), bi("The record no longer matches its own hash, so Verify names exactly that record.", "고친 기록이 자기 해시와 맞지 않아서, 검증이 바로 그 기록을 짚어 냅니다.")),
      step(["auditlog", "devnet"], bi("The chain holds the last hash", "마지막 해시는 체인에 있다"), bi("Recomputing every hash wouldn't help either: the last one is also on chain. The scenario then puts the record back.", "해시를 모두 다시 계산해도 소용없습니다. 마지막 해시가 체인에도 있기 때문입니다. 끝나면 시나리오가 기록을 되돌려 놓습니다.")),
    ],
  }),
};

const HOOK: JvDemo = {
  id: "hook-trap", label: "Hook Trap", href: "/live/hooks",
  intro: bi(
    "On Uniswap v4, whoever opens a pool can attach a hook: code that runs on every trade. These scenarios send a wallet against two bad hooks, one that lies to quotes and one that lets you buy but hardly lets you sell. Both hooks and both coins are ours and exist only on a local test chain. On this map the Sepolia box stands for that chain.",
    "Uniswap v4에서는 풀을 여는 사람이 훅을 붙일 수 있습니다. 거래할 때마다 실행되는 코드입니다. 여기서는 지갑이 나쁜 훅 둘을 상대합니다. 하나는 견적에 거짓말을 하고, 하나는 사게 해 놓고 팔 때 돈을 떼어 갑니다. 훅도 코인도 우리가 만들었고 로컬 시험 체인에만 있습니다. 지도에서는 Sepolia 칸이 그 체인 자리입니다."),
  scenarios: onMap("hook-trap", HOOK_SCENARIOS, {
    "1": [
      step(["wallet", "sepolia"], bi("Ask for a quote", "견적을 낸다"), bi("The wallet asks what 100 tCASH buys, once carelessly and once carefully. Both answers are the same.", "지갑이 100 tCASH로 얼마를 살 수 있는지 허술하게 한 번, 꼼꼼하게 한 번 묻습니다. 두 답이 같습니다.")),
      step(["wallet", "sepolia"], bi("Trade", "거래한다"), bi("The trade pays exactly what the quote said.", "거래가 견적과 똑같은 양을 줍니다."), TRADER),
      step(["wallet"], bi("Compare", "비교한다"), bi("Only the pool's 0.3% fee is missing. This is what an honest pool looks like.", "빠진 것은 풀의 수수료 0.3%뿐입니다. 정직한 풀은 이렇게 보입니다.")),
    ],
    "2": [
      step(["wallet", "sepolia"], bi("Ask carelessly", "허술하게 묻는다"), bi("The wallet asks for a quote without setting a gas limit. The answer shows a 0% fee.", "지갑이 가스 한도를 정하지 않고 견적을 냅니다. 답에는 수수료가 0%로 나옵니다.")),
      step(["sepolia"], bi("The hook looks at the gas", "훅이 가스를 본다"), bi("A quote like that runs with far more gas than a real trade. The hook sees the difference and behaves well only for the quote.", "이런 견적은 진짜 거래보다 훨씬 많은 가스로 돌아갑니다. 훅은 그 차이를 보고 견적일 때만 정직하게 답합니다.")),
      step(["wallet", "sepolia"], bi("Trade", "거래한다"), bi("The real trade arrives with ordinary gas, and the hook takes 20%.", "진짜 거래는 보통의 가스로 들어오고, 훅은 20%를 떼어 갑니다."), TRADER),
    ],
    "3": [
      step(["wallet"], bi("Copy the real trade", "진짜 거래를 흉내 낸다"), bi("The wallet sets the quote's sender and gas limit to those the trade will use.", "거래를 보낼 계정과 가스 한도를 견적에 그대로 넣습니다.")),
      step(["wallet", "sepolia"], bi("Ask over three blocks", "세 블록에 걸쳐 묻는다"), bi("It asks three times, one block apart, in case the hook behaves differently from block to block.", "훅이 블록마다 다르게 굴 수도 있으니, 한 블록씩 떨어져 세 번 묻습니다.")),
      step(["wallet"], bi("See the 20%", "20%가 보인다"), bi("All three quotes are 20% short. The trader has signed and sent nothing yet.", "세 견적 모두 20%가 모자랍니다. 거래자는 아직 아무것도 서명하거나 보내지 않았습니다."), TRADER),
    ],
    "4": [
      step(["wallet", "sepolia"], bi("Ask carelessly", "허술하게 묻는다"), bi("The trader gets the misleading quote with a 0% fee.", "수수료가 0%인 거짓 견적을 받습니다."), TRADER),
      step(["wallet"], bi("Set a minimum", "최소 수령액을 정한다"), bi("The trade will accept no less than 99% of that quote.", "그 견적의 99%보다 적게는 받지 않겠다고 정합니다."), TRADER),
      step(["wallet", "sepolia"], bi("The trade reverts", "거래가 되돌려진다"), bi("The hook takes its 20%, the result falls below the minimum, and the whole trade is undone.", "훅이 20%를 떼자 결과가 최소 수령액에 못 미치고, 거래 전체가 없던 일이 됩니다.")),
      step(["wallet"], bi("Only the gas is gone", "가스비만 나갔다"), bi("The trader's coins are all still there.", "거래자의 코인은 그대로 있습니다.")),
    ],
    "5": [
      step(["wallet", "sepolia"], bi("Buy", "산다"), bi("Buying works, at the plain 0.3% fee. Nothing looks wrong.", "0.3% 수수료로 잘 사집니다. 이상해 보이는 것이 없습니다."), TRADER),
      step(["wallet", "sepolia"], bi("Quote the sale", "팔 때의 견적을 낸다"), bi("Both kinds of quote give the same small amount that the sale will really pay, so comparing a quote with the trade finds nothing.", "두 가지 견적 모두 실제로 받을 적은 금액을 그대로 말합니다. 그래서 견적과 거래를 비교해도 드러나는 것이 없습니다.")),
      step(["wallet", "sepolia"], bi("Sell", "판다"), bi("The pool pays out the full amount, but the hook keeps nine tenths of it.", "풀은 제값을 내주지만, 훅이 10분의 9를 가져갑니다."), TRADER),
      step(["wallet"], bi("Catch it after the trade", "거래 뒤에 잡는다"), bi("The wallet compares what the pool paid out with what arrived, and puts the hook's code on its block list.", "지갑이 풀이 내준 돈과 실제로 들어온 돈을 비교해서 훅의 코드를 차단 목록에 올립니다.")),
    ],
    "6": [
      step(["wallet"], bi("Start with an open list", "목록이 비어 있다"), bi("The block list doesn't have this code yet, so both pools are open.", "차단 목록에 아직 이 코드가 없어서 두 풀이 모두 열려 있습니다.")),
      step(["wallet", "sepolia"], bi("One bad sale", "나쁜 매도 한 번"), bi("A sale in the first pool returns a tenth.", "첫 번째 풀에서 팔자 10분의 1만 돌아옵니다."), TRADER),
      step(["wallet"], bi("Remember the code", "코드를 기억한다"), bi("The wallet stores the hash of the hook's code, not the address of the hook.", "지갑은 훅의 주소가 아니라 훅 코드의 해시를 적어 둡니다.")),
      step(["wallet", "sepolia"], bi("Recognise the twin", "쌍둥이를 알아본다"), bi("The second pool has another hook address but the same code hash. The wallet refuses before sending anything.", "두 번째 풀은 훅의 주소가 다르지만 코드 해시가 같습니다. 지갑은 아무것도 보내지 않고 거절합니다.")),
    ],
  }),
};

const COMBO: JvDemo = {
  id: "combo-vault", label: "Combo Vault", href: "/live/combo",
  intro: bi(
    "One ticket on several markets at once. It pays only if every leg comes true. A vault with 1,000 jUSD from a liquidity provider (the LP) sells the tickets and sets the price by a published formula. The markets, the chances and the money are all made up. On this map the devnet box stands for the local test chain it runs on.",
    "여러 시장을 한 장에 묶은 티켓입니다. 레그가 모두 맞아야 돈을 받습니다. 유동성 공급자(LP)가 1,000 jUSD를 넣은 볼트가 티켓을 팔고, 값은 공개된 식으로 매깁니다. 시장도 확률도 돈도 모두 지어낸 것입니다. 지도에서는 데브넷 칸이 데모가 도는 로컬 시험 체인 자리입니다."),
  scenarios: onMap("combo-vault", COMBO_SCENARIOS, {
    "1": [
      step(["visitors", "rabbit", "verex"], bi("Pick three legs", "레그 셋을 고른다"), bi("Rain on Saturday (50%), the Blue Team (60%) and Candidate A (40%), for 10 jUSD.", "토요일의 비(50%), 블루팀의 승리(60%), A 후보의 당선(40%)에 10 jUSD를 겁니다."), BETTOR),
      step(["verex"], bi("Multiply the chances", "확률을 곱한다"), bi("50% × 60% × 40% is a fair chance of 12%.", "50% × 60% × 40%, 공정 확률은 12%입니다.")),
      step(["verex"], bi("Add the edge", "엣지를 더한다"), bi("The edge starts at 1.5% and grows with what the vault may have to pay. Here it is 2.92%.", "엣지는 1.5%에서 시작해, 볼트가 줄 수도 있는 돈이 많을수록 커집니다. 여기서는 2.92%입니다.")),
      step(["verex", "devnet"], bi("Sell the ticket", "티켓을 판다"), bi("10 ÷ (12% × 1.0292) is a payout of 80.97 jUSD. The contract writes all three numbers on the ticket.", "10 ÷ (12% × 1.0292), 당첨금은 80.97 jUSD입니다. 컨트랙트가 세 숫자를 모두 티켓에 적습니다.")),
    ],
    "2": [
      step(["verex", "devnet"], bi("Buy the same combo 13 times", "같은 조합을 열세 번 산다"), bi("Each ticket costs 5 jUSD.", "한 장에 5 jUSD입니다."), BETTOR),
      step(["verex"], bi("The edge climbs", "엣지가 오른다"), bi("From 2.2% on the first ticket to 18.1% on the last, because the vault carries more risk each time.", "살 때마다 볼트가 지는 위험이 커져서, 첫 티켓의 2.2%에서 마지막 티켓의 18.1%까지 오릅니다.")),
      step(["verex"], bi("The payout shrinks", "당첨금이 준다"), bi("The same 5 jUSD pays 40.76 jUSD at first and 35.28 jUSD at the end.", "같은 5 jUSD로 받는 당첨금이 40.76 jUSD에서 35.28 jUSD로 줄어듭니다.")),
      step(["devnet"], bi("Still within the limit", "아직 한도 안이다"), bi("If every ticket won, the vault would pay 491.93 jUSD. Its limit is 500.", "모든 티켓이 맞으면 볼트가 줄 돈은 491.93 jUSD이고, 한도는 500입니다.")),
    ],
    "3": [
      step(["verex"], bi("Know the limit", "한도를 본다"), bi("The vault may never owe more than half of the LP's 1,000 jUSD.", "볼트가 줄 수도 있는 돈은 LP가 넣은 1,000 jUSD의 절반을 넘을 수 없습니다.")),
      step(["verex", "devnet"], bi("67 jUSD is refused", "67 jUSD는 거절된다"), bi("Its payout would pass 500 jUSD. There is no quote, and a purchase sent anyway reverts with OverLimit.", "당첨금이 500 jUSD를 넘게 됩니다. 견적이 나오지 않고, 그래도 보낸 구매는 OverLimit으로 되돌려집니다."), BETTOR),
      step(["verex", "devnet"], bi("66 jUSD fits", "66 jUSD는 들어간다"), bi("The vault may now owe 498.94 jUSD, just under the limit.", "볼트가 줄 수도 있는 돈이 498.94 jUSD가 되어 한도에 딱 못 미칩니다."), BETTOR),
    ],
    "4": [
      step(["visitors", "rabbit", "verex"], bi("Pick two linked legs", "얽힌 레그 둘을 고른다"), bi("Rain on Saturday, and Saturday's fireworks being called off.", "토요일에 비가 온다는 것과 토요일 불꽃축제가 취소된다는 것입니다."), BETTOR),
      step(["verex"], bi("See that they are one story", "같은 이야기임을 안다"), bi("If it rains, the fireworks are likely to be cancelled too. Multiplying the two chances would give a wrong price.", "비가 오면 불꽃축제도 취소되기 쉽습니다. 두 확률을 곱하면 틀린 값이 나옵니다.")),
      step(["verex", "devnet"], bi("Refuse to price them", "값을 매기지 않는다"), bi("Both markets are in one group on chain, so the contract answers LinkedLegs.", "두 시장은 체인에서 같은 그룹이라 컨트랙트가 LinkedLegs로 답합니다.")),
      step(["verex"], bi("Another pair is fine", "다른 조합은 된다"), bi("Rain with the Blue Team does get a price, because they are in different groups.", "비와 블루팀은 그룹이 달라서 값이 나옵니다.")),
    ],
    "5": [
      step(["verex"], bi("Get a quote", "견적을 받는다"), bi("10 jUSD on three legs would pay 80.97 jUSD.", "레그 셋에 10 jUSD를 걸면 80.97 jUSD를 받습니다."), BETTOR),
      step(["verex", "devnet"], bi("The odds move", "확률이 바뀐다"), bi("The chance of rain goes from 50% to 55% before the purchase lands.", "구매가 들어가기 전에 비 올 확률이 50%에서 55%로 오릅니다.")),
      step(["verex", "devnet"], bi("The purchase reverts", "구매가 되돌려진다"), bi("The ticket would now pay less than the quote promised. The contract answers PayoutTooLow and the bettor keeps the stake.", "이제 티켓의 당첨금이 견적보다 적습니다. 컨트랙트가 PayoutTooLow로 답하고, 건 돈은 그대로 남습니다.")),
      step(["verex", "devnet"], bi("Quote again and buy", "다시 견적을 받아 산다"), bi("With a new quote the bettor sees the lower payout first and then decides.", "새 견적으로 줄어든 당첨금을 먼저 보고 나서 삽니다."), BETTOR),
    ],
    "6": [
      step(["verex", "devnet"], bi("Two tickets", "티켓 두 장"), bi("10 jUSD on rain, the Blue Team and Candidate A, and 20 jUSD on the Blue Team and a Moon landing.", "비, 블루팀, A 후보에 10 jUSD를 걸고, 블루팀과 달 착륙에 20 jUSD를 겁니다."), BETTOR),
      step(["verex"], bi("Results come in", "결과가 나온다"), bi("Rain, the Blue Team and Candidate A all come true. The lander doesn't make it.", "비, 블루팀, A 후보는 모두 맞았습니다. 착륙선은 내려앉지 못했습니다.")),
      step(["verex", "devnet"], bi("Pay the winner", "당첨금을 준다"), bi("The first ticket is paid from its own stake first, and the LP's funds cover the rest.", "첫 티켓의 당첨금은 건 돈에서 먼저 나가고, 나머지는 LP의 자금에서 나갑니다.")),
      step(["verex", "devnet"], bi("Keep the losing stake", "틀린 티켓의 돈은 남는다"), bi("The second ticket's 20 jUSD joins the LP's funds, and the vault owes nothing more.", "둘째 티켓의 20 jUSD는 LP의 자금이 되고, 볼트가 더 줄 돈은 없습니다.")),
    ],
  }),
};

const CLOSED = (what: Txt) => step(["rabbit", "defi"], bi("The official price stops", "공식 가격이 멈춘다"), what);

const WEEKEND: JvDemo = {
  id: "weekend-price", label: "Weekend Price", href: "/live/weekend",
  intro: bi(
    "A loan backed by a stock token, over a weekend. The stock's official price stops from Friday 20:00 to Sunday 20:00 in New York, but the token keeps trading. If the collateral falls to $95, 5% below Friday's close, the loan is liquidated. Five price rules replay the same weekends. The official price comes from JYSE, our make-believe stock exchange, which has its own page in this site. Every price is made up.",
    "주식 토큰을 담보로 잡은 대출의 주말입니다. 주식의 공식 가격은 뉴욕 시간으로 금요일 20시부터 일요일 20시까지 멈추지만, 토큰은 계속 거래됩니다. 담보가 금요일 종가보다 5% 낮은 $95까지 내려가면 대출이 청산됩니다. 가격 규칙 다섯 개가 같은 주말을 다시 겪어 봅니다. 공식 가격은 이 사이트에 페이지가 따로 있는 지어낸 증권거래소 JYSE에서 옵니다. 가격은 모두 지어낸 숫자입니다."),
  scenarios: onMap("weekend-price", WEEKEND_SCENARIOS, {
    "1": [
      CLOSED(bi("On Friday evening JYSE stops at $100.", "금요일 저녁, JYSE의 가격이 $100에서 멈춥니다.")),
      step(["defi"], bi("Little happens", "별일이 없다"), bi("The token and the futures stay within 1% of that price.", "토큰도 선물도 그 가격에서 1% 안에 머뭅니다.")),
      step(["defi"], bi("Every rule agrees", "규칙이 모두 같은 답을 낸다"), bi("No rule sees a price near $95, so none of them liquidates.", "$95 근처의 가격을 본 규칙이 없어서 아무도 청산하지 않습니다.")),
    ],
    "2": [
      CLOSED(bi("JYSE stays at $100 all weekend.", "JYSE의 가격은 주말 내내 $100입니다.")),
      step(["defi"], bi("One big sale", "큰 매도 하나"), bi("On Sunday morning the token drops to $93.30 for an hour, then comes back. The futures hardly move.", "일요일 아침에 토큰이 한 시간 동안 $93.30까지 떨어졌다가 돌아옵니다. 선물은 거의 움직이지 않습니다.")),
      step(["defi"], bi("One rule jumps", "규칙 하나가 성급하다"), bi("“Token, instant” believes that hour and liquidates. The other four rules leave the loan alone.", "‘토큰, 즉시’는 그 한 시간을 믿고 청산합니다. 나머지 네 규칙은 대출을 그대로 둡니다.")),
      step(["rabbit", "defi"], bi("It was wrong", "틀린 청산이었다"), bi("JYSE reopens at $100.20. The borrower lost the collateral for nothing.", "JYSE는 $100.20에 다시 열립니다. 빌린 사람은 이유 없이 담보를 잃었습니다.")),
    ],
    "3": [
      CLOSED(bi("JYSE says $100, and bad news comes out on Saturday afternoon.", "JYSE의 가격은 $100인데, 토요일 오후에 나쁜 소식이 나옵니다.")),
      step(["defi"], bi("Both markets fall", "두 시장이 함께 내린다"), bi("The token and the futures both go under $95 and stay there.", "토큰과 선물이 모두 $95 아래로 내려가 그대로 머뭅니다.")),
      step(["defi"], bi("Three rules act early", "규칙 셋이 일찍 움직인다"), bi("“Token, instant”, “Token, smoothed” and “Two markets” liquidate hours before Sunday night.", "‘토큰, 즉시’, ‘토큰, 완만하게’, ‘두 시장’은 일요일 밤이 되기 몇 시간 전에 청산합니다.")),
      step(["rabbit", "defi"], bi("The freeze is late", "금요일 고정은 늦다"), bi("JYSE reopens at $94.80. “Friday freeze” sees the fall only now. The early rules were right.", "JYSE가 $94.80에 다시 열립니다. ‘금요일 고정’은 이제야 하락을 봅니다. 일찍 움직인 규칙들이 맞았습니다.")),
    ],
    "4": [
      CLOSED(bi("JYSE stays at $100, and very few tokens trade.", "JYSE의 가격은 $100이고, 토큰은 거의 거래되지 않습니다.")),
      step(["defi"], bi("One seller holds it down", "매도자 한 명이 누른다"), bi("For nine hours on Sunday the token stays under $95. The futures stay calm.", "일요일에 아홉 시간 동안 토큰이 $95 아래에 머뭅니다. 선물은 조용합니다.")),
      step(["defi"], bi("Too little to trust", "믿기에는 거래가 적다"), bi("Less than $1M has traded, so the rules that use the token only warn and stop new loans.", "거래가 100만 달러에 못 미쳐서, 토큰을 쓰는 규칙은 경고만 하고 새 대출을 멈춥니다.")),
      step(["rabbit", "defi"], bi("The warning was enough", "경고로 충분했다"), bi("JYSE reopens at $100.10. Without the $1M bar, “Token, instant” would have liquidated wrongly.", "JYSE가 $100.10에 다시 열립니다. 100만 달러 기준이 없었다면 ‘토큰, 즉시’가 잘못 청산했을 것입니다.")),
    ],
    "5": [
      step(["defi"], bi("The token drops", "토큰이 떨어진다"), bi("It is the same one-hour drop, this time under the rule “Warning only”.", "앞의 한 시간짜리 하락을 이번에는 ‘경고만’ 규칙으로 겪습니다.")),
      step(["defi"], bi("Stop new risk", "새 위험을 막는다"), bi("New loans and withdrawals stop while the token is under $95. The loans that exist are left alone.", "토큰이 $95 아래인 동안 새 대출과 출금을 멈춥니다. 이미 있는 대출은 건드리지 않습니다.")),
      step(["defi"], bi("Open again", "다시 연다"), bi("An hour later the token is back, and so are loans and withdrawals.", "한 시간 뒤 토큰이 돌아오자 대출과 출금도 다시 열립니다.")),
      step(["rabbit", "defi"], bi("Wait for the official price", "공식 가격을 기다린다"), bi("This rule liquidates only on JYSE's price. It reopens at $100.20, so the loan is safe.", "이 규칙은 JYSE의 가격으로만 청산합니다. $100.20에 다시 열려서 대출은 무사합니다.")),
    ],
  }),
};

// JBacked (jay, 2026-12-22, alice docs/tasks/plan-rabbit-jbacked.md 4절). 탭은 맨 뒤 묶음에서 Issuer · STO 다음이다
// (jay: "move Issuer/STO to last which will be Group last with the scenario for the JBacked"). 그래서 DEMOS 와 따로 내보낸다.
const CLIENT = bi("Client", "고객");
const ISSUER = bi("Issuer", "발행사");
const BROKER = bi("Broker", "증권사");
const CUSTODIAN = bi("Custodian (JCustody)", "수탁 기관 (JCustody)"); // 이름은 jay, 2026-12-23
const AGENT = bi("Security Agent", "담보 관리인");
const LENDER = bi("Lender", "대출 서비스");

export const JBACKED: JvDemo = {
  id: "jbacked", label: "JBacked", href: "/live/jbacked",
  intro: bi(
    "A make-believe company that turns shares into tokens. JBacked takes jUSD, has a broker buy JAYX on JYSE, and issues one jJAYX for each share that JCustody, the custodian, holds. A crypto exchange is only where the token trades; JBacked, the issuer, decides whether it is worth anything. JBacked, JCustody, JYSE, the JAYX shares and the prices are all made up, and it runs only on a local chain.",
    "주식을 토큰으로 바꿔 주는 가상의 회사입니다. JBacked는 jUSD를 받아 증권사를 시켜 JYSE에서 JAYX를 사고, 수탁 기관인 JCustody가 보관한 주식 한 주마다 jJAYX 하나를 발행합니다. 가상자산 거래소는 토큰을 사고파는 곳일 뿐이고, 토큰에 값어치가 있는지는 발행사인 JBacked가 정합니다. JBacked도, JCustody도, JYSE도, JAYX 주식도, 가격도 모두 지어낸 것이고, 로컬 체인에서만 돕니다."),
  scenarios: onMap("jbacked", JBACKED_SCENARIOS, {
    "1": [
      step(["visitors", "rabbit", "jbacked"], bi("Order", "주문한다"), bi("The client sends 1,000 jUSD to the JBacked desk, which holds it while the broker works.", "고객이 JBacked 창구에 1,000 jUSD를 보냅니다. 증권사가 일하는 동안 창구가 맡아 둡니다."), CLIENT),
      step(["jbacked", "rabbit"], bi("Buy on JYSE", "JYSE에서 산다"), bi("The broker buys 10 shares of JAYX on JYSE at $100.", "증권사가 JYSE에서 JAYX 10주를 100달러에 삽니다."), BROKER),
      step(["jbacked", "devnet"], bi("Report the shares", "주식 수를 알린다"), bi("JCustody keeps the 10 shares and reports the number to the feed on the chain.", "JCustody가 10주를 보관하고, 그 수를 체인의 피드에 알립니다."), CUSTODIAN),
      step(["jbacked", "devnet"], bi("Issue the tokens", "토큰을 발행한다"), bi("The desk mints 10 jJAYX to the client and passes the 1,000 jUSD on to JBacked.", "창구가 고객에게 10 jJAYX를 발행하고, 1,000 jUSD를 JBacked에 넘깁니다."), ISSUER),
    ],
    "2": [
      step(["jbacked", "devnet"], bi("10 shares on record", "기록된 10주"), bi("The feed says the custodian holds 10 shares, and 10 jJAYX exist.", "피드에는 수탁 기관이 10주를 가졌다고 나오고, jJAYX도 10개 있습니다."), CUSTODIAN),
      step(["jbacked", "devnet"], bi("Ask for 5 more", "5개를 더 찍으려 한다"), bi("The issuer asks the token for 5 more jJAYX with no new shares behind them.", "발행사가 새 주식 없이 jJAYX 5개를 더 찍으려 합니다."), ISSUER),
      step(["jbacked", "devnet"], bi("The token refuses", "토큰이 거절한다"), bi("15 tokens would stand on 10 shares, so the token reverts and nothing is minted.", "토큰 15개가 주식 10주에 기대게 되므로 토큰이 되돌리고, 아무것도 발행되지 않습니다.")),
    ],
    "3": [
      step(["visitors", "rabbit", "jbacked"], bi("Ask the desk", "창구에 묻는다"), bi("A wallet that isn't approved asks the desk to buy.", "승인되지 않은 지갑이 창구에 사겠다고 합니다."), bi("Outside wallet", "바깥 지갑")),
      step(["jbacked", "devnet"], bi("Refused at the desk", "창구가 거절한다"), bi("The desk takes orders only from approved wallets, so it refuses.", "창구는 승인된 지갑의 주문만 받아서 거절합니다."), ISSUER),
      step(["visitors", "devnet"], bi("Sent by a holder", "보유자가 보낸다"), bi("A client who holds jJAYX sends some to that wallet, and it arrives without trouble.", "jJAYX를 가진 고객이 그 지갑에 조금 보내고, 문제없이 도착합니다."), CLIENT),
    ],
    "4": [
      step(["visitors", "rabbit", "jbacked"], bi("Hand in 4 jJAYX", "4 jJAYX를 맡긴다"), bi("The client gives 4 jJAYX to the desk to sell.", "고객이 팔려고 4 jJAYX를 창구에 맡깁니다."), CLIENT),
      step(["jbacked", "rabbit"], bi("Sell on JYSE", "JYSE에서 판다"), bi("The broker sells 4 shares of JAYX on JYSE at $100.", "증권사가 JYSE에서 JAYX 4주를 100달러에 팝니다."), BROKER),
      step(["jbacked", "devnet"], bi("Pay and burn", "돈을 주고 태운다"), bi("The client gets 400 jUSD, the 4 tokens are burned, and the custodian reports 6 shares. Supply and shares are both 6.", "고객이 400 jUSD를 받고, 토큰 4개는 소각되고, 수탁 기관은 6주를 알립니다. 토큰과 주식이 모두 6입니다.")),
    ],
    "5": [
      step(["visitors", "rabbit", "jbacked"], bi("Order on Saturday", "토요일에 주문한다"), bi("The client places an order while JYSE is closed for the weekend.", "JYSE가 주말이라 닫혀 있을 때 고객이 주문합니다."), CLIENT),
      step(["jbacked", "rabbit"], bi("JYSE is closed", "JYSE가 닫혀 있다"), bi("The broker can't buy, so the order waits at the desk with the client's money held.", "증권사가 살 수 없어서, 주문은 고객의 돈을 맡은 채 창구에서 기다립니다."), BROKER),
      step(["visitors", "devnet"], bi("The token still moves", "토큰은 계속 오간다"), bi("Holders keep sending jJAYX between wallets all weekend.", "보유자들은 주말 내내 jJAYX를 지갑 사이로 보냅니다.")),
      step(["jbacked", "defi"], bi("Where Weekend Price begins", "Weekend Price의 시작"), bi("A lender holding jJAYX as collateral has no official price until JYSE opens. That is the Weekend Price demo.", "jJAYX를 담보로 잡은 대출 서비스는 JYSE가 열릴 때까지 공식 가격이 없습니다. 그 이야기가 Weekend Price 데모입니다."), LENDER),
    ],
    "6": [
      step(["jbacked", "rabbit"], bi("Reinvest the dividend", "배당을 다시 넣는다"), bi("JAYX pays $1 a share. With the $10, the custodian buys 0.1 more share at $100.", "JAYX가 한 주에 1달러를 배당합니다. 수탁 기관이 그 10달러로 100달러짜리 주식 0.1주를 더 삽니다."), CUSTODIAN),
      step(["jbacked", "devnet"], bi("Report 10.1 shares", "10.1주를 알린다"), bi("The feed now shows 10.1 shares.", "피드에 이제 10.1주가 나옵니다."), CUSTODIAN),
      step(["jbacked", "devnet"], bi("Raise the multiplier", "배수를 올린다"), bi("The multiplier goes from 1.00 to 1.01, and the client's 10 jJAYX become 10.1 without anyone sending anything.", "배수가 1.00에서 1.01이 되고, 아무도 보내지 않았는데 고객의 10 jJAYX가 10.1이 됩니다."), ISSUER),
    ],
    "7": [
      step(["rabbit", "jbacked"], bi("A 2-for-1 split", "1주가 2주로"), bi("JAYX splits 2 for 1, and its price on JYSE drops from $100 to $50.", "JAYX가 1주를 2주로 나누고, JYSE의 가격은 100달러에서 50달러가 됩니다.")),
      step(["jbacked", "defi"], bi("A late multiplier", "늦은 배수"), bi("If the multiplier is still 1.00, the lender sees 10 tokens at $50, $500 of collateral instead of $1,000, and would liquidate a healthy loan.", "배수가 아직 1.00이면 대출 서비스는 50달러짜리 토큰 10개, 1,000달러가 아니라 500달러의 담보를 보고 멀쩡한 대출을 청산하려 합니다."), LENDER),
      step(["jbacked", "devnet"], bi("Scheduled for the same moment", "같은 순간으로 예약"), bi("With the change scheduled for the moment of the split, the client holds 20 jJAYX at $50, still $1,000. Nothing happens.", "분할하는 순간에 바뀌도록 예약해 두면 고객은 50달러짜리 jJAYX 20개, 여전히 1,000달러를 가집니다. 아무 일도 없습니다."), ISSUER),
    ],
    "8": [
      step(["jbacked", "rabbit"], bi("Sell the shares", "주식을 판다"), bi("The Security Agent sells JCustody's 10 shares on JYSE at $95 each.", "담보 관리인이 JCustody가 보관한 10주를 JYSE에서 한 주에 95달러에 팝니다."), AGENT),
      step(["jbacked", "devnet"], bi("Stop the desk", "창구를 멈춘다"), bi("It declares the default and brings the 950 jUSD to the desk, which stops taking orders.", "부도를 알리면서 950 jUSD를 창구에 넣고, 창구는 주문을 받지 않습니다."), AGENT),
      step(["jbacked", "devnet"], bi("Every holder claims", "보유자마다 받아 간다"), bi("Each holder hands in their tokens and gets the same $95 for each one.", "보유자마다 토큰을 내고 토큰 하나에 똑같이 95달러를 받습니다."), bi("Holders", "보유자")),
    ],
  }),
};

// jKRW 가 Bridge & Swap 앞이다 (jay, 2026-12-21). 왼쪽 패널(app/live/layout.tsx)도 같은 순서다.
export const DEMOS: JvDemo[] = [JKRW, BRIDGE, HOOK, COMBO, WEEKEND];
