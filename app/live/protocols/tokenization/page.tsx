import Nav from "../../../Nav";
import BackLink from "../../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import TokenizationStack from "./TokenizationStack";

// Protocol Stacks › Tokenization Stack (2026-12-14). 레일의 Protocol Stacks 섹션 둘째 장 — 섹션의 뜻은 app/live/layout.tsx,
// 그림과 출처는 TokenizationStack.tsx.
export const metadata = {
  title: "Tokenization Stack — Protocol Stacks",
  description: "How a Korean asset manager's ETF becomes a token (Hanwha and Mirae Asset with Ondo Finance and Securitize), and what a stock token needs after that: night liquidity, on-chain credit, and the US and Korean rules.",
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
            "주식과 ETF가 토큰이 되기까지(1부), 그리고 토큰이 된 다음 밤에도 거래되고 담보가 되려면 무엇이 더 필요한지(2부)를 층으로 그렸어요. 1부의 출발점은 한화자산운용과 온도 파이낸스의 업무협약(2026-12-14)이에요.",
            "How stocks and ETFs become tokens (part 1), and what else a token needs to trade at night and back a loan (part 2), layer by layer. Part 1 starts from the Hanwha Asset Management × Ondo Finance MOU (2026-12-14).",
          )}
        </p>
        <div className="pstack">
          <TokenizationStack lang={lang} />
        </div>
      </main>
    </>
  );
}
