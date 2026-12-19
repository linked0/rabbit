// jKRW 데모의 여덟 시나리오와, 서버와 화면이 함께 쓰는 말 (2026-12-19). 클라이언트에서도 읽으므로 서버 코드를 넣지 않는다.
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md B8. 실제로 돌리는 코드는 lib/jkrw-run.ts.
import type { Address } from "viem";
import { bi, type Bi, type DemoScenario } from "./demo-scenarios";

export const JKRW_SCENARIOS: DemoScenario[] = [
  { id: "1", title: bi("Deposit and mint", "입금과 발행"), expect: bi("A ₩50,000 deposit, a signed bank statement, a feed update and an approval. Then 50,000 jKRW in the wallet.", "₩50,000 입금, 은행이 서명한 잔고 확인서, 피드 갱신, 승인을 거쳐 지갑에 50,000 jKRW가 들어옵니다.") },
  { id: "2", title: bi("Bank stopped", "은행이 멈춤"), expect: bi("After an hour without the bank the feed is stale and minting is refused. Transfers still work.", "은행이 한 시간 넘게 멈추면 피드가 오래된 값이 되어 발행이 거절됩니다. 전송은 그대로 됩니다.") },
  { id: "3", title: bi("Signed transfer", "서명한 전송"), expect: bi("A signed ₩50,000 transfer is allowed and the relayer sends it. The user pays no gas.", "서명한 ₩50,000 전송이 심사를 통과하고 릴레이어가 보냅니다. 사용자는 가스를 내지 않습니다.") },
  { id: "4", title: bi("Amount changed", "금액이 바뀜"), expect: bi("The request asks for more than was signed. The relayer refuses it.", "요청한 금액이 서명한 금액보다 큽니다. 릴레이어가 거절합니다.") },
  { id: "5", title: bi("Sanctioned address", "제재 대상 주소"), expect: bi("The screening answers DENY. The relayer is never called.", "심사가 DENY로 답하고, 릴레이어는 불리지 않습니다.") },
  { id: "6", title: bi("Large transfer", "큰 금액"), expect: bi("₩10,000,000 goes to REVIEW. It is sent after the operator allows it.", "₩10,000,000은 REVIEW로 갑니다. 운영자가 허용하면 전송됩니다.") },
  { id: "7", title: bi("Same request twice", "같은 요청을 두 번"), expect: bi("The first one is sent. The second uses the same nonce and is refused.", "첫 요청은 전송되고, 같은 논스를 쓴 두 번째는 거절됩니다.") },
  { id: "8", title: bi("Record changed", "기록이 바뀜"), expect: bi("One audit record is edited in the database and Verify fails at that record. The scenario then puts it back.", "데이터베이스에서 감사 기록 하나를 고치면 검증이 바로 그 기록에서 실패합니다. 시나리오가 끝나면 원래대로 되돌립니다.") },
];

