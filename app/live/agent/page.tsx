import type { ReactNode } from "react";
import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { appMode } from "@/lib/mode";
import AgentJournalMock from "./AgentJournalMock";
import ScenarioAside from "./ScenarioAside";

// 자율 쇼핑 에이전트 — 공개 설명 페이지 (2026-12-16, 스토어 ST7). 계획: alice docs/tasks/plan-rabbit-jayverse-store-delegation-agent.md.
//
// 조작판(`/live/agent/console`)은 로컬 체인이 있는 기계에서만 열리므로, 무엇이 만들어졌고 무엇이 그것을 막는지는 이 페이지가 어디서나
// 설명한다. 예시 저널(AgentJournalMock)은 손으로 쓴 하루치이고, 그 자리에서 그렇다고 말한다.
//
// 2026-12-15 까지 이 페이지는 뉴스를 읽고 Verex 에서 거래하는 에이전트를 설명했다. 그 글과 기술 노트(poc-cards 의 "agent" 카드)는 여기서
// 뺐다. Verex 거래는 /live/trader 가 맡는다.

const CTA = {
  display: "inline-flex", alignItems: "center", gap: 6,
  borderRadius: "calc(var(--radius) - 0.125rem)", padding: "8px 14px",
  fontSize: 14, fontWeight: 500, textDecoration: "none",
} as const;

