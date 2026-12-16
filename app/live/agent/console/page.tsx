import Nav from "../../../Nav";
import BackLink from "../../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import Console from "./Console";
import { appMode } from "@/lib/mode";

// J2 — 쇼핑 에이전트 조작판 (2026-12-15, 스토어 ST5. 그 전에는 Verex 거래 에이전트의 조작판이었다).
//
// `/live/agent` 를 덮어쓰지 않고 옆에 둔 이유는 둘이 서로 다른 일을 하기 때문이다. 저쪽은 어디서나 열리는 **설명**이고,
// 이쪽은 로컬 체인이 있는 기계 앞에서만 열리는 **조작판**이다. 그래서 PoC 카드는 여전히 저쪽을 가리킨다.
export default function AgentConsolePage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  // 스토어는 로컬 체인에만 있으므로 배포본에서는 안내 한 장으로 대신한다. 예전에는 VEREX_API_URL 이 있으면 배포본에서도
  // 열렸지만(2026-09-04), 이 조작판은 이제 Verex 에서 거래하지 않는다.
  const isCloud = appMode() === "cloud";

  return (
    <>
      <Nav />
      <main>
        <BackLink lang={lang} href="/live/agent" ko="자율 쇼핑 에이전트" en="Autonomous shopping agent" />
        <h1>{t("쇼핑 에이전트 조작판", "Shopping agent console")}</h1>
        <p className="sub">
          {t(
            "에이전트에게 스토어에서 살 권한을 주고, 얼마 이하면 살지 정한 다음, 스케줄러를 켜고 저널을 읽습니다. 쓸 수 있는 금액과 기한은 체인이 지킵니다.",
            "Let the agent buy at the Store, tell it what price is low enough, start the scheduler and read the journal. The chain enforces the budget and the deadline.",
          )}
        </p>

        {isCloud ? (
          <div className="panel" style={{ marginTop: 16, borderColor: "#0ea5e9", borderWidth: 2, borderStyle: "solid" }}>
            <strong style={{ color: "#075985" }}>{t("조작판은 로컬에서만 열립니다", "The console runs locally only")}</strong>
            <p className="sub" style={{ marginTop: 4, fontSize: 13 }}>
              {t(
                "스토어가 jay의 컴퓨터에서 도는 로컬 체인에만 있어서, 배포된 이 사이트에는 조작할 것이 없습니다. 어떻게 움직이는지는 ",
                "The Store exists only on a local chain on jay's computer, so this deployed site has nothing to operate. The ",
              )}
              <a href="/live/agent">{t("설명 페이지", "explainer page")}</a>
              {t("에서 볼 수 있습니다.", " shows how it works.")}
            </p>
          </div>
        ) : (
          <>
            <div className="panel" style={{ marginTop: 16 }}>
              <strong>{t("무엇을 보아야 하나", "What to look for")}</strong>
              <ol className="sub" style={{ marginTop: 8, paddingLeft: 20, fontSize: 13.5 }}>
                <li>
                  {t(
                    "저널의 대부분은 사지 않은 기록입니다. 값이 한도보다 비싸면 에이전트는 이유만 적고 기다립니다.",
                    "Most journal rows bought nothing. While the price is over the limit, the agent writes down why and waits.",
                  )}
                </li>
                <li>
                  {t(
                    "할인이 이어져도 한 번만 삽니다. 가격이 다시 올랐다가 내려와야 또 삽니다.",
                    "It buys once, however long a sale lasts. It buys again only after the price has gone back up and come down again.",
                  )}
                </li>
                <li>
                  {t(
                    "산 물건은 내 계정에 들어오고, 대금은 내 계정에서 스토어로 바로 갑니다. 참여자 표에서 에이전트의 jUSD는 계속 0이어야 합니다.",
                    "The item lands in your account, and the payment goes straight from your account to the Store. In the Participants table the agent's jUSD should stay at 0.",
                  )}
                </li>
                <li>
                  {t(
                    "예산을 다 쓰거나 기한이 지나면 아무도 끄지 않아도 체인이 거절하고, 그 이유가 저널에 그대로 남습니다.",
                    "Once the budget is spent or the deadline passes, the chain refuses without anyone switching anything off, and its reason stays in the journal.",
                  )}
                </li>
              </ol>
            </div>
            <Console />
          </>
        )}

        <div className="panel" style={{ marginTop: 24 }}>
          <strong>{t("이 조작판이 증명하지 않는 것", "What this console does not prove")}</strong>
          <ul className="sub" style={{ marginTop: 8, paddingLeft: 20, fontSize: 13.5 }}>
            <li>
              {t(
                "에이전트가 무엇을 살지 스스로 고르지는 않습니다. 물건과 가격 한도와 횟수는 사람이 정하고, 에이전트는 언제 살지만 판단합니다.",
                "The agent doesn't choose what to buy. A person sets the item, the price limit and the number of purchases. The agent only decides when.",
              )}
            </li>
            <li>
              {t(
                "실제 서비스 수준으로 키를 보관하지 않습니다. 에이전트의 키는 서버에 있습니다. 키가 새도 피해가 작은 것은 쓸 수 있는 곳과 금액과 시간을 체인이 묶어 두었기 때문입니다.",
                "The key isn't stored the way a real service would store it. It sits on the server. A leak would do little harm because the chain limits where, how much and until when the key can spend.",
              )}
            </li>
            <li>
              {t(
                "스케줄러는 이 서버와 함께 멈춥니다. 서버를 다시 켜면 시작 버튼도 다시 눌러야 합니다.",
                "The scheduler stops when this server stops. After a restart you have to press Start again.",
              )}
            </li>
            <li>
              {t(
                "기한은 벽시계가 아니라 블록의 시각으로 따집니다. 로컬 체인에서는 둘이 조금 어긋날 수 있고, 그럴 때는 저널이 그렇다고 적습니다.",
                "The deadline is judged by block time, not the wall clock. On a local chain the two can drift a little, and the journal says so when they do.",
              )}
            </li>
          </ul>
        </div>
      </main>
    </>
  );
}