/// 데모 사용자 셋. 지갑은 로컬 체인이 풀어 둔 시험 계정이고, 가입한 날은 AML 심사가 쓰는 가짜 데이터다.
/// 소라는 언제 열어도 "오늘 가입한 주소"다. 그래서 새 주소 규칙을 아무 날에나 해 볼 수 있다.
export const WALLETS: { address: Address; name: Bi; knownForDays: number }[] = [
  { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", name: bi("Minji", "민지"), knownForDays: 400 },
  { address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", name: bi("Junho", "준호"), knownForDays: 120 },
  { address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", name: bi("Sora", "소라"), knownForDays: 0 },
];

/// 데모가 설 수 없는 이유와 할 일. 키는 DemoError 의 code 다.
export const MISSING: Record<string, { text: Bi; command?: string }> = {
  "chain-down": { text: bi("The local Sepolia fork doesn't answer. Start Anvil first.", "로컬 Sepolia 포크가 답하지 않습니다. Anvil을 먼저 켜세요.") },
  "not-deployed": { text: bi("The jKRW contracts aren't on this chain. In jayverse-token, run:", "이 체인에 jKRW 컨트랙트가 없습니다. jayverse-token에서 실행하세요:"), command: "contracts/script/jkrw-demo/deploy.sh" },
  "no-tables": { text: bi("The jKRW tables don't exist yet. In rabbit, run this and then restart rabbit:", "jKRW 테이블이 아직 없습니다. rabbit에서 실행한 다음 rabbit을 다시 켜세요:"), command: "pnpm db:push" },
  "db-down": { text: bi("The database doesn't answer. Start Postgres and check DATABASE_URL.", "데이터베이스가 답하지 않습니다. Postgres를 켜고 DATABASE_URL을 확인하세요.") },
  "db-reset": { text: bi("The database is newer than the contracts: the chain has an audit anchor for records that are gone. Deploy new contracts in jayverse-token:", "데이터베이스가 컨트랙트보다 새것입니다. 체인에 기준 해시가 있는 감사 기록이 데이터베이스에 없습니다. jayverse-token에서 컨트랙트를 새로 배포하세요:"), command: "contracts/script/jkrw-demo/deploy.sh" },
};

/// 서버와 컨트랙트가 쓰는 짧은 이름을 사람의 말로: 심사 규칙, 거절 이유, 전송의 상태, 서버, 감사 기록의 행동.
export const SAYS: Record<string, Bi> = {
  sanctioned: bi("on the sanctions list", "제재 명단에 있음"),
  frozen: bi("frozen on the contract", "컨트랙트에서 동결됨"),
  large: bi("₩10,000,000 or more", "₩10,000,000 이상"),
  "new-and-busy": bi("new address, more than 5 transfers in 10 minutes", "새 주소가 10분에 5건 넘게 보냄"),
  none: bi("no rule matched", "걸린 규칙 없음"),

  SignatureMismatch: bi("differs from what was signed", "서명한 내용과 다름"),
  NonceUsed: bi("this nonce was used", "이미 쓴 논스"),
  WindowClosed: bi("outside its time window", "유효 시간이 지남"),
  StaleReserve: bi("the reserve feed is more than an hour old", "준비금 피드가 한 시간보다 오래됨"),
  ReserveTooLow: bi("the reserve is smaller than the supply would be", "발행하면 준비금보다 많아짐"),
  MintLimitExceeded: bi("over the minter's limit", "발행 한도를 넘음"),
  AddressFrozen: bi("the address is frozen", "동결된 주소"),
  ERC20InsufficientBalance: bi("not enough jKRW", "jKRW가 모자람"),

  BankStopped: bi("the bank is stopped", "은행이 멈춰 있음"),
  NotEnoughWon: bi("not enough won in the bank account", "은행 계좌에 원화가 모자람"),
  WholeWonOnly: bi("the amount must be a whole number of won", "금액은 원 단위 정수여야 함"),
  NotAnAddress: bi("that isn't an address", "주소가 아님"),
  NothingWaiting: bi("nothing is waiting under that number", "그 번호로 기다리는 일이 없음"),

  SENT: bi("sent", "전송됨"),
  WAITING: bi("waiting for the operator", "운영자를 기다림"),
  DENIED: bi("not sent", "보내지 않음"),
  REFUSED: bi("refused by the relayer", "릴레이어가 거절함"),

  bank: bi("Bank", "은행"),
  oracle: bi("Oracle", "오라클"),
  issuer: bi("Issuer", "발행사"),
  screening: bi("Screening", "AML 심사"),
  relayer: bi("Relayer", "릴레이어"),

  deposit: bi("took a deposit", "입금을 받음"),
  payout: bi("paid won out", "원화를 내줌"),
  statement: bi("signed the trust balance", "신탁 잔고에 서명"),
  reserve: bi("posted the reserve to the feed", "준비금을 피드에 올림"),
  "mint-requested": bi("opened a mint request", "발행 요청을 만듦"),
  minted: bi("minted", "발행"),
  "mint-refused": bi("was refused a mint", "발행이 거절됨"),
  burned: bi("burned redeemed jKRW", "상환받은 jKRW를 소각"),
  froze: bi("froze an address", "주소를 동결"),
  unfroze: bi("unfroze an address", "동결을 풂"),
  "operator-allowed": bi("got the operator's ALLOW", "운영자의 허용을 받음"),
  "operator-denied": bi("got the operator's DENY", "운영자의 거절을 받음"),
  sent: bi("sent the transfer", "전송을 보냄"),
  refused: bi("refused the transfer", "전송을 거절"),
};
