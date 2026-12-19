import DemoPage from "../_demo/DemoPage";
import { bi } from "@/lib/demo-scenarios";
import { JKRW_SCENARIOS } from "@/lib/jkrw-scenarios";
import Console from "./Console";

// jKRW — 원화 스테이블코인의 발행과 서명 전송을 가상 서버들로 돌려 보는 로컬 데모 (jay, 2026-12-19).
// 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md B부.
export const dynamic = "force-dynamic";

export default function JkrwPage() {
  return (
    <DemoPage
      title={bi("jKRW", "jKRW")}
      sub={bi("A won stablecoin on a local test chain, with an imaginary bank, oracle, issuer, AML screening and relayer around it.", "로컬 시험 체인 위의 원화 스테이블코인입니다. 은행, 오라클, 발행사, AML 심사, 릴레이어는 모두 흉내 낸 서버입니다.")}
      how={[
        bi("Won comes into the bank's trust account. The bank signs its balance, the oracle checks the signature and posts the number to a feed on the chain, and the issuer mints 1 jKRW for each won once an operator approves. The contract refuses a mint when the feed is more than an hour old, or when the supply would pass the reserve.",
          "은행의 신탁 계좌에 원화가 들어옵니다. 은행이 잔고에 서명하면 오라클이 서명을 확인해 체인의 피드에 올리고, 운영자가 승인하면 발행사가 1원마다 1 jKRW를 발행합니다. 피드가 한 시간보다 오래됐거나 발행량이 준비금을 넘게 되면 컨트랙트가 발행을 거절합니다."),
        bi("To send jKRW, a user only signs. The transfer API screens the request and answers ALLOW, REVIEW or DENY. The relayer takes only allowed requests, checks that they match the signature, and sends them with its own gas. Every step is written to an audit log whose records are linked by hash.",
          "jKRW를 보낼 때 사용자는 서명만 합니다. 전송 API가 요청을 심사해 ALLOW, REVIEW, DENY로 답하고, 릴레이어는 허용된 요청만 받아 서명과 맞는지 확인한 다음 자기 가스로 보냅니다. 단계마다 감사 기록이 남고, 기록은 해시로 이어집니다."),
      ]}
      fake={[
        [bi("Won", "원화"), bi("Numbers in a database. No real money.", "데이터베이스의 숫자이고 진짜 돈은 없습니다."), bi("Won held in trust at a bank", "은행에 신탁된 원화")],
        [bi("Bank, oracle, issuer, screening, relayer", "은행, 오라클, 발행사, 심사, 릴레이어"), bi("Small modules on one server, run by us", "한 서버 안의 작은 모듈이고 모두 우리가 돌립니다"), bi("Separate companies that check one another", "서로를 확인하는 별개의 회사들")],
        [bi("Sanctions list and customer dates", "제재 명단과 가입일"), bi("Made up", "지어낸 값"), bi("Official lists and an AML vendor", "공식 명단과 AML 업체")],
        [bi("Wallets", "지갑"), bi("Three unlocked test accounts. The server asks the node to sign for them.", "풀려 있는 시험 계정 셋이고, 서버가 노드에 서명을 시킵니다"), bi("Each user's own wallet and key", "사용자 각자의 지갑과 키")],
        [bi("An hour without the bank", "은행이 멈춘 한 시간"), bi("The bank's last statement is dated 61 minutes back", "은행의 마지막 확인서 날짜를 61분 전으로 적습니다"), bi("An hour passes", "정말 한 시간이 지납니다")],
        [bi("Contract, signatures, hashes", "컨트랙트, 서명, 해시"), bi("Real: EIP-3009, EIP-712, keccak256", "진짜입니다: EIP-3009, EIP-712, keccak256"), bi("The same, audited, on a public chain", "같은 것을 감사받아 공개 체인에 올립니다")],
      ]}
      scenarios={JKRW_SCENARIOS}
    >
      <Console />
    </DemoPage>
  );
}
