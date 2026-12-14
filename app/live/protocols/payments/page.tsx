import Nav from "../../../Nav";
import BackLink from "../../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import PaymentStack from "./PaymentStack";

// Protocol Stacks › Payment Stack (2026-12-14). 레일의 Protocol Stacks 섹션 첫 장 — 섹션의 뜻은 app/live/layout.tsx,
// 그림과 출처는 PaymentStack.tsx.
export const metadata = {
  title: "Payment Stack — Protocol Stacks",
  description: "How agent payment protocols stack up: UCP and ACP for checkout, AP2 for the user's approval, x402 and MPP for the payment, and where the money finally moves.",
};

export default function PaymentStackPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main>
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>Payment Stack</h1>
        <p className="sub">
          {t(
            "에이전트 결제 프로토콜이 어떤 층으로 쌓이는지 한 장에 그렸어요. Protocol Stacks는 Jayverse 바깥의 프로토콜과 그 뒤의 회사들이 어떻게 이어지는지 층으로 보여 주는 곳이고, 이 그림이 첫 장이에요.",
            "How agent payment protocols stack up, in one picture. Protocol Stacks shows, layer by layer, how the protocols outside Jayverse and the companies behind them connect; this is the first one.",
          )}
        </p>
        <div className="pstack">
          <PaymentStack lang={lang} />
        </div>
      </main>
    </>
  );
}
