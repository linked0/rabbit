import Nav from "../../Nav";
import BackLink from "../../BackLink";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";

// {Shan, Shui}* — LingDong- 의 절차 생성 산수화를 그대로 띄운다 (jay, 2026-12-07: "import and show it as Rabbit Poc").
// /poc/shan-shui 에서 /live/shan-shui 로 옮겼다 — 같은 날 jay 가 Jayverse 레일의 POCS 목록에 넣어 달라고 했고, 레일은 /live 아래에서만 따라온다.
// 원본은 github.com/LingDong-/shan-shui-inf master 9f754d2 의 index.html 한 파일(MIT)이고, public/shan-shui/ 에
// 손대지 않고 복사했다. 저작권 고지는 public/shan-shui/LICENSE.txt. 네트워크·저장소·eval 이 없는 것을 확인했지만,
// 남의 코드라 sandbox 로 이 사이트의 쿠키와 DOM 에서 떼어 놓는다 (allow-same-origin 을 주지 않는다).
// 어떻게 그리나 (jay, 2026-12-07: "analyze how does it generate the pictures just with the html script" → "add that to the page").
// public/shan-shui/index.html 을 직접 읽고 정리했다 — 줄 번호는 그 파일 기준(master 9f754d2).
const STEPS: { fn: string; ko: [string, string]; en: [string, string] }[] = [
  {
    fn: "Prng · Math.random (1–60)",
    ko: ["시드 난수", "s ← s² mod (p·q) 꼴의 난수기(Blum Blum Shub)를 만들고 Math.random 을 이것으로 바꿔 끼웁니다. 그래서 주소의 ?seed= 가 같으면 그림도 똑같이 나옵니다."],
    en: ["Seeded randomness", "A Blum Blum Shub generator (s ← s² mod p·q) replaces Math.random, so the same ?seed= in the URL always draws the same picture."],
  },
  {
    fn: "Noise (90)",
    ko: ["펄린 노이즈", "p5.js 에서 가져온 펄린 노이즈가 모든 모양의 바탕입니다. 그냥 난수는 들쭉날쭉하지만, 노이즈는 이웃한 값끼리 부드럽게 이어져서 산등성이나 붓 떨림처럼 자연스러운 굴곡이 나옵니다."],
    en: ["Perlin noise", "Perlin noise (from p5.js) shapes everything. Unlike plain random numbers, neighbouring values flow smoothly, which gives natural ridges and brush wobble."],
  },
  {
    fn: "stroke (516)",
    ko: ["붓 획", "선 하나를 따라 점마다 양옆으로 폭 w 만큼 벌려 다각형을 만듭니다. w = 굵기 × sin(πt) × 노이즈라서 가운데는 굵고 양끝은 가늘며 조금씩 떨립니다. 붓으로 그은 선이 이렇게 수식 하나로 나옵니다."],
    en: ["Brush stroke", "Each line becomes a polygon by pushing every point out to both sides by w = width × sin(πt) × noise: thick in the middle, tapered at the ends, slightly shaky, like a brush."],
  },
  {
    fn: "Mount.mountain (1804)",
    ko: ["산 한 채", "cos 곡선에 노이즈를 곱한 능선을 10겹(겹마다 50점) 쌓고 위로 갈수록 좁힙니다. 맨 바깥 능선을 흰색으로 칠해 뒤를 가리고, 회색 획으로 윤곽과 주름(준법)을 그은 뒤, 노이즈 규칙에 맞는 능선 자리에 나무를 심습니다."],
    en: ["One mountain", "Ten layers of noise-scaled cosine ridges (50 points each), narrowing upward. The outer ridge is filled white to hide what is behind, grey strokes draw the outline and wrinkles, and trees grow where noise rules allow."],
  },
  {
    fn: "mountplanner (3706)",
    ko: ["어디에 무엇을", "x 축을 5px 마다 훑으며 노이즈 값이 0.3 을 넘는 국소 최댓값 자리에 산을 둡니다. 1000px 마다 먼 산, 산이 하나도 없는 빈 구간에는 낮은 산, 그리고 20% 확률로 배를 띄웁니다. 너무 가까운 것끼리는 하나만 남깁니다."],
    en: ["What goes where", "It scans the x axis every 5px and places a mountain at each local noise maximum above 0.3; a distant range every 1000px, low hills in empty stretches, and a boat at a 20% chance. Items too close together are dropped."],
  },
  {
    fn: "chunkloader · add (3845)",
    ko: ["앞뒤 순서", "만든 조각을 y 값 순서로 끼워 넣습니다. 화면 위쪽(먼 것)이 먼저, 아래쪽(가까운 것)이 나중에 그려져 앞의 산이 흰 바탕으로 뒤의 산을 덮습니다. 이것만으로 원근이 생깁니다(화가 알고리즘)."],
    en: ["Back to front", "Pieces are inserted in y order: higher (farther) ones are drawn first and lower (nearer) ones on top, so a near mountain's white fill covers the one behind. That alone creates depth (the painter's algorithm)."],
  },
  {
    fn: "chunkloader · chunkrender · update (3845–4020)",
    ko: ["끝없는 스크롤", "보이는 범위가 끝에 가까워지면 다음 512px 조각을 계획하고 그립니다. 화면 근처 조각만 모아 SVG 문자열 하나로 이어 붙이고 innerHTML 로 통째로 바꿉니다. 미리 그려 둔 그림이 없으니 끝도 없습니다."],
    en: ["Endless scroll", "When the view nears an edge, the next 512px chunk is planned and drawn. Only chunks near the view are joined into one SVG string and swapped in with innerHTML; nothing is pre-drawn, so it never ends."],
  },
  {
    fn: "bgcanv (4340)",
    ko: ["종이", "512×512 캔버스에 노이즈로 살짝 얼룩진 베이지색 점을 찍고 네 방향으로 뒤집어 이음매 없이 타일링되게 한 뒤, PNG 로 바꿔 배경에 깝니다. SVG 는 mix-blend-mode: multiply 라 먹이 종이에 스며든 것처럼 보입니다."],
    en: ["Paper", "A 512×512 canvas of noise-tinted beige pixels, mirrored four ways so it tiles seamlessly, becomes a PNG background. The SVG uses mix-blend-mode: multiply, so the ink looks soaked into the paper."],
  },
];