export default function AgentPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const isCloud = appMode() === "cloud";

  // 구매 한 번이 지나가는 길. 오른쪽 작은 글씨는 그 단계가 쓰는 표준이다.
  const steps: { head: string; items: { text: string; std?: string }[] }[] = [
    {
      head: t("처음 한 번, 내가 하는 일", "Once, by you"),
      items: [
        { text: t("내 계정을 스마트 계정으로 바꿉니다. 주소와 키는 그대로입니다.", "Your account becomes a smart account. The address and the key stay the same."), std: "EIP-7702" },
        { text: t("NFT 시장이 내 jUSD를 얼마까지 가져가도 되는지 허용합니다. 이 금액이 곧 예산입니다. 트랜잭션 하나가 듭니다.", "You allow the NFT Market to take up to a set amount of your jUSD. That amount is the budget. It takes one transaction."), std: "ERC-20 approve" },
        { text: t("“이 에이전트는 이 시각까지 내 계정으로 이 NFT 시장의 buy만 부를 수 있다”는 위임에 서명합니다. 서명이라 체인에는 아직 아무것도 남지 않습니다.", "You sign a delegation: “until this time, this agent may make my account call buy at this NFT Market, and nothing else”. It is a signature, so nothing goes on the chain yet."), std: "EIP-712 · ERC-7710" },
      ],
    },
    {
      head: t("확인할 때마다, 에이전트가 하는 일", "At every check, by the agent"),
      items: [
        { text: t("서버의 타이머가 에이전트를 깨우면 가격과 남은 예산을 체인에서 읽습니다. 값이 한도보다 비싸면 이유를 적고 기다립니다.", "A timer on the server wakes the agent. It reads the price and the budget from the chain. If the price is over your limit, it writes down why and waits.") },
        { text: t("값이 맞으면 먼저 체인에 사도 되는지 물어보고, 된다고 하면 DelegationManager에 트랜잭션 하나를 보냅니다.", "If the price is right, it first asks the chain whether the purchase would go through. If so, it sends one transaction to the DelegationManager."), std: "ERC-7710" },
        { text: t("DelegationManager가 위임의 조건을 확인하면 내 계정이 buy를 부릅니다. jUSD는 내 계정에서 NFT 시장으로 바로 가고, 황금 당근은 내 계정으로 들어옵니다.", "The DelegationManager checks the delegation's limits, and then your account calls buy. The jUSD goes straight from your account to the NFT Market, and the Golden Carrot lands in your account."), std: "ERC-1155" },
      ],
    },
    {
      head: t("그만둘 때", "To stop"),
      items: [
        { text: t("트랜잭션 두 개로 위임을 끄고 허용한 금액을 0으로 돌립니다. 에이전트가 맡아 둔 돈이 없으니 돌려받을 것도 없습니다.", "Two transactions switch the delegation off and set the allowance back to zero. The agent never held any of your money, so there is nothing to get back.") },
      ],
    },
  ];

  // 거절하는 쪽과 그 말. 오른쪽 칸은 scripts/store-shop-e2e.mts 가 포크에서 실제로 받은 답이다.
  const guards: [string, ReactNode, string][] = [
    [t("이 NFT 시장에서 사는 일만", "Only buying, only at this NFT Market"), t("위임 (AllowedTargets · AllowedMethods)", "The delegation (AllowedTargets, AllowedMethods)"), "AllowedTargetsEnforcer:target-address-not-allowed"],
    [t("정한 시각까지만", "Only until the time you set"), t("위임 (Timestamp)", "The delegation (Timestamp)"), "TimestampEnforcer:expired-delegation"],
    [t("정한 금액까지만", "Only up to the amount you set"), t("jUSD 토큰 (허용량)", "The jUSD token (the allowance)"), "ERC20InsufficientAllowance"],
    [t("결정한 뒤 값이 오르면 사지 않기", "No purchase if the price rises after the decision"), t("NFT 시장 (maxPrice)", "The NFT Market (maxPrice)"), "price above maxPrice"],
    [t("끈 뒤에는 아무것도", "Nothing after you stop"), t("DelegationManager", "The DelegationManager"), "CannotUseADisabledDelegation()"],
  ];

  const misread: [string, string][] = [
    [
      t("“delegation은 한 가지 뜻이다”", "“Delegation means one thing”"),
      t("이름만 같은 세 가지가 있습니다. EIP-7702의 delegation은 내 계정이 어떤 코드로 움직이는지를 가리키고, ERC-7710의 delegation은 에이전트가 받은 위임이며, DelegationManager는 에이전트가 부르는 컨트랙트입니다.", "Three unrelated things share the word. In EIP-7702 it says which code your account runs. In ERC-7710 it is the permission the agent holds. The DelegationManager is the contract the agent calls."),
    ],
    [
      t("“에이전트가 사서 나에게 넘겨준다”", "“The agent buys it and hands it to me”"),
      t("사는 쪽은 처음부터 내 계정입니다. 에이전트는 DelegationManager를 부를 뿐이고, NFT 시장이 보는 구매자는 내 주소입니다. 그래서 에이전트의 jUSD는 줄곧 0입니다.", "Your account is the buyer from the start. The agent only calls the DelegationManager, and the buyer the NFT Market sees is your address. That is why the agent's jUSD stays at 0."),
    ],
    [
      t("“예산은 위임 안에 들어 있다”", "“The budget is inside the delegation”"),
      t("위임에는 금액이 없습니다. 어디서, 무엇을, 언제까지만 적혀 있고, 얼마까지는 jUSD 토큰이 허용량으로 셉니다. 멈출 때 트랜잭션이 두 개 필요한 이유도 이것입니다.", "The delegation holds no amount. It says where, what and until when. How much is an allowance, and the jUSD token keeps that count. This is also why stopping takes two transactions."),
    ],
    [
      t("“한도는 표준이 지킨다”", "“A standard enforces the limits”"),
      t("ERC-7710은 위임을 쓰는 방법만 정하고, 어떤 한도를 둘지는 정하지 않습니다. 실제로 거절하는 것은 MetaMask delegation framework의 컨트랙트들입니다. 표준이 직접 지키는 것은 ERC-20 허용량 하나입니다.", "ERC-7710 says how a delegation is used, not which limits it has. The contracts that refuse come from MetaMask's delegation framework. The one limit a standard defines is the ERC-20 allowance."),
    ],
    [
      t("“위임을 주면 체인에 기록된다”", "“Granting it writes it to the chain”"),
      t("허용량은 기록되지만 위임은 서명일 뿐이라, 쓰기 전까지는 체인을 아무리 뒤져도 보이지 않습니다. 그래서 기한이 중요합니다. 아무도 아무것도 하지 않아도 끝나는 것은 기한뿐입니다.", "The allowance is recorded, but the delegation is only a signature, so scanning the chain won't show it until it is used. That is why the deadline matters. It is the only stop that needs nobody to do anything."),
    ],
    [
      t("“살펴볼 돈은 하나다”", "“There is one balance to watch”"),
      t("셋입니다. 허용한 금액, 내 계정의 jUSD, 그리고 에이전트가 가스로 쓸 ETH입니다. 앞의 둘이 모자라면 토큰이 거절합니다. ETH가 떨어지면 에이전트는 사지 못하고, 저널에 그 이유를 적으며 기다립니다. 따로 알려 주지는 않습니다.", "There are three: the amount you allowed, the jUSD in your account, and the agent's ETH for gas. If either of the first two runs short, the token refuses. If the ETH runs out, the agent can't buy. It writes that in the journal and keeps waiting, but nothing alerts you."),
    ],
  ];

  const limits = [
    t("에이전트가 무엇을 살지 스스로 고르지는 않습니다. 물건과 가격 한도, 횟수는 사람이 정하고 에이전트는 언제 살지만 판단합니다.", "The agent doesn't choose what to buy. A person sets the item, the price limit and the number of purchases. The agent only decides when."),
    t("실제 서비스 수준으로 키를 보관하지 않습니다. 에이전트의 키는 서버에 있습니다.", "The key isn't stored the way a real service would store it. It sits on the server."),
    t("타이머는 서버와 함께 멈춥니다. 서버를 다시 켜면 사람이 다시 시작해야 합니다.", "The timer stops when the server stops. After a restart, a person has to start it again."),
    t("진짜 돈이 아닙니다. jUSD는 누구나 만들 수 있는 시험용 토큰이고, 체인도 시험용입니다.", "No real money is involved. jUSD is a test token anyone can mint, on a test chain."),
  ];

  return (
    <>
      <Nav />
      {/* 오른쪽에 테스트 시나리오 패널 (jay, 2026-12-15). Jayverse Ecosystem 과 같은 두 칸 판(.jv-wrap)이고, 1180px 이하에서는 패널이
          본문 아래로 내려간다. */}
      <main className="stack-main" style={{ maxWidth: 1680 }}>
        <BackLink lang={lang} href="/live" ko="라이브" en="Live" />
        <h1>{t("자율 쇼핑 에이전트", "Autonomous shopping agent")}</h1>
        <p className="sub">
          {t(
            "NFT 시장의 가격을 지켜보다가 내가 정한 값까지 내려오면 대신 사 줍니다. 그 NFT 시장에서만, 정한 금액까지, 정한 시각까지만 살 수 있습니다.",
            "It watches the price at the Jayverse NFT Market and buys for you when it drops to your limit. It can buy only there, only up to the amount you set, and only until the time you set.",
          )}
        </p>

        <div className="jv-wrap jv-wide">
          <div style={{ minWidth: 0 }}>
            <div className="panel" style={{ marginTop: 0, borderColor: "#16a34a", borderWidth: 2, borderStyle: "solid" }}>
              <strong style={{ color: "#166534" }}>{t("만들어졌고, 로컬 체인에서 돌아갑니다", "Built, and running on a local chain")}</strong>
              <p className="sub" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                {t(
                  "예를 들어 “황금 당근이 3 jUSD 이하가 되면 하나 사기, 두 번까지”라는 규칙을 겁니다. 탭을 닫아도 서버의 타이머가 가격을 확인하고, 할인이 시작되면 에이전트가 한 번 삽니다. 할인이 이어져도 더 사지 않고, 값이 올랐다가 다시 내려와야 또 삽니다.",
                  "You set a rule, for example “buy one Golden Carrot at 3 jUSD or less, up to two times”. A timer on the server keeps checking the price after you close the tab. When a sale starts, the agent buys once. It doesn't buy again during the same sale, only after the price has gone back up and come down again.",
                )}
              </p>
              {isCloud ? (
                <p className="sub" style={{ margin: "8px 0 0", fontSize: 13.5 }}>
                  {t(
                    "NFT 시장과 에이전트는 jay의 컴퓨터에서 도는 로컬 체인에만 있습니다. 이 사이트에는 설명만 있습니다.",
                    "The NFT Market and the agent exist only on a local chain on jay's computer. This site has the explanation only.",
                  )}
                </p>
              ) : (
                // 링크가 아니라 버튼인 이유 (jay, 2026-08-27): 본문에 묻힌 인라인 링크로는 조작판을 찾지 못했다.
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                  <a href="/live/agent/console" style={{ ...CTA, background: "var(--primary)", color: "var(--primary-foreground)" }}>
                    {t("조작판 열기 →", "Open the console →")}
                  </a>
                  <a href="/store" style={{ ...CTA, border: "1px solid var(--border)", color: "var(--text)" }}>
                    {t("NFT 시장 보기 →", "See the NFT Market →")}
                  </a>
                </div>
              )}
            </div>

            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("구매 한 번이 지나가는 길", "How a purchase works")}</strong>
              {steps.map((g, i) => {
                const start = steps.slice(0, i).reduce((n, x) => n + x.items.length, 1);
                return (
                  <div key={g.head} style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{g.head}</div>
                    <ol className="sub" start={start} style={{ margin: "4px 0 0", paddingLeft: 22, fontSize: 13.5, lineHeight: 1.65 }}>
                      {g.items.map((s) => (
                        <li key={s.text}>
                          {s.text}
                          {s.std && <> <code style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>{s.std}</code></>}
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </div>

            {/* 이 데모의 주장을 방문자가 코드 없이 확인할 수 있는 지점 — 누가 거절하고 실제로 뭐라고 했는지. */}
            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("누가 거절하나", "Who says no")}</strong>
              <p className="sub" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                {t(
                  "한도마다 지키는 쪽이 따로 있고, 모두 에이전트의 코드가 아니라 체인 위의 컨트랙트입니다. 오른쪽은 한도를 넘겼을 때 실제로 받은 답입니다.",
                  "Each limit has its own guard, and every guard is a contract on the chain, not the agent's code. The last column is the answer we really got when a limit was broken.",
                )}
              </p>
              <table data-guards style={{ marginTop: 10, width: "100%", tableLayout: "fixed", fontSize: 13 }}>
                <thead>
                  <tr>
                    <th style={{ width: "32%", textAlign: "left" }}>{t("한도", "Limit")}</th>
                    <th style={{ width: "30%", textAlign: "left" }}>{t("지키는 쪽", "Guard")}</th>
                    <th style={{ textAlign: "left" }}>{t("체인의 답", "The chain's answer")}</th>
                  </tr>
                </thead>
                <tbody>
                  {guards.map(([limit, guard, says]) => (
                    <tr key={says} style={{ verticalAlign: "top" }}>
                      <td style={{ textAlign: "left", overflowWrap: "anywhere" }}>{limit}</td>
                      <td style={{ textAlign: "left", overflowWrap: "anywhere" }}>{guard}</td>
                      <td style={{ textAlign: "left", overflowWrap: "anywhere" }}><code style={{ fontSize: 12 }}>{says}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="sub" style={{ margin: "10px 0 0", fontSize: 13 }}>
                {t("rabbit 저장소의 ", "In the rabbit repository, ")}
                <code>scripts/store-shop-e2e.mts</code>
                {t("가 로컬 포크에서 이 거절을 모두 다시 만들어 봅니다.", " reproduces all of these refusals on a local fork.")}
              </p>
            </div>

            {/* 체인이 막지 않는 것을 숨기지 않는다. */}
            <div className="panel" style={{ marginTop: 16, borderColor: "#f59e0b", borderWidth: 2, borderStyle: "solid" }}>
              <strong style={{ color: "#b45309" }}>{t("체인이 지켜 주지 않는 것", "What the chain does not guard")}</strong>
              <p className="sub" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                {t(
                  "가격 한도, 할인마다 한 번, 모두 몇 번까지라는 규칙은 에이전트의 서버가 지킵니다. 체인이 아는 것은 가게와 금액과 기한뿐입니다. 그래서 에이전트의 키를 훔친 사람은 예산이나 기한이 끝날 때까지 그때그때의 가격으로 황금 당근을 살 수 있습니다. 하지만 산 당근은 모두 내 계정으로 들어오고, 훔친 사람이 jUSD나 당근을 가져갈 방법은 없습니다.",
                  "The agent's server keeps the price limit, the one purchase per sale and the number of purchases. The chain knows only the shop, the amount and the deadline. So someone who stole the agent's key could buy Golden Carrots at whatever they cost at that moment, until the budget or the time runs out. Every carrot would still land in your account, and the thief would have no way to take the jUSD or the carrots.",
                )}
              </p>
            </div>

            <AgentJournalMock />

            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("흔히 잘못 읽는 여섯 가지", "Six things people often misread")}</strong>
              <ol className="sub" style={{ margin: "8px 0 0", paddingLeft: 20, fontSize: 13.5, lineHeight: 1.65 }}>
                {misread.map(([wrong, right]) => (
                  <li key={wrong} style={{ marginTop: 6 }}>
                    <strong style={{ color: "var(--text)" }}>{wrong}</strong>
                    <br />
                    {right}
                  </li>
                ))}
              </ol>
            </div>

            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("예전에는 Verex에서 거래했습니다", "It used to trade on Verex")}</strong>
              <p className="sub" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                {t(
                  "2026년 12월 15일까지 이 에이전트는 뉴스를 읽고 예측시장 Verex에서 거래했습니다. 그때는 위임받은 jUSD를 먼저 자기 지갑으로 옮긴 뒤에 썼기 때문에, 키가 새면 남은 한도를 통째로 잃을 수 있었습니다. 지금은 돈이 에이전트를 거치지 않습니다. Verex에서 대신 매수하는 일은 방식이 달라서 ",
                  "Until 15 December 2026 this agent read news and traded on Verex, a prediction market. It moved the delegated jUSD into its own wallet first and spent it from there, so a leaked key could have cost you the rest of the budget. Now no money passes through the agent. Buying on Verex works differently, and it has its own page, the ",
                )}
                <a href="/live/trader">{t("트레이딩 에이전트", "Trading Agent")}</a>
                {t(" 페이지로 따로 나갔습니다.", ".")}
              </p>
            </div>

            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("이 데모가 증명하지 않는 것", "What this demo does not prove")}</strong>
              <ul className="sub" style={{ margin: "8px 0 0", paddingLeft: 20, fontSize: 13.5, lineHeight: 1.65 }}>
                {limits.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          </div>
          <ScenarioAside lang={lang} />
        </div>
      </main>
    </>
  );
}
