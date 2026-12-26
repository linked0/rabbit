"use client";

import { useEffect, useMemo } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { pick, type Lang } from "@/lib/i18n";
import { bi, type Bi } from "@/lib/demo-scenarios";
import { FONT, PLANE, Part, canvasTexture } from "./art";
import { CAFE_NAME } from "./menu";
import { BOARD, PLACES, STREETS, placeOf, type Place } from "./places";

// 입구 앞 광장 동쪽 잔디(입구를 보는 방문자의 오른쪽)의 큰 안내판 (jay, 2026-12-23: "Add a billboard on the grass in front of the gate, off to the right
// from the user's view. It should explain what each store does and how the stores are connected. Make it as big as it needs to be to fit them all").
// 가게 열아홉 곳과 카페를 거리별로 한 줄씩, 오른쪽에는 가게들이 서로 이어지는 길 여섯 갈래를 적는다. 노점 위로 높이 세운 광고판이라 광장 어디서나
// 보인다. 누르면 카메라가 판 정면으로 다가가 판이 화면의 8할쯤을 채운다(TownScene 의 boardEye)
// (jay, 2026-12-23: "the dashboard are closed up, taking up 80% of the screen not showing the popup"). 가까이 본 판은 눌러도 아무 일도 없고,
// 오른쪽 위의 ✕ 나 판 밖을 누르면 닫힌다 (jay, 2026-12-23: "Don't do anything when clicking on bloated guide instead add an close button right
// top of the guide. Of course clicking outside do as it does."). 판의 글씨가 작은 좁은 화면에서는
// 같은 내용을 글로 펼칠 수 있다(GuideCard, "글로 읽기").
// 이름과 아이콘은 places.ts 에서 가져온다. 하는 일은 가게 설명(blurb)을 한 줄로 줄인 것이고, 이어지는 길은 시청 지도(app/live/stack/jayverse.ts 의 EDGES)와
// 가게 설명에 있는 것만 적는다.


/** What each store does, in one line. */
const DOES: Record<string, Bi> = {
  verex: bi("A prediction market. Bets settle on the chain.", "예측 시장입니다. 정산은 체인에서 합니다."),
  map: bi("The map of how every service connects.", "모든 서비스가 이어진 모양을 그린 지도입니다."),
  docs: bi("What each service is and how it works.", "서비스마다 무엇이고 어떻게 도는지 적었습니다."),
  jlex: bi("Sums up the laws on token securities and stablecoins.", "토큰증권과 스테이블코인의 법과 법안을 정리합니다."),
  store: bi("Collectibles you buy with jUSD.", "jUSD로 수집품을 사는 가게입니다."),
  universe: bi("Pick a trigger and see where markets move.", "계기를 고르면 시장이 움직이는 쪽을 봅니다."),
  street: bi("The old street. Its gate shows how a card payment settles.", "옛 거리입니다. 카드 결제가 정산되는 길을 보여 줍니다."),
  arcade: bi("Verex Street rebuilt in Unity.", "Unity로 다시 만든 베렉스 거리입니다."),
  exchange: bi("Swap JYVE and jUSD in one pool.", "JYVE와 jUSD를 한 풀에서 바꿉니다."),
  jyse: bi("A make-believe stock exchange. JAYX trades here.", "지어낸 증권거래소입니다. JAYX가 여기서 거래됩니다."),
  jkrw: bi("What the bank holds, next to the jKRW on the chain.", "은행이 가진 돈과 체인 위 jKRW를 나란히 봅니다."),
  jbroker: bi("Buys JAYX on JYSE for JBacked.", "JBacked를 위해 JYSE에서 JAYX를 삽니다."),
  jcustody: bi("Keeps the shares and tells the chain how many.", "주식을 보관하고 그 수를 체인에 알립니다."),
  jbacked: bi("Issues one jJAYX for each share kept.", "보관된 주식 한 주에 jJAYX 하나를 발행합니다."),
  office: bi("AI agents talk one topic through.", "AI 에이전트들이 한 주제를 끝까지 이야기합니다."),
  agent: bi("A shopping agent that buys in the Store for you.", "스토어에서 대신 사 주는 쇼핑 에이전트입니다."),
  wallet: bi("Shows what a transaction does before you sign.", "서명하기 전에 거래가 할 일을 보여 줍니다."),
  chains: bi("The networks Jayverse runs on.", "제이버스가 도는 네트워크들입니다."),
  defi: bi("Deposit ETH and it grows with staking.", "ETH를 맡기면 스테이킹으로 불어납니다."),
  trader: bi("Buys on Verex for you, up to a cap.", "정한 한도까지 베렉스에서 대신 삽니다."),
  cafe: bi("Just for fun. Order, and the robot brings it.", "재미로 들르는 곳입니다. 주문하면 로봇이 가져다줍니다."),
};