// 구성 요소와 출처 (jay, 2026-12-07: "add them to the page and the source for that"). 줄 번호는 원본 index.html(SHA 아래) 기준.
const SRC = "https://github.com/LingDong-/shan-shui-inf/blob/9f754d2b2e73495db7883d4d4055a7b0903b0454/index.html";
const L = (n: number) => `${SRC}#L${n}`;
const PARTS: { ko: string; en: string; items: [string, number][]; noteKo: string; noteEn: string }[] = [
  { ko: "나무", en: "Trees", items: [["tree01", 744], ["tree02", 803], ["tree03", 842], ["tree04", 1191], ["tree05", 1279], ["tree06", 1374], ["tree07", 1490], ["tree08", 1582]],
    noteKo: "나무 8종, 종마다 줄기와 잎을 만드는 수식이 따로 있습니다.", noteEn: "Eight tree types, each with its own formula for trunk and leaves." },
  { ko: "땅", en: "Land", items: [["mountain", 1804], ["flatMount", 2083], ["distMount", 2369], ["rock", 2433]],
    noteKo: "큰 산, 낮은 산, 옅은 먹으로 그린 먼 산, 바위. 산의 질감 획은 옛 화가의 준법(皴法)을 흉내 냅니다.", noteEn: "Mountains, low hills, pale distant ranges, rocks. The texture strokes imitate cun, the classical wrinkle brushwork." },
  { ko: "건물 · 배", en: "Buildings · boat", items: [["arch01", 3002], ["arch02", 3061], ["arch03", 3120], ["arch04", 3164], ["boat01", 3209]],
    noteKo: "집과 정자 4종, 그리고 배.", noteEn: "Four kinds of houses and pavilions, and a boat." },
  { ko: "사람", en: "People", items: [["man", 3522], ["hat01", 3406], ["hat02", 3450], ["stick01", 3487]],
    noteKo: "인물과 소품. 모자와 지팡이까지 따로 만든 부품이고, 작은 인물이 풍경의 크기를 알려 줍니다.", noteEn: "Figures and props; even hats and walking sticks are separate parts, and the tiny figures give the scene its scale." },
  { ko: "현대식 농담", en: "A modern joke", items: [["transmissionTower01", 3250]],
    noteKo: "옛 풍경 속에 숨겨 둔 송전탑.", noteEn: "A power-line tower hidden in the old-style scenery." },
];
const EVIDENCE: { ko: string; en: string; href: string; srcKo: string; srcEn: string }[] = [
  { ko: "2018년 작품입니다. 저작권 표시가 \"Copyright (c) 2018 Lingdong Huang\" 입니다.", en: "It dates from 2018: the notice reads \"Copyright (c) 2018 Lingdong Huang\".",
    href: "https://github.com/LingDong-/shan-shui-inf/blob/master/LICENSE", srcKo: "LICENSE", srcEn: "LICENSE" },
  { ko: "커밋 15개가 모두 2018-01-30 ~ 2018-12-11 사이에 있습니다.", en: "All 15 commits fall between 2018-01-30 and 2018-12-11.",
    href: "https://github.com/LingDong-/shan-shui-inf/commits/master", srcKo: "커밋 기록", srcEn: "commit history" },
  { ko: "README 가 \"노이즈와 수학 함수로 산과 나무를 처음부터 모델링한다(uses noises and mathematical functions to model the mountains and trees from scratch)\"고 적습니다.", en: "The README says it \"uses noises and mathematical functions to model the mountains and trees from scratch\".",
    href: "https://github.com/LingDong-/shan-shui-inf#readme", srcKo: "README", srcEn: "README" },
  { ko: "그때는 코드를 짜 주는 LLM 도구가 아직 없었습니다. GitHub Copilot 은 2021-06-29 에 공개됐습니다.", en: "Code-writing LLM tools did not exist yet: GitHub Copilot was announced on 2021-06-29.",
    href: "https://github.blog/2021-06-29-introducing-github-copilot-ai-pair-programmer/", srcKo: "GitHub 블로그", srcEn: "GitHub blog" },
  { ko: "ChatGPT 는 2022-11-30 에 나왔습니다.", en: "ChatGPT came out on 2022-11-30.",
    href: "https://openai.com/index/chatgpt/", srcKo: "OpenAI", srcEn: "OpenAI" },
  { ko: "코드에 시행착오의 흔적이 남아 있습니다. 손으로 번호를 붙인 변형(tree01 … tree08), 주석으로 남긴 실험(redcirc), 디버그 메시지 \"EH?WTF!\", 깨진 숫자(NaN)를 -1000 으로 바꾸는 땜질.", en: "The code keeps traces of trial and error: hand-numbered variants (tree01 … tree08), commented-out experiments (redcirc), a debug message \"EH?WTF!\", and a patch that swaps broken numbers (NaN) for -1000.",
    href: L(3787), srcKo: "index.html 3787 · 3848–3850 · 3871 줄", srcEn: "index.html lines 3787 · 3848–3850 · 3871" },
];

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
        <section style={{ marginTop: 32, maxWidth: 880 }}>
          <h2>{t("어떻게 그리나 — HTML 파일 하나로", "How it draws — with one HTML file")}</h2>
          <p className="sub">
            {t(
              "이미지 파일도 라이브러리도 없습니다. 아래 여덟 단계가 전부 index.html 안의 JavaScript 이고, 결과는 SVG 다각형 수만 개입니다.",
              "No image files, no libraries. The eight steps below are all JavaScript inside index.html, and the output is tens of thousands of SVG polygons.",
            )}
          </p>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.6 }}>
            {t(
              "시드 → 노이즈 → 배치(mountplanner) → 산·나무·집·배(Mount, Tree, Arch, Man) → 붓 획 다각형(stroke) → y 순서로 쌓기 → SVG 문자열 → 종이 위에 multiply",
              "seed → noise → placement (mountplanner) → mountains, trees, houses, boats (Mount, Tree, Arch, Man) → brush polygons (stroke) → stack by y → SVG string → multiply onto paper",
            )}
          </pre>
          <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
            {STEPS.map((s) => {
              const [head, body] = lang === "en" ? s.en : s.ko;
              return (
                <li key={s.fn} style={{ marginBottom: 12 }}>
                  <strong>{head}</strong> <code style={{ fontSize: 12, opacity: 0.7 }}>{s.fn}</code>
                  <br />
                  {body}
                </li>
              );
            })}
          </ol>
          <p className="sub">
            {t(
              "핵심은 '모든 모양 = 노이즈로 흔든 수식'과 '먼 것부터 흰 바탕으로 덮어 그리기' 두 가지입니다. 이 둘만으로 손으로 그린 듯한 원근 산수화가 나옵니다.",
              "Two ideas do the work: every shape is a formula shaken by noise, and drawing far-to-near with white fills. Those two alone give a hand-drawn landscape with depth.",
            )}
          </p>
        </section>
        <section style={{ marginTop: 32, maxWidth: 880 }}>
          <h2>{t("구성 요소 — 화풍의 어휘", "The parts — a style's vocabulary")}</h2>
          <p className="sub">
            {t(
              "산수화에 늘 나오는 것들을 하나씩 수식으로 옮겼습니다. 이름을 누르면 원본 코드의 그 줄로 갑니다.",
              "Each recurring element of a landscape scroll became its own formula. Click a name to jump to that line in the original code.",
            )}
          </p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <tbody>
              {PARTS.map((g) => (
                <tr key={g.en} style={{ borderTop: "1px solid rgba(127,127,127,0.25)" }}>
                  <td style={{ padding: "10px 12px 10px 0", verticalAlign: "top", whiteSpace: "nowrap", textAlign: "left" }}>
                    <strong>{t(g.ko, g.en)}</strong>
                  </td>
                  <td style={{ padding: "10px 0", lineHeight: 1.7, textAlign: "left" }}>
                    {g.items.map(([name, line], i) => (
                      <span key={name}>
                        {i > 0 && " · "}
                        <a href={L(line)} target="_blank" rel="noreferrer"><code>{name}</code></a>
                      </span>
                    ))}
                    <br />
                    {t(g.noteKo, g.noteEn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section style={{ marginTop: 32, maxWidth: 880 }}>
          <h2>{t("누가, 어떻게 짰나 — 손으로, LLM 없이", "Who wrote it — by hand, without an LLM")}</h2>
          <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
            {EVIDENCE.map((e) => (
              <li key={e.href} style={{ marginBottom: 8 }}>
                {t(e.ko, e.en)}{" "}
                <a href={e.href} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>
                  [{t(e.srcKo, e.srcEn)}]
                </a>
              </li>
            ))}
          </ol>
          <p className="sub">
            {t(
              "그래서 산, 나무, 배 하나하나가 실제 산수화를 보며 설계하고 눈으로 맞춘 수식입니다. 수식 하나는 코드 백 줄 남짓이지만, 그걸 쓰려면 먼저 패턴이 보여야 합니다.",
              "So every mountain, tree and boat is a formula designed by studying real scrolls and tuned by eye. Each is only about a hundred lines, but you have to see the pattern before you can write it.",
            )}
          </p>
        </section>

        <section style={{ marginTop: 32, maxWidth: 880 }}>
          {/* LLM 은 어디에 쓰였나 (jay, 2026-12-07: "add also how does the LLM is used for this project").
              원작은 2018년 작이고 네트워크 호출·모델·API 가 전혀 없다(public/shan-shui/index.html 검사). 그래서 "안 쓴다"를 먼저 말하고,
              이 PoC 를 만들 때 Claude 가 한 일, 그리고 붙인다면의 아이디어(미구현)를 나눠 적는다. */}
          <h2>{t("LLM 은 어디에 쓰였나", "Where an LLM fits in")}</h2>
          <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
            <li style={{ marginBottom: 12 }}>
              <strong>{t("그림 생성에는 LLM 이 없습니다", "No LLM draws the picture")}</strong>
              <br />
              {t(
                "원작은 2018년에 나온 순수 절차 생성 코드입니다. 모델도, API 호출도, 네트워크 요청도 없습니다. 같은 시드면 언제나 같은 그림이 나오고, 브라우저 안에서 1초도 안 걸립니다.",
                "The original is pure procedural code from 2018: no model, no API call, no network request. The same seed always gives the same picture, in well under a second, inside the browser.",
              )}
            </li>
            <li style={{ marginBottom: 12 }}>
              <strong>{t("이 PoC 를 만드는 데는 LLM(Claude)이 쓰였습니다", "An LLM (Claude) built this PoC")}</strong>
              <br />
              {t(
                "원본 4,361줄을 읽고 안전 검사(네트워크 · 쿠키 · eval 없음)를 했고, sandbox iframe 으로 붙였으며, 위의 '어떻게 그리나' 여덟 단계를 코드에서 직접 찾아 정리했습니다. 그림 자체에는 손대지 않았습니다.",
                "It read the 4,361-line original, ran the safety check (no network, cookies or eval), embedded it in a sandboxed iframe, and traced the eight steps above from the code. It did not touch the drawing itself.",
              )}
            </li>
            <li style={{ marginBottom: 12 }}>
              <strong>{t("붙인다면 — 아이디어, 아직 만들지 않음", "If we added one — an idea, not built")}</strong>
              <br />
              {t(
                "\"안개 낀 호수 위 높은 봉우리 셋, 배 한 척\" 같은 문장을 LLM 이 생성기의 손잡이(시드, 산 높이 hei · 폭 wid, 나무 유무 veg, 배 확률)로 바꿔 넘기는 방식입니다. LLM 은 그림을 그리지 않고 파라미터만 고르니, 결과는 여전히 결정론적이고 싸고 빠릅니다. 이미지 생성 모델과 달리 '같은 입력, 같은 그림'이 지켜집니다.",
                "An LLM would turn a sentence like \"three tall peaks over a misty lake, one boat\" into the generator's knobs: seed, mountain height (hei) and width (wid), vegetation (veg), boat chance. The LLM picks parameters instead of pixels, so the result stays deterministic, cheap and fast; unlike an image model, the same input still gives the same picture.",
              )}
            </li>
          </ol>
        </section>
        <p className="sub" style={{ marginTop: 12 }}>
          <a href="https://github.com/LingDong-/shan-shui-inf" target="_blank" rel="noreferrer">github.com/LingDong-/shan-shui-inf</a>
          {" · "}
          <a href="/shan-shui/LICENSE.txt" target="_blank" rel="noreferrer">MIT License</a>
        </p>
      </main>
    </>
  );
}
