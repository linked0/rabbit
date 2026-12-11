import Nav from "../../Nav";
import BackLink from "../../BackLink";
import TechNotes from "../../TechNotes";
import TechNotesLink from "../../TechNotesLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { LazyAccountInspector } from "./Lazy7702";
import { POC_CARDS } from "@/lib/poc-cards";

const CARD = POC_CARDS.find((c) => c.key === "erc-7702")!;

// EIP-7702 — /live/aa 에서 "보이지 않는 전제조건"으로만 등장하던 표준을 따로 떼어낸 페이지.
// 시연할 버튼이 없다고 봤지만(2026-08-05, jay 지적으로 재검토) eth_getCode 로 계정 상태 변화를
// 직접 보여줄 수 있어, 가스 없는 읽기 전용 인스펙터 + 활용 사례 카탈로그로 구성했다.
export default function Erc7702Page() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);

  const usages: { title: string; titleKo: string; body: string; bodyKo: string }[] = [
    {
      title: "Batching",
      titleKo: "배치 실행",
      body: "approve + swap in one atomic transaction with a single signature — today's most common real-world use.",
      bodyKo: "approve + swap을 서명 한 번으로 원자적 트랜잭션 하나에 — 현재 가장 흔한 실사용 사례입니다.",
    },
    {
      title: "Gas sponsorship",
      titleKo: "가스 대납",
      body: "the EOA becomes an ERC-4337 account, so a paymaster can pay its gas — no new wallet, same address.",
      bodyKo: "EOA가 ERC-4337 계정이 되어 paymaster가 가스를 대신 냅니다 — 새 지갑 없이, 같은 주소로.",
    },
    {
      title: "Session keys / delegation",
      titleKo: "세션 키 / 위임",
      body: "grant a bounded, expiring permission to another key — this is what /live/aa demonstrates.",
      bodyKo: "다른 키에 한도와 만료가 걸린 권한을 부여합니다 — /live/aa가 시연하는 것이 이것입니다.",
    },
    {
      title: "Passkey signers",
      titleKo: "패스키 서명자",
      body: "sign with Face ID / WebAuthn instead of a seed phrase, while keeping the address you already have.",
      bodyKo: "시드 구문 대신 Face ID / WebAuthn으로 서명하면서, 이미 쓰던 주소를 그대로 유지합니다.",
    },
    {
      title: "Social recovery",
      titleKo: "소셜 리커버리",
      body: "add recovery guardians to an address that already holds your funds, instead of migrating first.",
      bodyKo: "자금을 옮기지 않고, 이미 자금이 든 주소에 복구 보호자를 추가합니다.",
    },
    {
      title: "Spending policies",
      titleKo: "지출 정책",
      body: "daily limits or allowlisted contracts, enforced by the account itself rather than by a UI.",
      bodyKo: "일일 한도나 허용 컨트랙트 목록을, UI가 아니라 계정 스스로 강제합니다.",
    },
  ];

  return (
    <>
      <Nav />
      <main>
        <BackLink lang={lang} href="/live" ko="라이브" en="Live" />
        {/* 제목: EIP-7702 → 스마트 계정 (jay, 2026-12-02: "the polymarket style safe … into the page, and rename the page title from
            EIP7702 to some other good proper name"). 7702 와 Polymarket식 Safe, 두 방식을 다루게 되어서. URL 은 /live/7702 그대로. */}
        <h1>{t("스마트 계정 — EIP-7702와 Safe", "Smart Accounts — EIP-7702 and Safe")}</h1>
        <p className="sub">
          {t(
            "EOA는 서명만, 컨트랙트는 실행만 — 이더리움의 오래된 이분법을 넘는 길은 두 가지입니다. EIP-7702는 내 주소가 코드를 가리키게 만들어 주소·잔액·이력을 그대로 둔 채 스마트 계정이 되고, Polymarket식 Safe는 내 키가 서명만 하고 돈은 키가 소유한 별도의 Safe 컨트랙트에 둡니다. 아래 인스펙터는 읽기 전용이라 가스도 지갑도 필요 없습니다.",
            "EOAs can only sign; contracts can only execute. There are two ways past that old dichotomy. EIP-7702 points your address at code, so it becomes a smart account while keeping the same address, balance and history. A Polymarket-style Safe keeps your key as a signer only and holds the money in a separate Safe contract that the key owns. The inspector below is read-only: no gas, no wallet needed."
          )}
        </p>
        <TechNotesLink lang={lang} />

        <LazyAccountInspector />

        <h2 style={{ marginTop: 32 }}>{t("이 스펙으로 만들 수 있는 것들", "What the spec is used for")}</h2>
        <p className="sub">
          {t(
            "\"내 EOA가 아무 코드나 가리키게 한다\"는 한 줄이 전부라, 응용은 구현체를 무엇으로 두느냐에 달려 있습니다.",
            "The spec says only one thing — \"point my EOA at some code\" — so the applications depend entirely on which implementation you point at."
          )}
        </p>
        <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
          {usages.map((u) => (
            <div key={u.title} className="panel" style={{ maxWidth: 620 }}>
              <strong>{t(u.titleKo, u.title)}</strong>
              <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
                {t(u.bodyKo, u.body)}
              </p>
            </div>
          ))}
        </div>

        {/* 코드는 언제 실행되나 — 시나리오 1(한 번에 설정) (jay, 2026-12-02: "tell me more about the number 1 case? With some code …
            add that to the Jayverse EIP 7702 page"). 아래 코드는 2026-12-02 로컬 포크(:8545)에서 일회용 키로 실제로 돌려 확인했다:
            type 4 트랜잭션 하나, 가스 95,313, 코드 0xef0100‖63c0…, jUSD 승인 최대값 + CTF 승인 true, 남이 부르면 0x0796d945 로 거절. */}
        <h2 style={{ marginTop: 32 }}>{t("코드는 언제 실행되나 — 한 번에 설정하기", "When does the code run? One-click setup, step by step")}</h2>
        <p className="sub" style={{ maxWidth: 620 }}>
          {t(
            "규칙은 하나입니다. 업그레이드한 주소의 코드는 누군가 그 주소를 호출할 때 실행되고, 그 계정 자신(같은 주소, 같은 잔액)으로 돕니다. 서명만 하거나, 다른 곳으로 일반 트랜잭션을 보낼 때는 실행되지 않습니다. 가장 쉬운 예가 자기 자신을 호출하는 경우입니다. Verex에서 거래하려면 jUSD 승인과 결과 토큰 승인이 둘 다 필요한데, 7702 계정은 이 둘을 트랜잭션 하나로 끝냅니다.",
            "One rule: an upgraded address runs its code whenever something calls that address, and it runs as the account itself (same address, same balance). Signing, or sending a normal transaction elsewhere, runs nothing. The simplest case is calling yourself. To trade on Verex you need two approvals, jUSD and the outcome tokens; a 7702 account does both in one transaction."
          )}
        </p>
        <ol className="sub" style={{ maxWidth: 620, fontSize: 14, lineHeight: 1.7 }}>
          <li>{t("인가에 서명: \"내 주소가 0x63c0…(MetaMask 위임 컨트랙트)를 가리키게 한다\". 내가 직접 보내는 트랜잭션이라 nonce+1로 서명합니다(viem의 executor: 'self').", "Sign an authorization: \"point my address at 0x63c0… (MetaMask's delegator)\". Because I send the transaction myself, it is signed for nonce+1 (viem's executor: 'self').")}</li>
          <li>{t("두 호출을 묶어 execute(batch)로 인코딩: jUSD.approve와 CTF.setApprovalForAll.", "Encode the two calls as one execute(batch): jUSD.approve and CTF.setApprovalForAll.")}</li>
          <li>{t("나 자신에게 type 4 트랜잭션 하나를 보냄: 먼저 인가가 적용되어 내 주소에 코드가 생기고, 바로 이어서 그 코드가 내 주소로서 두 승인을 실행합니다. 하나라도 실패하면 둘 다 되돌아갑니다.", "Send one type-4 transaction to myself. The authorization is applied first, so my address gets code; then that code runs as my address and makes both approvals. If either fails, both are undone.")}</li>
          <li>{t("다른 사람이 같은 execute를 부르면 거절됩니다(NotEntryPointOrSelf). 이 코드를 스스로 움직일 수 있는 건 내 키뿐입니다.", "Anyone else calling the same execute is refused (NotEntryPointOrSelf). Only my key can make this code act on its own.")}</li>
        </ol>
        <pre style={{ maxWidth: 760, overflowX: "auto", fontSize: 12.5, lineHeight: 1.5, padding: 14, borderRadius: 10, background: "var(--muted-surface)", border: "1px solid var(--border)" }}>{`import { createWalletClient, encodeAbiParameters, encodeFunctionData, http, maxUint256, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const DELEGATOR = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B"; // MetaMask EIP7702StatelessDeleGator 1.3.0
const account = privateKeyToAccount(THROWAWAY_KEY);              // never a key with real funds
const wallet = createWalletClient({ account, chain: sepoliaFork, transport: http("http://127.0.0.1:8545") });

// 1. "my address now points at the delegator" — signed for nonce+1 since I send it myself
const authorization = await wallet.signAuthorization({ contractAddress: DELEGATOR, executor: "self" });

// 2. two calls in one ERC-7579 batch
const calls = [
  { target: JUSD, value: 0n, callData: encodeFunctionData({ abi: parseAbi(["function approve(address,uint256)"]),
      functionName: "approve", args: [EXCHANGE, maxUint256] }) },
  { target: CTF, value: 0n, callData: encodeFunctionData({ abi: parseAbi(["function setApprovalForAll(address,bool)"]),
      functionName: "setApprovalForAll", args: [EXCHANGE, true] }) },
];
const BATCH = "0x01" + "00".repeat(31);                          // mode: callType 0x01 = batch
const executionCalldata = encodeAbiParameters(
  [{ type: "tuple[]", components: [{ name: "target", type: "address" }, { name: "value", type: "uint256" }, { name: "callData", type: "bytes" }] }],
  [calls]);
const data = encodeFunctionData({ abi: parseAbi(["function execute(bytes32 mode, bytes executionCalldata)"]),
  functionName: "execute", args: [BATCH, executionCalldata] });

// 3. one type-4 transaction TO MYSELF: upgrade + both approvals, all or nothing
const hash = await wallet.sendTransaction({ to: account.address, data, authorizationList: [authorization] });

// afterwards: eth_getCode(myAddress) === "0xef0100" + "63c0c19a…e32b"  (the delegation designator)`}</pre>
        <p className="sub" style={{ maxWidth: 620, fontSize: 13 }}>
          {t(
            "2026-12-02 로컬 포크에서 일회용 키로 실행한 결과: 트랜잭션 하나(type 4, 가스 95,313), 실행 뒤 코드 0xef0100 63c0…, jUSD 승인 최대값과 CTF 승인 완료, 남이 부른 호출은 0x0796d945(NotEntryPointOrSelf)로 거절. MetaMask에서는 앱이 wallet_sendCalls로 두 호출만 넘기면 MetaMask가 처음에 \"스마트 계정으로 업그레이드\"를 묻고 같은 트랜잭션을 직접 만듭니다.",
            "Run on the local fork on 2026-12-02 with a throwaway key: one transaction (type 4, 95,313 gas); afterwards the code is 0xef0100 63c0…; jUSD allowance at max and CTF approved; the same call from someone else reverted with 0x0796d945 (NotEntryPointOrSelf). With MetaMask the app just passes the two calls to wallet_sendCalls; MetaMask asks once to \"upgrade to a smart account\" and builds this same transaction itself."
          )}
        </p>

        {/* Polymarket식 Safe (jay, 2026-12-02). 사실의 출처: verex 스마트 지갑 조사(2026-12-02) — vendored CTFExchange v1 의
            Signatures.sol type 2(POLY_GNOSIS_SAFE), PolyFactoryHelper, setSafeFactory(onlyAdmin), Polymarket 문서의 지갑 유형. */}
        <h2 style={{ marginTop: 32 }}>{t("다른 방식: Polymarket식 Safe", "The other way: a Polymarket-style Safe")}</h2>
        <p className="sub" style={{ maxWidth: 620 }}>
          {t(
            "Polymarket이 쓰는 모델입니다. 사용자의 키(보통 이메일·구글 로그인으로 만든 임베디드 지갑)는 서명만 하고, 돈과 지분은 그 키가 소유한 별도의 Safe 컨트랙트에 있습니다. 주문은 type 2(POLY_GNOSIS_SAFE)로, maker는 Safe, signer는 키입니다. 거래소는 키의 서명을 확인한 뒤, 그 키로부터 Safe 주소를 다시 계산(CREATE2)해 maker와 같은지 봅니다. Safe 배포와 가스는 릴레이어가 냅니다.",
            "This is Polymarket's model. The user's key (usually an embedded wallet made from an email or Google sign-in) only signs; the money and shares live in a separate Safe contract that the key owns. Orders are type 2 (POLY_GNOSIS_SAFE): the maker is the Safe, the signer is the key. The exchange checks the key's signature, then recomputes the Safe's address from that key (CREATE2) and checks it equals the maker. A relayer deploys the Safe and pays the gas."
          )}
        </p>
        <ol className="sub" style={{ maxWidth: 620, fontSize: 14, lineHeight: 1.7 }}>
          <li>{t("로그인: 이메일이나 구글로 로그인하면 임베디드 지갑이 주인 키 K를 만듭니다.", "Sign in with email or Google; the embedded wallet creates an owner key K.")}</li>
          <li>{t("Safe 배포: 릴레이어가 K의 Safe S를 배포하고 가스를 냅니다. S의 주소는 K로부터 정해집니다.", "Deploy the Safe: a relayer deploys Safe S for K and pays the gas. S's address is fixed by K.")}</li>
          <li>{t("승인: K가 Safe 트랜잭션(jUSD 승인 + 결과 토큰 승인, MultiSend로 묶음)에 서명하고, 릴레이어가 execTransaction으로 보냅니다.", "Approvals: K signs a Safe transaction (jUSD approval + outcome-token approval, batched with MultiSend); the relayer submits it with execTransaction.")}</li>
          <li>{t("입금: jUSD는 K가 아니라 S로 들어갑니다.", "Deposit: jUSD goes to S, not to K.")}</li>
          <li>{t("입찰: K가 maker = S, signer = K, type 2인 주문에 서명합니다. 가스는 없습니다.", "Bid: K signs an order with maker = S, signer = K, type 2. No gas.")}</li>
          <li>{t("체결: 거래소가 K의 서명과 S = safeAddress(K)를 확인하고, S에서 jUSD를 가져가고, Yes 지분을 S로 보냅니다(Safe의 fallback handler가 ERC-1155를 받음).", "Fill: the exchange checks K's signature and that S = safeAddress(K), pulls jUSD from S and sends the Yes shares to S (the Safe's fallback handler accepts ERC-1155).")}</li>
          <li>{t("정산: K가 Safe 트랜잭션에 서명하고 릴레이어가 보내면, jUSD가 S로 돌아옵니다.", "Redeem: K signs a Safe transaction, the relayer submits it, and jUSD comes back to S.")}</li>
        </ol>
        <div style={{ overflowX: "auto", maxWidth: 760 }}>
          <table style={{ borderCollapse: "collapse", fontSize: 13.5, lineHeight: 1.5 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}></th>
                <th style={{ textAlign: "left", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}>{t("EIP-7702, 같은 주소", "EIP-7702, same address")}</th>
                <th style={{ textAlign: "left", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}>{t("Polymarket식 Safe", "Polymarket-style Safe")}</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["돈이 있는 곳", "Where the money lives", "내 원래 주소", "your existing address", "키가 소유한 새 Safe 주소", "a new Safe address the key owns"],
                ["주문 서명", "Order signature", "type 0, maker = signer = 내 주소", "type 0, maker = signer = your address", "type 2, maker = Safe, signer = 키", "type 2, maker = Safe, signer = key"],
                ["Verex 거래소", "Verex's exchange", "변경 없음", "no change", "setSafeFactory 한 번 + 작은 VerexSafeFactory(정식 Safe 팩토리에는 masterCopy()가 없음). 재배포는 불필요", "one setSafeFactory call + a small VerexSafeFactory (the canonical Safe factories lack masterCopy()); no redeploy"],
                ["가스", "Gas", "내가 내거나, 위임을 통해 릴레이어가", "you, or a relayer through a delegation", "릴레이어가 모두", "the relayer, always"],
                ["데브넷 313370의 MetaMask", "MetaMask on devnet 313370", "MetaMask가 7702를 하지 않아 일반 지갑으로", "MetaMask won't do 7702 there, so a plain wallet", "MetaMask 키가 Safe의 주인이 되어 가스 없이 거래", "the MetaMask key owns a Safe and trades without gas"],
                ["Polymarket 지금", "Polymarket today", "—", "—", "Safe·proxy 지갑, 2026년 5월부터 새 계정은 Deposit Wallet(type 3)", "Safe and proxy wallets; new accounts since May 2026 get a Deposit Wallet (type 3)"],
              ].map((r) => (
                <tr key={r[1]}>
                  <td style={{ textAlign: "left", verticalAlign: "top", padding: "6px 10px", borderBottom: "1px solid var(--border)", fontWeight: 600, whiteSpace: "nowrap" }}>{t(r[0], r[1])}</td>
                  <td style={{ textAlign: "left", verticalAlign: "top", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}>{t(r[2], r[3])}</td>
                  <td style={{ textAlign: "left", verticalAlign: "top", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}>{t(r[4], r[5])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub" style={{ maxWidth: 620, fontSize: 13, marginTop: 10 }}>
          {t(
            "Verex 계획(2026-12-02)은 7702를 주 경로로, Safe는 나중의 추가 경로로 둡니다. 거래소를 다시 배포하지 않고 켤 수 있어서, 데브넷의 MetaMask 사용자에게 가스 없는 거래가 필요해질 때 붙이면 됩니다.",
            "The Verex plan (2026-12-02) takes 7702 as the main path and keeps Safe as a later add-on. It can be switched on without redeploying the exchange, so it can be added when MetaMask users on the devnet need gasless trading."
          )}
        </p>

        <h2 style={{ marginTop: 32 }}>{t("⚠️ 트레이드오프", "⚠️ The tradeoff")}</h2>
        <p className="sub" style={{ maxWidth: 620 }}>
          {t(
            "힘이 큰 만큼 위험도 큽니다. 7702 인가에 서명하는 것은 지정한 컨트랙트에 계정의 완전한 통제권을 넘기는 일이고, 해제하기 전까지 지속됩니다. 더 미묘한 위험도 있습니다 — 구현체를 바꿔도 이전 구현체가 쓴 스토리지는 남기 때문에, 잘못 설계된 구현체는 기존 데이터와 충돌할 수 있습니다.",
            "The power cuts both ways. Signing a 7702 authorization hands complete control of your account to whatever contract it names, and it persists until you revoke it. There is a subtler hazard too: switching implementations leaves the previous one's storage in place, so a poorly designed implementation can collide with data that is already there."
          )}
        </p>

        <TechNotes cards={[CARD]} lang={lang} />
      </main>
    </>
  );
}