/** The board's two columns of stores, street by street. "plaza" holds the café. */
const COLUMNS: { street: string; keys: string[] }[][] = [
  [{ street: "verex", keys: ["verex", "map", "docs", "jlex", "store", "universe", "street", "arcade"] }, { street: "agents", keys: ["office", "agent"] }, { street: "plaza", keys: ["cafe"] }],
  [{ street: "exchange", keys: ["exchange", "jyse", "jkrw", "jbroker", "jcustody", "jbacked"] }, { street: "wallet", keys: ["wallet", "chains"] }, { street: "defi", keys: ["defi", "trader"] }],
];
const TINT: Record<string, string> = { verex: "#8d6aa6", agents: "#3f9d97", plaza: "#db2777", exchange: "#d97706", wallet: "#5a7db3", defi: "#6a9b4e" };

/** How the stores connect. `arrow` draws the chain as steps, otherwise as a group. */
const LINKS: { keys: string[]; arrow?: true; says: Bi }[] = [
  { keys: ["store", "exchange", "verex"], says: bi("jUSD is the town's dollar: it pays in the Store, swaps for JYVE in the Exchange, and settles bets on Verex.", "jUSD는 동네의 달러입니다. 스토어에서 내고, 거래소에서 JYVE와 바꾸고, 베렉스에서 정산합니다.") },
  { keys: ["agent", "store"], arrow: true, says: bi("The shopping agent buys in the Store from your account, only inside the limit you gave it.", "쇼핑 에이전트는 내가 준 한도 안에서만 내 계정으로 스토어에서 삽니다.") },
  { keys: ["trader", "verex"], arrow: true, says: bi("The trading agent buys on Verex for you, up to a total and a deadline.", "트레이딩 에이전트는 정한 총액과 시각까지 베렉스에서 대신 삽니다.") },
  { keys: ["jyse", "jbroker", "jcustody", "jbacked"], arrow: true, says: bi("A share is bought, kept and reported to the chain. Then one jJAYX can be issued for it.", "주식을 사서 보관하고 체인에 알리면, 그만큼 jJAYX를 발행할 수 있습니다.") },
  { keys: ["jkrw", "jcustody"], says: bi("Each says what it holds. The coins on the chain should never be more than that.", "둘 다 가진 것을 알립니다. 체인 위 코인은 그보다 많으면 안 됩니다.") },
  { keys: ["wallet", "chains"], says: bi("Every step is a transaction: the Wallet shows it before you sign, and the networks carry it.", "모든 걸음은 거래입니다. 지갑이 서명 전에 보여 주고, 네트워크가 실어 나릅니다.") },
  { keys: ["jlex", "jbacked", "jkrw"], says: bi("jJAYX copies a token security and jKRW a stablecoin. JLex explains the real laws for both.", "jJAYX는 토큰증권을, jKRW는 스테이블코인을 흉내 냅니다. 둘의 실제 법은 제이렉스가 설명합니다.") },
  { keys: ["map", "docs", "universe"], says: bi("For the whole picture: the map, the docs and the market map.", "전체 그림은 지도, 문서, 시장 지도에서 봅니다.") },
];

const street = (k: string): Bi => STREETS.find((s) => s.key === k)!.name;
const iconOf = (k: string) => k === "cafe" ? "☕" : placeOf(k)?.icon ?? "";
const nameOf = (k: string): Bi => k === "cafe" ? CAFE_NAME : placeOf(k)!.name;
const signOf = (k: string): Bi => k === "cafe" ? CAFE_NAME : placeOf(k)!.sign;

const TITLE = bi("J-Town guide", "제이타운 안내판"), SUB = bi("What each store does, and how they connect", "가게마다 하는 일과 서로 이어지는 길");
const HOW = bi("How they connect", "서로 이어지는 길"), TAP = bi("Click the board to read it up close", "안내판을 누르면 가까이서 읽을 수 있어요");

/* ── the face, drawn once per language ── */

