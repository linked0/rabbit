import Nav from "../Nav";
import Exchange from "./Exchange";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import styles from "./jyse.module.css";

// JYSE (/jyse) — 상단 메뉴에 있는 지어낸 증권거래소 (2026-12-19). 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md G부.
// 진짜 거래소로 보이지 않게: 이름과 모양은 우리 것, 맨 위에 "지어낸 거래소", 검색 엔진에는 싣지 않는다.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "JYSE (make-believe exchange)",
  description: "A make-believe stock exchange for testing. Every company and price is made up.",
  robots: { index: false, follow: false },
};

export default function JysePage() {
  const lang = getLang();
  return (
    <>
      <Nav />
      <main>
        <p className={styles.notice} role="note">
          <strong>{pick(lang, "지어낸 거래소입니다.", "This exchange is make-believe.")}</strong>{" "}
          {pick(lang, "회사도 가격도 모두 만든 것이고, 여기서 거래할 수 없습니다. 실제 증권거래소와는 관계가 없습니다.", "Every company and price is made up, and nothing can be traded here. It has no link to any real stock exchange.")}
        </p>
        <h1>JYSE</h1>
        <p className="sub">
          {pick(lang, "Jay Stock Exchange. Jayverse의 데모들이 주식의 공식 가격을 물어보는 시험용 거래소입니다.", "The Jay Stock Exchange: a test exchange that Jayverse demos ask for a stock’s official price.")}
        </p>
        <Exchange start={Date.now()} />
      </main>
    </>
  );
}
