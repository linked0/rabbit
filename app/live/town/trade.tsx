"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import type { DeskMarket } from "@/lib/town-desk";
import { BOX, FONT, PLANE, Part, Pill, canvasTexture, lit, type V3 } from "./art";
import { Kit } from "./kit";
import { Bot, Handle, lookAt } from "./people";
import { BOARDS_AT, MARKETS, REASONS, RUN, marketOf, quotesAt, standAt, type Quote } from "./run";

// 베렉스 홀 안의 가격판과 그 앞을 도는 결제 에이전트. 예전 3D 거리의 놀이를 그대로 옮겼다 (jayverse-game 의 Board.tsx · Agent.tsx):
// 판 앞에 서서 사면 초록 고리, 막히면 이유가 적힌 차단봉, 대부분은 잠깐 보고 지나간다.
// 다만 예전에는 시계가 걸음을 끌고 갔고, 여기서는 도착해야 다음으로 넘어간다 — 화면의 말과 에이전트의 자리가 어긋나지 않게.
//
// 2027-01-01 부터 이 놀이는 "다시 보기"를 눌렀을 때만 나온다. 평소에는 같은 자리의 판에 Verex 의 진짜 시장이 걸리고(OpenBoards), 판을 누르면 그 시장이
// 거래 창구(desk.tsx)에 열린다 (jay: "가장 중요한 기능하나 폴리 마켓에서 진짜 거래가 가능하도록 해줘").

export type Play = { tick: number; there: boolean; playing: boolean; speed: number };
export const SPEEDS = [1, 2, 4];
const PACE = 7.5; // 1초에 가는 거리(m)
const HOLD = { none: 1.5, act: 3.8 }; // 판 앞에 머무는 시간(초)
export const actOf = (i: number) => (RUN[i].buy ? "buy" : RUN[i].refused ? "refused" : "none");

/** What the agent did at tick `i`, in a few words. */
export function actText(i: number, lang: Lang) {
  const t = RUN[i];
  if (t.buy) return lang === "ko" ? `${t.buy[0]} ${t.buy[1]}개 매수 · ${t.buy[2].toFixed(2)}` : `BUY ${t.buy[0]} ${t.buy[1]} @ ${t.buy[2].toFixed(2)}`;
  if (t.refused) return `${pick(lang, "거절", "REFUSED")} · ${pick(lang, REASONS[t.refused].ko, REASONS[t.refused].en)}`;
  return pick(lang, "지켜보는 중", "Watching");
}