const INK = "#2b2430", SOFT = "#5b5361", PAPER = "#fffaf0";
function lines(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = "";
  for (const word of text.split(" ")) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > max) { out.push(line); line = word; } else line = next; }
  if (line) out.push(line);
  return out;
}
/** Where a store's line sits on the board's face, in canvas pixels: a click there walks to that store. */
/** Lays the board out at scale `k`, and draws it when `draw` is set. Returns whether everything fit. */
function layout(g: CanvasRenderingContext2D, lang: Lang, W: number, H: number, k: number, draw: boolean) {
  const t = (b: Bi) => pick(lang, b.ko, b.en), font = (size: number, weight = 700) => { g.font = `${weight} ${size * k}px ${FONT}`; };
  const text = (s: string, x: number, y: number, c: string) => { if (draw) { g.fillStyle = c; g.fillText(s, x, y); } };
  const top = 118, colW = 440, gap = 22, lx = 28 + 2 * (colW + gap) + 8, lw = W - lx - 30, foot = H - 30;
  let fits = true;
  // 가게들: 두 줄, 거리마다 색 띠
  COLUMNS.forEach((groups, ci) => {
    const x = 28 + ci * (colW + gap); let y = top;
    for (const { street: s, keys } of groups) {
      font(23, 800); const label = t(street(s)), cw = g.measureText(label).width + 28 * k;
      if (draw) { g.fillStyle = TINT[s]; g.beginPath(); g.roundRect(x, y, cw, 34 * k, 17 * k); g.fill(); }
      text(label, x + 14 * k, y + 18 * k, "#ffffff");
      y += 46 * k;
      for (const key of keys) {
        font(27, 800); text(`${iconOf(key)} ${t(nameOf(key))}`, x + 2, y + 15 * k, INK);
        font(19, 600); const said = lines(g, t(DOES[key]), colW - 42 * k);
        said.forEach((line, i) => text(line, x + 40 * k, y + (42 + i * 23) * k, SOFT));
        const tall = (34 + said.length * 23 + 9) * k;
        y += tall;
      }
      y += 8 * k;
    }
    if (y > H - 14) fits = false;
  });
  // 이어지는 길
  if (draw) { g.fillStyle = "#f3e6cf"; g.beginPath(); g.roundRect(lx - 14, top - 8, lw + 28, H - top - 12, 18); g.fill(); }
  font(29, 800); text(`🔗 ${t(HOW)}`, lx, top + 22 * k, INK);
  let y = top + 64 * k;
  for (const l of LINKS) {
    const chain = l.keys.map((key) => `${iconOf(key)} ${t(signOf(key))}`).join(l.arrow ? "  →  " : "  ·  ");
    let size = 23; do font(size--, 800); while (g.measureText(chain).width > lw && size > 13);
    text(chain, lx, y, "#b4235a");
    font(19, 600); const said = lines(g, t(l.says), lw);
    said.forEach((line, i) => text(line, lx, y + (29 + i * 23) * k, SOFT));
    y += (29 + said.length * 23 + 15) * k;
  }
  if (y > foot - 18) fits = false;
  font(19, 600); text(`👆 ${t(TAP)}`, lx, foot, "#8a7f90");
  return fits;
}
function face(g: CanvasRenderingContext2D, lang: Lang, W: number, H: number) {
  const t = (b: Bi) => pick(lang, b.ko, b.en);
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.textBaseline = "middle";
  // 제목 띠
  g.fillStyle = "#3b3340"; g.fillRect(0, 0, W, 92);
  g.font = `800 50px ${FONT}`; g.fillStyle = "#ffd84d"; g.fillText(`🐇 ${t(TITLE)}`, 30, 48);
  const tw = g.measureText(`🐇 ${t(TITLE)}`).width; g.font = `700 29px ${FONT}`; g.fillStyle = "#f1f5f9"; g.fillText(t(SUB), 30 + tw + 26, 50);
  // 다 들어갈 때까지 글자를 조금씩 줄인다
  let k = 1; while (k > 0.72 && !layout(g, lang, W, H, k, false)) k -= 0.03;
  layout(g, lang, W, H, k, true);
}

/** The board on its posts, high over the stalls on the grass. A click brings the camera up close (`close`). Up close a click on it does nothing,
 *  and the ✕ at its top right (`onClose`) or a click off it sends the camera back. */
export function Billboard({ lang, close, onOpen, onClose }: { lang: Lang; close: boolean; onOpen: () => void; onClose: () => void }) {
  const { w, h, low } = BOARD, mid = low + h / 2, top = low + h, W = w * 100, H = h * 100;
  const map = useMemo(() => canvasTexture(W, H, (g) => face(g, lang, W, H)), [lang, W, H]);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => { document.body.style.cursor = ""; }, [close]); // 가까이 가면 판은 누를 것이 아니므로 손가락을 거둔다
  const click = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); if (!close) onOpen(); }; // 가까이 본 판 위의 클릭은 여기서 멈춘다
  return (
    <group position={[BOARD.at[0], 0, BOARD.at[1]]} rotation={[0, BOARD.turn, 0]} onClick={click}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = close ? "" : "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      {/* 양 끝 기둥 둘과 가로대: 판 아래 노점과 벤치를 비켜 선다 */}
      {[-1, 1].map((k) => <Part key={k} c="#6b4a30" at={[k * (w / 2 - 0.5), (top + 0.4) / 2, -0.42]} s={[0.5, top + 0.4, 0.5]} />)}
      <Part c="#6b4a30" at={[0, low - 0.2, -0.42]} s={[w - 0.8, 0.34, 0.4]} />
      {/* 판: 짙은 테두리, 밝은 테두리, 그림 */}
      <Part c="#8a5a36" at={[0, mid, -0.16]} s={[w + 0.7, h + 0.7, 0.26]} />
      <Part c="#c98d52" at={[0, mid, -0.06]} s={[w + 0.32, h + 0.32, 0.14]} />
      <mesh geometry={PLANE} position={[0, mid, 0.02]} scale={[w, h, 1]}>
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {close && <Shut at={[w / 2, top]} onClose={onClose} />}
      {/* 기와 지붕 */}
      <Part c="#3f9d97" at={[0, top + 0.72, -0.2]} s={[w + 1.8, 0.36, 1.5]} r={[0.12, 0, 0]} />
      <Part c="#2f7f7a" at={[0, top + 0.98, -0.26]} s={[w + 1.3, 0.24, 0.9]} />
    </group>
  );
}

