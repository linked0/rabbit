import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";

// {Shan, Shui}* — LingDong- 의 절차 생성 산수화를 그대로 띄운다 (jay, 2026-12-07: "import and show it as Rabbit Poc").
// /poc/shan-shui 에서 /live/shan-shui 로 옮겼다 — 같은 날 jay 가 Jayverse 레일의 POCS 목록에 넣어 달라고 했고, 레일은 /live 아래에서만 따라온다.
// 원본은 github.com/LingDong-/shan-shui-inf master 9f754d2 의 index.html 한 파일(MIT)이고, public/shan-shui/ 에
// 손대지 않고 복사했다. 저작권 고지는 public/shan-shui/LICENSE.txt. 네트워크·저장소·eval 이 없는 것을 확인했지만,
// 남의 코드라 sandbox 로 이 사이트의 쿠키와 DOM 에서 떼어 놓는다 (allow-same-origin 을 주지 않는다).
export default function ShanShuiPage() {
  const lang = getLang();
  const t = (ko: string, en: string) => pick(lang, ko, en);
  return (
    <>
      <Nav />
      <main className="stack-main">
        <BackLink lang={lang} href="/live" ko="Jayverse" en="Jayverse" />
        <h1>{t("{Shan, Shui}* — 끝없이 이어지는 산수화", "{Shan, Shui}* — an endless Chinese landscape")}</h1>
        <p className="sub">
          {t(
            "그림 파일이 하나도 없습니다. 노이즈와 수학 함수가 산, 나무, 집, 배, 사람을 그 자리에서 SVG 로 그리고, 옆으로 넘기면 새 구간을 계속 만듭니다. 원작: LingDong- (MIT).",
            "There is no image file. Noise and math functions draw the mountains, trees, houses, boats and people as SVG on the spot, and scrolling sideways keeps building new stretches. Original: LingDong- (MIT).",
          )}
        </p>
        <div className="mv-stage" style={{ marginTop: 16, background: "#f4ecd8" }}>
          <iframe
            src="/shan-shui/index.html"
            title="{Shan, Shui}*"
            className="gv-frame"
            sandbox="allow-scripts allow-downloads allow-popups"
          />
        </div>
        <p className="sub" style={{ marginTop: 12 }}>
          <a href="https://github.com/LingDong-/shan-shui-inf" target="_blank" rel="noreferrer">github.com/LingDong-/shan-shui-inf</a>
          {" · "}
          <a href="/shan-shui/LICENSE.txt" target="_blank" rel="noreferrer">MIT License</a>
        </p>
      </main>
    </>
  );
}
