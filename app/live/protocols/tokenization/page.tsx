import Nav from "../../../Nav";
import BackLink from "../../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import TokenizationStack from "./TokenizationStack";

// Protocol Stacks › Tokenization Stack (2026-12-14). 레일의 Protocol Stacks 섹션 둘째 장 — 섹션의 뜻은 app/live/layout.tsx,
// 그림과 출처는 TokenizationStack.tsx.
export const metadata = {
  title: "Tokenization Stack — Protocol Stacks",
  description: "How a Korean asset manager's ETF becomes a token: Hanwha Asset Management and Mirae Asset with Ondo Finance and Securitize, who may buy, and what waits on Korean law.",
};

export default function TokenizationStackPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main>
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Tokenization Stack</h1>
        <p className="sub">
          {t(
            "한국 운용사의 ETF가 토큰이 되기까지를 층으로 그렸어요. 출발점은 한화자산운용과 온도 파이낸스의 업무협약(2026-12-14)이에요.",
            "How a Korean asset manager's ETF becomes a token, layer by layer. It starts from the Hanwha Asset Management × Ondo Finance MOU (2026-12-14).",
          )}
        </p>
        <div className="pstack">
          <TokenizationStack lang={lang} />
        </div>
      </main>
    </>
  );
}