// 닫기 ✕: 판의 오른쪽 위, 제목 띠 안. 판이 화면을 채우는 크기(boardEye 와 같은 셈)에서 지름이 화면의 몇 픽셀인지 보고, 좁은 폰에서는 조금 키우고
// 누르는 자리는 손가락 크기(반지름 22 px)만큼 넓힌다
const BAND = 0.92; // 제목 띠 높이 (판 단위, face 의 92 px)
/** The close button at the board's top right corner (`at`), inside the title band. */
function Shut({ at: [x, y], onClose }: { at: [number, number]; onClose: () => void }) {
  const size = useThree((s) => s.size);
  const px = Math.min((0.86 * size.width) / (BOARD.w + 0.7), (0.85 * size.height) / (BOARD.h + 0.7)); // 판 한 단위가 화면에서 몇 px 인지
  const r = Math.min(BAND / 2, Math.max(0.34, 12 / px)), hit = Math.max(r, 22 / px), arm = r * 1.05, bar = r * 0.2;
  const shut = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); document.body.style.cursor = ""; onClose(); };
  return (
    <group name="jt-board-x" userData={{ hit }} position={[x - 0.14 - r, y - BAND / 2, 0.06]} onClick={shut}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh><circleGeometry args={[hit, 32]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <mesh position={[0, 0, 0.005]}><circleGeometry args={[r, 40]} /><meshBasicMaterial color="#ffd84d" toneMapped={false} /></mesh>
      {[1, -1].map((k) => <mesh key={k} position={[0, 0, 0.01]} rotation={[0, 0, (k * Math.PI) / 4]}><planeGeometry args={[arm, bar]} /><meshBasicMaterial color="#3b3340" toneMapped={false} /></mesh>)}
    </group>
  );
}

/* ── the same words as text ── */

/** The board up close: every store with what it does, and the ways they connect. A store's name walks Alice to its door. */
export function GuideCard({ lang, onPick, onClose }: { lang: Lang; onPick: (p: Place) => void; onClose: () => void }) {
  const t = (b: Bi) => pick(lang, b.ko, b.en);
  const go = (k: string) => { const p = PLACES.find((x) => x.key === k); if (p) { onClose(); onPick(p); } };
  return (
    <div className="jt-guide" role="dialog" aria-modal="false" aria-label={t(TITLE)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="jt-guide-h">
        <b>🐇 {t(TITLE)}</b><span>{t(SUB)}</span>
        <button type="button" className="jt-guide-x" onClick={onClose} aria-label={pick(lang, "닫기", "Close")}>✕ <kbd>Esc</kbd></button>
      </div>
      <div className="jt-guide-body" data-scroll>
        {COLUMNS.flat().map(({ street: s, keys }) => (
          <section key={s}>
            <h3 style={{ background: TINT[s] }}>{t(street(s))}</h3>
            <ul>
              {keys.map((k) => (
                <li key={k}>
                  {k === "cafe" ? <b>{iconOf(k)} {t(nameOf(k))}</b> : <button type="button" onClick={() => go(k)}>{iconOf(k)} {t(nameOf(k))}</button>}
                  <span>{t(DOES[k])}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="jt-guide-links">
          <h3>🔗 {t(HOW)}</h3>
          <ul>
            {LINKS.map((l) => (
              <li key={l.keys.join()}>
                <b>{l.keys.map((k) => `${iconOf(k)} ${t(signOf(k))}`).join(l.arrow ? " → " : " · ")}</b>
                <span>{t(l.says)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="jt-guide-foot">{pick(lang, "가게 이름을 누르면 그 문 앞으로 걸어가요. 마을의 집 · 나무 · 등은 Midnight Misfit Studio 의 모델이고, 나머지는 Quaternius 와 Kay Lousberg 의 자유 이용(CC0) 모델이에요.", "Click a store's name to walk to its door. The village's houses, trees and lanterns are models by Midnight Misfit Studio, and the rest are free (CC0) models by Quaternius and Kay Lousberg.")}</p>
    </div>
  );
}