/** The wooden stand with a picture on it, which every board in the hall shares. */
function Stand({ x, active, map }: { x: number; active: boolean; map: THREE.Texture }) {
  return (
    <group position={[x, 0, BOARDS_AT]}>
      <Kit id="board" puts={() => [...[-1.55, 1.55].map((x) => ({ p: "Corner_ExteriorWide_Wood", at: [x, 0, -0.16] as V3, s: [0.9, 1.45, 0.8] as V3 })), { p: "Roof_Wooden_2x1", at: [0, 4.32, -0.3], s: [1.95, 0.5, 0.62], tint: { paint: "#ee5a72" } }]} />
      <Part c={active ? "#ffd84d" : "#a8693c"} at={[0, 3, -0.06]} s={[4, 2.6, 0.2]} />
      <mesh geometry={PLANE} position={[0, 3, 0.07]} scale={[3.68, 2.3, 1]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
}

/** One open market of Verex: its question, and what a Yes and a No cost now. */
function OpenBoard({ m, x, active, lang, onPick }: { m: DeskMarket; x: number; active: boolean; lang: Lang; onPick: (slug: string) => void }) {
  const name = pick(lang, m.title.ko, m.title.en), yes = Math.round(m.sides.Yes.price * 100), no = Math.round(m.sides.No.price * 100);
  const map = useMemo(() => canvasTexture(384, 240, (g) => {
    g.fillStyle = active ? "#3b2a86" : "#2a2350"; g.fillRect(0, 0, 384, 240); g.textBaseline = "alphabetic"; g.fillStyle = "#ffffff"; g.font = `700 23px ${FONT}`;
    const lines: string[] = [""]; for (const word of name.split(" ")) { const last = lines[lines.length - 1], more = last ? `${last} ${word}` : word; if (g.measureText(more).width > 346 && last) lines.push(word); else lines[lines.length - 1] = more; }
    lines.slice(0, 3).forEach((l, i) => g.fillText(i === 2 && lines.length > 3 ? `${l}…` : l, 19, 42 + i * 30));
    ([[pick(lang, "예", "Yes"), yes, "#1f8f5f"], [pick(lang, "아니요", "No"), no, "#c43d59"]] as const).forEach(([k, v, c], i) => {
      g.fillStyle = c; g.beginPath(); g.roundRect(18 + i * 178, 148, 170, 72, 12); g.fill();
      g.fillStyle = "#ffffff"; g.font = `600 21px ${FONT}`; g.fillText(k, 34 + i * 178, 192); g.font = `800 31px ${FONT}`; g.textAlign = "right"; g.fillText(`${v}¢`, 174 + i * 178, 196); g.textAlign = "left";
    });
  }), [name, yes, no, active, lang]);
  useEffect(() => () => map.dispose(), [map]);
  return <><Stand x={x} active={active} map={map} /><group position={[x, 0, BOARDS_AT]}><Handle onPick={() => onPick(m.slug)} w={3.9} h={4.6} /></group></>;
}
/** Verex's real markets on the six boards, the soonest to close first. A click opens one at the trading desk. */
export function OpenBoards({ markets, picked, lang, onPick }: { markets: DeskMarket[]; picked: string; lang: Lang; onPick: (slug: string) => void }) {
  return <>{markets.filter((m) => m.open).slice(0, MARKETS.length).map((m, i) => <OpenBoard key={m.slug} m={m} x={MARKETS[i].x} active={m.slug === picked} lang={lang} onPick={onPick} />)}</>;
}

function Board({ id, quote, active, lang }: { id: string; quote: Quote; active: boolean; lang: Lang }) {
  const { title, x } = marketOf(id);
  const [bid, ask, last] = quote, name = pick(lang, title.ko, title.en);
  const map = useMemo(() => canvasTexture(384, 240, (g) => {
    g.fillStyle = active ? "#173a6b" : "#1d2436"; g.fillRect(0, 0, 384, 240);
    g.textBaseline = "alphabetic"; g.fillStyle = "#ffffff";
    let size = 27;
    do g.font = `800 ${size--}px ${FONT}`; while (g.measureText(name).width > 348 && size > 15);
    g.fillText(name, 18, 50);
    g.font = `600 17px ${FONT}`; g.fillStyle = "#9fb0cf"; g.fillText(id, 18, 80);
    ([["BID", bid, "#4ade80"], ["ASK", ask, "#fb7185"], ["LAST", last, "#ffffff"]] as const).forEach(([k, v, c], i) => {
      const x = 14 + i * 121;
      g.fillStyle = "#0e1424"; g.beginPath(); g.roundRect(x, 108, 114, 112, 12); g.fill();
      g.fillStyle = "#9fb0cf"; g.font = `700 19px ${FONT}`; g.fillText(k, x + 14, 142);
      g.fillStyle = c; g.font = `800 40px ${FONT}`; g.fillText(v.toFixed(2), x + 13, 194);
    });
  }), [id, name, bid, ask, last, active]);
  useEffect(() => () => map.dispose(), [map]);
  return <Stand x={x} active={active} map={map} />;
}

/** `asked` is set while Alice asks the agent something, or walks up to it to (`alice.ask`): it stands still and looks at her, and the replay waits. */
export function Trade({ play, spot, lang, calm, asked, alice, onPick, onThere, onNext }: {
  play: Play; spot: MutableRefObject<{ x: number; z: number }>; lang: Lang; calm: boolean; asked: boolean; alice: MutableRefObject<{ x: number; z: number; ask?: string }>;
  onPick: () => void; onThere: () => void; onNext: () => void;
}) {
  const { tick, there } = play, act = actOf(tick), t = RUN[tick];
  const body = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), bar = useRef<THREE.Group>(null);
  const me = useRef({ tick: -1, wait: 0, step: 0 });
  const quotes = useMemo(() => quotesAt(there ? tick : tick - 1), [tick, there]);
  const waits = () => asked || alice.current.ask === "payer";

  useFrame(({ clock }, raw) => {
    const g = body.current, s = me.current, p = spot.current, dt = Math.min(raw, 0.1);
    if (!g) return;
    if (s.tick !== tick) { s.tick = tick; s.wait = 0; }
    if (waits()) { g.position.set(p.x, 0, p.z); lookAt(g, alice.current, Math.PI, dt); return; }
    const [tx, tz] = standAt(t.market), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    let face = Math.PI; // 판을 본다
    if (d > 0.05) {
      const n = Math.min(PACE * play.speed * dt, d);
      p.x += (dx / d) * n; p.z += (dz / d) * n; s.step += dt; face = Math.atan2(dx, dz);
    } else {
      if (!there) onThere();
      else if (play.playing) { s.wait += dt * play.speed; if (s.wait > HOLD[act === "none" ? "none" : "act"]) { s.wait = -9; onNext(); } }
    }
    const time = clock.elapsedTime, bob = d > 0.05 ? 0 : there && act === "buy" ? Math.abs(Math.sin(time * 6)) * 0.35 : 0;
    g.position.set(p.x + (there && act === "refused" && !calm ? Math.sin(time * 22) * 0.05 : 0), calm ? 0 : bob, p.z);
    const turn = Math.atan2(Math.sin(face - g.rotation.y), Math.cos(face - g.rotation.y));
    g.rotation.y += turn * Math.min(1, dt * 10);
    if (ring.current) { const k = calm ? 1 : 1 + ((time * 1.2) % 1) * 1.1; ring.current.scale.set(k, k, 1); }
    if (bar.current) bar.current.position.y += ((there && act === "refused" ? 1.25 : 5.5) - bar.current.position.y) * (calm ? 1 : Math.min(1, dt * 9));
  });

  const [sx, sz] = standAt(t.market);
  return (
    <group>
      {MARKETS.map((x) => <Board key={x.id} id={x.id} quote={quotes[x.id]} active={x.id === t.market} lang={lang} />)}
      <group ref={body} position={[spot.current.x, 0, spot.current.z]}>
        <group scale={1.1}><Bot color="#2f8fe8" doing={() => { const [x, z] = standAt(t.market); return !waits() && Math.hypot(x - spot.current.x, z - spot.current.z) > 0.05 ? "go" : ""; }} /></group>
        <Handle onPick={onPick} w={1.4} h={2.7} />
        <Pill key={`${tick} ${there}`} text={there ? `${act === "buy" ? "💰" : act === "refused" ? "🛑" : "👀"} ${actText(tick, lang)}` : `🤖 ${pick(lang, "결제 에이전트", "Payment agent")}`}
          at={[0, 3.2, 0]} h={0.78} bg={!there || act === "none" ? "#ffffff" : act === "buy" ? "#8af0b4" : "#ffb3b8"} />
      </group>
      {there && act === "buy" && <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[sx, 0.12, sz]} material={lit("#34d399")}><ringGeometry args={[1, 1.18, 36]} /></mesh>}
      {/* 막히면 빨강과 흰색 줄무늬 차단봉이 판 앞으로 내려온다 */}
      {there && act === "refused" && (
        <group ref={bar} position={[sx, 5.5, sz - 1.25]}>
          {Array.from({ length: 6 }, (_, i) => <mesh key={i} geometry={BOX} material={lit(i % 2 ? "#ffffff" : "#ef4444")} position={[(i - 2.5) * 0.5, 0, 0]} scale={[0.5, 0.36, 0.24]} />)}
          <Part c="#ef4444" at={[0, 0, 0]} s={[3, 0.34, 0.22]} />
        </group>
      )}
    </group>
  );
}
